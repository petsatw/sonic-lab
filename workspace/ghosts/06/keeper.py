"""The Last Lightkeeper. Render only the ghosts for chapter six."""
import numpy as np
import json
from pathlib import Path
folder = Path(__file__).resolve().parent
out = folder.parents[1] / 'runs' / 'ghosts'
out.mkdir(exist_ok=True, parents=True)
info = json.loads((folder/'story.json').read_text())
rng = np.random.default_rng(3321)
S = 48000
tonic = 44 * 2**(-727/1200) * 7.5
n = 80*S
tau = np.pi*2
near = 2**(info['cents']/1200)
dry = np.zeros((n,2))
send = np.zeros(n)

def ease(x):
    return .5-.5*np.cos(np.clip(x,0,1)*np.pi)

def sweep(t,steps):
    """Time, target and duration of the next gesture."""
    a = np.zeros_like(t) + steps[0][1]
    for (u,b,d),(_,last,_) in zip(steps[1:],steps):
        a += (b-last)*ease((t-u)/d)
    return a

def air(t,rate):
    k = np.arange(t[0]-1,t[-1]+1,1/rate)
    return np.interp(t,k,rng.normal(size=len(k)))

def radiate(offset,x,position,depth):
    j=slice(offset,offset+len(x))
    dry[j,0]+=x*np.sqrt(1-position)
    dry[j,1]+=x*np.sqrt(1+position)
    send[j]+=depth*x

def wire(start,stop,pitches,dynamic,focus,az):
    # Excite a single uninterrupted length of wire with rising air pressure.
    # The slow path changes which partials can escape at the sounding hole.
    i=round(start*S)
    t=np.arange(i,round(stop*S))/S
    f=tonic*2**sweep(t,[(a,np.log2(h),d) for a,h,d in pitches])
    # Fretless slides on narrow intervals. For a wider crossing,
    # pluck the destination while damping the old string, not a pitch sweep.
    phi=tau*np.cumsum(f)/S
    overlaps=[]
    for (when,note,length),(_,old,_) in zip(pitches[1:],pitches):
        if abs(np.log2(note/old))<.157:
            continue
        i0=max(0,round((when-start)*S))
        i1=min(len(t)-1,round((when+length-start)*S))
        shift=slice(max(i0-6500,0),min(i1+6500,len(t)))
        mix=ease((t[shift]-when+.135)/(length+.27))
        prev=phi[i0]+tau*tonic*old*(t[shift]-t[i0])
        nxt=phi[i1]+tau*tonic*note*(t[shift]-t[i1])
        overlaps.append((shift,mix,prev,nxt))

    wind_gate=np.ones(len(t))
    for shift,mix,_,_ in overlaps:
        wind_gate[shift]=1-4*mix*(1-mix)
    envelope=sweep(t,dynamic)*ease((t-start)/1.38)*ease((stop-t)/1.72)
    open_port=sweep(t,focus)
    breath=air(t,2.1)
    x=np.zeros_like(t)
    for j,amount in enumerate([1,.235,.124,.085,.055,.043,.026,.022,.015],1):
        hz=f*j
        color=.31+.94*np.exp(-.5*((hz-540-310*open_port)/212)**2)+.81*np.exp(-.5*((hz-1630-700*open_port)/308)**2)
        if j==1:color=.91+.18*color
        surface=.026*air(t,3.7)+.018*air(t,30)
        offset=rng.uniform(0,tau)
        carrier=np.sin(phi*j+offset)
        for shift,mix,prev,nxt in overlaps:
            carrier[shift]=(1-mix)*np.sin(prev*j+offset)+mix*np.sin(nxt*j+offset)
        x+=amount*color*(1+surface)*carrier
    x*=envelope*(1+.023*breath)
    pos=np.linspace(az[0],az[1],len(t))
    radiate(i,x,pos,.91)
    # A comb of little bands of wind centered exactly on the string.
    # Use two independent quadratures, never detune the main oscillator.
    for side in [-1,1]:
        wind=np.zeros(len(t))
        for j in [1,2,3,5,7]:
            w=.066/j**.46
            wind+=w*(np.sin(phi*j)*air(t,j*9)+np.cos(phi*j)*air(t,j*9))
        radiate(i,wind*envelope*wind_gate,side*.84,.43)

def bell(when,note,strength,pos,reach):
    # Reverse the propagation of a pluck to let the listener hear the
    # high strings arriving last. All string modes share a point of contact.
    i=int((when-reach)*S)
    t=np.arange(i,int((when+6.5)*S))/S-when
    x=np.zeros(len(t))
    phase=rng.uniform(.04,.19)
    for k in range(1,13):
        hz=tonic*note*k*np.sqrt(1+.000016*(k*k-1))
        env=np.exp(-np.maximum(t,0)*(.72+.36*k)+np.minimum(t,0)*(.59+.43*k)/(.32*reach))
        x+=env*np.sin(tau*t*hz+phase*k)*np.sin(.31*np.pi*k)/k**1.37
    x*=strength*1.48*ease((t+reach)/(.28*reach))*ease((6.5-t)/.95)
    radiate(i,x,pos,1.5)

# Motif. The fourth lifts and folds inward. A single string answers below.
wire(9.0,25.6,
 [(9,2,0),(13.69,8/3,.23),(16.86,2.5,.57),(18.42,2,.46),(21.48,16/9,.7)],
 [(9,0,0),(9,.55,4.3),(12.96,.285,.71),(13.88,.73,1.62),(15.5,.5,2.2),(17.95,.64,2.63),(21.3,0,4.3)],
 [(9,0,0),(12,1,3),(16,0,6)],[-.31,.15])
bell(12.7,1,.34,.46,4.2)
bell(15.1,4,.14,-.52,4.1)
bell(20.24,3,.19,.61,4.0)
bell(24.1,1.5,.41,-.42,5.4)
bell(25.95,2,.22,-.64,3.1)
bell(28.1,16/9,.24,.56,3.0)

# The return reverses the shape. Octave light blooms over a held fifth.
wire(23.6,39.15,
 [(23.6,1.5,0),(27.73,16/9,.65),(29.32,2,.71),(33.53,1.5,.55)],
 [(23.6,0,0),(23.6,.58,3.7),(27.55,.69,2.47),(31.4,.34,3.55),(35,.0,4.1)],
 [(23.6,.64,0),(28,.14,2.5),(32,1,3)], [.25,-.36])
bell(33.11,4,.23,-.45,5.3)
bell(35.86,3,.24,.52,4.5)
bell(39.35,2,.42,-.42,5.9)
bell(42.55,4,.13,.68,4.3)
bell(45.89,4/3,.31,-.38,5.1)
bell(47.1,2.5,.12,.53,4.2)

# Expose just the narrow lean and landing as Silk Moth dies into silence.
wire(31.45,61.86,
 [(31.45,2,0),(33.52,2.5,.67),(35.65,8/3,.52),(37.8,3,.68),
  (42.11,8/3,.86),(44.4,2.5,.48),(info['turn']-.87,2*near,.87),(53.16,2,1.12)],
 [(31.45,0,0),(31.45,.51,3.3),(35.5,.764,4.14),(40.8,.51,2.47),(44.5,.75,2.24),
  (47.1,.48,1.46),(49.1,.74,2.34),(52.13,.61,2.15),(54.3,.73,1.81),(56.2,0,5.66)],
 [(31.45,.21,0),(35,1,5),(40.8,.12,4.83),(44.9,.68,3),(49.2,0,7)],[-.07,.09])
bell(56.4,1,.31,-.55,2)
bell(58.76,1.5,.22,.51,3.89)
bell(62.53,2,.14,-.32,4.1)
bell(65.32,4,.066,.45,3.6)
# The upper note breaks up into narrow, pitched bands of sea air.
# Let a few grains escape and leave the drone's own light behind.
a=int(54.4*S)
t=np.arange(a,70*S)/S
env=ease((t-54.4)/4.6)*ease((69.7-t)/10)
for sign in [-1,1]:
    x=0
    for j in [2,3,4,6]:
        phi=tau*tonic*t*j
        spread=5.1*j
        x+=.135*(np.sin(phi)*air(t,spread)+np.cos(phi)*air(t,spread))/j
    radiate(a,x*env,sign*.94,.82)

def diffuse(a):
    # Coherent early reflections, air absorption and divergent late tails.
    length=2**22
    t=np.arange(7*S)/S
    src=np.fft.rfft(a,length)
    f=np.fft.rfftfreq(length,1/S)
    src*=(1-np.exp(-(f/155)**4))/np.sqrt(1+(f/2800)**4)
    common=rng.standard_normal(len(t))
    for ch in range(2):
        impulse=(.55*common+.835*rng.standard_normal(len(t)))*np.exp(-1.01*t)*(1-np.exp(-6*t))
        impulse[t<.042]=0
        impulse/=np.linalg.norm(impulse)
        for timing,weight in [(.084,.21),(.173,-.15),(.31,.12)]:
            impulse[int(timing*S*(1+ch*.08))]+=weight
        dry[:,ch]+=.69*np.fft.irfft(src*np.fft.rfft(impulse,length),length)[:n]
diffuse(send)
t=np.arange(n)/S
dry*=(ease((t-8)/1.5)*ease((71-t)/4.9))[:,None]
active=dry[8*S:71*S]
dry*=min(.030/np.sqrt(np.mean(active**2)),.253/abs(dry).max())
print('active RMS',np.sqrt(np.mean(active**2)),'peak',abs(dry).max())
assert not dry[:8*S].any() and not dry[71*S:].any() and np.isfinite(dry).all()
dry.astype('<f4').tofile(out/'06.raw')
