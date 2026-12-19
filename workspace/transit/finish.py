"""Render the reference, two melody stems and two separate stereo prints."""
from pathlib import Path
import numpy as np
import subprocess as sp,json,hashlib
root=Path(__file__).resolve().parents[1]/'runs'/'periapsis-riff'
sr=48000
def read(name):
    return np.fromfile(root/(name+'.raw'),'<f4').reshape(-1,2).astype(float)
def wav(name,y):
    assert np.isfinite(y).all() and abs(y).max()<.91
    print(name, 'peak',round(abs(y).max().item(),3),'RMS',round(np.mean(y*y).item()**.5,4))
    dst=root/(name+'.wav')
    sp.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(sr),'-i','-','-c:a','pcm_s24le',str(dst)],input=y.astype('<f4').tobytes(),check=True)
    return hashlib.sha256(dst.read_bytes()).hexdigest()
def spread(x):
    # A dense, dark reflection with an early coherent component and
    # separate diffuse decays. Fixed IR and gain across the two passes.
    rng=np.random.default_rng(3820)
    t=np.arange(sr*6)/sr
    n=2**22
    hz=np.fft.rfftfreq(n,1/sr)
    air=(1+(hz/2550)**4)**(-.5)*(1-np.exp(-(hz/134)**2))
    signal=np.fft.rfft(x.mean(1),n)*air
    cross=rng.standard_normal(len(t))
    wet=[]
    for channel in [0,1]:
        h=(.49*cross+.87*rng.standard_normal(len(t)))*np.exp(-t*1.33)*(1-np.exp(-t*9))*(t>.063)
        h/=np.linalg.norm(h)
        for dt,amount in [(.067,.26),(.109,.14),(.179,-.10)]:
            h[int(sr*dt*(1+.16*channel))]+=amount
        wet.append(np.fft.irfft(signal*np.fft.rfft(h,n),n)[:len(x)])
    return np.stack(wet,1)

if __name__=='__main__':
    # Use the laboratory's WAV unchanged. Decode only for summing with the bow.
    source=root/'compare'/'Orbit.wav'
    drone=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',str(source),'-f','f32le','-']),'<f4').reshape(-1,2)
    assert drone.shape==(64*sr,2)
    temp=root/'Periapsis.tmp'
    temp.write_bytes(source.read_bytes())
    temp.replace(root/'Periapsis.wav')
    prints={'Periapsis':hashlib.sha256(source.read_bytes()).hexdigest()}
    for item in ['Trace','Resolve']:
        x=read(item)
        old=read('Trace') if item=='Resolve' else x
        g=.033/(np.mean(old*old)**.5)
        x*=g
        # Slow change in proximity, with a little more room on the high plateau.
        time=np.arange(len(x))/sr
        curve=np.interp(time,[0,6,8,11,13,16,18,20,23,24,26,29,31,34,35,37,39,42,45,47,49,52,55,58,64],
                             [.45,.5,.91,.94,.88,.82,.68,.79,.88,.81,.93,1.06,1,.64,.66,.89,.98,.87,.62,.9,.97,.9,.62,.28,0])
        x*=curve[:,None]
        melody=x+.68*spread(x)
        prints[item]=wav(item,melody)
        prints['Long-Transit-'+item]=wav('Long-Transit-'+item,drone*.69+melody)
    # The user's audio stays separate, locally available only as a reference.
    v=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',str(root/'Voice riff.m4a'),'-ac','1','-ar',str(sr),'-f','f32le','-']),'<f4')
    guide=np.zeros_like(drone)
    guide[6*sr:6*sr+len(v)]=.23*v[:,None]
    wav('Guide',guide)
    (root/'mix.json').write_text(json.dumps({'rate':sr,'seconds':64,'guideLeadIn':6,'melodyStart':5.9,'levels':{'Periapsis':.69,'Kamancha':1,'Silk Moth':1.22},'pitchCents':-727,'patch':'Long transit','gesture':'Hold Orbit','gravity':.70,'epoch':.50,'moon':.97,'reach':.50,'sha256':prints},indent=2))
