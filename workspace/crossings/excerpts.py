"""Two short unlabelled cuts each. Keep these separate from the final album."""
from pathlib import Path
import argparse
import numpy as np
import subprocess as sp

run=Path(__file__).resolve().parents[1]/'runs'/'crossings'
folder=run/'listen'
folder.mkdir(exist_ok=True,parents=True)
times=[(121,312),(242,321),(94,330),(50,362),(18,242),(151,286),(144,371),(74,404),
       (220,394),(36,275),(142,340),(155,391)]
# Anonymize sequence. Each letter contains two different views of one piece.
order=[4,7,3,1,6,5,8,2]

def cut(i,t,n=7):
    y=sp.check_output(['ffmpeg','-v','error','-ss',str(t),'-t',str(n),'-i',run/f'{i:02}'/'mix.wav','-ac','1','-ar','16000','-f','f32le','-'])
    a=np.frombuffer(y,'<f4').copy()
    assert len(a)==n*16000
    env=np.sin(np.linspace(0,np.pi/2,3800))**2
    a[:len(env)]*=env
    a[-len(env):]*=env[::-1]
    return a

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('indexes',nargs='*',type=int)
    args=p.parse_args()
    for i in args.indexes or order:
        letter=chr(65+order.index(i))
        x=np.concatenate([cut(i,t) for t in times[i-1]])
        x*=min(.13/max(x.std(),.0001),.88/abs(x).max())
        print(letter,i,times[i-1],round(float(x.std()),4))
        sp.run(['ffmpeg','-y','-v','error','-ar','16000','-f','f32le','-i','-','-c:a','pcm_s16le',folder/(letter+'.wav')],input=x.tobytes(),check=True)
