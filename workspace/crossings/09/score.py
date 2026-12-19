from pathlib import Path
import sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import ensemble as e
SR=e.SR
R=e.R
out=e.folder(__file__)
from math import pi, sqrt
tau=pi*2
dice=np.random.default_rng(499333)
u=dice.uniform
def tone(n):
    oct,k=divmod(n,12)
    return 2.**oct * [1,2**(110/1200),9/8,6/5,5/4,4/3,45/32,3/2,8/5,5/3,16/9,15/8][k]

def wash(t,*bands):
    f=np.fft.rfftfreq(len(t),1/SR)
    y=np.fft.irfft(np.fft.rfft(dice.standard_normal(len(t)))*sum(a*np.exp(-((f-h)/w)**2) for h,w,a in bands),n=len(t))
    return y/y.std()

def modes(t,bank):
    # complex exponential bank in blocks. Each partial has a separate damping time.
    hz,g,phase,decay=np.array(bank).T
    block=512
    pole=(-1/decay+1j*tau*hz)/SR
    z=np.exp(np.arange(block)*pole[:,None]).astype('complex64')
    amp=(np.exp(np.outer(np.arange(0,len(t),block),pole)+1j*phase)*g).astype('complex64')
    return (amp@z).imag.ravel()[:len(t)].copy()

# The belfry. Each casting has its own pair of slightly split modes per overtone.
def bell(when,i,v,shift=0,distance=.57,pan=None):
    if when*SR > len(dry):return
    n=[12,8,7,4,1][i]+shift
    f=R*tone(n)
    t=np.arange(int((15+9*(250/f)**.75)*SR),dtype='f')/SR
    r=np.random.default_rng(721+i)
    lines=[]
    for k,(ratio,power,decay) in enumerate((
        (.499,.31,8.7),(1,.48,7.8),(1.195,.69,6.1),(1.502,.255,2.7),(2.002,1.05,4.32),
        (2.508,.123,1.72),(2.686,.227,1.6),(2.983,.31,2.3),(3.344,.12,1.1),
        (4.086,.295,1.28),(4.773,.149,.85),(5.414,.19,.81),(6.213,.15,.63),
        (6.88,.13,.45),(7.531,.096,.42),(8.32,.106,.28),(9.39,.074,.31),
        (11.18,.06,.14),(13.2,.059,.19),(15.47,.04,.11))):
        hz=ratio*f*r.uniform(.9979,1.0021)
        amp=power*(1 if k<5 else 1+1.05*v)*(.92+.2*r.random())/(1+(hz/(10200-4800*distance))**2)
        life=decay*(1 if k<5 else 1.5)*((260/f)**.56)
        ph=r.uniform(-pi,pi)
        split=r.uniform(.0006,.003)*hz
        for offset,g in [(0,.69),(split,.43)]:
            if hz>16000: continue
            lines.append((hz+offset,amp*g,ph+u(-.4,.4),life*r.uniform(.85,1.14)))
            lines.append((hz+offset,amp*g*(.18+v*.52+.19*k),ph,.038+.17/(k+1)))
    y=modes(t,lines)
    m=int(SR*.28)
    y[:m]+=.46*wash(t[:m],(f*1.78,f*.91,1),(2030,900,.4),(4600,2150,.27))*np.exp(-t[:m]/.023)
    y*=e.cos(t/(.0016+distance**3*.032))*e.cos((t[-1]-t)/3)
    place(when,y,.030*v,[-.69,.52,-.37,.29,.02][i] if pan==None else pan,distance)

def place(a,y,g,p,h):
    if y.ndim==2:y=y.mean(axis=1)
    # Time-of-arrival difference at the ears falls as the sound approaches the crossing.
    e.add(send,a,y,g*(.11+h),np.asarray(p)*.85)
    for ch,sign in enumerate([-1,1]):
        e.add(dry,a+max(0,-sign*float(np.mean(p))*.00048),y,g*np.sqrt(1+sign*np.asarray(p))*(1-.86*h)/sqrt(2),sign)

def rooms():
    # Scattered first reflections, a bright aisle, then a long dark field.
    rand=np.random.default_rng(8686)
    L=2**19
    hz=np.fft.rfftfreq(2*L,1/SR)
    t=np.arange(L)/SR
    spectra=[]
    for channel in range(2):
        s=np.zeros(L)
        for k,d in enumerate((.016,.031,.053,.091,.178)):
            s[round(SR*d*rand.uniform(.87,1.13))]=[.29,.24,-.18,.13,.1][k]
        sp=np.fft.rfft(s,2*L)/(1+(hz/3700)**2)
        for delay,dec,hpf,lpf,amt in [(.029,.48,120,6000,.52),(.099,1.83,61,2700,1.09),(.211,3.1,24,480,.32)]:
            noise=rand.standard_normal(L)*e.cos((t-delay)/(.03+delay))*np.exp(-t/dec)*e.cos((t[-1]-t)/.6)
            sp+=np.fft.rfft(noise,2*L)*amt/np.linalg.norm(noise)*hz/(hz+hpf)/(1+(hz/lpf)**2)
        spectra.append(sp)
    for ch in range(2):
        tail=np.zeros(L,dtype='f')
        for a in range(0,len(dry),L):
            cut=send[a:a+L]
            x=.8*cut[:,ch]+.2*cut[:,1-ch]
            wet=np.fft.irfft(np.fft.rfft(x,2*L)*spectra[ch],2*L)
            dry[a:a+L,ch]+=wet[:len(cut)]+tail[:len(cut)]
            tail[:]=wet[L:]

def start(seconds):
    global dry,send
    dry=np.zeros((seconds*SR,2),'f')
    send=np.zeros_like(dry)
# Organ. Registration is a spectrum and a list of independently voiced ranks.
registers={
    'wood': [1,.07,.19,.04,.031,.009,.015],
    'principal':[1,.5,.22,.185,.12,.066,.042,.036,.04,.025,.019,.009],
    'swell':[.68,.51,.51,.45,.34,.32,.24,.17,.11,.097,.086,.071,.055,.04,.036,.023,.016,.011,.008],
    'reed':[.73,.62,.52,.53,.71,.51,.55,.33,.26,.19,.11,.088,.063,.079,.088,.054,.045,.041,.025,.021,.015,.012,.009],
    'pedal':[1,.33,.13,.08,.033,.025,.013,.015],
}
ranks={
    'floor':[('pedal',1,1,0),('wood',2,.31,-1.7)],
    'flute':[('wood',1,1,0)],
    'sun':[('principal',1,.84,0),('wood',2,.33,2.2),('wood',3,.24,-1),('principal',4,.25,-1),('wood',5,.147,1),('wood',6,.186,-2.7)],
    'silver':[('swell',1,.56,-2.4),('swell',1,.56,4.0),('wood',2,.14,1)],
    'horn':[('reed',1,.83,1.7),('principal',.5,.45,-1),('wood',2,.29,1.6)],
    'abyss':[('reed',1,.64,-.87),('principal',.5,.69,1),('wood',.333333,.54,1.5),('reed',.2,.26,-.6)],
}
def organ(a,d,n,v=1,reg='flute',p=0,h=.52,bend=0,expr=None):
    # Every pipe has a fixed small deviation, and the gooseneck water stop couples the air columns.
    if d>11:
        # Preserve continuity with short overlapping staggered breaths on very long tones.
        organ(a,10,n,v,reg,p,h,bend,expr)
        organ(a+9.81,d-9.81,n,v,reg,p,h,bend,expr)
        return
    t=np.arange(round((d+.47)*SR),dtype='f')/SR
    f0=R*tone(n)
    outwave=np.zeros_like(t)
    for name,ratio,g,detune in ranks[reg]:
        rng=np.random.default_rng(55000+n*12+round(ratio*10))
        f=f0*ratio*2**((detune+rng.normal(0,.74))/1200)
        att=(.043+.089*(112/f)**.81)*u(.69,1.37)
        att=min(att,d*.36)
        dt=u(0,.032)
        air=np.interp(t,np.arange(0,d+1,.092),dice.normal(0,.6,len(np.arange(0,d+1,.092))))
        wind=air+1.8*np.sin(tau*(a+t)*.22)+.63*np.sin(tau*(a+t)*.35)
        wind+=rng.uniform(-34,17)*np.exp(-t/(att*.55))-9*e.cos((t-d+.014)/.13)
        if bend:wind+=bend*e.cos((t-d*.19)/(d*.79))
        phase=(tau/SR*f*np.cumsum(np.exp2(wind/1200))+u(0,tau)).astype('d')
        # Wavetable gives each rank its own stationary pressure spectrum.
        x=np.arange(4096)*tau/4096
        wave=np.zeros_like(x)
        for j,level in enumerate(registers[name],1):
            if f*j>13300:break
            form=1/(1+(f*j/(2450 if name=='swell' else 3750))**2)
            if name=='reed':form*=.59+1.2*np.exp(-((f*j-884)/486)**2)+.42*np.exp(-((f*j-2150)/480)**2)
            wave+=level*rng.uniform(.83,1.19)*form*np.sin(x*j+rng.uniform(-pi,pi))
        sig=(wave/wave.std()).astype('f')[(phase*(4096/tau)).astype('i')&4095]
        sig*=1+.011*air
        sig+=(.19*np.sin(phase*2.01)+.14*np.sin(phase*3.05))*np.exp(-t/att)
        outwave+=g*sig*e.cos((t-dt)/att)*e.cos((d+att*.64-t)/att)
    # Chiff and wind noise on the onset.
    m=min(len(t),round(SR*.5))
    outwave[:m]+=.18*wash(t[:m],(600,216,1),(1600,640,.51),(3850,1250,.28))*e.cos(t[:m]/.028)*np.exp(-t[:m]/.072)
    if expr:outwave*=np.interp(t/d,*zip(*expr))
    place(a,outwave,.043*v,p,h)

def chord(a,d,notes,v=1,reg='sun',h=.56,roll=.031,**kwargs):
    for i,n in enumerate(notes):
        organ(a+i*roll,d-.4*i*roll,n,v*(1.1 if i==0 else 1),reg,(-.41+.85*i/max(1,len(notes)-1))*(-1 if n%2 else 1),h,**kwargs)

def hunt():
    # Plain hunt on five, rung once from rounds to rounds across the whole service.
    row=list(range(5))
    for i,(times,force,octave,room) in enumerate((
        ([.9,4.45,7.95,11.3,16.62],1.08,0,.71),
        ([39.9,43.24,49.91,57.04,63.63],.78,0,.49),
        ([82.2,90.72,94.18,117.03,125.61],1.03,0,.69),
        ([140.6,146.3,149.1,157.56,165.72],.69,12,.42),
        ([180.2,186.3,191.84,201.32,209.6],1.22,0,.68),
        ([213.08,217.58,221.56,225.32,228.39],1.26,-12,.31),
        ([267.04,275.6,285.5,294.71,304.43],.54,12,.87),
        ([310.2,317.3,325.98,339.66,343.32],1.03,0,.6),
        ([367.04,370.29,373.61,376.55,379.46],1.27,-12,.41),
        ([395.3,397.66,400.09,402.63,405.71],1.19,0,.4),
        ([432.75,438.31,443.04,449.1,455.72],.99,0,.73),
    )):
        for k,(when,b) in enumerate(zip(times,row)):
            bell(when,b,force*u(.9,1.085),octave,room)
            if i in (8,9):
                bell(when+.064+k*.023,b,force*.59,octave+12,.74)
        for j in range(i%2,4,2):row[j],row[j+1]=row[j+1],row[j]
    # At the wedding every moving clapper wakes a second, much smaller bell.
    # Each high answer arrives closer to the low impact until both strike as one.
    for j,(a,b) in enumerate(zip([367.04,370.29,373.61,376.55,379.46,395.3,397.66,400.09,402.63,405.71],
                                  [2,0,4,1,3,0,2,1,4,3])):
        bell(a+1.51*(1-j/9)**1.48,b,.51+.034*j,12,.47,.64 if j%2 else -.64)
    print("Plain hunt",flush=True)

def phrase(a,d,notes,voice='low',v=1,p=0,h=.33,att=.32,fade=.59,vowels=(.08,.62,.92,.06)):
    path=[]
    pressures=[]
    for j,pair in enumerate(notes):
        t,n=pair[:2]
        transition=pair[2] if len(pair)>2 else (.16 if voice=='cedar' else .31)
        if j:
            path.append((max(path[-1][0]+.001,t-transition*.72),path[-1][1]))
            pressures.append((t-transition*.2,.48))
        path.append((t+transition*.20 if j else 0,tone(n)))
        pressures.append((t+transition*.24 if j else 0,1. if j==0 else u(.77,1.1)))
    pressures.append((d,.82))
    if voice=='cedar':
        y=e.pipe(path,pressures)
        g=.118
    else:
        y=e.sing(d,path,scale=.89 if voice=='low' else 1.09,vowels=vowels,attack=att,fade=fade)
        g=.121
    t=np.arange(len(y),dtype='f')/SR
    # A new vowel, occasionally almost a second onset, for each change of note.
    for j,pair in enumerate(notes):
        if not j:continue
        k=pair[0]
        y*=1-(.23 if voice=='cedar' else u(.26,.62))*np.exp(-((t[:,None]-k+.105)/.127)**2)
    if voice != 'cedar':
        # The individual breaths are separate from the voiced phrases.
        h=max(h,.20)
        gen=np.random.default_rng(817+round(a*73))
        pre=gen.uniform(.43,.81)
        tb=np.arange(round(SR*(d+pre)))/SR-pre
        air=gen.standard_normal(len(tb))
        hz=np.fft.rfftfreq(len(tb),1/SR)
        wind=np.fft.irfft(np.fft.rfft(air)*(
             .78*np.exp(-((hz-875)/328)**2)+.9*np.exp(-((hz-1716)/512)**2)
             +.48*np.exp(-((hz-3550)/1350)**2)),n=len(tb))
        env=.123*e.cos((tb+pre)/(.62*pre))*e.cos((-tb-.024)/(.31*pre))
        env+=.078*np.exp(-((tb-.068)/.132)**2)
        for k,*_ in notes[1:]:
            env+=.043*np.exp(-((tb-k+.084)/.12)**2)
        env+=.037*np.exp(-((tb-d+.17)/.21)**2)*e.cos((d-tb)/.18)
        place(a-pre,wind*env/wind.std(),v*g,p,h*.57)
        y*=.935+.071*np.sin(tau*.36*t[:,None]+a)+.029*np.cos(tau*.72*t[:,None])
    place(a,y,v*g,p,h)

def floor(a,d,n,v=1,bend=0,expr=None):
    organ(a,d,n,v,'floor',.01,.3,bend,expr)

def arrival():
    phrase(18.37,7.7,[(0,-5),(2.91,0,.44),(4.63,1),(5.68,0,.59)],'low',1.04,-.23,.082,.71,.82)
    floor(24.27,7.58,-24,.78,expr=[(0,.27),(.47,1),(1,.6)])
    phrase(27.91,9.8,[(0,0),(1.83,-4),(2.65,-5),(5.62,-8,.78),(7.81,-11,.65)],'low',1,-.22,.139,.33,1.1,(.21,.87,.29,.81,.25))
    # Briefly, the organ knows the reply before the second singer does.
    organ(33.37,6.3,1,.9,'flute',.55,.72)
    organ(37.91,4.9,0,.85,'flute',-.53,.8)
    floor(39.9,8.66,-16,.85)
    phrase(45.08,8.12,[(0,7),(2.69,12,.6),(4.33,13),(5.43,12,.43)],'high',1.06,.39,.53,.41,1.27)
    chord(49.89,4.6,[-11,-4,5],.61,'flute',.6,.19)
    chord(54.6,4.9,[-12,-5,4],.64,'flute',.54,.19)
    phrase(54.27,9.76,[(0,12),(2.1,8),(2.94,7),(4.61,5),(5.87,4),(7.05,1,.51)],'high',.91,.23,.27,.56,.98)
    floor(58.02,7.21,-24,.86)
    organ(60.87,4.61,7,.53,'silver',-.48,.71)
    organ(63.84,3.47,8,.36,'silver',.58,.68)
    phrase(65.98,5.09,[(0,-11),(2.37,-12,.85)],'low',1,-.13,.18,.43,1.24,(.15,.38,.04))

def procession():
    # Slow, buoyant tread alternating between feet. The melody stays unmeasured.
    for j,(a,d,n,ch) in enumerate([
        (70.03,5.4,-24,[-5,0,4]),(75.51,4.9,-17,[-4,1,5]),
        (80.55,5.1,-16,[-4,0,8]),(85.79,4.6,-19,[-7,-2,5]),
        (90.66,4,-23,[-4,1,5]),(94.89,4.4,-24,[-5,0,4]),
        (99.56,4.1,-21,[-5,-2,3,7]),(103.9,3,-16,[-4,0,3,7]),
        (107.11,3.29,-19,[-7,0,5,8]),(110.68,3.5,-23,[-7,-4,1,5]),
        (114.46,2.4,-17,[-5,-2,2,7]),(116.92,5.28,-24,[-5,0,4,7]),
        (122.54,3.01,-16,[-4,0,5,8]),(125.65,7.1,-17,[-5,1,4,8])]):
        floor(a,d-.19,n,.94)
        chord(a+.17,d-.36,ch,.68 if j<7 else .75,'flute' if j<5 else 'sun',.59 if j<10 else .68,.059)
        if j<5:
            organ(a+d*.45,d*.5,ch[-1]+7,.54,'silver',.45,.68)
        if j>=10:organ(a,d-.28,n+12,.59,'horn',-.19,.79)
    phrase(77.18,8.81,[(0,7),(2.38,8),(3.62,12,.21),(6.91,8,.23),(7.48,7)],'cedar',.91,-.4,.37)
    phrase(88.06,10.6,[(0,5),(2.48,8),(3.26,7),(4.51,5),(6.78,4),(8.93,1,.32)],'cedar',1,-.23,.31)
    phrase(101.46,9.74,[(0,3),(1.68,7),(2.3,12),(5.42,15),(7.19,14),(8.08,12)],'cedar',.93,.27,.34)
    organ(111.56,2.71,13,.7,'silver',.39,.55)
    organ(114.45,2.36,14,.74,'silver',.4,.5)
    organ(116.94,5.25,16,.83,'silver',.46,.46)
    phrase(117.63,6.38,[(0,4),(2.59,7),(4.82,8)],'cedar',.83,-.56,.29)
    chord(129.91,7.35,[0,7,12],.53,'abyss',.67,.23,bend=-297,expr=[(0,.12),(.47,1),(1,0)])

def vows():
    # A whispered exchange across the two galleries. They have the same text at different speeds.
    phrase(142,8.51,[(0,12),(1.33,8),(3.04,7),(5.81,5),(6.91,4)],'high',.84,.6,.34,.64,.73)
    phrase(149.19,8.03,[(0,0),(1.05,-4),(1.89,-5),(3.52,-7),(4.76,-8),(6.69,-11)],'low',.94,-.62,.37,.38,.84)
    phrase(158.87,6.39,[(0,1),(1.24,4),(2.55,5),(4.29,8,.37)],'high',1,.53,.26,.39,.73)
    phrase(162.78,6.81,[(0,-11),(1.18,-8),(2.74,-7),(4.15,-4,.61)],'low',.94,-.52,.22,.32,.74)
    phrase(168.65,10.4,[(0,8),(3.38,7,.91),(6.04,4),(7.38,1,.52)],'high',.87,.29,.32,.82,1.72)
    phrase(169.48,9.86,[(0,-7),(2.08,-5),(4.91,-8),(6.78,-5,.6),(8.29,-4)],'low',.97,-.17,.3,.83,1.3)
    organ(172.02,7.24,12,.54,'silver',.51,.79,bend=-110)
    # Five staggered falls. The bass stays rigid.
    for j,(a,n) in enumerate(zip([180.36,185.61,191.88,200.27,208.87],[4,1,8,7,12])):
        floor(a,6.21,-24,.67+j*.092)
        chord(a,8.17,[n-12,n],.57+j*.084,'silver' if j<3 else 'horn',.5,.3,bend=[-386,-110,-115,-700,-1200][j],
              expr=[(0,.76),(.39,1.12),(1,.02)])
    phrase(186.61,8.26,[(0,7),(1.31,8),(2.49,7),(3.24,5),(5.19,4),(6.29,1)],'cedar',.89,-.4,.41)
    phrase(196.33,7.06,[(0,0),(1.1,-5),(2.06,-4),(3.61,-5),(5.4,-8)],'cedar',1.06,.43,.41)
    phrase(205.13,5.76,[(0,1),(2.42,0,1.13)],'high',.91,.06,.17,.46,.96)

def inundation():
    # The organ is inverted. Every foot of pipe develops two longer, lower throats.
    for j,(a,notes) in enumerate([(212.41,[4,7,12]),(218.51,[8,13,16]),(224.12,[11,15,19,22])]):
        chord(a,7.3,notes,.94,'abyss',.45,.45,bend=-((j+1)*210),expr=[(0,.17),(.51,1),(.87,1),(1,.11)])
        floor(a,6.64,[-23,-24,-27][j],1.14,bend=-158)
    # An abrupt severance. The tail must be present, then gone.
    chord(228.19,3.64,[-5,0,4,7,12],.69,'horn',.41,.061,bend=-1183)
    phrase(239.43,5.13,[(0,-5),(1.16,-4),(2.16,-5),(3.42,-8)],'cedar',.81,.32,.17)
    phrase(246.2,5.95,[(0,-8),(2.13,-7,.71),(3.54,-5,.24)],'low',.79,-.39,.09,.36,1.19,(.08,.33,.13))
    phrase(253.41,9.41,[(0,-5),(3.36,0,.86),(6.21,1),(7.77,0,.64)],'cedar',.81,.16,.57)
    phrase(258.01,6.67,[(0,0),(2.41,1),(4.61,0,.52)],'high',.83,-.18,.11,.61,1.14,(.13,.59,.21))

def recovery():
    # A cedary duet, each phrase an interval higher.
    organ(265.26,9.82,-12,.84,'flute',-.22,.72)
    phrase(266.78,8.05,[(0,0),(1.11,1),(2.71,4),(5.56,1),(6.12,0)],'cedar',.82,-.44,.22)
    phrase(273.41,9.68,[(0,4),(1.97,5),(2.98,8),(5.31,7),(6.54,4),(7.49,5)],'high',1.01,.44,.26,.39,1.23)
    organ(280.14,9.7,-7,.81,'silver',-.52,.6)
    phrase(281.77,7.98,[(0,7),(1.03,8),(2.16,12),(4.41,8),(4.98,7),(6.66,5)],'cedar',.96,-.29,.36)
    phrase(288.33,8.61,[(0,12),(1.17,13),(2.08,16),(4.81,13),(6.11,12,.64)],'high',.92,.32,.48,.34,.8)
    chord(293.04,7.34,[-11,-4,5],.66,'flute',.76,.63)
    phrase(294.05,7.99,[(0,8),(2.13,7),(3.45,5),(6.09,1)],'cedar',.82,-.18,.35)
    phrase(298.27,9.22,[(0,5),(2.19,7),(5.13,4),(6.33,1),(7.33,0)],'high',.87,.27,.37,.43,1.32)
    chord(301.39,8.61,[-4,1,8],.55,'silver',.58,.64,bend=204,expr=[(0,.12),(.57,1.21),(1,.26)])
    floor(305.3,4.73,-24,1.12,204)

def ascent():
    # The same tread now walks up into the treble. Retune around the common tone A.
    for j,(a,d,n,ch) in enumerate([
        (310.19,6.03,-24,[-5,0,4]),(316.51,5.79,-23,[-4,1,5]),(322.51,5.6,-19,[-4,0,5,8]),
        (328.43,5.28,-21,[-5,-2,3,7]),(333.94,5.28,-16,[-4,0,3,7]),(339.45,4,-19,[-4,0,5,8]),
        (343.76,4.86,-23,[-7,1,5,8]),(349.08,4.68,-24,[-5,0,4,7]),
        (354.14,4.42,-27,[-3,0,4,9]),(358.76,4.12,-26,[-2,2,5,10]),(363,3.85,-25,[-1,2,7,11]),
        (367,3.07,-24,[0,4,7,12]),(370.22,3.1,-23,[1,5,8,13]),(373.56,2.89,-21,[3,7,10,15]),
        (376.53,2.81,-19,[5,9,12,17]),(379.47,3.61,-17,[7,11,14,19]),
        (383.24,3.55,-16,[8,12,15,20]),(387.01,3.53,-23,[8,13,17,20]),(390.79,4.39,-17,[7,11,14,19]),
        (395.32,7,-24,[4,7,12,16]),(402.56,3,-23,[5,8,13,17]),(405.69,8.19,-24,[4,7,12,16])]):
        floor(a,d,n,1+j*.009)
        if j<6:chord(a,d,ch,.71,'silver',.62,.084)
        else:chord(a,d,ch,.72,'sun',.51,.04)
        if j>=8:
            organ(a+.13,d-.17,n+12,.78,'horn',-.11,.48)
        if j>=11:
            organ(a+.13,d-.24,ch[0],.82,'horn',.23,.5)
            if j<19:organ(a+.12,d-.16,ch[-1]+7,.72,'silver',.54,.67)
    phrase(312.16,8.25,[(0,-5),(2.18,0),(3.96,1),(5.07,0),(6.45,-4)],'low',1,-.32,.25)
    phrase(319.3,8.89,[(0,7),(2.06,12),(3.83,13),(5.07,12),(7.29,8)],'high',.98,.43,.43)
    phrase(325.27,9.03,[(0,-7),(1.73,-4),(3.04,-5),(4.42,-2),(6.83,0)],'low',1.05,-.42,.37)
    phrase(331.44,9.47,[(0,7),(2.34,12),(4.49,15),(6.72,12),(8.38,8)],'high',.95,.36,.37)
    phrase(337.72,8.92,[(0,0),(1.72,-4),(2.97,-7),(5.14,-4),(6.09,1)],'low',.92,-.42,.31)
    phrase(341.92,9.27,[(0,5),(1.55,8),(3.46,7),(5.17,5),(6.67,4)],'high',1,.38,.39)
    phrase(350.4,10.13,[(0,4),(1.31,7),(3.44,9),(4.79,12),(6.73,14),(8.12,17)],'cedar',.86,-.41,.28)
    phrase(360.74,8.33,[(0,10),(1.98,11),(3.2,14),(5.13,11),(6.42,12)],'high',1.03,.27,.29)
    # A great contrary pull, the tenors falling while the other sounds rise.
    phrase(371.13,9.33,[(0,1),(2.28,-2),(5.01,-3),(6.4,-7),(8.05,-5)],'low',1.04,-.25,.22)
    phrase(382.42,9.22,[(0,14),(1.1,15),(3.48,12),(4.43,13),(6.51,17),(8.26,14)],'high',1.12,.18,.37)
    phrase(391.83,9.54,[(0,-5),(2.53,-1),(3.52,0),(6.66,4)],'low',1,-.25,.19)
    phrase(396.5,8.98,[(0,12),(1.18,16),(3,19),(5.72,17),(7.12,13)],'high',1.04,.32,.42)
    phrase(405.4,9.51,[(0,13),(1.22,12,.44),(4.18,7),(5.43,4),(7.17,0,.57)],'cedar',1.08,.18,.27)

def leave():
    # Rounds return, but the bell hanging 110 cents above the tonic cannot take its final step.
    phrase(418.32,7.65,[(0,-5),(2.21,0),(4.62,1),(5.72,0,.41)],'low',.8,-.44,.78,.7,1.25)
    phrase(422.68,8.33,[(0,7),(2.56,12),(4.52,13),(5.35,12,.41)],'high',.76,.39,.73,.73,1.39)
    organ(429.66,8.96,7,.52,'flute',.45,.61)
    organ(435.24,8.87,4,.54,'flute',-.38,.69)
    floor(438.24,7.56,-16,.64)
    floor(445.89,8.51,-17,.69)
    organ(447.8,7.94,-5,.52,'silver',-.36,.7)
    phrase(456.92,10.81,[(0,1),(5.35,0,1.72)],'high',.81,.12,.23,1.13,2.32,(.16,.54,.21,.07))
    floor(461.93,9.21,-24,.74,expr=[(0,.18),(.23,1),(.46,.92),(1,0)])
    organ(461.98,9.4,0,.61,'flute',-.22,.61,expr=[(0,.18),(.39,1),(.6,.78),(1,0)])

def ground():
    envelope=[(0,.19,.61), (17,.24,1.13),(34,.21,1.42),(61,.34,1.28),(100,.22,1.33),(133,.16,.74),(140,.34,1.75),(159,.14,1.21),
              (178,.32,1.41),(206,.25,1.11),(231,.21,.8),(234,.041,.21),(249,.132,.86),(266,.33,1.63),(294,.25,1.22),
              (323,.23,1.4),(366,.19,1.64),(402,.31,1.37),(413,.23,1.12),(420,.4,1.67),(440,.27,1.29),(462,.21,.92),(476,.11,.45),(480,0,0)]
    times,orbit,silk=zip(*envelope)
    # Over the waterline, the ceiling vanishes.
    for i in range(0,len(dry),SR*3):
        x=dry[i:i+SR*3]
        t=i/SR+np.arange(len(x))/SR
        x*=np.interp(t,[0,210,222,231.91,232.31,236,239,340,365,406,416,445,480],
                        [1.18,1.16,.96,1,.027,.027,1.32,1.2,.96,.94,1.21,1.2,1.28])[:,None]
    for name,level in [('silk',silk),('orbit',orbit)]:
        s=e.bed(name)
        for i in range(0,len(dry),SR*3):
            x=dry[i:i+SR*3]
            t=i/SR+np.arange(len(x))/SR
            x+=s[i:i+len(x)]*np.interp(t,times,level)[:,None]
        del s
    dry[-6*SR:]*=e.cos(np.arange(6*SR)[::-1]/(6*SR))[:,None]
    dry[:SR]*=e.cos(np.arange(SR)/SR)[:,None]

if __name__=='__main__':
    start(480)
    for section in [hunt,arrival,procession,vows,inundation,recovery,ascent,leave,rooms,ground]:
        section()
        print(section.__name__,flush=True)
    e.print_mix(out,dry)
    e.info(out,'A Wedding Below the Waterline',
        'A night wedding for the dead in a drowned cathedral. Five bells change places throughout the service. The lowest hangs just above home. It will take a living breath to finish the peal.',
        ['Five split bronze bells in plain hunt, with the tenor 110 cents above the tonic',
         'A pipe organ with paired strings, wooden flutes, reeds and a stop that grows pipes three and five times their length',
         'Two singers and a cedar pipe', 'Periapsis and Silk Moth'],
        [(0,'First peal','Five bells and the lower singer','The lower voice takes a step down that the last bell cannot.'),
         (33.37,'From the far gallery','Organ, upper and lower singers, bells','Two wooden pipes steal the reply before the second singer arrives.'),
         (70.03,'Procession','Cedar pipe, bells and organ','The pedals take uneven steps under the freer tune. At the last step the pipes start sinking.'),
         (140.6,'The vows','Two singers and high bells','The voices trade shorter and shorter phrases across the aisle until they overlap.'),
         (180.2,'Five descents','Cedar, organ, bells and upper singer','The organ pitches slide away from a fixed bass. The last slide spans an octave.'),
         (212.41,'The waterline','Low bells and the inverted organ','The bells have reversed their order. Listen for the instant the room disappears.'),
         (239.43,'After','Cedar and the two singers','The pipe tries the end of the first vow. One singer remembers the beginning.'),
         (265.26,'Say it again','Cedar, upper singer, organ and distant bells','The first four phrases climb a staircase. A low pedal draws the procession back.'),
         (310.19,'The rising aisle','Both singers, cedar and organ with bells','The earlier steps quicken. The two singers exchange the same rising fourth.'),
         (367,'The wedding','Full organ, doubled bells, singers and cedar','The low singer descends against the rising organ. High answering bells catch up to the lower peal.'),
         (418.32,'What the bell cannot sing','Two singers, bells and the last wood pipes','The bells return to their first order. The upper voice and pedal complete the missing step together.')])
