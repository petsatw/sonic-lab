"""A fold at 4:00. The answering voice eventually becomes the one asking."""
from functools import lru_cache
from pathlib import Path
from subprocess import check_output
import numpy as np

TITLE = "The Other Side of Silver"
STORY = ("A singer wipes a patch in a tarnished mirror. Her reflection starts singing a moment before she does. "
         "Halfway through they trade places, and the song begins to run the other way.")
TURN = 448.2
EXTRAS = ["Glass Orrery", "Submerged bronze"]

# The opening signature C B A B D C will return backwards, with the
# note that the first voice cannot place at the end of the sentence.
A,B,C,D,E,F,G,H,J,K = 8/9,1,5/4,4/3,3/2,16/9,2,5/2,8/3,3
U = 2**(110/1200)
SR=24000

@lru_cache(maxsize=10)
def glass(ratio,kind):
    wave=check_output(["node",Path(__file__).with_name("orbits.mjs"),str(ratio),str(kind)])
    z=np.frombuffer(check_output(["ffmpeg","-v","error","-f","f32le","-ar","48000",
                    "-ac","2","-i","-","-ar","24000","-f","f32le","-"],input=wave),"<f4").reshape(-1,2)
    return z/np.sqrt(np.mean(z*z))

def compose(s):
    # Forward and reversed takes use opposite sides of the same glass gallery.
    def pane(t,ratio,kind,volume,reverse=False):
        y=glass(ratio,kind)
        if reverse:
            y=y[::-1,::-1]
        n=len(y)
        env=np.sin(np.pi/2*np.minimum(1,np.minimum(
            np.arange(n)/(.35*SR),np.arange(n)[::-1]/(.65*SR))))**2
        s.extra(t,y*((volume*(1.53 if kind==1 else 1.28))*env[:,None]))

    def choir(start,end,part,weight,pan,notes,attack=1.5,fade=2.1,vowel=None):
        # Each entry is an arrival, including the time actually spent gliding.
        scale,default={
            'tenor':(.9,[.06,.39,.49,.2,.01]),
            'alto':(.985,[.18,.47,.77,.52,.19,.03]),
            'soprano':(1.12,[.03,.4,.66,.8,.37,.04]),
            'baritone':(.846,[.08,.46,.67,.48,.26,.03])
        }[part]
        path=[(start,notes[0])]
        for at,pitch,dt in notes[1:]:
            assert path[-1][0]<at-dt and at<end,(start,end,at)
            path.extend([(at-dt,path[-1][1]),(at,pitch)])
        s.cantor(start,end,path,pan,weight,scale,vowel or default,attack,fade)

    # On this side the singer from The Bell Below stands left of centre.
    # Her reflection has a warmer throat and a very different sense of time.
    s.scene(12,62,'The missing note',
            'A lone voice tests the glass. The alto answers in the gaps, until both are singing at once.')
    pane(12.4,B,0,.084)
    s.call([(14,C,0,.04),(16.8,C,.69,.56),(17.7,B,.76,.46),(19.1,B,.71,.49),
            (19.9,A,.59,.29),(20.65,A,.56,.42),(21.3,B,.83,.57),(23.79,B,.64,.46),
            (24.52,D,.72,.62),(26.5,D,.91,.68),(27.55,C,.73,.47),(32,C,0,.16)],.5,-.24)
    choir(29,39.17,'alto',.86,.51,[E,(32.88,D,.62),(34.9,B,.77),(37.1,A,.65)],2.4,2.15)
    pane(32.4,.75,2,.063)
    s.call([(37.5,E,0,.16),(39.85,E,.78,.56),(40.47,G,.78,.56),(42.84,G,.78,.45),
            (43.43,F,.65,.3),(44.77,E,.74,.4),(46.45,E,.64,.37),(47.2,D,.56,.42),
            (49.12,C,.81,.66),(51.07,C,.84,.54),(52,U,.6,.29),(56,U,0,.16)],.5,-.19)
    choir(43.91,51.25,'alto',.59,.45,[A,(47.65,B,.71)],1.42,2.1)
    # The first answer comes from the glass alone.
    pane(51.55,B,0,.092)

    s.scene(72,142,'A hand moves first',
            'A baritone takes the lead. Two hurried replies turn into one suspended vowel.')
    pane(72.2,.75,1,.062)
    choir(74.3,89.83,'baritone',.78,.28,[.75,(78.92,A,.88),(81.7,B,.54),
          (85.7,C,.78),(86.92,B,.67)],2.8,3)
    s.call([(85.9,G,0,.1),(87.65,G,.68,.53),(88.12,F,.71,.44),(89.03,E,.74,.46),
            (90.21,E,.91,.62),(90.87,D,.69,.33),(92.16,E,.78,.46),(95.4,E,0,.13)],.511,-.36)
    s.call([(94.5,D,0,.18),(95.84,D,.78,.57),(96.3,C,.73,.42),(97.24,C,.81,.55),
            (98.01,B,.9,.66),(99.15,A,.6,.4),(100.2,B,.68,.39),(104.1,B,0,.03)],.49,-.3)
    choir(99,113,'baritone',.86,.29,[.5,(103.2,2/3,1.12),(105.6,.75,.76),
          (106.65,A,.44),(110,.75,.78)],2,2.6)
    s.bell(104,.5,.32,.05,1.34,.09)
    pane(107.4,E,2,.056)
    s.call([(111,C,0,.06),(113.2,C,.56,.37),(114.15,E,.87,.49),(116.94,E,.9,.71),
            (117.93,F,.69,.45),(119.2,F,.75,.42),(120.2,G,.85,.55),(122,G,.95,.67),
            (123.01,2*U,.78,.45),(126.8,2*U,.82,.59),(127.9,G,.74,.42),(130,G,.53,.26),
            (133.2,G,0,.05)],.502,-.24)
    choir(116,122.4,'baritone',.55,.34,[A,(119.9,B,.78)],1.8,1.7)
    choir(127.65,136.4,'baritone',.62,.34,[.75,(130.7,2/3,.69),(133,.5,.89)],2.16,2.4)
    pane(128.5,B,0,.061)

    s.scene(152,213,'Through the quicksilver',
            'A third singer cuts across the two lines. Each takes the previous singer’s last note.')
    pane(152.5,B,1,.065)
    choir(154,165.8,'soprano',.76,.46,[F,(156.93,G,.49),(159.2,H,.51),(161.3,G,.67)],1.73,2.92)
    s.call([(160.9,B,0,.1),(163,B,.76,.56),(163.6,C,.82,.44),(165.4,C,.88,.75),
            (165.9,D,.69,.4),(167,D,.74,.45),(167.7,E,.92,.63),(170,E,0,.18)],.51,-.24)
    choir(166.3,176.8,'tenor',.69,-.48,[.75,(170.7,A,.67),(172.55,B,.63)],2.08,2.2)
    choir(170.2,183.9,'soprano',.719,.43,[G,(173.73,F,.52),(174.64,E,.51),(176.57,G,.61),
          (178.96,H,.51),(181.01,J,.48)],1.38,2.5)
    pane(171.7,.75,1,.051)
    s.call([(175.2,E,0,.04),(177.1,E,.57,.46),(177.79,D,.54,.39),(178.97,C,.72,.47),
            (180.86,D,.85,.58),(183.8,D,.89,.56),(184.54,E,.84,.62),(185.36,F,.75,.45),
            (186.24,G,.94,.69),(189.9,G,.62,.3),(192.3,G,0,.1)],.46,-.16)
    choir(181.6,191.25,'tenor',.65,-.47,[2/3,(184.8,.75,.57),(187.14,B,.93)],1.65,2.9)
    choir(187.1,197.36,'soprano',.68,.51,[H,(190.93,K,.82),(193.8,J,.84),(195.3,H,.54)],2.5,2.2)
    pane(191,B,2,.061)
    s.call([(193.8,E,0,.05),(196,E,.76,.32),(196.78,C,.77,.44),(198.21,C,.91,.54),
            (199.13,U,.77,.64),(201.47,U,.82,.46),(202.42,B,.76,.36),(206.9,B,0,.09)],.517,-.24)
    choir(202,208.2,'tenor',.47,-.51,[.75,(205.45,.5,1.2)],1.49,2.4)

    # Only the deep call and the original fabric. A single reflection in
    # pitch, pulse, vowel and time, centred exactly on the fourth minute.
    s.scene(221,259,'Back to back',
            'For one long breath a deep voice climbs, stops and retraces its steps.')
    half=[(224,.5,0,.03),(228,.5,.85,.48),(229.3,5/8,.79,.65),(231,5/8,.68,.58),
          (231.68,2/3,.73,.46),(232.97,.75,.79,.48),(235,.75,.67,.41),
          (236.15,A,.76,.5),(237.71,A,.68,.35),(238.74,B,.86,.56)]
    s.call(half+[(240,B,.98,.71)]+[(480-t,r,p,o) for t,r,p,o in half[::-1]],.54,0,True)

    s.scene(267,328,'A different room',
            'The low voice stays behind the glass. An alto slows the first line almost to a standstill.')
    pane(267.3,B,2,.054,True)
    s.call([(268.2,.75,0,.05),(270.71,.75,.64,.36),(272.5,.75,.94,.71),
            (273.5,2/3,.65,.51),(275.53,2/3,.81,.6),(276.4,5/8,.63,.3),
            (277.81,.5,.76,.55),(282.8,.5,0,.14)],.48,.36,True)
    choir(275,290.33,'alto',.85,-.4,[D,(279.62,C,.84),(282.46,B,.92),
          (284.9,A,.76),(286.87,B,.66)],2.74,2.76)
    s.call([(284.7,.75,0,.14),(287.22,.75,.62,.31),(288,A,.87,.61),
            (290.1,A,.72,.57),(291.12,B,.8,.56),(294.31,B,.74,.36),(297,B,0,.12)],.4,.37,True)
    pane(286.4,.75,1,.058,True)
    choir(290.9,301.04,'alto',.75,-.47,[E,(294.09,G,1.21),(296.61,F,.76),(298.54,E,.78)])
    # No one resolves the suspension outright. The dark voice reaches
    # the tonic while the soprano goes on to open a fourth above it.
    s.call([(296.3,H,0,.03),(299.34,H,.76,.53),(300.1,2*U,.71,.43),
            (302.77,2*U,.88,.62),(303.69,H,.75,.49),(305.47,H,.86,.61),
            (306.4,J,.87,.65),(309.6,J,.72,.42),(312.91,J,0,.16)],.464,.2)
    s.call([(302.9,2/3,0,.14),(305.05,2/3,.72,.44),(306.73,.5,.87,.52),
            (310,.5,.6,.26),(313.7,.5,0,.02)],.43,.44,True)
    choir(307.37,321.2,'alto',.87,-.36,[B,(311.55,D,1.13),(314.68,C,.68),
          (317.56,B,1.09)],1.86,3.1)
    pane(314.2,B,0,.088,True)

    s.scene(337,404,'What she heard',
            'The turns come faster. A high voice starts to sing the answers before the questions are over.')
    pane(337.1,.75,2,.065,True)
    s.call([(338,B,0,.1),(339.9,B,.62,.42),(340.73,C,.83,.53),(342.28,C,.77,.5),
            (343.34,D,.65,.41),(345.56,E,.86,.63),(347.26,E,.69,.45),(350,E,0,.15)],.46,.31)
    choir(342.66,354.6,'soprano',.732,-.43,[F,(345.64,G,.64),(348.3,H,.69),
          (350.03,J,.51),(351.38,K,.49)],1.8,2.62)
    s.call([(350.3,E,0,.09),(352.41,E,.64,.34),(353.34,G,.89,.55),(355,G,.72,.36),
            (355.72,F,.57,.38),(356.41,E,.71,.6),(358.8,E,0,.15)],.445,.3)
    choir(354.96,363.2,'soprano',.85,-.4,[J,(357.21,H,.7),(359.02,G,.66),
          (360.38,F,.58)],1.28,2.42)
    pane(353.65,B,1,.055,True)
    s.call([(358.9,.75,0,.07),(361.02,.75,.67,.49),(361.7,A,.87,.61),
            (364.2,A,.63,.48),(365.04,B,.8,.55),(368.8,B,0,.11)],.51,.32,True)
    choir(364,370.9,'soprano',.68,-.38,[E,(366.92,D,.51),(368.73,C,.56)],1.56,1.77)
    s.call([(367,E,0,.12),(368.62,E,.79,.46),(369.22,G,.82,.57),(370.73,G,.68,.36),
            (371.23,H,.73,.41),(372.41,H,.81,.59),(373.13,J,.88,.75),(374.48,J,.78,.54),
            (375.12,K,.88,.49),(377.07,K,.97,.75),(380.8,K,0,.09)],.45,.2)
    s.call([(371.9,.5,0,.1),(374.43,.5,.72,.54),(375.51,.75,.78,.4),(377.95,.75,.91,.67),
            (379.05,A,.71,.49),(381.7,A,.78,.36),(383.13,B,.69,.5),(386.49,B,0,.09)],.46,.49,True)
    choir(377.42,394.03,'soprano',.823,-.34,[E,(380.61,F,.71),(382.08,G,.72),
          (385.07,H,.85),(386.63,2*U,.94),(389.14,G,.98)],2.4,3.22)
    pane(377.68,E,2,.059,True)
    s.call([(389.57,C,0,.1),(392,C,.58,.23),(393.14,A,.68,.48),(394.22,B,.63,.41),
            (398.8,B,0,.08)],.48,.34,True)
    pane(391.49,.75,0,.044,True)

    s.scene(416,470,'The missing note, found',
            'The alto gives the first song back in reverse. Now the other voice knows where it ends.')
    pane(416.3,B,0,.075,True)
    choir(417.5,436.08,'alto',.88,-.38,[C,(422.66,D,.95),(425.79,B,.88),(428.11,A,.77),
          (429.68,B,.72),(432.31,C,.85)],2.9,3.65)
    s.call([(428.11,.75,0,.14),(430.58,.75,.57,.47),(431.45,.5,.64,.26),
            (434.74,.5,.81,.64),(435.91,5/8,.81,.55),(437.36,2/3,.75,.42),
            (438.83,.75,.65,.39),(442.88,.75,0,.09)],.41,.37,True)
    pane(432.9,.75,2,.046,True)
    s.call([(434.8,G,0,.08),(437.2,G,.6,.34),(438.38,H,.87,.57),(440.02,H,.8,.56),
            (440.77,J,.81,.48),(442.91,J,.92,.73),(443.92,H,.91,.59),(446.82,H,.73,.43),
            (TURN,2*U,.75,.31),(450.98,2*U,.98,.7),(452.87,2*U,.91,.65),
            (454.25,G,.83,.27),(456.76,G,.71,.48),(459.5,G,.57,.31),(464.5,G,0,.05)],.55,.13)
    choir(439.76,447.52,'alto',.66,-.44,[D,(443.61,C,.62),(445.09,E,.86)],1.58,2.11)
    # No new attacks beneath the held upper neighbour, even at a lower octave.
    s.bell(453.38,.5,.52,-.09,1.28,.11)
    choir(457.1,465.9,'alto',.57,-.3,[A,(461.35,B,1.03)],2.1,4.05)
    pane(457.2,B,0,.058)

    s.fabric([(12,1,1),(25,.95,.92),(46,.91,1.15),(62,1,1),
              (72,1,1),(81,.96,1.22),(89,.89,.85),(96,.98,.9),(112,.97,1.16),(125,.94,.78),(142,1,1),
              (152,1,1),(168,1,1.28),(188,.92,1.08),(200,.99,.8),(213,1,1),
              (221,1,1),(240,.79,.65),(259,1,1),
              (267,1,1),(278,.94,1.11),(301,1.06,.86),(318,1,1.13),(328,1,1),
              (337,1,1),(352,.93,1.28),(374,1.04,1.19),(386,.93,.76),(404,1,1),
              (416,1,1),(427,.97,1.07),(444,.9,.72),(454,.92,.67),(462,1,1.18),(470,1,1)])
