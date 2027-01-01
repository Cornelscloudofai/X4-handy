"""Dragon (Split-Korvette, 149,2 m): 3D-Modell nach src/assets/sprites/split-dragon-ki.webp. 1 Bildpunkt = 17 cm.

Zwei gebogene Panzerschalen umschließen einen schmalen Kern. Oben: Brücke mit Mannschaft und zwei leere Turmsockel. Unten anders als oben: ein Kiel mit
zwei Torpedorohren, Kühlrippen, Schleuse und zwei Finnen. Von der Seite gesehen hängt das Schiff also nach unten durch.
"""
import haut
from teile import *  # noqa: F403

haut.FEIN = 2.2
F = 3.3 / 16.99
MT = meter(F)
KANZEL = 655
SOCKEL = [(438.5, 572, 59)]  # Turmsockel: x, y, Oberkante (gespiegelt)
R = Rumpf([(258, 18, 30, 45, -2, 30, -30), (300, 30, 30, 44, -2, 34, -38), (380, 40, 28, 48, -4, 36, -46), (460, 47, 30, 52, -4, 38, -52), (540, 53, 40, 74, -4, 46, -56), (600, 55, 46, 92, -4, 58, -58),
           (680, 55, 48, 92, -4, 58, -58), (740, 51, 46, 86, -2, 54, -54), (800, 47, 42, 78, -2, 48, -48), (836, 43, 38, 66, 0, 42, -42)])
ST = np.array([(72, 462, 458, 5, 5), (110, 463, 436, 16, 12), (150, 463, 421, 25, 18), (184, 463, 408, 31, 23), (236, 462, 398, 37, 27), (241, 440, 397, 37, 27), (300, 438, 390, 43, 32), (360, 436, 376, 47, 36), (410, 430, 364, 50, 39),
               (455, 418, 352, 52, 41), (525, 402, 344, 54, 43), (575, 388, 329, 53, 43), (600, 388, 342, 51, 42), (650, 388, 370, 46, 38), (674, 387, 379, 42, 35)], float)
an = lambda y, k: float(np.interp(y, ST[:, 0], ST[:, k]))


def fo(x, y):
    d = max(446 - x, 0)
    return an(y, 3) - d * 0.24 - d * d * 0.0016


def fu(x, y):
    d = max(446 - x, 0)
    return -an(y, 4) + d * 0.22 + d * d * 0.0012


def ho(x, y):  # Heckflügel
    return 34 - max(470 - x, 0) * 0.15 - max(y - 760, 0) * 0.05


def hu(x, y):
    return -26 + max(470 - x, 0) * 0.14 + max(y - 760, 0) * 0.04


def modell():
    bau.UNTERBILD[0] = False
    o = R.oben
    R.bauen()
    # ---- Brücke: Aufbau, Haube, Mannschaft, Kartentisch
    BD = 68
    schlauch('brueckenhaus', [[(M - w * 0.7, y, 44), (M + w * 0.7, y, 44), (M + w, y, 58), (M + w * 0.94, y, z), (M - w * 0.94, y, z), (M - w, y, 58)] for y, w, z in ((590, 16, 60), (604, 26, 72), (640, 35, 77), (690, 35, 78), (722, 26, 77), (742, 20, 60))],
             fase=1.6, spiegeln=False, seite=30)
    kanzel('brueckenhaus', [(604, [(13, 73), (8, 77), (5, 79)]), (624, [(21, 77), (14, 87), (7, 91)]), (656, [(28, 78), (19, 92), (9, 98)]), (690, [(25, 79), (17, 91), (8, 96)]), (717, [(14, 78), (9, 85), (5, 87)])], BD, [], F, stark=4.0, wanne=0.9)
    for x in (M - 7, M + 7):
        fahrer(x, 633, BD, F)
        pult(x, 633, BD, F, 9)
    for s in (-1, 1):  # Seitenstationen
        fahrer(M + s * 17, 662, BD, F)
        pult(M + s * 17, 662, BD, F, 9)
    trommel('podest', M, 684, BD, [(MT(1.7), 0), (MT(1.7), 2), (MT(1.5), 2.4)], seiten=16, spiegeln=False, proj=False)
    fahrer(M, 684, BD + 2.4, F, knueppel=False)
    trommel('tisch', M, 662, BD, [(MT(0.35), 0), (MT(0.3), 4), (MT(0.95), 5), (MT(0.95), 5.8)], seiten=16, spiegeln=False, proj=False)
    trommel('karte', M, 662, BD + 5.9, [(MT(0.85), 0), (MT(0.85), 0.3)], seiten=16, art=2.0, spiegeln=False, proj=False)
    figur(M - 7, 666, BD, F, blick=-60, arme='pult')
    figur(M + 6.5, 669, BD, F, blick=50, arme='pult')
    for y in (622, 648, 676, 704):
        leiste(f'bl{y}', (M - 19, y, BD + 0.4), (M - 19, y + 9, BD + 0.4), 1.4, 0.8, art=1.75, fase=0)
    # Licht und Bildschirme: ohne sie ist die Brücke ein schwarzes Loch
    for y0, y1, w, z in ((610, 640, 18.5, 74.5), (644, 700, 25, 76)):
        leiste(f'sims{y0}', (M - w + 3, y0, z), (M - w, y1, z), 0.9, 0.9, art=2.5, fase=0)
    schlauch('boden_hell', [[(M - w, y, BD + 0.1), (M + w, y, BD + 0.1), (M + w, y, BD + 0.5), (M - w, y, BD + 0.5)] for y, w in ((622, 3), (640, 4), (680, 5), (708, 5))], art=HELL, fase=0, spiegeln=False, proj=False)
    for x, w, h in ((M - 6.4, 5.2, 7), (M + 6.4, 5.2, 7)):
        leiste(f'wandbild{x}', (x - w * 0.5, 709, BD + 9.5), (x + w * 0.5, 709, BD + 9.5), h, 0.6, art=1.8, fase=0, spiegeln=False)
    fensterband('haus_f', (478.4, 632, 66), (476.4, 690, 66), 9, 3.2, 2.4)
    fensterband('haus_f2', (479.4, 640, 60.5), (478.4, 690, 60.5), 8, 2.4, 1.8)
    platte('haubenbug', voll([(M, 598), (504, 598), (496, 612), (491, 634), (487, 638), (492, 604), (504, 590), (M, 590)]), lambda x, y: 74 - (640 - y) * 0.16, 2, 5, art=DUNKEL, voll=True, spiegeln=False)
    leiter('haus_l', (481, 716, 58), (481.2, 716, 77), F)
    gelaender('haus_g', [(486, 706, 78), (491, 726, 77), (M - 6, 736, 72)], F)
    # ---- Kern: Winkelplatten, Rückgrat aus Leitungsstücken, Verladeschacht hinter der Brücke
    b = Blatt('dragon')
    belegen(b, [([(481, 287), (500, 306), (506, 313), (505, 340), (500, 380), (477, 350), (478, 310)], 5, 8, 0), ([(477, 357), (499, 383), (499, 409), (473, 383)], 6, 8, 0.05), ([(472, 387), (499, 415), (499, 449), (465, 417)], 6, 8, 0.05),
                ([(470, 428), (492, 448), (489, 484), (464, 459)], 7, 8, 0.05), ([(463, 463), (488, 489), (484, 532), (460, 500)], 8, 8, 0.05)], o)
    platte('dorn', voll([(M, 308), (507, 310), (505, 334), (M, 338)]), o, 5, 7, spiegeln=False)
    leiste('dornlicht', (508, 303, 34), (516, 303, 34), 3, 2, art=2.2, spiegeln=False)
    for k, y in enumerate(np.arange(340, 558, 19.0)):  # Rückgrat: übereinandergeschobene Hülsen
        z = lambda v: o(M, v) + 5
        drehteil(f'wirbel{k}', (M, y + 20.5, z(y + 20)), (M, y, z(y)), [(0, 6.4), (0.1, 7.2), (0.72, 7.2), (0.8, 8.8), (0.97, 8.8), (1, 8.2)], seiten=18, rund=(M, 45), spiegeln=False)
    schlitz('wirbel_l', (508, 435, 62.5), (516, 435, 62.5), 3.4, spiegeln=False)
    for x, y0, y1, z0, r in ((491, 470, 560, 47, 4.2), (500, 520, 584, 53, 4.0)):
        leitung(f'nerv{x}', x, y0, y1, lambda x_, y_: o(x_, y_), r, 3, 6)
    platte('halsplatte', voll([(M, 566), (507, 568), (507, 592), (M, 594)]), o, 7, 8, spiegeln=False)
    schlitz('halslicht', (486, 555, 60), (493, 565, 60), 5)
    # Schacht (weißer Rahmen im Bild): Munitionsaufzug mit Kugelsensor
    schlauch('aufzug', [[(M - w, y, 46), (M + w, y, 46), (M + w * 0.94, y, z), (M - w * 0.94, y, z)] for y, w, z in ((744, 17, 60), (750, 17, 63), (792, 17, 63), (799, 17, 58))], fase=1, spiegeln=False, seite=16)
    for a, c in (((499, 753, 64), (499, 790, 64)), ):
        leiste('aufzugrahmen', a, c, 2.6, 3, art=HELL, fase=0.5)
    for y in (752, 791):
        leiste(f'aufzugq{y}', (499, y, 64), (525, y, 64), 2.6, 3, art=HELL, fase=0.5, spiegeln=False)
    kugel('sensor', (M, 767, 63.5), 6.5, spiegeln=False)
    trommel('sensorring', M, 767, 63, [(9, 0), (9, 1.5), (7, 2)], seiten=20, spiegeln=False, proj=False)
    leiste('sensorlicht', (M - 3, 761.5, 66.2), (M + 3, 761.5, 66.2), 1.2, 1.2, art=2.4, fase=0, spiegeln=False)
    luke('aufzugluke', M, 783, lambda x, y: 63, F, 1.6, 2.2, spiegeln=False)
    # ---- Bug: Raketenwerfer mit sechs Rohren und Ladetrommel
    schlauch('werferkasten', [[(M - w, y, -26), (M + w, y, -26), (M + w, y, 16), (M + w * 0.72, y, 22), (M - w * 0.72, y, 22), (M - w, y, 16)] for y, w in ((214, 41), (222, 45), (300, 45))], fase=1.6, spiegeln=False, seite=40)
    aussparung('werferkasten', [[(M - 14, y, 12), (M + 14, y, 12), (M + 14, y, 40), (M - 14, y, 40)] for y in (219, 262)])
    platte('werferrahmen', voll([(481, 262), (481, 278), (496, 303), (M, 303), (M, 290), (501, 290), (493, 272), (489, 262)]), lambda x, y: 22, 4, 8, art=DUNKEL, voll=True, spiegeln=False)
    platte('werferseite', [(466, 215), (478, 208), (480, 262), (482, 284), (468, 300)], lambda x, y: 18, 3, 7, art=DUNKEL, voll=True)
    for k in range(5):  # Raketen in der Ladetrommel, quer zum Schiff wie im Bild
        drehteil(f'ladung{k}', (M - 12, 224 + k * 8.4, 17 - abs(k - 2) * 0.8), (M + 12, 224.01 + k * 8.4, 17 - abs(k - 2) * 0.8), [(0, 3), (0.04, 3.7), (0.96, 3.7), (1, 3)], seiten=14, art=ROT, proj=False, spiegeln=False)
    for x in (487.5, 536.5):
        gitter(f'werfergitter{x:.0f}', [(x - 4.5, 214), (x + 4.5, 214), (x + 4.5, 262), (x - 4.5, 262)], lambda x_, y_: 21.5, 9, 2.4, 1.6, spiegeln=False)
        leiste(f'werferlicht{x:.0f}', (x, 222, 24), (x, 256, 24), 1.6, 1.2, art=2.0, fase=0, spiegeln=False)
    for i, x in enumerate((484, 503, 521, 540)):
        for j, z in enumerate((6, -14)):
            rohr(f'werfer{i}{j}', x, z, [(222, 9), (208, 9), (207, 9.6), (203, 9.6)], bohrung=0.78, spiegeln=False, proj=False)
            if (i, j) != (1, 1):  # ein Rohr ist gerade leer
                rakete(f'wrakete{i}{j}', x, 226, 200, z, 5.6, flossen=False, spiegeln=False, art=ROT, proj=False)
    # ---- Panzerschalen links und rechts
    ringe = []
    for y, xi, xa, _, _ in ST:
        m = (xi + xa) / 2
        a, i = xa + min(2.5, (xi - xa) * 0.2), xi - min(1.5, (xi - xa) * 0.1)
        ringe.append([(i, y, fu(i, y) + 2), (i, y, fo(i, y) - 2), (m, y, fo(m, y)), (a + 1, y, fo(a, y) - 1), (a, y, (fo(a, y) + fu(a, y)) / 2), (a + 1, y, fu(a, y) + 1), (m, y, fu(m, y))])
    schlauch('schale', ringe, fase=1.6, seite=90)
    belegen(b, [([(457, 73), (462, 92), (464, 190), (464, 228), (456, 236), (439, 222), (438, 157), (447, 120), (455, 100)], 5, 8, 0), ([(454, 76), (434, 113), (410, 174), (415, 184), (424, 160), (432, 148), (438, 122), (452, 118), (455, 98)], 3, 8, 0),
                ([(410, 183), (403, 272), (430, 300), (435, 301), (436, 214), (424, 195)], 6, 8, 0), ([(402, 275), (391, 308), (429, 350), (434, 346), (435, 312), (428, 298)], 6, 8, 0.04), ([(391, 313), (378, 363), (428, 420), (435, 361)], 6, 8, 0.04),
                ([(377, 367), (366, 396), (352, 452), (361, 470), (400, 526), (404, 522), (417, 457), (401, 437), (407, 397)], 6, 8, 0.02), ([(358, 481), (349, 521), (386, 565), (390, 562), (396, 527)], 6, 8, 0.04),
                ([(341, 519), (336, 535), (328, 572), (352, 602), (357, 602), (370, 592), (387, 598), (387, 568), (350, 524)], 6, 8, 0.02), ([(370, 594), (357, 608), (383, 650), (388, 650), (388, 603)], 5, 8, 0.02), ([(363, 638), (373, 636), (388, 653), (388, 667), (384, 673), (377, 668)], 3, 8, 0)], fo)
    belegen(b, [([(304, 533), (326, 550), (325, 578), (331, 590), (327, 598), (318, 588)], 0, 7, 0)], lambda x, y: 18, lambda x, y: -4)
    for n, p in (('a', ((415, 266), (423, 280))), ('b', ((380, 383), (374, 406))), ('c', ((411, 433), (418, 444)))):  # Leuchtfelder in den Platten
        (x0, y0), (x1, y1) = p
        schlitz('feld' + n, (x0, y0, fo(x0, y0) + 6.5), (x1, y1, fo(x1, y1) + 6.5), 7, 1.8)
    for x, y in ((371, 454), (380, 532)):
        trommel(f'anker{x}', x, y, fo(x, y) + 5, [(5.5, 0), (5.5, 1.6), (3.4, 1.6), (3.2, -1)], seiten=18, proj=False)
    fensterband('schalenfenster', (441.5, 262, 14), (441.5, 300, 16), 7, 2.6, 2.0)
    for y0, y1, x in ((330, 396, 433.5), (470, 520, 405), (586, 644, 390.5)):
        fensterband(f'schalenfenster{y0}', (x, y0, 10), (x, y1, 10), 9, 2.8, 2.0)
    # Handlauf oben auf der Schale
    gelaender('schale_g', [(422, 466, fo(422, 466) + 5), (409, 516, fo(409, 516) + 5)], F)
    # ---- sechs Kanonen in ihren Gehäusen
    # Nach hinten immer weiter außen: Jede Kanone schießt am Gehäuse der vorderen vorbei. weg: so weit liegt sie neben ihrem Platz im Bild
    for i, (x, y0, zz, weg) in enumerate(((399, 141, 13, 0), (357, 273, 6, -2), (310, 404, 0, 17))):
        arm = max(weg, 0)
        dy, dx = y0 - 141, x - 399
        v = lambda pts: [(px + dx, py + dy) for px, py in pts]
        rohr(f'kanone{i}', x, zz, [(y0 + 112, 8), (y0 + 106, 10.5), (y0 + 93, 11), (y0 + 90, 9.4), (y0 + 76, 9.4), (y0 + 74, 10.4), (y0 + 45, 10.4), (y0 + 43, 8.6), (y0 + 12, 8.6), (y0 + 10, 9.6), (y0 + 3, 9.6), (y0, 8.8)], leihe=(weg, 0))
        schelle(f'kschelle{i}', x, y0 + 82, zz, 12.5, 6)
        schelle(f'kschelle{i}b', x, y0 + 50, zz, 11.6, 4)
        kissen(f'gehaeuse{i}', v([(387, 200), (374, 224), (371, 252), (386, 272), (402, 288), (425 + arm, 290), (430 + arm, 240), (418 + arm, 205), (412, 210), (412, 250), (386, 250)]), lambda x_, y_, z=zz: z - 3, lambda x_, y_: 13, rand=4, kante=0.7, seite=70, leihe=(weg, 0))
        belegen(b, [(v([(388, 194), (374, 222), (370, 251), (376, 257), (388, 236), (387, 214)]), 2, 8, 0), (v([(384, 238), (375, 257), (398, 286), (404, 260)]), 6, 8, 0)], lambda x_, y_, z=zz: z + 9, lambda x_, y_, z=zz: z - 15, leihe=(weg, 0))
        schlitz(f'kfeld{i}', (x, y0 + 55, zz + 10.4), (x, y0 + 74, zz + 10.4), 3.4, 2.0)
        leiste(f'lafette{i}', (x - 9, y0 + 98, zz - 10), (x + 26 + arm, y0 + 98, zz - 6), 9, 7, art=DUNKEL)
    belegen(b, [([(365, 311), (384, 333), (377, 362), (368, 386), (364, 345)], 5, 8, 0), ([(337, 441), (361, 463), (350, 518), (343, 515), (340, 478)], 4, 8, 0)], fo, fu)
    gitter('kiemen1', [(384, 270), (394, 276), (386, 312), (376, 306)], lambda x, y: 19, 7, 2.4, 1.8)
    # ---- zwischen Kern und Schale: Decks, Leitungen, Federrohr
    kissen('zwischendeck', [(486, 240), (440, 244), (434, 380), (412, 470), (394, 545), (388, 690), (440, 750), (486, 750)], lambda x, y: -4, lambda x, y: 15, rand=5, kante=0.8)
    drehteil('federrohr', (447, 372, 22), (447, 236, 20), [(0, 8), (0.02, 9.6), (0.08, 9.6), (0.09, 7), (0.38, 7), (0.39, 10.4), (0.46, 10.4), (0.47, 9.2), (0.72, 9.2), (0.73, 10.6), (0.80, 10.6), (0.81, 9.2), (1, 9.2)], seiten=22, rund=(447, 21))
    feder('feder', (447, 367, 22), (447, 321, 22), 8.6, 1.9, 8, proj=False)
    drehteil('rohr2', (437, 512, 28), (441, 452, 27), [(0, 9.5), (0.04, 11), (0.5, 11), (0.52, 12), (0.6, 12), (0.62, 11), (0.96, 11), (1, 9)], seiten=20, rund=(439, 27))
    leitung('ltg1', 455, 378, 450, lambda x, y: 16, 5.4, 6, 5)
    leitung('ltg2', 441, 378, 452, lambda x, y: 16, 4.6, 6, 5)
    leitung('ltg3', 396, 534, 676, lambda x, y: 28, 5.2, 4, 9)
    leitung('ltg4', 440, 652, 724, lambda x, y: 26, 8.4, 4, 4)
    leitung('ltg5', 453, 698, 752, lambda x, y: 30, 4.6, 4, 4)
    leitung('ltg6', 420, 500, 535, lambda x, y: 30, 6, 4, 3)
    for n, x0, y0, x1, y1, z in (('d1', 442, 380, 445, 402, 27), ('d2', 463, 380, 460, 398, 27), ('d3', 460, 504, 459, 530, 30)):
        schlitz('licht_' + n, (x0, y0, z), (x1, y1, z), 5, 1.9)
    # ---- Turmsockel mit Plattform
    kissen('plattform', [(411, 534), (446, 512), (468, 536), (478, 560), (480, 622), (470, 632), (440, 632), (404, 606), (400, 560)], lambda x, y: 30, lambda x, y: 20, rand=5, kante=0.8, proj=False)
    belegen(b, [([(412, 534), (446, 514), (448, 541), (425, 544), (411, 560), (408, 552)], 2, 7, 0), ([(407, 545), (421, 545), (410, 566), (411, 585), (402, 585), (402, 566)], 2, 7, 0), ([(410, 588), (422, 596), (438, 602), (448, 600), (447, 622), (441, 626), (409, 606)], 2, 7, 0)], lambda x, y: 50)
    belegen(b, [([(477, 534), (463, 554), (469, 578), (466, 592), (477, 640), (499, 588), (480, 566)], 6, 8, 0.02)], o)
    for x, y, z in SOCKEL:
        turmsockel(x, y, z, 21)
        leiter('sockelleiter', (x - 19, y + 22, 50), (x - 16, y + 18, z), F)
        for k, (a, c) in enumerate((((-27, -14), (-30, 8)), ((26, -16), (31, 8)))):  # Munitionskästen links und rechts vom Sockel
            leiste(f'munition{k}', (x + a[0], y + a[1], 51), (x + c[0], y + c[1], 51), 7, 8, art=DUNKEL, fase=0.8)
            leiste(f'munitionsgriff{k}', (x + (a[0] + c[0]) / 2, y - 7, 55.4), (x + (a[0] + c[0]) / 2, y + 1, 55.4), 2, 1, art=ROT, fase=0)
    figur(464, 616, 50, F, blick=70, arme='pult')  # Techniker am Sockel, zeigt die wahre Größe
    # ---- neben und hinter der Brücke
    platte('kasten', [(404, 610), (424, 620), (424, 660), (403, 645)], lambda x, y: 44, 2, 8, art=DUNKEL, voll=True)
    gitter('kasten_g', [(409, 618), (418, 623), (418, 648), (409, 641)], lambda x, y: 46, 7, 2, 1.6)
    platte('box', [(451, 635), (464, 644), (464, 668), (451, 660)], o, 3, 8)
    schlitz('licht6', (452, 624, 48), (462, 634, 48), 6, 2.0)
    schlitz('licht7', (417, 662, 37), (417, 688, 37), 8, 1.9, tief=27)
    schlitz('licht8', (479, 672, 60), (488, 690, 60), 5, 2.0)
    luke('luke1', 470, 700, o, F)
    belegen(b, [([(477, 692), (460, 712), (459, 747), (484, 770), (487, 768), (487, 712)], 6, 8, 0), ([(459, 750), (443, 767), (443, 824), (449, 822), (452, 797), (463, 777), (474, 796), (478, 822), (486, 818), (487, 773)], 5, 9, 0)], o)
    schlitz('licht9', (484, 726, 58), (484, 744, 58), 4, 2.0)
    drehteil('daempfer1', (464, 822, 40), (464, 779, 46), [(0, 9), (0.1, 10), (0.3, 10), (0.32, 8.4), (0.40, 10), (0.42, 8.4), (0.50, 10), (0.52, 8.4), (0.60, 9.4), (0.8, 7), (0.98, 3), (1, 1)], seiten=18, rund=(464, 42))
    mast('mast1', 478, 742, 50, MT(6.5), F)
    # ---- Heck: Flügel, Finnen, Kühler
    kissen('heck', [(396, 676), (384, 712), (372, 760), (380, 795), (356, 832), (342, 905), (346, 912), (372, 880), (404, 848), (425, 880), (441, 896), (462, 930), (470, 850), (474, 700), (430, 668)], lambda x, y: (ho(x, y) + hu(x, y)) / 2, lambda x, y: (ho(x, y) - hu(x, y)) / 2, rand=6, kante=0.6, seite=80)
    belegen(b, [([(400, 678), (395, 690), (384, 725), (369, 765), (374, 766), (390, 752), (428, 718), (428, 703)], 8, 9, 0.12), ([(423, 746), (401, 768), (389, 784), (392, 798), (409, 782), (417, 771), (426, 770), (440, 780), (440, 762)], 6, 9, 0),
                ([(376, 766), (372, 784), (337, 841), (346, 842), (371, 815), (364, 808), (377, 792), (386, 795), (384, 783)], 3, 8, 0.05), ([(390, 798), (360, 830), (355, 850), (350, 875), (336, 926), (345, 913), (354, 896), (366, 877), (385, 852), (405, 826), (406, 817)], 5, 9, 0.10),
                ([(409, 826), (416, 823), (442, 853), (441, 897), (437, 899), (425, 875)], 5, 9, 0), ([(474, 823), (462, 822), (443, 830), (443, 862), (452, 866), (465, 850)], 8, 9, 0), ([(409, 887), (425, 885), (437, 900), (444, 898), (463, 920), (465, 940), (460, 941)], 1, 8, 0)], ho)
    belegen(b, [([(358, 834), (346, 843), (336, 906), (338, 922), (350, 880)], -3, 7, 0)], ho, hu)
    platte('heckblock', [(444, 868), (458, 866), (460, 900), (457, 922), (445, 903)], ho, 9, 10, art=DUNKEL, voll=True)
    drehteil('daempfer2', (424, 820, 30), (424, 768, 34), [(0, 9), (0.2, 10.5), (0.45, 10.5), (0.47, 9), (0.54, 10.5), (0.56, 9), (0.63, 10.5), (0.65, 9), (0.72, 9.6), (0.86, 7), (0.98, 3), (1, 1)], seiten=18, rund=(424, 32))
    gitter('kuehler', [(419, 800), (433, 800), (433, 842), (419, 842)], lambda x, y: ho(424, 820) + 7, 8, 3)
    leiste('kuehlglut', (426, 803, ho(424, 820) + 8.2), (426, 839, ho(424, 820) + 8.2), 11, 1, art=1.75, fase=0)
    schlitz('licht10', (355, 881, 18.8), (362, 861, 19), 5, 1.8)
    flosse('finne_o', 398, [(706, 24), (764, 78), (786, 82), (776, 24)], 6, 24, -0.38)
    flosse('finne_o2', 404, [(724, 24), (768, 66), (776, 66), (768, 24)], 9, 24, -0.38, art=DUNKEL)
    # ---- Haupttriebwerk
    schlauch('triebwerkshals', [achteck(M, 790, 0, 50, 40), achteck(M, 822, 0, 50, 44), achteck(M, 846, 0, 46, 43)], spiegeln=False, fase=2, seite=50)
    duese('hauptduese', M, 0, 46, 826, 878, 934, schaufeln=20, spiegeln=False)
    for k, (y, r) in enumerate(((838, 47.5), (858, 49), (878, 48))):
        trommel_quer = [(M + r * np.sin(q), y, r * np.cos(q)) for q in np.linspace(0, 2 * np.pi, 40, endpoint=False)]
        schlauch(f'spannring{k}', [[(x, y - 3, z) for x, _, z in trommel_quer], [(M + (x - M) * 1.03, y - 2, z * 1.03) for x, _, z in trommel_quer], [(M + (x - M) * 1.03, y + 2, z * 1.03) for x, _, z in trommel_quer], [(x, y + 3, z) for x, _, z in trommel_quer]], fase=0, spiegeln=False, proj=False)
    flosse('strebe_o', 480, [(828, 30), (846, 50), (930, 40), (945, 20), (930, 12)], 5, 30, -0.2, art=DUNKEL)
    # ---- Unterseite: Torpedokiel
    schlauch('kiel', [achteck(M, y, z, w, h) for y, w, h, z in ((330, 25, 15, -56), (346, 29, 20, -60), (420, 31, 22, -66), (600, 31, 22, -68), (680, 26, 18, -62), (740, 16, 10, -54))], fase=2, spiegeln=False, proj=False)
    for x in (M - 13, M + 13):
        rohr(f'torpedorohr{x}', x, -60, [(352, 12), (330, 12), (328, 13.2), (318, 13.2)], bohrung=0.8, spiegeln=False, proj=False)
        rakete(f'torpedo{x}', x, 356, 312, -60, 9, flossen=False, spiegeln=False, art=ROT, proj=False)
        schlitz(f'rohrlicht{x}', (x - 5, 340, -40), (x + 5, 340, -40), 2.4, 2.0, spiegeln=False)
    for k, y in enumerate(range(380, 600, 44)):
        platte(f'kielplatte{k}', voll([(M, y), (488, y + 6), (486, y + 36), (M, y + 40)]), lambda x, y_: -88, 3, 7, unten=True, spiegeln=False, proj=False)
        leiste(f'kielrippe{k}', (479, y + 20, -52), (483, y + 20, -84), 6, 5, art=DUNKEL)
    fensterband('kielfenster', (479, 400, -62), (479, 560, -62), 16, 3.2, 2.2)
    platte('bauchbug', voll([(M, 266), (490, 266), (478, 300), (480, 324), (M, 324)]), R.unten, 4, 8, unten=True, spiegeln=False, proj=False)
    for k, (y0, y1) in enumerate(((640, 684), (690, 730), (736, 776))):
        platte(f'bauchplatte{k}', [(504, y0), (470, y0 + 4), (462, y0 + 14), (462, y1 - 4), (504, y1)], R.unten, 4, 8, unten=True, proj=False, art=ROT if k != 1 else DUNKEL)
    # Schalen von unten: eigene, größere Platten
    for k, p in enumerate(([(456, 92), (461, 228), (440, 236), (413, 186)], [(408, 196), (437, 246), (435, 342), (388, 326), (398, 270)], [(388, 334), (434, 352), (426, 440), (362, 428), (376, 372)], [(359, 438), (424, 450), (398, 548), (340, 524)], [(338, 534), (396, 558), (386, 656), (372, 648), (332, 580)])):
        platte(f'schalenbauch{k}', p, fu, 3, 8, unten=True, proj=False, art=ROT if k in (0, 2, 4) else DUNKEL)
    for k, y in enumerate(range(262, 656, 17)):  # Kühlrippen zwischen Kiel und Schale
        x = float(np.interp(y, [262, 400, 520], [444, 428, 404]))
        leiste(f'rippe{k}', (x, y, -20), (474, y + 5, -24), 3.2, 11, art=DUNKEL)
    schlitz('bauchlicht1', (456, 300, -27), (450, 420, -27), 3.4, 1.75)
    trommel('schleuse', M, 712, -58, [(17, 8), (17, -4), (15.5, -6), (11.5, -6), (11, -1), (0.5, -1)], seiten=28, spiegeln=False, proj=False)
    trommel('schleusenlicht', M, 712, -59.2, [(11, 0), (11, -0.6), (9.4, -0.6)], seiten=28, art=2.0, spiegeln=False, proj=False, deckel=(False, False))
    turmunten = lambda x, y: hu(x, y)
    klappe('fahrwerk_h', 424, 448, 700, 750, turmunten)
    klappe('fahrwerk_v', 440, 458, 180, 220, lambda x, y: fu(448, 200) - 1)
    for x, y0, y1 in ((430, 770, 860), (388, 700, 850)):
        platte(f'heckbauch{x}', [(x - 16, y0 + 10), (x + 14, y0), (x + 14, y1 - 10), (x - 12, y1)], hu, 3, 8, unten=True, proj=False)
    flosse('finne_u', 462, [(740, -30), (806, -112), (846, -118), (852, -96), (836, -30)], 7, -30, 0.30)
    flosse('finne_u2', 462, [(764, -30), (812, -86), (832, -86), (820, -30)], 11, -30, 0.30, art=DUNKEL)
    leiste('finnenlicht', (436, 846, -117), (436.2, 852, -117), 2.4, 2.4, art=2.4, fase=0)
    # ---- Positionslichter
    for x, y, z in ((458, 76, 8), (338, 920, 21)):
        leiste(f'pos{y}', (x, y, z), (x, y + 3, z), 2.4, 2.2, art=2.6, fase=0)
