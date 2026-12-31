"""Plasmaturm (M-Turm der Split): eigenes 3D-Modell nach src/assets/sprites/split-turm-plasma-mittel-ki.webp.

Nullhöhe ist die Oberkante des Sockels. Gruppe 0 steckt fest im Sockel, 1 dreht sich, 2 hebt sich mit den Rohren um ZAPFEN.
"""
from teile import *  # noqa: F403

ACHSE, ZAPFEN, RADIUS = (512, 673, 0), (512, 690, 104), 276


def modell():
    t = Relief('turm_plasma', (512, 673), 276)
    t.fuss(36, [(60, 8, 8, False), (90, 14, 8, True), (112, 6, 6, False), (128, 9, 9, True), (150, 9, 7, False), (180, 14, 8, False)])
    t.block('stern', 1, [(398, 514), (313, 590), (292, 606), (292, 640), (315, 650), (380, 762), (408, 640), (408, 560)], 30, 100, 12)
    t.block('heck', 1, voll([(M, 745), (430, 745), (404, 762), (400, 850), (432, 872), (M, 878)]), 30, 108, 8, spiegeln=False)
    t.block('backe', 1, [(418, 640), (466, 640), (466, 800), (418, 780)], 30, 132, 6)
    schlitz('sternlicht', (306, 612, 104), (306, 636, 104), 12, 2.0)
    # Geschütz: Verschluss, zwei Rückholfedern, Plasmakammer mit grünen Fenstern
    t.block('verschluss', 2, voll([(M, 395), (474, 400), (470, 480), (472, 700), (462, 760), (466, 846), (M, 850)]), 66, 150, 8, spiegeln=False)
    t.block('schulter', 2, [(434, 335), (424, 420), (450, 440), (474, 430), (474, 350)], 74, 126, 6)
    GRUPPE[0] = 2
    zapfen('welle', 690, 104, 40, 410, 476)
    drehteil('kolben', (443, 610, 122), (443, 380, 122), [(0, 14), (0.2, 14), (0.21, 9), (0.8, 9), (0.81, 15), (1, 13)], seiten=16, rund=(443, 122))
    feder('federn', (443, 562, 122), (443, 420, 122), 12, 3.2, 9, proj=False)
    t.rund([(424, 380), (462, 380), (462, 610), (424, 610)], 140)
    drehteil('rohr', (M, 440, 108), (M, 47, 108), [(0, 46), (0.20, 46), (0.21, 37), (0.42, 37), (0.43, 58), (0.49, 72), (0.52, 72), (0.53, 58), (0.76, 58), (0.77, 72), (0.82, 70), (0.84, 58), (0.97, 55), (1, 50), (1, 34), (0.86, 32), (0.86, 1)], seiten=32, rund=(M, 108), spiegeln=False)
    t.rund(voll([(M, 47), (440, 47), (440, 280), (474, 440), (M, 440)]), 200, spiegeln=False)
    drehteil('plasma', (M, 232, 108), (M, 144, 108), [(0, 60), (0.02, 64), (0.98, 64), (1, 60)], seiten=24, art=GRUEN, proj=False, spiegeln=False)
    drehteil('plasma_m', (M, 120, 108), (M, 112, 108), [(0, 30), (1, 30)], seiten=24, art=GRUEN, proj=False, spiegeln=False)
    for k in range(10):
        q = 2 * np.pi * (k + 0.5) / 10
        leiste(f'kaefig{k}', (M + 66 * np.sin(q), 236, 108 + 66 * np.cos(q)), (M + 66 * np.sin(q), 142, 108 + 66 * np.cos(q)), 11, 13, art=DUNKEL, fase=1, spiegeln=False)
    leiste('halsglut', (M, 288, 144), (M, 346, 144), 20, 5, art=GRUEN, fase=0, spiegeln=False)
    t.platten()
