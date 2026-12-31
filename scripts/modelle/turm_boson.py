"""Bosonenlanzen-Turm (M-Turm der Split): eigenes 3D-Modell nach src/assets/sprites/split-turm-boson-mittel-ki.webp.

Nullhöhe ist die Oberkante des Sockels. Gruppe 0 steckt fest im Sockel, 1 dreht sich, 2 hebt sich mit den Rohren um ZAPFEN.
"""
from teile import *  # noqa: F403

ACHSE, ZAPFEN, RADIUS = (512, 768, 0), (512, 740, 84), 180


def modell():
    t = Relief('turm_boson', (512, 768), 180)
    t.fuss(26, [(48, 13, 7, True), (90, 9, 6, True), (118, 13, 6, False), (150, 12, 7, True), (180, 12, 6, False)])
    t.block('speicher', 1, [(392, 706), (388, 780), (390, 876), (400, 888), (450, 888), (460, 860), (458, 706)], 22, 78, 5)
    t.block('ruecken', 1, voll([(M, 700), (488, 705), (484, 790), (484, 930), (498, 944), (M, 944)]), 22, 96, 5, spiegeln=False)
    t.block('schulter', 1, [(440, 640), (420, 690), (470, 700), (486, 690), (484, 640), (466, 612)], 22, 70, 6)
    GRUPPE[0] = 1
    for x in (410, 432):
        drehteil(f'roehre{x}', (x, 836, 84), (x, 762, 84), [(0, 7), (0.04, 9), (0.14, 9), (0.15, 7.5), (0.85, 7.5), (0.86, 9), (0.96, 9), (1, 7)], seiten=16, art=VIOLETT, proj=False)
    leiste('klammer1', (396, 838, 82), (450, 838, 82), 10, 18, art=DUNKEL)
    leiste('klammer2', (396, 760, 82), (450, 760, 82), 10, 18, art=DUNKEL)
    leiste('klammer3', (396, 799, 88), (450, 799, 88), 5, 10, art=DUNKEL)
    # Lanze: zwei lange Schienen, dazwischen der Strahlkanal
    t.block('unterbau', 2, voll([(M, 388), (482, 390), (478, 560), (470, 640), (478, 760), (M, 760)]), 60, 104, 5, spiegeln=False)
    t.block('schiene', 2, [(484, 50), (503, 50), (504, 390), (483, 390), (474, 330), (481, 180), (479, 110)], 64, 100, 3)
    t.block('kiel', 2, voll([(M, 90), (500, 90), (500, 390), (M, 390)]), 60, 72, 2, spiegeln=False, glatt=True)
    GRUPPE[0] = 2
    leiste('strahl', (M, 70, 82), (M, 392, 82), 9, 9, art=VIOLETT, fase=0, spiegeln=False)
    leiste('strahl2', (M, 398, 106), (M, 560, 106), 6, 4, art=VIOLETT, fase=0, spiegeln=False)
    for k, y in enumerate((95, 165, 235, 305, 372)):
        for z in (60, 103):
            leiste(f'joch{k}{z}', (482, y, z), (542, y, z), 9, 6, art=DUNKEL, spiegeln=False)
    drehteil('strebe', (432, 705, 74), (474, 395, 82), [(0, 13), (0.3, 13), (0.31, 9), (0.55, 9), (0.56, 11), (0.72, 11), (0.73, 6), (1, 6)], seiten=16, proj=False)
    t.rund([(420, 700), (446, 700), (480, 395), (466, 395)], 96)
    zapfen('welle', 740, 84, 26, 462, 486)
    t.platten(klein=260)
