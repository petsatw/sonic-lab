"""Someone Else’s Hands. A broken cradle song changes owners."""
from pathlib import Path
from functools import lru_cache
import subprocess
import numpy as np

TITLE = 'Someone Else’s Hands'
STORY = 'A child learns a song in the lap of an old musician. Years later the child sits down to teach it and recognizes the hands on the strings.'
TURN = 422.9
EXTRAS = ['Arcwood', 'North Harp']

# Fifth, octave, fifth, third. The child changes the last syllable
# to the flattened seventh, asking a question of their own.
R,L,N,C,D,F,G,A,B,H,J,K,M=.5,8/9,2**(110/1200),1,5/4,4/3,1.5,16/9,2,2.5,8/3,3,32/9
VOWELS=[(.11,.54,.73,.52,.11),(.07,.41,.61,.34,.54,.09),(.14,.33,.09),(.19,.51,.31,.82,.47,.06)]
@lru_cache(maxsize=14)
def wire(kind,n,sec,side):
    data=subprocess.check_output(['node',str(Path(__file__).with_name('hands.mjs')),kind,str(n),str(sec),str(side)])
    wave=np.frombuffer(data,'<f4').reshape(-1,2).astype(float)
    sec=np.arange(len(wave))/24000
    wave*=np.minimum(1,np.minimum(sec/.015,(sec[-1]-sec)/.88))[:,None]
    return wave/np.sqrt(np.mean(wave*wave))

def compose(s):
    def pluck(t,p=.5,gain=.029,side=-.06,back=False):
        w=wire('pluck',p,5,0)
        if back:w=w[::-1]
        x=.56*np.tanh(w*gain*(1.35 if back else 1.93)/.56)
        s.extra(t,x,side)
    def air(t,key,sec,level=.053,side=1):
        s.extra(t,1.23*level*wire('harp',key,sec,side),side*.13)
    def child(t,stop,data,colour=0,gain=.79,attack=1.46,fade=2.49,seat=1):
        # Each singer has a changing centre. The child moves from a
        # slender unison to the lowest part over a lifetime.
        pan,scale=[(.4,1.109),(.31,1.03),(-.23,.96),(.32,.87)][seat]
        path=[(t,data[0][1])]
        for when,freq,port in data:
            if port:path.append((when-port,path[-1][1]))
            path.append((when,freq))
        s.cantor(t,stop,path,pan,gain,scale,VOWELS[colour],attack,fade)
    def elder(low,t,stop,data,gain=.45,pan=None):
        # Sustain the end of each syllable. Only jump after the breath.
        path=[(t,data[0][1],0,.09)]
        for when,p,level,vow,slide in data:
            if slide:
                _,last,power,v=path[-1]
                path.append((when-slide,last,power*.92,v*.9))
            path.append((when,p,level,vow))
        path.append((stop,data[-1][1],0,.09))
        s.call(path,gain,(-.33 if low else .045) if pan is None else pan,low)

    s.scene(12,98,'Left hand first','A low singer rocks a cradle song back and forth above the cello. The child changes the ending.')
    # The third pulse is a breath rather than a pluck.
    for t,p,w in [(12.85,.5,.039),(16.05,.75,.027),(22.75,.5,.034),(26.23,.75,.029),(33.12,.5,.028)]:
        pluck(t,p,w)
    elder(True,14.1,30,[(16.39,.75,.76,.37,0),(19.61,C,.94,.52,.81),(22.74,.75,.87,.4,.84),(26.12,.625,.79,.33,.77)],.45)
    child(27.7,42.1,[(30.41,G,0),(33.21,B,.86),(36.53,G,.95),(38.46,A,.64)],2,.69,2.35,3.43,0)
    elder(True,38.15,52.3,[(41.5,L,.75,.35,0),(44.53,C,.95,.58,.74),(46.72,D,.86,.54,.91),(49.36,C,.77,.26,.74)],.45)
    pluck(44.49,R,.033);pluck(49.16,G/2,.023)
    child(48.1,61.52,[(50.71,B,0),(53.67,H,.72),(56.8,B,.79),(58.2,A,.55)],1,.84,2.7,2.91,0)
    elder(True,56.3,68.4,[(58.23,L,.67,.39,0),(61.5,.75,.79,.44,.74),(64.3,R,.86,.32,.7)],.44)
    child(63.81,76.22,[(66.41,G,0),(69.33,B,.74),(72.4,G,.66),(73.81,D,.64)],0,.8,1.8,2.36,0)
    pluck(72.38,.5,.038)
    # First unison accepted, a single repeated sigh.
    elder(True,72,88,[(75.29,D,.71,.44,0),(78.3,C,.89,.49,.92),(81.04,L,.76,.33,.84),(84.18,C,.65,.26,.94)],.39)
    child(78.34,92.1,[(81.25,A,0),(84.23,B,.89),(88.2,G,1.08)],2,.62,2.6,3.8,0)
    air(77,1,18,.046)

    s.scene(109,170,'The open road','The child goes out singing alone. A distant reply comes sooner each time, shortening the stride.')
    air(109.2,2,20,.061,-1)
    child(111.34,126.5,[(114,C,0),(117.4,G,.95),(118.6,F,.63),(121.64,D,.84),(123.38,C,.89)],1,.88,2.32,2.84)
    child(127.31,139.6,[(129.3,L,0),(131.2,C,.75),(133.8,G,.63),(136.2,A,.61)],3,.81,1.36,2.6)
    elder(False,135,145.1,[(136.9,B,.63,.48,0),(139.43,G,.76,.37,.61),(141.96,D,.82,.3,.76)],.38)
    child(140.5,150.14,[(142.03,G,0),(144.3,B,.62),(146.21,A,.45),(147.56,B,.54)],0,.76,1.5,2.22)
    elder(False,144.55,154.9,[(146.41,A,.64,.24,0),(148.21,B,.85,.51,.6),(149.43,H,.79,.6,.48),(151.91,B,.75,.37,.72)],.42)
    child(151.1,163.73,[(153.1,D,0),(154,F,.5),(155.63,G,.57),(158.3,C,.81)],2,.74,1.98,4.85)
    air(151.25,0,15,.05)

    s.scene(182,291,'The long table','Voices cross at a family gathering. Three plucked beats become two, then vanish under a much slower song.')
    for t,p,w in [(182.72,.5,.034),(185.5,.75,.032),(188.22,.5,.035),(193.9,.75,.026),
                  (198.64,.625,.026),(200.93,.75,.026),(205.18,.5,.031),(209.36,.5,.031),
                  (211.22,.75,.025),(214.85,.5,.031),(218.49,.75,.027),(221.86,.625,.026),
                  (223.57,.75,.027),(226.96,.5,.031),(230.21,.75,.028),(233.71,.5,.024)]:
        pluck(t,p,w)
    elder(True,183.4,198.5,[(185.5,R,.76,.25,0),(188.24,.75,.98,.66,.73),(191.1,C,.83,.55,.63),(194.03,L,.86,.4,.78)],.45)
    child(189.1,201.38,[(191.6,G,0),(194.1,A,.56),(196.34,B,.61),(198.68,H,.74)],1,.77,1.7,2.68)
    elder(False,195.1,207.63,[(196.87,G,.65,.36,0),(198.62,D,.82,.52,.62),(200.8,F,.67,.46,.5),(202.99,G,.83,.58,.51),(205.09,B,.83,.39,.8)],.42)
    elder(True,199.4,212.7,[(201.9,.625,.79,.43,0),(205.2,.75,.83,.37,.65),(207.19,L,.82,.64,.6),(209.45,C,.76,.4,.57)],.4)
    child(203.6,214.71,[(205.12,G,0),(207.23,A,.65),(209.25,B,.56),(211.3,G,.69)],3,.75,1.37,2.32)
    elder(False,209,220.8,[(211.36,D,.68,.32,0),(213.15,F,.78,.59,.6),(214.85,G,.86,.37,.49),(216.23,A,.81,.41,.49),(218.34,B,.74,.37,.59)],.4)
    child(214.4,222.36,[(216.07,C,0),(218.44,D,.6),(220.31,C,.61)],1,.64,1.22,2.14,2)
    elder(True,217.65,230.9,[(220.02,R,.72,.34,0),(223.5,.75,.81,.43,.8),(226.94,C,.9,.52,.83)],.37)
    elder(False,221.93,233.57,[(223.5,G,.8,.52,0),(225.34,B,.76,.43,.61),(226.95,H,.92,.66,.59),(228.65,J,.8,.58,.49),(230.31,H,.73,.41,.54)],.46)
    child(227.8,240.6,[(230.2,D,0),(231.75,F,.66),(233.5,G,.73),(236.53,C,1.08)],0,.8,1.67,3.3,2)
    air(233.31,2,20,.059)
    # A sudden expanse of time.
    elder(False,235.32,254.9,[(238.3,B,.77,.27,0),(241.49,H,.96,.61,1),(246,2*N,.9,.56,1.1),(249.8,B,.81,.3,1.14)],.49)
    elder(True,249.9,265.4,[(252.52,C,.82,.44,0),(255.4,L,.81,.53,.8),(259.21,.75,.82,.35,1.11)],.39)
    child(253.55,271.14,[(257.5,G,0),(261.51,B,1.07),(265.7,G,1.11),(267.48,D,.89)],0,.8,2.77,3.6,2)
    elder(False,264.54,283.67,[(268.5,H,.66,.27,0),(271.7,B,.82,.58,.91),(276.5,A,.77,.31,1.08),(279.2,G,.61,.27,.88)],.42)
    air(268,1,20,.053,-1)

    s.scene(305,357,'An empty chair','The low singer loses the thread. The child, now grown, supplies one note and leaves the rest unsung.')
    air(305.5,0,23,.046,-1)
    elder(True,308,323.1,[(311.8,.75,.82,.31,0),(315.13,C,.75,.46,.94),(319.32,.75,.58,.28,1.23)],.46)
    pluck(322.8,.625,.022,back=True)
    child(325.2,337.5,[(329,.625,0)],2,.56,4.8,5.52,3)
    elder(True,334.81,349.9,[(339,.75,.72,.42,0),(344.73,R,.57,.22,1.4)],.37)

    s.scene(371,470,'Right hand last','The pupil has become the teacher. A younger singer finds the high note and holds it until the other voices fall silent.')
    pluck(371.4,.5,.027,back=True)
    child(373,389.41,[(376.26,.75,0),(379.44,C,.8),(382.21,.75,.78),(385.48,.625,.85)],0,.71,2.32,3.43,3)
    elder(False,383.3,399.9,[(386.2,G,.71,.39,0),(389.46,B,.92,.52,.78),(392.35,G,.93,.63,.84),(395.31,A,.83,.48,.72)],.46,pan=.13)
    elder(True,389.7,405.4,[(392.4,R,.75,.24,0),(395.4,.75,.77,.46,.77),(399.1,C,.86,.49,.9),(402.32,L,.72,.38,.88)],.37)
    air(395.9,2,19,.064)
    child(398.5,415.6,[(401.3,G,0),(405.29,B,.9),(408.75,G,.78),(411.63,D,.89)],3,.76,2.1,3.92,1)
    elder(False,405.55,434.74,[(408.46,B,.84,.41,0),(411.64,H,.97,.58,.96),(414.68,K,.83,.61,1.17),
          (416.93,H,.75,.49,.76),(419.38,K,.88,.67,.74),(420.9,H,.78,.53,.65),(TURN,2*N,.79,.33,.94),(425.95,2*N,.97,.64,0),
          (427.4,B,.84,.26,1.13),(430.42,B,.68,.42,0)],.524)
    pluck(427.38,.5,.04)
    air(427.8,0,21,.047,-1)
    child(429.29,444.24,[(433,C,0),(436.9,L,.87),(440.21,C,1.01)],2,.62,2.72,3.91,3)
    elder(True,437.75,453.2,[(440.21,C,.69,.36,0),(444.39,.75,.76,.43,.88),(448.75,R,.61,.29,1.28)],.38)
    elder(False,446.9,462.1,[(450.3,G,.59,.31,0),(454.09,B,.62,.37,1.02),(457.4,B,.42,.29,0)],.38)
    pluck(454.06,.5,.022)
    s.fabric([(0,1,1),(12,1,1),(24,.97,.78),(41,1,1.14),(65,1,.94),(89,1.05,1.08),(98,1,1),
              (109,1,1),(118,1.04,.92),(145,.93,1.17),(160,1,.97),(170,1,1),
              (182,1,1),(201,1,.76),(221,1.08,.85),(236,.94,1.23),(247,.98,.78),(261,1.06,.91),(291,1,1),
              (305,1,1),(318,.95,1.17),(330,.94,.77),(341,.99,.91),(357,1,1),
              (371,1,1),(386,.97,.84),(402,1.07,1.05),(423,.88,.69),(434,1.03,1.16),(463,1,.94),(470,1,1),(480,1,1)])
