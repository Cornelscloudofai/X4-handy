"""Raptor (Split-Träger, 3.191 m): 3D-Modell nach src/assets/sprites/split-raptor-ki.webp. 1 Bildpunkt (Bild 1254 × 5016) = 63,7 cm.

Zwei Kiefer: oben die roten Panzerdecks, unten der Rumpf mit den Landedecks. Dazwischen klafft an beiden Seiten ein Spalt wie ein Maul, 36 m hoch und über
einen Kilometer lang. Dort fliegen die Schiffe hinein, in fünf beleuchtete Hangars je Seite. Außen laufen Rippen mit Dornen, am Bug stehen Spieße.
"""
import haut
from gross import *  # noqa: F403

haut.FEIN, haut.GROSS = 8.5, True
F = 3.3 / 63.7
MT = meter(F)
KANZEL = 4060
WEIT = 500  # Aufbauten, die weiter vorn stehen (320 m), versperren einem Turm nicht die Sicht: er hebt das Rohr um weniger als ein Grad
TAFELN = [1560, 3290]  # Grenzen (y) der drei Bildtafeln: ein so langes Schiff bekommt drei Sätze Bilder
DX = 114  # Achse im Bild bei x = 626
q = lambda pts: [(x if x == M else x - DX, y) for x, y in pts]
ACHSE = 626


def kurve(*p):
    a = np.array(p, float)
    return lambda y: float(np.interp(y, a[:, 0], a[:, 1]))


# halbe Breiten: unteres Deck, obere Panzerdecks; Höhen: Decke des Mauls, Kante und Mitte der oberen Decks
DECK = kurve((60, 7), (140, 36), (200, 60), (300, 95), (400, 140), (500, 190), (560, 225), (620, 262), (700, 322), (900, 326), (1000, 336), (1160, 356), (1460, 376), (1700, 386), (1880, 401), (2300, 411), (2500, 414), (2600, 421), (2700, 436),
             (2960, 466), (3300, 456), (3600, 468), (3750, 470), (3900, 452), (4050, 421), (4200, 356), (4350, 306), (4480, 266), (4600, 240), (4700, 215))
OBEN = kurve((640, 110), (700, 112), (740, 118), (800, 148), (1000, 160), (1100, 172), (1254, 178), (1400, 182), (1460, 190), (1640, 205), (1820, 222), (1880, 240), (2060, 250), (2480, 250), (2600, 264), (2720, 284), (2900, 312), (3140, 350), (3190, 384), (3320, 374),
             (3440, 356), (3530, 345), (3560, 420), (3700, 418), (3900, 420), (3960, 362), (4050, 336), (4130, 280), (4230, 214), (4330, 202), (4480, 202), (4560, 160))
KANTE = kurve((640, 74), (1100, 88), (1600, 100), (2400, 108), (3200, 110), (3700, 106), (4100, 94), (4400, 84), (4560, 72))
MAUL = 57
TIEF = kurve((60, -9), (200, -34), (400, -64), (620, -96), (1000, -128), (1600, -150), (2400, -162), (3200, -166), (3800, -152), (4200, -126), (4500, -100), (4700, -78))
HALLEN = [(1566, 1846), (2076, 2344), (2352, 2664), (2672, 2984), (2992, 3290)]  # Hangars zwischen den Querwänden
KERN = 128  # halbe Breite des Kerns zwischen linken und rechten Hangars
U = Rumpf([(y, 0 if y > 130 else 6, DECK(y) - 7, DECK(y), -12, DECK(y) * 0.42, TIEF(y)) for y in (60, 140, 200, 300, 400, 500, 560, 620, 700, 900, 1160, 1460, 1700, 1880, 2300, 2600, 2700, 2960, 3300, 3600, 3750, 3900, 4050, 4200, 4350, 4480, 4600, 4700)], (0.97, 0.5, 0.8, 0.62))
NASE = Rumpf([(112, 26, 6, 16, 10, 8, 0), (190, 44, 12, 40, 14, 20, -4), (255, 60, 24, 62, 20, 30, -4), (350, 74, 52, 104, 30, 70, -4), (480, 82, 60, 168, 36, 120, -4), (560, 84, 60, 196, 38, 150, -4), (640, 88, 70, 204, 40, 170, -4), (720, 92, 80, 176, 44, 150, -4)], (0.72, 0.7, 0.9, 0.5))


def deck(x, y):
    """Oberseite der oberen Panzerdecks."""
    w, a = OBEN(y), abs(x - M)
    k = KANTE(y)
    return k + 24 - 24 * min(max((a - 28) / max(w - 34, 1), 0), 1.25)


def schale():
    ringe = []
    for y in (640, 700, 740, 800, 1000, 1100, 1254, 1400, 1460, 1640, 1820, 1880, 2060, 2480, 2600, 2720, 2900, 3140, 3190, 3320, 3440, 3530, 3560, 3700, 3900, 3960, 4050, 4130, 4230, 4330, 4480, 4560):
        w, k = OBEN(y), KANTE(y)
        h = [(w - 24, MAUL - 2), (w - 3, MAUL + 7), (w, k - 12), (w - 6, k), (30, k + 24), (26, k + 10)]
        ringe.append([(M - a, y, z) for a, z in h] + [(M + a, y, z) for a, z in h[::-1]])
    schlauch('oberschale', ringe, spiegeln=False, fase=1.6, voll=True, seite=150, bauch=False)


def schalenwand(y, z):
    w, k = OBEN(y), KANTE(y)
    return M - float(np.interp(z, [MAUL - 2, MAUL + 7, k - 12, k], [w - 24, w - 3, w, w - 6]))


def kleinsockel(x, y, z, r):
    """Kleiner Turmsockel: wie turmsockel, aber sparsam, denn hier sitzen 114 Stück."""
    PLAETZE.append((x, y, z, r))
    LAEUFE.append((f'sockel{x:.0f}_{y:.0f}_turm', x, y - r * 1.9, z + r * 0.44, r * 0.4))
    trommel(f'sockel{x:.0f}_{y:.0f}', x, y, z, [(r * 1.2, -8), (r * 1.14, -3), (r, -1), (r * 0.97, 0), (r * 0.70, 0), (r * 0.67, -1), (r * 0.67, -5), (0.5, -5)], seiten=20, fase=0)
    trommel(f'sockel{x:.0f}_{y:.0f}k', x, y, z - 5, [(r * 0.36, 0), (r * 0.36, 1.6), (r * 0.26, 2.6), (0.4, 2.6)], seiten=8, proj=False, fase=0, art=1.7)


def spiess(name, weg, **kw):
    """Gepanzerter Spieß oder Rippe: weg = [(x, y, z, Breite, Höhe)], Querschnitt ein Dach."""
    p = np.array(weg, float)
    ringe = []
    for i in range(len(p)):
        d = p[min(i + 1, len(p) - 1), :2] - p[max(i - 1, 0), :2]
        n = np.array([-d[1], d[0]]) / np.linalg.norm(d)
        x, y, z, b, h = p[i]
        ringe.append([(x - DX + n[0] * u * b, y + n[1] * u * b, z + v * h) for u, v in ((-0.5, 0.05), (0, 0.5), (0.5, 0.05), (0.32, -0.5), (-0.32, -0.5))])
    schlauch(name, ringe, **{'voll': True, 'fase': 0.6, **kw})


def korvette(name, ort, winkel=0.0, **kw):
    """Abgestelltes Schiff der Größe M (150 m), vereinfacht nach Art der Dragon."""
    e, c, s = MT(150) / 150, np.cos(np.radians(winkel)), np.sin(np.radians(winkel))
    T = lambda x, y, z: (ort[0] + (x * c - y * s) * e, ort[1] + (x * s + y * c) * e, ort[2] + z * e)
    o = {'proj': False, 'fase': 0.2, **kw}
    schlauch(name + '_r', [[T(-w, y, 9), T(-w * 0.6, y, 9 + h), T(w * 0.6, y, 9 + h), T(w, y, 9), T(w * 0.6, y, 3), T(-w * 0.6, y, 3)] for y, w, h in ((-75, 3, 2), (-50, 10, 7), (0, 15, 10), (45, 17, 11), (66, 13, 8))], art=DUNKEL, **o)
    for g in (-1, 1):
        schlauch(f'{name}_p{g}', [[T(g * a, y, z), T(g * b, y, z + 4), T(g * b, y, z - 2), T(g * a, y, z - 3)] for y, a, b, z in ((-62, 3, 9, 11), (-20, 7, 26, 14), (30, 8, 34, 13), (58, 9, 24, 12))], art=ROT, **o)
        drehteil(f'{name}_t{g}', T(g * 9, 76, 10), T(g * 9, 50, 10), [(0, 3.4 * e), (0.3, 4.6 * e), (1, 4 * e)], seiten=10, art=HELL, **{k: v for k, v in o.items() if k != 'fase'})
    schlauch(name + '_b', [[T(x, y, z) for x, y in ((-5, 8), (5, 8), (4, 24), (-4, 24))] for z in (18, 26)], art=HELL, **o)
    schlauch(name + '_f', [[T(x, y, z) for x, y in ((-6, -30), (6, -30), (6, 40), (-6, 40))] for z in (0, 4)], art=DUNKEL, **o)


def hangar(k, y0, y1):
    """Ein Hangar im Maul: Rückwand mit Fenstern, Querwände, Decken- und Bodenlicht, abgestellte Schiffe."""
    n, mitte = f'halle{k}', (y0 + y1) / 2
    xi = M - KERN
    xa = lambda y: M - OBEN(y)
    kaesten(n + '_rueck', [klotz(xi - 1, mitte, 0, MAUL, 2, (y1 - y0) / 2)], art=HELL)
    for j, y in enumerate((y0, y1)):  # Querwand, läuft vorn als Zahn aus
        b = xi - xa(y) - 16
        s = 1 if j == 0 else -1
        kaesten(f'{n}_quer{j}', [klotz(xi - b / 2, y + s * 1.5, 0, MAUL, b / 2, 2.5)], art=HELL)
        kaesten(f'{n}_rippe{j}', [klotz(xi - b * t, y + s * 5, 0, MAUL, 2, 2) for t in (0.2, 0.4, 0.6, 0.8)], art=DUNKEL)
        kaesten(f'{n}_warn{j}', [klotz(xi - b * t, y + s * 4.6, 20, 23, 7, 0.8) for t in (0.3, 0.5, 0.7)], art=1.9)
    fw = lambda y, z: xi - 3.4
    fenster(n + '_fenster', fw, y0 + 12, y1 - 12, (34,), F, breit=12.0, hoch=0.8, abstand=34, an=0.72, saat=k * 7)
    kaesten(n + '_tor', [klotz(xi - 3.2, mitte + d, 1, 20, 1, 15) for d in (-70, -35, 0, 35, 70)], art=DUNKEL)
    kaesten(n + '_torlicht', [klotz(xi - 4.0, mitte + d, 21.5, 22.6, 0.6, 9) for d in (-70, -35, 0, 35, 70)], art=TUERKIS)
    w = lambda y: xi - xa(y)
    kaesten(n + '_decke', [klotz(xi - w(y) * 0.5, y, MAUL - 4.5, MAUL - 1, w(y) * 0.36, 5.5) for y in np.linspace(y0 + 30, y1 - 30, 6)], art=KALT)
    kaesten(n + '_wandlicht', [klotz(xi - 3.6, mitte, 44, 46.5, 1.0, (y1 - y0) * 0.44)], art=KALT)
    kaesten(n + '_traeger', [klotz(xi - w(y) * 0.5, y, MAUL - 7, MAUL, w(y) * 0.45, 1.8) for y in np.linspace(y0 + 8, y1 - 8, 9)], art=DUNKEL)
    for s in (-1, 1):  # Leitlichter am Boden: aus dem Spalt heraus bis an die Rückwand
        kaesten(f'{n}_leit{s}', [klotz(xi - t, mitte + s * 52, -0.4, 1.0, 3.0, 1.2) for t in np.arange(14, w(mitte) + 60, 13)], art=TUERKIS)
    kaesten(n + '_matte', [klotz(xi - w(mitte) * 0.42, mitte + d, -0.4, 0.7, w(mitte) * 0.3, 17) for d in ((-82, 82) if y1 - y0 > 250 else ())], art=DUNKEL)
    if k in (1, 3):
        korvette(f'{n}_m', (xi - w(mitte) * 0.45, mitte, 1.0), 90 if w(mitte) > 190 else 0)
    for j, (d, t) in enumerate(((-96, 0.3), (-96, 0.62), (96, 0.3), (96, 0.62)) if k != 1 else ((-112, 0.8), (112, 0.8))):
        jaeger(f'{n}_j{j}', (xi - w(mitte) * t, mitte + d, 0.9), F, 31, winkel=-90)
    # Zähne: oben vom Rand der Panzerdecks herab, unten vom Deck herauf, nur neben der Einflugbahn
    oben, unten = [], []
    for y in np.arange(y0 + 10, y1 - 8, 17.0):
        nah = abs(y - mitte) < 54
        x = xa(y) + 9
        h = 9 if nah else 24
        oben.append([(x - 5, y - 6, MAUL + 5), (x + 7, y - 6, MAUL + 5), (x + 7, y + 6, MAUL + 5), (x - 5, y + 6, MAUL + 5), (x - 2, y + 2, MAUL - h), (x, y + 2, MAUL - h), (x, y + 3.4, MAUL - h), (x - 2, y + 3.4, MAUL - h)])
        if not nah:
            unten.append([(x - 24, y - 5, -2), (x - 13, y - 5, -2), (x - 13, y + 5, -2), (x - 24, y + 5, -2), (x - 19, y + 1, 15), (x - 17, y + 1, 15), (x - 17, y + 2.4, 15), (x - 19, y + 2.4, 15)])
    kaesten(n + '_zahn_o', oben, art=HELL, fase=0.3)
    kaesten(n + '_zahn_u', unten, art=HELL, fase=0.3)
    kaesten(n + '_lippe', [klotz(xa(y) + 4, y, MAUL + 7.5, MAUL + 9.5, 7.6, 4) for y in np.arange(y0 + 12, y1 - 8, 24)], art=1.9)


ROTE = [  # Panzerplatten der oberen Decks, linke Seite, Bildpunkte
    [(540, 712), (500, 740), (470, 795), (463, 860), (544, 820)], [(545, 824), (463, 866), (459, 926), (556, 933), (554, 845)], [(459, 930), (452, 1030), (500, 1036), (558, 1036), (556, 938)], [(452, 1034), (447, 1076), (497, 1094), (528, 1070), (556, 1040)],
    [(446, 1080), (437, 1125), (433, 1300), (505, 1262), (597, 1195), (597, 1130), (578, 1085), (530, 1073), (497, 1098)], [(433, 1305), (431, 1395), (426, 1432), (597, 1546), (597, 1200), (505, 1267)],
    [(425, 1440), (414, 1565), (470, 1590), (550, 1668), (597, 1700), (597, 1558)], [(413, 1570), (388, 1862), (597, 1766), (597, 1705), (548, 1673), (468, 1595)], [(597, 1775), (365, 1877), (368, 1990), (362, 2026), (597, 2114), (597, 2045), (478, 1950), (595, 1874)], [(592, 1882), (483, 1950), (597, 2038)],
    [(360, 2035), (586, 2124), (490, 2170), (400, 2112), (366, 2098)], [(367, 2104), (398, 2116), (486, 2173), (373, 2226)], [(597, 2130), (365, 2236), (368, 2342), (420, 2325), (485, 2306), (500, 2265), (597, 2205)], [(368, 2347), (422, 2330), (487, 2311), (503, 2270), (597, 2210), (597, 2704), (505, 2645), (353, 2556), (361, 2450)],
    [(352, 2562), (505, 2652), (597, 2712), (597, 2770), (502, 2810), (333, 2660)], [(331, 2665), (310, 2890), (498, 2812)], [(597, 2780), (330, 2892), (288, 2925), (262, 3188), (410, 3120), (597, 3040)], [(597, 3048), (410, 3126), (266, 3194), (440, 3298), (546, 3360), (560, 3325), (597, 3300)],
    [(210, 3174), (440, 3308), (541, 3370), (541, 3440), (520, 3450), (355, 3352), (225, 3300)], [(226, 3305), (354, 3357), (517, 3454), (265, 3528), (238, 3380)], [(225, 3552), (541, 3502), (541, 3585), (480, 3590), (295, 3605)], [(300, 3609), (480, 3594), (541, 3590), (541, 3650), (566, 3682), (566, 3826), (420, 3710)],
    [(180, 3536), (335, 3640), (566, 3836), (566, 3972), (548, 3960), (300, 3766), (232, 3690)], [(296, 3778), (558, 3985), (566, 4033), (498, 4083), (270, 3925), (296, 3890)], [(567, 4040), (499, 4088), (566, 4134)], [(302, 3952), (500, 4092), (564, 4142), (568, 4195), (550, 4232), (432, 4228), (383, 4130), (322, 4010)],
    [(256, 3932), (298, 3952), (318, 4015), (380, 4135), (428, 4230), (490, 4320), (460, 4300), (400, 4262), (345, 4175), (272, 4090), (262, 3975)], [(566, 4272), (518, 4310), (504, 4362), (512, 4440), (546, 4493), (578, 4462), (574, 4362), (593, 4332)]]
GRUPPEN = [  # Turmplatten: Umriss, Spalten, Zeilen, Aufbau (grau = eigener Turm auf dem Landedeck)
    ('bug', [(626, 257), (576, 348), (576, 513), (626, 576), (676, 513), (676, 348)], [608], [329, 369, 409, 450, 490], 'rot'),
    ('bugflanke', [(347, 666), (301, 713), (301, 850), (347, 912), (394, 850), (394, 713)], [328, 365], [751, 791, 832], 'grau'),
    ('schulter', [(322, 1148), (274, 1200), (277, 1345), (328, 1408), (372, 1345), (370, 1200)], [304, 340], [1237, 1280, 1324], 'grau'),
    ('deckvorn', [(265, 1832), (219, 1882), (219, 2037), (265, 2088), (312, 2037), (312, 1882)], [247, 282], [1918, 1961, 2006], 'grau'),
    ('mitte', [(480, 2302), (432, 2362), (432, 2604), (478, 2664), (527, 2604), (527, 2362)], [461, 498], [2394 + 39 * k for k in range(6)], 'rot'),
    ('hinten', [(457, 2856), (409, 2928), (409, 3112), (457, 3164), (506, 3112), (506, 2928)], [439, 476], [2952, 2996, 3040, 3084], 'rot'),
    ('deckhinten', [(240, 3666), (191, 3735), (191, 3882), (242, 3952), (296, 3882), (296, 3735)], [221, 258], [3746, 3788, 3830, 3872], 'rot'),
    ('heck', [(455, 4303), (403, 4374), (403, 4506), (455, 4564), (507, 4506), (507, 4374)], [434, 472], [4392, 4436, 4483], 'rot')]
LTUERME = [(502, 1160), (482, 1550), (448, 1938), (327, 3350)]
HAUPTROHR = [(300, 590, -2), (262, 740, -4), (268, 870, -4), (246, 1000, -5), (228, 1150, -5), (222, 1300, -5), (212, 1450, -5), (204, 1600, -5), (186, 1750, -5), (176, 1900, -5), (166, 2100, -5), (157, 2300, -5), (152, 2500, -5), (147, 2650, -5), (138, 2900, -5), (134, 3100, -5),
             (130, 3300, -5), (128, 3500, -5), (126, 3650, -5), (131, 3770, -5), (152, 3860, -5), (172, 3950, -5), (190, 4030, -5), (216, 4110, -5), (252, 4200, -5), (292, 4270, -5), (312, 4360, -4), (336, 4480, -4)]
DORNEN = [((283, 575), (306, 670)), ((252, 735), (275, 820)), ((230, 870), (258, 960)), ((213, 1000), (242, 1090)), ((192, 1145), (228, 1240)), ((160, 1440), (198, 1540)), ((147, 1620), (186, 1725)), ((140, 1830), (172, 1920)), ((115, 1940), (160, 2040)), ((125, 2155), (158, 2230)), ((103, 2240), (148, 2370)),
          ((82, 2600), (130, 2700)), ((73, 2870), (126, 2960)), ((73, 3045), (122, 3130)), ((65, 3222), (118, 3330)), ((75, 3550), (116, 3650)), ((84, 3640), (124, 3730)), ((100, 3835), (152, 3920))]


def modell():
    bau.UNTERBILD[0], bau.STEIGUNG[0], bau.VERSATZ[0], bau.BILD[:] = False, 0.1, DX, [1254, 5016]
    u, wu = U.unten, rumpfwand(U)
    U.bauen('rumpf', art=DUNKEL, voll=True, seite=470)
    NASE.bauen('nase', art=DUNKEL, voll=True, seite=230)
    schale()
    # ---- geschlossene Abschnitte zwischen den Kiefern: vorn bis zu den Hangars, Kern in der Mitte, hinten
    for n, zeilen in (('vorn', [(640, 130), (760, 140), (1000, 150), (1250, 168), (1400, 172), (1558, 176)]), ('kern', [(1550, KERN), (3300, KERN)]), ('hinten', [(3294, 352), (3530, 330), (3570, 404), (3900, 400), (3960, 340), (4100, 300), (4230, 200), (4480, 190), (4540, 150)])):
        schlauch('block_' + n, [[(M - w, y, -3), (M + w, y, -3), (M + w, y, MAUL + 2), (M - w, y, MAUL + 2)] for y, w in zeilen], spiegeln=False, art=DUNKEL, proj=False, fase=1.0)
    bw = lambda y, z: M - float(np.interp(y, [640, 760, 1000, 1250, 1400, 1558], [130, 140, 150, 168, 172, 176]))
    fenster('fenster_vorn', bw, 660, 1550, (14, 22, 30, 38, 46), F, breit=12.0, hoch=0.8, abstand=34, an=0.5, saat=2)
    bh = lambda y, z: M - float(np.interp(y, [3294, 3530, 3570, 3900, 3960, 4100, 4230, 4480], [352, 330, 404, 400, 340, 300, 200, 190]))
    fenster('fenster_hinten', bh, 3310, 3520, (14, 24, 34, 44), F, breit=12.0, hoch=0.8, abstand=34, an=0.5, saat=3)
    fenster('fenster_hinten2', bh, 3960, 4470, (14, 24, 34, 44), F, breit=12.0, hoch=0.8, abstand=34, an=0.5, saat=4)
    for k, (y0, y1) in enumerate(HALLEN):
        hangar(k, y0, y1)
    # der dicke Pfeiler zwischen erstem und zweitem Hangar trägt das graue Turmdeck
    kaesten('pfeiler', [klotz(M - (KERN + OBEN(1960) - 14) / 2, 1961, 0, MAUL, (OBEN(1960) - 14 - KERN) / 2, 112)], art=DUNKEL, fase=1.0)
    fenster('fenster_pfeiler', lambda y, z: M - OBEN(1960) + 14, 1856, 2066, (12, 20, 28, 36, 44), F, breit=12.0, hoch=0.8, abstand=34, an=0.6, saat=9)
    # ---- rote Panzerdecks
    for k, p in enumerate(ROTE):
        platte(f'panzer{k}', q(p), deck, 9 + (k * 5) % 3, 10, kipp=(0, 0.004), fase=1.6, schraeg=3)
    for n, umriss, sp, ze, art in GRUPPEN:
        cx, cy = np.mean(umriss, axis=0)
        cx -= DX
        oben = lambda x, y, n=n: (NASE.oben if n == 'bug' else deck)(x, y)
        y0 = ze[0]
        if art == 'grau':
            zb = {'bugflanke': 62, 'schulter': 95, 'deckvorn': 72}[n]
            unten = [(-3, 1.06), (10, 1.0), (zb - 12, 0.84), (zb - 5, 0.92)]
        else:
            tief = min(oben(x - DX, y) for x, y in umriss)
            zb = max(max(oben(x - DX, y) for x, y in umriss) + 15, {'heck': 150, 'mitte': 181, 'hinten': 236}.get(n, 0))
            unten = [(tief - 6, 1.0), (tief + (zb - tief) * 0.55, 0.9), (zb - 5, 0.95)]
        stufe = lambda y, zb=zb, y0=y0: zb + 0.2 * (y - y0)  # jede Reihe steht höher als die davor: alle schießen nach vorn
        schlauch('turmblock_' + n, [[(cx + (x - DX - cx) * e, cy + (y - cy) * e, h + (0 if k == 0 else 0.2 * (y - y0) * (k / (len(unten) - 1)))) for x, y in umriss] for k, (h, e) in enumerate(unten)], art=DUNKEL, proj=False, fase=1.0, spiegeln=n != 'bug')
        platte('turmplatte_' + n, q(umriss), lambda x, y: stufe(y), 0, 8, art=DUNKEL if art == 'grau' else ROT, voll=True, fase=1.4, schraeg=3, spiegeln=n != 'bug')
        if art == 'grau':
            for y in (umriss[1][1] + 20, umriss[2][1] - 20):  # Laufgänge hinüber zum Rumpf
                x1 = M - OBEN(y) + 4
                if x1 - cx > 50:
                    balken(f'gang_{n}{y}', (cx + 30, y, 40), (x1, y, 44), 12, 10, art=DUNKEL)
                    leiste(f'ganglicht_{n}{y}', (cx + 46, y - 6.2, 44), (x1 - 3, y - 6.2, 47), 1.2, 1.6, art=1.9, fase=0)
        if zb > 140:
            (xl, _), (xr, _) = umriss[1], umriss[4]
            for s, xs in ((-1, xl), (1, xr)):
                for k in range(5):
                    y = umriss[1][1] - 10 + k * (umriss[2][1] - umriss[1][1]) / 5
                    h = (stufe(y) - 8 - tief) * (0.92 - 0.10 * (k % 2))
                    flosse(f'bastion_{n}{s}{k}', xs - DX + s * 7, [(y, tief - 20), (y + 6, tief + 8), (y + 34, tief + h * 0.8), (y + 62, tief + h), (y + 58, tief + h * 0.55), (y + 52, tief - 20)], 9, tief, s * 0.10, art=ROT if k % 2 == 0 else DUNKEL)
                    leiste(f'bastionlicht_{n}{s}{k}', (xs - DX + s * 9, y + 54, tief + 6), (xs - DX + s * (9 - 0.05 * h), y + 59, tief + h * 0.5), 1.6, 1.6, art=1.9, fase=0)
        if n != 'bug':
            e0, e1 = (0.99, 0.86) if art == 'grau' else (0.985, 0.9)
            (xl, ya), (_, yb) = umriss[1], umriss[2]
            tief0 = 0 if art == 'grau' else tief
            hoehe = zb - 12 - tief0
            for s in (-1, 1):
                wand_x = lambda y, z, s=s: cx + s * abs(xl - DX - cx) * float(np.interp(z, [tief0 + 6, tief0 + hoehe], [e0, e1]))
                for j in range(2 if art == 'grau' else 0):
                    for k in range(4):
                        ym, zm = ya + (k + 0.5) * (yb - ya) / 4, tief0 + hoehe * (0.26 + 0.42 * j)
                        kaesten(f'schuerze_{n}{s}{j}{k}', [klotz(wand_x(ym, zm) + s * 1.5, ym, zm - hoehe * 0.17, zm + hoehe * 0.17, 3, (yb - ya) / 8 - 2.2, 1)], art=DUNKEL, fase=0.6)
        for x in sp:
            for y in ze:
                kleinsockel(x - DX, y, stufe(y) + 2, 11)
                if x == sp[0]:
                    x1 = 2 * M - (x - DX) if n == 'bug' else sp[-1] - DX
                    leiste(f'stufe_{n}{y}', (x - DX - 13, y + 19, stufe(y + 19) + 1), (x1 + 13, y + 19, stufe(y + 19) + 1), 2.4, 3, art=DUNKEL, spiegeln=n != 'bug')
    for k, (x, y) in enumerate(LTUERME):
        x -= DX
        z = (122, 142, 162, 134)[k]
        za = deck(x, y)
        trommel(f'barbette{y}', x, y, za, [(50, -12), (49, 6), (43, 12), (40, z - za - 7), (43, z - za - 3), (37, z - za - 2)], seiten=12, art=ROT, proj=False, fase=0.9)
        for i in range(12):
            a = 2 * np.pi * i / 12
            leiste(f'barbrippe{y}_{i}', (x + 47 * np.sin(a), y + 47 * np.cos(a), za + 4), (x + 42 * np.sin(a), y + 42 * np.cos(a), z - 3), 6, 6, art=DUNKEL)
        turmsockel(x, y, z, 27, tief=9)
    # ---- Bug: Keilplatten, leuchtendes Auge, Spieße
    platte('bugplatte', q([(573, 352), (462, 496), (497, 528), (573, 514)]), NASE.oben, 6, 9, fase=1.5)
    platte('bugplatte2', q([(498, 531), (560, 522), (574, 517), (600, 560), (560, 596), (520, 590)]), NASE.oben, 4, 8, art=DUNKEL, voll=True, fase=1.2)
    spiess('hauptspiess', [(ACHSE, 10, 18, 2, 3), (ACHSE, 60, 24, 22, 16), (ACHSE, 120, 30, 40, 26), (ACHSE, 168, 34, 50, 28)], spiegeln=False)
    for n, w in (('a', [(600, 76, 10, 3, 4), (586, 140, 18, 20, 20), (570, 220, 26, 28, 28), (548, 330, 34, 34, 34), (520, 440, 38, 30, 30)]), ('b', [(578, 150, -2, 3, 4), (556, 240, 2, 20, 18), (528, 350, 6, 26, 24), (500, 470, 8, 26, 24)]),
                 ('c', [(516, 198, 4, 3, 4), (514, 250, 8, 18, 18), (508, 330, 12, 22, 22), (490, 440, 16, 24, 24), (462, 560, 14, 24, 24)]), ('d', [(453, 328, 4, 3, 4), (450, 380, 8, 18, 18), (442, 460, 12, 24, 24), (424, 570, 12, 26, 26), (408, 660, 8, 26, 24)]),
                 ('e', [(405, 395, 2, 3, 4), (398, 450, 6, 18, 18), (388, 530, 10, 26, 24), (376, 620, 8, 30, 24), (366, 700, 4, 28, 20)]), ('f', [(486, 300, -6, 3, 4), (476, 380, -4, 18, 16), (462, 480, -2, 24, 20), (440, 590, -2, 26, 20)])):
        spiess('spiess_' + n, w)
        p = np.array(w)[1:]
        spiess('unterspiess_' + n, [(x + 6, y + 30, -z - 8 - 6 * i, b * 0.9, h * 0.9) for i, (x, y, z, b, h) in enumerate([w[0]] + [tuple(v) for v in p])], proj=False, art=ROT if n in 'ace' else DUNKEL)
    for k, (x0, y0, x1, y1, z) in enumerate(((572, 300, 470, 312, 12), (560, 352, 440, 360, 14), (500, 430, 384, 452, 10), (470, 520, 372, 540, 8), (430, 610, 330, 630, 4))):
        balken(f'bugspant{k}', (x0 - DX, y0, z + 8), (x1 - DX, y1, z), 9, 12)
        kaesten(f'bugspantlicht{k}', [klotz(x0 - DX + (x1 - x0) * t, y0 + (y1 - y0) * t - 4.8, z + 10, z + 13, 2.2, 0.7) for t in (0.3, 0.55, 0.8)], art=1.9)
    drehteil('auge_fassung', (M, 245, 40), (M, 172, 40), [(0, 20), (0.1, 27), (0.6, 24), (1, 10)], seiten=20, spiegeln=False, proj=False, art=DUNKEL)
    kugel('auge', (M, 205, 52), 17, art=7.0, spiegeln=False)
    for s in (-1, 1):
        leiste(f'augenlid{s}', (M + s * 6, 168, 58), (M + s * 24, 236, 60), 8, 9, art=ROT, spiegeln=False)
    for x, y0, y1 in ((388, 566, 668),):  # blaue Leuchtröhren am Anfang der Landedecks
        leiste('leuchtroehre', (x - DX, y0, 6), (x - DX, y1, 6), 9, 6, art=7.0, fase=0)
    balken('bugarm', (582 - DX, 574, 92), (468 - DX, 742, 98), 44, 22, art=DUNKEL, voll=True)
    balken('bugarm2', (468 - DX, 738, 98), (460 - DX, 800, 92), 34, 22, art=DUNKEL, voll=True)
    # ---- Kopf: Flugleitung über dem Bug
    schlauch('kopf', [[(M - w, y, 84), (M + w, y, 84), (M + w * 1.04, y, z - 12), (M + w * 0.72, y, z), (M - w * 0.72, y, z), (M - w * 1.04, y, z - 12)] for y, w, z in ((582, 22, 102), (640, 25, 110), (684, 64, 128), (760, 60, 138), (900, 64, 138), (985, 42, 128), (1045, 18, 112))], spiegeln=False, voll=True, seite=40, fase=1.5)
    kommandoturm('fl', 800, 960, 34, 134, 226, F, schuppen=3, hoch=5, reihen=1)
    mast('funk_fl', M, 985, 126, MT(34), F, spiegeln=False)
    for s in (-1, 1):
        kuppel(f'kuppel_kopf{s}', M + s * 20, 785, 137, 12, spiegeln=False, art=HELL)
    gitter('kopfgitter', [(M - 14, 690), (M + 14, 690), (M + 14, 740), (M - 14, 740)], lambda x, y: 130 + (y - 690) * 0.1, 9, 4, 3, spiegeln=False)
    # ---- leuchtende Mittelrinne
    ys = np.arange(1090, 3290, 50.0)
    kaesten('rinne', [klotz(M, y, KANTE(y) + 8, KANTE(y) + 15 + (i * 7) % 5, 19, 19, 2) for i, y in enumerate(ys)], art=HELL, spiegeln=False, voll=True, proj=True, fase=0.5)
    kaesten('rinnenlicht', [klotz(M + s * 22.5, y + 25, KANTE(y) + 10, KANTE(y) + 14, 1.6, 6) for y in ys for s in (-1, 1)], art=1.9, spiegeln=False)
    kaesten('rinnenglut', [klotz(M, y, KANTE(y) + 9, KANTE(y) + 16.5, 12, h) for y, h in ((1135, 34), (1640, 17), (2235, 20), (2335, 12))], art=1.85, spiegeln=False)
    rohrweg('rinnenrohr', [(M - 17, y, KANTE(y) + 20) for y in np.linspace(1160, 3280, 14)], 2.6, seiten=8, muffen=np.linspace(0.03, 0.97, 20))
    # ---- Landeplatz für ein M-Schiff
    zp = deck(M, 3475) + 2
    acht = [(576, 3312), (676, 3312), (706, 3342), (706, 3612), (676, 3640), (576, 3640), (546, 3612), (546, 3342)]
    platte('landeplatz', q(acht), lambda x, y: zp, 0, 16, art=DUNKEL, voll=True, fase=1.0, spiegeln=False)
    for k in range(8):
        a, b = acht[k], acht[(k + 1) % 8]
        balken(f'platzrand{k}', (a[0] - DX, a[1], zp + 1.5), (b[0] - DX, b[1], zp + 1.5), 9, 7, spiegeln=False)
    kaesten('platzlicht', [klotz(M + s * 64, y, zp - 0.3, zp + 1.4, 1.6, 4) for s in (-1, 1) for y in range(3350, 3620, 20)] + [klotz(M + x, y, zp - 0.3, zp + 1.4, 4, 1.6) for x in range(-40, 41, 16) for y in (3328, 3624)], art=TUERKIS, spiegeln=False)
    for y in (3446, 3500):
        kaesten(f'halteklaue{y}', [klotz(540 - DX - 8, y, zp - 8, zp + 9, 30, 7, 1)], art=DUNKEL, voll=True, proj=True, fase=0.8)
    # ---- Kommandoturm achtern: der erhobene Kopf über dem ganzen Schiff
    schlauch('turmfuss', [[(M - a * e, y, z) for a, z in ((60, 100), (56, 128), (46, 138))] + [(M + a * e, y, z) for a, z in ((46, 138), (56, 128), (60, 100))] for y, e in ((3690, 0.55), (3760, 1.0), (4240, 1.0), (4300, 0.6))], fase=2, art=DUNKEL, proj=False, spiegeln=False)
    kommandoturm('ko', 3880, 4230, 62, 136, 330, F, schuppen=5, hoch=7, reihen=3, glasteil=3.4)
    for s in (-1, 1):
        kuppel(f'kuppel_bt{s}', M + s * 30, 3790, 138, 15, spiegeln=False, art=DUNKEL)
        mast(f'funk{s}', M + s * 26, 4262, 136, MT(60), F, spiegeln=False)
        drehteil(f'radar{s}', (M + s * 30, 4284, 168), (M + s * 30, 4270, 171), [(0, 2), (0.3, 7), (1, 14), (1.02, 12), (0.5, 3)], seiten=20, proj=False, spiegeln=False)
        leiste(f'radarfuss{s}', (M + s * 30, 4286, 130), (M + s * 30, 4286.01, 168), 5, 5, art=DUNKEL, spiegeln=False)
    kleinkram('turmkram', [(M - 42, 3800), (M + 42, 3800), (M + 42, 3880), (M - 42, 3880)], lambda x, y: 138, 14, F, 11, groesse=(5, 16), hoch=(2, 6), frei=[(M - 30, 3790, 20), (M + 30, 3790, 20)], spiegeln=False)
    # ---- Landedecks: Aufbauten, Leitlichter am Rand, Schiebetore aus dem Bild
    rand = np.arange(930, 3540, 26.0)
    kaesten('decklicht', [klotz(M - DECK(y) + 16, y, -0.6, 1.4, 1.6, 5) for y in rand], art=TUERKIS)
    kaesten('reling', [klotz(M - DECK(y) + 9, y + 13, -2, 7, 1.6, 1.6) for y in rand], art=DUNKEL)
    for k, (x, y, a, b, h) in enumerate(((388, 1452, 17, 28, 26), (371, 1788, 15, 42, 24), (335, 2010, 20, 24, 30), (330, 2265, 26, 28, 26), (325, 2486, 18, 26, 24), (290, 2815, 24, 38, 26), (245, 3060, 18, 40, 22))):  # Andockköpfe mit blauem Licht
        kaesten(f'dockkopf{k}', [klotz(x - DX, y, -2, h * 0.55, a, b, 2)], art=DUNKEL, voll=True, proj=True, fase=1.0)
        kaesten(f'docklicht{k}', [klotz(x - DX, y + b + 1, 4, 8, a * 0.8, 1.4)], art=7.0)
    for n, p, zahl in (('vorn', [(304, 920), (400, 920), (396, 1140), (300, 1140)], 22), ('mitte', [(282, 1416), (372, 1416), (340, 1560), (268, 1560)], 12), ('hinten', [(186, 3300), (226, 3300), (250, 3520), (186, 3520)], 12)):
        kleinkram('deckkram_' + n, q(p), lambda x, y: -0.5, zahl, F, len(n), groesse=(4, 20), hoch=(2, 8))
    for k, y in enumerate((960, 1030, 1100, 1490)):
        jaeger(f'deckjaeger{k}', ((352, 356, 346, 318)[k] - DX, y, 1.0), F, 31, winkel=-90 if k % 2 else -70)
    # ---- Außenrippen mit Dornen: der Unterkiefer
    rohrweg('hauptrohr', [(x - DX, y, z) for x, y, z in HAUPTROHR], 11, seiten=14, muffen=np.linspace(0.015, 0.985, 58), voll=True)
    rohrweg('unterrohr', [(x - DX + 20, y, z - 26) for x, y, z in HAUPTROHR], 7, seiten=10, muffen=np.linspace(0.03, 0.97, 30), proj=False)
    rohrweg('innenrohr', [(x - DX + 26, y, z + 3) for x, y, z in HAUPTROHR[3:-2]], 5, seiten=8, muffen=np.linspace(0.03, 0.97, 30))
    hr = np.array(HAUPTROHR)
    fuss = lambda y: float(np.interp(y, hr[:, 1], hr[:, 0])) - DX
    for k, y in enumerate(np.arange(640, 4460, 74.0)):
        x = fuss(y)
        x1 = M - DECK(y)
        balken(f'spant{k}', (x1 + 14, y + 6, -9), (x - 3, y, -7), 15, 17, art=DUNKEL)
        spiess(f'rippe{k}', [(x + DX - 7, y - 30, -18, 3, 4), (x + DX - 4, y, -28, 14, 18), (x1 + DX + 22, y + 26, -62, 16, 24)], proj=False, art=ROT if k % 3 == 0 else DUNKEL)
        if k % 2 == 0:
            kaesten(f'spantlicht{k}', [klotz(x + (x1 - x) * 0.5, y - 5, -2, 1.5, 4, 1.4)], art=1.9)
    for k, ((x0, y0), (x1, y1)) in enumerate(DORNEN):
        xf = fuss(y1) + DX
        spiess(f'dorn{k}', [(x0, y0, 22, 2, 3), (x0 + (xf - x0) * 0.25, y0 + (y1 - y0) * 0.25, 18, 11, 13), (x0 + (xf - x0) * 0.7, y0 + (y1 - y0) * 0.7, 6, 17, 20), (xf + 4, y1, -4, 20, 22)])
        spiess(f'unterdorn{k}', [(x0 + 22, y0 + 44, -58, 2, 3), (x0 + 30, y0 + 64, -52, 10, 12), (xf + 16, y1 + 40, -34, 18, 20)], proj=False, art=HELL)
        kaesten(f'dornlicht{k}', [klotz(x0 + (xf - x0) * 0.7 - DX, y0 + (y1 - y0) * 0.7, 15, 17.5, 1.8, 5)], art=1.9)
    # ---- Heck: Triebwerke in zwei Reihen, Klauen
    schlauch('heckblock', [[(M - w, y, -70), (M + w, y, -70), (M + w * 1.05, y, 0), (M + w * 0.9, y, z), (M - w * 0.9, y, z), (M - w * 1.05, y, 0)] for y, w, z in ((4440, 190, 70), (4540, 176, 62), (4640, 168, 54), (4668, 164, 44))], spiegeln=False, voll=True, seite=140, fase=2)
    for n, x, kw in (('l', 516 - DX, {}), ('m', M, {'spiegeln': False})):
        drehteil('kammer_' + n, (x, 4690, 24), (x, 4500, 30), [(0, 47), (0.1, 50), (0.14, 46), (0.24, 46), (0.28, 41), (0.8, 41), (0.84, 46), (1, 34)], seiten=26, voll=True, rund=(x, 24), **kw)
        kaesten('kammerglut_' + n, [klotz(x, 4548 + k * 10.5, 62, 70.5, 15, 3.4, 1) for k in range(9)], art=1.95, **kw)
        for j, z in ((0, 24), (1, -66)):
            duese(f'duese_{n}{j}', x, z, 50 - 5 * j, 4660 - 20 * j, 4756 - 26 * j, 4770 - 20 * j, schaufeln=20, **{**kw, 'proj': j == 0} if False else kw)
    for s in (-1, 1):
        kaesten(f'triebwerkssteg{s}', [klotz(M + s * 55, 4640, -40, 60, 8, 70, 2)], art=DUNKEL, spiegeln=False, fase=1)
    klaue = [(255, 4498), (350, 4546), (392, 4472), (414, 4570), (412, 4700), (440, 4776), (456, 4936), (444, 4934)]
    kissen('klaue', q(klaue), lambda x, y: 4, lambda x, y: 20, rand=7, kante=0.35, voll=True)
    for k, p in enumerate(([(262, 4508), (348, 4550), (372, 4590), (352, 4650), (318, 4622)], [(354, 4546), (390, 4480), (410, 4572), (408, 4694), (376, 4590)], [(322, 4630), (354, 4656), (374, 4598), (404, 4700), (432, 4778), (440, 4900), (390, 4800)])):
        platte(f'klauenplatte{k}', q(p), lambda x, y: 22, 7, 8, art=DUNKEL, voll=True, fase=1.3)
    kissen('klaue_u', [(x - DX + 30, y + 10) for x, y in klaue], lambda x, y: -44, lambda x, y: 20, rand=7, kante=0.35, proj=False, art=DUNKEL)
    for k, (x, y, b) in enumerate(((330, 4590, 60), (372, 4660, 62), (404, 4745, 54), (430, 4840, 34))):
        kaesten(f'klauensteg{k}', [klotz(x - DX + 4, y, -44, 6, b / 2, 11, 2)], art=ROT if k % 2 else DUNKEL, fase=1)
    platte('heckstreif', q([(418, 4590), (446, 4580), (462, 4640), (444, 4760), (424, 4740)]), lambda x, y: 34, 12, 26, fase=1.4)
    rohrweg('klauenrohr', [(252 - DX, 4492, 14), (300 - DX, 4610, 12), (352 - DX, 4740, 10), (404 - DX, 4850, 8), (452 - DX, 4944, 6)], 8, seiten=10, muffen=np.linspace(0.05, 0.95, 12), voll=True)
    leiste('klauenarm', (392 - DX, 4500, 0), (470 - DX, 4480, 0), 50, 30, art=DUNKEL)
    flosse('heckflosse', 300 - DX, [(4040, 30), (4300, 170), (4350, 176), (4330, 20)], 12, 30, -0.30)
    flosse('heckflosse_i', 308 - DX, [(4070, 30), (4285, 140), (4312, 140), (4290, 24)], 19, 30, -0.30, art=DUNKEL)
    balken('flossenfuss', (306 - DX, 4060, 26), (306 - DX, 4330, 22), 30, 26, art=DUNKEL)
    leiste('flossenlicht', (300 - DX - 43.5, 4338, 175), (300 - DX - 43.5, 4349, 175), 4, 4, art=2.5, fase=0)
    # ---- Flanken: Panzergürtel, Fenster, Steuerdüsen, Rettungskapseln
    for n, y0, y1, zz in (('a', 1000, 1560, ((-40, -24), (-62, -44))), ('b', 1560, 3300, ((-40, -24), (-62, -44))), ('c', 3300, 4300, ((-40, -24), (-62, -44)))):
        wandfeld('guertel_' + n, wu, y0, y1, zz, F, saat=ord(n), laenge=(24, 70), dicke=(1.5, 3.5), luecke=1.2)
    for n, y0, y1, zz in (('a', 1000, 2000, (-74, -84)), ('b', 2050, 3250, (-74, -84, -94)), ('c', 3300, 4250, (-74, -84))):
        fenster('fenster_u' + n, wu, y0, y1, zz, F, breit=12.0, hoch=0.8, abstand=34, an=0.45, saat=ord(n))
    for y0, y1, n in ((1100, 1550, 'a'), (1600, 2050, 'b'), (2080, 2700, 'c'), (2700, 3150, 'd'), (3580, 3880, 'e')):
        fenster('fenster_s' + n, schalenwand, y0, y1, (MAUL + 14, MAUL + 22, MAUL + 30), F, breit=12.0, hoch=0.8, abstand=34, an=0.5, saat=ord(n) + 5)
    for y in (760, 1520, 2340, 3180, 4160):
        duesenblock(f'steuer{y}', wu(y, -18), y, -18, F, r=2.4)
    # ---- Unterseite: Kielträger mit Fenstern, Panzerschuppen, Tanks, Kühlrippen, großes Bodentor
    kiel = kurve((500, 30), (900, 54), (1600, 70), (3200, 74), (4000, 60), (4400, 36))
    schlauch('kiel', [[(M - w, y, TIEF(y) + 14), (M + w, y, TIEF(y) + 14), (M + w * 0.8, y, TIEF(y) - 26), (M - w * 0.8, y, TIEF(y) - 26)] for y, w in [(y, kiel(y)) for y in (500, 900, 1600, 2000)]], art=ROT, proj=False, fase=2, spiegeln=False)
    schlauch('kiel2', [[(M - w, y, TIEF(y) + 14), (M + w, y, TIEF(y) + 14), (M + w * 0.8, y, TIEF(y) - 26), (M - w * 0.8, y, TIEF(y) - 26)] for y, w in [(y, kiel(y)) for y in (2640, 3200, 4000, 4400)]], art=ROT, proj=False, fase=2, spiegeln=False)
    for n, y0, y1 in (('v', 700, 1980), ('h', 2660, 4300)):
        fenster('fenster_kiel' + n, lambda y, z: M - kiel(y) * float(np.interp(z - TIEF(y), [-26, 14], [0.8, 1.0])), y0, y1, (TIEF((y0 + y1) / 2) - 8, TIEF((y0 + y1) / 2) - 16), F, breit=12.0, hoch=0.8, abstand=34, an=0.5, saat=60)
    for k, y in enumerate(range(760, 4300, 236)):
        y1 = y + 224
        w0, w1 = DECK(y), DECK(y1)
        platte(f'bauchplatte{k}', [(M - w0 * 0.20, y + 10), (M - w0 * 0.40, y), (M - w1 * 0.40, y1 - 24), (M - w1 * 0.20, y1)], u, 9, 12, kipp=(0, 0.02), unten=True, proj=False, art=DUNKEL if k % 3 == 1 else ROT, fase=1.6)
        platte(f'bauchflanke{k}', [(M - w0 * 0.43, y + 30), (M - w0 * 0.72, y + 46), (M - w1 * 0.72, y1 + 10), (M - w1 * 0.43, y1 - 8)], u, 8, 11, kipp=(0, 0.02), unten=True, proj=False, art=ROT if k % 3 == 1 else DUNKEL, fase=1.6)
    bauchhangar('bodentor', 'rumpf', M - 58, M + 58, 2040, 2600, -164, 92, F, tore=True)
    korvette('bodenschiff', (M, 2200, -92), 0, spiegeln=False)
    korvette('bodenschiff2', (M, 2450, -92), 180, spiegeln=False)
    for s in (-1, 1):
        for k, (y0, y1) in enumerate(((1100, 1500), (1540, 1940), (2760, 3160), (3200, 3600))):
            zt = TIEF((y0 + y1) / 2) + 6
            drehteil(f'tank{s}{k}', (M + s * 112, y1, zt), (M + s * 112, y0, zt), [(0, 8), (0.02, 20), (0.06, 27), (0.94, 27), (0.98, 20), (1, 8)], seiten=20, art=HELL if k % 2 else ROT, proj=False, spiegeln=False)
            for y in range(y0 + 40, y1, 60):
                schelle(f'tankband{s}{k}{y}', M + s * 112, y, zt, 29, 8, spiegeln=False)
    for k in range(16):
        y = 3680 + k * 22
        leiste(f'kuehler{k}', (M - DECK(y) * 0.74, y, u(M - DECK(y) * 0.74, y) - 6), (M - DECK(y) * 0.46, y, u(M - DECK(y) * 0.46, y) - 14), 6, 12, art=DUNKEL)
    flosse('kielflosse', M, [(3300, -180), (3620, -290), (3800, -306), (4040, -176)], 26, -180, 0, art=ROT, spiegeln=False)
    fenster('kielfenster', lambda y, z: M - 13.6, 3560, 3820, (-206, -216, -226, -236), F, breit=12.0, hoch=0.8, abstand=34, saat=51)
    for k, (x, y) in enumerate(((210, 1000), (240, 1700), (250, 2640), (270, 3260), (210, 4100))):
        kuppel(f'flakkuppel{k}', M - x, y, u(M - x, y) - 3, 16, unten=True)
    kuppel('bauchkuppel', M, 820, TIEF(820) - 24, 26, unten=True, spiegeln=False)
    for s in (-1, 1):
        leiste(f'antenne_u{s}', (M + s * 30, 1300, TIEF(1300) - 24), (M + s * 38, 1330, TIEF(1300) - 110), 2.6, 2.6, art=DUNKEL, spiegeln=False)
