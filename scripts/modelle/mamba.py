"""Mamba (Split-Jäger): 3D-Modell nach src/assets/sprites/split-jaeger-s-ki.webp.

Umrisse sind am Bild abgelesen (linke Hälfte, die rechte wird gespiegelt). Höhen, Unterseite und Heck sind ergänzt.
"""
import numpy as np
from bau import *  # noqa: F403

# ---- Rumpf: Querschnitte entlang der Länge ------------------------------------------------------------------------
#        y    zt  wt   wm  zm  wb   zb
RUMPF = [(62, -3, 1.5, 4, -6, 2, -9), (150, 14, 4, 22, -5, 9, -21), (200, 34, 10, 40, -5, 20, -38), (270, 47, 16, 70, -6, 32, -52),
         (330, 56, 22, 106, -6, 44, -60), (400, 64, 26, 112, -6, 50, -68), (460, 72, 28, 126, -6, 54, -75), (560, 78, 30, 138, -6, 58, -80),
         (680, 76, 30, 140, -6, 56, -74), (760, 62, 28, 142, -6, 50, -58), (806, 44, 26, 138, -6, 44, -48)]
_R = np.array(RUMPF, float)


def schnitt(y):
    return [np.interp(y, _R[:, 0], _R[:, k]) for k in range(1, 7)]


def profil(y):
    zt, wt, wm, zm, wb, zb = schnitt(y)
    return [(wt, zt), (wm * 0.66, zm + (zt - zm) * 0.62), (wm, zm), (wm * 0.7, zm + (zb - zm) * 0.6), (wb, zb)]


def oben(x, y):
    p = profil(y)[:3]
    return float(np.interp(abs(x - MITTE), [a for a, _ in p], [b for _, b in p]))


def unten(x, y):
    p = profil(y)[2:][::-1]
    return float(np.interp(abs(x - MITTE), [a for a, _ in p], [b for _, b in p]))


def rumpf():
    ringe = []
    for s in RUMPF:
        h = profil(s[0])
        ringe.append([(MITTE - a, s[0], b) for a, b in h] + [(MITTE + a, s[0], b) for a, b in h[::-1]])
    schlauch('rumpf', ringe, spiegeln=False, fase=2.5, seite=48)


# ---- Flügel: hängt nach außen durch ---------------------------------------------------------------------------------
def fm(x, y=0):
    return 10 - (362 - x) * 0.27


def fd(x, y=0):
    return 21 - (362 - x) * 0.05


def fo(x, y=0):
    return fm(x) + fd(x)


def fu(x, y=0):
    return fm(x) - fd(x)


def pod(x, y=0):
    return 30 - max(400 - x, 0) * 0.45


def podu(x, y=0):
    return -30 + (400 - x) * 0.25


def beide(name, poly, hoch, dicke, zo, zu, unter=True, **kw):
    platte(name, poly, zo, hoch, dicke, **kw)
    if unter:
        platte(name + '_u', poly, zu, hoch * 0.8, dicke, unten=True, **kw)


def schuppe(name, halb, zf, hoch, dicke, heben=0.0, unten_=False, art=ROT, first=7, proj=True, fase=1.3, leihe=None):
    """Dachförmige Platte über der Mittellinie; heben stellt das hintere Ende hoch wie einen Dachziegel."""
    r = -1 if unten_ else 1
    e = ebene(halb, zf)
    y0 = min(p[1] for p in halb)
    z = lambda x, y, d: e(MITTE - abs(x - MITTE), y) + r * (hoch - d + first * (1 - min(abs(x - MITTE) / 34, 1)) + heben * (y - y0))
    li = [(x, y) for x, y in halb]
    mitte = [i for i, p in enumerate(li) if p[0] == MITTE]
    alle = li + [(2 * MITTE - x, y) for i, (x, y) in enumerate(li) if i not in mitte]
    re, k = [], len(li)
    for i in range(len(li)):
        if i in mitte:
            re.append(i)
        else:
            re.append(k)
            k += 1
    n = len(alle)
    v = [(x, y, z(x, y, 0)) for x, y in alle] + [(MITTE + (x - MITTE) * 0.94, y - 1.5 * (1 if y > y0 else -1), z(x, y, dicke)) for x, y in alle]
    f = [list(range(len(li))), re[::-1]]
    f += [[n + i for i in q[::-1]] for q in f]
    rand = {}
    for q in f[:2]:
        for a, b in zip(q, q[1:] + q[:1]):
            rand[(a, b)] = 1
    f += [[b, a, n + a, n + b] for a, b in rand if (b, a) not in rand]
    _teil(name, v, f, art, proj, fase, leihe)


def _teil(name, v, f, art, proj=True, fase=1.3, leihe=None):
    import bau
    bau._objekt(name, v, f, art, fase, False, duenn=True, proj=proj, leihe=leihe)


def cockpit():
    """Kanzel für einen Piloten. Maßstab: Die Mamba ist 32 m lang, 1 Bildpunkt sind 3,3 cm.

    Wanne 0,9 m breit und 1 m tief, Glashaube 3,6 m lang und 0,6 m hoch, der Pilot misst im Sitzen 0,95 m.
    """
    M = MITTE
    aussparung('rumpf', [[(M - w, y, 23), (M + w, y, 23), (M + w * 1.12, y, 95), (M - w * 1.12, y, 95)] for y, w in ((254, 9), (272, 12), (300, 13.5), (342, 12))])
    #    y   Rand w, z   Schulter w, z
    R = [(238, 5.5, 45, 3.5, 47), (266, 14, 50, 8.5, 62), (298, 16.5, 54.5, 10, 69), (328, 16, 58.5, 9.5, 72), (352, 12.5, 61.5, 7.5, 71)]
    li = [[(M - w, y, z), (M - s, y, h)] for y, w, z, s, h in R]
    re = [[(2 * M - x, y, z) for x, y, z in r] for r in li]
    fl = []
    for k in range(len(R) - 1):
        a, b, c, d = li[k], li[k + 1], re[k], re[k + 1]
        fl += [[a[0], a[1], b[1], b[0]], [c[1], c[0], d[0], d[1]], [a[1], c[1], d[1], b[1]]]
    scheiben('glas', fl)
    for k in range(len(R) - 1):  # Rahmen: Rand kräftig und rostrot, Streben schmal und dunkel
        leiste(f'rand{k}', li[k][0], li[k + 1][0], 3.6, 4.6, fase=0.6)
        leiste(f'strebe{k}', li[k][1], li[k + 1][1], 1.9, 1.9, art=DUNKEL)
    for k in (0, 1, 3, 4):
        leiste(f'holm{k}', li[k][0], li[k][1], 2.2, 2.2, art=DUNKEL)
        leiste(f'quer{k}', li[k][1], re[k][1], 2.2, 2.2, art=DUNKEL, spiegeln=False)
    # Verkleidung vor und hinter der Haube
    schuppe('blende', [(M, 214), (501, 220), (497, 240), (505, 246), (M, 242)], lambda x, y: oben(x, y) - abs(x - M) * 0.25, 5, 8, first=3, fase=1.8, leihe=(-78, 335))
    schuppe('buckel', [(M, 344), (500, 346), (494, 362), (500, 380), (M, 392)], lambda x, y: float(np.interp(y, [348, 392], [66, 66])) - abs(x - M) * 0.75, 5, 14, first=3, heben=0.02, fase=1.8, leihe=(-74, 190))
    platte('wange', [(499, 240), (493, 264), (489, 300), (490, 330), (496, 358), (500, 356), (497, 328), (496, 298), (499, 266), (505, 246)], oben, 5, 9, art=DUNKEL, proj=False)
    leiste('lichtband', (M - 12.2, 286, 44), (M - 12.2, 330, 48), 0.9, 0.9, art=1.75, fase=0)

    # Boden, Gerätekasten hinter dem Sitz, dann Sitz mit Pilot
    q = lambda y, z0, z1, w: [(M - w, y, z0), (M + w, y, z0), (M + w, y, z1), (M - w, y, z1)]
    schlauch('boden', [q(255, 22, 25, 9.5), q(272, 22, 25, 12.5), q(300, 22, 25, 14), q(343, 22, 25, 12.5)], fase=0, spiegeln=False, proj=False)
    schlauch('kasten', [q(331, 25, 60, 10), q(352, 25, 64, 10)], fase=0.8, spiegeln=False, proj=False)
    schlauch('sitz', [q(303, 31, 34, 7), q(326, 31, 34.5, 7)], fase=0.6, spiegeln=False, proj=False)
    schlauch('lehne', [[(M - w, y, z), (M + w, y, z), (M + w, y + 3.5, z), (M - w, y + 3.5, z)] for w, y, z in ((7, 321, 33), (8, 325, 52), (5, 326.5, 57), (4.5, 327, 66))], fase=0.6, spiegeln=False, proj=False)
    schlauch('rumpf_p', [[(M - w, y - t, z), (M + w, y - t, z), (M + w, y + t, z), (M - w, y + t, z)] for w, y, z, t in ((5, 316, 34.5, 3.6), (5.4, 317.5, 41, 3.4), (7.6, 319.5, 50, 3.6), (5, 320, 54.5, 2.6))], art=STOFF, fase=0.8, spiegeln=False, proj=False)
    for n, a, b, r1, r2 in (('ober', (M - 8.3, 318.5, 51), (M - 10, 310, 43), 2.5, 2.0), ('unter', (M - 10, 310, 43), (M - 6.5, 299, 43.5), 2.0, 1.6), ('schenkel', (M - 3.4, 314, 37), (M - 5, 297, 41), 3.3, 2.7),
                           ('wade', (M - 5, 297, 41), (M - 4.6, 284, 29), 2.6, 2.0), ('stiefel', (M - 4.6, 286, 28), (M - 4.6, 278, 28), 2.3, 2.0)):
        drehteil(n, a, b, [(0, r1 * 0.7), (0.06, r1), (0.94, r2), (1, r2 * 0.7)], seiten=12, art=STOFF, proj=False)
    kugel('helm', (M, 316.5, 60), 5.0, HELL, 1.12, spiegeln=False)
    schlauch('visier', [[(M + a, 316.5 - b, z) for a, b, z in ((-4.3, 3.6, z0), (0, 6.0, z0), (4.3, 3.6, z0), (4.3, 2.0, z0), (0, 3.6, z0), (-4.3, 2.0, z0))] for z0 in (58.2, 61.4)], art=DUNKEL, fase=0.3, spiegeln=False, proj=False)
    # Instrumente: Pult vorn mit drei Anzeigen, Seitenpulte, Steuerknüppel
    schlauch('pult', [[(M - 9.5, 276, z0), (M + 9.5, 276, z0), (M + 9.5, y1, z0), (M - 9.5, y1, z0)] for z0, y1 in ((36, 288), (47, 287), (52, 282))], fase=0.6, spiegeln=False, proj=False)
    for x, w, a in ((-5.6, 2.2, 1.62), (0, 2.6, 1.85), (5.6, 2.2, 1.62)):
        schlauch(f'anzeige{x}', [[(M + x - w, y, z), (M + x + w, y, z), (M + x + w, y - 1, z - 0.8), (M + x - w, y - 1, z - 0.8)] for y, z in ((287.4, 47.2), (283.4, 51.4))], art=a, fase=0, spiegeln=False, proj=False)
    schlauch('seitenpult', [[(M - 13, y, 32), (M - 8.6, y, 32), (M - 9.2, y, 40), (M - 13, y, 41)] for y in (290, 322)], fase=0.5, proj=False)
    for k in range(4):
        leiste(f'taste{k}', (M - 11, 294 + k * 6.5, 41), (M - 11, 297 + k * 6.5, 41), 1.5, 0.9, art=1.65, fase=0)
    leiste('knueppel', (M, 300, 34), (M, 298, 44), 1.4, 1.4, art=DUNKEL, spiegeln=False)


def modell(nur=None):
    M = MITTE
    rumpf()
    cockpit()

    # ---- dunkles Gerüst: vordere Ausleger, Flügel, Heckträger
    kissen('ausleger', [(452, 240), (437, 271), (416, 264), (405, 238), (404, 205), (384, 225), (362, 262), (356, 312), (368, 352), (392, 392), (418, 404), (470, 404), (476, 300)],
           lambda x, y: -10 - max(400 - x, 0) * 0.25, lambda x, y: 20 + max(400 - x, 0) * 0.08, rand=8, seite=70)
    kissen('fluegel', [(404, 412), (375, 432), (330, 470), (262, 526), (225, 560), (190, 594), (150, 618), (122, 640), (112, 690), (118, 712), (150, 716), (168, 742),
                       (212, 748), (240, 768), (268, 776), (305, 788), (322, 745), (345, 770), (404, 770)], fm, fd, rand=13)
    kissen('spitzenhalter', [(140, 628), (108, 640), (86, 690), (88, 726), (108, 734), (136, 716)], lambda x, y: fm(110) + 1, lambda x, y: 17, rand=6)
    kissen('heck', [(400, 716), (376, 722), (348, 748), (326, 804), (332, 838), (341, 872), (366, 908), (392, 880), (402, 800)],
           lambda x, y: -4, lambda x, y: 34 - max(0, y - 800) * 0.16, rand=9, seite=110)
    schlauch('mittelblock', [[(M - 14, y, 26), (M + 14, y, 26), (M + 20, y, 4), (M + 14, y, -30), (M - 14, y, -30), (M - 20, y, 4)] for y in (780, 862)] +
             [[(M - 9, y, 16), (M + 9, y, 16), (M + 13, y, 2), (M + 9, y, -20), (M - 9, y, -20), (M - 13, y, 2)] for y in (866, 898)], spiegeln=False)

    kissen('bugwange', [(490, 150), (480, 164), (466, 200), (447, 250), (430, 268), (440, 292), (476, 292), (492, 200)], lambda x, y: -4, lambda x, y: float(np.interp(y, [150, 290], [9, 22])), rand=5, seite=70)

    # ---- Bug und Kanzel
    nase = lambda x, y: float(np.interp(y, [44, 150, 222], [-8, 20, 35])) - abs(x - M) * 0.66
    naseu = lambda x, y: float(np.interp(y, [44, 150, 222], [-10, -28, -42])) + abs(x - M) * 0.62
    schuppe('bug', [(M, 44), (498, 96), (486, 146), (477, 187), (M, 145)], nase, 5, 7, first=0)
    schuppe('bug2', [(M, 143), (477, 187), (M, 222)], nase, 9, 8, first=0, heben=0.03)
    schuppe('bug_u', [(M, 44), (498, 96), (486, 146), (477, 187), (M, 145)], naseu, 5, 7, first=0, unten_=True)
    schuppe('bug2_u', [(M, 143), (477, 187), (M, 222)], naseu, 9, 8, first=0, unten_=True, heben=0.03)
    schuppe('kiel_v', [(M, 226), (494, 243), (488, 318), (498, 354), (M, 374)], unten, 6, 10, first=9, unten_=True)

    # ---- Schuppen auf dem Rücken und, flacher, am Bauch
    S = [[(M, 376), (502, 400), (477, 424), (481, 453), (488, 441), (M, 477)], [(M, 452), (487, 448), (483, 481), (488, 494), (M, 527)],
         [(M, 500), (487, 498), (486, 530), (490, 542), (M, 577)], [(M, 550), (487, 548), (483, 582), (490, 594), (M, 629)],
         [(M, 602), (487, 600), (486, 637), (491, 648), (M, 677)], [(M, 652), (489, 650), (488, 684), (492, 694), (M, 724)],
         [(M, 700), (491, 698), (490, 727), (494, 737), (M, 769)], [(M, 745), (498, 748), (500, 764), (M, 813)]]
    for i, s in enumerate(S):
        schuppe(f'schuppe{i}', s, oben, 6 if i < 7 else 8, 9, heben=0.10, first=10)
        schuppe(f'schuppe{i}_u', s, unten, 4, 8, heben=0.07, first=8, unten_=True)

    # ---- Panzerplatten auf dem Rumpf (Umrisse aus dem Bild)
    P = dict(
        hals=([(481, 156), (475, 190), (446, 252), (428, 268), (431, 260), (458, 200)], 3, 5, (0, 0)),
        kragen=([(489, 203), (501, 213), (490, 293), (484, 297), (474, 271), (468, 284), (466, 260)], 8, 7, (0, 0.05)),
        brust=([(465, 268), (463, 290), (440, 385), (428, 416), (424, 413), (406, 385), (406, 325)], 11, 8, (0, 0.06)),
        innen=([(474, 280), (490, 372), (489, 400), (469, 423), (444, 388), (456, 320)], 6, 7, (0, 0.04)),
        schulter=([(456, 411), (465, 433), (463, 535), (421, 496), (434, 449)], 9, 8, (0, 0.05)),
        haube=([(405, 499), (416, 500), (472, 545), (467, 602), (452, 647), (432, 604), (398, 572), (381, 586), (384, 560), (393, 530)], 17, 11, (0, 0.06)),
        lang=([(415, 590), (437, 612), (452, 648), (445, 690), (432, 750), (423, 787), (410, 745), (394, 690), (404, 650)], 7, 8, (0, 0.03)))
    for n, (p, h, d, k) in P.items():
        platte(n, p, oben, h, d, kipp=k)
        platte(n + '_u', p, unten, h * 0.7, d, kipp=k, unten=True)

    # ---- vordere Ausleger mit den Kanonen
    platte('pod', [(389, 217), (393, 238), (406, 333), (404, 390), (400, 390), (386, 349), (364, 317), (371, 289), (338, 272)], pod, 7, 9, kipp=(0, 0.04))
    platte('pod2', [(346, 262), (338, 273), (356, 311), (366, 319), (374, 288)], pod, 0, 8)
    dach('zahn1', [(357, 306), (353, 379), (359, 392), (367, 384), (377, 332)], [(370, 322, 5), (364, 360, 8), (359, 392, 0)], lambda x, y: -4 - (y - 306) * 0.22, 1, 1.4)
    dach('zahn2', [(385, 348), (403, 382), (394, 387), (362, 408), (366, 390)], [(394, 366, 7), (383, 384, 9), (362, 408, 0)], lambda x, y: 6 - (y - 348) * 0.30, 1, 1.4)
    platte('pod_u', [(389, 217), (393, 238), (406, 333), (404, 390), (400, 390), (386, 349), (364, 317), (371, 289), (338, 272)], podu, 5, 9, unten=True)
    arm = lambda x, y: float(np.interp(y, [97, 262], [-4, 4]))
    dach('arm', [(410, 97), (382, 184), (343, 262), (362, 275), (396, 262), (396, 232), (407, 212), (408, 184), (418, 148), (423, 107)],
         [(420, 104, 10), (404, 168, 17), (388, 222, 26), (372, 262, 24)], arm, 1, 1.1, fase=1.4, felder=(4, 1.2, 1.6))
    A, B = (432, 155, -3), (432, 13.5, -3)  # genau nach vorn
    drehteil('kanone', A, B, [(0, 4), (0.02, 7.5), (0.1, 9.5), (0.29, 10), (0.30, 12.5), (0.37, 13), (0.38, 11)])
    drehteil('kanone_ring', A, B, [(0.38, 11), (0.385, 13.2), (0.50, 13.2), (0.505, 11)])
    drehteil('kanone_rohr', A, B, [(0.505, 11), (0.51, 12.5), (0.545, 12.5), (0.55, 10.5), (0.68, 9.6), (0.80, 8.6), (0.81, 6.8), (0.84, 6.8), (0.845, 8), (0.87, 8),
                                  (0.875, 5.6), (0.96, 4.6), (1, 3.4), (1, 2.0), (0.93, 1.8)], deckel=(True, True))
    # Gehäuse: Die Kanone steckt hinten in einem Träger, der breit in den Arm übergeht, dazu zwei Schellen
    kissen('traeger', [(411, 106), (424, 108), (447, 116), (450, 152), (443, 170), (426, 196), (404, 228), (388, 250), (372, 250), (392, 200), (404, 160)],
           lambda x, y: float(np.interp(y, [106, 250], [-3, 2])), lambda x, y: float(np.interp(y, [106, 160, 250], [12, 15, 12])), rand=5)
    for s, zo in ((1, lambda x, y: 11.5), (-1, lambda x, y: -17.5)):
        u = '' if s > 0 else '_u'
        platte('traeger_p' + u, [(424, 121), (444, 127), (446, 152), (438, 168), (421, 194), (409, 211), (414, 176), (420, 148)], zo, 4, 6, unten=s < 0, fase=1.9, leihe=(-4, 505))
    for y0, y1, r in ((103, 113, 15.2), (117, 122, 14.0)):
        drehteil(f'schelle{y0}', (432, y1, -3), (432, y0, -3), [(0, r - 2), (0.12, r), (0.88, r), (1, r - 2)], seiten=16, fase=1.0, proj=False)
    for y in (134, 156):  # Bolzen auf dem Gehäuse
        kugel(f'bolzen{y}', (434 - (y - 134) * 0.35, y, 15.6), 2.0)
    for k in range(8):  # Leuchtfenster rund um den Kanonenring
        q = 2 * np.pi * k / 8
        d = np.subtract(B, A) / np.linalg.norm(np.subtract(B, A))
        u = np.cross(d, [0, 0, 1.0]); u /= np.linalg.norm(u); w = np.cross(u, d)
        rad, tan = np.cos(q) * u + np.sin(q) * w, -np.sin(q) * u + np.cos(q) * w
        c = [np.array(A) + np.subtract(B, A) * t for t in (0.395, 0.49)]
        ring = lambda o: [tuple(o + rad * r + tan * s) for r, s in ((12, -2.6), (13.9, -2.6), (13.9, 2.6), (12, 2.6))]
        schlauch(f'fenster{k}', [ring(c[0]), ring(c[1])], art=1.9, fase=0, proj=False)

    # ---- Flügelplatten, oben und unten
    F = dict(
        wurzel=([(387, 434), (384, 470), (375, 521), (340, 543), (274, 590), (288, 562), (300, 541), (312, 520), (335, 488), (350, 470)], 13, 9, (0.03, 0.03)),
        kante=([(251, 538), (285, 505), (340, 468), (386, 433), (352, 470), (335, 489), (312, 521), (302, 525)], 7, 8, (0, 0)),
        haupt=([(325, 561), (339, 578), (335, 597), (318, 640), (306, 683), (305, 697), (307, 784), (290, 758), (268, 734), (231, 715), (190, 702), (171, 700), (149, 704), (115, 727),
                (140, 685), (160, 653), (231, 614), (275, 588)], 9, 9, (0, 0.02)),
        aussen=([(161, 652), (141, 685), (115, 727), (97, 746), (112, 700), (124, 669), (145, 648)], 5, 7, (0, 0)),
        vorn=([(238, 563), (231, 589), (199, 625), (163, 648), (158, 640), (163, 612), (170, 609), (205, 592)], 4, 7, (0, 0)))
    for n, (p, h, d, k) in F.items():
        platte(n, p, fo, h, d, kipp=k)
        platte(n + '_u', p, fu, h * 0.7, d, kipp=k, unten=True)
    # Krallen an der Hinterkante
    dach('kralle1', [(166, 706), (170, 748), (118, 817), (137, 742), (150, 716)], [(162, 722, 11), (145, 762, 10), (118, 817, 0)], lambda x, y: fm(x) - 2 - (y - 706) * 0.16, 1, 1.2)
    dach('kralle2', [(229, 728), (237, 770), (184, 835), (201, 760), (212, 742)], [(224, 744, 13), (208, 782, 11), (184, 835, 0)], lambda x, y: fm(x) - 2 - (y - 728) * 0.18, 1, 1.2)
    dach('kralle3', [(302, 776), (306, 790), (297, 809), (249, 876), (262, 796), (258, 772)], [(290, 788, 15), (274, 826, 12), (249, 876, 0)], lambda x, y: fm(x) - 2 - (y - 776) * 0.20, 1, 1.2, art=DUNKEL)
    # Klingen an den Flügelspitzen: hohe, schräg gestellte Finnen
    kl = lambda x, y: fm(105) - 4 - (y - 560) * 0.03
    dach('klinge', [(144, 559), (106, 606), (80, 651), (64, 716), (41, 812), (84, 745), (102, 700), (120, 640)],
         [(144, 559, 0), (121, 616, 30), (100, 662, 44), (80, 726, 28), (41, 812, 0)], kl, 1, 1.4, fase=1.6, felder=(5, 1.6, 2.2))

    # ---- Heckklingen und Triebwerke
    dach('stachel', [(386, 776), (397, 830), (391, 900), (389, 960), (393, 989), (384, 976), (368, 910), (355, 846), (362, 822), (372, 784)],
         [(384, 790, 20), (388, 832, 34), (383, 900, 22), (388, 960, 8), (393, 989, 0)], lambda x, y: 4, 1, 1, fase=1.5, felder=(4, 1.4, 2))
    platte('sporn', [(391, 729), (398, 743), (380, 777), (351, 821), (354, 790), (364, 768), (380, 742)], lambda x, y: 34 - (y - 730) * 0.10, 8, 12)
    platte('sporn_u', [(391, 729), (398, 743), (380, 777), (351, 821), (354, 790), (364, 768), (380, 742)], lambda x, y: -36 + (y - 730) * 0.10, 8, 12, unten=True)
    T = 453
    schlauch('gondel', [achteck(T + 6, 652, 34, 20, 26), achteck(T + 6, 690, 30, 24, 38), achteck(T + 5, 694, 28, 28, 42), achteck(T + 2, 766, 18, 38, 48), achteck(T + 2, 772, 14, 33, 40)], fase=2)
    schlauch('kragen_t', [achteck(T, 786, 8, 40, 42), achteck(T, 794, 6, 46, 50), achteck(T, 822, 4, 51, 54, y_oben=818), achteck(T, 852, 2, 53, 54, y_oben=824)], fase=2)
    aussen = [achteck(T, 846, 3, 45, 46, y_oben=822), achteck(T, 936, 0, 40, 43, y_oben=881)]
    innen = [achteck(T, 936, 0, 35, 38, y_oben=881), achteck(T, 900, 0, 31, 33, y_oben=862), achteck(T, 868, 0, 28, 30, y_oben=842)]
    schlauch('duese', aussen + innen, fase=1.2, deckel=(True, False))
    for r, a, d in ((1.0, 1.7, 0), (0.80, 2.0, 1.5), (0.52, 2.5, 3)):  # Brennkammer: außen dunkelrot, innen gelb
        schlauch(f'glut{a}', [achteck(T, 869 + d, 0, 29 * r, 31 * r, y_oben=843 + d), achteck(T, 866, 0, 28 * r, 30 * r, y_oben=840)], art=a, fase=0, proj=False)
    for k in range(12):  # Leitschaufeln vor der Glut
        q = 2 * np.pi * k / 12
        c, s = np.cos(q), np.sin(q)
        zu = lambda r, w, y: (T + r * c - w * s, y - (r * s / 31) * 14, r * s + w * c)
        schlauch(f'schaufel{k}', [[zu(9, -0.8, 870), zu(9, 0.8, 870), zu(9, 0.8, 863), zu(9, -0.8, 863)], [zu(30, -1.5, 870), zu(30, 1.5, 870), zu(30, 1.5, 863), zu(30, -1.5, 863)]], fase=0, proj=False)
    for k, (y, yo) in enumerate(((922, 875), (908, 868), (894, 861))):  # Lamellen in der Düse
        schlauch(f'lamelle{k}', [achteck(T, y, 0, 37.5, 40, y_oben=yo), achteck(T, y - 4, 0, 37.5, 40, y_oben=yo - 3), achteck(T, y - 4, 0, 31 - k * 1.5, 33 - k * 1.5, y_oben=yo - 3), achteck(T, y, 0, 31 - k * 1.5, 33 - k * 1.5, y_oben=yo)],
                 fase=0, deckel=(False, False), proj=False)
    feder('feder', (396, 582, oben(396, 582) + 3), (394, 682, oben(394, 682) + 3), 10, 2.6, 10, proj=False)

    # ---- Bauch: Kielwaffe, Leitungen, Wartungsklappen
    for y0, y1, x, r in ((430, 640, 446, 5), (470, 700, 434, 3.6)):
        ys = np.linspace(y0, y1, 9)
        for a, b in zip(ys[:-1], ys[1:]):
            drehteil(f'rohr{x}_{a:.0f}', (x, a, unten(x, a) - 4), (x, b, unten(x, b) - 4), [(0, r), (0.86, r), (0.87, r * 1.35), (1, r * 1.35)], seiten=12)
