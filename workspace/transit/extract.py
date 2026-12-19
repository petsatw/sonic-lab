import numpy as np
from pathlib import Path
import subprocess, json
root=Path(__file__).resolve().parents[1]/'runs'/'periapsis-riff'
x=np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(root/'Voice riff.m4a'),'-ar','12000','-ac','1','-f','f32le','-']),np.float32).astype(float)
def track(x):
 for i in range(0,len(x)-1080,120):
    y=x[i:i+1080];y=y-y.mean()
    r=np.correlate(y,y,'full')[1079:]
    e=np.r_[0,np.cumsum(y*y)];n=np.arange(250);r=2*r[:250]/(e[-1-n]+e[-1]-e[n]+1e-9)
    peaks=np.where((r[1:-1]>r[:-2])&(r[1:-1]>r[2:]))[0]+1
    peaks=peaks[(peaks>38)&(peaks<190)]
    if not len(peaks): continue
    p=peaks[np.argmax(r[peaks]>.92*r[peaks].max())]
    k=p+.5*(r[p-1]-r[p+1])/(r[p-1]-2*r[p]+r[p+1])
    yield (i/12000+.045,12000/k,np.std(y),r[p])
# The second phrase crosses 310 Hz. The peak at 316–321 Hz has a
# harmonic at 632–642 Hz, not at 158 Hz. Correct the double-period fit.
phrases=[(.74,12.60),(13.23,26.74),(27.44,37.305),(37.765,47.36)]
t,hz,rms,c=np.array(list(track(x))).T
hz[(t>18.25)&(t<26.74)&(hz<191)]*=2
anchor=44*2**(-727/1200)*7.5
# The raised neighbors and the falls into the resting pitch are deliberate.
# Transpose every point together. Never infer targets for individual notes.
score=[]
for a,b in phrases:
 good=(t>=a)&(t<b)&(c>.72)&(rms>.013)&(hz>160)&(hz<352)
 tt=t[good]; pitch=np.log2(hz[good]);level=np.log(rms[good])
 def smooth(v,dt,now):
    w=np.exp(-.5*((tt-now)/dt)**2)
    return np.dot(v,w)/w.sum()
 data=[]
 for now in np.arange(a,b,.02):
    data.append([round(now,4),round(2**smooth(pitch,.036,now),3),None,
                 round(np.exp(smooth(level,.116,now)),5)])
 score.append(dict(start=a,end=b,points=data))
rest=np.median([p[1] for p in score[-1]['points'] if 40.9 <= p[0] < 45.9])
for phrase in score:
 for point in phrase['points']:
    point[2]=round(point[1]*anchor/rest,3)
# Rephrase in time only. Keep the quick turns at their original speed.
# Source seconds -> performance seconds, including the lead-in.
for phrase,anchors in zip(score,[
    [[.74,5.9],[3.6,8.76],[7.78,12.94],[8.22,13.38],[12.60,17.96]],
    [[13.23,18.65],[18.36,23.78],[19.7,25.12],[25.95,33.40],[26.74,34.19]],
    [[27.44,35.0],[31.4,38.96],[34.86,42.42],[37.305,45.12]],
    [[37.765,46.04],[38.8,47.075],[39.70,48.52],[40.63,49.45],[45.9,56.8],[47.36,58.26]]
]):
    phrase['timing']=anchors
print(f'Final hold {rest:.2f} Hz to {anchor:.2f} Hz, uniform shift {1200*np.log2(anchor/rest):+.2f} cents')
(root/'line.json').write_text(json.dumps(score,separators=(',',':')))
