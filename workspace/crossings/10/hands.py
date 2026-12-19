"""Close-miked resonators for the dance. Pitch arguments are ratios to A."""
from functools import lru_cache
import numpy as np
from numpy import sin,exp
from ensemble import SR, R, tau, cos as rise

n = np.random.default_rng(571)
def time(d):
    return np.arange(round(SR*d),dtype='f')/SR
def fuzz(t, *bands):
    k=2**(len(t)-1).bit_length()
    freq=np.fft.rfftfreq(k,1/SR)
    y=np.fft.irfft(sum(a*exp(-((freq-f)/w)**2) for f,w,a in bands)*np.fft.rfft(n.standard_normal(k)))[:len(t)]
    return (y/np.std(y)).astype('f')
def impact(t, dur, *bands):
    z=t[:int(dur*6*SR)]
    y=fuzz(z,*bands)*rise(z/.0004)*exp(-z/dur)*rise((z[-1]-z)/.002)
    return np.pad(y,(0,len(t)-len(y)))
def close(t,sound,a=.001,b=.02):
    return (rise(t/a)*rise((t[-1]-t)/b)*sound).astype('f')

@lru_cache(100)
def thumb(r,hot):
    # Thin tongues on a wooden box. The fundamental and the first two
    # bending modes have different sustain. Loose brass rings on each foot.
    f=R*r*n.uniform(.997,1.003)
    d=np.clip(.38*(185/f)**.38,.16,.57)
    t=time(5*d)
    attack=1.5/f
    ph=tau*f*(t+.00026*(1-exp(-t/.018)))
    y=sin(ph)*exp(-t/d)
    y+=.21*sin(2*ph-.81)*exp(-t/(d*.77))
    y+=.077*sin(3.008*ph+.87)*exp(-t/(d*.48))
    y+=.155*sin(ph*1.009+.6)*rise(t/.025)*exp(-t/(d*1.3))
    edge=1 if hot else .52
    for a,g,dt in [(5.79,.31,.079),(14.67,.13,.037),(23.2,.055,.023)]:
        if f*a<14000:
            y+=g*edge*sin(ph*a*n.uniform(.99,1.01)-1.9)*exp(-t/dt)
    # Drag, chatter of the washer, thunk of the nail
    y+=.118*edge*impact(t,.009,(1380,560,1),(3970,1540,.44))
    u=t[:int(.45*SR)]
    bounce=np.maximum(0,sin(ph[:len(u)]+.42)+.28*sin(2*ph[:len(u)]-.75)+n.normal(0,.08,len(u))-.37-u*1.85)
    y[:len(u)]+=.105*fuzz(u,(1580,604,1),(4550,1100,.58),(7350,1940,.28))*bounce*rise(u/.004)*rise((u[-1]-u)/.03)
    y+=.16*sin(tau*t*347+1.8)*exp(-t/.029)
    return close(t,y,.00185)

@lru_cache(100)
def gut(r, stop):
    # Pluck a taut string a little off-center, allowing two polarizations
    # of vibration to beat. Pinching it against the bridge kills the tail.
    f=R*r*n.uniform(.998,1.002)
    low=f<99
    d=(.151 if stop else .605)*(190/f)**.25
    t=time(d*4.8)
    ph=tau*f*(t+.00049*(1-exp(-t/.033)))
    y=np.zeros_like(t)
    p=n.uniform(.13,.21)
    spin=n.uniform(.0008,.0025)
    for h in range(1,16):
        a=sin(np.pi*h*p)/(h**(1.16 if not low else 1.46)*sin(np.pi*p))
        if stop:a*=np.exp(-.13*(h-1))
        a*=1+.29*exp(-((f*h-715)/233)**2)
        if f*h>11000:break
        arg=ph*h*(1+.000068*(h*h-1))
        y+=a*(.75*sin(arg)+.25*sin(arg*(1+spin)+.48))*exp(-(1+.19*(h-1)**1.32)*t/d)
    y+=.10*impact(t,.009,(790,430,1),(2870,1230,.34),(4720,1690,.15))
    y+=.12*sin(258*tau*t-1.1)*exp(-t/.042)
    return close(t,y,.0025 if low else .0015,.035)

@lru_cache(64)
def squeeze(r,to,style=1,kind=0):
    # Heel of hand stays on the far membrane through the leading edge.
    # Release pressure (or add it) independently for each stroke.
    f=R*r*n.uniform(.988,1.012)
    d=[.063,.132,.25][style]
    t=time(5*d)
    glide=rise((t-.023)/(.168 if style==2 else .081))
    ph=tau/SR*np.cumsum(f*(1+(.17 if style else .09)*exp(-t/.018)+.41*exp(-t/.0021))*(1+(to/r-1)*glide),dtype=float)
    y=sin(ph-.67)*exp(-t/d)
    for a,g,rel in [(1.52,.45,.52),(2.13,.31,.59),(2.42,.19,.28),(2.93,.27,.23),(3.5,.16,.29),(4.83,.13,.17),(5.18,.14,.22),(6.9,.08,.17)]:
        y+=g*n.uniform(.68,1.13)*sin(a*ph*n.uniform(.995,1.005)+n.uniform(-1,1))*exp(-t/(d*rel))
    y+=.255*impact(t,.012,(650,370,1),(1520,670,.8),(3730,1410,.36))
    y+=.13*impact(t,.023,(1220,670,.42),(2830,1860,.28))
    return close(t,y,.0017)

@lru_cache(24)
def knock(i):
    t=time(.143)
    y=np.zeros_like(t)
    for f,a in [(536,.36),(862,.45),(1324,.42),(1920,.54),(2257,.41),(3184,.29),(4900,.18)]:
        y+=a*exp(-t/n.uniform(.004,.022))*sin(tau*f*t*n.uniform(.995,1.005)*(1 if i<6 else .729))
    y+=.37*impact(t,.004,(1480,540,.8),(3190,1550,1),(6570,2120,.65))
    return close(t,y,.00049)

@lru_cache(32)
def step(i):
    # A string of shells on an ankle. Many strikes in a narrow arc.
    long=i>=12
    t=time(.21 if long else .114)
    y=np.zeros_like(t)
    for j in range(32 if long else 19):
        start=round(n.triangular(0,.087,.136)*SR) if long else round(n.triangular(0,.011,.049)*SR)
        z=t[:2600]
        f=n.uniform(2550,7010)
        mode=sin(tau*f*z)+.52*sin(tau*f*1.482*z)
        y[start:start+len(z)]+=mode*exp(-z/n.uniform(.0011,.0062))*rise(z/.00029)*n.uniform(.25,.95)
    y+=.25*fuzz(t,(6510,2180,1),(3400,990,.86))*rise(t/.012)*exp(-t/.053)
    return close(t,y,.0007,.015)
