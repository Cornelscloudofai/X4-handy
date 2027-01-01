"""Cobra (Split-Fregatte, 147,7 m): 3D-Modell nach src/assets/sprites/split-cobra-ki.webp. 1 Bildpunkt = 16,5 cm.

Anders als die Dragon ist die Cobra oben höher als unten: Brücke im Kopf, Landeplatz mit Leitstand und Mast. Unten flach mit großer Ladeluke,
Kühlern und Sensoren. Vier leere Turmsockel, die hinteren stehen weiter außen und schießen an den vorderen vorbei.
Der Landeplatz ist 31 m lang und 22 m breit: Ein Jaguar (25,9 m lang, 16,1 m breit) hat rundum fast 3 m Platz.
"""
import haut
from teile import *  # noqa: F403

haut.FEIN = 2.2
F = 3.3 / 16.48
MT = meter(F)
KANZEL = 300
SOCKEL = [(434, 510, 59), (394, 728, 60)]
DECK = 58  # Höhe des Landeplatzes
R = Rumpf([(330, 30, 20, 34, -6, 24, -34), (360, 34, 24, 44, -6, 30, -40), (410, 40, 32, 64, -6, 42, -46), (480, 46, 48, 92, -6, 58, -50), (560, 50, 60, 100, -6, 68, -52),
           (740, 50, 62, 98, -6, 68, -52), (800, 46, 56, 86, -4, 60, -46), (836, 40, 46, 74, -2, 50, -38)])
SO, SU = ([62, 140, 200, 300, 400, 500, 600, 700, 860], [3, 12, 20, 28, 36, 42, 44, 42, 22]), ([62, 140, 200, 300, 400, 500, 600, 700, 860], [3, 9, 14, 22, 28, 32, 34, 32, 14])
ST = [(62, 463.5, 460), (100, 464, 448), (140, 464, 435), (185, 463, 424), (203, 460, 429), (240, 450, 416), (270, 447, 406), (300, 440, 407), (330, 434, 395), (360, 428, 389), (400, 429, 375), (430, 430, 362), (465, 429, 349), (500, 420, 320),
      (540, 412, 287), (585, 411, 252), (650, 410, 258)]


def fo(x, y):
    return float(np.interp(y, *SO)) - max(450 - x, 0) * 0.18


def fu(x, y):
    return -float(np.interp(y, *SU)) - max(450 - x, 0) * -0.045


def modell():
    bau.UNTERBILD[0] = False
    o = R.oben
    R.bauen()
    # ---- Kopf mit Brücke
    BD = 33
    schlauch('kopf', [[(M - w * 0.6, y, zu), (M + w * 0.6, y, zu), (M + w, y, 0), (M + w, y, zo - 8), (M + w * 0.86, y, zo), (M - w * 0.86, y, zo), (M - w, y, zo - 8), (M - w, y, 0)] for y, w, zo, zu in ((238, 16, 26, -16), (252, 20, 34, -24), (290, 28, 42, -32), (330, 28, 43, -36), (356, 24, 40, -36))],
             fase=1.8, spiegeln=False, seite=22)
    kanzel('kopf', [(252, [(11, 36), (7, 40), (4, 42)]), (270, [(17, 40), (11, 50), (6, 54)]), (296, [(22, 42), (15, 56), (7, 61)]), (324, [(21, 43), (14, 56), (7, 60)]), (346, [(13, 43), (9, 50), (5, 52)])], BD, [], F, stark=4.0, wanne=0.92)
    for x in (M - 6, M + 6):
        fahrer(x, 277, BD, F)
        pult(x, 277, BD, F, 8)
    for s in (-1, 1):
        fahrer(M + s * 13.5, 304, BD, F)
        pult(M + s * 13.5, 304, BD, F, 8)
    trommel('podest', M, 326, BD, [(MT(1.5), 0), (MT(1.5), 2), (MT(1.3), 2.4)], seiten=16, spiegeln=False, proj=False)
    fahrer(M, 326, BD + 2.4, F, knueppel=False)
    trommel('tisch', M, 304, BD, [(MT(0.3), 0), (MT(0.3), 4), (MT(0.75), 5), (MT(0.75), 5.8)], seiten=16, spiegeln=False, proj=False)
    trommel('karte', M, 304, BD + 5.9, [(MT(0.66), 0), (MT(0.66), 0.3)], seiten=16, art=2.0, spiegeln=False, proj=False)
    figur(M + 1, 313.5, BD, F, blick=180 - 180, arme='pult')
    for y0, y1, w, z in ((262, 290, 14.6, 39.5), (296, 334, 19, 40.5)):
        leiste(f'sims{y0}', (M - w + 2.5, y0, z), (M - w, y1, z), 0.9, 0.9, art=2.5, fase=0)
    schlauch('boden_hell', [[(M - w, y, BD + 0.1), (M + w, y, BD + 0.1), (M + w, y, BD + 0.5), (M - w, y, BD + 0.5)] for y, w in ((268, 2.5), (290, 4), (320, 4.5), (340, 4))], art=HELL, fase=0, spiegeln=False, proj=False)
    for x in (M - 5, M + 5):
        leiste(f'wandbild{x}', (x - 2.4, 340, BD + 8.5), (x + 2.4, 340, BD + 8.5), 6, 0.6, art=1.8, fase=0, spiegeln=False)
    platte('stirn', voll([(M, 243), (502, 245), (496, 256), (504, 262), (M, 262)]), lambda x, y: 35, 3, 7, art=DUNKEL, voll=True, spiegeln=False)
    leiste('stirnlicht', (507, 267.5, 52), (517, 267.5, 52), 2.2, 1.4, art=2.2, fase=0, spiegeln=False)
    leiste('nackenlicht', (506, 351, 44), (518, 351, 44), 3.4, 2, art=2.2, spiegeln=False)
    platte('wange', [(497, 246), (484, 278), (481, 306), (486, 338), (497, 352), (490, 330), (487, 304), (491, 276), (500, 256)], lambda x, y: 38, 4, 9, art=DUNKEL, voll=True)
    fensterband('kopffenster', (484.6, 292, 18), (484.4, 334, 19), 7, 3.0, 2.2)
    leiter('kopfleiter', (489, 350, 26), (489.2, 350, 42), F)
    # ---- Buggeschütz: langes Rohr mit Kühlmantel
    rohr('haupt', M, 14, [(262, 14), (242, 17), (212, 17), (205, 13), (172, 12), (170, 14.6), (150, 14.6), (148, 12), (112, 12), (106, 8.4), (54, 7.0), (53, 8), (46, 8)], spiegeln=False, seiten=28)
    for s in (-1, 1):
        drehteil(f'rueckholer{s}', (M + s * 9, 244, 24), (M + s * 9, 206, 24), [(0, 3), (0.05, 3.8), (0.7, 3.8), (0.72, 2.4), (1, 2.4)], seiten=12, rund=(M + s * 9, 24), spiegeln=False)
    leiste('hauptglut', (M, 178, 26.6), (M, 226, 31), 3.4, 1.6, art=1.9, fase=0, spiegeln=False)
    leiste('hauptglut2', (M, 120, 26.4), (M, 142, 26.4), 3.0, 1.4, art=2.0, fase=0, spiegeln=False)
    for y, r in ((236, 19), (161, 16.4)):
        schelle(f'hschelle{y}', M, y, 14, r, 5, spiegeln=False)
    leiste('halter_h', (M, 250, -4), (M, 196, 0), 9, 8, art=DUNKEL, spiegeln=False)
    # ---- zwei kleine Geschütze am Ausleger
    rohr('neben', 474, 6, [(292, 4), (246, 4), (244, 9.5), (236, 10.5), (230, 9.4), (198, 9.4), (194, 6), (190, 4.6), (156, 4.4), (155, 4)])
    schelle('nschelle', 474, 226, 6, 11, 4)
    leiste('nhalter', (474, 222, 0), (452, 226, 2), 7, 6, art=DUNKEL)
    leiste('nhalter2', (474, 246, 0), (490, 262, 0), 6, 6, art=DUNKEL)
    leiste('nlicht', (474, 204, 15.6), (474, 222, 15.6), 2, 1.2, art=2.0, fase=0)
    # ---- Fachwerk zwischen Kopf und Flügeln
    for k, (a, c) in enumerate((((448, 274), (472, 292)), ((444, 286), (472, 310)), ((430, 350), (472, 316)), ((446, 334), (470, 366)))):
        leiste(f'fachwerk{k}', (*a, fo(*a) - 6), (*c, 15), 5, 6, art=DUNKEL, fase=0.6)
        leiste(f'fachwerku{k}', (*a, fu(*a) + 4), (*c, -16), 5, 6, art=DUNKEL, fase=0.6)
    leiste('laengstraeger', (471, 244, 14), (471, 336, 18), 6, 8, art=DUNKEL, fase=0.6)
    kissen('zwischendeck', [(480, 338), (448, 330), (428, 356), (420, 420), (404, 500), (404, 700), (420, 780), (470, 780), (486, 420)], lambda x, y: -2, lambda x, y: 17, rand=5, kante=0.8)
    for k, (x, y0, y1, r) in enumerate(((444, 392, 344, 5.5), (456, 396, 356, 6.5), (466, 392, 364, 4))):  # Aggregate im Fachwerk
        drehteil(f'aggregat{k}', (x, y0, 18), (x, y1, 18), [(0, r * 0.8), (0.05, r), (0.3, r), (0.32, r * 1.2), (0.42, r * 1.2), (0.44, r), (0.9, r), (1, r * 0.6)], seiten=16, rund=(x, 18))
    # ---- Flügel mit langen Spornen
    ringe = []
    for y, xi, xa in ST:
        m = (xi + xa) / 2
        a, i = xa + min(2.0, (xi - xa) * 0.2), xi - min(1.5, (xi - xa) * 0.1)
        ringe.append([(i, y, fu(i, y) + 2), (i, y, fo(i, y) - 2), (m, y, fo(m, y)), (a + 1, y, fo(a, y) - 1), (a, y, (fo(a, y) + fu(a, y)) / 2), (a + 1, y, fu(a, y) + 1), (m, y, fu(m, y))])
    schlauch('fluegel', ringe, fase=1.6, seite=120)
    kissen('fluegel_h', [(411, 640), (300, 652), (276, 656), (314, 732), (310, 740), (350, 852), (356, 846), (372, 800), (392, 780), (411, 760)], lambda x, y: (fo(x, y) + fu(x, y)) / 2 - 2, lambda x, y: (fo(x, y) - fu(x, y)) / 2 - 6, rand=7, kante=0.7, seite=120)
    b = Blatt('cobra')
    rot = [([(459.5, 64), (462.5, 70), (463, 110), (446, 138), (443, 133)], 3, 7, 0), ([(437, 216), (441, 217), (448, 236), (446, 240), (431, 250), (433, 232)], 5, 8, 0),
           ([(431, 252), (448, 243), (449, 258), (446, 278), (438, 302), (433, 335), (393, 353), (398, 330), (411, 306), (424, 273)], 6, 8, 0.02),
           ([(393, 455), (396, 500), (394, 537), (352, 571), (326, 600), (325, 627), (306, 633), (290, 630), (302, 612), (305, 592), (319, 563), (333, 553), (345, 525), (370, 490)], 7, 9, 0.01),
           ([(410, 667), (408, 695), (397, 720), (394, 735), (378, 775), (372, 768), (361, 700), (390, 672)], 6, 9, 0.02), ([(385, 364), (388, 378), (380, 386), (379, 381)], 3, 7, 0)]
    belegen(b, rot, fo)
    grau = [([(443, 136), (423, 184), (427, 198), (433, 186), (443, 152), (447, 141)], 3, 7, 0), ([(457, 128), (463, 118), (464, 194), (458, 198)], 3, 7, 0), ([(420, 228), (433, 225), (430, 247), (412, 245)], 3, 7, 0),
            ([(411, 248), (429, 249), (425, 268), (411, 306), (406, 300), (408, 292), (403, 270)], 3, 7, 0), ([(412, 358), (424, 354), (429, 360), (428, 400), (398, 440), (390, 433), (400, 385)], 6, 8, 0.03),
            ([(417, 416), (429, 419), (430, 465), (425, 467), (398, 442)], 7, 8, 0.03), ([(375, 385), (395, 402), (390, 433), (358, 428), (369, 412)], 3, 7, 0), ([(388, 435), (396, 443), (388, 462), (372, 474), (361, 480), (356, 462), (372, 444)], 5, 8, 0.03),
            ([(350, 463), (357, 478), (343, 497), (327, 488)], 3, 7, 0), ([(398, 446), (419, 465), (422, 478), (403, 505), (397, 480)], 5, 8, 0), ([(340, 507), (337, 522), (341, 535), (331, 552), (292, 562), (310, 540), (332, 515)], 5, 8, 0.02),
            ([(320, 498), (335, 500), (332, 511), (298, 545), (268, 566), (262, 569), (284, 540)], 2, 7, 0), ([(270, 570), (319, 562), (305, 590), (302, 611), (277, 640), (272, 628), (270, 585)], 6, 8, 0.02),
            ([(395, 548), (402, 575), (410, 612), (388, 632), (366, 624), (361, 566)], 6, 8, 0.02), ([(396, 521), (421, 545), (408, 575), (398, 548)], 4, 7, 0), ([(371, 650), (388, 640), (390, 671), (372, 686)], 3, 7, 0),
            ([(391, 634), (410, 617), (411, 665), (391, 671)], 5, 7, 0), ([(361, 702), (366, 740), (373, 782), (366, 810), (350, 838), (313, 740), (322, 728)], 6, 9, 0.03)]
    belegen(b, grau, fo, art=DUNKEL, voll=True)
    belegen(b, [([(249, 585), (258, 578), (262, 600), (264, 648), (256, 650)], 2, 8, 0)], fo, fu)
    gitter('wabe', [(346, 580), (362, 568), (362, 624), (328, 624)], lambda x, y: fo(x, y) + 1, 8, 3, 2.4)
    for n, x0, y0, x1, y1, h in (('1', 400, 322, 398, 334, 5), ('2', 398, 378, 394, 389, 6), ('3', 366, 434, 362, 443, 5), ('4', 303, 646, 320, 646, 4), ('5', 314, 692, 322, 712, 3), ('6', 367, 674, 367, 686, 6), ('7', 406, 505, 406, 514, 6)):
        schlitz('flicht' + n, (x0, y0, fo(x0, y0) + h), (x1, y1, fo(x1, y1) + h), 3.4, 2.0)
    leiste('spant1', (276, 657, fo(276, 657) - 2), (314, 730, fo(314, 730) - 2), 6, 9, art=DUNKEL, fase=0.6)
    leiste('spant2', (300, 674, fo(300, 674) + 1), (366, 640, fo(366, 640) + 1), 6, 7, art=DUNKEL, fase=0.6)
    leiste('spant3', (320, 724, fo(320, 724) + 1), (360, 694, fo(360, 694) + 1), 5, 6, art=DUNKEL, fase=0.6)
    for k in range(4):
        drehteil(f'kapsel{k}', (326 + k * 8, 702 - k * 4, fo(330, 690) - 1), (324 + k * 8, 676 - k * 4, fo(330, 690) - 1), [(0, 2.4), (0.1, 3.4), (0.6, 3.4), (0.64, 2.6), (1, 2.2)], seiten=12, rund=(326 + k * 8, fo(330, 690) - 1))
    gelaender('fluegel_g', [(400, 446, fo(400, 446) + 6), (420, 466, fo(420, 466) + 8)], F)
    for y0, y1, x in ((372, 398, 430.5), (420, 462, 431.5)):
        fensterband(f'fluegelfenster{y0}', (x, y0, 14), (x, y1, 16), 6, 2.8, 2.0)
    # ---- Mittelrücken: Technikkästen, Leitungen
    schlauch('ruecken', [[(M - w, y, 26), (M + w, y, 26), (M + w * 0.9, y, z), (M - w * 0.9, y, z)] for y, w, z in ((358, 11, 46), (372, 13, 49), (460, 13, 53), (462, 15, 55), (524, 15, 57), (526, 13, 55), (543, 13, 55))], fase=1.2, spiegeln=False, seite=10)
    r = lambda x, y: float(np.interp(y, [372, 460, 462, 524, 526, 586], [49, 53, 55, 57, 55, 56]))
    platte('rkasten1', voll([(M, 373), (501, 373), (501, 384), (M, 384)]), r, 3, 6, spiegeln=False)
    platte('rkasten2', voll([(M, 422), (501, 422), (501, 429), (M, 429)]), r, 2, 6, spiegeln=False)
    for n, y0, y1, w, k in (('a', 386, 420, 6, 9), ('b', 430, 446, 6, 4)):
        gitter('rgitter_' + n, [(M - w, y0), (M + w, y0), (M + w, y1), (M - w, y1)], lambda x, y: r(x, y) + 1, k, 3, 2.2, spiegeln=False)
    leiste('rgitter_glut', (M, 432, 54.2), (M, 444, 54.6), 10, 0.8, art=1.65, fase=0, spiegeln=False)
    platte('rkreuz_grund', voll([(M, 468), (502, 468), (502, 516), (M, 516)]), r, 1, 5, spiegeln=False)
    for k, y in enumerate(range(470, 518, 9)):
        leiste(f'rkreuz{k}', (501.5, y, r(0, y) + 2.4), (522.5, y, r(0, y) + 2.4), 2, 2, art=DUNKEL, spiegeln=False)
    for x in (501.5, 508.5, 515.5, 522.5):
        leiste(f'rkreuzl{x}', (x, 468, r(0, 468) + 3), (x, 516, r(0, 516) + 3), 2, 2, art=DUNKEL, spiegeln=False)
    for y, z in ((380, 53.5), (534, 57.5)):
        schlitz(f'rlicht{y}', (M - 7, y, z), (M + 7, y, z), 3, 2.1, spiegeln=False)
    leiste('schiene', (487, 482, 50), (487, 540, 53), 5, 7, art=DUNKEL, fase=0.6)
    for n, x, y0, y1, rr, z in (('o', 488, 452, 410, 5.4, 46), ('r', 470, 540, 474, 6.0, 50), ('v', 447, 462, 398, 6.6, 36), ('s', 420, 656, 602, 5.4, 44)):
        drehteil('flasche_' + n, (x, y0, z), (x, y1, z), [(0, rr * 0.5), (0.05, rr * 0.8), (0.12, rr), (0.46, rr), (0.47, rr * 0.86), (0.53, rr * 0.86), (0.54, rr), (0.88, rr), (0.95, rr * 0.8), (1, rr * 0.5)], seiten=18, rund=(x, z))
    belegen(b, [([(474, 338), (492, 354), (492, 398), (484, 408), (477, 404), (473, 372)], 7, 8, 0), ([(471, 412), (475, 440), (475, 480), (443, 480)], 5, 8, 0)], o)
    schlitz('leitungslicht', (432, 556, 46), (432, 576, 47), 3, 1.9, tief=30)
    luke('luke1', 480, 440, o, F)
    luke('luke2', 456, 760, o, F)
    # ---- Turmsockel
    kissen('plattform_v', [(404, 486), (450, 478), (464, 500), (464, 542), (440, 562), (420, 558), (406, 540)], lambda x, y: 32, lambda x, y: 20, rand=5, kante=0.8, proj=False)
    kissen('plattform_h', [(364, 706), (384, 692), (412, 692), (430, 702), (430, 752), (408, 762), (378, 758), (364, 744)], lambda x, y: 33, lambda x, y: 20, rand=5, kante=0.8, proj=False)
    platte('kasten_d', [(429, 692), (441, 692), (441, 750), (429, 750)], lambda x, y: 50, 4, 30, art=DUNKEL, proj=False)
    for k, y in enumerate((704, 720, 736)):
        leiste(f'kastengriff{k}', (432, y, 54.4), (438, y, 54.4), 2.2, 1.2, art=ROT if k == 1 else DUNKEL, fase=0)
    for x, y, z in SOCKEL:
        turmsockel(x, y, z, 20)
        for k, (a, c) in enumerate((((-26, -10), (-26, 10)), ((25, -10), (25, 10)))):  # Munitionskästen links und rechts vom Sockel
            leiste(f'munition{k}', (x + a[0], y + a[1], 53), (x + c[0], y + c[1], 53), 6, 8, art=DUNKEL, fase=0.8)
            leiste(f'munitionsgriff{k}', (x + a[0], y - 4, 57.4), (x + a[0], y + 4, 57.4), 2, 1, art=ROT, fase=0)
    figur(452, 538, 52, F, blick=30, arme='pult')
    # ---- Technikkästen neben dem Landeplatz
    # Die Kästen sind gegenüber dem Bild nach außen gerückt, damit das Deck breiter sein kann (w)
    for n, p, z, w in (('a', [(417, 591), (439, 591), (439, 640), (431, 644), (417, 656)], 52, 10), ('b', [(417, 659), (440, 657), (440, 678), (417, 680)], 52, 4), ('c', [(411, 764), (441, 764), (441, 794), (411, 794)], 46, 0)):
        platte('kasten_' + n, p, lambda x, y, z=z: z, 4, 22, art=DUNKEL, voll=True, leihe=(w, 0))
    gitter('kasten_ag', [(423, 604), (433, 604), (433, 640), (423, 640)], lambda x, y: 56, 9, 2.6, 2)
    gitter('kasten_cg', [(418, 772), (436, 772), (436, 789), (418, 789)], lambda x, y: 50, 7, 2.6, 2)
    schlitz('kasten_cl', (421, 768, 51), (435, 768, 51), 3, 2.1)
    for x, y in ((428, 583), (428, 652)):
        trommel(f'gelenk{y}', x, y, 48, [(5.5, 0), (5.5, 10), (4.4, 11), (2, 11), (2, 9)], seiten=18, proj=False)
    # ---- Landeplatz: Deck, Rahmen, Lichter, Haltekrallen, Einweiser
    Y0, Y1, W = 548, 738, 66  # vorn, hinten, halbe Breite
    X = M - W
    deck = voll([(M, Y0), (X + 16, Y0), (X, Y0 + 18), (X, Y1 - 18), (X + 16, Y1), (M, Y1)])
    platte('deck', deck, lambda x, y: DECK, 0, 14, art=DUNKEL, proj=False, spiegeln=False, fase=0.8)
    strich = lambda n, a, c, b=1.3, art=HELL, **kw: leiste(n, (*a, DECK + 0.25), (*c, DECK + 0.25), b, 0.7, art=art, fase=0, **kw)
    for n, x0, x1 in (('a', 3.5, 15.5),):  # Landekufen-Felder in der Mitte
        platte('landefeld', [(M - x0, 604), (M - x1 + 4, 604), (M - x1, 612), (M - x1, 676), (M - x1 + 4, 684), (M - x0, 684)], lambda x, y: DECK, 0.7, 1.6, proj=False, fase=0.3)
    innen = [(M, Y0 + 13), (X + 20, Y0 + 13), (X + 12, Y0 + 22), (X + 12, Y1 - 22), (X + 20, Y1 - 13), (M, Y1 - 13)]
    for k, (a, c) in enumerate(zip(innen[:-1], innen[1:])):
        strich(f'decklinie{k}', a, c)
    for k in range(5):  # Warnstreifen an den Seiten, Pfeile zum Aufsetzpunkt
        for y in (Y0 + 42, Y1 - 62):
            strich(f'warnung{k}{y}', (X + 15, y + k * 5), (X + 21, y - 4 + k * 5), 1.8)
    for k, y in enumerate((577, 586)):
        strich(f'pfeil{k}', (M - 9, y - 6), (M - 0.4, y), 2.2)
        strich(f'pfeilh{k}', (M - 9, 711 - k * 9 + 6), (M - 0.4, 711 - k * 9), 2.2)
    rand = [(M, Y0 - 2), (X + 15, Y0 - 2), (X - 2, Y0 + 17), (X - 2, Y1 - 17), (X + 15, Y1 + 2), (M, Y1 + 2)]
    for k, (a, c) in enumerate(zip(rand[:-1], rand[1:])):
        leiste(f'deckrand{k}', (*a, DECK - 3), (*c, DECK - 3), 6, 9, art=DUNKEL, fase=0.8)
    for k, y in enumerate((590, 640, 690)):  # Träger unter dem überstehenden Rand
        leiste(f'decktraeger{k}', (X - 1, y, DECK - 10), (X + 26, y, DECK - 24), 6, 8, art=DUNKEL, fase=0.6)
    for k in range(13):  # Lampen am Rand
        leiste(f'decklampe{k}', (X + 3.5, Y0 + 24 + k * 12, DECK + 0.8), (X + 3.5, Y0 + 27 + k * 12, DECK + 0.8), 1.6, 1.0, art=2.5, fase=0)
    for k in range(7):
        for y in (Y0 + 3.5, Y1 - 3.5):
            leiste(f'decklampeq{k}{y:.0f}', (467 + k * 6.2, y, DECK + 0.8), (470 + k * 6.2, y, DECK + 0.8), 1.4, 1.0, art=2.2, fase=0)
    schlitz('decklicht2', (X + 12, Y0 + 7, DECK + 1), (X + 6, Y0 + 13, DECK + 1), 2.6, 2.1)
    schlitz('decklicht3', (X + 6, Y1 - 13, DECK + 1), (X + 12, Y1 - 7, DECK + 1), 2.6, 2.1)
    for y in (606, 682):  # Haltekrallen für das gelandete Schiff
        leiste(f'kralle{y}', (X + 6, y, DECK + 1.2), (X + 22, y, DECK + 1.2), 5, 2.2, art=DUNKEL)
        leiste(f'krallef{y}', (X + 23, y, DECK + 1.6), (X + 30, y, DECK + 3.2), 3, 1.6, art=ROT)
    gelaender('deck_g1', [(X - 2, 618, DECK + 1.5), (X - 2, 646, DECK + 1.5)], F)
    gelaender('deck_g2', [(X + 14, Y1 + 3, DECK + 1.5), (X - 1.5, Y1 - 15, DECK + 1.5), (X - 2, Y1 - 34, DECK + 1.5)], F)
    for x in (478, 546):
        figur(x, Y0 + 13, DECK, F, blick=180, arme='winken', stab=True)
    figur(X + 6, 662, DECK, F, blick=-80)
    leiter('deckleiter', (X - 4.5, 606, 40), (X - 4.3, 606, DECK), F)
    # ---- Leitstand hinter dem Landeplatz, mit Mast und Schüssel
    LS = lambda y, w, z0, z1, n=0: [(M - w, y, z0), (M + w, y, z0), (M + w * 0.94, y + n, z1), (M - w * 0.94, y + n, z1)]
    schlauch('leitstand', [LS(741, 19, 44, 66), LS(744, 21, 44, 70), LS(760, 21, 44, 72), LS(764, 19, 44, 68)], fase=1.4, spiegeln=False, seite=20)
    schlauch('leitglas', [[(M - 18, 740.2, 60), (M + 18, 740.2, 60), (M + 18, 742.4, 68), (M - 18, 742.4, 68)], [(M - 18, 741.4, 60), (M + 18, 741.4, 60), (M + 18, 743.6, 68), (M - 18, 743.6, 68)]], art=1.95, fase=0, spiegeln=False, proj=False)
    for x in np.linspace(M - 18, M + 18, 7):
        leiste(f'leitsprosse{x:.0f}', (x, 739.8, 59.5), (x, 742.2, 69), 1.1, 1.1, art=DUNKEL, fase=0, spiegeln=False)
    leiste('leitdach', (M - 20, 742, 72.6), (M + 20, 742, 72.6), 8, 2.4, art=ROT, spiegeln=False)
    mast('mast', M + 10, 756, 71, MT(9), F, spiegeln=False)
    drehteil('schuessel', (M - 10, 757, 80), (M - 10, 750, 84), [(0, 1), (0.3, 3), (0.62, 6.4), (1, 8.4), (0.98, 7.6), (0.66, 5.6), (0.4, 2.4), (0.38, 0.4)], seiten=22, spiegeln=False, proj=False)
    leiste('schuesselfuss', (M - 10, 757, 71), (M - 10, 757.1, 80), 2.6, 2.6, art=DUNKEL, spiegeln=False)
    leiste('schuesselhorn', (M - 10, 755, 81.5), (M - 10, 747, 86), 0.8, 0.8, art=DUNKEL, fase=0, spiegeln=False)
    gelaender('leitstand_g', [(M - 19, 763, 71), (M + 19, 763, 71)], F, spiegeln=False)
    # ---- Heck: drei Triebwerke
    kissen('traeger', [(408, 790), (446, 790), (466, 800), (470, 860), (456, 840), (400, 840), (390, 885), (378, 880), (372, 852), (390, 806)], lambda x, y: 2, lambda x, y: 30, rand=6, kante=0.7, seite=70)
    platte('kasten_h', [(411, 796), (440, 796), (440, 817), (412, 818)], lambda x, y: 38, 5, 10)
    schlitz('kasten_hl', (419, 810, 44), (434, 810, 44), 3.4, 2.1)
    belegen(b, [([(408, 797), (376, 846), (370, 855), (385, 841), (414, 821), (410, 814)], 5, 9, 0), ([(371, 852), (378, 849), (386, 868), (389, 887), (382, 886)], 0, 8, 0)], lambda x, y: 32 - max(410 - x, 0) * 0.35, lambda x, y: -28 + max(410 - x, 0) * 0.3)
    belegen(b, [([(442, 800), (450, 822), (462, 850), (458, 830), (444, 796)], 4, 8, 0)], lambda x, y: 32)
    platte('mittelkasten', voll([(M, 768), (501, 768), (500, 806), (504, 812), (M, 812)]), lambda x, y: 47 + (812 - y) * 0.06, 6, 12, spiegeln=False)
    schlitz('mittelkasten_l', (505, 802, 54.5), (519, 802, 54.5), 3.4, 2.1, spiegeln=False)
    belegen(b, [([(497, 776), (482, 806), (473, 850), (469, 873), (480, 852), (496, 828), (500, 812)], 6, 9, 0)], lambda x, y: 44 - max(500 - x, 0) * 0.55 - max(y - 800, 0) * 0.12)
    for x in (456, 470):
        leitung(f'hltg{x}', x, 742, 812, lambda x_, y: 44, 4.4, 4, 5)
    schlauch('hals_m', [achteck(M, 790, 2, 40, 38), achteck(M, 826, 2, 40, 40)], spiegeln=False, fase=2, seite=40)
    schlauch('hals_s', [achteck(428, 792, 0, 32, 30), achteck(428, 822, 0, 34, 33)], fase=2, seite=40)
    duese('mittelduese', M, 2, 37, 816, 892, 941, schaufeln=18, spiegeln=False)
    duese('seitenduese', 428, 0, 33, 812, 878, 926, schaufeln=16)
    for n, x, y, z, rr, sp in (('m', M, 848, 2, 37.5, False), ('s', 428, 838, 0, 33.5, True)):
        for k in range(3):
            drehteil(f'spann_{n}{k}', (x, y + k * 16 + 2, z), (x, y + k * 16 - 2, z), [(0, rr - 1), (0.2, rr + 1.4), (0.8, rr + 1.4), (1, rr - 1)], seiten=36, proj=False, spiegeln=sp)
    flosse('finne', 352, [(742, 14), (812, 58), (846, 60), (838, 44), (846, 6)], 6, 14, -0.30)
    flosse('finne2', 354, [(764, 14), (812, 46), (832, 46), (830, 10)], 9, 14, -0.30, art=DUNKEL)
    # ---- Unterseite: flach, mit Ladeluke, Kühlern, Sensorkinn
    belly = R.unten
    kissen('ladewanne', voll([(M, 540), (472, 544), (462, 560), (462, 728), (474, 744), (M, 746)]), lambda x, y: -52, lambda x, y: 9, rand=4, kante=0.7, spiegeln=False, proj=False)
    for s in (0, 1):
        x0, x1 = (468, 511) if s == 0 else (513, 556)
        platte(f'tor{s}', [(x0, 558), (x1, 558), (x1, 730), (x0, 730)], lambda x, y: -61, 2.5, 5, unten=True, art=DUNKEL, proj=False, spiegeln=False)
        for k in range(7):
            leiste(f'torrippe{s}{k}', (x0 + 3, 570 + k * 24.5, -64.5), (x1 - 2, 570 + k * 24.5, -64.5), 3, 2.4, art=DUNKEL, spiegeln=False)
    for y in (553, 735):
        leiste(f'torrahmen{y}', (468, y, -63), (556, y, -63), 6, 5, art=ROT, spiegeln=False)
    schlitz('torlicht', (464.5, 580, -62), (464.5, 710, -62), 2.4, 2.0)
    fensterband('bauchfenster', (459, 566, -48), (459, 722, -48), 18, 3.2, 2.2)
    for k, (y0, y1) in enumerate(((372, 424), (430, 482), (488, 534))):
        w = (24, 38, 50)[k]
        platte(f'bauch{k}', [(509, y0), (M - w, y0 + 6), (M - w - 5, y1 - 4), (509, y1)], belly, 4, 8, unten=True, proj=False, art=ROT if k == 1 else DUNKEL)
    drehteil('kinn', (M, 340, -34), (M, 268, -30), [(0, 6), (0.1, 11), (0.6, 12), (0.86, 9), (1, 4)], seiten=20, spiegeln=False, proj=False)
    kugel('kinnauge', (M, 270, -31), 5.4, 1.9, spiegeln=False)
    for y in (286, 304, 322):
        leiste(f'kinnring{y}', (M - 12, y, -34), (M + 12, y, -34), 3, 20, art=DUNKEL, spiegeln=False)
    mast('bugantenne', 494, 300, -34, -MT(7), F)
    for k, p in enumerate(([(461, 110), (462, 190), (446, 205), (428, 190), (440, 140)], [(446, 212), (447, 270), (432, 326), (400, 312), (408, 262), (424, 222)], [(430, 336), (427, 420), (420, 456), (356, 448), (378, 392), (394, 345)],
                           [(352, 458), (416, 466), (404, 548), (322, 548), (300, 540)], [(296, 548), (400, 556), (402, 640), (268, 640), (258, 590)], [(364, 704), (404, 690), (404, 752), (374, 784), (352, 838), (318, 742)])):
        platte(f'unterseite{k}', p, fu, 3, 8, unten=True, proj=False, art=ROT if k in (1, 3) else DUNKEL)
    for k in range(8):  # glühende Kühlrippen unter den Flügeln
        leiste(f'kuehlrippe{k}', (300 + k * 11, 566, fu(300 + k * 11, 566) - 4), (300 + k * 11, 626, fu(300 + k * 11, 626) - 4), 3, 7, art=DUNKEL)
    leiste('kuehlglut', (296, 596, fu(296, 596) - 3.4), (384, 596, fu(384, 596) - 3.4), 50, 0.8, art=1.62, fase=0)
    klappe('fahrwerk_v', 498, 526, 380, 420, lambda x, y: belly(M, y) - 6, spiegeln=False)
    klappe('fahrwerk_h', 414, 442, 640, 700, lambda x, y: fu(428, 670) - 2)
    trommel('schleuse', 438, 590, -36, [(15, 6), (15, -5), (13.5, -7), (10, -7), (9.6, -2), (0.5, -2)], seiten=26, proj=False)
    trommel('schleusenlicht', 438, 590, -43.2, [(9.6, 0), (9.6, -0.6), (8.2, -0.6)], seiten=26, art=2.0, proj=False, deckel=(False, False))
    fensterband('rumpffenster', (M - 63, 416, 8), (M - 92, 482, 8), 9, 3.4, 2.4)
    for x, y, z in ((460.5, 64, 6), (252, 600, fo(252, 600) + 3), (351, 850, 14)):
        leiste(f'pos{y}', (x, y, z), (x, y + 3, z), 2.4, 2.2, art=2.6, fase=0)
