"""Waran (Split-Sturmfregatte, 400 m): 3D-Modell nach src/assets/sprites/split-sturmfregatte-ki.webp. 1 Bildpunkt (1024er Maß) = 39,8 cm.

Gebaut wie ein riesiger Jäger: vorn im Mittelrücken ein langes Cockpit, dahinter läuft der Rücken flach nach achtern. Links und rechts je eine Panzerkette:
Bugklinge, drei Turmplätze, Triebwerk. Die Türme sitzen flach in der Panzerung, zwei kleine je Seite auch unter den Ketten.
Unten: offene Jägerluke mit Landelichtern, Kiel mit Tanks, Kühlrippen, Sensorkuppeln.
"""
import os
import haut
from gross import *  # noqa: F403

haut.FEIN, haut.GROSS = 3.4, True
F = 3.3 / 39.8
MT = meter(F)
KANZEL = 245
KALTGLUT = (7.0, 9.0, 9.0)
R = Rumpf([(152, 4, 1.5, 3, -2, 2, -8), (170, 14, 4, 11, -2, 8, -16), (190, 24, 8, 17, -2, 12, -24), (215, 34, 12, 23, -2, 17, -32), (240, 41, 12, 29, -2, 21, -38), (267, 45, 12, 34, -2, 24, -44), (290, 45, 12, 36, -2, 26, -48), (306, 43, 14, 33, -2, 26, -50),
           (395, 43, 14, 35, -2, 26, -52), (412, 43, 13, 31, -2, 26, -52), (540, 43, 13, 31, -2, 26, -52), (600, 43, 13, 33, -2, 26, -50), (680, 41, 13, 32, -2, 25, -46), (740, 39, 13, 28, 0, 22, -42), (800, 37, 12, 25, 0, 20, -38), (890, 33, 12, 21, 0, 17, -32), (958, 26, 11, 15, 0, 11, -22)])
T = Rumpf([(287, 50, 12, 19, 40, 24, 30), (298, 57, 13, 21, 44, 24, 30), (350, 60, 13, 21, 46, 25, 30), (462, 60, 13, 21, 44, 25, 30), (467, 56, 13, 21, 44, 25, 30), (541, 55, 13, 20, 44, 25, 30), (549, 50, 13, 19, 42, 24, 30), (606, 47, 13, 18, 40, 23, 30)], (0.94, 0.55, 0.7, 0.6))
K = Seite([(5, 474.6, 475.4, 476.0, 476.6, 3, 0, -3, 0.6), (30, 465, 473, 474, 476.4, 11, 0, -10, 1.5), (66, 449.5, 462, 463, 476, 20, 0, -19, 2.5), (109.5, 426.5, 450, 451, 470, 28, 0, -27, 4), (113, 430, 449, 450, 470, 28.5, 0, -27.5, 4), (140, 422, 442, 443, 467, 32, 0, -31, 5), (170, 413, 434, 435, 462, 35, 0, -34, 6),
           (180, 410, 431, 432.5, 440, 35, 0, -34, 6), (198, 404.5, 430, 431.5, 437.5, 35, 0, -34, 6), (236, 404.5, 425, 427, 431, 34, 0, -34, 6), (250, 408, 424, 429, 432, 34, 0, -34, 6), (272, 404, 424, 430, 446, 35, 0, -35, 6), (292, 399.5, 410, 453.5, 459, 35, 0, -36, 7), (311, 392, 401, 455.5, 459, 35, 0, -37, 7),
           (335, 399, 417, 454.5, 458, 35, 0, -36, 7), (346, 412, 420, 436, 448, 36, 0, -36, 7), (372, 403, 413, 419, 430, 38, 0, -36, 6), (390, 392, 406, 418, 424, 41, 0, -37, 6), (406, 377, 394, 438, 442, 44, 0, -39, 7), (421, 366, 370, 458, 462, 45, 0, -41, 8), (445, 362, 367.5, 459, 462, 45, 0, -42, 8),
           (472, 359.5, 366, 456.5, 461, 45, 0, -42, 8), (490, 374, 395, 438, 450, 44, 0, -40, 7), (506, 389, 412, 418, 429, 42, 0, -38, 6), (525, 398, 408, 418.5, 423, 40, 0, -36, 6), (562, 407, 413.5, 416, 424, 39, 0, -35, 6), (582, 404, 412, 415.5, 430, 40, 0, -36, 6), (597, 396, 407, 424, 437, 41, 0, -37, 7),
           (608, 388, 401, 441, 445, 42, 0, -38, 7), (624, 381, 391, 442, 446, 42, 0, -38, 7), (637, 378, 393, 441.5, 446, 42, 0, -38, 7), (652, 377, 396, 424, 434, 41, 0, -37, 7), (668, 377, 397, 400, 405, 39, 0, -36, 6), (690, 369, 384, 387, 389, 36, 0, -34, 5), (716, 356, 364.5, 366, 367, 34, 0, -32, 5),
           (735, 349, 363, 364.5, 365, 33, 0, -31, 5), (768, 344.5, 360, 361, 362, 31, 0, -29, 5)])
N = Seite([(697, 399, 404, 431, 434, 30, 2, -24, 6), (706, 383, 401, 429.5, 444, 47, 2, -36, 8), (731, 364, 397, 429.5, 444, 53, 2, -42, 9), (768, 352, 392, 429.5, 441, 55, 2, -44, 10), (800, 344, 385, 430, 438, 55, 2, -45, 10), (850, 339, 368, 430, 440, 53, 2, -45, 10), (893, 348, 372, 428, 452, 46, 2, -42, 8)])
SOCKEL = [(429.7, 309.6, 12.5), (413, 445.5, 28), (417.3, 622.5, 12.5)]  # x, y, Radius; sitzen flach im Ring aus dem Bild
UNTEN = [(430, 314, 12.5), (414, 628, 12.5)] if not os.environ.get('RAND') else [(411, 314, 12.5), (396, 628, 12.5)]  # kleine Türme unter den Ketten
q = lambda pts: [(x if x == M else x - 1.3, y) for x, y in pts]  # im Bild abgelesene Punkte sitzen 1,3 Punkte neben der Achse


def cockpit(o):
    """Langes, flaches Cockpit im Mittelrücken, 36 m lang und 13 m breit: fünf Leute an ihren Pulten, rundum Glas, hinten liegen die Panzerblenden bereit."""
    boden = 35
    ringe = [(194, [(6, 27), (4, 30.5), (2.5, 31.5)]), (212, [(11, 33), (8, 41), (4.5, 44)]), (236, [(14.5, 39), (10.5, 50), (6, 53.5)]), (262, [(16, 43), (11.5, 55), (7, 58.5)]), (286, [(15.5, 45), (11, 56.5), (7, 60)])]
    kanzel('rumpf', ringe, boden, [], F, stark=8.0, wanne=0.86)
    # Einrichtung: heller Gang in der Mitte, Pulte an beiden Seiten, hinten auf einer Stufe der Platz des Kommandanten und die Rückwand mit der Sternenkarte
    rand = lambda y: float(np.interp(y, [q[0] for q in ringe], [q[1][0][0] for q in ringe])) * 0.86
    schlauch('gang', [[(M - w, y, boden), (M + w, y, boden), (M + w, y, boden + 0.35), (M - w, y, boden + 0.35)] for y, w in ((206, 3.4), (222, 5.4), (284, 6.2))], art=HELL, proj=False, fase=0, spiegeln=False)
    schlauch('podest', [[(M - w, y, boden), (M + w, y, boden), (M + w, y, boden + 1.6), (M - w, y, boden + 1.6)] for y, w in ((262, 5.0), (284, 6.6))], art=DUNKEL, proj=False, fase=0.2, spiegeln=False)
    leiste('podestlicht', (M - 4.6, 261.8, boden + 1.2), (M + 4.6, 261.8, boden + 1.2), 0.3, 0.3, art=FENSTER, fase=0, spiegeln=False)
    def pult(n, x, y, blick, z=boden, spiegeln=True):
        c, d = np.sin(np.radians(blick)), -np.cos(np.radians(blick))
        quer = abs(c) > 0.7
        kaesten('pult_' + n, [klotz(x + 3.6 * c, y + 3.6 * d, z, z + 2.3, 1.0 if quer else 3.0, 3.0 if quer else 1.0, 0.2)], art=DUNKEL, spiegeln=spiegeln)
        kaesten('schirm_' + n, [klotz(x + 3.7 * c, y + 3.7 * d, z + 2.35, z + 2.6, 0.7 if quer else 2.5, 2.5 if quer else 0.7)], art=TUERKIS, spiegeln=spiegeln)
        kaesten('sitz_' + n, [klotz(x - 1.7 * c, y - 1.7 * d, z, z + 1.3, 1.0, 1.0, 0.1), klotz(x - 2.6 * c, y - 2.6 * d, z, z + 3.4, 0.3 if quer else 1.0, 1.0 if quer else 0.3)], art=STOFF, spiegeln=spiegeln)
    figur(M, 214.5, boden, F, blick=0, arme='pult')
    pult('steuer', M, 214.5, 0, spiegeln=False)
    for k, y in enumerate((229, 241, 253)):
        x = M - rand(y) + 5.6
        for s in (-1, 1):
            figur(M + s * (M - x), y, boden, F, blick=s * 90, arme='pult' if k != 1 or s > 0 else 'haengen')
        pult(f'seite{k}', x, y, -90)
    figur(M, 272, boden + 1.6, F, blick=0)
    pult('kdt', M, 272, 0, boden + 1.6, spiegeln=False)
    kaesten('rueckwand', [klotz(M, 285.2, boden, 53, 11.5, 0.6)], art=HELL, spiegeln=False)
    kaesten('sternenkarte', [klotz(M, 284.4, boden + 6, boden + 12.5, 7.0, 0.2), klotz(M - 9.4, 284.4, boden + 6, boden + 10, 1.4, 0.2), klotz(M + 9.4, 284.4, boden + 6, boden + 10, 1.4, 0.2)], art=TUERKIS, spiegeln=False)
    kaesten('deckenlicht', [klotz(M + s * 2.6, y, z - 3.6, z - 3.2, 0.5, 3.4) for y, z in ((236, 52.5), (250, 55.5), (264, 58), (277, 59)) for s in (-1, 1)], art=FENSTER, spiegeln=False)
    kaesten('bodenlicht', [klotz(M - rand(y) + 0.8, y, boden, boden + 0.4, 0.25, 1.1) for y in range(216, 284, 6)], art=FENSTER)
    # Dachholm aus Panzerstahl über der Mittelscheibe: schützt von oben, gibt dem Glas einen Grat
    schlauch('dachholm', [[(M - w, y, z), (M + w, y, z), (M + w * 0.55, y, z + 2.4), (M - w * 0.55, y, z + 2.4)] for y, w, z in ((210, 2.0, 43.6), (236, 4.0, 53.4), (262, 5.2, 58.5), (290, 6.0, 60.1))], art=ROT, proj=False, fase=0.4, spiegeln=False)
    # Panzerblenden: drei Bögen liegen hinter dem Glas übereinander und fahren im Gefecht nach vorn
    for k in range(3):
        y, a = 288 + k * 5.5, 1.5 * (2 - k)
        bogen = [(17.2, 41), (16.6 + 0.2 * a, 47), (12 + 0.3 * a, 58.5 + a), (7.5, 62 + a)]
        aussen = [(M - w, h) for w, h in bogen] + [(M + w, h) for w, h in bogen[::-1]]
        schlauch(f'blende{k}', [[(x, yy, z) for x, z in aussen] for yy in (y, y + 6.5)], art=ROT if k % 2 == 0 else DUNKEL, proj=False, fase=0.5, spiegeln=False)
    for s in (-1, 1):  # Laufschienen neben dem Glas
        rohrweg(f'blendenschiene{s}', [(M + s * (w + 1.6), y, z - 0.6) for y, ((w, z), *_) in ringe], 0.9, seiten=8, spiegeln=False, proj=False)


def modell():
    bau.UNTERBILD[0], bau.STEIGUNG[0] = False, 0.1
    o, to = R.oben, T.oben
    wr = rumpfwand(R)
    R.bauen(art=ROT, seite=19)
    # ---- Mittelrumpf oben: Panzerstufen mit Lichtspalten dazwischen
    platte('haube1', voll(q([(M, 157), (510, 168), (505, 190), (M, 190)])), o, 4, 8, spiegeln=False)
    cockpit(o)
    belegen(None, [(q([(508.5, 168), (500.5, 213), (491, 230), (484, 238), (489, 216), (498, 188)]), 3, 7, 0), (q([(500, 230), (500, 267), (479, 298), (475, 290), (483, 247)]), 4, 8, 0.02)], o)
    belegen(None, [(q([(499, 300), (481, 304), (480, 372), (496, 372)]), 3, 7, 0), (q([(494, 373), (499, 378), (487, 400), (478, 412), (477, 400)]), 5, 8, 0), (q([(489, 404), (498, 462), (492, 470), (484, 440), (483, 414)]), 3, 7, 0), (q([(498, 478), (500, 548), (483, 590), (481, 520), (487, 500)]), 4, 8, 0.01),
                   (q([(498, 560), (500, 680), (500, 756), (494, 752), (484, 706), (484, 620)]), 4, 8, 0), (q([(497, 765), (498, 820), (501, 880), (494, 888), (489, 840), (488, 772)]), 3, 7, 0), (q([(495, 896), (500, 905), (501, 952), (497, 948)]), 2, 6, 0)], o)
    for n, y0, y1, h in (('a', 611, 679, 4), ('b', 826, 876, 5)):
        platte('mitte_' + n, voll(q([(M, y0), (502, y0), (502, y1), (M, y1)])), o, h, 8, spiegeln=False)
    platte('mitte_c', voll(q([(M, 686), (504, 686), (502, 700), (503, 742), (M, 746)])), o, 3, 6, art=DUNKEL, voll=True, spiegeln=False)
    lichtzeile('spalt3', 501, 523, 820.5, 40, 6, F)
    lichtzeile('spalt4', 501, 523, 893, 35.4, 5, F)
    gitter('abluft', [(501, 762), (523, 762), (523, 816), (501, 816)], lambda x, y: o(M, y) + 1, 11, 4, 2.6, spiegeln=False)
    gitter('abluft2', [(501.5, 901), (522.5, 901), (521, 956), (503, 956)], lambda x, y: o(M, y) + 0.5, 11, 3, 2, spiegeln=False)
    fenster('fenster_bug', wr, 196, 262, (6, 13, 20), F, saat=3, an=0.6)
    fenster('fenster_rumpf', wr, 306, 540, (6, 13, 20, 27), F, saat=5)
    fenster('fenster_rumpf2', wr, 604, 742, (6, 13, 20), F, saat=8, an=0.6)
    kapseln('kapsel', wr, np.linspace(430, 530, 7), -12, F)
    # ---- Panzerrücken: flach und gestreckt, läuft vom Cockpit nach achtern
    T.bauen('ruecken', art=ROT, seite=17, bauch=True)
    for n, y0, y1, w, h, art in (('a', 306, 352, 11, 4, ROT), ('b', 358, 372, 12, 2, DUNKEL), ('c', 378, 424, 10.5, 4.5, ROT)):
        platte('rueckenkamm_' + n, voll(q([(M, y0), (M - w * 0.72, y0), (M - w, y1 - 6), (M - w * 0.9, y1), (M, y1)])), to, h, 7, art=art, voll=art == DUNKEL, spiegeln=False)
    lichtzeile('spalt2', 503, 521, 355, to(M, 355) + 0.6, 5, F)
    platte('rueckendach', voll(q([(M, 432), (502, 432), (502, 460), (M, 460)])), to, 3, 6, spiegeln=False)
    platte('rueckendach2', voll(q([(M, 474), (502, 474), (502, 538), (M, 538)])), to, 4, 7, spiegeln=False)
    platte('achterdeck', voll(q([(M, 553), (505, 553), (504, 606), (M, 606)])), to, 3, 6, art=DUNKEL, voll=True, spiegeln=False)
    gitter('rueckenlueftung', [(504, 490), (520, 490), (520, 526), (504, 526)], lambda x, y: to(M, y) + 3.6, 9, 3, 2, spiegeln=False)
    for s in (-1, 1):
        mast(f'funk{s}', M + s * 9, 446, to(M, 446) + 2, MT(12), F, spiegeln=False)
    drehteil('radararm', (M - 13, 500, 66), (M + 13, 500.01, 66), [(0, 1.2), (1, 1.2)], seiten=10, proj=False, spiegeln=False)
    leiste('radarfuss', (M, 500, 56), (M, 500.01, 66), 3, 3, art=DUNKEL, spiegeln=False)
    for s in (-1, 1):
        drehteil(f'radar{s}', (M + s * 13, 500, 66), (M + s * 13, 495, 67), [(0, 1.5), (0.3, 3.4), (1, 6.0), (1.02, 5.2), (0.5, 1.4)], seiten=18, proj=False, spiegeln=False)
    kuppel('kuppel_t', M, 451, to(M, 451) + 3, 6, spiegeln=False)
    # ---- Panzerketten
    K.bauen('kette')
    fo = K.oben
    K2 = [(q([(477, 12), (477, 40), (475, 90), (472, 110), (455, 114), (455, 92), (470, 52)]), 2, 6, 0), (q([(475.5, 14), (467, 52), (453, 90), (432, 108), (452, 68)]), 2, 6, 0),
          (q([(453, 118), (460, 117), (470, 127), (467, 162), (443, 176), (436, 177), (440, 158)]), 3, 7, 0), (q([(449, 103), (450, 116), (433, 176), (424, 184), (409, 194), (426, 140), (432, 127)]), 3, 7, 0),
          (q([(436, 182), (441, 181), (432, 240), (428, 246), (426, 240)]), 3, 7, 0),
          (q([(429, 274), (455, 293), (449, 304), (444, 296), (431, 290), (418, 296), (409, 306), (403, 306)]), 2, 7, 0), (q([(402, 311), (411, 314), (415, 324), (424, 331), (434, 332), (446, 325), (451, 313), (456, 300), (456, 331), (424, 341)]), 2, 7, 0),
          (q([(425, 345), (452, 337), (424, 382), (421, 380)]), 3, 7, 0), (q([(419, 346), (420, 386), (404, 397), (385, 404), (400, 384)]), 3, 7, 0),
          (q([(419, 393), (458, 420), (457, 430), (447, 412), (430, 403), (414, 401), (397, 405), (380, 417), (373, 419)]), 2, 7, 0), (q([(371, 424), (372, 437), (370, 455), (378, 472), (392, 485), (414, 490), (436, 484), (450, 470), (457, 454), (457, 473), (417, 503), (369, 470)]), 2, 7, 0),
          (q([(368, 427), (368, 468), (363, 466), (365, 436)]), -3, 7, 0), (q([(404, 498), (417, 508), (420, 540), (416, 564), (412, 560), (405, 520)]), 3, 7, 0), (q([(422, 512), (424, 545), (428, 580), (443, 604), (441, 606), (418, 586), (419, 560)]), 2, 7, 0),
          (q([(416, 591), (441, 609), (441, 616), (433, 606), (419, 601), (404, 606), (395, 618), (393, 620)]), 2, 7, 0), (q([(393, 627), (398, 637), (409, 645), (423, 645), (436, 636), (442, 627), (442, 637), (400, 667), (398, 650)]), 2, 7, 0),
          (q([(389, 626), (395, 648), (397, 670), (384, 672), (381, 640)]), 1, 7, 0), (q([(396, 674), (386, 688), (370, 708), (354, 728), (372, 692), (380, 676)]), 3, 7, 0)]
    for n, (p, h, d, kipp) in enumerate(K2):
        if n in (8, 17):  # reichen über die Bordkante: biegen sich mit, statt als Keil überzustehen
            schmiege(f'panzer{n}', p, deckhaut(fo), h, d, raster=(5, 5), proj=False)
            continue
        platte(f'panzer{n}', p, fo, h, d, kipp=(0, kipp))
    lampe_y = ((415, 216), (415, 230))
    platte('lampenfeld', q([(408, 206), (420, 198), (421, 236), (414, 244), (408, 236)]), fo, 2, 9, art=DUNKEL, proj=False)
    for x, y in lampe_y:
        lampe(f'scheinwerfer{y}', x - 1, y, fo(x, y) + 3, 4.2)
    schlitz('klingenlicht', (462.5, 111, fo(462, 113) + 3), (462, 120, fo(462, 120) + 3), 4, 2.3)
    fenster('kettenfenster_a', K.wand, 142, 196, (-4, 3), F, saat=11, an=0.5)
    fenster('kettenfenster_b', K.wand, 424, 470, (-22, -14, -5, 4, 13, 22, 31), F, saat=12)
    fenster('kettenfenster_c', K.wand, 606, 664, (-16, -5, 4, 14, 24), F, saat=13, an=0.6)
    fenster('kettenfenster_d', K.innenwand, 424, 470, (12, 20, 28, 36), F, saat=14, innen=True, an=0.6)
    fenster('kettenfenster_e', K.innenwand, 296, 334, (10, 18, 26), F, saat=15, innen=True, an=0.5)
    # Panzergürtel an den Flanken
    for n, y0, y1, zz in (('v', 60, 190, ((-4, 5),)), ('m3', 340, 421, ((-5, 7), (9, 22), (23, 36))), ('m4', 474, 560, ((-5, 7), (9, 22), (23, 36))), ('v2', 120, 400, ((-16, -7), (-27, -17))), ('h', 660, 764, ((-6, 6), (-18, -7)))):
        wandfeld('guertel_' + n, K.wand, y0, y1, zz, F, saat=len(n) + y0)
    wandfeld('guertel_u', K.wand, 424, 650, ((-40, -27),), F, saat=9)
    wandfeld('guertel_i', K.innenwand, 30, 168, ((-5, 7), (8, 17)), F, innen=True, saat=4)
    for y, z in ((258, 0), (352, 20), (738, 4)):
        duesenblock(f'steuerduese{y}', K.wand(y, z) + 1, y, z, F)
    # Außenhaut zwischen den Turmplatten: dunkle Rippenbänder wie im Bild
    for n, p in (('v', [(399, 330), (412, 342), (415, 352), (397, 394), (368, 420), (366, 424), (384, 384), (397, 360)]), ('h', [(364, 486), (378, 494), (399, 530), (409, 562), (404, 590), (384, 622), (380, 622), (396, 590), (398, 556), (386, 524)])):
        kissen('rippenband_' + n, q(p), lambda x, y: -2, lambda x, y: 17, rand=3, kante=0.8, voll=True, bauch=False)
    # ---- Turmplätze: Panzerring aus dem Bild, darin flach der Sockel
    for k, (x, y, r) in enumerate(SOCKEL):
        ring, zd = (40.5 if r > 20 else 19.5), fo(x, y)
        trommel(f'turmring{k}', x, y, zd, [(ring, -5), (ring, 1.0), (ring * 0.985, 1.6), (ring * 0.83, 1.6), (ring * 0.82, 0.3), (1, 0.3)], seiten=48, voll=True, fase=0.4)
        for i in range(12):
            a = 2 * np.pi * i / 12
            kaesten(f'ringblock{k}_{i}', [klotz(x + ring * 0.91 * np.sin(a), y - ring * 0.91 * np.cos(a), zd + 0.6, zd + 2.7, ring * 0.05, ring * 0.05)], art=HELL if i % 3 == 0 else DUNKEL, fase=0.2)
        turmsockel(x, y, zd + 1.7, r, tief=8)
    figur(443, 452, fo(443, 452) + 4, F, blick=60, arme='pult')
    # ---- Bugrohre: Mündungsbremse, Rohr, Rückstoßfeder, Verschluss mit Halterung am Rumpf und an der Klinge
    X, Z = 485.7, 2
    rohr('bugrohr', X, Z, [(184, 7), (176, 8), (160, 8), (158, 5.2), (136, 5.2), (135, 7.6), (126, 7.6), (125, 5.6), (100.5, 5.6), (100, 7.6), (86, 7.6), (85, 5.2), (43.5, 4.8), (43, 5.6), (28, 5.2)], bohrung=0.62)
    feder('rueckstoss', (X, 157, Z), (X, 137, Z), 6.6, 1.0, 8, proj=False)
    schlauch('verschluss', [achteck(X, y, Z, w, h) for y, w, h in ((156, 8, 9), (160, 9.5, 11), (184, 9.5, 12), (200, 6.5, 9))], art=ROT, seite=26, fase=0.8)
    for y in (130, 93):
        schelle(f'rohrschelle{y}', X, y, Z, 9.2, 5)
    balken('rohrhalter1', (X - 4, 130, Z), (458, 132, Z - 2), 9, 9)
    balken('rohrhalter2', (X - 4, 93, Z), (464, 95, Z - 2), 6, 8)
    balken('rohrhalter3', (X, 176, Z - 2), (446, 184, Z - 3), 14, 16)
    balken('rohrhalter4', (X, 180, Z - 4), (502, 196, Z - 6), 14, 14)
    schlauch('bugjoch', [[(M - w, y, a), (M + w, y, a), (M + w, y, b), (M - w, y, b)] for y, w, a, b in ((136.5, 7, -9, 7), (150, 8, -12, 10), (176, 12, -16, 12))], voll=True, fase=1, spiegeln=False)
    for s in (-1, 1):
        leiste(f'jochlicht{s}', (M + s * 8.6, 141, 6), (M + s * 9.4, 152, 8), 1.6, 2, art=2.1, fase=0, spiegeln=False)
        leiste(f'jocharm{s}', (M + s * 9, 146, -2), (M + s * 21, 152, 0), 6, 7, art=DUNKEL, spiegeln=False)
    # ---- Zwischendeck: Maschinen, Spulen, Streben, Leitungen
    kissen('zwischendeck', [(500, 186), (470, 178), (446, 184), (434, 240), (434, 262), (452, 288), (452, 338), (424, 388), (436, 404), (452, 424), (452, 474), (424, 506), (422, 580), (440, 606), (440, 642), (404, 684), (432, 700), (438, 800), (446, 888), (462, 930), (498, 940), (498, 700), (498, 400)],
           lambda x, y: -6, lambda x, y: 15, rand=2, kante=0.9, voll=True)
    deck = lambda x, y: 9.0
    for n, (a, b) in enumerate((((446, 188), (441, 242)), ((461, 188), (459, 242)))):
        feder(f'spule{n}', (*a, 14), (*b, 14), 6.4 if n == 0 else 4.4, 1.25, 15, voll=True)
        leiste(f'spulenkern{n}', (*a, 14), (*b, 14), 4, 4, art=1.75, fase=0)
    balken('spulenrahmen', (454.5, 184, 16), (453, 246, 16), 4, 12)
    balken('spulenjoch', (434, 244, 16), (454, 252, 16), 5, 12)
    balken('spulenjoch2', (452, 252, 16), (472, 240, 16), 5, 12)
    balken('spulenjoch3', (447, 184, 16), (466, 172, 16), 6, 12)
    balken('aggregat1', (468, 268, 15), (468, 306, 15), 9, 12)
    drehteil('aggregat2', (469, 338, 16), (469, 312, 16), [(0, 5), (0.2, 7), (0.45, 4), (0.55, 4), (0.8, 7), (1, 5)], seiten=8, voll=True)
    for n, a, b, c in (('v', (429, 393), (470, 362), (470, 350, 374)), ('h', (430, 512), (470, 541), (473, 536, 562))):
        balken('strebe_' + n, (*a, 23), (*b, 23), 10, 13, fase=1)
        balken('strebenfuss_' + n, (c[0], c[1], 22), (c[0], c[2], 22), 12, 14, fase=1)
        for x, y in (a, b):
            trommel(f'bolzen{n}{x}', x + (3 if x == a[0] else -3), y + (-2 if n == 'v' else 2) * (1 if x == a[0] else -1), 28.5, [(2.6, -1), (2.6, 1), (1.6, 1.4)], seiten=6, proj=False)
    feder('spule_h', (442, 536, 13), (442, 586, 13), 8.6, 1.4, 15, voll=True)
    leiste('spulenkern_h', (442, 538, 13), (442, 584, 13), 7, 7, art=1.75, fase=0)
    for x in (430.5, 456):
        balken(f'spulenwange{x}', (x, 530, 14), (x, 590, 14), 4.5, 15)
    balken('spulenfuss', (430, 590, 13), (458, 590, 13), 6, 14)
    for n, x, y0, y1, r in (('a', 476.8, 444, 486, 2.6), ('b', 474.2, 592, 656, 2.6), ('c', 466.5, 390, 424, 1.8), ('d', 465.5, 486, 528, 1.8), ('e', 473.8, 896, 926, 2.0)):  # Leuchtröhren in ihren Fassungen
        leiste(f'roehre_{n}f', (x, y0 - 3, 15), (x, y1 + 3, 15), r * 3.0, 10, art=DUNKEL)
        drehteil(f'roehre_{n}', (x, y1, 20.5), (x, y0, 20.5), [(0, r), (1, r)], seiten=10, art=2.0, proj=False)
        for y in np.arange(y0 + 6, y1 - 2, 10):
            leiste(f'roehre_{n}k{y:.0f}', (x - r * 1.5, y, 20.8), (x + r * 1.5, y, 20.8), 1.4, r * 2.2, art=DUNKEL, fase=0)
    rohrweg('haupt1', [(464.5, 586, 20), (464.5, 640, 20), (464.5, 700, 21), (465, 735, 21), (460, 744, 22), (440, 745, 23)], [3.4, 5.2, 6.8, 6.8, 6.6, 6.6], muffen=(0.30, 0.57, 0.70, 0.985))
    rohrweg('haupt2', [(476, 700, 20), (476.5, 744, 20), (466, 766, 20), (465.5, 820, 21), (467, 832, 21), (456, 846, 22)], [2.8, 4.4, 6.6, 6.8, 6.8, 6.4], muffen=(0.5, 0.80))
    rohrweg('haupt3', [(434, 838, 24), (456, 838, 24), (468, 852, 22), (468, 894, 20)], [9, 9, 8.6, 8], muffen=(0.04, 0.58))
    rohrweg('haupt4', [(465, 641, 21), (451, 643, 22), (451, 664, 22), (450.5, 738, 21)], [4.4, 4.4, 4.2, 3.4], muffen=(0.22, 0.36))
    rohrweg('haupt5', [(392, 700, 22), (400, 684, 24), (414, 683, 24), (446, 684, 22)], [7, 7.5, 7.5, 7], muffen=(0.62, 0.97))
    rohrweg('haupt6', [(458, 760, 15), (450.5, 764, 13.5), (450, 790, 13.5), (450, 822, 13.5)], [3, 4.2, 5, 5], muffen=(0.42, 0.85))
    rohrweg('haupt7', [(478, 776, 18), (481, 782, 18), (481, 890, 16)], [2.8, 2.8, 2.8], muffen=(0.5,))
    rohrweg('haupt8', [(421, 674, 20), (434, 662, 22), (447, 660, 22)], 3.8, muffen=(0.9,))
    for n, p, s, z in (('a', [(458, 262), (474, 262), (474, 340), (460, 340)], 1, 14), ('b', [(436, 400), (460, 380), (478, 380), (478, 440), (462, 440)], 2, 10), ('c', [(446, 600), (458, 600), (458, 632), (446, 632)], 3, 12), ('d', [(484, 700), (492, 760), (492, 880), (484, 880)], 4, 10)):
        kleinkram('kram_' + n, p, lambda x, y, z=z: 9.0, z, F, s)
    # ---- Triebwerke
    N.bauen('gondel')
    no = N.oben
    for n, (p, h) in enumerate(((q([(403, 699), (433, 699), (431, 705), (403, 705)]), 2), (q([(403, 708), (430, 708), (430, 784), (390, 803), (397, 760), (399, 735)]), 5), (q([(369, 731), (400, 708), (396, 734), (376, 749), (374, 766), (364, 779), (366, 750)]), 4),
                               (q([(395, 742), (396, 764), (389, 800), (362, 845), (344, 856), (342, 848), (346, 822), (362, 795), (378, 770), (384, 752)]), 3), (q([(390, 812), (390, 860), (373, 892), (364, 862), (370, 846)]), 4), (q([(433, 712), (444, 722), (441, 800), (434, 795), (433, 740)]), 2), (q([(441, 866), (452, 880), (460, 912), (446, 900), (440, 890)]), 2))):
        if n == 3:
            schmiege(f'gondelpanzer{n}', p, deckhaut(no), h, 7, raster=(5, 5))
            continue
        platte(f'gondelpanzer{n}', p, no, h, 9, art=ROT)
    platte('nietenband', q([(392, 812), (399, 808), (399, 856), (392, 861)]), no, 5, 8)
    for y in (816, 826, 838, 850):
        trommel(f'niete{y}', 394.5, y, no(394, y) + 5, [(1.3, -0.5), (1.3, 0.8), (0.7, 1.1)], seiten=6, proj=False)
    wandfeld('guertel_g', N.wand, 712, 890, ((-8, 11), (12, 24), (-24, -9)), F, saat=31, laenge=(9, 18))
    duesenblock('steuerduese_g', N.wand(842, -14) + 1, 842, -14, F)
    gitter('gondelkuehler', [(409, 805), (426, 805), (426, 864), (409, 864)], lambda x, y: no(417, y) + 2, 15, 5, 3.2)
    leiste('gondelglut', (417.5, 808, no(417, 806) + 2.6), (417.5, 861, no(417, 861) + 2.6), 14, 1, art=1.72, fase=0)
    schlitz('gondelspalt', (379, 757, no(380, 757) + 1), (386, 744, no(386, 744) + 1), 5, 1.9)
    platte('lampenfeld_h', q([(351, 858), (362, 852), (366, 890), (363, 898), (352, 888)]), no, 2, 9, art=DUNKEL, proj=False)
    for y, x in ((867, 356), (884, 358)):
        lampe(f'scheinwerfer_h{y}', x - 1, y, no(x, y) + 3.5, 4.2)
    schlauch('triebwerkshals', [achteck(417, y, 2, w, h) for y, w, h in ((846, 30, 42), (884, 35, 43), (900, 35, 40))], fase=1.5, voll=True, seite=95)
    duese('triebwerk', 417.5, 2, 37, 888, 921, 972, schaufeln=22, glut=KALTGLUT)
    for n, zeilen in (('a', [(880, 345, 352, 366, 373, 42, 2, -38, 8), (930, 361, 365, 372, 375.5, 33, 2, -29, 6), (966, 374, 375, 377, 378, 8, 2, -5, 2)]), ('i', [(896, 448, 452, 462, 470, 38, 2, -34, 7), (935, 456, 460, 470, 474, 30, 2, -27, 6), (960, 450, 453, 464, 468, 20, 2, -17, 4), (985, 442, 443, 444, 445, 6, 2, -3, 1)])):
        Seite(zeilen).bauen('finne_' + n)
    flosse('finne_o', 388, [(806, 50), (874, 92), (902, 96), (890, 48)], 6, 50, -0.25)
    flosse('finne_o2', 393, [(820, 50), (868, 80), (880, 80), (870, 48)], 10, 50, -0.25, art=DUNKEL)
    leiste('finnenlicht_o', (376.6, 896, 95.5), (376.6, 902, 95.5), 2.2, 2.2, art=2.4, fase=0)
    for k, y in enumerate((772, 782, 792, 802)):  # dunkle Rippen, in die Außenkante der Gondel eingelassen
        schmiege(f'aussenkasten{k}', [(345.5 - k * 0.6, y - 4.2), (361, y - 4.2), (361, y + 4.2), (345.5 - k * 0.6, y + 4.2)], lambda a, b: ((a, b, N.oben(a, b)), (0, 0, 1)), 2.6, 7, raster=(4, 9), art=DUNKEL, proj=False, fase=0.5)
    # ---- Unterseite Mittelrumpf: Jägerluke, Kiel mit Tanks
    u = R.unten
    bauchhangar('luke', 'rumpf', M - 24, M + 24, 318, 396, -51, 34, F)
    jaeger('gast', (M, 356, -48.8), F, 25, unten=False, spiegeln=False)
    for s in (-1, 1):
        leiste(f'schlitten{s}', (M + s * 5, 320, -47.5), (M + s * 5, 395, -47.5), 2, 2.4, art=DUNKEL, spiegeln=False)
    for k in range(5):
        leiste(f'schlittenq{k}', (M - 24, 326 + k * 15, -49), (M + 24, 326 + k * 15, -49), 1.6, 1.6, art=DUNKEL, spiegeln=False)
    schlauch('kiel', [[(M - w, y, -36), (M + w, y, -36), (M + w, y, z + 5), (M + w * 0.6, y, z), (M - w * 0.6, y, z), (M - w, y, z + 5)] for y, w, z in ((432, 11, -54), (446, 13, -72), (560, 13, -74), (690, 11, -66), (760, 7, -50))], fase=1.2, spiegeln=False, proj=False, art=ROT)
    fenster('kielfenster', lambda y, z: M - float(np.interp(y, [446, 560, 690], [13, 13, 11])), 450, 684, (-60, -67), F, saat=21)
    for k, y in enumerate((462, 502, 542, 582, 622)):
        drehteil(f'tank{k}', (M - 22, y + 30, -56), (M - 22, y, -56), [(0, 2), (0.05, 5), (0.15, 7), (0.85, 7), (0.95, 5), (1, 2)], seiten=18, art=ROT if k % 2 else DUNKEL, proj=False)
        for d in (7, 23):
            schelle(f'tankschelle{k}{d}', M - 22, y + d, -56, 7.8, 2.4)
    for k, y in enumerate(range(452, 690, 40)):
        platte(f'kielplatte{k}', voll([(M, y), (503, y + 2), (503, y + 32), (M, y + 34)]), lambda x, y_: float(np.interp(y_, [446, 560, 690], [-72, -74, -66])), 2, 5, unten=True, spiegeln=False, proj=False, art=ROT if k % 3 else DUNKEL)
    for k, p in enumerate(([(508, 172), (500, 200), (492, 240), (506, 240)], [(506, 246), (490, 250), (487, 296), (506, 308)], [(482, 318), (481, 396), (486, 396), (486, 318)], [(504, 700), (491, 706), (492, 770), (504, 776)], [(504, 784), (494, 788), (496, 850), (504, 856)])):
        platte(f'bauchplatte{k}', p, u, 3, 6, unten=True, proj=False, art=ROT if k % 2 == 0 else DUNKEL)
    kuppel('kuppel_u', M, 268, u(M, 268) - 2, 11, unten=True, spiegeln=False)
    kuppel('kuppel_u2', M, 880, u(M, 880) - 1, 8, unten=True, spiegeln=False)
    for s in (-1, 1):
        leiste(f'antenne_u{s}', (M + s * 7, 790, -36), (M + s * 9, 800, -78), 1.4, 1.4, art=DUNKEL, spiegeln=False)
    flosse('kielfinne', 497, [(800, -30), (868, -76), (896, -78), (884, -30)], 5, -30, 0.3)
    # ---- Unterseite der Ketten und dazwischen
    fu = K.unten
    for k, p in enumerate(([(476, 30), (470, 100), (446, 112), (452, 70)], [(468, 112), (464, 160), (432, 172), (444, 118)], [(430, 180), (430, 236), (414, 236), (414, 196)], [(430, 276), (452, 298), (450, 332), (420, 336), (404, 312)], [(420, 342), (428, 352), (416, 382), (404, 384)],
                           [(416, 396), (452, 424), (450, 470), (416, 498), (374, 470), (376, 424)], [(414, 510), (414, 562), (407, 560), (402, 524)], [(416, 588), (438, 608), (436, 640), (398, 664), (386, 626)])):
        platte(f'kettenbauch{k}', p, fu, 3, 7, unten=True, proj=False, art=ROT if k not in (2, 4, 6) else DUNKEL)
    trommel('bauchring', 413, 445.5, -45, [(26, 4), (26, -3), (22, -4), (21, 1), (1, 1)], seiten=36, proj=False)
    kuppel('bauchkuppel', 413, 445.5, -44, 14, unten=True)
    for x, y, r in UNTEN:
        flachsockel(x, y, r, unten=True)
    for k, y in enumerate(range(286, 690, 13)):  # Kühlrippen zwischen Kette und Mittelrumpf
        xa = float(np.interp(y, [286, 340, 390, 424, 474, 506, 580, 610, 640, 690], [452, 452, 426, 456, 456, 426, 424, 440, 440, 404]))
        leiste(f'rippe{k}', (xa, y, -21), (486, y + 4, -25), 2.6, 9, art=DUNKEL)
    for k, (x0, y0, x1, y1) in enumerate(((456, 300, 456, 336), (458, 430, 458, 470), (444, 612, 444, 640))):
        schlitz(f'bauchlicht{k}', (x0 + 8, y0, -27), (x1 + 8, y1, -27), 3, 1.75, tief=6)
    nu = N.unten
    for k, p in enumerate(([(402, 708), (428, 708), (430, 776), (396, 776), (392, 740)], [(390, 784), (430, 784), (430, 850), (382, 850)], [(382, 730), (386, 780), (362, 800), (364, 756)], [(376, 800), (370, 856), (354, 852), (356, 812)])):
        platte(f'gondelbauch{k}', p, nu, 3, 8, unten=True, proj=False, art=ROT if k != 1 else DUNKEL)
    gitter_z = lambda x, y: nu(410, 820) - 3
    for k in range(9):
        leiste(f'bauchkuehler{k}', (394, 792 + k * 6.4, nu(410, 820) - 4), (426, 792 + k * 6.4, nu(410, 820) - 4), 2.4, 3, art=DUNKEL)
    leiste('bauchkuehlerglut', (410, 790, nu(410, 820) - 3.0), (410, 846, nu(410, 820) - 3.0), 30, 1, art=1.68, fase=0)
    flosse('finne_u', 380, [(800, -40), (872, -84), (900, -88), (890, -38)], 6, -40, 0.25)
    for x, y, z in ((477.6, 8, 3), (375.8, 964, 9), (443.4, 984, 6)):
        leiste(f'pos{y}', (x, y, z), (x, y + 2.5, z), 1.8, 1.8, art=2.6, fase=0)
