"""Schwere Türme (L) der Split: Plasma, Boson, Neutron, Tau, Schlächter und Raketensilo, nach den Bildern in src/assets/sprites/split-lturm-*.

Kranz, Panzerschalen, Gabel und Heck sind bei allen gleich, das Geschütz in der Mitte wechselt. Gruppen wie bei den M-Türmen: 0 Fuß, 1 dreht sich, 2 hebt sich.
"""
from teile import *  # noqa: F403

ACHSE, ZAPFEN, RADIUS = (512, 690, 0), (512, 638, 122), 268
LAUFACHSE = (512, 120, 122)
ZR = 122  # Höhe der Rohrmitte
P = lambda *p: [((x - 450) * 0.687 + 512, (y - 476) * 0.687 + 690) for x, y in p]  # Maße aus der Übersicht des Schlächters
GOLD = HELL


def unterbau(t):
    t.fuss(36, [(24, 7, 7, True), (42, 6, 9, False), (62, 9, 7, True), (84, 7, 9, False), (106, 9, 7, True), (128, 7, 9, False), (148, 9, 7, True), (168, 7, 8, False)])
    t.block('schale', 1, P((188, 236), (246, 180), (263, 196), (263, 244), (242, 300), (242, 452), (263, 492), (263, 588), (240, 626), (263, 642), (250, 782), (204, 742), (150, 664), (106, 612), (96, 480), (96, 396), (106, 304)), 28, 112, 14)
    t.block('kamm', 1, P((196, 262), (244, 212), (250, 240), (232, 300), (232, 450), (246, 500), (246, 600), (226, 640), (232, 720), (190, 690), (226, 610), (226, 320)), 100, 142, 6)
    t.block('gabel', 1, P((276, 206), (322, 206), (322, 292), (306, 352), (306, 456), (274, 456), (250, 420), (250, 330), (262, 240)), 30, 158, 9)
    t.block('heck', 1, P((338, 592), (562, 592), (562, 642), (610, 690), (610, 792), (542, 804), (358, 804), (290, 792), (290, 690), (338, 642)), 28, 92, 7, spiegeln=False)
    GRUPPE[0] = 1
    x = P((248, 398), (330, 398))
    drehteil('lager', (x[0][0] - 4, 636, ZR), (x[1][0], 636.01, ZR), [(0, 26), (0.06, 36), (0.24, 36), (0.28, 28), (0.62, 28), (0.66, 34), (0.84, 34), (0.9, 24), (1, 24)], seiten=24, art=DUNKEL, proj=False)
    drehteil('lagergold', (x[0][0] + 6, 636, ZR), (x[0][0] + 13, 636.01, ZR), [(0, 37.5), (1, 37.5)], seiten=24, art=GOLD, proj=False)
    kupfer = P((370, 672), (530, 672))
    drehteil('spule', (kupfer[0][0], 825, 100), (kupfer[1][0], 825.01, 100), [(0, 9), (0.04, 15), (0.28, 15), (0.3, 19), (0.38, 19), (0.4, 15), (0.6, 15), (0.62, 19), (0.7, 19), (0.72, 15), (0.96, 15), (1, 9)], seiten=18, art=ROT, proj=False, spiegeln=False)
    for k, pfad in enumerate(([(284, 470, 120), (284, 530, 112), (300, 546, 104), (352, 548, 96)], [(316, 470, 124), (318, 570, 116), (306, 620, 104), (318, 680, 98), (334, 760, 94)])):
        q = P(*[(a, b) for a, b, _ in pfad])
        schlauch(f'leitung{k}', [[(x + 7 * np.cos(w), y, z + 7 * np.sin(w)) for w in np.linspace(0, 6.283, 9)[:-1]] for (x, y), (_, _, z) in zip(q, pfad)], art=DUNKEL, fase=0, proj=False)
    gitter('heckgitter', P((426, 716), (474, 716), (474, 786), (426, 786)), lambda x, y: 93, 8, 6, 4, spiegeln=False)
    for k in range(3):
        schlitz(f'kammlicht{k}', P((214, 360 + k * 70))[0] + (144,), P((214, 400 + k * 70))[0] + (144,), 5, 2.0)


def silhouette(art):
    """Halbe Breite des Rohrs je Höhe im Bild, auf das Maß des Modells gebracht: [(y, r)]."""
    a = cv2.imread(f'{HIER}/../../src/assets/sprites/split-lturm-rohr-{art}-ki.webp', cv2.IMREAD_UNCHANGED)[..., 3] > 128
    f = 640 / a.shape[0]
    b = a.sum(1) / 2 * f
    zeilen = np.flatnonzero(b > 2)
    p = np.array([(36 + y * f, b[y]) for y in zeilen], np.float32)
    return [tuple(map(float, q)) for q in cv2.approxPolyDP(p[:, None], 1.3, False)[:, 0]]


def lathe(name, punkte, z=ZR, **kw):
    y0, y1 = punkte[0][0], punkte[-1][0]
    drehteil(name, (M, y0, z), (M, y1, z), [((y - y0) / (y1 - y0), max(r, 1)) for y, r in punkte], **{'seiten': 32, 'spiegeln': False, 'rund': (M, z), **kw})


def fenster_rund(name, ya, yb, r, art, winkel=(0, 62, -62, 180), breit=7, z=ZR):
    """Leuchtschlitze längs auf einem runden Rohr."""
    for k, w in enumerate(winkel):
        s, c = np.sin(np.radians(w)), np.cos(np.radians(w))
        leiste(f'{name}{k}', (M + s * r, ya, z + c * r), (M + s * r, yb, z + c * r), breit, breit, art=art, fase=0, spiegeln=False)


Y = lambda t: 36 + 640 * t  # Anteil der Rohrlänge im Bild


def wiege(t, r, y0=560, y1=742):
    """Kasten, der das Rohr trägt und mit ihm wippt; liegt in der Gabel."""
    t.block('wiege', 2, voll([(M, y0), (M - r * 0.8, y0), (M - r - 12, y0 + 34), (M - r - 12, y1 - 30), (M - r * 0.7, y1), (M, y1)]), 62, ZR + r * 0.35, 6, spiegeln=False)
    GRUPPE[0] = 2
    drehteil('welle', (M - 100, 638, ZR), (M + 100, 638.01, ZR), [(0, 24), (1, 24)], seiten=20, proj=False, spiegeln=False)
    for k in (-1, 1):  # Rohrbremsen links und rechts unter dem Rohr
        drehteil(f'bremse{k}', (M + k * (r + 4), 690, 92), (M + k * (r + 4), y0 - 90, 92), [(0, 11), (0.05, 14), (0.55, 14), (0.56, 8), (0.95, 8), (0.96, 11), (1, 11)], seiten=16, proj=False, spiegeln=False)
        leiste(f'bremsschelle{k}', (M, y0 - 84, 92 + 8), (M + k * (r + 12), y0 - 84, 92), 10, 16, art=DUNKEL, spiegeln=False)


def plasma(t):
    wiege(t, 56)
    p = silhouette('plasma')
    lathe('rohr', [q for q in p if q[0] > Y(0.125)])
    t.block('bremse', 2, voll([(M - 46, 36), (M - 54, 46), (M - 54, Y(0.10)), (M - 40, Y(0.13)), (M, Y(0.13)), (M, 36)]), ZR - 46, ZR + 46, 8, spiegeln=False, glatt=True)
    drehteil('muendung', (M, 40, ZR), (M, 33, ZR), [(0, 34), (0.9, 34), (1, 31)], seiten=28, proj=False, spiegeln=False)
    drehteil('muendungsglut', (M, 38, ZR), (M, 32, ZR), [(0, 25), (1, 25)], seiten=28, art=GRUEN, proj=False, spiegeln=False)
    for k in range(5):
        y = Y(0.512 + 0.019 * k)
        drehteil(f'rippe{k}', (M, y, ZR), (M, y + 7, ZR), [(0, 46), (0.2, 50), (0.8, 50), (1, 46)], seiten=30, proj=False, spiegeln=False)
        drehteil(f'kammerglut{k}', (M, y + 7, ZR), (M, y + 12.2, ZR), [(0, 44.5), (1, 44.5)], seiten=30, art=GRUEN, proj=False, spiegeln=False)
    for s in (-1, 1):
        kissen_y = [(M + s * 30, Y(0.66)), (M + s * 56, Y(0.69)), (M + s * 56, Y(0.87)), (M + s * 30, Y(0.9))]
        platte(f'mantel{s}', kissen_y, lambda x, y: ZR + 38, 8, 40, voll=True, spiegeln=False, fase=2)
        fenster_rund(f'bremslicht{s}', 52, Y(0.09), 54, GRUEN, winkel=(s * 90,), breit=8)


def tau(t):
    wiege(t, 44)
    p = silhouette('tau')
    lathe('rohr', [(Y(0.075), 26)] + [q for q in p if q[0] > Y(0.09)])
    for s in (-1, 1):  # Mündung: zwei Backen, dazwischen läuft das Geschoss
        t.block(f'backe{s}', 2, [(M + s * 9, 38), (M + s * 30, 38), (M + s * 35, 52), (M + s * 35, Y(0.10)), (M + s * 22, Y(0.145)), (M + s * 9, Y(0.10))][::s], ZR - 30, ZR + 30, 4, spiegeln=False, glatt=True)
        leiste(f'backenlicht{s}', (M + s * 22, 46, ZR + 31), (M + s * 22, Y(0.085), ZR + 31), 7, 4, art=2.2, fase=0, spiegeln=False)
        leiste(f'backeninnen{s}', (M + s * 8.5, 46, ZR), (M + s * 8.5, Y(0.085), ZR), 3, 34, art=1.9, fase=0, spiegeln=False)
    r = lambda y: float(np.interp(y, [q[0] for q in p], [q[1] for q in p]))
    for k, (a, b) in enumerate(((0.195, 0.275), (0.44, 0.515), (0.69, 0.76))):
        fenster_rund(f'spule{k}', Y(a), Y(b), r(Y((a + b) / 2)) - 1, 2.0)
    for k, v in enumerate((0.165, 0.335, 0.55, 0.80, 0.895)):
        drehteil(f'ring{k}', (M, Y(v) - 5, ZR), (M, Y(v) + 5, ZR), [(0, r(Y(v)) - 1), (0.15, r(Y(v)) + 4), (0.85, r(Y(v)) + 4), (1, r(Y(v)) - 1)], seiten=28, proj=False, spiegeln=False)


def neutron(t):
    wiege(t, 60)
    p = silhouette('neutron')
    lathe('rohr', [q for q in p if q[0] > Y(0.19)] )
    r = lambda y: float(np.interp(y, [q[0] for q in p], [q[1] for q in p]))
    for k, (a, b) in enumerate(((0.36, 0.435), (0.478, 0.54), (0.875, 0.93))):
        fenster_rund(f'kammer{k}', Y(a), Y(b), r(Y((a + b) / 2)) - 2, 2.0, winkel=(0, 72, -72, 144, -144), breit=10)
    for k in range(8):
        a = 2 * np.pi * (k + 0.5) / 8
        leiste(f'kranzlicht{k}', (M + 59 * np.sin(a), Y(0.314), ZR + 59 * np.cos(a)), (M + 59 * np.sin(a), Y(0.326), ZR + 59 * np.cos(a)), 12, 7, art=2.2, fase=0, spiegeln=False)
    for k, v in enumerate((0.20, 0.31, 0.335, 0.665, 0.70)):
        drehteil(f'ring{k}', (M, Y(v) - 4, ZR), (M, Y(v) + 4, ZR), [(0, r(Y(v))), (0.2, r(Y(v)) + 4), (0.8, r(Y(v)) + 4), (1, r(Y(v)))], seiten=32, proj=False, spiegeln=False)
    GRUPPE[0] = 3  # acht Rohre im Kreis, drehen sich beim Feuern
    for k in range(8):
        a = 2 * np.pi * k / 8
        x, z = M + 33 * np.sin(a), ZR + 33 * np.cos(a)
        drehteil(f'lauf{k}', (x, Y(0.24), z), (x, 36, z), [(0, 9), (0.86, 9), (0.87, 11.5), (1, 11.5), (1, 6.5), (0.9, 6.5)], seiten=14, proj=False, spiegeln=False)
        drehteil(f'laufglut{k}', (x, 46, z), (x, 44, z), [(0, 6.4), (1, 6.4)], seiten=10, art=1.9, proj=False, spiegeln=False)
    for k, v in enumerate((0.035, 0.11, 0.17)):
        drehteil(f'laufscheibe{k}', (M, Y(v) + 5, ZR), (M, Y(v) - 5, ZR), [(0, 40), (0.2, 45), (0.8, 45), (1, 40)], seiten=32, proj=False, spiegeln=False, art=ROT if k == 1 else DUNKEL)
    drehteil('laufachse', (M, Y(0.24), ZR), (M, 42, ZR), [(0, 16), (0.9, 16), (1, 6)], seiten=18, proj=False, spiegeln=False)


def boson(t):
    wiege(t, 46, 600)
    p = silhouette('boson')
    r = lambda y: float(np.interp(y, [q[0] for q in p], [q[1] for q in p]))
    lathe('rohr', [q for q in p if q[0] < Y(0.655)] + [(Y(0.66), 40)], seiten=12)
    um = [(y, b) for y, b in p if y > Y(0.655)]
    t.block('lanzenfuss', 2, voll([(M, um[0][0])] + [(M - b, y) for y, b in um] + [(M, um[-1][0])]), 70, ZR + 46, 9, spiegeln=False)
    for k, v in enumerate((0.13, 0.215, 0.34, 0.48, 0.59, 0.71)):  # kupferne Spulen
        for j in range(3):
            y = Y(v) + (j - 1) * 6
            drehteil(f'spule{k}{j}', (M, y - 2.6, ZR), (M, y + 2.6, ZR), [(0, r(y) - 1), (0.25, r(y) + 4), (0.75, r(y) + 4), (1, r(y) - 1)] if v < 0.66 else [(0, 50), (0.25, 53), (0.75, 53), (1, 50)], seiten=24, proj=False, spiegeln=False, art=ROT)
    for k, (a, b) in enumerate(((0.155, 0.195), (0.24, 0.32), (0.39, 0.455), (0.505, 0.57), (0.62, 0.655))):
        fenster_rund(f'strahlrohr{k}', Y(a), Y(b), r(Y((a + b) / 2)) + 0.5, VIOLETT, winkel=(0, 90, -90, 180), breit=5)
    leiste('fusslicht', (M, Y(0.775), ZR + 47), (M, Y(0.83), ZR + 47), 11, 5, art=VIOLETT, fase=0, spiegeln=False)
    for s in (-1, 1):
        leiste(f'fusslicht{s}', (M + s * 62, Y(0.825), ZR + 47), (M + s * 48, Y(0.825), ZR + 47), 6, 5, art=VIOLETT, fase=0, spiegeln=False)
        leiste(f'spitzlicht{s}', (M + s * 14, Y(0.045), ZR + 6), (M + s * 16, Y(0.08), ZR + 6), 4, 12, art=VIOLETT, fase=0, spiegeln=False)
    drehteil('spitze', (M, 44, ZR), (M, 33, ZR), [(0, 7), (1, 7)], seiten=14, art=VIOLETT, proj=False, spiegeln=False)


def schlaechter(t):
    """Plasmaschneider: kurzes, dickes Gehäuse mit Kühlrippen, zwei Druckkolben dahinter."""
    t.block('trog', 2, P((338, 100), (562, 100), (572, 330), (560, 420), (474, 424), (474, 482), (428, 482), (428, 424), (340, 420), (328, 330)), 56, 150, 10, spiegeln=False)
    t.block('haube', 2, P((346, 62), (380, 38), (430, 30), (470, 30), (520, 38), (556, 62), (562, 112), (338, 112)), 62, 176, 12, spiegeln=False)
    t.block('band', 2, P((328, 182), (572, 182), (572, 232), (328, 232)), 60, 186, 8, spiegeln=False)
    t.block('ruecken', 2, P((420, 58), (480, 58), (480, 380), (474, 470), (428, 470), (420, 380)), 120, 196, 4, spiegeln=False)
    GRUPPE[0] = 2
    for k in range(9):
        if k in (3, 4):
            continue
        y = P((0, 128 + k * 23.5))[0][1]
        drehteil(f'kuehlrippe{k}', (M, y - 4, ZR), (M, y + 4, ZR), [(0, 62), (0.2, 70), (0.8, 70), (1, 62)], seiten=28, proj=False, spiegeln=False)
    drehteil('kern', (M, P((0, 345))[0][1], ZR), (M, P((0, 100))[0][1], ZR), [(0, 62), (1, 62)], seiten=28, art=1.7, proj=False, spiegeln=False)
    drehteil('welle', (M - 100, 638, ZR), (M + 100, 638.01, ZR), [(0, 24), (1, 24)], seiten=20, proj=False, spiegeln=False)
    for k, x in enumerate((394, 508)):
        a, b = P((x, 600), (x, 410))
        drehteil(f'kolben{k}', (*a, 112), (*b, 118), [(0, 19), (0.05, 22), (0.24, 22), (0.26, 25), (0.36, 25), (0.38, 21), (0.84, 21), (0.86, 25), (0.98, 25), (1, 20)], seiten=22, rund=(a[0], 114), spiegeln=False)
        t.rund(P((x - 36, 410), (x + 36, 410), (x + 36, 604), (x - 36, 604)), 150, spiegeln=False)
    y = P((0, 30))[0][1]
    for z in (ZR - 22, ZR + 14):  # Mündung: zwei übereinanderliegende Schneiddüsen, flach und breit wie ein Maul
        leiste(f'maul{z}', (M - 52, y + 2, z), (M + 52, y + 2, z), 26, 24, art=DUNKEL, spiegeln=False)
        leiste(f'maulglut{z}', (M - 46, y - 11, z), (M + 46, y - 11, z), 3, 9, art=2.6, fase=0, spiegeln=False)
    for s in (-1, 1):
        leiste(f'haubenlicht{s}', P((450 + s * 58, 52))[0] + (176,), P((450 + s * 84, 44))[0] + (172,), 9, 6, art=2.2, fase=0, spiegeln=False)


def silo():
    """Raketensilo: acht senkrechte Startrohre, fest im Rumpf."""
    t = Relief('turm_l_silo', (M, M), 300)
    GRUPPE[0] = 0
    trommel('fuss', M, M, 0, [(120, -72), (147, -60), (147, -9), (165, 0), (165, 6)], seiten=36, spiegeln=False, proj=False)
    q = lambda *p: [((x - 2028) * 1.064 + 512, (y - 449) * 1.064 + 512) for x, y in p]
    achteck = q((1790, 162), (1962, 14), (2094, 14), (2266, 162), (2266, 738), (2094, 886), (1962, 886), (1790, 738))
    GRUPPE[0] = 1
    rohre = [q((x, y))[0] for x in (1901, 2155) for y in (219, 373, 526, 680)]
    # Deckplatte aus Streifen rund um die Öffnungen: Gehäuse, dann je Rohr ein Kragen
    t.block('kasten', 1, achteck, 6, 120, 0, spiegeln=False, glatt=True)
    n = 40
    for k, (x, y) in enumerate(rohre):
        drehteil(f'kragen{k}', (x, y, 100), (x, y + 0.01, 138), [(0, 74), (0.8, 74), (1, 69), (1, 62), (0.1, 62)], seiten=n, proj=True, spiegeln=False, voll=True, seite=60)
        drehteil(f'schacht{k}', (x, y, 121), (x, y + 0.01, 122.5), [(0, 62), (1, 62)], seiten=n, proj=False, spiegeln=False)
        drehteil(f'rakete{k}', (x, y, 118), (x, y + 0.01, 136), [(0, 44), (0.15, 44), (0.45, 38), (0.8, 24), (1, 8)], seiten=26, proj=False, spiegeln=False, art=ROT)
        drehteil(f'raketenring{k}', (x, y, 121), (x, y + 0.01, 124), [(0, 46), (1, 46)], seiten=26, proj=False, spiegeln=False, art=GOLD)
        drehteil(f'schachtlicht{k}', (x, y, 122), (x, y + 0.01, 123.5), [(0, 60), (1, 60), (1, 56), (0, 56)], seiten=n, proj=False, spiegeln=False, art=1.8)
    steg = q((1984, 262), (2072, 262), (2072, 640), (2050, 690), (2050, 738), (2066, 760), (2066, 800), (2046, 820), (2010, 820), (1990, 800), (1990, 760), (2006, 738), (2006, 690), (1984, 640))
    platte('steg', steg, lambda x, y: 120, 20, 20, voll=True, spiegeln=False, fase=2)
    t.block('wulst', 1, q((1990, 70), (2066, 70), (2092, 170), (2062, 262), (1994, 262), (1964, 170)), 110, 172, 14, spiegeln=False, glatt=True)
    for p in (q((1930, 30), (2126, 30), (2146, 84), (1910, 84)), q((1910, 816), (2146, 816), (2126, 872), (1930, 872))):
        platte(f'endstueck{p[0][1]:.0f}', p, lambda x, y: 120, 10, 14, voll=True, spiegeln=False, fase=2)
    for s in (1786, 2270):
        for k, (a, b) in enumerate(((166, 236), (252, 372), (388, 512), (528, 640), (656, 734))):
            c = q((s, a), (s, b))
            leiste(f'flanke{s}{k}', (*c[0], 66), (*c[1], 66), 16, 92, art=ROT if k % 2 == 0 else DUNKEL, fase=1.5, spiegeln=False)
    leiste('stegnicht', (*q((2012, 494))[0], 142), (*q((2044, 494))[0], 142), 12, 4, art=2.4, fase=0, spiegeln=False)


def bauen(art):
    if art == 'silo':
        return silo()
    t = Relief('turm_l_schlaechter', (512, 690), 268)
    unterbau(t)
    globals()[art](t)
    if art != 'schlaechter':  # unter dem Geschütz keine Platten des Schlächters
        t.rund([(400, 30), (624, 30), (624, 780), (400, 780)], 400, spiegeln=False)
    t.platten(klein=320)
