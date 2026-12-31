"""Neutronen-Gatling-Turm (M-Turm der Split): eigenes 3D-Modell nach src/assets/sprites/split-turm-neutron-mittel2-ki.webp.

Nullhöhe ist die Oberkante des Sockels. Gruppe 0 steckt fest im Sockel, 1 dreht sich, 2 hebt sich mit den Rohren um ZAPFEN.
"""
from teile import *  # noqa: F403

ACHSE, ZAPFEN, RADIUS = (512, 590, 0), (512, 610, 100), 338


def modell():
    t = Relief('turm_neutron', (512, 590), 338)
    t.fuss(40, [(28, 14, 8, False), (57, 11, 10, True), (90, 13, 6, False), (110, 11, 10, True), (138, 13, 8, True)])
    t.block('wange', 1, [(372, 405), (400, 405), (424, 500), (434, 682), (376, 575), (352, 530)], 32, 128, 12)
    t.block('heck', 1, voll([(M, 620), (470, 622), (436, 680), (434, 820), (450, 860), (M, 862)]), 32, 128, 9, spiegeln=False)
    t.block('hinterplatte', 1, [(398, 742), (360, 770), (362, 830), (408, 882), (432, 780), (424, 745)], 32, 92, 10)
    t.block('lippe', 1, voll([(M, 866), (452, 866), (430, 916), (440, 928), (M, 928)]), 10, 72, 10, spiegeln=False)
    gitter('heckgitter', [(490, 680), (534, 680), (534, 770), (490, 770)], lambda x, y: 134, 9, 6, 5, spiegeln=False)
    # Munition: Kasten rechts außen, Gurt in einem Bogen zum Verschluss (nur auf einer Seite, wie im Bild)
    t.block('kasten', 1, [(842, 402), (882, 404), (918, 440), (930, 520), (926, 640), (884, 674), (836, 664), (850, 600), (850, 500)], 14, 118, 10, spiegeln=False)
    t.block('gurtarm', 1, [(660, 405), (836, 400), (846, 440), (760, 452), (700, 470), (660, 470)], 40, 88, 6, spiegeln=False)
    t.block('gurtarm2', 1, [(690, 610), (760, 636), (846, 640), (840, 672), (750, 666), (690, 640)], 40, 84, 6, spiegeln=False)
    GRUPPE[0] = 1
    for k in range(15):
        q = np.radians(-62 + k * 9.2)
        a, b = (730 + 62 * np.cos(q), 548 + 112 * np.sin(q)), (730 + 116 * np.cos(q), 548 + 112 * np.sin(q) + 2)
        drehteil(f'patrone{k}', (*b, 86), (*a, 86), [(0, 5), (0.05, 6.4), (0.62, 6.4), (0.7, 4.4), (0.92, 3), (1, 1)], seiten=12, art=HELL, proj=False, spiegeln=False)
    # Rohre: drei Paare übereinander
    t.block('wiege', 2, voll([(M, 330), (428, 335), (424, 460), (440, 500), (446, 660), (M, 660)]), 62, 104, 8, spiegeln=False)
    GRUPPE[0] = 2
    zapfen('welle', 610, 100, 36, 404, 440)
    for i, x in enumerate((450, 512, 576)):
        for j, (z, y1, y0) in enumerate(((92, 88 + 14 * (i == 1), 420), (142, 196 + 10 * (i == 1), 500))):
            n = y0 - y1
            s = lambda v: (v - y1) / n
            drehteil(f'lauf{i}{j}', (x, y0, z), (x, y1, z), [(1 - s(y0), 18), (1 - s(y0 - 20), 24), (1 - s(y1 + 175), 24), (1 - s(y1 + 173), 20), (1 - s(y1 + 145), 20), (1 - s(y1 + 143), 26), (1 - s(y1 + 45), 26), (1 - s(y1 + 40), 20), (1 - s(y1 + 6), 20), (1, 17), (1, 12), (1 - s(y1 + 30), 12), (1 - s(y1 + 30), 1)],
                     seiten=22, rund=(x, z), spiegeln=False)
            drehteil(f'glut{i}{j}', (x, y1 + 26, z), (x, y1 + 20, z), [(0, 12), (1, 12)], seiten=16, art=2.2, proj=False, spiegeln=False)
    t.rund(voll([(M, 85), (424, 85), (424, 500), (M, 500)]), 170, spiegeln=False)
    for y in (330, 440):
        leiste(f'klammer{y}', (424, y, 116), (600, y, 116), 20, 60, art=DUNKEL, spiegeln=False)
    drehteil('daempfer', (378, 730, 70), (400, 610, 92), [(0, 16), (0.45, 16), (0.46, 10), (1, 10)], seiten=16, proj=False)
    t.platten()
