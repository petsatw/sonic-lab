"""Dry instruments adapted from Across the Inlet and The Names We Kept."""
from pathlib import Path
import subprocess as sp
import json, os, shutil
import numpy as np

ROOT=R=44*2**(-727/1200)*7.5
SR=48000
N=480*SR
RUN=Path(__file__).resolve().parents[1]/'runs'/'crossings'
rng=np.random.default_rng(12681)
tau=np.pi*2

def stereo(x,pan):
    p=np.clip(pan,-1,1)
    return np.column_stack((x*np.sqrt(1-p),x*np.sqrt(1+p))).astype('f')

def cos(u):
    return 0.5 - 0.5 * np.cos(np.pi * np.clip(u, 0, 1))


def path(t, pairs):
    z = np.full_like(t, pairs[0][1])
    for (a, left), (b, r) in zip(pairs, pairs[1:]):
        j = (a < t) & (t < b)
        z[j] = left + (r - left) * cos((t[j] - a) / (b - a))
        z[t >= b] = r
    return z


def wander(t, rate):
    x = np.linspace(0, t[-1], int(1 + rate * t[-1]) + 1)
    return np.interp(t, x, rng.standard_normal(len(x)))


def noise(t, *bands):
    x = rng.standard_normal(len(t))
    f = np.fft.rfftfreq(len(x), 1 / SR)
    response = sum(
        gain * np.exp(-0.5 * ((f - f0) / width) ** 2) for f0, width, gain in bands
    )
    y = np.fft.irfft(np.fft.rfft(x) * response, n=len(t))
    return y / np.std(y)


def pipe(pitch, flow, level=1, pan=0, *, frequencies=None, pressure_curve=None, short_attack=False):
    t = np.arange(round(flow[-1][0] * SR)) / SR
    f = frequencies if frequencies is not None else R * np.exp2(path(t, [(k, np.log2(r)) for k, r in pitch]))
    pressure = pressure_curve if pressure_curve is not None else path(t, flow)
    pressure *= np.clip(1 + 0.031 * wander(t, 3.7) + 0.012 * wander(t, 17), 0.83, 1.12)
    # Each change of fingering lets the jet briefly spill over the lip.
    leak = np.minimum(1, np.abs(np.gradient(np.log2(f))) * SR * 1.6)
    scale = min(1, t[-1] / 1.5) if short_attack else 1
    tongue = cos(t / (0.29 * scale)) * cos((t[-1] - t) / (0.42 * scale))
    force = pressure * (1 - 0.21 * leak) * tongue
    phase = tau * np.cumsum(f) / SR
    edge = noise(
        t, (715, 312, 0.36), (1560, 480, 1), (3620, 1140, 0.68), (6050, 1530, 0.18)
    )
    rush = noise(t, (670, 135, 0.41), (1040, 180, 0.34), (1980, 660, 0.28))
    body = (1 + 0.19 * pressure) * np.sin(phase)
    color = 0.5 + 0.35 * np.sin(tau * t * 0.136 - 1.16) + 0.1 * wander(t, 1.9)
    for k, (g, p) in enumerate(
        [
            (0.35, 0.4),
            (0.192, -0.9),
            (0.067, -1.1),
            (0.049, 1.6),
            (0.031, 1.8),
            (0.012, -0.7),
            (0.007, 1.5),
        ],
        2,
    ):
        # A mouth that opens with pressure and a broad, fixed bore resonance.
        seat = 0.57 + 0.71 * np.exp(-(((k * f - 913) / 314) ** 2))
        exc = 0.28 + 0.79 * force**1.55 + 0.045 * wander(t, 7)
        aperture = 0.70 + 0.54 * (color if k % 2 == 0 else 1 - color)
        body += g * aperture * seat * exc * np.sin(k * phase + p)
    air = 0.066 * edge * (0.64 + 0.24 * np.sin(phase + 0.5)) + 0.043 * rush
    onset = cos(t / (0.08 * scale)) * cos((t[-1] - t) / (0.30 * scale))
    sound = (
        force * body
        + air
        * (pressure**0.72 + 0.59 * leak + 0.52 * np.exp(-(((t - 0.28) / 0.19) ** 2)))
        * onset
    )
    return stereo(level * sound, pan + 0.07 * np.sin(tau * t / 14))


def glass(note, level, length, pan=0):
    t = np.arange(round(length * SR)) / SR
    ring = np.zeros(len(t))
    # The rim, its two nodal pairs and a faint inharmonic body.
    for i, (ratio, g, decay) in enumerate(
        [
            (1, 1, 1),
            (2, 0.20, 0.62),
            (2.71, 0.061, 0.26),
            (4.01, 0.061, 0.21),
            (5.11, 0.014, 0.18),
        ]
    ):
        strike = 0.028 + 0.19 / (1 + i)
        a = (
            cos(t / strike)
            * np.exp(-3 * t / (length * decay))
            * cos((length - t) / 1.46)
        )
        a *= 1 + 0.09 * np.sin(1.85 * t + 0.82 * i)
        ring += a * g * np.sin(tau * (R * note * ratio) * t + 0.4 * i)
    wash = (
        noise(t, (1510, 450, 0.8), (3030, 790, 0.4))
        * cos(t / 0.2)
        * cos((1.54 - t) / 1.16)
    )
    return stereo(level * (ring + 0.011 * wash),pan)


def ease(x):
    a=np.clip(x,0.,1.)
    return a*a*(3-2*a)

def glide(t,keys):
    ts,xs=np.array(keys).T
    indices=np.clip(np.searchsorted(ts,t),1,len(ts)-1)
    f=ease((t-ts[indices-1])/(ts[indices]-ts[indices-1]))
    return xs[indices-1]*(1-f)+xs[indices]*f

def sing(duration,path,pan=0,gain=1,scale=1,vowels=(.1,.7,.1),attack=1.5,fade=2.1,*,frequencies=None):
    start,end=0,duration
    a=round(start*SR)
    t=np.arange(round(end*SR)-a)/SR
    p=np.log2(frequencies/ROOT) if frequencies is not None else glide(t,[(when-start,np.log2(ratio)) for when,ratio in path])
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
    return stereo(y,pan)


def folder(file):
    out=RUN/Path(file).resolve().parent.name
    out.mkdir(exist_ok=True,parents=True)
    return out


def bus(out,name):
    return np.memmap(out/(name+'.raw'),dtype='<f4',mode='w+',shape=(N,2))


def bed(name):
    if name not in ('orbit','silk'):
        raise ValueError(name)
    path=RUN/(name+'.raw')
    sources=[RUN.parent/'ghosts'/f'{i:02}-{name}.raw' for i in range(1,7)]
    if not path.exists() or path.stat().st_size!=N*8 or any(x.stat().st_mtime>path.stat().st_mtime for x in sources):
        tmp=path.with_suffix('.'+str(os.getpid()))
        with tmp.open('wb') as dest:
            for src in sources:
                with src.open('rb') as f:
                    shutil.copyfileobj(f,dest)
        tmp.replace(path)
    return np.memmap(path,dtype='<f4',mode='r',shape=(N,2))


def add(bus,at,wave,gain=1,pan=0):
    j=round(at*SR)
    start=max(0,-j)
    end=min(len(wave),len(bus)-j)
    if end<=start:return
    x=np.asarray(wave[start:end])
    if x.ndim==1:x=x[:,None]
    if np.ndim(gain)==1:gain=np.asarray(gain)[start:end,None]
    if np.ndim(pan)==1:pan=np.asarray(pan)[start:end,None]
    bus[j+start:j+end]+=x*gain*np.sqrt(np.maximum(0,1+np.array([-1,1])*pan))


def IR(bus,seconds=4,decay=1.0,delay=.04,cutoff=3600,wet=.4,width=.4,seed=20):
    """Stereo overlap-add, exponential tail, seconds for decay and delay."""
    gen=np.random.default_rng(seed)
    t=np.arange(round(seconds*SR))/SR
    hop=2**(len(t)-1).bit_length()
    hz=np.fft.rfftfreq(2*hop,1/SR)
    filt=[]
    for ch in (0,1):
        ir=gen.standard_normal(len(t))*np.exp(-t/decay)*cos((t-delay)/.065)
        ir/=np.linalg.norm(ir)+1e-15
        filt.append(np.fft.rfft(ir,2*hop)*wet/(1+(hz/cutoff)**2))
    tails=np.zeros((hop,2),'f')
    for j in range(0,len(bus),hop):
        chunk=bus[j:j+hop]
        mono=chunk.mean(axis=1)
        for ch in (0,1):
            x=mono*(1-width)+chunk[:,ch]*width
            y=np.fft.irfft(np.fft.rfft(x,2*hop)*filt[ch])
            chunk[:,ch]+=y[:len(x)]+tails[:len(x),ch]
            tails[:,ch]=y[hop:]
    return bus


def print_mix(out,mix):
    assert mix.shape==(N,2),mix.shape
    peak=max(float(np.max(abs(x))) for x in np.array_split(mix,48))
    rms=np.mean([np.mean(x*x,dtype=float) for x in np.array_split(mix,48)])**.5
    assert np.isfinite(rms) and rms>0
    scale=min(1,.90/peak)
    print('peak',peak*scale,'rms',rms*scale,'scale',scale,flush=True)
    tmp=out/'printing.wav'
    with sp.Popen(['ffmpeg','-v','error','-y','-f','f32le','-ar','48000','-ac','2','-i','-','-c:a','pcm_s24le',tmp],stdin=sp.PIPE) as proc:
        for x in np.array_split(mix,48):
            proc.stdin.write(np.asarray(x*scale,dtype='<f4').tobytes())
    if proc.returncode:raise RuntimeError('FFmpeg')
    tmp.replace(out/'mix.wav')


def info(out,title,theme,colors,scenes):
    assert len(scenes)>1
    previous=-1
    cues=[]
    for t,name,cast,listen in scenes:
        assert previous<t<480
        cues.append(dict(at=float(t),title=name,cast=cast,listen=listen))
        previous=t
    (out/'score.json').write_text(json.dumps(dict(id=out.name,title=title,theme=theme,colors=colors,scenes=cues),ensure_ascii=False,indent=2))
