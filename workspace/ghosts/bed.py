"""Keep the Resolve tuning. Re-space whole pluck groups over one continuous orbit."""
import numpy as np
import subprocess as sp
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'runs'/'ghosts'
sr=48000
def read(path):
    data=sp.check_output(['ffmpeg','-v','error','-i',str(path),'-f','f32le','-'])
    return np.frombuffer(data,'<f4').reshape(-1,2)
def write(path,x):
    sp.run(['ffmpeg','-v','error','-y','-f','f32le','-ar','48000','-ac','2','-i','-','-c:a','pcm_s24le',str(path)],input=x.astype('<f4').tobytes(),check=True)
if __name__=='__main__':
    source=read(out.parent/'periapsis-riff'/'Silk-Resolve.wav')
    # Leave each attack and its sympathetic response untouched. Crossfade only
    # the space between gestures, with the second phrase answering the first.
    offsets=[0,53.7,106.3,157.4,211.5,266.1,317.9,371.7,424.1]
    for i in range(6):
        t=i*80
        id=f'{i+1:02}'
        silk=np.zeros((sr*80,2),np.float32)
        for start in offsets:
            j=round((start-t)*sr)
            a=max(0,-j); b=min(len(source),len(silk)-j)
            if b>a:silk[j+a:j+b]+=source[a:b]
        if i==5:silk[-3*sr:]*=np.linspace(1,0,3*sr)[:,None]
        orbit=np.fromfile(out/f'{id}-orbit.raw','<f4').reshape(-1,2)
        silk.tofile(out/f'{id}-silk.raw')
        bed=.69*orbit+1.22*silk
        write(out/f'{id}-bed.wav',bed)
        print(id,np.sqrt((bed*bed).mean()),np.max(abs(bed)))
