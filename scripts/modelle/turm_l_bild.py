"""Malvorlage der schweren L-Türme: python turm_l_bild.py <art> <ziel.webp>

Alle L-Türme haben denselben Drehkranz und dieselben Panzerschalen (aus dem Bild des Schlächters), nur das Geschütz in der Mitte wechselt.
Ergebnis: 2048 Punkte, im Modell zählt das Maß 1024 (Drehpunkt 512/690, Kranzradius 268).
"""
import sys
from PIL import Image

art, ziel = sys.argv[1:3]
Q = 'src/assets/sprites/split-lturm-'
if art == 'silo':
    b = Image.open(Q + 'silo-ki.webp').convert('RGBA').resize((1900, 1900), Image.LANCZOS)
    blatt = Image.new('RGBA', (2048, 2048))
    x0, y0, x1, y1 = b.getbbox()
    blatt.alpha_composite(b, (1024 - (x0 + x1) // 2, 1024 - (y0 + y1) // 2))
else:
    f = 268 / (0.433 * 1254) * 2
    b = Image.open(Q + 'schlaechter-ki.webp').convert('RGBA')
    b = b.resize((round(1254 * f),) * 2, Image.LANCZOS)
    blatt = Image.new('RGBA', (2048, 2048))
    blatt.alpha_composite(b, (round(1024 - 0.5 * 1254 * f), round(1380 - 0.529 * 1254 * f)))
    if art != 'schlaechter':
        r = Image.open(f'{Q}rohr-{art}-ki.webp').convert('RGBA')
        r = r.resize((round(r.width * 1280 / r.height), 1280), Image.LANCZOS)
        blatt.alpha_composite(r, (1024 - r.width // 2, 72))
blatt.save(ziel, quality=95)
