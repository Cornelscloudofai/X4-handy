"""Flakturm (M-Turm der Split): eigenes 3D-Modell nach src/assets/sprites/split-turm-flak-ki.webp.

Nullhöhe ist die Oberkante des Sockels. Gruppe 0 steckt fest im Sockel, 1 dreht sich, 2 hebt sich mit den Rohren um ZAPFEN.
"""
from teile import *  # noqa: F403

ACHSE, ZAPFEN, RADIUS = (512, 614, 0), (512, 610, 118), 358


def modell():
    t = Relief('turm_flak', (512, 614), 358)
    t.fuss(40, [(140, 12, 10, True), (160, 7, 6, False)])
    t.block('munition', 1, [(174, 578), (284, 575), (287, 700), (286, 798), (176, 798), (172, 700)], 16, 136, 5)
    t.block('schild', 1, [(347, 310), (292, 340), (218, 500), (207, 546), (262, 520), (342, 392)], 34, 150, 8)
    t.block('rahmen', 1, [(342, 400), (368, 396), (370, 700), (384, 760), (346, 768), (330, 690)], 34, 160, 4)
    t.block('grundplatte', 1, voll([(M, 430), (372, 430), (330, 520), (300, 640), (330, 760), (420, 830), (M, 840)]), 30, 58, 6, spiegeln=False)
    t.block('visier', 1, voll([(M, 756), (468, 760), (448, 800), (452, 858), (M, 866)]), 40, 124, 9, spiegeln=False)
    t.block('fussplatte', 1, voll([(M, 916), (460, 916), (458, 988), (M, 990)]), 8, 60, 8, spiegeln=False)
    GRUPPE[0] = 1
    kugel('auge', (M, 838, 124), 22, 2.1, spiegeln=False)
    trommel('augenring', M, 822, 122, [(30, 0), (30, 9), (22, 9), (22, 0)], seiten=24, spiegeln=False, proj=False)
    for k in range(6):  # Gurte aus den Kästen zu den Verschlüssen
        for x0, x1 in ((288, 340),):
            drehteil(f'patrone{k}', (x1, 604 + k * 10, 122), (x0, 604.01 + k * 10, 122), [(0, 1.5), (0.1, 3), (0.32, 4.6), (0.95, 4.6), (1, 3.6)], seiten=10, art=HELL, proj=False)
    leiste('griff', (180, 650, 142), (180, 740, 142), 6, 8, art=DUNKEL)
    # vier Rohre mit Verschlüssen auf einer gemeinsamen Welle
    GRUPPE[0] = 2
    for i, x in enumerate((397, 474)):
        t.block(f'verschluss{i}', 2, [(x - 21, 412), (x + 21, 412), (x + 23, 470), (x + 21, 632), (x - 21, 632), (x - 23, 470)], 88, 146, 5)
        GRUPPE[0] = 2
        drehteil(f'rohr{i}', (x, 420, 118), (x, 10, 118), [(0, 17), (0.25, 17), (0.26, 13), (0.44, 13), (0.45, 15), (0.48, 15), (0.49, 8.5), (0.86, 6.8), (0.87, 9.5), (0.985, 9.5), (1, 7.5), (1, 4.5), (0.9, 4.5), (0.9, 0.5)], seiten=20, rund=(x, 118))
        for k in range(4):
            leiste(f'schlitz{i}{k}', (x - 10, 24 + k * 9, 118), (x + 10, 24 + k * 9, 118), 3, 3, art=DUNKEL, fase=0)
        feder(f'rueckholer{i}', (x, 408, 96), (x, 330, 96), 8, 2.4, 8, proj=False)
    drehteil('welle', (340, 610, 118), (684, 610.01, 118), [(0, 20), (0.03, 30), (0.1, 30), (0.11, 18), (0.89, 18), (0.9, 30), (0.97, 30), (1, 20)], seiten=24, proj=False, spiegeln=False)
    t.block('traverse', 2, voll([(M, 636), (410, 636), (404, 652), (410, 668), (M, 668)]), 96, 156, 4, spiegeln=False)
    t.block('traverse_v', 2, voll([(M, 396), (384, 398), (384, 420), (M, 422)]), 92, 130, 4, spiegeln=False)
    leitung('schlauch', 356, 650, 780, lambda x, y: 158, 6, 4, 9)
    t.platten()
