"""The Names We Kept. Original 48 kHz glottal model from Night Sky 05."""
import numpy as np
SR=48000
ROOT=44*2**(-727/1200)*7.5
tau=np.pi*2
def ease(x):
    a=np.clip(x,0.,1.)
    return a*a*(3-2*a)

def glide(t,keys):
    ts,xs=np.array(keys).T
    indices=np.clip(np.searchsorted(ts,t),1,len(ts)-1)
    f=ease((t-ts[indices-1])/(ts[indices]-ts[indices-1]))
    return xs[indices-1]*(1-f)+xs[indices]*f

def cantor(start,end,path,pan,gain,scale,vowels,attack=1.5,fade=2.1):
    a=round(start*SR)
    t=np.arange(round(end*SR)-a)/SR
    p=glide(t,[(when-start,np.log2(ratio)) for when,ratio in path])
    duration=end-start
    b=ease(t/attack)*ease((duration-t)/fade)
    # An onset from below, a single settling motion, no cyclic vibrato.
    cents=-13*np.exp(-t*5)+np.interp(t,np.arange(0,duration+.7,.7),rng.normal(0,1.,len(np.arange(0,duration+.7,.7))))
    freq=ROOT*2**(p+cents/1200)
    phi=np.cumsum(freq*(tau/SR))+rng.uniform(-np.pi,np.pi)
    u=t/duration
    vowel=glide(u,list(zip(np.linspace(0,1,len(vowels)),vowels)))
    # The breath slackens before a change of syllable and fills on the long tones.
    pulse=(.67+.21*np.sin(u*np.pi)+.13*vowel)
    for (a0,old),(a1,new) in zip(path,path[1:]):
        if old!=new:
            loosen=np.exp(-((t+start-a0-.075)/.285)**2)
            pulse*=1-.19*loosen
            vowel*=1-.21*loosen
    pulse*=1+.051*np.sin(t*1.86+start)+.027*np.sin(t*4.35-scale)
    pulse+=np.interp(t,np.arange(0,duration+.34,.34),rng.normal(0,.013,len(np.arange(0,duration+.34,.34))))
    # Unvoiced consonants emerge from the same cavities as the sung vowel.
    # The first two broad peaks move in opposite directions on the way back to oo.
    f1=(322+453*vowel)*scale
    f2=(845+478*vowel)*scale
    f3=(2430+185*vowel)*scale
    harmonics=np.zeros_like(t)
    energy=np.zeros_like(t)
    for k in range(1,min(26,int(4700/freq.min()))+1):
        hz=freq*k
        shape=(.29/(1+(hz/850)**2)+1.1/(1+((hz-f1)/123)**2)
               +.73/(1+((hz-f2)/160)**2)+.69/(1+((hz-f3)/240)**2)
               +.35/(1+((hz-3060*scale)/285)**2))
        amp=shape/(k**(1.34-.31*vowel))
        harmonics+=amp*np.sin(k*phi-1.1*np.arctan((hz-f1)/125)-.75*np.arctan((hz-f2)/160))
        energy+=amp*amp
    tone=harmonics/(energy+.025)**.43
    noise=rng.standard_normal(len(t))
    hz=np.fft.rfftfreq(len(t),1/SR)
    breath=np.fft.irfft(np.fft.rfft(noise)*(.64*np.exp(-((hz-1710*scale)/940)**2)+
                                       .42*np.exp(-((hz-3630*scale)/1300)**2)),n=len(t))
    y=(tone*pulse+breath*(.041+.40*np.exp(-t/attack*1.6)+.128*(1-b)))*b*gain
    room[a:a+len(t)] += y[:,None]*np.sqrt(np.array([1-pan,1+pan]))
