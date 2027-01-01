"""Hetzer (Jagdrepeater der Split, M-Turm): eigenes 3D-Modell nach src/assets/sprites/split-turm-hetzer-ki.webp.

Nullhöhe ist die Oberkante des Sockels. Gruppe 0 steckt fest im Sockel, 1 dreht sich, 2 hebt sich mit den Rohren um ZAPFEN.
"""
from teile import *  # noqa: F403

ACHSE, ZAPFEN, RADIUS = (512, 716, 0), (512, 640, 104), 290


def modell():
    t = Relief('turm_hetzer', (512, 716), 290)
    t.fuss(36, [(100, 8, 7, False), (118, 9, 8, True), (180, 20, 7, False)])
    # Panzer: zwei Seitenschalen, dazwischen der offene Ladekasten
    t.block('schale', 1, [(228, 612), (322, 528), (360, 546), (322, 700), (300, 790), (300, 862), (226, 840), (206, 720)], 30, 118, 16)
    t.block('kasten', 1, voll([(M, 590), (380, 590), (350, 640), (330, 790), (306, 868), (310, 925), (400, 945), (M, 945)]), 30, 82, 6, spiegeln=False)
    t.block('lichtkasten', 1, [(300, 842), (378, 842), (388, 872), (384, 918), (312, 916)], 60, 98, 4, glatt=True)
    for k in range(4): schlitz(f'hecklicht{k}', (314, 858 + k * 15, 99), (370, 858 + k * 15, 99), 7, 2.0)
    gitter('rueckgitter', [(470, 850), (554, 850), (554, 932), (470, 932)], lambda x, y: 84, 7, 7, 6, spiegeln=False)
    # Blende vor den Rohren: hebt sich mit
    t.block('blende', 2, [(390, 356), (424, 356), (428, 470), (452, 556), (352, 540), (336, 486)], 52, 142, 10)
    t.block('nase', 2, voll([(M, 356), (492, 356), (474, 480), (470, 560), (M, 566)]), 56, 136, 7, spiegeln=False)
    t.block('verschluss', 2, voll([(M, 560), (420, 560), (414, 700), (432, 740), (M, 740)]), 66, 104, 5, spiegeln=False)
    GRUPPE[0] = 2
    zapfen('welle', 640, 104, 40, 352, 420)
    for k, (y0, y1, r) in enumerate(((735, 610, 30), (610, 560, 24), (470, 286, 34))):
        drehteil(f'mantel{k}', (456, y0, 108), (456, y1, 108), [(0, r * .8), (0.05, r), (0.45, r), (0.47, r * .86), (0.53, r * .86), (0.55, r), (0.95, r), (1, r * .8)], seiten=22, rund=(456, 108))
    t.rund([(420, 560), (492, 560), (492, 740), (420, 740)], 150)
    t.rund([(424, 250), (490, 250), (490, 480), (424, 480)], 150)
    rohr('lauf', 456, 108, [(300, 20), (262, 20), (260, 15), (120, 15), (118, 18), (104, 18), (102, 15), (52, 15), (50, 19), (16, 19)], bohrung=0.6, proj=False)
    for y in (66, 150, 215): leiste(f'kuehler{y}', (441, y, 108), (471, y, 108), 16, 9, art=DUNKEL)
    drehteil('laufglut', (456, 22, 108), (456, 19, 108), [(0, 10), (1, 10)], seiten=14, art=1.9, proj=False)
    GRUPPE[0] = 1  # Munitionsschläuche vom Kasten in den Verschluss
    for k, (x0, x1) in enumerate(((410, 446), (428, 462))):
        pfad = [(x0 - 6, 900, 84), (x0 - 10, 870, 112), (x0 + 6, 820, 126), (x1, 780, 122), (x1, 735, 112)]
        schlauch(f'gurt{k}', [[(x + 13 * np.cos(q), y, z + 13 * np.sin(q)) for q in np.linspace(0, 6.283, 10)[:-1]] for x, y, z in pfad], art=DUNKEL, fase=0, proj=False)
    t.platten(klein=320)
