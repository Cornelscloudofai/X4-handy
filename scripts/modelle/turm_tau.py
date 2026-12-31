"""Tau-Beschleuniger-Turm (M-Turm der Split): eigenes 3D-Modell nach src/assets/sprites/split-turm-tau-mittel-ki.webp.

Nullhöhe ist die Oberkante des Sockels. Gruppe 0 steckt fest im Sockel, 1 dreht sich, 2 hebt sich mit den Rohren um ZAPFEN.
"""
from teile import *  # noqa: F403

ACHSE, ZAPFEN, RADIUS = (512, 655, 0), (512, 600, 100), 276


def modell():
    t = Relief('turm_tau', (512, 655), 276)
    t.fuss(36, [(62, 9, 7, False), (90, 11, 9, True), (112, 8, 7, False), (128, 8, 9, True), (150, 9, 6, False), (180, 17, 9, True)])
    t.block('wange', 1, [(352, 504), (312, 570), (311, 660), (372, 738), (412, 700), (420, 600), (380, 560), (374, 520)], 30, 112, 13)
    t.block('vorplatte', 1, [(440, 402), (396, 455), (392, 532), (440, 500)], 30, 92, 8)
    t.block('heck', 1, voll([(M, 700), (462, 700), (440, 730), (440, 760), (478, 772), (M, 775)]), 30, 92, 7, spiegeln=False)
    # Geschütz: breiter Kasten mit vier Mündungen, glühenden Spulen und Schalltrichter
    t.block('kasten', 2, voll([(M, 78), (460, 80), (424, 110), (422, 210), (412, 330), (408, 410), (440, 440), (440, 500), (M, 500)]), 62, 122, 8, spiegeln=False)
    t.block('mittelplatte', 2, voll([(M, 82), (464, 84), (464, 140), (486, 240), (478, 300), (478, 470), (M, 480)]), 118, 146, 6, spiegeln=False)
    t.block('verschluss', 2, voll([(M, 500), (492, 505), (462, 590), (462, 690), (M, 705)]), 60, 156, 9, spiegeln=False)
    t.block('trichter', 2, [(340, 106), (382, 100), (424, 118), (424, 300), (404, 326)], 52, 138, 8)
    GRUPPE[0] = 2
    zapfen('welle', 600, 100, 48, 384, 460)
    for k, (y0, y1) in enumerate(((272, 204), (376, 288))):
        drehteil(f'spule{k}', (452, y0, 124), (452, y1, 124), [(0, 14), (0.03, 17), (0.97, 17), (1, 14)], seiten=20, art=1.72, proj=False)
        feder(f'windung{k}', (452, y0 - 3, 124), (452, y1 + 3, 124), 17.5, 2.6, 7 + k, proj=False)
    for y in (196, 280, 384):
        leiste(f'spulenhalter{y}', (430, y, 124), (474, y, 124), 13, 44, art=DUNKEL)
    t.rund([(430, 196), (474, 196), (474, 390), (430, 390)], 160)
    for z in (80, 112):
        rohr(f'lauf{z}', 474, z, [(130, 13), (74, 13), (73, 15), (62, 15)], bohrung=0.7, proj=False)
        drehteil(f'laufglut{z}', (474, 90, z), (474, 86, z), [(0, 9), (1, 9)], seiten=14, art=1.9, proj=False)
    schlitz('mittellicht', (M, 318, 150), (M, 364, 150), 9, 2.1, spiegeln=False)
    gitter('verschlussgitter', [(492, 620), (532, 620), (532, 684), (492, 684)], lambda x, y: 158, 6, 7, 5, spiegeln=False)
    schlitz('hecklicht', (490, 752, 98), (534, 752, 98), 9, 2.1, spiegeln=False)
    t.platten()
