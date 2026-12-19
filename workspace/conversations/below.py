"""Melodic and bronze models from Night Sky 03. Render into a per-role bus."""
import numpy as np
sr=24000
F=44*2**(-727/1200)*7.5
PI=np.pi
T=np.arange(sr*80)/sr
def ease(x):
    return .5-.5*np.cos(PI*np.clip(x,0,1))
def movement(t,pairs):
    times,values=np.array(pairs).T
    i=np.clip(np.searchsorted(times,t,side='right')-1,0,len(times)-2)
    return values[i]+(values[i+1]-values[i])*ease((t-times[i])/(times[i+1]-times[i]))
def emit(start,y,pos,reverb):
    j=round(sr*start)
    n=min(len(y),len(track)-j)
    a=np.asarray(pos)*PI/4+PI/4
    for k,pan in enumerate([np.cos(a),np.sin(a)]):
        track[j:j+n,k]+=(pan*y)[:n]
# A heavy stationary bronze body. Only the mouth and its adjacent skirt
# rotate into the water. The fifth flexural pair has a faster split and
# loses energy first. No articulated mallet strikes in the foreground.
def bell(start,ratio,level,pan,hold=1,light=0):
    t=T[:int(sr*15)]
    for i,(f,wt,decay,attack) in enumerate([
        (.5,.18,3.25,1.65),(1,.92,3.65,1.23),(1.501,.14,2.26,.86),
        (2.0004,.51,2.99,.80),(2.49,.067,1.6,.56),(3.0002,.35,2.22,.52),
        (3.987,.12,2.08,.36),(5.024,.105,1.84,.26),
        (6.019,.132,1.82,.135),(7.947,.069,1.26,.105),(9.27,.031,.81,.097),
        (11.97,.042,.86,.096),(15.1,.016,.64,.087)]):
        # Faint, progressively faster beating at the edge of the casting.
        fr=F*ratio*f
        p=2*PI*(fr*t+.032*np.exp(-t/.48))+rng.uniform(0,2*PI)
        partial=np.sin(p)+(.17+.026*i)*np.sin(p+2*PI*(.07+.007*i*i)*t+.85)
        env=(1-np.exp(-(t/(attack*(1-.32*light)))**1.8))*np.exp(-t/(decay*hold))*ease((15-t)/4)
        y=level*wt*partial*env*(1+(i/6)*light)
        emit(start,y,pan+.13*np.sin(.4*t+i),.71)
def wind(t,frequency,bw):
    f=np.fft.rfftfreq(len(t),1/sr)
    spec=np.fft.rfft(rng.normal(size=len(t)))
    y=np.fft.irfft(spec*np.exp(-.5*((f-frequency)/bw)**2),len(t))
    return y/np.std(y)
def call(keys,level,pan,low=False):
    # A pitched throat made from asymmetrical glottal pulses. The sung
    # pitch is untouched by formant or air movement. Tuple columns are
    # absolute time, frequency ratio, air pressure and vowel opening.
    start=keys[0][0]
    t=T[:round((keys[-1][0]-start)*sr)]
    a,b,c,d=np.array(keys).T
    def interp(values):
        return movement(t,list(zip(a-start,values)))
    pitch=F*2**interp(np.log2(b))
    amp=interp(c)
    aperture=interp(d)
    breath=wind(t,1350,680)*.009+wind(t,2750,680)*.006
    # Fine noise passes through the same gesture as the pitched core.
    phase=2*PI/sr*np.cumsum(pitch)
    # Brief diaphragmatic release before larger leaps, never a pitch wobble.
    for j in range(1,len(a)):
        if abs(np.log2(b[j]/b[j-1]))>.16:
            amp*=1-.52*np.exp(-((t+start-(a[j]+a[j-1])*.5)/.345)**2)
    strength=amp*(1+.017*wind(t,2.1,1.2)+.006*wind(t,16,8))
    y=0
    divide=0
    v=1 if not low else .74
    for h in range(1,17 if low else 10):
        freq=pitch*h
        def fm(center,width):
            return 1/(1+((freq-center)/width)**2)
        weight=(.42*fm(285*v,171)+1.40*fm((389+342*aperture)*v,146)+.91*fm((925+335*aperture)*v,183)+
                .64*fm((2600-235*aperture)*v,182)+.31*fm(3015*v,200)+.048)
        weight=weight/h**(1.37 if low else 1.25)
        divide+=weight**2
        y+=weight*(np.sin(h*phase-.15*h*h)+.025*np.sin(h*phase+.47*h)*wind(t,2.3,2.1))
    env=level*strength
    out=env*(y/(divide+.002)**.5+breath*(2-.92*amp))
    emit(start,out,pan+.12*np.sin(.34*t+.6),.66 if low else .97)
