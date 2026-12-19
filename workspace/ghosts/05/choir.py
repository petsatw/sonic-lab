"""The Names We Kept. Original chamber choir, rendered from glottal partials."""
from pathlib import Path
import json
import numpy as np

SR=48000
OUT=Path(__file__).resolve().parents[2]/'runs'/'ghosts'/'05.raw'
ROOT=44*2**(-727/1200)*7.5
rng=np.random.default_rng(80571)
tau=np.pi*2
room=np.zeros((80*SR,2))
# The held upper neighbour waits until the two voices below it are gone.
STORY=json.loads(Path(__file__).with_name('story.json').read_text())
N=2**(STORY['cents']/1200)
T=STORY['turn']
A,B,C,D,E,F,G,H=8/9,1,5/4,4/3,3/2,16/9,2,5/2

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

# A small turning motif in three registers. Entries answer one another
# across the nave, often completing a thought left open by another singer.
cantor(8.6,21.2,[(9,E),(12.7,E),(13.3,F),(14.25,F),(14.76,G),(17.39,G),(18.05,E)],-.29,.81,1.07,[.04,.24,.63,.25,.04],2.95)
cantor(15.6,26.45,[(15.6,C),(19.6,C),(20.2,D),(21.6,D),(22.43,B)],.43,.64,.97,[.25,.63,.44,.07])
cantor(20.9,30.55,[(21,A),(23.8,A),(24.45,B),(27.8,B),(28.3,E/2)],-.39,.50,.88,[.16,.39,.55,.01],1.6)
cantor(23.6,35.85,[(23.6,E),(26,E),(26.6,G),(30,G),(30.55,F),(31.93,F),(32.5,E)],.29,.81,1.08,[.03,.33,.58,.76,.27,.03],2.1)
cantor(28.7,38.25,[(29,B),(31.2,B),(31.73,C),(35.2,C),(36.12,D)],-.35,.58,.95,[.04,.25,.62,.13],2.1)
# The high voice takes the inverted answer and the others gather under it.
cantor(34.1,47.5,[(34.2,G),(37.4,G),(37.95,H),(41.6,H),(42.22,2*D),(43.4,2*D),(44.2,H)],-.14,.94,1.13,[.03,.32,.7,.89,.53,.1],2.3,3.2)
cantor(36.6,49.9,[(37,E/2),(41.1,E/2),(41.95,A),(43.73,A),(44.55,B)],.46,.63,.9,[.14,.56,.55,.83,.09],2.1,3.15)
cantor(39,49.35,[(39,D),(42,D),(42.56,E),(46.7,E),(47.44,D)],-.55,.74,1.,[.1,.4,.79,.66,.09],1.86,2.5)
cantor(40.6,48.3,[(41,G),(44,G),(44.84,F)],.61,.52,1.05,[.05,.57,.77,.09],2.25,2.)
# A held semitone, answered by the tonic after the breath.
cantor(45.75,60.3,[(45.75,H),(47.94,H),(T,2*N),(51.56,2*N),(52.8,G),(58,G)],.045,1.02,1.12,[.08,.56,.8,.55,.31,.09,0],1.87,4.8)
cantor(51.96,62.2,[(52,D),(54.71,D),(55.51,C),(58.3,C),(59.11,B)],-.36,.48,.97,[.16,.44,.28,.1],2.03,3.1)
cantor(55.8,65.6,[(56,E),(59.6,E),(60.38,B),(63.79,B)],.38,.4,1.01,[.05,.36,.18,.01],2.25,3.5)

def vault(x):
    # Crossfeed early rays followed by a long diffuse, dark tail.
    n=2**22
    t=np.arange(6*SR)/SR
    hz=np.fft.rfftfreq(n,1/SR)
    air=(1-np.exp(-(hz/145)**2))/(1+(hz/2500)**2)
    result=.76*x
    for ch in range(2):
        direct=.77*x[:,ch]+.23*x[:,1-ch]
        ir=rng.standard_normal(len(t))*np.exp(-t*1.03)*ease((t-.045)/.32)
        ir/=np.linalg.norm(ir)
        for dt,vol in [(.052,.22),(.091,.15),(.146,-.13),(.265,.081)]:
            ir[round(SR*dt*(1+.115*ch))]+=vol
        wet=np.fft.irfft(np.fft.rfft(direct,n)*air*np.fft.rfft(ir,n),n)[:len(x)]
        # Equalize only the global wet energy, so a room node doesn't pin
        # the image to one side across the entire choir.
        result[:,ch]+=.66*wet*np.sqrt(np.mean(direct**2)/np.mean(wet**2))
    return result

audio=vault(room)
t=np.arange(len(audio))/SR
audio*= (ease((t-8)/1.5)*ease((71-t)/3.8))[:,None]
audio*=.032/np.sqrt(np.mean(audio[10*SR:65*SR]**2,axis=0))
print('peak',abs(audio).max(),'rms',np.sqrt(np.mean(audio**2)))
assert np.isfinite(audio).all() and not np.any(audio[:8*SR]) and not np.any(audio[71*SR:])
audio.astype('<f4').tofile(OUT)
