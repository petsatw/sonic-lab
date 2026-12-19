"""A Seam of Amber. Six exchanges from inside a bowed maple body."""

import json
from pathlib import Path
import subprocess

import numpy as np

TITLE = "A Seam of Amber"
STORY = "A bow wakes two voices in the maple. One remembers the beginning of a tune, the other its ending. A third keeps changing the subject."
TURN = 353.65
EXTRAS = ["Arcwood cello"]

# Ratios to the Resolve tonic. Open on the fifth below home, rising
# through the low seventh to the third. The same pitches reappear in
# other registers before the alto sings them back in the final scene.
K, P, Q, V = 1/2, 5/8, 2/3, 3/4
A, B, N, C, D, E, F, G, H, J, L = 8/9, 1, 2**(110/1200), 5/4, 4/3, 3/2, 16/9, 2, 5/2, 8/3, 3

# Start, bow duration, stopped pitch, strength, contact, position.
# Parallel bows stay relatively dark. Let the grain open in single notes.
BOWS = [
    (10,12.6,K,.071,.20,-.32), (21,10.6,V,.051,.19,-.15),
    (41,9.8,Q,.054,.33,-.23), (49,14.9,K,.066,.24,-.14),
    (87,9.6,V,.063,.43,.14), (97.5,8.2,A,.050,.36,.18),
    (104.3,10,B,.055,.46,-.08), (123.4,13,V,.071,.47,.15),
    (135,11.7,B,.045,.23,-.08),
    (179,12,P,.048,.23,-.24), (190,16,V,.054,.29,.07),
    (203,11,K,.075,.16,-.12),
    (232.5,7.7,Q,.046,.18,.08), (238.1,8,P,.044,.26,.16),
    (244.7,8.4,K,.072,.36,.13), (252,6.9,V,.052,.48,.1),
    (263,11.4,Q,.055,.52,-.14), (272,10,K,.064,.29,-.17),
    (302,12,K,.069,.32,-.18), (311,13.6,V,.068,.44,.18),
    (320.4,14,K,.074,.50,-.21), (322,12.3,P,.058,.44,.21),
    (334.8,10.9,Q,.058,.39,-.09), (342,9.6,V,.061,.57,-.18),
    # No cello under the suspended note. Let the low body take its weight.
    (357.7,16,K,.078,.33,-.29), (358.8,12,V,.043,.24,.28),
    (372.1,13,K,.060,.20,-.15),
    (403,13.4,V,.053,.28,.2), (413,13.7,K,.071,.13,-.1),
    (431,10,P,.046,.21,.23), (441,12.6,V,.051,.16,-.15),
    (451.8,15,K,.058,.15,.01),
]


def wood(s):
    """Arcwood's attack and natural turn are what identify the player."""
    path = Path(__file__).with_name("wood.mjs")
    strokes = [[t, dur, note, contact] for t, dur, note, _, contact, _ in BOWS]
    audio = subprocess.check_output(["node", str(path)], input=json.dumps(strokes).encode())
    audio = np.frombuffer(audio, '<f4').reshape(-1, 2)
    idx = 0
    for start, dur, _, level, _, pan in BOWS:
        n = 2*round(24000*dur)
        stroke = audio[idx:idx+n]
        idx += n
        # The warmest partials sit under the words. Keep a little friction.
        x = stroke.reshape(-1, 2, 2).mean(axis=1)
        f = np.fft.rfftfreq(len(x), 1/24000)
        cutoff = 1620 if start < 300 or start > 375 else 2210
        x = np.fft.irfft(np.fft.rfft(x, axis=0) / np.sqrt(1+(f[:, None]/cutoff)**6), n=len(x), axis=0)
        x[-7200:] *= np.linspace(1, 0, 7200)[:, None]
        x[:2400] *= np.linspace(0, 1, 2400)[:, None]
        # Raise the wood between answers, keep the double stops recessed.
        lift = 1.34 if start < 230 or start > 400 else .98
        s.extra(start, x*(lift * level / np.sqrt(np.mean(x*x))), pan)
    assert idx == len(audio)


def compose(s):
    s.scene(9,76,"The grain","A low singer tries three notes against the cello. The alto remembers a different middle note.")
    s.scene(86,153,"Two hands","The alto keeps taking the next breath early. A high voice answers in longer and longer arcs.")
    s.scene(169,220,"Behind the spruce","A lone baritone tries the high tune in his own register. The wood rings on after he stops.")
    s.scene(232,288,"The interruption","A third voice slips into the gaps. The three trade shorter phrases, almost laughing.")
    s.scene(301,394,"A seam of amber","Three lines climb. The cello opens into two strings and leaves one singer hanging high above them.")
    s.scene(401,470,"What the maple kept","The first three notes pass from mouth to mouth. The cello takes the last one.")

    # Spoken lengths instead of bars. Each onset after the first is written
    # at its arrival. The optional third field gives the preceding slide.
    def notes(phrase):
        keys = [phrase[0][:2]]
        for item in phrase[1:]:
            t, pitch = item[:2]
            span = item[2] if len(item) > 2 else .64
            keys.extend([(t-span, keys[-1][1]), (t, pitch)])
        return keys

    def choir(end, phrase, who='alto', level=.73, opening=.62, attack=1.9, fade=2.6):
        pan, size, pre = {'alto':(-.39,.97,.09), 'high':(-.21,1.10,.04),
                          'low':(.21,.86,.18), 'third':(-.53,1.05,.07)}[who]
        vowels = [pre, opening*.55, opening, opening*.78, .16, .03]
        s.cantor(phrase[0][0], end, notes(phrase), pan, level, size, vowels, attack, fade)

    def throat(end, phrase, level=.43, low=False, lift=.56, attack=1.85, fade=2.0):
        path = notes(phrase)
        start, first = path[0]
        # Breath crest after each change. Keep the longer syllables alive
        # without imposing any extra pitch modulation on the main line.
        keys = [(start, first, 0, .10), (start+attack, first, .83, lift*.84)]
        for i, (t, pitch) in enumerate(path[1:]):
            assert t > keys[-1][0], (keys, t)
            if i % 2 == 0:
                keys.append((t, pitch, .88 if i % 4 == 0 else .73, lift))
            else:
                keys.append((t, pitch, .66, lift*.49))
        assert end-fade > keys[-1][0]
        keys.extend([(end-fade, path[-1][1], .79, lift*.74), (end, path[-1][1], 0, .06)])
        s.call(keys, level, .31 if not low else -.07, low)

    # First exchange. The downward fourth migrates between two registers.
    throat(28.5, [(13.6,V),(18.8,A,.88),(21.6,C,1.06),(24.7,B,.72)], .45, True, .50, 3, 2.9)
    choir(37.6, [(24.4,E),(29.7,D),(31.35,C,.57),(33.0,D,.39),(33.55,C,.27)], level=.75, opening=.57, attack=2.5)
    throat(45.3, [(36.9,A),(40.2,V),(41.5,Q,.61)], .38, True, .37, 1.4, 1.85)
    choir(53, [(40,D),(44.8,F,.96),(47,E)], level=.62, opening=.46)
    throat(61.9, [(48.3,P),(53.1,V),(56.8,K,.72)], .48, True, .44)
    choir(69.2, [(55.6,C),(60.2,N,.88),(63,B,1.17)], level=.70, opening=.53, fade=4.0)

    # Shorter answers dart into the spaces between the long vowels.
    choir(97.5, [(87.2,E),(91.7,G),(92.6,F,.38),(93.03,G,.21),(93.6,F,.26)], 'high', .63, .57, 2.55, 2.2)
    throat(104.9, [(93.8,A),(97.4,C,.57),(99,D,.54),(101,B,.86)], .41)
    choir(111.5, [(100.7,E),(104.8,D),(106.6,C,.48)], 'alto', .74, .71)
    throat(116.2, [(106.2,C),(109.7,E),(112.7,G,.98)], .47, False, .64)
    choir(124.7, [(112.8,C),(117,B),(119.1,A),(121,B,.42)], 'alto', .69)
    throat(130.2, [(120.5,E),(123.8,F),(125.1,G),(127.1,E,.76)], .43, False, .61, 1.95, 2.38)
    choir(137.7, [(127.8,B),(131.8,C,.34),(133.6,B,.56)], 'alto', .56, .44)
    throat(146.8, [(133.2,G),(137.2,H),(139,G,.66),(142,E,.82)], .39, False, .47, 2.1, 3.8)
    choir(147.5, [(140.3,C),(144,B,.73)], 'alto', .42, .30, 1.7, 2.5)

    # The baritone alone. An answer is expected after the first breath.
    choir(183.5, [(169.7,B),(175.8,A,1.02),(178.05,V,.7)], 'low', .75, .52, 3.15, 3.7)
    choir(199.8, [(187.2,P),(190,V,.55),(192.9,B,.89),(195.9,C,.62)], 'low', .83, .73, 2.3, 2.77)
    choir(213, [(198,D),(201.8,C),(204.2,N,.72),(207.5,B,1.15)], 'low', .77, .56, 1.75, 4.55)

    # The third voice steals the completion of the first two phrases. A
    # low glottal voice comes in behind the alto before it has finished.
    throat(242, [(232.8,D),(236,C,.46),(238.9,E,.64)], .37, False, .47, 1.2, 1.7)
    choir(246.3, [(237.6,B),(241.7,C,.41),(243.1,D,.38)], 'alto', .66, .68, 1.31, 1.9)
    throat(250.7, [(241.95,Q),(245,K,.65)], .42, True, .43, 1.8, 2.2)
    throat(250.1, [(245.2,G),(247.85,H,.52),(248.45,G,.32)], .47, False, .70, 1.18, 1.29)
    choir(253.7, [(248.9,E),(251.7,D,.41)], 'third', .71, .72, 1.12, 1.56)
    choir(257.2, [(253.45,D),(255.5,E,.48)], 'third', .67, .74, .89, 1.4)
    throat(260.1, [(252.8,V),(255.8,A,.4),(257,B,.35)], .44, True, .55, 1, 1.93)
    throat(265, [(258.45,F),(261.05,G,.48),(262.25,E,.44)], .45, False, .67, 1.32, 2.2)
    choir(267.4, [(261,C),(264.4,D,.45)], 'third', .72, .78, 1.7, 1.9)
    throat(272.6, [(264.4,V),(267.6,Q,.58),(269.2,A,.55)], .41, True, .56, 1.2, 2.1)
    throat(278.5, [(266.6,J),(270.2,H,.75),(271.38,F,.88),(273.35,G,.8)], .43, False, .47, 1.76, 3)
    choir(282.1, [(271.4,D),(275.2,C,.69),(277.9,B,.81)], 'third', .75, .54, 2, 3)

    # A long ascent. The high speaker stops on 5/2. The alto reaches past
    # that pitch. At the summit the middle voice steps down and away.
    choir(317.5, [(303,A),(307.9,C,.94),(310.1,B,.82),(313.7,E,.89)], 'alto', .70, .53, 2.75)
    throat(325.5, [(310.5,V),(315.2,A,.81),(318,B),(321.3,P,.87)], .45, True, .53, 2.2, 2.92)
    throat(328.1, [(316,E),(320.35,G,.93),(323.6,H,.76)], .47, False, .70, 2.55, 3)
    choir(336.9, [(322.2,C),(326.7,E),(329.8,G,.85),(332.5,F,.76)], 'alto', .74, .76, 3.1)
    throat(343.1, [(327.8,K),(332.35,V,.94),(335.3,Q),(339.8,B,1.08)], .44, True, .6)
    throat(343.6, [(332,F),(336.2,J,1.04),(339.1,L,.78),(341,J,.59)], .43, False, .75, 2.71, 2.3)
    choir(349.4, [(338.9,E),(343.4,G),(345.4,F),(346.3,E,.54)], 'alto', .73, .67, 2.38, 2.6)
    s.call([(344.2,H,0,.04),(346.8,H,.68,.43),(347.56,J,.72,.67),
            (349.1,J,.83,.64),(350.05,H,.74,.49),(352.4,H,.69,.48),
            (TURN,2*N,.81,.32),(356,2*N,.98,.68),(356.72,2*N,.91,.64),
            (357.66,2,.81,.25),(361,2,.55,.44),(365.2,2,0,.05)], .56, .21)
    throat(374.7, [(358.45,K),(363.35,V,.8),(366.85,A,.73),(369.7,B,.9)], .39, True, .53, 2.55, 3.9)
    choir(380.7, [(364.6,E),(369.25,D,.61),(371.5,C,.62),(375.61,B,.85)], 'alto', .68, .57, 2.3, 3.9)
    throat(387.6, [(374.5,G),(378.9,E,.76),(381.2,G,.93)], .36, False, .39, 3.1, 4.95)

    # The opening gesture loses notes, then speakers. The last syllable
    # belongs to the cello and the tail of the Silk Moth already present.
    choir(418.7, [(403.5,V),(408.4,A,.92),(410.8,C,.88),(414,B,1)], 'alto', .74, .61, 2.9, 3.4)
    throat(426, [(415.4,E),(420.3,G,.81)], .40, False, .46, 2.8, 4.45)
    choir(434.8, [(422.7,C),(427.2,D),(430,C,.64)], 'alto', .60, .53, 2.5, 3.65)
    throat(443.3, [(430.5,V),(435.6,A,.94),(438.5,B,.65)], .42, True, .5, 2.9, 3.7)
    choir(449.1, [(438,B),(441.8,C,.87)], 'alto', .53, .4, 2.2, 4.3)
    throat(460.8, [(446.9,C),(450.05,N,.81),(453.6,B,1.22)], .42, False, .48, 1.83, 5.35)
    wood(s)

    # Pearl-like fifths in Silk Moth are exposed when the cello withdraws.
    # Let the high 110-cent suspension hang clear of the wing returns.
    s.fabric([
        (0,1,1),(9,1,1),(18,.94,.87),(29,.97,1.1),(35,.99,1.15),
        (50,.91,.89),(62,.94,.80),(70,.99,1.16),(76,1,1),
        (86,1,1),(94,.95,.98),(103,.92,1.16),(115,.93,1.21),
        (125,.99,.88),(137,.93,.89),(147,.96,1.17),(153,1,1),
        (169,1,1),(177,.96,.93),(184,1.02,1.24),(193,.93,.89),
        (204,.95,.81),(216,1,.91),(220,1,1),
        (232,1,1),(241,.95,1.17),(248,.91,.89),(260,.89,1.18),
        (270,.96,1.05),(281,1,.9),(288,1,1),
        (301,1,1),(309,.91,.83),(322,.98,1.07),(335,1.04,.86),
        (342,.97,1.18),(351,.90,.72),(356.8,.89,.68),(362,1.02,.96),
        (369,.98,1.22),(382,.93,.97),(394,1,1),
        (401,1,1),(412,.95,.91),(421,1,1.11),(433,.94,1.03),
        (447,.97,.91),(453,.94,.83),(462,1,1.09),(470,1,1),(480,1,1)
    ])
