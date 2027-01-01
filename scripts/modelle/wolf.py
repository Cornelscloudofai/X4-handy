"""Wolf (Split-Raketenjäger, eigener Entwurf, 30,7 m): 3D-Modell nach src/assets/sprites/split-wolf-ki.webp. 1 Bildpunkt = 3,4 cm."""
from teile import *  # noqa: F403

F = 3.3 / 3.35
KANZEL = 238
R = Rumpf([(94, 2, 8, 16, -5, 7, -14), (130, 11, 16, 40, -6, 14, -24), (180, 22, 24, 76, -8, 24, -34), (230, 32, 30, 92, -8, 30, -42), (300, 42, 36, 102, -8, 38, -50), (380, 47, 40, 104, -8, 44, -56), (480, 48, 48, 98, -6, 46, -58), (600, 46, 46, 92, -6, 44, -56),
           (660, 40, 34, 62, -4, 34, -48), (740, 30, 24, 32, -4, 22, -36), (806, 20, 15, 20, -2, 13, -22)])
q = lambda pts: [((x + 20) / 2, (y + 40) / 2) for x, y in pts]
PX = 387


def pod(x, y=0):
    return float(np.interp(y, [620, 670, 720, 800, 850], [24, 30, 44, 48, 44])) - max(abs(x - PX) - 20, 0) * 0.72


def podu(x, y=0):
    return -pod(x, y) - 2


def fm(x, y=0):
    return -2 - (430 - x) * 0.07


def fd(x, y=0):
    return 21 - (430 - x) * 0.036


def fo(x, y=0):
    return fm(x) + fd(x)


def fu(x, y=0):
    return fm(x) - fd(x)


def modell(nur=None):
    b = Blatt('wolf')
    R.bauen()
    o = lambda w, y, h=0: (w, R.oben(M - w, y) + h)
    kanzel('rumpf', [(188, [o(22, 188, 2), (18, 36)]), (212, [o(31, 212, 1), (20, 56)]), (252, [o(36, 252, 1), (20, 68)]), (278, [o(31, 278, 1), (19, 68)]), (298, [o(21, 298, 2), (16, 58)])], 6, [(M, 254)], F, stark=1.3, breit=15)
    # ---- dunkles Gerüst
    kissen('fluegel', q([(735, 580), (712, 612), (604, 670), (602, 692), (458, 758), (452, 738), (415, 752), (180, 850), (148, 885), (45, 962), (26, 1020), (42, 1124), (178, 1196), (365, 1300), (395, 1338), (568, 1418), (575, 1312), (700, 1232), (720, 1100), (860, 930), (880, 640), (820, 560)]), fm, fd, rand=9, kante=0.7)
    kissen('huefte', q([(700, 900), (700, 1230), (800, 1260), (900, 1300), (960, 1280), (960, 900)]), lambda x, y: -6, lambda x, y: 26, rand=8, seite=110)
    schlauch('triebwerkskasten', [achteck(PX, 612, 0, 22, 20), achteck(PX, 640, 0, 28, 28), achteck(PX, 690, 0, 34, 32), achteck(PX, 720, 0, 50, 44), achteck(PX, 800, 0, 53, 48), achteck(PX, 856, 0, 46, 42)], fase=2.4, seite=125)
    # ---- Bug mit Revolverkanone
    rohr('bugkanone', M, 0, [(136, 6), (124, 8.5), (100, 8.5), (98, 6.6), (84, 6.6), (82, 5), (54, 4.6), (52, 6.6), (34, 6.2)], spiegeln=False)
    schelle('bugschelle', M, 116, 0, 11, 9, spiegeln=False)
    belegen(b, [(0, 7, 9, 0), (6, 6, 9, 0), (11, 7, 9, 0), (20, 9, 10, 0), ((7, 14), 10, 10, 0)], R.oben, R.unten)
    belegen(b, [(2, 9, 9, 0), (3, 7, 9, 0), ((8, 9), 7, 9, 0), (12, 8, 9, 0), (16, 3, 8, 0), (22, 4, 8, 0), (21, 3, 8, 0)], R.oben, R.unten, art=DUNKEL, voll=True)
    platte('bugblech', voll(q([(1004, 262), (972, 262), (973, 315), (1004, 315)])), R.oben, 7, 10, art=DUNKEL, voll=True, spiegeln=False)
    platte('bugblech2', voll(q([(1004, 225), (976, 225), (976, 252), (1004, 252)])), R.oben, 4, 9, art=DUNKEL, voll=True, spiegeln=False)
    platte('haubenrand', q([(958, 345), (920, 470), (924, 505), (980, 556), (986, 546), (936, 495), (934, 470), (966, 350)]), R.oben, 5, 9, art=DUNKEL, voll=True)
    platte('nacken', voll(q([(1004, 575), (938, 578), (942, 720), (958, 728), (1004, 728)])), R.oben, 9, 11, spiegeln=False)
    platte('nacken_i', voll(q([(1004, 598), (956, 600), (956, 668), (1004, 668)])), R.oben, 13, 9, spiegeln=False)
    # ---- offener Raketenschacht auf dem Rücken
    aussparung('rumpf', [[(M - 28, y, 24), (M + 28, y, 24), (M + 28, y, 90), (M - 28, y, 90)] for y in (412, 566)])
    schlauch('schachtboden', [[(M - 28, y, 23), (M + 28, y, 23), (M + 28, y, 26), (M - 28, y, 26)] for y in (411, 567)], spiegeln=False, fase=0, proj=False)
    for x in (494, 512, 530):
        rakete(f'rakete{x}', x, 556, 422, 41, 7.4, spiegeln=False)
        for y in (446, 526):
            leiste(f'klammer{x}{y}', (x, y, 26), (x, y, 36), 8, 8, art=DUNKEL, spiegeln=False)
    platte('schachtrand', q([(938, 798), (925, 805), (912, 860), (910, 1130), (924, 1220), (948, 1232), (948, 800)]), R.oben, 7, 10)
    platte('schachtrand_v', voll([(M, 396), (484, 398), (484, 411), (M, 411)]), R.oben, 6, 10, art=DUNKEL, spiegeln=False)
    schlauch('kiste', [[(M - 26, y, 40), (M + 26, y, 40), (M + 22, y, z), (M - 22, y, z)] for y, z in ((568, 60), (612, 62), (622, 54))], fase=2, spiegeln=False, voll=True)
    schlitz('licht_r', (504, 630, 52), (520, 630, 52), 6, spiegeln=False)
    platte('ruecken_h', voll(q([(1004, 1244), (956, 1246), (950, 1290), (956, 1330), (1004, 1332)])), R.oben, 7, 10, spiegeln=False)
    platte('ruecken_g0', voll(q([(1004, 1340), (955, 1342), (962, 1440), (950, 1480), (960, 1536), (1004, 1536)])), R.oben, 5, 10, spiegeln=False)
    gitter('ruecken_g', [(497, 702), (527, 702), (527, 734), (497, 734)], lambda x, y: R.oben(M, y) + 7, 6, spiegeln=False)
    platte('heckblock', voll(q([(1004, 1554), (966, 1556), (960, 1600), (972, 1622), (1004, 1622)])), R.oben, 4, 10, spiegeln=False)
    belegen(b, [(56, 3, 8, 0), (59, 2, 8, 0)], R.oben, None, art=DUNKEL, voll=True)
    fl = lambda x, y=0: float(np.interp(x, [360, 455], [18, 34]))
    belegen(b, [((42, 33, 49), 6, 9, 0), (28, 7, 9, 0)], fl, None, art=DUNKEL, voll=True)
    schlitz('licht1', (436, 494, 43), (444, 494, 43), 6)
    # ---- Flügel
    belegen(b, [(29, 7, 9, 0), (31, 7, 9, 0), ([(217.5, 400), (246, 388), (246, 417), (217, 428)], 5, 9, 0), ([(247.5, 387), (291, 368), (291, 400), (247.5, 416)], 5, 9, 0), (30, 3, 8, 0), (35, 6, 9, 0), (48, 11, 11, 0), (38, 2, 7, 0), (39, 1, 6, 0), (52, 3, 8, 0)], fo, fu)
    belegen(b, [(13, 3, 8, 0), (19, 5, 8, 0), ((24, 25), 4, 8, 0), (32, 9, 8, 0), (36, 9, 9, 0), (47, 1, 6, 0), (40, 3, 7, 0), ((46, 51), 4, 7, 0)], fo, fu, art=DUNKEL, voll=True)
    # Startkasten in der Flügelvorderkante: Die Raketen stecken in Rohren, darüber und darunter liegt glatter Panzer
    kissen('startkasten', [(221, 393), (293, 361), (297, 366), (297, 404), (217, 436), (217, 398)], fm, lambda x, y: fd(x) + 1.2, rand=3, kante=0.88, proj=False)
    for x, y in ((237, 365), (260, 357), (281, 349)):
        rakete(f'fluegelrakete{x}', x, y + 80, y, fm(x) + 2, 7.5, flossen=False)
        drehteil(f'werferrohr{x}', (x, 430, fm(x) + 2), (x, 390 - (x - 221) * 0.444, fm(x) + 2), [(0, 9), (0.02, 10), (0.9, 10), (1, 9.2), (1, 7.9), (0.6, 7.9)], seiten=22, proj=False)
    schlitz('licht2', (42, 545, fo(42) + 4), (42, 568, fo(42) + 4), 6)
    schlitz('licht3', (437, 275, R.oben(437, 275) + 9), (437, 285, R.oben(437, 285) + 9), 6)
    platte('endscheibe', q([(30, 985), (24, 1020), (32, 1060), (40, 1125), (70, 1120), (75, 1050), (72, 975)]), fo, 3, 9, art=DUNKEL, voll=True)
    # ---- Schwenkmechanik zwischen Flügel und Triebwerk: Zylinder, Leitungen, Streben
    for x, y0, y1, z, r in ((384, 612, 430, 26, 7.5), (368, 600, 480, 24, 4.2), (399, 600, 452, 22, 3.6)):
        drehteil(f'zylinder{x}', (x, y0, z), (x, y1, z), [(0, r * 0.8), (0.03, r * 1.2), (0.12, r * 1.2), (0.13, r), (0.55, r), (0.56, r * 1.15), (0.60, r * 1.15), (0.61, r * 0.62), (0.94, r * 0.62), (0.95, r * 1.1), (1, r)], seiten=18, rund=(x, z))
    schelle('zylinderring', 384, 604, 26, 13, 14)
    drehteil('strebe', (433, 668, 22), (474, 800, 14), [(0, 4), (0.05, 5), (0.5, 5), (0.51, 3), (0.9, 3), (0.91, 7), (1, 6)], seiten=14, proj=False)
    drehteil('strebe_u', (433, 668, -26), (474, 800, -18), [(0, 4), (0.05, 5), (0.5, 5), (0.51, 3), (0.9, 3), (0.91, 7), (1, 6)], seiten=14, proj=False)
    schlauch('heckquer', [[(x, y - 7, z - 6), (x, y + 7, z - 6), (x, y + 7, z + 6), (x, y - 7, z + 6)] for x, y, z in ((512, 790, 0), (478, 796, 0), (430, 770, 0))], fase=1.4, proj=False)
    # ---- Triebwerke mit kantigen Düsen
    belegen(b, [(63, 8, 11, 0)], pod, podu)
    belegen(b, [(53, 4, 9, 0), ((54, 58), 7, 9, 0), (57, 3, 9, 0), ((61, 64), 5, 10, 0), (66, 9, 10, 0)], pod, podu, art=DUNKEL, voll=True)
    belegen(b, [(62, 4, 12, 0), (69, 2, 10, 0)], lambda x, y: 16, lambda x, y: -16, art=DUNKEL, voll=True)
    schlitz('licht4', (317, 800, 21), (317, 814, 21), 5)
    for k, y in enumerate((836, 846)):
        schlauch(f'rippe{k}', [achteck(PX, y, 0, 50, 46), achteck(PX, y + 4, 0, 50, 46)], fase=0.8, proj=False)
    duese('duese', PX, 0, 52, 852, 884, 950, ecken=8, schaufeln=12)
    # ---- Bauch: Raketenmagazin unter dem Rumpf
    schlauch('magazin', [[(M - w, y, -40), (M + w, y, -40), (M + w * 0.8, y, -40 - h), (M - w * 0.8, y, -40 - h)] for y, w, h in ((330, 24, 14), (360, 36, 30), (560, 38, 32), (610, 26, 16))], fase=2.6, spiegeln=False, proj=False)
    platte('magazinluke', voll([(M, 372), (488, 374), (486, 456), (M, 456)]), lambda x, y: -71, 3, 7, unten=True, spiegeln=False, leihe=(-220, 40))
    platte('magazinluke2', voll([(M, 464), (486, 464), (486, 548), (M, 550)]), lambda x, y: -71, 3, 7, unten=True, spiegeln=False, leihe=(-220, 40))
    platte('kiel', voll([(M, 130), (497, 146), (484, 210), (480, 300), (M, 318)]), R.unten, 6, 10, unten=True, spiegeln=False, leihe=(-220, 240))
    klappe('fahrwerk_h', 372, 402, 724, 800, lambda x, y: podu(PX, y) - 1)
    leitung('rohr', 462, 420, 600, R.unten, 4, -5)
