"""When the Sea Came Indoors. The stairs descend by 5, 4, 3 and 1."""
from pathlib import Path
import subprocess
import numpy as np
TITLE = 'When the Sea Came Indoors'
STORY = 'Water slips under a door. A singer upstairs hears a voice in the floorboards. At high tide the two can almost touch.'
TURN = 121.4
EXTRAS = ['Brinefall', 'Glass Orrery', 'Submerged bronze']
r, a,b,c,d,e,f,g,h,i,j,k = .5,.625,2/3,.75,8/9,1,5/4,4/3,1.5,16/9,2,2.5
n=2**(110/1200)
# Bell singers are far below and just above the listener. The house
# voices look laterally across the room and answer in shorter breaths.
def compose(s):
    def tide(t,kind,variant,duration,amount):
        raw=subprocess.check_output(['node',str(Path(__file__).with_name('tide.mjs')),kind,str(variant),str(duration)])
        x=np.frombuffer(raw,'<f4').reshape(-1,2).astype(float)
        u=np.arange(len(x))/24000
        x*=np.sin(np.clip(np.minimum(u/(.23 if variant>=4 else 1.5),(duration-u)/3),0,1)*np.pi/2)[:,None]**2
        # Protect headroom at the tiny interfaces of the brine model.
        x=amount*x/np.sqrt(np.mean(x**2))
        s.extra(t,.39*np.tanh(x/.39))
    def water(t,end,notes,gain=.47,low=False,pan=None):
        keys=[(t,notes[0][1],0,.08)]
        for j0,(at,p,weight,vowel,slide) in enumerate(notes):
            if j0:
                old=keys[-1]
                if slide and at-slide>old[0]+.02:
                    keys.append((at-slide,old[1],old[2]*.91,old[3]*.84))
            keys.append((at,p,weight,vowel))
        keys.append((end,notes[-1][1],0,.05))
        s.call(keys,gain,(-.29 if low else .18) if pan is None else pan,low)
    def house(t,end,line,gain=.81,seat=0,attack=1.75,fade=2.55,colour=0):
        pan,scale=[(-.40,1.065),(.37,.916),(-.08,1.128)][seat]
        vowels=[[.04,.37,.69,.42,.12,.02],[.16,.52,.37,.78,.18],[.07,.13,.43,.25,.09],[.1,.35,.68,.86,.54,.12]][colour]
        path=[(t,line[0][1])]
        for at,p,slide in line:
            if slide:path.append((at-slide,path[-1][1]))
            path.append((at,p))
        s.cantor(t,end,path,pan,gain,scale,vowels,attack,fade)

    s.scene(10,62,'Through the keyhole','An alto takes three steps down. A darker voice under the door supplies the missing fourth.')
    tide(10.3,'water',1,16,.036)
    house(13.6,27.5,[(18,h,0),(19.3,g,.79),(23.4,f,1.14)],.69,0,3.75,3.7,2)
    water(23.8,36.8,[(26,e,.77,.32,0),(29.5,d,.73,.58,.93),(32.3,e,.95,.39,1.32)],.48,True)
    house(32.7,46.7,[(37.2,f,0),(38.5,h,.83),(41.5,i,.6),(42.36,h,.5)],.79,0,2.55,3.6)
    tide(38,'glass',0,19,.06)
    water(42.5,55.6,[(44.4,c,.66,.28,0),(47.65,b,.86,.45,.7),(48.82,a,.72,.32,.59),(51.7,r,.84,.24,1.43)],.44,True)

    s.scene(74,146,'The stairwell','The high singer climbs against the current. A tenor takes longer to answer each time.')
    tide(74.3,'glass',1,19,.071)
    water(76.3,92.2,[(78.8,h,.67,.25,0),(80.1,i,.88,.42,.61),(83.1,j,.96,.52,.65),(87.4,k,.73,.57,.97)],.44)
    house(84,95.4,[(88,e,0),(89.7,f,.84),(92.45,e,.73)],.62,1,2.1,2.5,1)
    water(94,106.7,[(96.1,h,.73,.38,0),(97.2,g,.76,.42,.7),(100.9,f,.85,.64,.82),(103.1,e,.65,.27,1.15)],.46)
    tide(98,'water',2,14,.045)
    house(103.1,117.9,[(106.1,c,0),(107.66,d,.84),(111.1,e,.74),(114.1,f,.74)],.71,1,2.8,3.7,2)
    water(113.7,133.5,[(115.5,h,.73,.51,0),(118.3,i,.87,.7,.72),(120.15,j,.72,.61,.7),(TURN,2*n,.87,.37,.76),(123.8,2*n,.91,.61,0),(125.32,j,.86,.27,1.07),(128.83,j,.72,.42,0)],.492)
    # The water climbs one step past the landing. A tenor below finds the floor.
    house(127.7,140,[(130.3,e,0),(132.5,d,.76),(134.07,e,.95),(136.6,c,1.04)],.76,1,1.7,4.1)
    tide(126.2,'glass',1,17,.048)

    s.scene(156,197,'The chairs float','A single soprano tries the steps in reverse while a roomful of glass tips in the water.')
    tide(157,'glass',1,17,.088)
    tide(169.2,'glass',3,20,.051)
    house(159,174.35,[(163.5,e,0),(165.6,f,.95),(169.3,g,.68),(171,h,.87)],.8,2,3.5,3.17,0)
    house(175.3,191,[(178.6,h,0),(179.52,i,.62),(181.1,j,.66),(184.7,h,1.2),(186.1,i,.69),(187.4,j,.61)],.9,2,2,3.5,3)

    s.scene(210,303,'Halfway up the walls','Three singers interrupt one another. One is always a step behind, until the rising water lifts them together.')
    tide(210.5,'water',3,23,.047)
    s.bell(211,c,.41,.13,.97,.06)
    water(213,226,[(215.6,c,.64,.52,0),(217.8,d,.95,.43,.79),(219.9,e,.81,.59,.61),(222,f,.85,.37,.71)],.43,True)
    house(216.8,230.5,[(220.1,h,0),(222,j,.58),(225.5,k,.47),(227.75,j,.75)],.76,0,2,2.7,1)
    water(224.2,234,[(226.1,f,.61,.34,0),(227.65,e,.87,.54,.61),(230.1,h,.81,.55,.68)],.42)
    water(229.2,241,[(231,c,.83,.37,0),(232.4,a,.76,.42,.61),(235,r,.97,.3,.64),(237.2,c,.7,.38,.73)],.4,True)
    house(232.5,244,[(235.4,h,0),(236.3,g,.4),(237.1,f,.49),(239.35,e,.74),(241.1,d,.75)],.69,0,1.4,2.4)
    tide(237,'glass',0,14,.07)
    water(240,251,[(241.57,i,.71,.38,0),(243.4,h,.93,.66,.78),(246.7,j,.95,.49,.75),(248.6,k,.74,.42,.61)],.39)
    house(245,256.5,[(248.7,e,0),(249.95,f,.63),(252.9,g,.69),(253.9,h,.57)],.69,0,1.9,2.8,3)
    water(249.6,264,[(251.65,a,.88,.43,0),(254,b,.71,.53,.67),(255.45,c,.97,.64,.72),(259.3,d,.75,.32,.95)],.46,True)
    water(256,271,[(258.1,j,.64,.35,0),(259.15,i,.58,.49,.64),(260.15,h,.88,.65,.45),(263.2,i,.82,.42,.64),(267,j,.96,.52,.95)],.46)
    tide(261,'water',5,17,.045)
    house(262,276.7,[(265.35,d,0),(266.55,e,.7),(269.6,f,.84),(272.8,h,.91)],.67,0,1.75,2.4,2)
    s.bell(267,r,.53,-.3,1.3,.19)
    water(272,286.2,[(274,c,.81,.32,0),(276.9,b,.72,.4,.57),(278.25,a,.84,.56,.67),(282,e,.89,.42,1.1)],.39,True)
    house(278.4,293,[(281.5,f,0),(283.6,g,.67),(285.22,h,.8),(288.1,j,1.13)],.85,0,2.4,4.77)
    tide(282,'glass',1,18,.062)
    tide(280,'water',8,21,.026)
    water(284.7,296.2,[(287,h,.78,.47,0),(290,e,.84,.38,1.12),(292.6,e,.54,.15,0)],.38)

    s.scene(317,384,'High water','The house goes quiet on the smallest step. A voice above the water holds it until the whole room can breathe.')
    s.bell(318,r,.61,.15,1.31,.02)
    house(321,338,[(325.9,e,0),(329.5,f,.94),(332.6,h,1.11)],.74,1,3.62,4.92,2)
    water(329,345,[(331.5,k,.6,.33,0),(334,j,.84,.51,.85),(338.55,i,.9,.43,.99),(340.6,h,.77,.25,.77)],.46)
    house(336.8,352.8,[(340.1,d,0),(343,e,.86),(347.25,g,1.14),(349.1,f,.85)],.7,1,2.8,3.7,1)
    # High water in one long exhalation. Let the lower sound go before n.
    water(344.9,373,[(347.3,k,.62,.31,0),(350.72,j,.89,.56,.87),(353.2,i,.7,.45,.72),(354.75,j,.86,.56,.79),(356.8,2*n,.81,.3,1.26),(359.7,2*n,.98,.66,0),(361.2,2*n,.9,.58,0),(362.44,j,.86,.25,1.11),(365.9,j,.72,.45,0),(368.7,j,.56,.22,0)],.54,False,.08)
    s.bell(362.25,r,.78,-.24,1.17,.18)
    house(363.2,377.9,[(366.8,e,0),(369.25,d,.72),(370.42,e,.75),(373.6,c,1.11)],.59,1,2.5,4.65,2)

    s.scene(399,469,'Low tide','Glass taps out the old descent. The two singers have exchanged places, and the last step belongs to the house.')
    tide(399.5,'water',4,22,.036)
    for at,v,gain in [(402.5,7,.043),(406.4,6,.034),(410.7,5,.047)]:
        tide(at,'glass',v,11,gain)
    water(410,427,[(413,h,.77,.38,0),(415.6,g,.79,.42,.98),(420.6,f,.86,.51,1.21)],.44,False,-.31)
    house(423.6,438,[(428,e,0),(430.85,d,.89),(433,e,1.03)],.68,1,2.35,3.62,0)
    tide(429,'glass',0,17,.05)
    house(438.9,451,[(442.3,c,0),(445.1,d,.82),(447.1,e,.91)],.61,1,2.8,3.7,2)
    water(444.7,456,[(447.6,h,.72,.34,0),(450.3,i,.7,.41,.94),(452.2,j,.54,.23,.87)],.37,False,-.32)
    house(451.7,462.7,[(455,e,0),(457.4,r,1.33)],.5,1,2.7,4.51,2)

    # The orbit brightens with the flooded room and withdraws around
    # the unaccompanied syllable. The fan marks the missing footfall.
    s.fabric([(0,1,1),(10,1,1),(20,.95,.89),(26,.94,1.22),(39,1,.92),(62,1,1),
              (74,1,1),(90,.95,1.13),(107,1.04,1),(119,.94,.77),(125,.97,.73),(136,1,1.15),(146,1,1),
              (156,1,1),(168,1,.8),(181,1.1,.91),(197,1,1),
              (210,1,1),(233,1.06,.92),(247,.97,1.03),(262,1.04,1.18),(278,1.08,.85),(303,1,1),
              (317,1,1),(333,1.11,.98),(348,1.02,.82),(359,.84,.69),(368,1,1.09),(384,1,1),
              (399,1,1),(414,.95,.88),(440,.99,1.13),(455,1,1.05),(469,1,1),(480,1,1)])
