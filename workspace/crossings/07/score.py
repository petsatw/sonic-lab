"""A Copy of a Copy. What comes back through the splice after each pass?"""
from pathlib import Path
from functools import lru_cache
import subprocess as sp
import json
import sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import ensemble as e
out=e.folder(__file__)
sr=e.SR
deck=e.bus(out,'source')
mix=e.bus(out,'master')
scraps=e.bus(out,'return')
U=2**(110/1200)
rng=np.random.default_rng(20023)

@lru_cache(maxsize=14)
def lab(id,ratio,mode,shape=()):
    sec={'11':11,'16':15,'06':18}[id]
    args=dict(id=id,ratio=ratio,mode=mode,sec=sec,shape=shape)
    a=np.frombuffer(sp.check_output(['node',Path(__file__).with_name('reel.mjs'),json.dumps(args)]),'<f4').reshape(-1,2).copy()
    a*=e.cos(np.arange(len(a))[::-1]/sr/2)[:,None]
    print(id,ratio,mode,a.std(),np.max(abs(a)),flush=True)
    return a/max(a.std(),a.max()/14,.0001)

def moth(start,root,shape,pulse):
    # Each new chord is inscribed across all eight wing resonators.
    a=lab('11',root,2,tuple(v/root for v in shape))
    for dt,vol,side in pulse:
        e.add(mix,start+dt,a,vol,side)

def roll(id,at,note,mode,vol,pan,back=False):
    x=lab(id,note,mode)
    if back:x=x[::-1]*e.cos(np.arange(len(x))[::-1]/sr/.32)[:,None]
    e.add(mix,at,x,vol,pan)

def phrase(part,start,vol,side,*score):
    # time, pitch, syllabic length before pivot, strength
    keys=[];flow=[]
    for j,(at,p,d,v) in enumerate(score):
        keys.extend([(at,p),(at+d,p)])
        flow.extend([(at,v*.77),(at+d*.55,v),(at+d,.72*v)])
    end=at+d
    if part=='p':
        x=e.pipe(keys,flow,vol,side)
    else:
        upper=part=='h'
        h=e.sing(end,keys,side,vol,1.117 if upper else .872,
                 (.22,.68,.06,.88,.29,.13) if upper else (.1,.34,.7,.39,.58,.05),
                 min(1.8,end*.09),min(3,end*.17))
        x=h*np.interp(np.arange(len(h))/sr,*np.array(flow).T)[:,None]
    e.add(deck,start,x)

def copy(a,b,to,speed,vol,side,wear=0,reverse=False):
    # Tape heads wobble slowly. Each successive pass sheds a little more treble.
    signal=deck[round(a*sr):round(b*sr)].copy()
    if reverse:signal=signal[::-1]
    t=np.arange(int(len(signal)/speed),dtype='f')/sr
    u=t*sr*speed+wear*(65*np.sin(t*2.45)+9*np.sin(t*8.2))
    u=u.clip(0,len(signal)-2)
    i=u.astype(np.int32)
    x=signal[i]+(u-i)[:,None]*np.diff(signal,axis=0)[i]
    if wear:
        f=np.fft.rfftfreq(len(t),1/sr)
        for ch in [0,1]:
            spec=np.fft.rfft(x[:,ch])
            x[:,ch]=np.fft.irfft(spec/(1+(f/(2800/(wear+.3)))**3),len(t))
        x=.22*np.tanh(x/.22)
    env=e.cos(t/.23)*e.cos((t[-1]-t)/.65)
    e.add(scraps,to,x,vol*env,side)

# One 9-second original, notated twice with a different ending.
phrase('p',2,.105,-.12,(0,1.5,1.41,.63),(1.54,1.25,.28,.8),(1.98,4/3,.38,.79),(2.62,1.25,1.11,.72),(4.15,U,2.19,.98),(6.92,1,2.74,.82))
phrase('p',17,.089,.32,(0,1.5,.95,.77),(1.2,1.25,.28,.72),(1.64,4/3,.44,.89),(2.36,1.25,2.3,.64),(5,8/9,2,.72))
phrase('p',26,.055,.0,(0,.75,3,.71),(3.45,1,4.3,.84))
roll('16',6,1,0,.014,.15)
copy(2,11.6,14.7,1,.33,-.74,1)
copy(2,11.6,26,.75,.24,.75,2,True)
copy(2,5.5,38,.5,.31,-.3,3)
# The two singers correct different things about the memory.
phrase('l',56,.115,-.21,(0,.5,5.2,.94),(5.8,.75,2,.9),(8.1,2/3,1,.79),(9.5,.625,4,.87),(14,.5,5,.62))
phrase('h',68,.099,.23,(0,1.25,4.6,.88),(5,1.5,2,.96),(7.25,5/3,1.62,.71),(9.4,1.5,5.6,.71))
phrase('l',82,.128,-.45,(0,5/6,3.3,.88),(3.86,.75,1.17,.62),(5.22,5/8,5.6,.95))
phrase('h',91,.105,.1,(0,5/3,1.42,.86),(1.81,1.5,2,.78),(4,4/3,3.36,.84),(7.9,1.25,4,.96),(12.2,10/9,5,.74))
phrase('l',99,.09,-.3,(0,5/8,5,.88),(5.38,.75,3,.55),(8.73,5/6,5,.83))
for t,r,g in [(51,.5,.019),(77,.75,.021),(97,5/8,.016),(108,5/6,.01)]:roll('06',t,r,0,g,-.1)
copy(68,82,102,.5,.32,.72,1.4)
# The machine develops a stutter. Fundamental switches from root to flat seventh.
for i in range(17):
    start=135+3*i+.078*i*i
    pos=2+[0,1.4,2.5,4.02,1.4,2.48][i%6]
    copy(pos,pos+.83+(i%4)*.32,start,[8/9,4/3,16/9,8/9][i%4],.65,.72*np.sin(i*4),.43,i%3==1)
    if i in (1,3,6,10,13,14):roll('16',start-.26,4/9 if i<9 else 2/3,2,.014,.35)
# A fold in the tape returns in two channels at unequal intervals.
for t,r in [(141.2,1),(160.8,4/3),(186.5,2/3),(209.1,.5)]:
    for i in range(7):
        copy(3.28,4.05,t+.39*i+.011*i*i,r,.69*.82**i,.77*(-1)**i,1+i*.24)
for i in range(8):
    phrase('l',136+i*8.74,.122,-.32,(0,[4/9,2/3,7/9,5/9][i%4],.73,.73),(.94,[2/3,5/9,4/9][i%3],1.75,.81))
for i in range(6):
    phrase('p',153+i*7.93,.074,.3,(0,10/9,.68,.94),(.82,4/3,.53,.9),(1.49,14/9,.36,.74),(2,16/9,1.72+i*.25,.74))
phrase('h',179,.088,-.32,(0,16/9,3.21,.76),(3.77,20/9,5,.75),(9.2,2,3.8,.79),(13.42,16/9,4.3,.7))
phrase('h',200,.101,.1,(0,2,3.8,.89),(4.3,14/9,3.1,.72),(7.82,4/3,5,.74))
# A side of tape heard entirely backwards beneath unaccompanied new words.
copy(56,80,223,.5,.41,.27,1.6,True)
roll('06',229,2/3,1,.023,.3,True)
phrase('h',236,.086,-.11,(0,4/3,4.8,.7),(5.6,7/6,4.3,.85),(10.52,6/5,2.12,.98),(13.01,7/6,3.1,.71),(16.86,1,8.7,.85))
phrase('h',269,.087,.27,(0,1,6,.9),(6.64,7/6,3.1,.95),(10.21,4/3,4,.83),(14.85,3/2,8,.64))
roll('16',274,.5,1,.022,-.1,True)
# A trio in increasingly close imitation. The two reels advance at different speeds.
for j,(at,r) in enumerate([(309,1),(328,6/5),(344,4/3),(357,1.5),(367,4/3),(375,6/5),(381,1)]):
    d=[1,.87,.71,.59,.51,.42,.31][j]
    phrase('l',at,.115,-.3,(0,r/2,4*d,.89),(4.41*d,r*.75,2.7*d,.86),(7.5*d,r*2/3,2.9*d,.82))
    phrase('h',at+4*d,.077,.35,(0,r*1.5,d*1.56,.75),(d*2,r*4/3,d*4,.95),(d*6.54,r,d*4,.84))
    phrase('p',at+7*d,.086,-.04,(0,r*2,1.17*d,.77),(1.5*d,r*1.5,1.11*d,.92),(2.89*d,r*1.6,d*1.46,.82),(d*4.8,r*1.5,d*2.1,.96))
    roll('16',at,r/2,1,.021,-.12)
    copy(at,at+5*d,at+12*d,1.5,.32,.7,1)
phrase('p',391,.097,.21,(0,2,1,.62),(1.19,2.4,1.75,.75),(3.1,2,2.6,.86),(5.87,16/9,1.3,.89),(7.48,1.5,3,.7))
phrase('l',394,.108,-.46,(0,2/3,2,.79),(2.8,3/4,4,.93),(7.9,.5,4,.7))
# The first phrase survives, now sung in two different lengths.
copy(2,11.7,421,.5,.54,-.45,2.1)
phrase('l',426,.103,.1,(0,.75,2.5,.78),(2.91,5/8,3,.89),(6.31,.5,5,.9))
phrase('p',437,.089,.21,(0,1.5,2.7,.68),(3,1.25,.67,.69),(3.85,4/3,.98,.8),(5.22,1.25,3.64,.72),(9.84,U,5.26,.84),(16,1,7.76,.84))
roll('06',450,.5,0,.014,.17)
copy(4.58,5.9,463,.5,.19,-.44,3)
e.IR(scraps,seconds=6,decay=1.42,delay=.08,cutoff=2300,wet=.79)
e.IR(deck,seconds=3,decay=.7,delay=.12,cutoff=3200,wet=.42)
for j in range(0,e.N,sr*6):
    sl=slice(j,j+sr*6)
    t=np.arange(j,j+sr*6)/sr
    env=np.interp(t,[0,26,42,56,78,130,172,208,240,295,335,376,397,429,449,477],[.37,.25,.6,.43,.28,.48,.23,.5,.14,.59,.31,.25,.16,.55,.31,.59])
    mix[sl]+=(deck[sl]+scraps[sl]+e.bed('orbit')[sl]*env[:,None])
openw=(.75,1,1.5,2,2.5,3,4,4.5)
third=(.75,5/4,1.5,5/3,2.5,3,10/3,4.5)
dark=(.5,.75,1,6/5,1.5,2,2.4,3)
moth(0,.5,openw,[(t,.014,.33*np.sin(t)) for t in [0,15.2,31.5,41,43.4,49.6,116,120,123,127,130,214,218,296,299,305,408,412,421,442,455,464,468]])
moth(0,5/8,third,[(t,.017,-.35) for t in [55,66,74,87,94,102,108]])
moth(134,4/9,tuple(r*8/9 for r in openw),[(3*i+.078*i*i,.011 if i%3 else .018,(-1)**i*.4) for i in range(18)])
moth(0,.5,dark,[(t,.015,.6*np.cos(t)) for t in [226,249,265,276,286,308,315,323,328,337,343,355,362,371,379,385,390,397]])
mix[-sr*6:]*=e.cos(np.linspace(1,0,sr*6))[:,None]
mix*=1.19
e.print_mix(out,mix)
e.info(out,'A Copy of a Copy','Every replay loses a little of the opening phrase. The singers eventually have to put it back together by ear.',['Oxide Atlas','Wax Archive'],[
 (0,'The original','Cedar alone','Listen for the little turn between the two longer notes.'),
 (51,'Two witnesses','Baritone + alto','The two singers remember different endings. A bronze disc plays the alto back at half speed.'),
 (133,'A torn edge','Baritone, cedar, then alto','An uneven loop catches on a splice. The live replies grow further apart.'),
 (222,'The other side','Alto + tape','An alto leans against her earlier self, playing backwards.'),
 (308,'Runaway reels','All three','Their entries crowd together as the machine speeds up.'),
 (420,'By ear','Baritone + cedar','The opening returns at half speed. The pipe has time now to finish its thought.')])
