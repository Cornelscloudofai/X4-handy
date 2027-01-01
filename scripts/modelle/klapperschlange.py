"""Klapperschlange (Split-Zerstörer, 906,4 m): 3D-Modell nach src/assets/sprites/split-klapperschlange-ki.webp. 1 Bildpunkt (1254er Bild) = 73,3 cm.

Eine gepanzerte Schlange: Schuppen greifen wie Dachziegel übereinander, dazwischen liegt ein offener Maschinenrücken. Achtern ein Brückenturm, 100 m hoch.
Die sechs M-Turmpaare stehen wie auf einer Treppe, jedes schießt über das vordere hinweg. Je zwei L-Türme sitzen geschützt unter den Schulterplatten.
Unten: Unterkiefer mit zwei Fangzähnen, Bauchschuppen, großer Jägerhangar, Tanks.
"""
import haut
from gross import *  # noqa: F403

haut.FEIN, haut.GROSS = 6.2, True
F = 3.3 / 73.3
MT = meter(F)
KANZEL = 866
DX = 115.5  # Achse im Bild bei x = 627,5
q = lambda pts: [(x if x == M else x - DX, y) for x, y in pts]
R = Rumpf([(96, 26, 15, 62, 0, 44, -24), (130, 34, 20, 82, -2, 58, -36), (187, 44, 22, 98, -3, 68, -46), (225, 48, 24, 106, -4, 72, -50), (267, 51, 24, 110, -4, 74, -54), (350, 55, 24, 110, -4, 74, -58), (415, 57, 24, 116, -4, 78, -60), (494, 60, 24, 122, -4, 82, -62),
           (555, 62, 25, 120, -4, 82, -64), (600, 63, 25, 118, -4, 82, -64), (650, 64, 26, 126, -4, 88, -66), (720, 66, 27, 146, -4, 100, -68), (775, 68, 28, 156, -4, 110, -70), (830, 70, 28, 192, -4, 128, -72), (915, 70, 30, 222, -2, 146, -72), (1003, 68, 30, 224, 0, 146, -68),
           (1040, 64, 30, 210, 0, 136, -64), (1085, 56, 30, 186, 0, 120, -56), (1118, 46, 30, 160, 0, 100, -46)], (0.7, 0.66, 0.7, 0.62))
MTURM = [(566, 307.5), (565, 390), (557.5, 582.5), (549.5, 696.5), (541.5, 795), (538.5, 923)]
SOCKEL = [(x - DX, y, 54 + 5.4 * k, 6.8) for k, (x, y) in enumerate(MTURM)]
LTURM = [(515 - DX, 246, 32, 15.2), (474 - DX, 452, 34, 15.2)]


def turm(name, stufen, **kw):
    """Aufbau aus Stufen (y vorn, y hinten, halbe Breite unten, halbe Breite oben, Höhe unten, Höhe oben, Schräge der Stirnseite); gibt die Wände zurück."""
    w = []
    for k, (y0, y1, a, b, z0, z1, s) in enumerate(stufen):
        ring = lambda y, h: [(M - a, y, z0), (M + a, y, z0), (M + b, y, h), (M + b * 0.92, y, h + 1.5), (M - b * 0.92, y, h + 1.5), (M - b, y, h)]
        schlauch(f'{name}{k}', [[(x, y0 + s * (z - z0) / (z1 - z0), z) for x, _, z in ring(y0, z1)], ring(y0 + s + 2, z1), ring(y1 - 3, z1), [(x, y1 - 3 * (z - z0) / (z1 - z0), z) for x, _, z in ring(y1, z1)]], fase=0.7, spiegeln=False, **{'art': ROT, 'seite': b * 0.8, **kw})
        w.append(lambda y, z, a=a, b=b, z0=z0, z1=z1: M - float(np.interp(z, [z0, z1], [a, b])))
    return w


def modell():
    bau.UNTERBILD[0], bau.STEIGUNG[0], bau.VERSATZ[0], bau.BILD[:] = False, 0.1, DX, [1254, 1254]
    o, u, wr = R.oben, R.unten, rumpfwand(R)
    R.bauen(art=DUNKEL, seite=70, voll=True)
    # ---- Schuppen: von vorn nach hinten, das hintere Ende steht hoch und deckt den Anfang der nächsten
    innen = [[(604, 100), (606, 160), (558, 190), (563, 168), (575, 125), (590, 110)], [(604, 166), (601, 250), (561, 270), (562, 215), (567, 197), (600, 176)], [(600, 254), (594, 313), (508, 385), (522, 352), (552, 290), (560, 274)], [(596, 322), (590, 385), (577, 424), (543, 445), (543, 400), (546, 363)],
             [(594, 397), (590, 455), (562, 478), (545, 457), (579, 430), (585, 402)], [(589, 460), (589, 495), (541, 545), (545, 497), (562, 482)], [(592, 511), (590, 625), (560, 645), (522, 612), (520, 575), (541, 556)], [(581, 642), (580, 700), (572, 716), (516, 763), (525, 672)],
             [(583, 716), (600, 770), (558, 820), (507, 845), (514, 767)], [(588, 806), (573, 890), (508, 904), (506, 848), (560, 824)], [(569, 894), (563, 940), (530, 970), (511, 907)], [(560, 957), (565, 1030), (539, 1045), (516, 993)]]
    for k, p in enumerate(innen):
        platte(f'schuppe{k}', q(p), o, 9, 11, kipp=(0, 0.055), fase=1.1)
    aussen = [([(550, 140), (535, 165), (511, 187), (522, 165), (540, 145)], 6, 0.05), ([(566, 173), (572, 194), (506, 224), (535, 190)], 7, 0.05), ([(512, 357), (522, 353), (506, 398), (495, 414), (500, 386)], 4, 0.03), ([(538, 458), (538, 520), (520, 570), (519, 474)], 7, 0.03),
              ([(435, 860), (500, 840), (500, 856), (482, 869), (433, 884)], 9, 0.03), ([(500, 860), (497, 895), (465, 930), (400, 969), (405, 930), (415, 900), (433, 888)], 11, 0.05), ([(408, 866), (406, 905), (380, 915), (385, 872)], 7, 0.03), ([(465, 936), (462, 985), (450, 975), (430, 969)], 6, 0.04),
              ([(453, 995), (452, 1035), (440, 1070), (430, 1075), (417, 1015)], 10, 0.04), ([(405, 940), (398, 972), (376, 1002), (381, 958)], 7, 0.03), ([(396, 1010), (410, 1034), (389, 1040)], 6, 0.03), ([(402, 1044), (418, 1078), (424, 1092), (406, 1086)], 6, 0.03)]
    for k, (p, h, kipp) in enumerate(aussen):
        platte(f'flanke{k}', q(p), o, h, 10, kipp=(0, kipp), fase=1.0)
    for k, (p, h) in enumerate((([(520, 612), (558, 645), (527, 660), (518, 645)], 6), ([(480, 776), (510, 762), (506, 838), (479, 815)], 5), ([(505, 905), (506, 955), (465, 960), (464, 932)], 4), ([(447, 966), (447, 995), (412, 1008), (411, 981)], 7), ([(508, 905), (528, 972), (514, 990), (502, 965)], 3), ([(435, 862), (432, 886), (404, 903), (410, 880)], 3))):
        platte(f'grauplatte{k}', q(p), o, h, 8, art=DUNKEL, voll=True, fase=0.9)
    # ---- Schulterplatten: zwei Paare tragen die L-Türme unter sich, das dritte ist Panzer
    def schulter(n, flach, schraeg, z, abfall, dick=7):
        x0 = max(p[0] for p in schraeg) - DX
        platte(f'schulter{n}', q(flach), lambda x, y: z + (x - x0) * 0.06, 0, dick, fase=1.2)
        platte(f'schulterfase{n}', q(schraeg), lambda x, y: z - 0.4 - max(x0 - x, 0) * abfall, 0, dick, fase=1.2)
    schulter(0, [(502, 222), (555, 204), (558, 265), (546, 292), (534, 322), (533, 246), (497, 257)], [(502, 222), (497, 257), (485, 262), (487, 230)], 56, 0.5)
    schulter(1, [(533, 387), (537, 395), (536, 448), (487, 480), (493, 420)], [(493, 420), (487, 480), (463, 494), (469, 438)], 64, 0.30)
    schulter(2, [(480, 650), (520, 668), (516, 713), (472, 740)], [(480, 650), (472, 740), (443, 750), (442, 715), (447, 695)], 44, 0.85, 12)
    schulter(3, [(480, 772), (478, 825), (410, 862), (416, 824)], [(416, 824), (410, 862), (398, 858), (405, 832)], 40, 0.9, 12)
    kissen('lplatz0', q([(488, 236), (552, 210), (556, 296), (530, 316), (505, 308), (490, 286)]), lambda x, y: 8, lambda x, y: 20, rand=3, kante=0.8, voll=True)
    kissen('lplatz1', q([(452, 436), (492, 414), (540, 396), (540, 470), (520, 520), (486, 520), (456, 486)]), lambda x, y: 9, lambda x, y: 21, rand=3, kante=0.8, voll=True)
    kissen('schulterblock2', q([(484, 660), (522, 676), (518, 760), (480, 768), (456, 748), (456, 704)]), lambda x, y: 10, lambda x, y: 24, rand=3, kante=0.8, voll=True)
    kissen('schulterblock3', q([(486, 770), (484, 860), (400, 905), (396, 860), (420, 826)]), lambda x, y: 8, lambda x, y: 22, rand=3, kante=0.8, voll=True)
    kissen('heckblock', q([(500, 850), (500, 990), (452, 1060), (410, 1076), (396, 1030), (388, 990), (392, 930), (396, 880)]), lambda x, y: 4, lambda x, y: 30, rand=8, kante=0.6, voll=True)
    # Rückwand der Geschützhöhlen: trägt die Schulterplatte auf ganzer Länge und steht fest auf dem Rumpf
    for n, a, b, z0, z1 in (('a', (556, 212), (553, 276), 10, 54), ('b', (553, 276), (538, 312), 10, 54), ('c', (541, 392), (539, 448), 10, 64), ('d', (539, 448), (512, 466), 10, 62)):
        balken('hoehle_' + n, (a[0] - DX, a[1], (z0 + z1) / 2), (b[0] - DX, b[1], (z0 + z1) / 2), 7, z1 - z0, art=DUNKEL)
        for t in (0.2, 0.5, 0.8):
            x, y = a[0] + (b[0] - a[0]) * t - DX, a[1] + (b[1] - a[1]) * t
            leiste(f'hoehlenrippe_{n}{t}', (x - 4, y, z0 + 8), (x - 4, y, z1 - 3), 3, 3, art=HELL, fase=0.3)
    for n, x, y, z0, z1 in (('a', 549, 222, 26, 50), ('b', 549, 286, 26, 50), ('c', 532, 400, 28, 60), ('d', 530, 444, 28, 60), ('e', 498, 428, 28, 58)):  # Stützen der Schulterplatten
        leiste(f'stuetze_{n}', (x - DX, y, z0), (x - DX, y + 2, z1), 6, 7, art=DUNKEL, fase=0.5)
        leiste(f'stuetzarm_{n}', (x - DX, y + 2, z1 - 6), (x - DX - 14, y + (6 if n != 'e' else 0), z1 - 1), 3, 3, art=DUNKEL)
    for k, (x, y, z, r) in enumerate(LTURM):
        turmsockel(x, y, z, r, tief=8)
        for s in (-1, 1):
            leiste(f'lmunition{k}{s}', (x + 23, y + 10 * s, z), (x + 23, y + 10 * s + 8, z), 6, 7, art=DUNKEL)
        kaesten(f'llicht{k}', [klotz(x + 20 + d, y + 20, z - 6, z - 3.4, 1.5, 1.2) for d in (-30, -20, -10, 0)], art=TUERKIS)
    # Maschinen hinter den Schulterplatten
    for n, (x, y0, y1, r, z) in enumerate(((520, 340, 290, 6, 20), (510, 330, 296, 4, 22), (528, 345, 300, 3.4, 30), (508, 560, 500, 5, 24), (516, 610, 540, 3.4, 26), (500, 540, 506, 5, 16), (503, 640, 600, 4.4, 17), (462, 800, 760, 5, 18))):
        rohrweg(f'flankenrohr{n}', [(x - DX + 6, y0, z - 8), (x - DX, y0 - 4, z), (x - DX, y1 + 4, z), (x - DX + 7, y1, z - 6)], r, muffen=(0.35, 0.65))
    for n, (p, z, s) in enumerate((([(500, 300), (530, 300), (522, 350), (512, 350)], 14, 4), ([(504, 545), (520, 560), (520, 640), (502, 640)], 8, 5), ([(452, 760), (482, 776), (470, 800), (446, 800)], 14, 6), ([(470, 965), (500, 965), (500, 990), (470, 990)], 42, 7))):
        kleinkram(f'flankenkram{n}', q(p), lambda x, y, z=z: max(z, o(x, y) - 1), 14, F, s, groesse=(1.5, 6))
    fenster('fenster_f0', wr, 292, 350, (4, 9, 14, 19, 24), F, saat=3)
    fenster('fenster_f1', wr, 500, 640, (2, 7, 12, 17, 22, 27), F, saat=4)
    fenster('fenster_f2', wr, 352, 430, (2, 7, 12), F, saat=5)
    fenster('fenster_f3', lambda y, z: float(np.interp(y, [436, 486], [452, 456])) - DX - 0.2, 440, 484, (-6, -1, 4, 9, 14), F, saat=6)
    kapseln('kapsel', wr, np.linspace(512, 632, 12), -3, F)
    # ---- Bug: vier Hauptkanonen zwischen Panzerwangen
    for n, x, z, y0, y1, r in (('innen', 600.5, 10, 190, 15, 8.6), ('aussen', 571.5, 6, 200, 45, 8.0)):
        L = y0 - y1
        rohr('haupt_' + n, x - DX, z, [(y0, r), (y1 + 92, r * 1.02), (y1 + 88, r * 1.25), (y1 + 72, r * 1.25), (y1 + 69, r), (y1 + 64, r * 1.12), (y1 + 52, r * 1.12), (y1 + 49, r * 0.9), (y1 + 18, r * 0.86), (y1 + 16, r * 1.0), (y1, r * 0.98)], bohrung=0.66, seiten=28)
        for d in (80, 58):
            schelle(f'hauptschelle_{n}{d}', x - DX, y1 + d, z, r * 1.42, 5)
        leiste(f'hauptglut_{n}', (x - DX, y1 + 96, z + r * 1.02), (x - DX, y1 + 120, z + r * 1.02), 3, 1.4, art=1.9, fase=0)
    wange = Seite([(52, 441.5, 443, 444.5, 445.5, 14, 4, -6, 2), (70, 429.5, 435.5, 444.5, 445.5, 24, 4, -16, 4), (92, 417.5, 429, 443.5, 445.5, 31, 3, -23, 5), (115, 413.5, 425, 441, 445.5, 34, 2, -28, 6), (134, 414.5, 424, 436, 446, 33, 2, -30, 6), (150, 420, 426, 436, 450, 26, 0, -30, 6)])
    wange.bauen('wange')
    platte('wangenplatte', q([(558, 60), (556, 108), (532, 132), (531, 112), (535, 92), (548, 72)]), wange.oben, 3, 7)
    wandfeld('wangenguertel', wange.wand, 62, 146, ((-8, 9), (-20, -9)), F, saat=2, laenge=(9, 20))
    Seite([(44, 472, 473.5, 475.5, 477, 8, 6, 4, 1), (60, 464, 468, 475.5, 478, 16, 6, -6, 3), (100, 462, 466, 473, 476, 20, 6, -10, 4)]).bauen('zwischenwange')
    schlauch('joch', [[(M - w, y, a), (M + w, y, a), (M + w, y, b), (M + w * 0.6, y, b + 4), (M - w * 0.6, y, b + 4), (M - w, y, b)] for y, w, a, b in ((108, 74, -20, 14), (128, 80, -26, 20), (160, 84, -30, 24))], fase=1.2, spiegeln=False, voll=True)
    for s in (-1, 1):  # Führungsschienen zwischen den inneren Rohren
        balken(f'vstrebe{s}', (M + s * 15, 62, 8), (M + s * 5, 116, 8), 4, 14, spiegeln=False)
    # Unterkiefer mit Fangzähnen
    schlauch('kiefer', [[(M - w, y, b + 6), (M + w, y, b + 6), (M + w * 0.8, y, a), (M - w * 0.8, y, a)] for y, w, a, b in ((58, 30, -20, -18), (76, 44, -30, -14), (120, 60, -42, -16), (186, 64, -50, -24))], art=ROT, proj=False, fase=1.4, spiegeln=False)
    dach('fangzahn', [(M - 40, 24), (M - 46, 74), (M - 30, 78)], [(M - 40, 24, 0), (M - 39, 74, 7)], lambda x, y: -24 - (78 - y) * 0.12, 0.6, 1.0, art=HELL, proj=False)
    for y in (84, 104):
        leiste(f'kieferlicht{y}', (M - 40 - (y - 84) * 0.35, y, -25), (M - 45 - (y - 84) * 0.35, y + 12, -25), 3, 6, art=1.9, fase=0)
    fenster('kieferfenster', lambda y, z: M - float(np.interp(y, [76, 120, 186], [43.4, 59, 63])) + (-22 - z) * 0.45, 126, 184, (-25, -30, -35), F, saat=8)
    # ---- Maschinenrücken in der Mitte: Stationen aus dem Bild, jede mit eigener Höhe
    def rk(n, y0, y1, w, h, **kw):
        z = lambda y: o(M, y)
        schlauch('ruecken_' + n, [[(M - w, y, z(y) - 6), (M + w, y, z(y) - 6), (M + w, y, z(y) + h - 1.4), (M + w * 0.88, y, z(y) + h), (M - w * 0.88, y, z(y) + h), (M - w, y, z(y) + h - 1.4)] for y in (y0, y1)], fase=0.6, spiegeln=False, **{'voll': True, 'seite': w * 0.7, **kw})
    for n, y0, y1, w, h in (('a', 124, 160, 15, 3), ('b', 162, 213, 11, 7), ('c', 207, 240, 18, 4.5), ('d', 244, 270, 10, 9), ('d2', 246, 272, 22, 2), ('e', 276, 362, 13, 5), ('f', 364, 410, 15, 4), ('g', 408, 422, 20, 7), ('h', 434, 476, 19, 4), ('i', 479, 489, 18.5, 6), ('j', 496, 712, 21, 3), ('k', 502, 722, 16, 5.5)):
        rk(n, y0, y1, w, h)
    trommel('suchring', M, 455, o(M, 455) + 4, [(14, 0), (14, 1.6), (12, 2), (11.6, 0.6), (4, 0.6), (3.4, 2.4), (1, 2.6)], seiten=36, spiegeln=False, voll=True)
    kuppel('radom', M, 584, o(M, 584) + 5, 15, spiegeln=False, art=HELL)
    gitter('rlueftung', [(M - 7, 184), (M + 7, 184), (M + 7, 204), (M - 7, 204)], lambda x, y: o(M, y) + 7, 7, 2, 1.6, laengs=True, spiegeln=False)
    gitter('rlueftung2', [(M - 12, 620), (M + 12, 620), (M + 12, 700), (M - 12, 700)], lambda x, y: o(M, y) + 5.5, 16, 2.4, 2, spiegeln=False)
    for y in (147, 412, 484, 608, 716):
        leiste(f'rlicht{y}', (M - 10, y, o(M, y) + (4 if y < 200 else 6)), (M + 10, y, o(M, y) + (4 if y < 200 else 6)), 1.6, 2.4, art=2.1, fase=0, spiegeln=False)
    for k, (x, y0, y1) in enumerate(((601, 530, 552), (592, 672, 690))):
        drehteil(f'rkolben{k}', (x - DX, y1 + 8, o(x - DX, y1) + 3), (x - DX, y0 - 8, o(x - DX, y0) + 3), [(0, 2), (0.1, 3.4), (0.6, 3.4), (0.62, 2.2), (1, 2.2)], seiten=12, voll=True)
    for n, x, y0, y1 in (('l', 600, 130, 440), ('m', 600, 500, 760)):  # Kabelbäume links und rechts der Mitte
        ys = np.linspace(y0, y1, 9)
        rohrweg('kabel_' + n, [(x - DX + (1.5 if i % 2 else -1.5), y, o(x - DX, y) + 1.6) for i, y in enumerate(ys)], 2.0, seiten=8, muffen=np.linspace(0.05, 0.95, 9))
    # ---- M-Türme auf ansteigenden Barbetten
    for k, (x, y, z, r) in enumerate(SOCKEL):
        zd = o(x, y) + 6
        trommel(f'barbette{k}', x, y, zd, [(r * 1.9, -12), (r * 1.9, 0), (r * 1.7, 1.5), (r * 1.34, max(z - zd - 3, 2)), (r * 1.34, max(z - zd - 1, 3))], seiten=12, art=ROT, proj=False, fase=0.5)
        for i in range(12):
            a = 2 * np.pi * (i + 0.5) / 12
            kaesten(f'barblicht{k}_{i}', [klotz(x + r * 1.30 * np.sin(a), y + r * 1.30 * np.cos(a), z - 2.6, z - 1.7, 0.6, 0.6)], art=FENSTER if i % 3 else DUNKEL)
        turmsockel(x, y, z, r, tief=5)
        if k > 1:
            leiter(f'barbettenleiter{k}', (x + 1, y + r * 1.9, zd), (x + 1.2, y + r * 1.4, z - 2), F)
    # ---- Brückenturm
    w = turm('bt', [(742, 1004, 29, 25, 62, 92, 10), (792, 984, 24, 21, 90, 116, 8), (846, 960, 20, 18, 114, 140, 6)])
    for k, (zz, y0, y1) in enumerate((((72, 77, 82, 87), 756, 998), ((95, 100, 105, 110), 804, 976), ((119, 124, 129, 134), 856, 954))):
        for z in zz:
            fenster(f'fenster_bt{z}', w[k], y0, y1, (z,), F, saat=z)
        y = (742, 792, 846)[k]
        s, b, z0, z1 = ((10, 25, 62, 92), (8, 21, 90, 116), (6, 18, 114, 140))[k]
        for z in zz:
            n = int(b * 2 / 3.0)
            kaesten(f'stirn{z}', [klotz(M + (i - (n - 1) / 2) * 2.8, y + s * (z - z0) / (z1 - z0), z - 0.6, z + 0.6, 0.85, 0.8) for i in range(n) if (i * 5 + int(z)) % 7 > 2], art=FENSTER, spiegeln=False)
    bruecke('bruecke', 848, 884, 22, 141, F, hoch=5.0, dachdicke=2.0, reihen=2, glasteil=3.2)
    for s in (-1, 1):
        schlauch(f'nock{s}', [[(M + s * a, y, z) for a, z in ((18, 139), (34, 139.5), (34, 140.6), (18, 140.6))] for y in (864, 880)], fase=0.3, proj=False, spiegeln=False)
        leiste(f'nockstrebe{s}', (M + s * 32, 872, 139.6), (M + s * 18, 872, 124), 2, 2, art=DUNKEL, spiegeln=False)
        gelaender(f'nockg{s}', [(M + s * 24, 864.4, 140.6), (M + s * 33.6, 864.4, 140.6), (M + s * 33.6, 879.6, 140.6), (M + s * 24, 879.6, 140.6)], F, spiegeln=False)
        figur(M + s * 31, 868, 140.6, F, blick=-40 * s)
    schlauch('kamin', [[(M - a, 925 - b, z), (M + a, 925 - b, z), (M + a, 925 + b, z), (M - a, 925 + b, z)] for a, b, z in ((13, 26, 140), (11, 22, 156), (8, 15, 170))], fase=0.8, art=DUNKEL, proj=False, spiegeln=False)
    fenster('fenster_kamin', lambda y, z: M - float(np.interp(z, [140, 156], [13, 11])), 906, 944, (145, 150), F, saat=77)
    mast('mast', M, 925, 169, MT(24), F, spiegeln=False)
    drehteil('radararm', (M - 20, 920, 171), (M + 20, 920.01, 171), [(0, 1.1), (1, 1.1)], seiten=10, proj=False, spiegeln=False)
    for s in (-1, 1):
        drehteil(f'radar{s}', (M + s * 20, 920, 171), (M + s * 20, 914, 172), [(0, 1.5), (0.3, 4), (1, 7.5), (1.02, 6.6), (0.5, 1.6)], seiten=20, proj=False, spiegeln=False)
        mast(f'funk{s}', M + s * 14, 950, 141, MT(13), F, spiegeln=False)
        kuppel(f'kuppel{s}', M + s * 12, 820, 117.5, 6.5, spiegeln=False)
        kuppel(f'kuppel_b{s}', M + s * 14, 770, 93.5, 6, spiegeln=False)
    kleinkram('turmkram0', [(M - 20, 756), (M + 20, 756), (M + 20, 790), (M - 20, 790)], lambda x, y: 93, 10, F, 11, frei=[(M - 14, 770, 9), (M + 14, 770, 9)], spiegeln=False)
    kleinkram('turmkram1', [(M - 16, 962), (M + 16, 962), (M + 16, 980), (M - 16, 980)], lambda x, y: 117, 9, F, 12, spiegeln=False)
    gelaender('turm_g', [(M - 24, 752, 93), (M - 24, 790, 93)], F)
    # ---- Heck: Rückenplatten, Zylinder, Ansaugkästen
    for n, y0, y1, ww, h in (('o', 1006, 1062, 22, 4), ('p', 1066, 1108, 22, 7)):
        rk(n, y0, y1, ww, h)
    zk = lambda y: o(576 - DX, y) + 6
    drehteil('heckzylinder', (576 - DX, 1122, zk(1118) - 2), (576 - DX, 898, zk(940) + 2), [(0, 6), (0.02, 11), (0.08, 11), (0.10, 8), (0.16, 11.5), (0.25, 11.5), (0.27, 7.5), (0.52, 7.5), (0.54, 11), (0.72, 12), (0.74, 9), (0.82, 12), (0.97, 12), (1, 8)], seiten=22, rund=(576 - DX, zk(1000)))
    platte('ansaugrahmen', q([(456, 1000), (494, 995), (493, 1036), (456, 1038)]), o, 8, 12, art=DUNKEL, voll=True)
    gitter('ansaug', q([(462, 1002), (487, 1000), (487, 1032), (462, 1034)]), lambda x, y: o(x, y) + 9, 9, 3, 2.2, laengs=True)
    platte('ansaugkopf', q([(456, 966), (492, 964), (492, 985), (456, 986)]), o, 12, 14, art=DUNKEL, voll=True)
    gitter('fensterluke', q([(514, 852), (541, 842), (541, 880), (516, 888)]), lambda x, y: o(x, y) + 11, 7, 3, 2.4, laengs=True)
    leiste('fensterluke_glut', (528 - DX, 850, o(528 - DX, 850) + 10.5), (528 - DX, 882, o(528 - DX, 882) + 10.5), 20, 1, art=1.75, fase=0)
    # Triebwerke
    for n, cx, r, v, a, b, kw in (('l', 503.8, 54, 1092, 1168, 1226, {}), ('m', 627.5, 56, 1110, 1172, 1238, {'spiegeln': False})):
        x = cx - DX
        schlauch(f'hals_{n}', [[(x + w_ * np.sin(t), y, h_ * np.cos(t)) for t in np.linspace(0, 2 * np.pi, 12, endpoint=False) + np.pi / 12] for y, w_, h_ in ((1020, 44, 40), (1046, 50, 48), (1060, 50, 50), (1062, 53, 53), (1100, 53, 53))], fase=1.2, voll=True, seite=abs(x - M) * 0.9 + 6, **kw)
        duese(f'duese_{n}', x, 0, r, v, a, b, schaufeln=24, **kw)
        for k, (y, rr) in enumerate(((v + 10, r * 0.99), (v + 24, r * 1.0), (v + 38, r * 1.01))):  # Ringe wie die Rassel der Schlange
            drehteil(f'rassel_{n}{k}', (x, y + 9, 0), (x, y, 0), [(0, rr * 0.96), (0.1, rr * 1.045), (0.55, rr * 1.045), (0.7, rr * 0.99), (1, rr * 0.96)], seiten=40, rund=(x, 0), deckel=(False, False), **kw)
    for x in (565,):
        kissen('triebwerksjoch', [(x - DX - 16, 1060), (x - DX + 16, 1060), (x - DX + 12, 1168), (x - DX - 12, 1168)], lambda a, b: 0, lambda a, b: 22, rand=3, kante=0.7)
    flosse('heckflosse', 428 - DX, [(930, 34), (1050, 104), (1086, 110), (1074, 30)], 8, 34, -0.35)
    flosse('heckflosse2', 434 - DX, [(950, 34), (1040, 86), (1060, 86), (1040, 30)], 13, 34, -0.35, art=DUNKEL)
    leiste('flossenlicht', (428 - DX - 26.2, 1080, 109), (428 - DX - 26.2, 1088, 109), 2, 2, art=2.5, fase=0)
    # Flankenpanzer
    for n, y0, y1, zz in (('a', 150, 236, ((-14, 2), (4, 18))), ('b', 560, 700, ((-22, -8),)), ('c', 800, 1060, ((-14, 2), (-30, -16))), ('d', 300, 430, ((-22, -8),))):
        wandfeld('guertel_' + n, wr, y0, y1, zz, F, saat=ord(n), laenge=(10, 26), dicke=(1.0, 2.0))
    fenster('fenster_h', wr, 850, 1000, (6, 11, 16), F, saat=40, an=0.5)
    for y, z in ((172, 24), (690, -2), (1030, 8)):
        duesenblock(f'steuer{y}', wr(y, z), y, z, F, r=0.9)
    # ---- Unterseite: Bauchschuppen, Hangar, Kiel mit Tanks
    for k, (y0, y1) in enumerate(((176, 270), (262, 352), (344, 440), (700, 800), (792, 896), (888, 990))):
        w0, w1 = (float(np.interp(y, R.t[:, 0], R.t[:, 5])) for y in (y0, y1))
        platte(f'bauchschuppe{k}', [(M - 2, y0 + 6), (M - w0 * 0.55, y0), (M - w0 * 0.96, y0 + 14), (M - w1 * 0.98, y1 - 26), (M - w1 * 0.5, y1), (M - 2, y1 - 8)], u, 6, 9, kipp=(0, 0.05), unten=True, proj=False, art=ROT if k % 2 == 0 else DUNKEL)
        platte(f'bauchflanke{k}', [(M - w0 * 1.0, y0 + 20), (M - w0 * 1.28, y0 + 34), (M - w1 * 1.28, y1 - 8), (M - w1 * 1.0, y1 - 18)], u, 5, 8, kipp=(0, 0.04), unten=True, proj=False, art=DUNKEL if k % 2 == 0 else ROT)
    bauchhangar('hangar', 'rumpf', M - 32, M + 32, 462, 660, -64, 46, F)
    for k, (x, y, a) in enumerate(((M - 14, 500, 0), (M + 15, 530, 0), (M - 14, 590, 0), (M + 15, 625, 180))):
        jaeger(f'jaeger{k}', (x, y, -22), F, 26, winkel=a, unten=True, spiegeln=False)
        leiste(f'jaegerhaken{k}', (x, y, -27), (x, y, -16), 2.4, 2.4, art=DUNKEL, spiegeln=False)
    for s in (-1, 1):
        drehteil(f'sammeltank{s}', (M + s * 66, 672, -56), (M + s * 66, 470, -56), [(0, 4), (0.02, 10), (0.06, 14), (0.94, 14), (0.98, 10), (1, 4)], seiten=24, art=ROT, proj=False, spiegeln=False)
        for y in range(486, 670, 26):
            schelle(f'tankband{s}{y}', M + s * 66, y, -56, 15, 4, spiegeln=False)
    fenster('fenster_hangar', lambda y, z: M - 33.5, 466, 656, (-67,), F, saat=50)
    flosse('kiel', M, [(700, -66), (790, -112), (860, -118), (960, -70)], 14, -66, 0, art=ROT, spiegeln=False)
    fenster('kielfenster', lambda y, z: M - 7.3, 780, 870, (-84, -90, -96), F, saat=51)
    kuppel('bauchkuppel1', M, 226, u(M, 226) - 8, 15, unten=True, spiegeln=False)
    kuppel('bauchkuppel2', M, 1020, u(M, 1020) - 2, 13, unten=True, spiegeln=False)
    for k, (x, y) in enumerate(((M - 90, 330), (M - 96, 560), (M - 130, 760))):
        kuppel(f'flakkuppel{k}', x, y, u(x, y) - 3, 8, unten=True)
    for k in range(13):
        leiste(f'bauchkuehler{k}', (M - 130, 900 + k * 9, u(M - 110, 900 + k * 9) - 4), (M - 84, 900 + k * 9, u(M - 84, 900 + k * 9) - 4), 3, 5, art=DUNKEL)
    leiste('bauchkuehlerglut', (M - 107, 900, u(M - 107, 900) - 1.5), (M - 107, 1010, u(M - 107, 1010) - 1.5), 40, 2, art=1.68, fase=0)
    for s in (-1, 1):
        leiste(f'antenne_u{s}', (M + s * 20, 690, -66), (M + s * 26, 704, -120), 1.2, 1.2, art=DUNKEL, spiegeln=False)
    for x, y, z in ((488 - DX, 256, 51.5), (466 - DX, 488, 57), (380 - DX, 990, 11)):
        leiste(f'pos{y}', (x, y, z), (x, y + 3, z), 2, 2, art=2.6, fase=0)
