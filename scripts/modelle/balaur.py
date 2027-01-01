"""Balaur (schwerer Split-Jäger, 30,7 m): 3D-Modell nach src/assets/sprites/split-balaur-ki.webp. 1 Bildpunkt = 3,5 cm.

Unten hängt ein großer Munitionsschacht: Von der Seite gesehen ist der Balaur unten wuchtiger als oben.
"""
from teile import *  # noqa: F403

F = 3.3 / 3.47
KANZEL = 345
R = Rumpf([(226, 6, 14, 21, -5, 10, -18), (250, 16, 18, 34, -6, 14, -28), (290, 27, 24, 48, -6, 22, -38), (350, 38, 30, 58, -6, 30, -48), (430, 48, 36, 66, -6, 36, -58), (520, 56, 42, 90, -6, 44, -66), (600, 58, 42, 86, -6, 46, -68),
           (680, 54, 38, 78, -6, 42, -64), (760, 50, 36, 70, -4, 40, -58), (816, 46, 30, 58, 0, 34, -50)])
q = lambda pts: [((x + 60) / 2, (y + 110) / 2) for x, y in pts]
PX = 362


def pod(x, y=0):
    return float(np.interp(y, [640, 690, 720, 820], [22, 34, 40, 40])) - max(abs(x - PX) - 20, 0) * 0.6


def podu(x, y=0):
    return -pod(x, y) - 2


def fm(x, y=0):
    return 2 - (430 - x) * 0.09


def fd(x, y=0):
    return 30 - (430 - x) * 0.045


def fo(x, y=0):
    return fm(x) + fd(x)


def fu(x, y=0):
    return fm(x) - fd(x)


def biegung(y):
    """So weit rückt der Vorflügel nach außen: an der Spitze ganz, hinten gar nicht. Im Bild liegt er genau vor der äußeren Kanone."""
    t = min(max((272 - y) / 140, 0), 1)
    return 50 * t * t * (3 - 2 * t)


VORFLUEGEL = ('fluegel', 'platte_')


def hin(x, y):
    return (x - biegung(y), y) if x < 335 and y < 272 else (x, y)


def her(x, y):
    return (x + biegung(y), y) if x < 335 and y < 272 else (x, y)


def modell(nur=None):
    b = Blatt('balaur')
    bau.FORM.append((VORFLUEGEL, hin, her))
    R.bauen()
    o = lambda w, y, h=0: (w, R.oben(M - w, y) + h)
    kanzel('rumpf', [(288, [o(15, 288, 2), (11, 42), (6, 45)]), (310, [o(26, 310, 1), (19, 58), (9, 64)]), (360, [o(30, 360, 1), (21, 68), (10, 75)]), (400, [o(27, 400, 1), (19, 68), (9, 74)]), (424, [o(20, 424, 2), (15, 60), (8, 63)])],
           12, [(M, 368)], F, stark=1.35, breit=15, rahmen=DUNKEL)
    # ---- dunkles Gerüst: Tragarme mit den Vorflügeln, Geschützdeck, Triebwerksträger
    kissen('fluegel', q([(578, 24), (520, 32), (490, 57), (395, 192), (262, 390), (212, 450), (150, 525), (122, 700), (126, 790), (167, 860), (295, 860), (350, 858), (430, 912), (512, 955), (530, 1000), (562, 1058), (632, 1090), (650, 1150), (815, 1140), (840, 980), (850, 740),
                         (850, 610), (740, 640), (640, 660), (540, 590), (450, 500), (446, 330), (470, 160), (560, 130)]), fm, fd, rand=11, kante=0.7, seite=250)
    kissen('geschuetzdeck', [(232, 244), (250, 232), (270, 208), (276, 196), (304, 196), (312, 206), (334, 208), (342, 198), (366, 200), (371, 282), (430, 346), (460, 355), (460, 435), (400, 405), (350, 385), (300, 355), (236, 318)], lambda x, y: -8, lambda x, y: 12, rand=6, seite=180)
    # Innenwange: füllt den Vorflügel bis knapp vor die Schussbahn auf, mit eigener Platte und Kühlschlitzen
    kissen('innenwange', [(258, 76), (269, 84), (270, 196), (265, 236), (236, 262), (222, 240), (210, 190), (212, 140), (226, 100)], fm, lambda x, y: fd(x) - 2.5, rand=5, kante=0.8, proj=False)
    for u, f in (('', fo), ('_u', fu)):
        platte('wangenplatte' + u, [(247, 138), (265, 126), (266, 192), (260, 226), (246, 222), (240, 180)], f, 3, 9, unten=bool(u), leihe=(-52, 90))
    schlitz('wangenlicht', (256, 100, fo(256) + 1), (256, 114, fo(256) + 1), 4)
    kissen('huefte', q([(632, 1090), (640, 1160), (720, 1260), (860, 1300), (880, 1100), (780, 1060)]), lambda x, y: -4, lambda x, y: 30, rand=8, seite=110)
    schlauch('triebwerkskasten', [achteck(PX + 14, 632, 0, 22, 18), achteck(PX + 6, 680, 0, 34, 30), achteck(PX, 715, 0, 42, 38), achteck(PX, 826, 0, 42, 38)], fase=2.4, seite=130)
    kissen('steg', q([(730, 1300), (880, 1300), (880, 1600), (800, 1680), (760, 1600)]), lambda x, y: 0, lambda x, y: 28, rand=6, seite=90)
    # ---- Bug und Rücken
    platte('nase', voll(q([(964, 346), (932, 346), (928, 400), (930, 432), (964, 432)])), R.oben, 6, 10, art=DUNKEL, voll=True, spiegeln=False)
    platte('nase_u', voll([(M, 230), (497, 230), (488, 262), (486, 330), (M, 344)]), R.unten, 6, 11, unten=True, spiegeln=False, leihe=(-110, 240))
    platte('haubenrand', q([(935, 440), (915, 445), (872, 520), (860, 610), (876, 700), (920, 745), (926, 728), (896, 660), (890, 610), (900, 520), (932, 470)]), R.oben, 5, 9, art=DUNKEL, voll=True)
    belegen(b, [(28, 6, 9, 0), (19, 4, 9, 0), (63, 4, 8, 0)], R.oben, R.unten)
    platte('nacken', voll(q([(964, 768), (922, 770), (926, 846), (964, 848)])), R.oben, 7, 10, spiegeln=False)
    gitter('nacken_g', [(496, 446), (528, 446), (528, 474), (496, 474)], lambda x, y: R.oben(M, y) + 8, 6, spiegeln=False)
    platte('ruecken', voll(q([(964, 915), (882, 918), (886, 1030), (894, 1140), (908, 1190), (964, 1190)])), R.oben, 6, 11, art=DUNKEL, voll=True, spiegeln=False)
    platte('ruecken_i', voll(q([(964, 965), (944, 965), (940, 1130), (946, 1138), (964, 1138)])), R.oben, 11, 9, spiegeln=False)
    platte('ruecken_g0', voll(q([(964, 1196), (900, 1196), (906, 1240), (916, 1370), (964, 1370)])), R.oben, 4, 9, art=DUNKEL, voll=True, spiegeln=False)
    gitter('ruecken_g', [(486, 664), (538, 664), (536, 736), (488, 736)], lambda x, y: R.oben(M, y) + 5, 9, hoch=4, spiegeln=False)
    platte('heckblock', voll(q([(964, 1370), (900, 1372), (888, 1405), (900, 1445), (930, 1450), (964, 1450)])), R.oben, 9, 11, spiegeln=False)
    belegen(b, [(77, 5, 9, 0)], R.oben, None, art=DUNKEL, voll=True)
    belegen(b, [(81, 7, 9, 0), ((90, 97), 5, 9, 0), (104, 3, 8, 0), (119, 2, 8, 0)], R.oben, R.unten)
    # ---- Tragarme und Vorflügel
    belegen(b, [((0, 3), 5, 9, 0), ((1, 2), 9, 10, 0), (9, 8, 10, 0), (8, 4, 9, 0), ((22, 13, 14, 15), 11, 11, 0), ((16, 17, 23), 9, 10, 0), ((34, 35, 46, 47), 12, 11, 0), ((36, 37, 48), 13, 11, 0), (49, 14, 12, 0), ((50, 60), 13, 11, 0),
                (61, 14, 12, 0), ((45, 54, 55, 56), 10, 11, 0), (70, 15, 11, 0), (80, 16, 13, 0), ((84, 85), 11, 10, 0), (64, 5, 12, 0), (44, 2, 9, 0), (68, 3, 8, 0)], fo, fu)
    belegen(b, [((75, 76), 18, 12, 0), ((30, 31), 4, 8, 0), (32, 6, 8, 0), (53, 5, 9, 0), (57, 6, 9, 0), (67, 5, 8, 0), (69, 4, 8, 0), (59, 3, 8, 0), (65, 3, 8, 0), (66, 5, 8, 0), (78, 3, 8, 0), (79, 6, 8, 0)], fo, fu, art=DUNKEL, voll=True)
    for x, y in ((399, 461), (194, 363)):  # Hebeösen
        drehteil(f'oese{x}', (x, y, fo(x) + 12), (x, y - 0.01, fo(x) + 21), [(0, 8), (0.5, 8), (0.6, 6.5), (1, 6.5)], seiten=14, proj=False)
    schlitz('licht1', (443, 362, 16.2), (453, 350, 16.2))
    schlitz('licht2', (240, 478, fo(240) + 4), (240, 497, fo(240) + 4))
    schlitz('licht3', (427, 550, fo(427) + 12), (427, 580, fo(427) + 12), 4)
    schlitz('licht4', (398, 672, 34), (398, 690, 34))
    schlitz('licht5', (419, 828, 28), (419, 855, 28))
    belegen(b, [(39, 4, 8, 0), (40, 6, 8, 0), (51, 5, 8, 0), (38, 3, 8, 0)], lambda x, y: 6, lambda x, y: -20, art=DUNKEL, voll=True)
    gitter('deck_g', q([(818, 590), (858, 604), (858, 655), (816, 655)]), lambda x, y: 12, 5)
    # ---- vier Kanonen mit Rückstoßfedern
    for i, (x, y0, z, deckel) in enumerate(((290, 140, 14, 25), (355, 144, 12, 26))):
        rohr(f'kanone{i}', x, z, [(330, 8), (326, 10.5), (290, 10.5), (288, 8.4), (208, 8.4), (206, 12), (194, 12), (192, 10.8), (152, 10.4), (y0, 8.6)])
        feder(f'feder{i}', (x, 284, z), (x, 209, z), 9.8, 1.9, 13, proj=False)
        schelle(f'schelle{i}a', x, 288, z, 15, 8)
        schelle(f'schelle{i}b', x, 200, z, 13.5, 5)
        belegen(b, [(deckel, 8, 20, 0)], lambda x_, y_, z=z: z + 8, None, art=DUNKEL, voll=True)
        kissen(f'lafette{i}', [(x - 15, 284), (x - 17, 330), (x - 13, 356), (x + 13, 356), (x + 17, 330), (x + 15, 284)], lambda x_, y_: 0, lambda x_, y_: 13, rand=3, proj=False)
    # ---- Bauch: großer Munitionsschacht mit Zuführungen zu den Kanonen
    schlauch('schacht', [[(M - w, y, -44), (M + w, y, -44), (M + w, y, -44 - h * 0.6), (M + w * 0.72, y, -44 - h), (M - w * 0.72, y, -44 - h), (M - w, y, -44 - h * 0.6)] for y, w, h in ((400, 30, 14), (436, 46, 42), (470, 50, 54), (640, 50, 56), (690, 40, 40), (726, 26, 16))],
             fase=3, spiegeln=False, proj=False)
    platte('schachtplatte', voll([(M, 462), (484, 464), (480, 540), (M, 540)]), lambda x, y: -100, 4, 8, unten=True, spiegeln=False, leihe=(-110, 0))
    platte('schachtplatte2', voll([(M, 546), (480, 546), (480, 634), (M, 636)]), lambda x, y: -100, 4, 8, unten=True, spiegeln=False, leihe=(-110, 0))
    platte('schachtnase', voll([(M, 412), (488, 416), (480, 440), (484, 458), (M, 458)]), lambda x, y: float(np.interp(y, [400, 436, 470], [-60, -88, -99])), 3, 8, unten=True, spiegeln=False, art=DUNKEL, proj=False)
    for k, y in enumerate((490, 590)):
        leiste(f'schachtrippe{k}', (456, y, -52), (460, y, -84), 10, 6, art=DUNKEL)
    kissen('zufuehrung', [(470, 440), (440, 452), (360, 372), (344, 330), (364, 322), (384, 352), (452, 420)], lambda x, y: -34, lambda x, y: 9, rand=4, proj=False)
    klappe('fahrwerk_h', 345, 379, 720, 800, lambda x, y: podu(PX, y) - 1)
    klappe('fahrwerk_v', 168, 200, 400, 460, lambda x, y: fu(184) - 6)
    leitung('rohr', 440, 540, 700, lambda x, y: -34, 4, -6)
    # ---- Triebwerke: Haupttriebwerk und zwei kleine
    belegen(b, [(107, 9, 11, 0), (100, 5, 9, 0), ((105, 106), 4, 9, 0), ((108, 109), 5, 9, 0)], pod, podu, art=DUNKEL, voll=True)
    belegen(b, [(114, 2, 9, 0), (99, 2, 9, 0), (93, 1, 8, 0)], lambda x, y: 18, lambda x, y: -20)
    belegen(b, [((121, 122), 3, 9, 0), ((124, 123), 3, 9, 0)], lambda x, y: 36, lambda x, y: -38, art=DUNKEL, voll=True)
    gitter('haube_g', [(345, 789), (378, 789), (376, 812), (347, 812)], lambda x, y: 41, 5, laengs=True)
    duese('duese', PX, 0, 36, 822, 876, 920)
    schlauch('haupttraeger', [achteck(M, 780, 0, 52, 46), achteck(M, 812, 0, 60, 54), achteck(M, 842, 0, 58, 54)], spiegeln=False, fase=2.4, seite=70)
    platte('hauptring', voll(q([(964, 1535), (905, 1540), (880, 1580), (885, 1605), (964, 1580)])), lambda x, y: 55 - abs(x - M) * 0.45, 6, 10, spiegeln=False)
    duese('hauptduese', M, 0, 59, 826, 880, 950, schaufeln=18, spiegeln=False)
    dach('seitenblech', q([(782, 1400), (828, 1450), (824, 1560), (820, 1700), (802, 1700), (808, 1600), (806, 1490), (770, 1430)]), [(*q([(800, 1440)])[0], 16), (*q([(815, 1540)])[0], 22), (*q([(812, 1690)])[0], 8)], lambda x, y: 0, 1, 1, art=DUNKEL, voll=True)
