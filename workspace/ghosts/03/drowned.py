"""The Bell Below. Two ghosts in a cistern, with no samples or retuned voice."""
from pathlib import Path
import numpy as np
import subprocess as sp
import json

dest=Path(__file__).resolve().parents[2]/'runs'/'ghosts'
dest.mkdir(parents=True,exist_ok=True)
sr=24000
rng=np.random.default_rng(161219)
F=44*2**(-727/1200)*7.5
PI=np.pi
T=np.arange(sr*80)/sr
track=np.zeros((len(T),2))
send=track.copy()
def ease(x):
    return .5-.5*np.cos(PI*np.clip(x,0,1))
def movement(t,pairs):
    times,values=np.array(pairs).T
    i=np.clip(np.searchsorted(times,t,side='right')-1,0,len(times)-2)
    return values[i]+(values[i+1]-values[i])*ease((t-times[i])/(times[i+1]-times[i]))
def emit(start,y,pos,reverb):
    j=round(sr*start)
    n=min(len(y),len(track)-j)
    a=np.asarray(pos)*PI/4+PI/4
    for k,pan in enumerate([np.cos(a),np.sin(a)]):
        v=(pan*y)[:n]
        track[j:j+n,k]+=v
        send[j:j+n,k]+=reverb*v
# A heavy stationary bronze body. Only the mouth and its adjacent skirt
# rotate into the water. The fifth flexural pair has a faster split and
# loses energy first. No articulated mallet strikes in the foreground.
def bell(start,ratio,level,pan,hold=1,light=0):
    t=T[:int(sr*15)]
    for i,(f,wt,decay,attack) in enumerate([
        (.5,.18,3.25,1.65),(1,.92,3.65,1.23),(1.501,.14,2.26,.86),
        (2.0004,.51,2.99,.80),(2.49,.067,1.6,.56),(3.0002,.35,2.22,.52),
        (3.987,.12,2.08,.36),(5.024,.105,1.84,.26),
        (6.019,.132,1.82,.135),(7.947,.069,1.26,.105),(9.27,.031,.81,.097),
        (11.97,.042,.86,.096),(15.1,.016,.64,.087)]):
        # Faint, progressively faster beating at the edge of the casting.
        fr=F*ratio*f
        p=2*PI*(fr*t+.032*np.exp(-t/.48))+rng.uniform(0,2*PI)
        partial=np.sin(p)+(.17+.026*i)*np.sin(p+2*PI*(.07+.007*i*i)*t+.85)
        env=(1-np.exp(-(t/(attack*(1-.32*light)))**1.8))*np.exp(-t/(decay*hold))*ease((15-t)/4)
        y=level*wt*partial*env*(1+(i/6)*light)
        emit(start,y,pan+.13*np.sin(.4*t+i),.71)
def wind(t,frequency,bw):
    f=np.fft.rfftfreq(len(t),1/sr)
    spec=np.fft.rfft(rng.normal(size=len(t)))
    y=np.fft.irfft(spec*np.exp(-.5*((f-frequency)/bw)**2),len(t))
    return y/np.std(y)
def call(keys,level,pan,low=False):
    # A pitched throat made from asymmetrical glottal pulses. The sung
    # pitch is untouched by formant or air movement. Tuple columns are
    # absolute time, frequency ratio, air pressure and vowel opening.
    start=keys[0][0]
    t=T[:round((keys[-1][0]-start)*sr)]
    a,b,c,d=np.array(keys).T
    def interp(values):
        return movement(t,list(zip(a-start,values)))
    pitch=F*2**interp(np.log2(b))
    amp=interp(c)
    aperture=interp(d)
    breath=wind(t,1350,680)*.009+wind(t,2750,680)*.006
    # Fine noise passes through the same gesture as the pitched core.
    phase=2*PI/sr*np.cumsum(pitch)
    # Brief diaphragmatic release before larger leaps, never a pitch wobble.
    for j in range(1,len(a)):
        if abs(np.log2(b[j]/b[j-1]))>.16:
            amp*=1-.52*np.exp(-((t+start-(a[j]+a[j-1])*.5)/.345)**2)
    strength=amp*(1+.017*wind(t,2.1,1.2)+.006*wind(t,16,8))
    y=0
    divide=0
    v=1 if not low else .74
    for h in range(1,17 if low else 10):
        freq=pitch*h
        def fm(center,width):
            return 1/(1+((freq-center)/width)**2)
        weight=(.42*fm(285*v,171)+1.40*fm((389+342*aperture)*v,146)+.91*fm((925+335*aperture)*v,183)+
                .64*fm((2600-235*aperture)*v,182)+.31*fm(3015*v,200)+.048)
        weight=weight/h**(1.37 if low else 1.25)
        divide+=weight**2
        y+=weight*(np.sin(h*phase-.15*h*h)+.025*np.sin(h*phase+.47*h)*wind(t,2.3,2.1))
    env=level*strength
    out=env*(y/(divide+.002)**.5+breath*(2-.92*amp))
    emit(start,out,pan+.12*np.sin(.34*t+.6),.66 if low else .97)
# The bell of a submerged monastery speaks by degrees. A cantor answers
# with the same interval in the air, two octaves above it.
U=2**(110/1200)
for data in [
    (8.5,2/3,.71,-.24,1.17,.2),(13.2,5/8,.65,.13,1.1,.08),
    (17.2,.5,.68,-.19,1.1,0),(25.9,.75,.5,.21,.97,.2),
    (32.3,1,.38,-.26,1,.15),(37.8,2/3,.59,.29,.97,.4),
    (42.5,5/8,.61,-.22,.97,.3),(47.6,.5,.59,.12,1.27,.14),
    (57.1,.5,.78,-.29,1.15,0),(62.1,.75,.29,.3,.83,.1)]:bell(*data)
call([(12.8,2/3,0,.1),(15.5,2/3,.55,.5),(16.3,5/8,.88,.66),
      (18.3,5/8,.86,.6),(19.6,.5,.65,.2),(23,.5,0,.1)],.43,-.21,True)
call([(17.9,1.5,0,.14),(20.5,1.5,.78,.44),(21.15,2,.55,.2),
      (23.8,2,.95,.40),(24.5,16/9,.72,.62),(26.15,16/9,.75,.56),
      (26.98,1.5,.68,.4),(30.8,1.5,0,.14)],.43,.28)
call([(26,1,0,.05),(28.5,1,.65,.34),(29.8,8/9,.88,.57),(31.6,8/9,.83,.64),
      (32.5,.75,.61,.28),(36.4,.75,0,.09)],.45,-.24,True)
call([(30,1.5,0,.04),(32.5,1.5,.68,.39),(33.3,2,.78,.68),
      (35.8,2,.92,.61),(36.78,2.5,.78,.35),(38.4,2.5,1,.67),
      (39.16,8/3,.88,.52),(40.8,8/3,.62,.36),(41.45,3,.51,.4),
      (44.9,3,.97,.71),(46.58,3,.52,.51),(48.8,3,0,.1)],.41,.19)
call([(43.9,4/3,0,.12),(46.2,4/3,.69,.52),(47.1,5/4,.81,.41),
      (48.6,5/4,.51,.38),(49.5,1,.59,.29),(52.1,1,0,.09)],.44,-.3,True)
call([(47.85,8/3,0,.09),(49.7,8/3,.77,.45),(50.26,2.5,.79,.61),
      (52.25,2.5,.66,.45),(53.45,2*U,.81,.32),(55.8,2*U,.98,.68),
      (56.52,2*U,.91,.64),(57.46,2,.81,.25),(60.8,2,.55,.44),
      (65,2,0,.05)],.545,.21)
call([(57.6,1,0,.1),(60.2,1,.72,.45),(61.2,8/9,.64,.27),
      (62.2,8/9,.52,.3),(63.05,1,.55,.2),(66.5,1,0,.03)],.39,-.19,True)
# Late energy in a vaulted cistern. Early reflections are individually
# traced. The high frequencies die into the stone before the deep modes.
n=2**21
freq=np.fft.rfftfreq(n,1/sr)
t=T[:sr*7]
for ch in [0,1]:
    src=send[:,ch]*.52+send[:,1-ch]*.48
    spectrum=np.fft.rfft(src,n)
    total=0
    for tau,cutoff,g in [(1.49,1040,.49),(.7,4400,.28)]:
        ir=rng.normal(size=len(t))*ease((t-.089)/.15)*np.exp(-t/tau)
        ir*=g/np.linalg.norm(ir)
        total+=np.fft.rfft(ir,n)/(1+(freq/cutoff)**4)**.5
    for delay,g in [(.056,.22),(.109,.16),(.173,.099),(.291,.088)]:
        j=int(sr*delay*(1+.156*ch))
        track[j:,ch]+=g*src[:-j]
    track[:,ch]+=np.fft.irfft(spectrum*total,n)[:len(track)]
track*=(ease((T-8)/3)*ease((71-T)/6))[:,None]
track*=.032/np.sqrt(np.mean(track[10*sr:66*sr]**2))
audio=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-ar','48000','-f','f32le','-'],input=track.astype('<f4').tobytes()),'<f4').reshape(-1,2).copy()
audio[:8*48000]=0
audio[71*48000:]=0
assert audio.shape==(80*48000,2) and np.all(np.isfinite(audio))
print('peak',np.max(abs(audio)),'section RMS',np.round(np.sqrt((audio**2).reshape(16,-1).mean(axis=1)),4))
audio.tofile(dest/'03.raw')
