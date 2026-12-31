"""Chimera (schwerer Split-Jäger, 31,2 m): 3D-Modell nach src/assets/sprites/split-chimera-ki.webp. 1 Bildpunkt = 3,9 cm."""
from teile import *  # noqa: F403

F = 3.3 / 3.86
KANZEL = 330
R = Rumpf([(146, 0, 8, 14, -4, 6, -12), (200, 6, 12, 26, -5, 10, -22), (250, 16, 15, 46, -5, 14, -30), (310, 30, 18, 62, -5, 20, -40), (400, 42, 24, 62, -5, 28, -50),
           (500, 48, 26, 62, -5, 34, -56), (600, 48, 26, 50, -5, 34, -56), (690, 42, 20, 38, -4, 26, -48), (760, 34, 16, 32, -3, 18, -36), (830, 20, 12, 16, -2, 10, -20)])
q = lambda pts: [((x + 260) / 2, (y + 140) / 2) for x, y in pts]
PX = 402


def pod(x, y=0):
    return float(np.interp(y, [610, 650, 720, 790], [20, 32, 42, 44])) - max(abs(x - PX) - 26, 0) * 0.7


def podu(x, y=0):
    return -pod(x, y) - 2


def fm(x, y=0):
    return -4 + (400 - x) * 0.13  # Flügel nach außen leicht angehoben, wie Krallen


def fd(x, y=0):
    return 17 - (400 - x) * 0.035


def fo(x, y=0):
    return fm(x) + fd(x)


def fu(x, y=0):
    return fm(x) - fd(x)


def modell(nur=None):
    b = Blatt('chimera')
    R.bauen()
    o = lambda w, y, h=0: (w, R.oben(M - w, y) + h)
    kanzel('rumpf', [(286, [o(6, 286, 1), (4, 31), (0, 32)]), (306, [o(16, 306, 1), (9, 44), (0, 49)]), (336, [o(23, 336, 1), (13, 56), (0, 62)]), (372, [o(24, 372, 1), (14, 61), (0, 67)]),
                     (408, [o(12, 408, 2), (7, 52), (0, 55)])], 12, [(M, 354)], F, boegen=(1, 2, 3), breit=11)
    # ---- dunkles Gerüst
    kissen('flanke', q([(618, 505), (648, 585), (612, 640), (590, 800), (560, 850), (545, 960), (545, 1110), (600, 1140), (640, 1230), (700, 1240), (740, 1240), (740, 640), (690, 560)]), lambda x, y: -4, lambda x, y: 28, rand=9, seite=74)
    kissen('fluegel', q([(272, 285), (215, 375), (130, 510), (70, 600), (16, 695), (40, 760), (105, 835), (125, 880), (188, 1010), (204, 1022), (204, 1042), (282, 1157), (318, 1180), (345, 1205), (408, 1262), (455, 1235), (500, 1180), (560, 1080), (570, 940),
                         (560, 720), (500, 705), (440, 745), (412, 745), (398, 640), (385, 520), (350, 490), (300, 500), (280, 440)]), fm, fd, rand=8, kante=0.7)
    schlauch('triebwerkskasten', [achteck(PX + 6, 606, 0, 18, 16), achteck(PX + 4, 640, 0, 28, 28), achteck(PX + 1, 700, 0, 44, 38), achteck(PX, 740, 0, 52, 42), achteck(PX, 800, 0, 53, 41)], fase=2.2, seite=95)
    kissen('steg', q([(640, 1130), (740, 1130), (740, 1500), (690, 1500), (640, 1400)]), lambda x, y: 0, lambda x, y: 24, rand=5, seite=60)
    # ---- Bug mit schwerer Bugkanone
    rohr('bugkanone', M, 8, [(276, 10), (270, 13.5), (222, 13.5), (218, 12.6), (200, 12.6), (198, 14.5), (189, 14.5), (187, 12.6), (156, 12.2), (154, 14), (146, 14), (144, 12), (120, 11.6), (118, 14), (111, 14), (109, 11), (81, 10.4)], spiegeln=False)
    for y in (258, 236, 206):
        schelle(f'bugschelle{y}', M, y, 8, 16, 7, spiegeln=False)
    belegen(b, [(5, 6, 8, 0.02), (12, 2, 8, 0), ((13, 17, 25), 6, 8, 0.02), (28, 11, 9, 0.03), (47, 6, 8, 0), ((56, 57, 64, 70), 5, 8, 0)], R.oben, R.unten)
    platte('waffenblock', voll(q([(724, 420), (744, 405), (764, 405), (764, 440), (736, 440)])), R.oben, 7, 10, art=DUNKEL, voll=True, spiegeln=False)
    platte('haubenrand', q([(748, 430), (736, 440), (712, 510), (704, 590), (716, 660), (740, 685), (744, 672), (722, 640), (716, 590), (722, 520), (750, 450)]), R.oben, 4, 8, art=DUNKEL, voll=True)
    # ---- Rücken
    platte('ruecken_v', voll([(M, 412), (500, 414), (497, 440), (500, 516), (M, 520)]), R.oben, 6, 9, art=DUNKEL, voll=True, spiegeln=False)
    belegen(b, [(58, 5, 8, 0)], R.oben)
    platte('ruecken', voll(q([(764, 906), (748, 908), (745, 960), (745, 1088), (764, 1090)])), R.oben, 11, 10, spiegeln=False)
    platte('ruecken_h', voll(q([(764, 1115), (750, 1120), (735, 1240), (735, 1330), (752, 1380), (764, 1380)])), R.oben, 6, 9, art=DUNKEL, voll=True, spiegeln=False)
    gitter('ruecken_g', [(503, 632), (521, 632), (522, 688), (502, 688)], lambda x, y: R.oben(M, y) + 7, 8, spiegeln=False)
    platte('heckblock', voll(q([(764, 1385), (745, 1385), (742, 1500), (752, 1524), (764, 1524)])), R.oben, 7, 9, spiegeln=False)
    gitter('heck_g', [(506, 770), (518, 770), (518, 818), (506, 818)], lambda x, y: R.oben(M, y) + 8, 9, rahmen=2, spiegeln=False)
    # ---- Bauch: Munitionsschacht der Bugkanone, Klappen, Leitungen
    platte('kiel', voll([(M, 236), (497, 250), (486, 320), (490, 392), (M, 410)]), R.unten, 6, 10, unten=True, spiegeln=False, leihe=(-225, 240))
    schlauch('schacht', [[(M - w, y, z), (M + w, y, z), (M + w * 0.7, y, z - h), (M - w * 0.7, y, z - h)] for y, w, z, h in ((420, 16, -48, 6), (440, 26, -50, 18), (560, 28, -52, 20), (610, 18, -50, 6))], fase=2, spiegeln=False, proj=False)
    platte('schachtdeckel', voll([(M, 446), (496, 448), (494, 552), (M, 556)]), lambda x, y: -71, 3, 6, unten=True, spiegeln=False, art=DUNKEL, proj=False)
    leitung('rohr1', 476, 470, 650, R.unten, 3.6, -4)
    klappe('fahrwerk_h', 388, 418, 668, 740, lambda x, y: podu(PX, y) - 1)
    # ---- Flanken
    fl = lambda x, y=0: 25
    belegen(b, [(46, 2, 7, 0), (38, 2, 7, 0), (63, 2, 7, 0)], fl, art=DUNKEL, voll=True)
    platte('flankenrahmen', q([(565, 920), (590, 895), (632, 900), (635, 1040), (600, 1070), (562, 1050)]), fl, 4, 7, art=DUNKEL, voll=True)
    gitter('flanken_g', q([(580, 936), (622, 918), (622, 1035), (582, 1046)]), lambda x, y: 28, 8)
    schlitz('licht1', (457, 547, R.oben(457, 547) + 3), (465, 558, R.oben(465, 558) + 3))
    schlitz('licht2', (483, 671, R.oben(483, 671) + 5), (483, 695, R.oben(483, 695) + 5))
    # ---- Flügel
    belegen(b, [(6, 7, 8, 0), (8, 6, 8, 0), (14, 9, 9, 0), (20, 11, 10, 0), (21, 7, 8, 0), (29, 6, 8, 0), (31, 6, 8, 0), (32, 8, 8, 0), (48, 11, 10, 0), (53, 6, 8, 0), (52, 2, 7, 0), (60, 9, 9, 0), (40, 13, 10, 0),
                ((41, 42, 43, 49), 7, 8, 0), (54, 8, 9, 0), (66, 6, 8, 0), (67, 4, 7, 0)], fo, fu)
    belegen(b, [(27, 3, 7, 0), (39, 5, 7, 0), (33, 2, 6, 0), ((34, 35), 3, 7, 0), (61, 3, 6, 0), (65, 2, 6, 0)], fo, fu, art=DUNKEL, voll=True)
    gitter('fluegel_g1', q([(104, 750), (132, 742), (162, 806), (134, 818)]), fo, 6)
    gitter('fluegel_g2', q([(138, 826), (164, 812), (186, 880), (174, 892)]), fo, 6)
    schlitz('licht3', (213, 337, fo(213) + 10), (225, 316, fo(225) + 10), 5)
    schlitz('licht4', (383, 636, fo(383) + 4), (390, 625, fo(390) + 4), 5)
    # ---- schwere Flügelkanonen
    z = fo(300) + 9
    rohr('kanone', 300, z, [(382, 13), (374, 16), (340, 16.5), (337, 14.6), (332, 14.6), (330, 17), (316, 18), (300, 17.6), (296, 16.4), (270, 16), (266, 15.4), (262, 15.4), (258, 14.4), (214, 14), (212, 14.6), (204, 14.6), (202, 13), (172, 12.4)])
    kissen('kanonenbett', q([(286, 520), (284, 640), (320, 760), (400, 760), (392, 640), (384, 520), (360, 480), (310, 480)]), lambda x, y: fo(300) - 3, lambda x, y: 11, rand=5)
    belegen(b, [((15, 23, 22), 12, 14, 0)], fo, fu)
    for y in (326, 350, 372):
        schelle(f'schelle{y}', 300, y, z, 20, 6)
    z2 = fo(400) + 11
    rohr('kanone2', 416, z2, [(438, 13), (430, 16), (396, 16.5), (393, 14.6), (388, 14.6), (386, 18), (358, 18.5), (354, 16), (306, 15.4), (304, 16), (297, 16), (295, 14.6), (270, 14)])
    kissen('kanonenbett2', q([(520, 640), (516, 760), (540, 830), (600, 830), (618, 750), (612, 640), (590, 600), (540, 600)]), lambda x, y: fo(400) - 2, lambda x, y: 13, rand=5)
    belegen(b, [((37, 36), 15, 15, 0), ((44, 45), 10, 12, 0)], lambda x, y: fo(400), lambda x, y: fu(400) + 9)
    for y in (376, 402, 426):
        schelle(f'schelle2_{y}', 416, y, z2, 20.5, 6)
    # ---- Triebwerke: je Seite zwei Düsen
    belegen(b, [(68, 5, 8, 0), (73, 6, 9, 0), (74, 9, 10, 0), (75, 6, 9, 0)], pod, podu)
    belegen(b, [(69, 8, 10, 0)], pod, podu, art=DUNKEL, voll=True)
    gitter('haube_g', q([(554, 1206), (580, 1206), (580, 1262), (554, 1262)]), lambda x, y: pod(PX, y) + 9, 5, rahmen=2)
    gitter('haube_g2', q([(530, 1400), (578, 1400), (574, 1436), (536, 1436)]), lambda x, y: 38, 4, rahmen=2.4)
    for i, x in enumerate((375, 430)):
        duese(f'duese{i}', x, 0, 27, 786, 833, 874, schaufeln=11)
    dach('finne', q([(460, 1262), (420, 1330), (370, 1445), (384, 1466), (416, 1476), (446, 1400), (490, 1290)]), [(*q([(462, 1280)])[0], 5), (*q([(430, 1370)])[0], 10), (*q([(398, 1450)])[0], 4)], lambda x, y: -2 - (400 - x) * 0.1, 1, 1, art=DUNKEL, voll=True)
    belegen(b, [(78, 2, 8, 0), (71, 2, 8, 0)], lambda x, y: 22, lambda x, y: -22, art=DUNKEL, voll=True)
    dach('dorn', q([(658, 1445), (664, 1530), (682, 1636), (690, 1620), (718, 1508), (690, 1500), (676, 1450)]), [(*q([(672, 1470)])[0], 14), (*q([(684, 1540)])[0], 10), (*q([(685, 1610)])[0], 3)], lambda x, y: 2, 1, 1)
