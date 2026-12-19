"""A Place at the Table. Three syllables pass through a family."""
TITLE = "A Place at the Table"
STORY = ("A child sings the three syllables of a name. Each voice remembers a different "
         "ending. By the time the child comes back, someone else can finish it.")
TURN = 397.3
EXTRAS = ["Submerged bronze"]

# 8/9 below home, home, the small interval, major third, fourth, fifth,
# the two upper steps of the name and the next three open upper notes.
L, R, N, T, Q, V = 8/9, 1, 2**(110/1200), 5/4, 4/3, 3/2
A, H, P, J, K, M = 2*L, 2, 2*N, 2*T, 2*Q, 2*V


def compose(s):
    # Each singer in the room has a fixed place and a distinct vowel arc.
    def line(who, start, end, gain, path, vowels=None, attack=1.8, fade=2.45):
        pan, scale, color = {
            'girl': (-.35, 1.12, [.03,.28,.65,.53,.21,.03]),
            'mother': (.41, 1.005, [.14,.53,.66,.36,.06]),
            'uncle': (-.48, .935, [.05,.19,.42,.58,.26,.04]),
            'old': (.27, .865, [.02,.21,.5,.25,.14,.01]),
        }[who]
        keys = [(start,path[0])]
        for t,p,width in path[1:]:
            keys += [(t-width,keys[-1][1]), (t,p)]
        s.cantor(start,end,keys,pan,gain,scale,vowels or color,attack,fade)

    # I. The three ascending notes are quoted from the opening of Names.
    # The high cantor answers the daughter's fifth from the other side.
    s.scene(9,69,"A name in three syllables",
            "A girl tries a name twice. A voice from across the room recognizes it on the second try.")
    line('girl',9.2,22.5,.88,[V,(14.6,A,.56),(16,H,.48),(19.15,V,.62)],attack=3.45)
    s.call([(18.2,T,0,.1),(21.3,T,.57,.35),(22.1,Q,.72,.59),(23.6,Q,.86,.56),
            (24.27,V,.82,.33),(26.84,V,.62,.26),(29.83,V,0,.09)],.44,.25)
    line('girl',28.1,39.1,.93,[V,(31.45,A,.46),(32.7,H,.5),(35,J,.54),(36.26,H,.42)],
         [.09,.56,.79,.58,.22,.08],1.7)
    s.call([(34.84,T,0,.05),(37,T,.70,.4),(38.28,R,.59,.21),(39.65,R,.84,.65),
            (40.35,L,.66,.50),(41.37,L,.64,.57),(42.21,R,.77,.29),(45.55,R,0,.09)],.45,.28)
    line('girl',41.6,51.9,.76,[J,(45.52,K,.51),(46.84,J,.44),(49,V,.64)],fade=3.2)
    # First suspension falls in the breathing space between plucks.
    s.call([(48.7,Q,0,.06),(50.88,Q,.70,.49),(51.67,T,.76,.52),(52.73,T,.75,.38),
            (53.5,N,.78,.42),(55.26,N,.98,.59),(55.78,N,.84,.52),(56.85,R,.83,.23),
            (59.5,R,.53,.38),(63.1,R,0,.05)],.54,.17)
    line('girl',57.3,65.3,.51,[V,(60.7,H,.48)],attack=2.65,fade=3.3)

    # II. The mother's descending version, contradicted in three registers.
    s.scene(81,157,"The other way round",
            "Mother sings the name backwards. Two men try to correct her and end up singing her version.")
    s.bell(81.3,Q/2,.56,-.2,1.06,.12)
    s.bell(85.7,T/2,.54,.26,1.11,.05)
    s.bell(89.1,.5,.61,-.12,1.27)
    line('mother',82.6,96,.86,[Q,(87.15,T,.76),(90.85,R,.87)],attack=2.64,fade=3.4)
    s.call([(91.6,V/2,0,.08),(94.46,V/2,.65,.52),(95.2,L,.81,.53),(96.35,L,.75,.4),
            (96.9,R,.94,.67),(99,R,.71,.39),(99.84,T,.77,.49),(102.65,T,0,.1)],.47,-.16,True)
    line('uncle',98.5,108.18,.65,[V,(101.34,A,.56),(102.3,H,.41),(104.12,A,.57),
                                    (105.54,V,.52)],attack=1.4)
    line('mother',104,116.25,.81,[Q,(107.8,T,.86),(109.7,R,.63),(112.6,L,.51)],
         [.1,.35,.42,.72,.52,.12],1.98,2.97)
    s.call([(108.86,.5,0,.05),(111.41,.5,.78,.62),(112.69,Q/2,.58,.28),(113.9,Q/2,.79,.43),
            (114.74,T/2,.93,.72),(116.4,T/2,.83,.54),(117.4,.5,.80,.32),(120.8,.5,0,.04)],.5,-.04,True)
    s.bell(117.25,.5,.51,.25,.91,.15)
    line('uncle',116.1,128.16,.69,[R,(119,T,.48),(120.64,Q,.52),(122.18,T,.79),(124.3,V,.52)])
    line('mother',120.1,133.1,.80,[H,(124.2,A,.67),(125.24,V,.67),(127.83,Q,.6),(129.46,T,.64)],
         [.06,.32,.67,.74,.56,.25,.08],2.53,3.35)
    s.call([(124.8,V/2,0,.11),(127.43,V/2,.7,.51),(128.5,L,.68,.50),(129.7,L,.53,.30),
            (130.9,N,.84,.66),(133.23,N,.98,.48),(134.47,R,.93,.44),(137.6,R,.47,.23),
            (141,R,0,.06)],.49,-.23,True)
    line('mother',135,146.25,.62,[V,(139,H,.61),(141.45,V,.46)],attack=2.1,fade=3)
    line('uncle',138.89,151.4,.66,[Q,(142.8,T,.57),(146.3,R,.72)],attack=2.97,fade=3.8)
    s.bell(141.45,.5,.38,-.16,1.03)

    # III. An empty chair. The first almost complete statement from the
    # Bell voice, unaccompanied except for the fixed background.
    s.scene(177,226,"His chair",
            "In the quiet, a solitary voice takes a breath exactly where the man's answer used to come.")
    s.call([(177.3,V,0,.03),(180.96,V,.72,.47),(182.15,A,.61,.4),(182.93,H,.85,.65),
            (185.55,H,.93,.42),(186.73,A,.71,.34),(190,A,0,.06)],.46,.17)
    s.call([(192,V,0,.06),(194,V,.6,.34),(194.96,H,.72,.53),(196.86,H,.92,.67),
            (197.76,J,.86,.45),(199.4,J,.85,.58),(200.2,K,.91,.61),(201.3,K,.82,.36),
            (202.24,J,.84,.42),(205,J,0,.07)],.49,.17)
    # By denying the upper neighbor here, the fifth remains an open
    # question until the child's full cadence in the fifth encounter.
    s.call([(206.72,J,0,.06),(209.42,J,.70,.49),(210.21,H,.71,.28),
            (211.87,H,.82,.55),(212.55,A,.73,.35),(213.19,H,.81,.49),
            (214.64,H,.77,.39),(215.29,V,.79,.19),(217.65,V,.61,.32),
            (222,V,0,.08)],.48,.17)

    # IV. Tangled recollections. Canon dissolves as answers shorten.
    s.scene(238,312,"At once",
            "A bass gets one word out. Three younger voices take turns interrupting, then leave him the last word.")
    s.call([(238.3,.5,0,.1),(241,.5,.84,.58),(242.31,V/2,.64,.44),(243.56,V/2,.78,.68),
            (244.1,L,.82,.51),(244.74,R,.77,.28),(248.11,R,0,.1)],.50,-.25,True)
    line('mother',243.8,253.76,.73,[V,(246.23,A,.42),(246.93,H,.35),(249.5,J,.47),(250.8,H,.52)],attack=1.14)
    line('uncle',249,258.06,.66,[L,(251.34,R,.47),(252.1,T,.41),(253.79,Q,.31),(254.74,T,.5)],attack=1.1)
    s.call([(252.5,V/2,0,.12),(254.3,V/2,.72,.5),(255.6,.5,.59,.6),(256.92,.5,.84,.49),
            (257.9,T/2,.72,.43),(260,T/2,0,.1)],.46,-.18,True)
    line('girl',256.34,266.15,.81,[J,(259.23,K,.33),(260.1,M,.45),(261.75,K,.45),(262.95,J,.38)],
         [.03,.38,.74,.86,.47,.08],1.78,2.52)
    line('mother',261.68,268.8,.63,[Q,(263.6,T,.58),(265.75,R,.5)],attack=1.03)
    s.call([(265.3,V,0,.1),(267.36,V,.79,.54),(268.21,A,.74,.49),(269,H,.93,.58),
            (271.7,H,.76,.62),(272.2,V,.65,.28),(274.1,V,0,.11)],.46,.07)
    line('uncle',270,278.17,.67,[R,(272.24,L,.43),(273.04,V/2,.57),(275,R,.44)],attack=1.3)
    line('girl',273.6,282.44,.81,[J,(276,K,.36),(277.2,J,.46),(279,H,.55)],attack=1.08)
    s.call([(276.1,V,0,.04),(278.5,V,.81,.45),(279.61,Q,.73,.5),(280.36,T,.83,.59),
            (281.45,T,.67,.3),(282.17,R,.66,.21),(284.96,R,0,.05)],.44,.12)
    line('mother',280.2,290.23,.86,[V,(283.14,A,.56),(284,H,.48),(287.1,V,.7)],fade=2.91)
    line('uncle',284.42,294.6,.61,[T,(287.9,Q,.73),(289.4,T,.66),(291.47,R,.66)],fade=2.8)
    s.call([(288,.5,0,.07),(291,.5,.73,.49),(292.6,T/2,.91,.64),(294,T/2,.81,.49),
            (295.1,Q/2,.86,.56),(296.7,Q/2,.79,.43),(297.5,T/2,.66,.31),(298.83,T/2,.94,.55),
            (300.02,.5,.79,.28),(302.64,.5,.69,.46),(307,.5,0,.06)],.56,-.21,True)

    # V. In the wide register each singer leaves a gap to let an answer
    # in. A short bronze threshold. The last descending fourth belongs to
    # the high cantor. Let the note hang over the silence at 6:40.
    s.scene(327,417,"One breath between us",
            "The old man begins. The others carry the tune up two octaves until a single voice is left above the table.")
    s.bell(327.7,.5,.64,.14,1.28)
    line('old',328,344.73,.70,[V/2,(333.17,L,.87),(335.47,R,.86),(339.64,V/2,.84)],attack=3.58,fade=4)
    s.call([(336.2,T,0,.06),(339.16,T,.67,.44),(340.25,Q,.87,.57),(342,Q,.86,.38),
            (343.08,V,.66,.33),(344.75,V,.73,.50),(345.93,A,.84,.58),(349.1,A,0,.06)],.47,.16)
    line('mother',344.5,358.91,.8,[T,(348.42,R,.78),(351.2,Q,.65),(354,T,.51),(356,R,.65)],attack=2.36)
    line('uncle',349.35,364.75,.61,[V/2,(353.6,L,.72),(354.95,R,.51),(359.66,T,.68),(361.05,R,.76)],attack=2.65,fade=3.1)
    s.call([(354.7,V,0,.05),(357.4,V,.70,.52),(358.17,H,.63,.39),(360.92,H,.99,.71),
            (362.58,J,.74,.54),(364.78,J,.89,.64),(365.67,K,.90,.46),(369.03,K,0,.06)],.5,.27)
    s.bell(360.64,.5,.53,.22,1.13,.11)
    line('girl',363,376.95,.83,[V,(367.13,A,.54),(368.94,H,.55),(372.8,J,.62)],
         [.05,.37,.71,.83,.44,.26,.04],2.31,3.69)
    line('old',368.9,381.48,.61,[R,(372.36,V/2,.72),(374.68,L,.76),(376.36,R,.62)],attack=2.72,fade=3.76)
    s.call([(373.6,H,0,.17),(376.58,H,.75,.54),(377.66,J,.74,.42),(379.41,J,.92,.68),
            (380.3,K,.90,.6),(381.35,K,.78,.45),(382.26,M,.68,.34),(385.5,M,.94,.64),
            (389.76,M,0,.11)],.423,.19)
    line('mother',379.55,391.5,.75,[V,(383.27,Q,.68),(384.52,T,.59),(387.1,R,.76)],attack=2.55,fade=3.64)
    line('uncle',385.45,396.05,.66,[Q,(389.43,T,.69),(391.96,R,.77)],attack=2.45,fade=3.91)
    s.call([(389.04,K,0,.08),(392.56,K,.75,.46),(393.48,J,.83,.64),(395.96,J,.73,.45),
            (TURN,P,.81,.32),(399.92,P,1,.69),(401.1,P,.9,.59),(402.22,H,.83,.23),
            (405.86,H,.59,.42),(411.4,H,0,.04)],.54,.16)
    s.bell(401.9,.5,.65,-.22,1.15,.04)
    line('old',403.1,413.12,.47,[R,(407.04,V/2,.7)],attack=2.88,fade=4.1)

    # VI. No summation. A last call passes from child to adult mid-name.
    s.scene(432,471,"Two syllables",
            "This time the girl sings only the first two notes. A much older voice knows the third.")
    line('girl',432.6,444.16,.76,[V,(439.25,A,.87)], [.04,.29,.62,.33,.03],3.84,4.12)
    s.call([(441.22,H,0,.03),(444.39,H,.76,.53),(446.35,H,.87,.61),
            (447.5,A,.71,.36),(449.2,A,.68,.49),(450.28,V,.75,.57),(454,V,0,.05)],.46,.21)
    s.call([(451.91,R,0,.05),(455.78,R,.78,.4),(457.16,L,.71,.3),
            (458.91,L,.75,.44),(460.13,R,.83,.36),(466.48,R,0,.04)],.44,-.24,True)

    # The plucks brighten in moments of recognition. Withdraw both layers
    # very slightly where a solitary throat hangs above the low drone.
    s.fabric([
        (9,1,1),(25,1,1.15),(36,.96,1.21),(54,.93,.88),(69,1,1),
        (81,1,1),(98,1.07,.88),(121,.95,1.16),(137,.92,.93),(157,1,1),
        (177,1,1),(188,.97,1.09),(204,.9,.87),(214,.91,.8),(226,1,1),
        (238,1,1),(252,1.02,1.16),(273,.94,1.28),(298,1.03,.93),(312,1,1),
        (327,1,1),(348,.98,1.07),(370,.95,1.2),(387,.93,1.04),(400,.91,.81),
        (409,.95,1.1),(417,1,1),(432,1,1),(445,.96,1.15),(459,.95,1.1),(471,1,1),
    ])
