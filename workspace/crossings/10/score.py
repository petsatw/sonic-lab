from pathlib import Path
import sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import ensemble as e
from hands import thumb,gut,knock,squeeze,step,time
SR=e.SR
R=e.R
out=e.folder(__file__)
n=np.random.default_rng(735)
a,b,c,m,d,g,h,j,k,q,x=1,9/8,6/5,5/4,4/3,3/2,8/5,7/4,15/8,2**(110/1200),45/32

class Dance:
    def __init__(self,start,pulses,seconds,lean=1,jump=0):
        self.start=start
        self.pulses=pulses
        self.seconds=seconds
        grid=np.arange(pulses+1)
        motion=np.interp(grid,np.arange(0,pulses+12,12),n.normal(0,.011,len(np.arange(0,pulses+12,12))))
        delta=1+np.linspace(-jump,jump,pulses+1)+motion+.006*np.sin(grid*2*np.pi/6)
        divs=np.cumsum(delta)-delta
        self.s=seconds/divs[-1]
        self.t=divs*self.s+start+lean*np.array([0,.011,-.005,.001,.015,-.009])[grid%6]
    def at(self,i):
        return np.interp(i,np.arange(len(self.t)),self.t)+min(0,i)*self.s+max(0,i-self.pulses)*self.s
    def put(self,i,y,amp,pan,delay=0,hold=None,bus=None):
        t=self.at(i)+n.normal(0,.005)+delay
        if hold:
            dur=self.at(i+hold)-self.at(i)
            if len(y)>SR*(dur+.075):
                y=y[:round(SR*(dur+.075))].copy()
                y[-3600:]*=e.cos(np.arange(3600)[::-1]/3600)
        e.add(mix if bus is None else bus,t,y,amp*n.uniform(.88,1.08),pan+n.normal(0,.025))
    def tap(self,i,v=1,low=False):
        self.put(i,knock(n.integers(6)+(6 if low else 0)),v*.119,.44 if low else -.37,.008 if low else -.006)
    def shell(self,i,v=1,long=False):
        self.put(i,step(n.integers(12)+(12 if long else 0)),.043*v,.66 if long else -.64,-.076 if long else -.013)
    def hand(self,i,r,v=1,to=None,style=1):
        self.put(i,squeeze(r,to or r,style,n.integers(3)),.167*v, .24 if r>=.62 else -.16,-.004)
    def bass(self,i,r,v=1,hold=None):
        self.put(i,gut(r/4,False),.201*v,-.023,.008,hold)
    def key(self,i,r,v=1,hold=None):
        self.put(i,thumb(r,v>.7),.119*v,-.43,-.008,hold)
    def pluck(self,i,r,v=1,hold=None,stop=False):
        self.put(i,gut(r,stop),.11*v,.41,.01,hold)
    def ankle(self,t,v=1):
        for i in range(0,12,3):
            self.shell(t+i,v*(.73 if i%6==0 else 1),True)
            self.shell(t+i+2,v*.58)
    def wood(self,t,v=1):
        for i,w in [(0,.76),(2,.46),(4,.88),(7,1),(9,.54),(11,.79)]:
            self.tap(t+i,w*v,i in (0,4,9))
    def drum(self,t,v=1,answer=0):
        self.hand(t,.27,v*1.25,.25,2)
        self.hand(t+3,.77,v*.84,g/2,0)
        self.hand(t+5,.27,.77*v,.25,1)
        if answer==0:
            self.hand(t+7,.54,.43*v,style=0)
            self.hand(t+8,.68,.69*v,.84,1)
            self.hand(t+9,.86,.88*v,.74,2)
        elif answer==1:
            self.hand(t+6,.28,1.1*v,.25,2)
            self.hand(t+8,.73,.98*v,.53,1)
            self.hand(t+10,.53,.59*v,.49,0)
            self.hand(t+11,.54,.46*v,.71,0)
        else:
            self.hand(t+6.5,.83,.42*v,.79,0)
            self.hand(t+7,.94,.87*v,1.25,2)
            self.hand(t+10,.38,.83*v,.35,1)
    def hook(self,t,v=1,alt=False):
        line=[(0,g),(2,2*a),(5,j),(6,g),(8,d),(11,q),(12,a),(17,g/2),(19,a),(21,c if alt else m),(23,d)]
        for i,f in line:
            self.key(t+i,f,v*(1 if i in (2,8,11,12,19) else .77),2 if i in (5,11,21) else None)
    def net(self,t,v=1,alt=False):
        for i,f in [(1,g/2),(3,a),(4,c if alt else m),(7,g),(9,d),(10,g),(14,g/2),(15,b),(16,a),(18,m),(20,d),(22,j)]:
            self.pluck(t+i,f,.95*v if i in (3,9,15,18) else .67*v,2,i%3!=0)
    def root(self,t,f,s,v=1):
        self.bass(t,f,v,3.1)
        self.bass(t+4,f*2,.53*v,.82)
        self.bass(t+5,f,.81*v,2.16)
        self.bass(t+8,s,v,3)

    def say(self,t,part,phrase,v=1,pan=None):
        # Phrase entries are (start, ratio, optional stress). A number closes it.
        p=part=='pipe'
        s=part=='upper'
        shift=.12 if p else .036
        at=self.at(t+phrase[0][0])-shift+n.normal(0,.01)
        dur=self.at(t+phrase[-1])-at+(.24 if p else .09)
        line=[(0,phrase[0][1])]
        curve=[(0,0)]
        for ix,(i,f,*weight) in enumerate(phrase[:-1]):
            when=self.at(t+i)-at
            accent=weight[0] if weight else 1
            if ix>0:
                line+=[(when-.059,line[-1][1]),(when+.048,f)]
                curve+=[(when-.026,.14 if p else .29)]
            curve.append((when+.059,accent))
            if ix<len(phrase)-2:
                nexttime=self.at(t+phrase[ix+1][0])-at
                if nexttime-when>.32:curve.append((nexttime-.126,accent*.91))
        curve += [(dur-(.37 if p else .235),.77*curve[-1][1]),(dur,0)]
        curve=sorted(curve)
        if p:
            y=e.pipe(line,curve,.096*v,.18 if pan is None else pan)
        else:
            y=e.sing(dur,line,(-.2 if s else .14) if pan is None else pan,.153*v,1.097 if s else .894,
                     (.15,.68 if s else .78,.35,.09),.083,.17)
            y*=np.interp(time(dur),*zip(*curve))[:,None]
        e.add(air,at,y)
    def chord(self,t,notes,v=.72,hold=6,stop=False):
        for i,f in enumerate(notes):
            self.pluck(t+i*.105,f,v,hold,stop)
    def skip(self,t,v):
        for i,f,to,w,style in [(0,.32,.25,1.3,2),(2,.58,.56,.4,0),(3,.78,.95,.88,1),(3.66,.61,.55,.32,0),
                              (4.83,.54,.74,.72,1),(6,.35,.25,.97,2),(7,.85,.84,.54,0),(8,.84,.67,.98,1),
                              (9.33,.67,.62,.46,0),(9.8,.69,.68,.35,0),(10.18,.7,1.05,.81,2)]:
            self.hand(t+i,f,w*v,to,style)
    def flourish(self,t,v=1,u=1):
        for i,f in enumerate([g,j,2*a,2*q,2*a,j,g,m,d,g]):
            self.key(t+i*.56,u*f,v*(.62+.31*np.sin(i*np.pi/9)),1.4)

def lean():
    p=Dance(.37,192,35.63,1,-.152)
    for i,v in [(0,1.32),(4.6,.42),(6,.86),(9,1.1),(17.7,.86),(18,.74),(21,1.13),(23,.76)]:
        p.tap(i,v,i in (4.6,6,17.7,18,23))
    p.hand(10,.49,1.12,.85,2)
    p.key(13,g,.87)
    p.key(20,d,.75)
    for t in range(24,192,12):
        if t not in (60,108,156,180):
            p.wood(t,.88)
        if t in (36,48,72,96,120,144,156,168):
            p.hand(t,.34,.91,.25,2)
        if 72<=t<=96 or 132<=t<=168:
            p.ankle(t,.75)
        else:
            p.shell(t+9,.89,True)
    for i,f,u,v in [(29,.95,.68,.78),(33,.66,.76,.63),(43,.49,.67,.9),(46,.86,1.11,.94),(47.3,.97,.95,.54),
                    (51,.94,.78,1),(56,.76,.55,.69),(64,.49,.79,1),(80,.75,.94,.72),(83,.8,.68,.8),
                    (89,.64,.94,1),(93,.72,.57,.6),(97,.72,.94,.82),(99,.85,1,.6),(101,.96,.67,1),
                    (107,.7,.9,.63),(108,.7,.68,.79),(110,.77,1.2,.89)]:
        p.hand(i,f,v,u,2 if v>.82 else 1)
    for t in [55,57,59,61,63,65,67,69,71]:
        p.tap(t,1-(t-55)*.038,(t-55)%4==0)
    for i,f in [(31,g),(38,d),(41,q),(42,a),(53,g/2),(55,a),(58,m),(62,b),(65,q),(69,a),(74,2),(77,j),(80,d),(86,g/2),(94,m)]:
        p.key(i,f)
    p.hook(96,.77)
    p.hook(120,.96)
    p.net(144,.92)
    p.drum(120,.75)
    p.drum(132,.82,1)
    p.drum(144,.97)
    p.skip(156,.77)
    for i,f in [(168,g),(170,2),(173,j),(174,g),(176,d),(179,q)]:
        p.key(i,f,1.17)
    p.bass(179,q,1)
    p.flourish(186,.81,.5)
    p.shell(191.6,.88,True)

changes=[(a,g),(j/2,d),(h/2,c),(d,g/2)]
back=[(a,b),(c,j),(d,a),(j/2,g/2)]
def pair():
    p=Dance(36,432,67.2)
    for l in range(36):
        t=12*l
        if l in (14,15,23,32,33):continue
        f,u=(changes if l%8<4 else back)[l%4]
        if l<12 or l>=16:p.root(t,f,u,.92)
        if l not in (10,11,20,21,22,31,34):p.wood(t,.67)
        if l<20 or l>=24:p.ankle(t,.63)
        if l%8==7 or l in (13,30):
            p.skip(t,.8)
        elif l not in (8,9,21,22):
            p.drum(t,.84,[0,1,0,2][l%4])
        if l%2==0:
            if l<8 or l in (12,24,26,28):
                p.hook(t,1,l%4==2)
            if l in (2,4,6,8,10,16,18,26,28,30):
                p.net(t,.9,l%4==2)
    for t in (96,108,120,132):
        for i,f in enumerate([2*a,j,g,2*d,2*c,b*2]):
            p.key(t+1.5+1.73*i,f,.48+.34*np.sin(np.pi*i/5),1.25)
    for i in range(8):
        p.tap(168+1.5*i,.8-i*.047,True)
    for i,f in [(168,g/2),(171,d),(174,m),(177,b),(180,q),(188,g/2),(190,q)]:
        p.key(i,f,1.15)
    p.chord(168,[g/2,c,d,g,j],.84,20)
    p.flourish(189,.91)
    for m0 in range(5):
        for i,f in [(0,2),(2,k),(4,g),(6,2*d),(8,2*c),(9,2*b),(11,2)]:
            p.key(192+15*m0+i,f,.98 if i%4==0 else .64,2.4)
    for i,f in [(240,d/2),(243,q),(246,g),(249,j),(252,g/2),(255,a),(258,d),(261,g),(264,h/2),(267,c),(270,g),(273,2)]:
        p.pluck(i,f,1.05,5)
    p.hand(276,.25,1.14,.52,2)
    p.hand(280,.92,1.1,.77,1)
    p.hand(281.5,.84,.69,.78,0)
    p.skip(282,.75)
    for i in range(8):
        p.tap(282+i*.69,.92*(.55+i/16),i%2==0)
    p.flourish(354,.93)
    for i,f in [(360,a),(365,g/2),(368,a),(371,q),(372,b),(374,d),(377,k),(383,2*q)]:
        p.key(i,f)
    p.bass(383,q,.89)
    p.chord(384,[d/2,q,a*2,g*2],.9,19)
    p.key(396,q,.68)
    p.key(398,a,.81)
    p.drum(396,.71,2)
    p.net(408,.64)

def mouths():
    p=Dance(103.2,384,60.8,1.25)
    song=[[(0,g/2),(2,a),(5,b,.87),(8,q),(10,a),15],
          [(2,g/2),(5,a),(8,c),(11,b,.88),(12,a),18],
          [(0,g/2),(2,a),(5,b,.82),(8,d),(11,m),(14,b),(16,a),20],
          [(1,c),(4,b,.73),(6,a),(11,q),(12,a),19]]
    answer=[[(2,g),(5,j),(7,g,.86),(9,d),(12,m),18],
            [(0,g),(3,2),(7,j,.88),(9,g),(12,d),19],
            [(0,c),(2,d),(5,g),(8,2),(11,k),(12,g),18],
            [(0,g),(3,d),(5,c),(7,b),(11,q),(13,a),19]]
    for l in range(16):
        t=l*24
        if l not in (3,4,5,9,14):
            p.say(t,'lower',song[l%4])
        if l in (3,4,5,6,7,10,11,12,13,14):
            p.say(t+(6 if l==6 else 0),'upper',answer[(l+1)%4],.97)
        if l in (1,2,5,6,10,11,12,13):
            for i in range(0,24,4):
                p.tap(t+i,.51,i%8==0)
                p.shell(t+i+2,.58,True)
            p.hand(t,.29,.94,.25,2)
            p.hand(t+10,.28,.65,.25,0)
            p.hand(t+12,.26,.89,.25,2)
            p.hand(t+15,.65,.7,.83,2)
            p.hand(t+20,.77,.73,.51,1)
        if l in (0,1,2,3,4,7,8,9,12,13,14,15):
            for i,f in [(1,g),(4,d),(7,a),(10,g/2),(13,a),(16,d),(19,g),(22,j)]:
                p.key(t+i,f,.57 if i%2 else .78)
        if l in (0,3,7,14):
            p.chord(t,[a/2,g/2,b,d,g],.65,13)
            p.chord(t+12,[d/2,a,c,g],.71,14)
        if 4<=l<=7 or 10<=l<=14:
            f,u=back[l%4]
            p.bass(t,f,.92,9)
            p.bass(t+9,f*2,.49,1.4)
            p.bass(t+12,u,.96,10)
            if l in (6,7,12,13):
                p.net(t,.68,True)
        if l in (8,9):
            p.drum(t,.78,2)
            p.skip(t+12,.86)
            p.ankle(t)
        if l in (5,8,10,12,14):
            p.flourish(t+18,.69,.5 if l==10 else 1)
    p.say(216,'pipe',[(0,g),(5,j),(8,2),(11,2*q),(14,2),19])
    p.say(354,'pipe',[(0,2),(5,k),(7,j),(9,g),(11,m),(17,d),(21,g),29])

def short_step():
    p=Dance(164,376,60,.78,-.162)
    # 12 + 12 + 11 + 12. The ankle doesn't acknowledge the missing step.
    for i in range(0,374,3):
        p.shell(i,.49 if i%6 else .71,True)
        if i%9:p.shell(i+1.8,.36)
    for i in range(8):
        t=i*47
        if i%4<2:
            p.say(t,'pipe',[(0,g),(2,j,.87),(4,2),(8,2*b),(9,2),(11,j),(13,g),(16,d),20],1.23)
        elif i==2:
            p.say(t,'pipe',[(1,j),(4,2),(7,2*d),(10,2*c),(12,2*b),(13,2*a),(15,j),(18,g),22],1.14)
        elif i==3:
            p.say(t,'pipe',[(1,b),(4,d),(7,g),(10,j),(12,2),(16,2*q),(19,2),23],1.3)
        elif i==6:
            p.say(t,'pipe',[(0,g),(3,c),(6,d),(8,c),(10,a),(14,q),(16,a),23],1.18)
        if i in (1,3,4,5):
            p.say(t+23,'pipe',[(0,d),(3,g),(4,j),(6,g),(9,d),(11,c),(14,b),(16,c),(19,a),23],1.16)
        if i in (0,1,2,4,5):
            p.drum(t,.69,1)
            p.hand(t+12,.28,1.11,.25,2)
            p.hand(t+15,.54,.61,.76,1)
        if i<6:
            p.skip(t+23,.64)
            p.drum(t+35,.82,i%3)
            if i!=3:
                p.root(t,a,g,.88)
                p.bass(t+12,j/2,.83,5)
                p.bass(t+19,b,.58,4)
                p.bass(t+24,d,.83,5.6)
                p.bass(t+31,h/2,.99,2.3)
                p.root(t+35,g/2,k/2,.91)
        else:
            p.wood(t,.85)
            p.wood(t+12,.9)
            p.hand(t+24,.32,1,.26,2)
            p.hand(t+32,.77,.62,1.12,2)
        if i in (2,3,4,5,6):
            for j0 in range(9):
                idx=[a,c,d,g,j,g,a,q,a][j0]
                p.key(t+5*j0,idx,.92,2.6)
                p.key(t+5*j0+3,idx*(g if j0%2 else .5),.75,2)
                if i in (4,5):
                    p.pluck(t+5*j0+1.4,[g/2,d,c,g,j][j0%5],.88,1.5,True)
        if i in (0,1,4,5,7):
            p.chord(t+2,[g/2,b,c,g],.71,5)
            p.chord(t+8,[j/2,c,d,j],.7,2,True)
            p.chord(t+15,[d/2,a,d,g],.75,7)
            p.chord(t+28,[h/2,c,g,2],.73,5)
            p.chord(t+36,[g/2,k/2,d,g],.76,7)
        if i==7:
            p.say(t,'lower',[(0,a),(4,b),(7,c),(11,d),(15,c),(21,q),(24,a),32],1.09)
            p.say(t+4,'upper',[(0,g),(4,j),(8,2),(11,j),(16,g),(20,d),28])
            p.key(t+35,q)
            p.key(t+39,g/2)
            p.key(t+42,q)
            p.key(t+45,a)

def helix():
    p=Dance(224,384,60,.69,-.265)
    # At first each plays the other's shape with a whole bar to answer.
    # Converge on the same attacks, then alternate one attack at a time.
    for i in range(4):
        t=i*48
        call=[(0,g),(3,j),(5,g),(7,d),(9,c),12] if i%2==0 else [(0,b),(3,d),(5,b),(8,q),(9,a),12]
        p.say(t,'pipe',call,1.34)
        for s,r in call[:-1]:
            p.hand(t+12+s,r/2,1.1 if s in (0,5,9) else .87,r/2*(1.17 if s==3 else .94),2 if s==9 else 1)
        p.hand(t+24,.25,1.03,.52,2)
        p.hand(t+27,.57,.82,.71,1)
        p.hand(t+29,.82,.96,.72,0)
        p.hand(t+30.6,.73,.37,.71,0)
        p.hand(t+31,.75,.78,.57,2)
        p.hand(t+34,.54,.73,.50,1)
        if i in (0,1):
            p.say(t+36,'pipe',[(0,a/2),(2,a),(4,d),(6,g),(8,b),(10,a),12],1.33)
        else:
            p.flourish(t+36,.97,.5)
            p.flourish(t+42,1.02)
        if i>=1:
            for at in range(3,48,6):
                p.tap(t+at,.65,(at-3)%12==0)
        if i>=2:
            p.ankle(t)
            p.ankle(t+12)
            p.drum(t+36,.77,i-2)
            p.chord(t,[a/2,g/2,d,g],.76,9)
            p.chord(t+12,[j/2,d,g,j],.6,9)
    for i in range(4):
        t=192+24*i
        p.say(t,'pipe',[(0,g),(2,j),(3,2),(5,j),6],1.33)
        p.hand(t+6,.77,1,.94,2)
        p.hand(t+8,.85,.86,.88,0)
        p.hand(t+9,1.03,.73,.85,1)
        p.hand(t+11,.92,.81,.73,0)
        p.say(t+12,'pipe',[(0,d),(2,c),(3,b),(5,a),7],1.34)
        p.hand(t+18,.66,.94,.61,2)
        p.hand(t+20,.61,.67,.57,1)
        p.hand(t+21,.56,.84,.53,1)
        p.hand(t+23,.51,.91,.49,0)
        for at in range(0,24,3):
            p.tap(t+at,.69,at%2==1)
            p.shell(t+at+2,.57)
        p.bass(t,[a,j/2,h/2,g/2][i],.94,14)
        if i>=2:
            p.hook(t,.81,True)
    p.say(288,'pipe',[(0,g),(3,j),(6,2),(9,2*q),(12,2),(15,k),(18,j),(21,g),26],1.22)
    for i,r in enumerate([g,j,2,2*q,2,k,j,g]):
        p.hand(288+i*3,r*.5,.94,r*.47,1)
        p.key(288+i*3,r,.9)
        p.tap(289+i*3,.54)
        p.shell(290+i*3,.78)
    for i in range(16):
        r=[a,g,j,2,2*q,2,j,g][i%8]
        p.hand(312+i*1.5,r/2,.79,r/2*1.11,1)
        p.key(312+.75+i*1.5,r,.93,1.2)
    for i in range(3):
        t=336+12*i
        p.root(t,[a,c,d][i],[g,b,j/2][i])
        p.skip(t,.89)
        p.ankle(t,.76)
        p.flourish(t,.9,.5)
        p.flourish(t+6,.94)
    p.say(336,'pipe',[(0,g),(4,d),(7,g),(11,j),(14,2),(18,2*q),(23,2*a),(25,2*g),(31,2*d),36],1.35)
    p.chord(369,[d/2,a,c,g,j],.9)
    p.tap(372,1.2)
    p.hand(372,.28,1.19,.25,2)
    p.key(372,2)
    p.bass(372,a,1.15,1.1)

def sleeve():
    # Reconstitute the performance out of its own decays, losing its time.
    # Each grain comes from the real wire and skin played a few minutes ago.
    gen=np.random.default_rng(123)
    for start,end,source,last,pitch,amount in [
        (278,302,41,48,1,.17),(286,311,41,46,2,.115),
        (295,322,45,42,1.5,.16),(306,335,64,73,1,.15),
        (314,349,44,36,2,.18),(325,351,72,76,1.5,.14),
        (337,355,67,73,1,.09),(430,454,39,46,1.5,.135),
        (437,469,96,100,1,.13),(448,476,34,30,2,.15)]:
        for when in np.arange(start,end,.048):
            u=(when-start)/(end-start)
            pos=source*(1-u)+last*u+gen.uniform(-.35,.35)
            t=time(gen.uniform(.31,.81))
            rate=gen.uniform(.993,1.007)*pitch
            idx=np.int64((pos+t*rate)*SR)
            y=mix[idx].mean(axis=1)*np.sin(np.pi*t/t[-1])**2
            # Remove the weight of the old drum strokes.
            z=np.cumsum(np.pad(y,(64,65)),dtype=float)
            y-=.88*(z[129:]-z[:-129])/129
            e.add(dream,when,y,amount*np.sin(np.pi*u),gen.uniform(-.9,.9))
    for seg in (dream[277*SR:365*SR],dream[429*SR:]):
        e.IR(seg,seconds=7.8,decay=1.93,delay=.024,wet=1.6,width=.65,cutoff=3300,seed=422)

def phantom():
    p=Dance(284,384,65,0,.12)
    p.say(12,'upper',[(0,g),(17,j),(29,2),(47,j),(56,g),68],.86)
    p.say(42,'lower',[(0,g/2),(11,a),(19,b),(32,q),(46,a),69],1)
    p.say(84,'upper',[(0,c),(19,d),(30,g),(33,j),(34,2),(35,j),(36,g),(39,d),(54,c),64],.95)
    p.say(146,'pipe',[(0,2),(8,j),(15,g),(20,d),(35,g),52],.94,-.43)
    p.say(167,'upper',[(0,g),(15,j),(28,2),(36,2*q),(51,2),69],.96,.36)
    p.say(191,'lower',[(0,d/2),(10,g/2),(29,a),(47,b),(59,d),75],.99)
    p.say(250,'upper',[(0,j),(9,g),(21,d),(38,c),(53,d),64],.99)
    p.say(276,'lower',[(0,a),(11,g/2),(24,h/2),(42,g/2),(54,a),69],.92)
    p.say(308,'upper',[(0,g),(7,j),(12,g),(18,d),(23,c),(26,b),(30,a),42],.87)
    for i,f in [(135,g),(138,j),(141,2),(144,2*q),(147,2),(150,k),(153,j),(156,g),
                (255,c),(258,d),(261,g),(264,j),(267,g),(270,d),(273,c),(276,a)]:
        e.add(dream,p.at(i),thumb(f,False),.037,-.6 if i<200 else .6)
    for i in (317,326,335,341,344,350,353,356,359,362,365,368,371,374,377,380):
        p.shell(i,.13+(i-317)*.008,True)
    for i in (337,347,355,364,368,372,377,381,383):
        p.tap(i,.31+(i-337)*.009,i%2==1)

def struck():
    # Five bars of twelve weave around four bars of fifteen.
    p=Dance(349,600,90,1,-.123)
    for l in range(10):
        t=l*60
        for u in range(4):
            t0=t+15*u
            for i,f,v in [(0,g,.85),(2,2,1.14),(5,j,.67),(6,g,.79),(8,d,.95),(11,q,.9),(12,a,1.01)]:
                if l not in (2,6,9):
                    p.key(t0+i,f*(.5 if u==2 else 1),v*.96,2.2)
                elif l==6:
                    p.hand(t0+i,f*.5,v*.86,f*.48,1)
                elif l==9:
                    p.key(t0+i,f*(g if u==2 else 1),v*.94,1.3)
            if l in (1,2,3,4,6,7,9):
                for i,f in [(1,a),(3,d),(4,c),(7,g),(9,c),(10,a),(13,g/2),(14,d)]:
                    p.pluck(t0+i,f,.77,2.5,i%3==1)
            if l in (1,2,3,4,5,7,9):
                p.hand(t0,.27,.94,.25,2)
                p.hand(t0+5,.28,.78,.25,1)
                p.hand(t0+9,.74,.59,.82,1)
                p.hand(t0+12,.82,.67,.53,1)
            if l in (3,4,5,7,8):
                vowels=[[(0,g),(2,2),(5,j),(6,g),(8,d),(11,q),(12,a),15],
                         [(0,a),(2,b),(5,c),(6,d),(8,g),(11,d),(12,c),15]]
                if l!=8 or u<3:
                    if u%2==0:
                        p.say(t0,'upper',vowels[0],.84)
                    else:
                        p.say(t0,'lower',vowels[1],1.03)
        for u in range(5):
            t1=t+12*u
            if l!=5:
                p.wood(t1,.63 if l!=0 else .5)
            if l not in (5,8) or u>=3:
                p.ankle(t1,.64)
            if l in (2,3,4,7,9):
                f,r=[(a,g),(c,j),(j/2,d),(h/2,c),(g/2,k/2)][u]
                p.root(t1,f,r,.8)
            if l in (1,6,8):
                p.bass(t1,[a,c,d,h/2,g/2][u],.84,8)
            if l in (4,7,9) and u in (1,3):
                p.skip(t1,.66)
            if l==6 and u==4:
                p.skip(t1,.88)
        if l==0:
            for u in range(4):
                p.hand(t+15*u,.52,.5+.08*u,.81,2)
                p.hand(t+15*u+5,.75,.47+.08*u,.55,1)
        if l in (2,5,8,9):
            p.say(t,'pipe',[(0,g),(3,d),(5,c),(7,b),(11,a),(16,d),(21,g),26],.99)
            p.say(t+29,'pipe',[(0,g),(3,j),(5,2),(8,2*d),(11,2*c),(15,2),(18,j),(19,g),(22,d),28],1.02)
        if l==5:
            for u in range(5):
                p.chord(t+12*u,[[g/2,a,d,g],[j/2,c,d,j]][u%2],.77,7)
        if l==9:
            p.say(t,'lower',[(0,a),(5,b),(8,c),(11,d),(15,g),(21,d),(26,c),31],.92)
            p.say(t+28,'upper',[(0,g),(4,j),(7,2),(10,2*q),(14,2),(18,j),(23,g),(26,d),32],.95)
    p.tap(600,1.3)
    p.hand(600,.28,1,.25,2)
    p.bass(600,a,1.03,5)
    p.chord(600,[a,g,b*2,g*2],.82,13)

def footprint():
    p=Dance(439,180,40,.71,.287)
    # The old twelve is bigger than before.
    p.say(15,'lower',[(0,g/2),(4,a),(11,b),(16,q),(19,a),26],.87)
    p.say(46,'upper',[(0,g),(4,j),(7,g),(12,d),(16,c),(20,b),28],.82)
    p.say(78,'lower',[(0,d/2),(5,g/2),(11,h/2),(16,g/2),(22,a),31],.83)
    p.say(94,'upper',[(0,g),(9,d),(15,c),(20,b),(25,q),(28,a),38],.84)
    for t in (8,32,56,80):
        p.wood(t,.61 if t<56 else .47)
        p.hand(t+12,.52,.71,.76,2)
        p.hand(t+15,.79,.48,.76,0)
        p.hand(t+17,.77,.57,.55,1)
        p.shell(t+9,.67,True)
    p.hook(24,.77,True)
    p.net(48,.67,True)
    p.hook(72,.76,True)
    p.chord(104,[a/2,g/2,d,g],.6,13)
    for i,f in [(110,g),(114,2),(119,j),(121,g),(125,d),(131,q),(133,a),(145,g/2),(149,q),(154,a)]:
        p.key(i,f,.74 if i<134 else .53)
    p.hand(137,.51,.57,.75,2)
    p.hand(142,.76,.37,.54,1)
    p.tap(156,.38,True)
    p.tap(160,.51,False)
    p.tap(169,.34,True)

def save():
    e.IR(mix,seconds=1.12,decay=.246,delay=.014,wet=.29,cutoff=5300)
    e.IR(air,seconds=3.6,decay=.83,delay=.026,wet=.58,cutoff=3750)
    earth=e.bed('orbit')
    thread=e.bed('silk')
    def shape(t,pts):
        return np.interp(t,*zip(*pts))[:,None]
    for j0 in range(0,480,4):
        sl=slice(j0*SR,(j0+4)*SR)
        t=j0+np.arange(4*SR)/SR
        y=mix[sl]
        y+=air[sl]*shape(t,[(0,1),(270,1),(285,.84),(345,.81),(349,.91),(439,.94),(479,.99)])
        y+=dream[sl]*shape(t,[(0,.55),(281,.51),(282.68,.03),(284,.05),(291,.62),(336,.64),(349,.57),(429,.57),(454,.47),(480,.52)])
        y+=earth[sl]*shape(t,[(0,.083),(15,.16),(33,.28),(36,.17),(63,.24),(94,.19),(99,.37),(113,.23),(164,.27),(173,.18),(209,.17),(220,.37),(225,.22),(234,.32),(267,.14),(281,.19),(282.68,.025),(285,.025),(305,.18),(329,.13),(349,.25),(366,.18),(399,.22),(417,.18),(438,.16),(441,.37),(466,.23),(474,.14),(480,.07)])
        y+=thread[sl]*shape(t,[(0,.38),(30,1.1),(55,1.25),(103,1.4),(164,1.12),(220,1.33),(273,1.19),(282,.39),(285,.04),(292,.9),(334,1.35),(349,1.2),(412,.82),(439,1.02),(471,1.19),(478,.44)])
        y*=shape(t,[(0,.88),(34,.84),(55,.8),(104,.82),(165,.76),(207,.74),(224,.91),(258,.88),(278,.76),(286,.84),(330,.84),(349,.82),(372,.73),(409,.72),(436,.70),(444,.87),(480,.89)])
        y[:]=np.tanh(y*.96)*1.035
        y*=e.cos((480-t)/3.6)[:,None]*e.cos(t/.18)[:,None]
        print(j0,round(float(np.std(y)),4),round(float(np.max(abs(y))),3),flush=True)
    e.print_mix(out,mix)
    e.info(out,'The Floor in Our Sleep',
           'A dance you can still feel after the floor disappears. A knock on wood teaches a tune to a drum. The voices catch it and give it back a step short. Later, the sound of the first dance hangs in the air while the feet count on in silence.',
           ['Two pitches of hollow wood and a string of shells','A pressure drum with a moving bass stroke','A lamellophone with loose brass washers','Stopped gut strings and a long bass string','Cedar pipe and two singers','Periapsis and Silk Moth','Grains cut from the first dance, suspended at unison, fifth and octave'],
           [(0,'Which foot first?','Wood, pressure drum, shells and thumb keys','The knock moves across the room. A drum answers with a rising pitch.'),
            (36,'Borrow my wrist','Thumb keys, gut strings, bass, drum and shells','Follow the descending tune on the left. A second hand fills its gaps on the right.'),
            (103.2,'Mouths','Lower singer, upper singer, thumb keys, strings and drum','The low singer tries the steps. Listen for three even knocks across four groups of three.'),
            (164,'One step short','Cedar pipe, strings, shells, drum, thumb keys and singers','The shells keep perfect count while the other players steal one pulse out of every 48.'),
            (224,'Say it back','Cedar pipe and pressure drum, joined by the hands','The drum copies the contour of the pipe. Their answers get shorter until they land on the same notes.'),
            (282.6,'No floor','Two singers, pipe, Periapsis, Silk Moth and fragments of the dance','The first dance is still sounding, stretched out until the footfalls are gone.'),
            (349,'Fifteen against twelve','Shells, wood, thumb keys, gut strings, drum, singers and pipe','The old tune has grown three extra pulses. Four turns of the tune fit over five turns of the feet.'),
            (439,'Footprint','Two singers, thumb keys, drum, bits of wood and the suspended dance','The long and short steps stretch further apart. One last knock answers the first.')])

if __name__=='__main__':
    mix=e.bus(out,'room')
    air=e.bus(out,'air')
    dream=e.bus(out,'dream')
    lean()
    pair()
    mouths()
    short_step()
    helix()
    phantom()
    struck()
    footprint()
    sleeve()
    save()
