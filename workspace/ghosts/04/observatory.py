"""The Drowned Observatory. Run from workspace with .venv/bin/python ghosts/04/observatory.py."""
from pathlib import Path
import json
import numpy as np

here = Path(__file__).resolve().parent
story = json.loads((here/'story.json').read_text())
dest = here.parents[1]/'runs/ghosts'
sr = 48000
tau = 2*np.pi
f = 44 * 2**(-727/1200) * 7.5
rng = np.random.default_rng(45846)
score = np.zeros((2, 80*sr))
R, B, L, T, Q, F = 1, 2**(story['cents']/1200), 8/9, 5/4, 4/3, 3/2

def smooth(x):
    v = np.clip(x,0,1)
    return v*v*(3-2*v)

def contour(t, points):
    # Monotone cubic ramps between gesture knots, without stepping pitch.
    x,y=np.array(points).T
    j=np.clip(np.searchsorted(x,t)-1,0,len(y)-2)
    return y[j]+(y[j+1]-y[j])*smooth((t-x[j])/(x[j+1]-x[j]))

def rough(t,hz):
    x=np.arange(int(t[-1]*hz)+2)/hz
    return np.interp(t,x,rng.normal(size=len(x)))

def place(t,sound,pan):
    n=round(sr*t)
    for channel,side in enumerate([-1,1]):
        score[channel,n:n+len(sound)]+=sound*np.sqrt(1+side*pan)

def rubbed(path,hand,level,pan):
    # A wet finger carried between spinning rims. The friction noise
    # rings in short, narrow bands at the modes of the glass.
    start=path[0][0]
    t=np.arange(round((path[-1][0]-start)*sr))/sr+start
    freq=contour(t,[(u,f*h) for u,h in path])
    pressure=contour(t,hand)
    # Lift the hand over larger gaps, let the previous rim keep singing
    # beneath the next contact. The final raised neighbor slides freely.
    for (depart,a),(arrive,b) in zip(path,path[1:]):
        if abs(a-b)<.14:
            continue
        dt=arrive-depart
        middle=depart+dt*.59
        dim=smooth((t-depart+.12)/(middle-depart+.12))*smooth((arrive+.34-t)/(arrive+.34-middle))
        pressure*=1-(.81 if abs(a-b)>.23 else .54)*dim
        ring=np.arange(round(2.7*sr))/sr
        pinch=np.interp(depart,t,pressure)
        lastPhase=tau/sr*freq[:round((depart-start)*sr)+1].sum()
        tail=pinch*np.sin(lastPhase+tau*a*f*ring)*smooth(ring/.46)*np.exp(-ring*1.21)*smooth(2.7-ring)
        place(depart,level*tail,pan-.24)
        freq=np.where((t>depart)&(t<arrive),f*(a+(b-a)*smooth((t-middle+.21)/.42)),freq)
    phase=np.cumsum((tau/sr)*freq)
    u=t-start
    roll=(1+.052*rough(u,2.3)+.018*rough(u,9.4)+.008*rough(u,32))
    energy=pressure*roll
    signal=np.sin(phase)*energy
    for h,a,sp,band in [(2,.146,.3,11),(3,.062,-.32,17),(4,.02,.2,30),(2.658,.093,1,9),(4.921,.044,.86,18),(7.533,.025,.75,28)]:
        mode=h*phase+rng.random()*tau
        rubbing=rough(u,band)*np.sin(mode)+rough(u,band*.88)*np.cos(mode)
        swipe=1+.54*np.sin(.91*u+h)+.25*np.sin(1.71*u-.4*h)
        signal+=a*energy*swipe*((.95+sp*(pressure-.55))*np.sin(mode)+.34*rubbing)
    place(start, level*signal, pan+.14*np.sin(.29*u+pan*5))

def bell(at,note,level,pan,length=10,attack=.47):
    # Water loading takes the upper modes first. Two sides ring
    # in succession rather than relying on frequency beating.
    t=np.arange(round(sr*length))/sr
    attackEnv=smooth(t/attack)*smooth((length-t)/1.2)
    signal=np.zeros_like(t)
    for h,a,dec in [(1,1,3.9),(2,.36,3.2),(2.992,.11,1.7),(4.4,.078,1.1),(6.4,.025,.67)]:
        signal += a*np.exp(-t/dec)*np.sin(tau*note*f*h*t+rng.random()*tau)
    place(at,signal*attackEnv*level,pan)

def drop(at,note,level,pan):
    t=np.arange(sr*2)/sr
    # Surface impulse and the small rising bubble left behind it.
    phi=tau*note*f*(t-.011*(1-np.exp(-t/.095)))
    signal=np.sin(phi)*np.exp(-t/.184)+.42*np.sin(2.63*phi)*np.exp(-t/.053)
    place(at,level*signal*smooth(t/.008)*smooth(2-t),pan)

# Low bells go quietly under water as the upper voice comes into focus.
for event in [(8.2,F,.61,-.4,12,3.1),(10.64,2,.245,.71,9,.53),
              (16.4,F,.30,.12,10,1.7),(19.26,2*L,.30,-.52,9,.65),
              (21.57,F,.51,.42),(23.4,Q,.42,-.2),(25.03,R,.39,-.52),
              (27.38,2,.24,.6,11,2),(31.4,F,.46,-.3,12,2.8),
              (34.7,2,.34,.5,10,.54),(36.8,2*T,.22,-.44),
              (39.52,2*Q,.21,.5),(41.35,2*F,.20,-.55),
              (43.65,L,.38,-.19,9,1.7),(46.6,F,.43,.25,11,1.86),
              (53.85,R,.58,-.38,14,1.9),(57.53,F,.43,.30),
              (60.02,2,.36,-.59,8,1.3),(61.56,R,.19,.17,7,1.7)]:
    bell(*event)
for event in [(11.34,3,.15,-.35),(11.63,4,.048,.56),(17.25,2*L,.064,.6),
              (22.06,3,.12,.26),(24.42,2*Q,.095,-.62),
              (32.1,2*T,.074,.46),(34.8,3,.08,-.27),
              (43.4,2*Q,.095,-.36),(44.96,2*T,.057,.3),
              (56.8,2,.075,.48),(59.27,3,.148,-.37),(59.58,4,.074,.53),
              (61.53,2,.085,.04)]:
    drop(*event)
rubbed([(10,2*L),(13.8,2*L),(14.95,2),(17.05,2),(17.96,2*L),
        (18.51,2*L),(19.82,F),(22.9,F)],
       [(10,0),(12.9,.61),(14.2,.52),(15.76,.82),(17.3,.64),(18.4,.33),
        (20.1,.48),(22.9,0)],.78,.11)
rubbed([(25.14,2*L),(27.68,2*L),(28.44,2),(30.47,2),(31.72,2*T),
        (32.82,2*T),(33.8,2*Q),(34.6,2*Q),(36.18,2*F),(39.7,2*F),
        (40.65,2*Q),(41.7,2*Q),(42.85,2*T),(45.11,2*T)],
       [(25.14,0),(27.26,.48),(28.74,.66),(30.61,.49),(32.2,.89),(33.86,.64),
        (34.99,.63),(37.52,.89),(39.49,.7),(41.64,.43),(42.83,.54),(45.11,0)],.75,-.08)
turn=story['turn']
rubbed([(44.5,2*Q),(45.88,2*Q),(46.9,2*T),(47.33,2*T),(turn,2*B),
        (51.78,2*B),(52.97,2),(60.0,2)],
       [(44.5,0),(45.81,.45),(47.17,.42),(49.3,.92),(51.66,.75),
        (53.45,.85),(55.37,.54),(57.19,.31),(60,0)],.91,.087)

# Gently diffuse the stone reflections as the tunnel floods.
def reflections(audio):
    t=np.arange(sr*6)/sr
    n=2**22
    freq=np.fft.rfftfreq(n,1/sr)
    filt=(1-np.exp(-(freq/175)**2))/np.sqrt(1+(freq/2550)**4)
    src=np.fft.rfft(audio.mean(axis=0),n)*filt
    common=rng.normal(size=len(t))
    for ch in [0,1]:
        ir=(.63*common+.78*rng.normal(size=len(t)))*np.exp(-t*.92)*smooth((t-.065)/.21)
        ir/=np.linalg.norm(ir)
        for dt,g in [(.19,.145),(.25,.095),(.453,-.09)]:
            ir[int(sr*dt*(1+.21*ch))]+=g
        audio[ch]+=.73*np.fft.irfft(src*np.fft.rfft(ir,n),n)[:audio.shape[1]]

reflections(score)
score[:,:8*sr]=0
score[:,71*sr:]=0
score[:,67*sr:71*sr]*=smooth(np.arange(4*sr)[::-1]/(4*sr))
score*=.031/np.sqrt(np.mean(score[:,10*sr:64*sr]**2))
assert np.max(abs(score))<.30
print('Peak',np.max(abs(score)),'RMS 5 s', np.sqrt(np.mean(score.reshape(2,16,-1)**2,axis=(0,2))).round(3))
score.T.astype('<f4').tofile(dest/'04.raw')
