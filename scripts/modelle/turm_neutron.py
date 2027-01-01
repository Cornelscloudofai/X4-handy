"""Neutronen-Gatling-Turm (M-Turm der Split): eigenes 3D-Modell nach src/assets/sprites/split-turm-neutron-mittel2-ki.webp.

Nullhöhe ist die Oberkante des Sockels. Gruppe 0 steckt fest im Sockel, 1 dreht sich, 2 hebt sich mit den Rohren um ZAPFEN,
3 ist das Rohrbündel und dreht sich beim Feuern um LAUFACHSE. Das Bild zeigt die sechs Rohre in zwei Reihen, gebaut sind sie wie bei einer echten Gatling im Kreis.
"""
import os
from teile import *  # noqa: F403

ACHSE, ZAPFEN, RADIUS = (512, 590, 0), (512, 610, 112), 338
LAUFACHSE = (512, 300, 124)
WINKEL = np.radians(float(os.environ.get('LAUFWINKEL', 0)))  # Stellung des Rohrbündels; 30 zeigt von oben vier Rohre nebeneinander (fürs 2D-Bild)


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
    # Getriebegehäuse: hält das Rohrbündel in einem Lager, obenauf der Verschlussdeckel aus dem Bild
    Z = LAUFACHSE[2]
    GRUPPE[0] = 2
    zapfen('welle', 610, 112, 34, 404, 440)
    drehteil('gehaeuse', (M, 636, Z), (M, 446, Z), [(0, 52), (0.06, 70), (0.30, 74), (0.32, 82), (0.66, 82), (0.68, 76), (0.84, 76), (0.86, 84), (0.97, 84), (1, 80), (1, 72), (0.94, 70), (0.94, 1)], seiten=40, proj=False, spiegeln=False)
    for k in range(10):  # Schrauben am Lagerring
        q = 0.314 + k * 0.628
        kugel(f'lagerschraube{k}', (M + 77 * np.cos(q), 446, Z + 77 * np.sin(q)), 4, HELL, 1, spiegeln=False)
    t.block('deckel', 2, voll([(M, 498), (472, 498), (466, 512), (466, 600), (478, 616), (M, 616)]), Z + 20, Z + 86, 6, spiegeln=False)
    leiste('motor', (M - 66, 500, Z + 58), (M - 66, 606, Z + 58), 34, 30, art=DUNKEL, fase=4, spiegeln=False)  # Antrieb links oben, nur auf einer Seite
    drehteil('motorwelle', (M - 66, 500, Z + 58), (M - 66, 462, Z + 58), [(0, 13), (0.6, 13), (0.62, 9), (1, 9)], seiten=18, proj=False, spiegeln=False)
    schlitz('motorlicht', (M - 66, 530, Z + 74), (M - 66, 560, Z + 74), 7, 2.2, spiegeln=False)
    # Rohrbündel: sechs gleiche Rohre im Kreis, drei Haltescheiben, Mittelwelle
    GRUPPE[0] = 3
    Y1, Y0, R = 86, 470, 51
    s = lambda y: (Y0 - y) / (Y0 - Y1)
    drehteil('mittelwelle', (M, Y0, Z), (M, Y1, Z), [(0, 20), (s(420), 20), (s(418), 15), (s(150), 15), (s(148), 22), (s(128), 22), (s(118), 10), (s(117), 1)], seiten=20, proj=False, spiegeln=False)
    for k in range(6):
        q = np.pi / 2 + WINKEL + k * np.pi / 3
        x, z = M + R * np.cos(q), Z + R * np.sin(q)
        drehteil(f'lauf{k}', (x, Y0, z), (x, Y1, z), [(0, 18), (s(400), 18), (s(398), 20.5), (s(226), 20.5), (s(224), 18), (s(196), 18), (s(194), 21.5), (s(122), 21.5), (s(118), 18.5), (s(92), 18.5), (1, 16.5), (1, 11.5), (s(116), 11.5), (s(116), 1)],
                 seiten=24, rund=(x, z), leihe=(abs(x - M), 118), spiegeln=False)
        drehteil(f'glut{k}', (x, 112, z), (x, 106, z), [(0, 11.5), (1, 11.5)], seiten=16, art=1.8, proj=False, spiegeln=False)
    for n, y, dick in (('v', 150, 22), ('m', 296, 18), ('h', 420, 16)):  # Haltescheiben, jede umfasst alle Rohre
        drehteil('scheibe' + n, (M, y + dick / 2, Z), (M, y - dick / 2, Z), [(0, 62), (0.14, 67), (0.86, 67), (1, 62)], seiten=40, art=ROT if n == 'v' else DUNKEL, proj=False, spiegeln=False)
        for k in range(6):
            q = np.pi / 2 + WINKEL + k * np.pi / 3
            x, z = M + R * np.cos(q), Z + R * np.sin(q)
            drehteil(f'schelle{n}{k}', (x, y + dick / 2, z), (x, y - dick / 2, z), [(0, 23), (0.12, 25.5), (0.88, 25.5), (1, 23)], seiten=22, proj=False, spiegeln=False)
            if n == 'v':  # Glutmarke auf jeder zweiten Schelle: daran sieht man das Drehen
                if k % 2 == 0:
                    a = (M + (R + 25.4) * np.cos(q), Z + (R + 25.4) * np.sin(q))
                    drehteil(f'marke{k}', (a[0], y + 6, a[1]), (a[0], y - 6, a[1]), [(0, 3), (1, 3)], seiten=10, art=2.0, proj=False, spiegeln=False)
    GRUPPE[0] = 2
    t.rund(voll([(M, 85), (424, 85), (424, 498), (M, 498)]), 170, spiegeln=False)
    drehteil('daempfer', (378, 730, 70), (400, 610, 92), [(0, 16), (0.45, 16), (0.46, 10), (1, 10)], seiten=16, proj=False)
    t.platten()
