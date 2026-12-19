"""All the Stations at Once"""
from pathlib import Path
import sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import ensemble as e
SR=e.SR
R=e.R
out=e.folder(__file__)

rng=np.random.default_rng(921775)
u=rng.uniform
pi=np.pi
def time(d):
    return np.arange(round(d*SR))/SR

def grit(d,bands,decay,attack=.00035):
    t=time(d)
    hz=np.fft.rfftfreq(len(t),1/SR)
    shape=sum(g*np.exp(-.5*((hz-f)/b)**2) for f,b,g in bands)
    raw=np.fft.irfft(shape*np.fft.rfft(rng.normal(size=len(t))),n=len(t))
    return raw/np.std(raw) * e.ease(t/attack)*np.exp(-t/decay)*e.ease((d-t)/.012)

from functools import lru_cache
a=2**(1/12)
def hz(k):
    return R*a**k
def swell(t,d):
    return e.ease(t/d)

@lru_cache(36)
def key(k):
    f=hz(k)
    # A small straight-strung upright, the two outer courses still disagree.
    width=1.5+.8*abs(k)/17
    tau=1.6*(180/f)**.44
    dur=min(6,tau*4.5)
    t=time(dur)[::3]
    signal=np.zeros_like(t)
    for det,gain in [(-width,.39),(width*.39,.66),(width*1.9,.31)]:
        phase=2*pi*f*2**(det/1200)*(t-.00025*np.exp(-t/.34))+u(-.016,.016)
        B=.00012+.000016*(k/6)**2
        for h in range(1,min(26,int(7210/f))):
            freq=f*h
            gain_board=.77+.65*np.exp(-((freq-270)/137)**2)+.47*np.exp(-((freq-884)/200)**2)
            amp=2.35*np.sin(.137*pi*h)/h**1.45*gain*gain_board
            amp*=1/(1+(freq/2620)**2)
            mod=h*np.sqrt(1+B*(h*h-1))
            decay=.39*np.exp(-t*h**.49/tau)+.61*np.exp(-t*h**1.21/(tau*.38))
            signal+=amp*np.sin(phase*mod+.53*h)*decay
    signal*=swell(t,.0027)*swell(dur-t,.25)
    s=np.interp(time(dur),t,signal)
    w=grit(.19,[(92,39,1),(347,130,.33),(1721,872,.077)],.024,.0014)
    s[:len(w)]+=.109*w
    return s.astype('f')

def piano(dst,at,k,d,gain,pan=0):
    x=key(k)[:int((d+.35)*SR)]
    t=np.arange(len(x))/SR
    e.add(dst,at,x,gain*swell(d+.35-t,.35),pan+.014*k)

def arc(t,notes,bend=.17):
    p=[]
    for i,(x,k) in enumerate(notes):
        if i:
            p.append((max(x-bend,x*.36+notes[i-1][0]*.64),notes[i-1][1]))
        p.append((x,k))
    return e.glide(t,p) if len(p)>1 else t*0+p[0][1]

def slide(dst,at,notes,d,gain,pan=0):
    t=time(d)
    k=arc(t,notes,.31)
    k+=.154*np.sin(2*pi*(4.55*t+.087*np.sin(4.16*t)))*swell(t,.41)-.36*np.exp(-t/.047)
    # magnetic pickup near the bridge
    ph=2*pi*R*np.cumsum(a**k)/SR
    s=np.zeros_like(t)
    for h in range(1,13):
        env=np.exp(-t*(h**.98)/(d*2.7))
        s+=np.sin(.174*pi*h)*np.sin(ph*h+.74*h)*env/h**1.42
    s=np.tanh(1.85*s)*swell(t,.024)*swell(d-t,min(.58,d*.48))
    e.add(dst,at,s,gain,pan)
    e.add(dst,at+.117,s,gain*.16,-pan)

def organ(dst,at,k,d,gain,pan=0,reed=False):
    t=time(d)
    f=hz(k)*u(.998,1.002)
    phase=2*pi*f*(t+.00031*np.sin(2*pi*t*5.73+1.8*at)) + u(-pi,pi)
    if reed:
        h=[1,.53,.47,.29,.34,.13,.17,.1,.045]
        phase+=.43*np.exp(-t/.013)
    else:
        h=[1,.41,.13,.085]
    s=sum(v*np.sin(i*phase+.89*i*i) for i,v in enumerate(h,1))
    s*=swell(t,.026 if reed else .14)*swell(d-t,min(d*.35,.18))
    s*=.9+.10*np.cos(2*pi*5.73*t+at*1.8)
    e.add(dst,at,s,gain,pan)

# A bar has three beats at home, four on the steel station and six on the carousel.
# First entry is the bass, the rest form a hand position.
A=[(-12,-5,-1,4,7),(-13,-8,-1,5,8),(-15,-8,0,4,8),(-17,-5,-2,4,7),
   (-19,-7,-3,0,4),(-19,-7,-4,-1,2),(-22,-10,-3,0,4),(-17,-5,-1,2,5)]
B=A[:4]+[(-19,-7,-3,0,7),(-20,-8,-4,-1,5),(-17,-5,-1,2,5),(-12,-5,-1,4,9)]
C=[(-9,-3,0,4,7),(-15,-6,-2,3,7),(-10,-3,0,4,6),(-17,-5,-1,2,6),
   (-11,-5,2,5,8),(-20,-8,-1,5,9),(-15,-8,0,4,9),(-17,-5,0,2,5)]
def keys(dst,t0,bar,chords,level,pan=0,spray=0):
    for i,(bass,*notes) in enumerate(chords):
        at=t0+bar*i
        piano(dst,at,bass,bar*.92,level*1.08,pan)
        if i%4==3:
            piano(dst,at+.688*bar,bass+7,bar*.23,level*.87,pan)
        for b in range(1,3):
            for j,k in enumerate(notes):
                if b==2 and (j==0 or i%4==2):continue
                when=at+bar*b/3+.012+.012*j+u(-.012,.012)
                piano(dst,when,k,bar*(.285 if b==1 else .167),level*u(.36,.59),pan)
        if i%4 in [1,3]:
            for j,k in enumerate([notes[1],notes[-1],notes[2]+12]):
                piano(dst,at+bar*(.772+.077*j),k+12*(j==0),.72,level*(.49+j*.07),pan)
        if spray:
            run=[bass+12,*notes,*[n+12 for n in notes[1:]],notes[-1]+17,notes[2]+24]
            for j in range(15):
                k=run[j if j<10 else 18-j]
                piano(dst,at+j*bar/15+u(-.006,.006),k,bar*.59,level*spray*u(.47,.78),pan+.29*np.sin(pi*j/7+i))

# Each fragment is a complete breath. All positions within the breath are absolute beats.
song=[
 (-.58,2.33,[(-.58,4),(0,7),(1.48,9),(1.92,7)]),
 (2.45,5.53,[(2.45,4),(3,5),(4.41,4),(4.93,-1)]),
 (5.73,8.21,[(5.73,-1),(6.08,0),(7.08,4),(7.73,8)]),
 (8.36,11.31,[(8.36,8),(9,7),(10.6,4)]),
 (11.8,14.67,[(11.8,7),(12.18,12),(13.37,11),(14.04,9)]),
 (14.85,17.38,[(14.85,8),(16.41,5),(16.91,2)]),
 (17.82,20.74,[(17.82,2),(18.43,4),(19.54,7),(20.,9)]),
 (20.91,23.26,[(20.91,5),(21.96,4),(22.4,2),(22.89,-1)])]
last=song[:4]+[(11.8,15.61,[(11.8,7),(12,9),(13.12,12),(13.79,14),(14.89,16)]),
 (15.85,18.43,[(15.85,17),(16.96,14),(17.98,11)]),
 (18.72,23.58,[(18.72,9),(19.67,7),(20.15,1.1),(21.09,0)])]

def cantor(dst,at,notes,d,vol,pan,high=True,nostalgia=True):
    # Breath envelopes retain the identity of the two singers. Late vibrato on old records.
    if len(notes)==1:notes=[notes[0],(d,notes[0][1])]
    x=e.sing(d,[(t,a**k) for t,k in notes],pan=pan,gain=vol,scale=1.095 if high else .884,
             vowels=(.03,.66,.86,.29,.06) if high else (.16,.65,.28,.47,.13),attack=min(.13,d*.21),fade=min(.38,d*.26))
    if nostalgia:
        t=np.arange(len(x))/SR
        delay=.00043*np.sin(t*2*pi*u(4.79,5.67)+.13*np.sin(t*9))*swell(t,.49)
        y=np.interp((t+delay)*SR,np.arange(len(t)),x.mean(1))
        e.add(dst,at,y,1,pan)
    else:e.add(dst,at,x)

def croon(dst,t0,bar,lines,level,pan,shift=0):
    for start,end,notes in lines:
        keys=[]
        for j,(b,k) in enumerate(notes):
            if j:keys.append(((b-start)*bar/3-min(.186,(b-notes[j-1][0])*bar*.19),keys[-1][1]))
            keys.append(((b-start)*bar/3,k+shift))
        cantor(dst,t0+start*bar/3,keys,(end-start)*bar/3,level*u(.84,1.02),pan,shift>=2)

steel=[
 (0,1.75,[(0,11),(.37,14),(.57,16),(.93,17),(1.12,17),(1.29,16)]),
 (1.79,2.51,[(1.79,14),(1.98,12),(2.33,9)]),
 (2.61,3.81,[(2.61,7),(2.86,11),(3,10),(3.47,7)]),
 (3.91,5.42,[(3.91,9),(4.11,7),(4.43,9),(4.88,12),(5.06,11),(5.33,8)]),
 (5.44,6.86,[(5.44,5),(5.72,4),(6,2),(6.39,4),(6.63,6)]),
 (6.89,7.96,[(6.89,7),(7.24,5),(7.74,2)])]
def steelband(dst,t0,bar,level,pan,soli=False,shift=0):
    for start,end,notes in steel:
        slide(dst,t0+start*bar,[((b-start)*bar,k+shift) for b,k in notes],
                (end-start)*bar,level*u(.84,1),pan)
    if not soli:
        for i,chord in enumerate(A):
            at=t0+i*bar
            for j,k in enumerate(chord):
                organ(dst,at+.016*j,k+shift,bar*1.04,level*(.66 if not j else .21),-.33+j*.13)
            for j in range(4):
                for m,k in enumerate(chord[2:]):
                    piano(dst,at+bar*(j+.59)*.25+m*.012,k+shift,bar*.064,level*(.18 if j%2==0 else .29),-.36)
                if j%2==0:piano(dst,at+bar*j*.25,chord[j//2]+shift,bar*.35,level*.61,-.17)

def radio(x,lo,hi,drive=1,wow=.0009,leak=.08):
    # Cabinet resonances, detuned tuning capacitor, valve overload and mechanical wow.
    n=len(x)
    t=np.arange(n)/SR
    delay=wow*(np.sin(2*pi*.71*t+.82*np.sin(t*1.56))+.117*np.sin(31.8*t)+.021*np.sin(122*t))
    mono=np.interp((t+delay)*SR,np.arange(n),x.mean(axis=1))
    y=np.tanh(mono*drive*7.1)/(drive*6.3)
    f=np.fft.rfftfreq(n,1/SR)
    mode=1+.57*np.exp(-.5*((f-814)/239)**2)+.51*np.exp(-.5*((f-1903)/512)**2)
    y=np.fft.irfft(np.fft.rfft(y)*mode/(1+(lo/(f+.001))**4)/(1+(f/hi)**6),n=n)
    x[:]*=leak
    x+=y[:,None]

def blank(d):
    return np.zeros((round(SR*d),2),'f')

def cuts(dst,at,x,levels,pan=0):
    t=np.arange(len(x))/SR
    level=np.interp(t,*np.array(levels).T)*swell(t,.03)*swell(t[-1]-t,.04)
    e.add(dst,at,x,level,pan)
def lounge(dst):
    x=blank(48)
    keys(x,3,2.5,A+B,.081)
    croon(x,3,2.5,song,.122,.12)
    croon(x,23,2.5,last,.126,.17)
    e.IR(x,2.5,.62,.021,3400,.39)
    radio(x,172,3050,1.02,.00142,.158)
    cuts(dst,17,x,[(0,0),(1.64,.09),(1.79,.56),(2.39,.9),(4,.87),(9,.76),(18,.88),(21,.32),(22,.73),(34,.89),(41,.86),(42.8,.21),(44,.49),(45,.0)])
def shore(dst):
    x=blank(61)
    steelband(x,3,3.32,.103,.44,shift=-2)
    steelband(x,29.56,3.32,.11,.4,shift=-2)
    croon(x,29.56,3.32,song,.111,-.46,shift=-2)
    e.IR(x,4.9,1.13,.049,3790,.57)
    radio(x,161,3530,.97,.0012,.46)
    cuts(dst,65,x,[(0,0),(3.21,0),(4,.65),(11,.7),(14,.46),(22,.66),(34,.71),(46,.62),(51,.73),(55,.74),(55.05,.0)])

def bell(dst,at,k,amp,pan):
    t=time(1.42)
    phase=2*pi*t*hz(k)
    x=sum(g*np.sin(h*phase)*np.exp(-t/r) for h,g,r in [
        (1,1,.39),(2.001,.21,.28),(2.751,.17,.122),(4.04,.22,.13),(6.67,.07,.071)])
    e.add(dst,at,x,amp*swell(t,.0012)*swell(1.42-t,.081),pan)

# Brass mouths and pinned cylinder. One strip of paper sticks underneath the reader.
ribbon=[
 [16,14,11,12,7,4],[8,None,11,14,17,None],[16,14,12,9,8,9],[10,None,7,4,None,7],
 [9,12,14,16,14,12],[11,None,8,5,None,2],[4,6,7,9,12,9],[7,None,5,2,-1,2]]
def wheel(dst,at,bars,level,transpose,solo=False):
    for i,bar in enumerate(bars):
        notes=ribbon[i%8]
        chord=A[i%8]
        for j,k in enumerate(notes):
            when=at+j/6*bar
            pos=.66*np.sin(.62*when)
            if not solo:
                if j in [0,3]:
                    organ(dst,when,chord[j//3]+transpose,bar*.268,level*.87,-.24,True)
                    if j==0:
                        puff=grit(.116,[(580,340,1),(2013,1366,.25)],.041,.009)
                        e.add(dst,when,puff,level*.48,.11)
                else:
                    for q in chord[2:]:
                        organ(dst,when,q+transpose,bar*.126,level*.287,.12,True)
            if k!=None:
                dur=bar*(.26 if j<5 and notes[j+1]==None else .144)
                organ(dst,when,k+transpose,dur,level*(.93 if j%3 else 1.07),pos,True)
                if not j%3:
                    bell(dst,when,k+12+transpose,level*.51,-pos)
        at+=bar

def fair(dst):
    x=blank(51)
    bars=list(np.linspace(1.61,1.16,16))+list(np.linspace(1.14,.78,16))+[.715,.67,.647,.61,.53,.44,.39,.364]
    wheel(x,2,bars,.055,5)
    e.IR(x,2.6,.58,.022,5200,.35)
    radio(x,281,3290,2,.0032,.24)
    t=time(51)
    # Main spring continues to unwind, then the mechanism seizes
    sp=e.glide(t,[(0,.961),(6,1.002),(16,.998),(20,1.01),(32,1.028),(39,1.098),(41.4,1.063),(45,.051),(51,.01)])
    for ch in range(2):x[:,ch]=np.interp(np.cumsum(sp),t*SR,x[:,ch])
    cuts(dst,123,x,[(0,0),(2.01,.11),(2.2,.79),(6,.97),(12,.94),(12.45,.23),(13.79,.84),(20,.98),(25,.96),(25.16,.04),(25.6,.08),(25.77,.89),(34,.91),(40,.79),(43,1.06),(44,.1),(45,0)],.21)

def code(dst,at,rate,k,amp,pan,sequence):
    for syllable in sequence:
        if syllable==' ':at+=rate*2;continue
        d=rate*(3 if syllable=='-' else 1)
        t=time(d)
        phase=2*pi*hz(k)*t
        y=(np.sin(phase)+.16*np.sin(2*phase)+.04*np.sin(4*phase))*swell(t,.003)*swell(d-t,.004)
        e.add(dst,at,y,amp,pan)
        at+=d+rate
    return at

def beacon(dst):
    x=blank(58)
    high='--. --- --- -..'
    low='-. .. --. .... -'
    code(x,1,.098,19,.081,-.35,high)
    code(x,6.12,.098,19,.075,-.35,low)
    code(x,13,.119,20.1,.052,-.45,high)
    code(x,20,.119,19,.061,-.45,low)
    code(x,25,.187,12,.057,-.55,high)
    code(x,35,.187,8.2,.057,-.55,low)
    for j in range(8):
        code(x,4+j*5.71,.064,26.94-.83*j,.017,.64,'.. -- .-.' if j%2 else '-.-. ....')
    e.IR(x,3,.64,.143,2570,.43)
    cuts(dst,168,x,[(0,0),(1,.88),(22,1),(32,.74),(41,.57),(47,.23),(51,0)])
    y=blank(51)
    for start,d,pitches in [
      (0,4.9,[(0,7),(2,7),(2.11,8.1),(3,8.1),(3.33,7)]),
      (6,6.2,[(0,7),(1.1,7),(1.29,4),(3.39,4),(3.51,0),(5.28,0),(6,-.57)]),
      (14,7,[(0,0),(1,1.1),(3.61,1.1),(3.83,0),(5.1,0),(5.43,-5)]),
      (22,8,[(0,1.1),(1.64,1.1),(1.92,4),(2.18,4),(2.31,5),(5.09,5),(5.47,4)]),
      (31,11,[(0,7),(3,8.1),(5,8.1),(6,7),(7,0),(8.68,1.1),(10,0)])]:
        x=e.pipe([(t,a**k) for t,k in pitches],[(0,.51),(.4,.89),(d*.55,.66),(d-.81,.8),(d,.11)],.097,.36)
        e.add(y,start,x)
    e.IR(y,6,1.43,.126,3910,.91,.27)
    cuts(dst,176,y,[(0,0),(.34,.81),(21,.98),(33,.87),(44,.61),(50,.23)])

def choir(dst):
    # successive justly tuned lines wind inward; one remains a semitone too high.
    x=blank(82)
    third=12*np.log2(5/4)
    fifth=12*np.log2(3/2)
    m7=12*np.log2(16/9)
    signals=[
      (0,-.68,True, [12,12,m7,fifth,third,5,5,fifth,8.1,7,7,5,4,1.1]),
      (5,.52,False,[0,1.1,0,-5,-3.9,-5,-7,-7,-5,-5,-8,-7,-5,-3.9]),
      (14,-.16,True,[7,7,7,5,7,8.1,8.1,7,5,1.1,1.1,0,0]),
      (23,.11,False,[-12,-12,-12,-17,-17,-19,-15,-15,-17,-12,-12]),
      (32,.83,True,[12,13.1,13.1,12,12,12,16,17,16,13.1]),
      (44,-.49,False,[-5,-5,-.06,.06,0,1.1,1.1]),
      (51,.47,True,[12,12,12,12,13.1,13.1,12]) ]
    for t0,pan,high,line in signals:
        for j in range(0,len(line),3):
            part=line[j:j+3]
            dur=3.72*len(part)-u(.22,.82)
            start=t0+3.72*j
            notes=[(0,part[0])]
            for i,k in enumerate(part[1:],1):
                notes.extend([(i*3.72-.41,notes[-1][1]),(i*3.72,k)])
            cantor(x,start,notes,dur,.057 if high else .072,pan,high,False)
    e.IR(x,7.4,1.96,.052,3460,.87,.31)
    # A spreading mist of dislocated vocal grains overtakes the original.
    blur=blank(86)
    for j in range(2400):
        pos=u(22,79)
        w=u(.049,.72)
        a0=int(SR*np.clip(pos+u(-9,3),0,79))
        a1=a0+round(SR*w)
        grain=x[a0:a1]
        if u()<.59:grain=grain[::-1]
        e.add(blur,pos,grain,.25*np.hanning(len(grain)),u(-1,1))
    cuts(dst,215,x,[(0,0),(6,.66),(15,.8),(31,.8),(46,.65),(56,.49),(62,.41),(66,.11),(71,0)])
    cuts(dst,215,blur,[(0,0),(23,0),(42,.39),(56,.69),(60,1),(65,1.2),(72,.17),(77,.35),(80,0)])

def knob(dst,at,amp):
    # Switch contacts, followed by the box resonances
    t=time(.18)
    for lag in [0,.026]:
        f=240 if lag else 440
        y=.56*np.sin(t*2*pi*f)*np.exp(-t/.018)
        y+=grit(.18,[(1155,881,1),(4640,2327,.57)],.0037,.0001)
        y+=.4*np.sin(t*2*pi*91)*np.exp(-t/.027)
        e.add(dst,at+lag,y,amp*(1 if lag else .71),-.25)

def search(dst,at,d,freq,vol,pan):
    # Beat against an imaginary carrier while the hand turns the dial
    t=time(d)
    f=e.glide(t,[(m*d,f) for m,f in freq])+4.61*np.sin(6*t)+.33*np.sin(216*t)
    ph=2*pi*np.cumsum(f)/SR
    amp=(.76+.24*np.sin(13*t))*swell(t,.18)*swell(d-t,.35)/(1+(f/1440)**2)
    z=np.sin(ph)+.27*np.sin(2.015*ph)+.15*np.sin(ph*3.001)
    e.add(dst,at,z,vol*amp,t/d*pan*2-pan)

def airwaves(dst):
    levels=[(0,0),(.58,0),(.62,.033),(1,.016),(3,.023),(8,.014),(12,.021),(15,.016),(18,.035),(19,.009),(22,.004),(37,.008),
        (38,.018),(39,.008),(57,.004),(60,.035),(64,.017),(65,.035),(69,.006),(76,.004),(79,.014),(84,.004),
        (117,.004),(120,.011),(120.05,.049),(120.3,.019),(123,.019),(125.3,.005),(135,.003),(135.42,.028),(136.67,.004),
        (148,.005),(148.12,.026),(148.75,.006),(160,.005),(166,.026),(169,.011),(179,.007),(190,.011),(202,.007),(219,.003),
        (235,.005),(246,.002),(255,.008),(265,.019),(278,.016),(283,.031),(289,.006),(296,.017),(306,.011),(314,.008),
        (323,.027),(326,.038),(326.06,.0),(441,.0),(445,.007),(469,.005),(475,.009),(475.6,.017),(475.62,.0),(480,.0)]
    for j in range(0,480,10):
        t=time(10.1)
        v=np.interp(t+j,*np.array(levels).T)*.85
        if v.max()<=0:continue
        # Shortwave nighttime hiss and a low power supply
        z=grit(10.1,[(338,274,1),(1200,612,.62),(2980,1050,.35),(6500,1800,.09)],1e4,.10)
        z+=(.51*np.sin(120*pi*t)+.25*np.sin(360*pi*t)+.17*np.sin(480*pi*t))*swell(t,.1)
        z*=swell(10.1-t,.1)
        z*=np.interp(t,np.linspace(0,10.1,128),u(.55,1.23,128))
        e.add(dst,j,z,v,-.1)
        count=int(100*np.mean(v)/.005)
        for k in range(count):
            pos=u(0,10)
            pop=grit(.014,[(1502,956,1),(4271,1975,.52)],u(.0005,.0031),.00005)
            e.add(dst,j+pos,pop,v[int(pos*SR)]*u(.74,3.3),u(-.47,.47))
    for at,d,vol,pan,freq in [
        (1,5.4,.043,.55,[2198,300,602,134,-243]),
        (8.94,3,.028,-.24,[-1745,-468,556,237,3600]),
        (15,4.45,.041,.59,[3044,782,1002,720,584,743,12]),
        (37.18,2.28,.031,-.26,[57,425,32]),
        (59.42,5.91,.042,-.68,[104,331,2823,1312,-481,-1862]),
        (65.21,4.29,.038,.31,[1381,175,235,91,52]),
        (120.04,4.75,.039,-.54,[117,-452,-3287,778,109,678]),
        (148,1.46,.047,.45,[641,-1408,1997]),
        (165,4.4,.036,-.46,[3441,496,718,647,649]),
        (209,11,.023,.45,[325,326,325,325,341,76]),
        (262,17,.037,-.91,[1822,434,447,441,443,217,220,233,149]),
        (275,11,.055,.89,[245,102,182,59,-126,-2013]),
        (294,9.8,.06,.76,[3141,712,955,708,442,314,-156,1466]),
        (309,6,.046,-.63,[212,108,311,431,677,3734]),
        (317,9,.057,.7,[2406,1128,870,867,435,280,213,109])]:
        search(dst,at,d,list(zip(np.linspace(0,1,len(freq)),freq)),vol,pan)
    knob(dst,.53,.089)
    knob(dst,475.594,.11)
    knob(dst,120.01,.059)

def drift(dst):
    for name,path in [
        ('orbit',[(0,.04),(7,.15),(20,.091),(60,.071),(64,.21),(69,.062),(119,.062),
           (121,.23),(126,.049),(165,.054),(174,.2),(198,.16),(218,.27),(236,.14),
           (254,.28),(279,.39),(306,.17),(322,.29),(326,.03),(329,.04),(340,.175),(374,.08),
           (388,.12),(407,.27),(426,.31),(445,.06),(475,.054),(479,0)]),
        ('silk',[(0,.13),(14,.51),(20,.22),(60,.29),(64,.8),(69,.28),(119,.28),(121,.76),
           (126,.23),(165,.18),(174,1.08),(198,.88),(218,1.39),(236,.82),(254,1.22),(279,1.09),
           (302,.67),(322,.95),(326,.11),(329,.09),(340,.79),(374,.64),(388,.53),(407,.73),
           (426,1.19),(445,.41),(475,.3),(479,0)])]:
        for j,x in enumerate(np.array_split(e.bed(name),48)):
            e.add(dst,j*10,x,np.interp(time(10)+10*j,*np.array(path).T))

def crossing(dst):
    # Listen backward and forward through the cabinet for a moment
    for start,source,d,level,pan in [
       (2.7,48,1.2,.52,-.38),(4.66,185,1.74,.46,.2),(7.01,150,2.74,.78,-.26),
       (11.25,111,4.32,.67,.18),(61.8,191,.973,.57,-.22),(64,149,1.61,.42,.11),
       (121.75,25,1.84,.59,-.12),(281,199,5.4,.72,-.27),(284.6,102,6.9,.79,.49),
       (288.1,31,5,.91,-.62),(293.45,131,4,.86,.31),(295.3,265,5,.61,-.18),
       (298.61,23,3.36,.77,.66),(301.07,104,3.24,.91,-.58),(303.66,127,2.94,.93,.24),
       (306.04,57,2.89,.81,-.45),(307.68,173,3.86,.87,.34),(309.6,133,1.88,.78,.47),
       (311.02,76,1.78,.86,-.47),(312.38,22,1.64,.93,.19),(313.41,266,2.47,.76,-.55),
       (315.1,108,1.39,1,.59),(316.2,154,1.21,.78,.13),(316.86,43,1.51,.91,-.52),
       (318,188,1.21,.87,.56),(318.8,132,.89,.86,-.58),(319.44,48,.87,.86,.69),
       (320.01,94,1,.73,-.32),(320.7,24,1.21,.79,-.6),(321.36,136,1.44,.92,.4),
       (322.1,190,.82,1,.5),(322.6,24,.8,.89,-.51),(323.21,142,1.62,.83,.53),
       (323.37,179,2.57,.79,-.49),(324,272,2,.78,.22),(324.36,45.6,1.64,.79,-.58)]:
        z=dst[round(SR*source):round(SR*source)+round(SR*d)].copy()
        cuts(dst,start,z,[(0,0),(.082,level),(d-.09,level),(d,0)],pan)

def reveal(dst):
    x=blank(123)
    # Five turns of the refrain. First the hands. Each turn calls back another station.
    t0=3
    bar=2.5
    for i,chords in enumerate([A,A,C,A,B]):
        at=t0+20*i
        keys(x,at,bar,chords,[.058,.043,.046,.038,.042][i],-.36,[.82,.62,1.11,.91,.41][i])
        for j,chord in enumerate(chords):
            organ(x,at+j*bar,chord[0],bar*1.08,.056,.04)
            if i>0:
                for q,k in enumerate(chord[1:]):
                    organ(x,at+j*bar+q*.054,k,bar*1.03,.017,-.1+.13*q)
        if i in [0,1,3]:
            steelband(x,at,bar,[.083,.074,0,.059][i],.52,True)
        if i==1:
            croon(x,at,bar,song,.081,-.27)
            code(x,at+4.92,.095,19,.036,.72,'--. --- --- -..')
            code(x,at+10,.095,19,.036,.72,'-. .. --. .... -')
        if i==2:
            # A bridge none of the stations ever broadcast.
            steps=[(0,12),(.58,14),(.78,16),(1.05,15),(1.73,12),(2,12),(2.44,11),(2.73,9),(3.15,6),
                   (4,11),(4.27,14),(4.67,17),(5.08,16),(5.37,14),(5.89,9),(6.33,7),(6.67,8),(7.07,7),(7.48,5),(7.73,2)]
            for sub in [steps[:9],steps[9:]]:
                first=sub[0][0]
                slide(x,at+first*bar,[((b-first)*bar,k) for b,k in sub],9.93,.089,.47)
            for j,(beat,k) in enumerate(steps):
                bell(x,at+beat*bar,k+12,.043,-.58)
            for j in range(8):
                k=chords[j][3]
                cantor(x,at+j*bar,[(0,k),(1.79,k),(2.12,chords[(j+1)%8][3])],bar,.064,.06,True,False)
        if i==3:
            wheel(x,at,[bar]*8,.035,0,True)
            croon(x,at,bar,song,.076,-.44)
            # Answer the little signal in augmentation
            code(x,at+1,.187,7,.052,.74,'--. --- --- -..')
            code(x,at+10.23,.187,7,.052,.74,'-. .. --. .... -')
        if i==4:
            croon(x,at,bar,last,.089,-.19)
            croon(x,at+.04,bar,last,.041,.37,12)
            for j,ch in enumerate(chords):
                k=ch[-1]+12
                slide(x,at+bar*j,[(0,k-2),(.29,k),(2.03,k)],2.67,.051,.68)
    for j,k in enumerate([-24,-12,-5,0,4,7,11,14,19]):
        piano(x,103+j*.073,k,6,.036,.2)
    # No common clock left at the cadence. Stretch at the breaths with short, overlapping splices.
    end=x[SR*82:].copy()
    dest=x[SR*82:]
    dest[:]=0
    hop=SR//25
    grain=np.hanning(hop*2+1)[:-1]
    dest[:hop]=end[:hop]*grain[hop:,None]
    for j in range(len(end)//hop-2):
        sec=j/25
        shift=.21*e.ease((sec-3)/4)+.31*e.ease((sec-9)/2)+1.28*e.ease((sec-13)/8)
        first=j*hop
        k0=first-round(shift*SR)
        if shift>0:
            # Match the next left and right waves to the still-ringing half of the previous one.
            ref=dest[first:first+hop:2]
            region=end[k0-292:k0+292+hop:2]
            corr=sum(np.correlate(region[:,c],ref[:,c],mode="valid") for c in range(2))
            k0+=2*int(np.argmax(corr))-292
        dest[first:first+2*hop]+=end[k0:k0+2*hop]*grain[:,None]
    e.IR(x,7.4,1.67,.058,5150,.59,.6)
    cuts(dst,327,x,[(0,0),(2.46,.91),(3,.94),(20,.9),(30,.81),(40,.85),(49,.81),(59,.8),(64,.77),(76,.88),(85,.8),(95,.87),(107,.91),(121,0)])
    # Handover from the room to the cabinet
    z=blank(36)
    keys(z,1,3,A+B[:3],.083)
    croon(z,1,3,song,.112,-.19)
    e.IR(z,3,.54,.027,3710,.47)
    radio(z,223,2351,1.11,.00123,.055)
    cuts(dst,443,z,[(0,0),(.96,.31),(1.8,.83),(10,.88),(19,.73),(27,.84),(32.57,.86),(32.605,0)],-.18)

def notes():
    e.info(out,"All the Stations at Once",
        "Someone turns a radio dial at night. We hear scraps of other lives. A song on a worn upright, a hotel steel player, a fair closing down. For a moment they can all hear each other.",
        ["Shortwave receiver and power switch","Upright piano","Slide guitar and rotary organ","Calliope and brass bells","Morse key","Cedar pipe","Lower and upper singers","Periapsis and Silk Moth"],
        [(0,"Warm up","Receiver and distant stations","You can catch pieces of three songs before the hand stops turning the dial."),
         (18.6,"The last table","Lower singer and upright piano","Remember the little upward turn at the beginning of each verse."),
         (60,"Rooms facing the sea","Slide guitar, rotary organ, piano and lower singer","The steel player stretches the waltz into four beats. The singer comes back to try it."),
         (120,"Closing time","Calliope and brass bells","The carousel gathers speed. Listen for the mechanism to give out."),
         (168,"Good night","Morse key and cedar pipe","A message in two words. The pipe answers from an octave below."),
         (215,"The other side of the carrier","Upper and lower singers, multiplied","One voice stays just above home. The signal breaks into thousands of pieces."),
         (281,"Searching","The hand and the dial","The stops get closer and closer together. Wait for the space to open up."),
         (329.4,"All the stations at once","Piano, steel, organ, singers, calliope, bells and key","A pianist runs up and down the stairs. By the fourth turn even the dots and dashes fit inside the tune."),
         (443,"One more verse","Lower singer, piano and receiver","A hand reaches for the switch before the piano can finish.")])

def render():
    dst=e.bus(out,'main')
    for fn in (lounge,shore,fair,beacon,choir,crossing,airwaves,drift,reveal):
        print(fn.__name__,flush=True)
        fn(dst)
    for i,x in enumerate(np.array_split(dst,48)):
        print(i*10,round(float(np.max(abs(x))),3),round(float(np.sqrt(np.mean(x*x))),3),flush=True)
        x[:]=.87*np.tanh(x*1.47)
    e.print_mix(out,dst)
    notes()
    (out/'main.raw').unlink()

if __name__=='__main__':render()
