"""A nocturnal radio exchange. The signal is made entirely of tuned sound."""
import numpy as np

TITLE = "If You Can Hear Me"
STORY = ("Two stations try to reach one another across a dark sea. As reception clears, "
         "a third voice is already there, singing in the spaces they left open.")
TURN = 449.15
EXTRAS = ["Reversed psaltery", "Water glasses", "Salt wind"]

R, L, N, T, Q, V = 1, 8/9, 2**(110/1200), 5/4, 4/3, 3/2
A, H, P, J, K, M = 2*L, 2, 2*N, 2*T, 2*Q, 2*V
f = 44 * 2**(-727/1200) * 7.5
tau = 2*np.pi
sr = 24000

def ease(x):
    return .5-.5*np.cos(np.clip(x,0,1)*np.pi)


class Receiver:
    """Retuned color voices from The Last Lightkeeper and Across the Inlet.
    They bloom in a single chord on either side of a transmission.
    """
    def __init__(self,s):
        self.s=s
        self.rng=np.random.default_rng(46852)

    def aerial(self,at,duration,note,gain):
        # Let a narrow band of salt wind ring through a wire. The sympathetic
        # octave and fifth carry most when the carrier starts to break up.
        t=np.arange(round(sr*duration))/sr
        env=ease(t/(.28*duration))*ease((duration-t)/(.49*duration))
        for side in [-1,1]:
            y=np.zeros(len(t))
            for j in [1,2,3,4,6]:
                phase=tau*f*note*t*j
                knots=np.arange(-1,duration+1,1/(4.85*j))
                def flutter():
                    return np.interp(t,knots,self.rng.normal(size=len(knots)))
                y+=(np.sin(phase)*flutter()+np.cos(phase)*flutter())/j
            self.s.extra(at,gain*y*env,.79*side)

    def inverse(self,at,note,pan,level,reach=4.2):
        # Reverse-propagating psaltery from The Last Lightkeeper. A soft,
        # self-damping attack replaces the high click on a broken signal.
        t=np.arange(round((reach+6.5)*sr))/sr-reach
        x=np.zeros(len(t))
        phase=self.rng.uniform(.04,.19)
        for k in range(1,13):
            hz=f*note*k*np.sqrt(1+.000016*(k*k-1))
            if hz>10600:
                break
            env=np.exp(-np.maximum(t,0)*(.72+.36*k)+np.minimum(t,0)*(.59+.43*k)/(.32*reach))
            x+=env*np.sin(tau*t*hz+phase*k)*np.sin(.31*np.pi*k)/k**1.37
        x*=level*1.48*ease((t+reach)/(.28*reach))*ease((6.5-t)/.95)
        self.s.extra(round(at-reach,4),x,pan)

    def rim(self,at,note,level,pan,length=9.8):
        # Across the Inlet. Widen the attack so the glass responds only
        # when a singer has already excited a matching harmonic.
        t=np.arange(round(sr*length))/sr
        y=np.zeros_like(t)
        for i,(ratio,g,decay) in enumerate([(1,1,1),(2,.20,.62),(2.71,.061,.26),
                                            (4.01,.061,.21),(5.11,.014,.18)]):
            strike=.11+.59/(1+i)
            a=ease(t/strike)*np.exp(-3*t/(length*decay))*ease((length-t)/1.46)
            a*=1+.09*np.sin(1.85*t+.82*i)
            y+=a*g*np.sin(tau*f*note*ratio*t+.4*i)
        self.s.extra(at,level*y,pan)


def compose(s):
    radio=Receiver(s)
    def sing(start,end,pitches,pan,gain,scale,attack=1.2,fade=1.8,
             vowels=(.05,.33,.71,.46,.14,.03)):
        tone=pitches[0]
        path=[(start,tone)] if len(pitches)>1 else [(start,tone),(end,tone)]
        for arrive,note,width in pitches[1:]:
            path.extend([(arrive-width,tone),(arrive,note)])
            tone=note
        s.cantor(start,end,path,pan,gain,scale,vowels,attack,fade)

    # Opening signal. Two short notes and a long one with a downward bend.
    s.scene(9,32,"Unlisted",
            "Two small sounds to the left, then a long descending vowel. There is no reply.")
    radio.aerial(9.2,21.8,R,.07)
    sing(10.8,14.68,[H],-.52,.85,1.08,1.17,1.82)
    sing(14.52,17.89,[V],-.52,.77,1.08,.88,1.54)
    sing(17.88,27.56,[H,(22.12,A,.81),(23.54,V,.49)],-.52,.86,1.08,1.36,3.03)
    radio.inverse(18.25,V,.69,.25,4.65)

    s.scene(41,103,"The far station",
            "A low cantor answers another question entirely. The first singer slows down to listen.")
    radio.aerial(41.5,35,.5,.105)
    s.call([(42,V/2,0,.04),(45.7,V/2,.7,.49),(46.9,Q/2,.71,.55),(48.16,Q/2,.88,.64),
            (49.4,T/2,.89,.52),(52.45,T/2,.69,.39),(53.56,V/2,.68,.64),
            (55.43,V/2,.53,.39),(58.05,V/2,0,.04)],.55,.4,True)
    radio.inverse(50.7,V,-.57,.19,6.15)
    radio.inverse(51.38,H,.46,.135,4.3)
    sing(55.92,65.9,[H,(60.22,V,.68),(62.78,H,.51)],-.43,.70,1.08,2.7,2.78)
    s.call([(61.43,V/2,0,.1),(63.83,V/2,.82,.5),(65.03,L,.73,.47),(65.85,R,.78,.67),
            (68.03,R,.89,.59),(69.18,Q,.65,.37),(71.4,Q,.83,.68),
            (72.44,T,.79,.46),(75.35,T,0,.04)],.48,.33,True)
    sing(71.57,83.07,[V,(75.83,Q,.68),(77.55,T,.84),(79.95,R,.54)],-.44,.86,1.08,2.38,2.46)
    radio.rim(75.5,H,.18,.59,12.7)
    s.call([(79.1,.5,0,.15),(81.64,.5,.91,.61),(82.8,V/2,.74,.4),(85.18,V/2,.87,.58),
            (86.46,T/2,.83,.49),(88.8,T/2,.67,.28),(90.14,.5,.71,.4),(95.89,.5,0,.09)],.50,.36,True)
    sing(89.2,98.36,[V,(93.37,H,.54)],-.38,.61,1.08,2.43,3.66)
    radio.aerial(84,18,V/2,.073)

    # Broken transmission. A hanging question. The glass glows in place.
    s.scene(112,144,"Repeat your last",
            "For a moment the signal is clear. Then the high voice disappears just before the landing.")
    radio.rim(112.25,H,.24,-.39,11.48)
    radio.rim(112.8,M,.11,.51,10.21)
    s.call([(113.5,H,0,.03),(116,H,.8,.51),(116.8,V,.68,.31),(118.4,V,.85,.65),
            (119.1,H,.88,.47),(121.03,H,.79,.43),(122.08,A,.89,.53),
            (123.34,V,.78,.51),(126.38,V,0,.07)],.47,.25)
    s.call([(125.5,H,0,.09),(127.53,H,.72,.35),(128.64,J,.79,.61),(130.26,J,.92,.49),
            (131.48,P,.76,.34),(133.06,P,.99,.66),(134.79,P,.83,.43),(136.34,P,0,.02)],.49,.25)
    radio.aerial(131,11.5,R,.121)

    s.scene(152,179,"A stranger",
            "Someone new sings the missing note from the middle of the room.")
    sing(152.4,163.54,[R,(157.83,L,.53),(159.04,V/2,.42)],.02,.91,.938,2.1,2.97,
         [.01,.61,.76,.38,.1,.04])
    sing(163.4,174.86,[R,(166.37,T,.51),(167.28,Q,.44),(168.82,T,.56),
                        (170.31,V,.56)],.02,.87,.938,1.24,3.39)
    radio.inverse(169.8,V,.53,.17)
    radio.inverse(170.21,R,-.63,.21,6.6)

    # The two stations and the stranger finally stay tuned together.
    # The initial short-short-long code stretches into a cantus firmus.
    s.scene(190,306,"All stations",
            "Three voices cross repeatedly. One counts slowly beneath the others, keeping the channel open.")
    radio.inverse(195,R,.55,.31,4.2)
    radio.inverse(195.35,V,-.58,.23,3.32)
    radio.aerial(190.25,28,V/2,.089)
    s.call([(191,R,0,.07),(194.5,R,.71,.47),(196,R,.78,.5),(198,V/2,.66,.31),
            (201,V/2,.82,.54),(202.45,R,.81,.46),(204.3,R,.74,.35),
            (205.69,L,.81,.62),(207.34,V/2,.88,.31),(211,V/2,0,.07)],.48,.41,True)
    sing(196.7,207.56,[V,(199.31,A,.43),(200.61,H,.51),(202.82,J,.54),(204.01,H,.45)],
         -.45,.72,1.08,1.73,2.44)
    sing(204.62,216.33,[T,(207.49,Q,.46),(209.26,T,.47),(211.85,R,.66)],
         -.08,.83,.938,1.9,3.45)
    s.call([(207,H,0,.02),(209.78,H,.71,.54),(210.41,J,.82,.52),(211.1,J,.73,.46),
            (212.1,P,.85,.48),(214.44,P,.97,.67),(215.62,H,.78,.21),
            (217.27,H,.54,.35),(219.6,H,0,.04)],.50,.34)
    radio.rim(215.41,R,.27,-.62)
    radio.rim(215.94,M,.13,.58)
    sing(215.89,223.34,[V,(218.31,Q,.39),(219.35,T,.6),(220.58,V,.48)],-.46,.73,1.08)
    s.call([(218.99,R,0,.08),(220.53,R,.85,.51),(222.12,V/2,.87,.64),
            (223.5,V/2,.82,.49),(224.27,L,.82,.63),(225.1,R,.77,.32),
            (227.28,R,0,.04)],.45,.4,True)
    sing(224,231.86,[V,(226.88,H,.47),(228.46,A,.44)],-.04,.65,.938)
    sing(229.11,237.76,[Q,(231.52,T,.48),(233.36,Q,.38),(234.47,V,.41)],-.43,.65,1.08)
    s.call([(232.24,H,0,.1),(234,H,.67,.51),(234.93,A,.88,.55),(236.7,A,.79,.38),
            (237.3,V,.76,.49),(239.2,V,0,.05)],.43,.38)
    # Rest. A single held carrier returns, with the handoff in reverse.
    radio.aerial(237,34,R,.059)
    s.call([(240.23,.5,0,.07),(243.44,.5,.76,.5),(245.66,.5,.66,.58),
            (247.07,V/2,.80,.39),(251.57,V/2,.93,.62),(253.4,R,.79,.4),
            (256.2,R,.75,.59),(259,R,0,.08)],.46,.4,True)
    sing(244.46,255.96,[H,(248.53,V,.56),(250.28,H,.44),(252.61,J,.48)],
         -.47,.79,1.08,1.85,2.96)
    sing(249,265.18,[R,(253.75,T,.67),(255.1,Q,.52),(258.28,V,.59),(260.8,R,.55)],
         -.02,.68,.938,2.36,3.82)
    s.call([(254.8,K,0,.07),(257.76,K,.78,.57),(258.65,M,.85,.46),(261.35,M,.91,.73),
            (262.33,K,.74,.32),(263.87,J,.86,.49),(265.21,J,.7,.41),
            (266.07,H,.66,.29),(268.31,H,0,.08)],.43,.31)
    radio.inverse(266.89,V,.43,.2,5.97)
    radio.inverse(267.46,H,-.46,.23,4.5)
    sing(264.44,277.4,[V,(267.55,Q,.5),(269.13,T,.49),(271.52,R,.55),(273.72,L,.68)],
         -.4,.74,1.08,1.75,3.12)
    sing(269.28,283.4,[H,(273.55,A,.76),(275.31,V,.52),(278.7,Q,.73)],
         -.04,.75,.938,2.26,3.96)
    s.call([(274.86,V/2,0,.03),(278.12,V/2,.85,.42),(279.96,L,.85,.62),
            (281.57,L,.74,.34),(282.75,R,.91,.54),(286.1,R,.62,.41),
            (287.42,V/2,.72,.52),(290.91,V/2,0,.08)],.42,.36,True)
    sing(281.47,299.03,[V,(286,H,.59),(287.32,J,.65),(289.24,P,.74),(293.21,H,1.13)],
         -.31,.92,1.08,2.64,4.14,[.03,.34,.69,.77,.42,.31,.09,.01])
    radio.rim(293.4,R,.31,.41,11.65)
    radio.rim(294.7,M,.08,-.57,9.3)

    s.scene(319,349,"To the west",
            "One station is lost. In the low voice a familiar descending bend remains.")
    radio.aerial(319.5,27.86,V/2,.118)
    s.call([(321,R,0,.04),(323.3,R,.82,.47),(325.7,R,.76,.42),(327.63,V/2,.91,.59),
            (329.3,V/2,.72,.52),(330.83,R,.77,.42),(334,R,.88,.62),
            (335.9,L,.81,.46),(337.67,V/2,.82,.57),(343.65,V/2,0,.04)],.58,.49,True)
    radio.inverse(339.75,V,-.64,.22,7.28)

    s.scene(360,408,"Earthshine",
            "The stranger and the missing station return an octave apart. Each leaves the other an unfinished phrase.")
    sing(360.2,370.04,[R,(364.27,V/2,.75),(366.13,R,.51)],-.07,.77,.938,1.7,2.84)
    s.call([(365.84,J,0,.06),(368.55,J,.72,.49),(369.58,K,.87,.63),
            (371.62,K,.69,.46),(372.56,J,.76,.35),(375.4,J,0,.01)],.45,-.39)
    radio.rim(372.63,T,.23,.42,8.96)
    sing(373,385.82,[R,(376.48,V,.56),(378.19,Q,.47),(381.16,T,.55)],
         -.07,.81,.938,2.13,3.02)
    s.call([(380.5,H,0,.12),(383.36,H,.73,.49),(384.53,A,.81,.6),(385.53,V,.79,.53),
            (387.11,V,.87,.62),(388.13,H,.74,.38),(391.56,H,0,.09)],.46,-.38)
    sing(388.3,403.61,[T,(392.7,Q,.7),(394.41,T,.73),(396.6,N,.68),(401,R,1.11)],
         .03,.84,.938,2.38,2.54,[.12,.38,.65,.51,.78,.43,.14])
    radio.aerial(391.68,15,R,.058)

    s.scene(418,472,"Received",
            "The three notes travel across the sea once more. This time the answer comes before the call has ended.")
    radio.inverse(424.4,H,.53,.28,5.98)
    radio.inverse(424.98,V,-.48,.22,4.54)
    radio.aerial(418.5,23,R,.07)
    sing(421,427.03,[H],-.48,.77,1.08,1.9,2.84)
    sing(426.88,432.2,[V],-.46,.74,1.08,1.74,2.49)
    sing(431.97,444.01,[H,(437.88,A,.91),(439.91,V,.86)],-.42,.83,1.08,2.35,3.46)
    s.call([(429.7,.5,0,.1),(432.76,.5,.83,.59),(434.41,V/2,.75,.36),
            (436.28,V/2,.85,.56),(437.44,L,.77,.52),(439.2,L,.74,.44),
            (440.56,R,.83,.45),(444.83,R,0,.08)],.48,.39,True)
    sing(436,448.87,[R,(440.55,T,.61),(442.37,Q,.62),(444.05,T,.57)],
         .02,.69,.938,2.4,4.23)
    # Echo the opening call sign under the answering throat. The
    # first H and V now come from the right. The caller stretches
    # the final H into a tight leading note reached from below.
    s.call([(439.16,H,0,.09),(440.54,H,.83,.48),(441.33,H,.76,.59),
            (442.86,H,0,.06)],.43,.42)
    s.call([(442.94,V,0,.07),(444.43,V,.76,.5),(445.02,V,.69,.36),
            (446.09,V,0,.08)],.43,.38)
    s.call([(446.03,H,0,.06),(447.44,H,.72,.48),(448.22,H,.91,.58),
            (TURN,P,.77,.29),(451.47,P,.99,.68),(453.07,P,.90,.56),
            (454.11,H,.80,.22),(457.36,H,.65,.38),(462.02,H,0,.04)],.55,.18)
    radio.rim(454.04,R,.21,-.37,11.5)
    radio.rim(455.48,M,.135,.45,10.42)
    s.call([(456.13,R,0,.06),(459.74,R,.64,.38),(461.25,V/2,.7,.51),
            (463.41,V/2,.66,.44),(467.53,V/2,0,.02)],.4,.24,True)
    radio.aerial(456.75,14.5,R,.074)
    s.fabric([
        (9,1,1),(18,.88,.79),(32,1,1),
        (41,1,1),(58,.90,1.14),(74,.94,1.22),(88,1.04,.87),(103,1,1),
        (112,1,1),(123,.97,.97),(133,.81,.7),(144,1,1),
        (152,1,1),(161,.95,1.24),(179,1,1),
        (190,1,1),(211,.94,.87),(227,1.05,1.18),(238,1.06,1.23),(252,.99,1.13),
        (267,.91,.93),(279,.98,1.18),(291,.92,.82),(306,1,1),
        (319,1,1),(333,.87,.82),(349,1,1),
        (360,1,1),(376,.94,1.24),(393,1.04,.93),(408,1,1),
        (418,1,1),(433,.94,1.17),(450,.90,.74),(460,.99,1.09),(472,1,1)
    ])
