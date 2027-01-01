"""Strahlenturm (M-Turm der Split): dicker Strahlenwerfer mit leuchtender Kammer nach src/assets/sprites/waffe-strahl-ki.webp.

Drehkranz und Panzer stammen vom Pulsturm und nutzen dessen Bild als Bemalung, damit beide zur selben Baureihe gehören.
Nullhöhe ist die Oberkante des Sockels. Gruppe 0 steckt fest im Sockel, 1 dreht sich, 2 hebt sich mit dem Werfer um ZAPFEN.
"""
from teile import *  # noqa: F403

ACHSE, ZAPFEN, RADIUS = (512, 674, 0), (512, 632, 104), 258


def modell():
    t = Relief('turm_puls', (512, 674), 258)
    t.fuss(36, [(58, 9, 9, True), (90, 7, 8, False), (118, 10, 9, True), (147, 13, 6, False), (180, 16, 9, True)])
    t.block('haus', 1, voll([(M, 590), (440, 600), (430, 745), (468, 780), (470, 838), (486, 852), (M, 852)]), 30, 74, 8, spiegeln=False)
    t.block('wange', 1, [(404, 498), (424, 512), (434, 600), (434, 690), (400, 735), (366, 797), (330, 702), (290, 680), (345, 612), (376, 530)], 30, 124, 14)
    schlitz('kranzlicht', (400, 832, 45), (418, 842, 45), 9, art=BLAU)
    t.rund([(430, 90), (512, 90), (512, 800), (430, 800)], 190)
    GRUPPE[0] = 2
    zapfen('welle', 632, 104, 42, 418, 450)
    z = 108
    # Werfer: Generator hinten, geschnürte Mitte mit Kabeln, leuchtende Kammer, Linse
    drehteil('generator', (M, 800, z), (M, 560, z), [(0, 40), (0.03, 52), (0.30, 54), (0.31, 47), (0.38, 47), (0.39, 58), (0.55, 58), (0.56, 52), (0.9, 52), (1, 40)], seiten=12, spiegeln=False, proj=False)
    drehteil('mitte', (M, 562, z), (M, 420, z), [(0, 30), (0.2, 26), (0.8, 26), (1, 34)], seiten=20, spiegeln=False, proj=False)
    drehteil('kammer', (M, 330, z), (M, 262, z), [(0, 39), (1, 39)], seiten=32, art=BLAU, spiegeln=False, proj=False)
    drehteil('ring1', (M, 424, z), (M, 328, z), [(0, 36), (0.06, 50), (0.34, 50), (0.36, 44), (0.44, 44), (0.46, 54), (0.74, 54), (0.76, 47), (1, 47)], seiten=28, art=DUNKEL, spiegeln=False, proj=False)
    drehteil('kopf', (M, 264, z), (M, 96, z), [(0, 47), (0.10, 54), (0.16, 54), (0.18, 48), (0.72, 48), (0.74, 42), (0.90, 42), (0.92, 47), (1, 44)], seiten=28, spiegeln=False, proj=False)
    drehteil('linsenring', (M, 97, z), (M, 82, z), [(0, 42), (0.4, 42), (1, 36)], seiten=28, art=DUNKEL, spiegeln=False, proj=False)
    drehteil('linse', (M, 84, z), (M, 79, z), [(0, 30), (0.6, 24), (1, 10)], seiten=24, art=BLAU, spiegeln=False, proj=False)
    for k in range(6):  # Panzerschienen längs über Kammer und Kopf
        q = np.radians(30 + k * 60); c, s_ = np.cos(q), np.sin(q)
        leiste(f'schiene{k}', (M + 51 * c, 420, z + 51 * s_), (M + 48 * c, 112, z + 48 * s_), 24, 13, art=ROT if k % 3 else DUNKEL, spiegeln=False)
        leiste(f'panzer{k}', (M + 56 * c, 772, z + 56 * s_), (M + 55 * c, 598, z + 55 * s_), 38, 12, art=ROT if k % 2 else DUNKEL, spiegeln=False)
        leiste(f'kopflicht{k}', (M + 49 * np.cos(q + .52), 206, z + 49 * np.sin(q + .52)), (M + 49 * np.cos(q + .52), 160, z + 49 * np.sin(q + .52)), 9, 5, art=BLAU, fase=0, spiegeln=False)
    for k, x in enumerate((474, 490)):  # Kabel vom Generator in die Kammer
        pfad = [(x, 590, z + 44 - k * 30), (x - 12, 540, z + 46 - k * 30), (x - 6, 480, z + 42 - k * 28), (x - 2, 414, z + 34 - k * 24)]
        schlauch(f'kabel{k}', [[(a + 8 * np.cos(q), y, h + 8 * np.sin(q)) for q in np.linspace(0, 6.283, 9)[:-1]] for a, y, h in pfad], art=DUNKEL, fase=0, proj=False)
    t.platten()
