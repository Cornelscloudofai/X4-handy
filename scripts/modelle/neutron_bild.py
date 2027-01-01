"""Turmbild der Neutronen-Gatling richten: sechs Rohre im Kreis statt zweier Reihen übereinander.

python neutron_bild.py <altes bild> <hellrotes bild> <ziel.png>
Das hellrote Turmbild (Dragon) hat bereits ein richtig gemaltes Rohrbündel. Es wird hier übernommen, in der Helligkeit
an das gedeckte Bild (Cobra, Balaur …) angeglichen und hinter dessen Halterungen gelegt.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

alt, hell, ziel = sys.argv[1:4]
W, K, AB = 1024, 4, 8  # AB: so weit rückt das Bündel nach hinten, damit es an den Halterungen sitzt
lese = lambda p: np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
ziel_bild, quelle = lese(alt), np.roll(lese(hell), AB, 0)


def maske(poly, weich=0.6):
    m = Image.new('L', (W * K, W * K))
    ImageDraw.Draw(m).polygon([(x * K, y * K) for x, y in poly], fill=255)
    return nd.gaussian_filter(np.asarray(m.resize((W, W), Image.BOX)).astype(np.float32) / 255, weich)


links = [(398, 20), (398, 285), (418, 300), (418, 326), (411, 330), (411, 380), (417, 388), (417, 441), (477, 441), (479, 445)]
form = maske(links + [(W - x, y) for x, y in links[::-1]]) * quelle[..., 3]
rgb = quelle[..., :3].copy()
h = lambda c: c @ np.array([0.30, 0.59, 0.11], np.float32)
bunt = lambda c: c.max(-1) - c.min(-1)
# Helligkeit des Metalls angleichen; Glut bleibt, wie sie ist
mein = (form > 0.9) & (bunt(rgb) < 0.16)
dort = (ziel_bild[..., 3] > 0.9) & (bunt(ziel_bild[..., :3]) < 0.16)
dort[:, :422] = dort[:, 603:] = False
dort[:90] = dort[440:] = False
kern = (h(rgb) > 0.6) & (nd.maximum_filter(bunt(rgb), 9) > 0.6)  # weißer Kern der Leuchten
glut = np.maximum(np.clip((bunt(rgb) - 0.25) / 0.25, 0, 1), nd.gaussian_filter(kern.astype(np.float32), 0.8))[..., None]
neu = np.empty_like(rgb)
for k in range(3):
    a, b = rgb[..., k][mein], ziel_bild[..., k][dort]
    neu[..., k] = np.clip((rgb[..., k] - a.mean()) * (b.std() / a.std()) + b.mean(), 0, 1)
rgb = rgb * glut + neu * (1 - glut)

# Alte Rohre entfernen, weicher Schatten unter dem Bündel, dann einsetzen
weg = maske([(408, 60), (616, 60), (616, 252), (408, 252)], 0.4)
aus = ziel_bild.copy()
aus[..., 3] *= 1 - weg
schatten = nd.gaussian_filter(form, 9) * 0.55
schatten[444:] = 0
aus[..., :3] *= (1 - schatten)[..., None]
a = form[..., None]
deck = a + aus[..., 3:] * (1 - a)
aus[..., :3] = (rgb * a + aus[..., :3] * aus[..., 3:] * (1 - a)) / np.maximum(deck, 1e-4)
aus[..., 3:] = deck
Image.fromarray((np.clip(aus, 0, 1) * 255 + 0.5).astype(np.uint8)).save(ziel)
