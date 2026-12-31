"""Pulsturm (M-Turm der Split): eigenes 3D-Modell nach src/assets/sprites/split-turm-puls-mittel-ki.webp.

Nullhöhe ist die Oberkante des Sockels. Gruppe 0 steckt fest im Sockel, 1 dreht sich, 2 hebt sich mit den Rohren um ZAPFEN.
"""
from teile import *  # noqa: F403

ACHSE, ZAPFEN, RADIUS = (512, 674, 0), (512, 632, 92), 258


def modell():
    t = Relief('turm_puls', (512, 674), 258)
    t.fuss(36, [(58, 9, 9, True), (90, 7, 8, False), (118, 10, 9, True), (147, 13, 6, False), (180, 16, 9, True)])
    t.block('haus', 1, voll([(M, 555), (482, 560), (470, 620), (436, 650), (430, 745), (468, 780), (470, 838), (486, 852), (M, 852)]), 30, 84, 8, spiegeln=False)
    t.block('wange', 1, [(404, 498), (430, 512), (442, 600), (442, 690), (400, 735), (366, 797), (330, 702), (290, 680), (345, 612), (376, 530)], 30, 112, 14)
    t.block('ruecken', 1, voll([(M, 562), (492, 566), (484, 600), (484, 705), (488, 740), (486, 842), (M, 848)]), 80, 132, 5, spiegeln=False)
    schlitz('ruecklicht', (500, 640, 136), (524, 640, 136), 9, 2.0, spiegeln=False)
    schlitz('ruecklicht2', (500, 655, 136), (524, 655, 136), 9, 2.0, spiegeln=False)
    gitter('rueckgitter', [(500, 676), (524, 676), (524, 712), (500, 712)], lambda x, y: 134, 6, 5, 4, spiegeln=False)
    schlitz('kranzlicht', (400, 832, 45), (418, 842, 45), 9, 1.9)
    # Rohre: zwei Schienen mit Beschleunigern, hinten auf einer gemeinsamen Welle
    t.block('schiene', 2, [(434, 53), (476, 53), (480, 180), (486, 300), (494, 385), (494, 560), (440, 600), (424, 560), (404, 410), (410, 320), (424, 230), (426, 130)], 66, 116, 7)
    t.block('traeger', 2, voll([(M, 505), (470, 505), (450, 560), (450, 660), (M, 660)]), 58, 100, 6, spiegeln=False)
    GRUPPE[0] = 2
    zapfen('welle', 632, 92, 44, 424, 474)
    drehteil('welle_m', (440, 632, 92), (584, 632.01, 92), [(0, 22), (1, 22)], seiten=20, spiegeln=False, proj=False)
    drehteil('beschleuniger', (474, 540, 112), (474, 270, 104), [(0, 12), (0.04, 17), (0.34, 19), (0.36, 22), (0.42, 22), (0.44, 17), (0.60, 17), (0.62, 12), (0.80, 12), (0.82, 14), (1, 11)], seiten=20, rund=(474, 108))
    t.rund([(454, 270), (494, 270), (494, 540), (454, 540)], 130)
    leiste('muendung', (451, 62, 118), (451, 118, 118), 8, 4, art=BLAU, fase=0)
    leiste('muendung_v', (455, 51, 78), (455, 51.2, 108), 16, 5, art=BLAU, fase=0)
    schlauch('innenleiste', [[(478, y, z - 3), (484, y, z - 3), (484, y, z + 3), (478, y, z + 3)] for y, z in ((70, 92), (270, 92))], art=BLAU, fase=0, proj=False)
    for k, y in enumerate((150, 210, 330)):
        leiste(f'spange{k}', (430 if k else 436, y, 116), (482, y, 116), 9, 9, art=DUNKEL)
    t.platten()
