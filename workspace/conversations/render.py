"""Score, synthesize, and print one continuous Conversations performance."""
from pathlib import Path
import argparse
import json
import sys
import tempfile
import subprocess as sp
import numpy as np
import below
import names

HERE=Path(__file__).resolve().parent
RUN=HERE.parent/'runs'
OUT=RUN/'conversations'
ROLES=('high','low','names','color')
DURATION=480
RATE=48000
BASE=44*2**(-727/1200)*7.5

class Score:
    def __init__(self):
        self.scenes=[]
        self.lines=[]
        self.events={key:[] for key in ROLES}
        self.curve=[(0,1,1),(480,1,1)]

    def scene(self,start,end,title,description):
        self.scenes.append(dict(start=start,end=end,title=title,description=description))

    def fabric(self,points):
        self.curve=points

    def call(self,keys,level,pan,low=False):
        self.voice('low' if low else 'high',keys[0][0],keys[-1][0],keys)
        self.events['low' if low else 'high'].append((below.call,(keys,level,pan,low)))

    def cantor(self,start,end,path,pan,gain,scale,vowels,attack=1.5,fade=2.1):
        self.voice('names',start,end,path)
        self.events['names'].append((names.cantor,(start,end,path,pan,gain,scale,vowels,attack,fade)))

    def voice(self,role,start,end,keys):
        assert 0<=start<end<=480
        path=[[float(k[0]),round(float(1200*np.log2(k[1])),2)] for k in keys]
        self.lines.append(dict(role=role,start=start,end=end,path=path))

    def bell(self,start,ratio,level,pan,hold=1,light=0):
        self.events['color'].append((below.bell,(start,ratio,level,pan,hold,light)))

    def extra(self,start,audio,pan=0):
        self.events['color'].append((None,(start,np.asarray(audio,dtype='f'),pan)))

    def validate(self):
        end=4
        for sc in self.scenes:
            assert end+4<=sc['start']<sc['end']<=472,sc
            end=sc['end']
        for role in ROLES[:3]:
            assert self.events[role],role
        assert self.scenes
        for line in self.lines:
            if not any(sc['start']<=line['start'] and line['end']<=sc['end'] for sc in self.scenes):
                print('Check phrase near scene boundary',line['start'],line['end'])
        assert all(p[0]<q[0] for p,q in zip(self.curve,self.curve[1:]))
        assert np.all((np.array(self.curve)[:,1:]>=.65)&(np.array(self.curve)[:,1:]<=1.35))

def room(x,role,sr,seed):
    """Overlap-add stereo IR. Keep each room fixed across phrase boundaries."""
    choir=role=='names'
    rng=np.random.default_rng(seed)
    n=2**(20 if choir else 19)
    hop=n//2
    hz=np.fft.rfftfreq(n,1/sr)
    t=np.arange((6 if choir else 7)*sr)/sr
    for ch in range(2):
        impulse=0
        if choir:
            ir=rng.standard_normal(len(t))*np.exp(-t*1.03)*names.ease((t-.045)/.32)
            ir/=np.linalg.norm(ir)
            for dt,vol in [(.052,.22),(.091,.15),(.146,-.13),(.265,.081)]:
                ir[round(sr*dt*(1+.115*ch))]+=vol
            impulse=np.fft.rfft(ir,n)*(1-np.exp(-(hz/145)**2))/(1+(hz/2500)**2)
            direct=.77*x[:,ch]+.23*x[:,1-ch]
        else:
            for tau,cutoff,g in [(1.49,1040,.49),(.7,4400,.28)]:
                ir=rng.normal(size=len(t))*below.ease((t-.089)/.15)*np.exp(-t/tau)
                ir*=g/np.linalg.norm(ir)
                impulse+=np.fft.rfft(ir,n)/(1+(hz/cutoff)**4)**.5
            direct=.52*x[:,ch]+.48*x[:,1-ch]
        wet=np.zeros(len(x),'f')
        for j in range(0,len(x),hop):
            signal=direct[j:j+hop]
            if signal.any():
                ir_out=np.fft.irfft(np.fft.rfft(signal,n)*impulse,n)
                wet[j:j+n]+=ir_out[:len(wet[j:j+n])]
        if choir:
            wet*=.66*np.sqrt(np.mean(direct**2)/max(1e-18,np.mean(wet**2)))
        else:
            for delay,g in [(.056,.22),(.109,.16),(.173,.099),(.291,.088)]:
                j=int(sr*delay*(1+.156*ch))
                wet[j:]+=g*direct[:-j]
            wet*={'high':.97,'low':.66,'color':.71}[role]
        yield ch,wet

def synth(score,role,seed,target):
    choir=role=='names'
    sr=RATE if choir else 24000
    x=np.zeros((sr*480,2),'f')
    if choir:
        names.room=x
        names.rng=np.random.default_rng(seed)
    else:
        below.track=x
        below.rng=np.random.default_rng(seed)
    for fn,args in score.events[role]:
        if fn: fn(*args)
    names.room=below.track=None
    y=x*(.76 if choir else 1.)
    if x.any():
        for ch,wet in room(x,role,sr,212 if choir else 104):
            y[:,ch]+=wet
    del x
    y*=dict(high=.127,low=.127,names=.049,color=.127)[role]
    if role=='color':
        for fn,args in score.events[role]:
            if fn:continue
            start,a,pan=args
            if a.ndim==1:a=a[:,None]
            j=round(start*sr)
            assert 0<=j<len(y)
            y[j:j+len(a)]+=a[:len(y)-j]*(np.sqrt([1-pan,1+pan])*.12)
        score.events[role].clear()
    if choir:
        y.tofile(target)
    else:
        with target.open('wb') as f:
            sp.run(['ffmpeg','-v','error','-f','f32le','-ar','24000','-ac','2','-i','-','-ar','48000','-f','f32le','-'],input=memoryview(y).cast('B'),stdout=f,check=True)
    print(role,len(score.events[role]),round(float(np.mean(y**2)**.5),5),flush=True)

def controls(score,start,size):
    t=np.arange(start,start+size)/RATE
    env=np.zeros(size,'f')
    for sc in score.scenes:
        if sc['start']>t[-1] or sc['end']<t[0]:continue
        env+=below.ease((t-sc['start'])/1.6)*below.ease((sc['end']-t)/4)
    moments,p,s=np.array(score.curve).T
    return env[:,None],*[1+env[:,None]*(np.interp(t,moments,v).astype('f')[:,None]-1) for v in (p,s)]

def bed(i):
    return [np.memmap(RUN/'ghosts'/f'{i+1:02}-{n}.raw','<f4','r').reshape(-1,2) for n in ('orbit','silk')]

def blocks(score,files):
    stems=[np.memmap(f,'<f4','r',shape=(480*RATE,2)) for f in files]
    for i in range(6):
        orbit,silk=bed(i)
        for k in range(0,80,10):
            offset=(80*i+k)*RATE
            env,p,s=controls(score,offset,10*RATE)
            sl=slice(k*RATE,(k+10)*RATE)
            yield orbit[sl]*.69*p,silk[sl]*1.22*s,[a[offset:offset+10*RATE]*env for a in stems],env

def publish(score,index,tmp,meta):
    files=[tmp/(role+'.raw') for role in ROLES]
    total=active=0
    for a,b,roles,env in blocks(score,files):
        total+=np.sum(sum(roles)**2,dtype=float)
        active+=np.sum(env**2,dtype=float)*2
    level=.031/np.sqrt(total/active)
    assert .3<level<4
    peak=worst=0
    amps=[[] for _ in range(6)]
    with (tmp/'mix.raw').open('wb') as f:
        for a,b,roles,env in blocks(score,files):
            lanes=[a,b]+[v*level for v in roles]
            mix=np.asarray(sum(lanes),dtype='<f4')
            assert np.isfinite(mix).all()
            assert np.max(abs(sum(roles)[env[:,0]==0]),initial=0)==0
            peak=max(peak,abs(mix).max())
            for sign in (1,-1):
                worst=max(worst,sum(np.maximum(sign*v,0) for v in lanes).max())
            for amp,v in zip(amps,lanes):
                amp.extend(np.round(np.sqrt(np.mean(v.reshape(40,-1)**2,axis=1)).astype(float),5).tolist())
            mix.tofile(f)
    print('gain',round(level,4),'peak',peak,'worst',worst,flush=True)
    assert peak<.95
    meta.update(gain=level,peak=float(peak),worst=float(worst),amp=amps,scenes=score.scenes,
                lines=score.lines,curve=score.curve)
    (tmp/'meta.json').write_text(json.dumps(meta,ensure_ascii=False))
    sp.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','48000','-ac','2','-i',tmp/'mix.raw','-c:a','pcm_s24le',tmp/'mix.wav'],check=True)
    for f in files:f.replace(OUT/(index+'-'+f.name))
    (tmp/'mix.wav').replace(OUT/(index+'.wav'))
    (tmp/'meta.json').replace(OUT/(index+'.json'))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('piece',choices=[f'{i:02}' for i in range(1,9)])
    index=parser.parse_args().piece
    sys.path.insert(0,str(HERE/index))
    import score
    OUT.mkdir(parents=True,exist_ok=True)
    s=Score()
    score.compose(s)
    s.validate()
    print(index,score.TITLE,len(s.scenes),len(s.lines),flush=True)
    meta=dict(id=index,title=score.TITLE,story=score.STORY,turn=score.TURN,extras=score.EXTRAS)
    with tempfile.TemporaryDirectory(dir=OUT,prefix=index+'-') as d:
        for i,role in enumerate(ROLES):
            synth(s,role,int(index)*711+i,Path(d)/(role+'.raw'))
        publish(s,index,Path(d),meta)

if __name__=='__main__':main()
