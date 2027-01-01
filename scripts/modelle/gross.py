"""Baukasten für die ganz großen Schiffe (L und XL): alles, was ein Schiff von 400 bis 3.000 Metern glaubhaft groß aussehen lässt.

Seitenkörper, Fensterreihen, Aufbauten, Rohrbögen, eine begehbare Brücke, Hangartore, Rettungskapseln, abgestellte Jäger. Maße wie in bau.py;
f = 3,3 / Zentimeter je Bildpunkt (siehe teile.meter).
"""
import cv2
import numpy as np
import bau
from teile import *  # noqa: F403


def kaesten(name, liste, art=DUNKEL, fase=0.0, **kw):
    """Viele kleine Klötze als ein einziges Teil: liste = [8 Ecken (erst unten vier im Kreis, dann oben vier)]."""
    if not liste:
        return
    v = [tuple(p) for k in liste for p in k]
    f = []
    for i in range(len(liste)):
        a = i * 8
        f += [[a, a + 1, a + 2, a + 3], [a + 7, a + 6, a + 5, a + 4]] + [[a + j, a + (j + 1) % 4, a + 4 + (j + 1) % 4, a + 4 + j] for j in range(4)]
    bau._objekt(name, v, f, art, fase, kw.pop('spiegeln', True), **{'proj': False, **kw})


def klotz(x, y, z0, z1, a, b, ein=0.0):
    """Acht Ecken eines Klotzes mit halber Breite a und halber Länge b; ein: Einzug oben."""
    return [(x - a, y - b, z0), (x + a, y - b, z0), (x + a, y + b, z0), (x - a, y + b, z0)] + [(x - a + ein, y - b + ein, z1), (x + a - ein, y - b + ein, z1), (x + a - ein, y + b - ein, z1), (x - a + ein, y + b - ein, z1)]


class Seite:
    """Körper neben der Mitte (linke Seite, wird gespiegelt): je Zeile y, außen, Deckkante außen, Deckkante innen, innen, Höhe Deck, Höhe Mitte, Höhe unten, halbe Wandhöhe."""

    def __init__(self, tabelle, unten=0.6):
        self.t, self.u = np.array([list(z) + [5.0] * (9 - len(z)) for z in tabelle], float), unten

    def an(self, y):
        return [float(np.interp(y, self.t[:, 0], self.t[:, k])) for k in range(1, 9)]

    def profil(self, y):
        """Von außen Mitte über das Deck nach innen Mitte."""
        xa, a, i, xi, zt, zm, zb, h = self.an(y)
        return [(xa, zm + h), (a, zt), (max(i, a + 0.6), zt), (xi, zm + h)]

    def boden(self, y):
        xa, a, i, xi, zt, zm, zb, h = self.an(y)
        return [(xa, zm - h), (xa + (a - xa) * self.u, zb), (max(xi + (i - xi) * self.u, xa + (a - xa) * self.u + 0.6), zb), (xi, zm - h)]

    def oben(self, x, y):
        p = self.profil(y)
        return float(np.interp(x, [a for a, _ in p], [b for _, b in p]))

    def unten(self, x, y):
        p = self.boden(y)
        return float(np.interp(x, [a for a, _ in p], [b for _, b in p]))

    def wand(self, y, z):
        """Lage der Außenwand in der Höhe z."""
        o, u = self.profil(y), self.boden(y)
        p = [u[1], u[0], o[0], o[1]]
        return float(np.interp(z, [b for _, b in p], [a for a, _ in p]))

    def innenwand(self, y, z):
        o, u = self.profil(y), self.boden(y)
        p = [u[2], u[3], o[3], o[2]]
        return float(np.interp(z, [b for _, b in p], [a for a, _ in p]))

    def bauen(self, name, art=ROT, **kw):
        schlauch(name, [[(x, z[0], h) for x, h in self.profil(z[0]) + self.boden(z[0])[::-1]] for z in self.t], art=art, **{'fase': 1.4, 'bauch': False, **kw})


def rumpfwand(r):
    """Wand eines Rumpfs (linke Seite) als Funktion (y, z) → x."""
    def wand(y, z):
        p = r.profil(y)[::-1]
        return M - float(np.interp(z, [b for _, b in p], [a for a, _ in p]))
    return wand


# ---- Fenster, Aufbauten ------------------------------------------------------------------------------------------------------------
def fenster(name, wand, y0, y1, hoehen, f, breit=7.0, hoch=0.55, abstand=19.0, an=0.55, saat=0, innen=False, art=FENSTER, **kw):
    """Schmale Sehschlitze in einer Panzerwand: wand(y, z) → x. Split bauen keine Fensterreihen, deshalb gibt es je Wand nur eine Zeile (die mittlere der hoehen). Maße in Metern."""
    hoehen = (hoehen[len(hoehen) // 2],)
    m, z0 = meter(f), np.random.default_rng(saat + int(y0 * 7 + hoehen[0] * 3))
    hell, matt = [], []
    s = 1 if innen else -1
    for z in hoehen:
        n = max(1, int(abs(y1 - y0) / m(abstand)))
        raum = np.repeat(z0.random(n // 2 + 2) < an, z0.integers(1, 4, n // 2 + 2))  # benachbarte Fenster gehören oft zum selben Raum
        for k in range(n):
            y = y0 + (y1 - y0) * (k + 0.5) / n
            b, h = m(breit) / 2, m(hoch) / 2
            e = [(wand(y + dy, z + dz), y + dy, z + dz) for dy, dz in ((-b, -h), (b, -h), (b, h), (-b, h))]
            k8 = [(x - s * 1.4, y_, z_) for x, y_, z_ in e] + [(x + s * 0.3, y_, z_) for x, y_, z_ in e]
            (hell if raum[k % len(raum)] else matt).append(k8)
    kaesten(name, hell, art=art, **kw)
    kaesten(name + '_aus', matt, art=DUNKEL, **kw)


def _am_knick(wand, y0, y1, z0, z1, kurz, zu_viel):
    """Teilt ein Blech längs, bis es überall an der Wand anliegt: am Knick der Wand, wenn sie dort weiter als zu_viel vom geraden Blech abweicht."""
    if y1 - y0 < 2 * kurz:
        return [(y0, y1)]
    ab = []
    for y in np.linspace(y0, y1, 13)[1:-1]:
        t = (y - y0) / (y1 - y0)
        ab.append((max(abs(wand(y, z) - wand(y0, z) * (1 - t) - wand(y1, z) * t) for z in (z0, (z0 + z1) / 2, z1)), y))
    d, y = max(ab)
    if d < zu_viel:
        return [(y0, y1)]
    y = float(np.clip(y, y0 + kurz, y1 - kurz))
    return _am_knick(wand, y0, y, z0, z1, kurz, zu_viel) + _am_knick(wand, y, y1, z0, z1, kurz, zu_viel)


def wandfeld(name, wand, y0, y1, reihen, f, laenge=(7, 16), dicke=(0.5, 1.0), luecke=0.35, fehlt=0.06, saat=1, innen=False, art=ROT, **kw):
    """Panzergürtel: Reihen von Platten auf einer Wand, wand(y, z) → x. reihen = [(Höhe unten, Höhe oben)], Maße der Platten in Metern; ein paar fehlen.
    Wo die Wand knickt, wird die Platte geteilt, damit keine Ecke im Rumpf versinkt."""
    m, r, s = meter(f), np.random.default_rng(saat), (1 if innen else -1)
    li = []
    for z0, z1 in reihen:
        y = y0 + m(r.uniform(0, 3))
        while y < y1 - m(laenge[0]) * 0.6:
            e = min(y + m(r.uniform(*laenge)), y1)
            g, d, k = m(luecke) / 2, m(r.uniform(*dicke)), m(0.25)
            if r.random() > fehlt:
                for ya, ye in _am_knick(wand, y, e, z0, z1, m(2), d * 0.3):
                    u = [(ya + g, z0 + g), (ye - g, z0 + g), (ye - g, z1 - g), (ya + g, z1 - g)]
                    i = [(ya + g + k, z0 + g + k), (ye - g - k, z0 + g + k), (ye - g - k, z1 - g - k), (ya + g + k, z1 - g - k)]
                    li.append([(wand(a, b) - s * m(0.6), a, b) for a, b in u] + [(wand(a, b) + s * d, a, b) for a, b in i])
            y = e
    kaesten(name, li, art=art, **{'fase': 0.25, **kw})


def duesenblock(name, x, y, z, f, r=0.55, **kw):
    """Steuerdüsen: Block mit vier kleinen Düsen an der Bordwand."""
    m = meter(f)
    kaesten(name, [klotz(x, y, z - m(1.4), z + m(1.4), m(1.0), m(2.2), m(0.3))], fase=0.2, **kw)
    for k, (dy, dz) in enumerate(((-1.1, -0.6), (1.1, -0.6), (-1.1, 0.6), (1.1, 0.6))):
        drehteil(f'{name}d{k}', (x - m(0.6), y + m(dy), z + m(dz)), (x - m(1.6), y + m(dy) + 0.01, z + m(dz)), [(0, m(r) * 0.7), (1, m(r)), (0.96, m(r) * 0.8), (0.3, m(r) * 0.4)], seiten=10, proj=False, **kw)


def lichtzeile(name, x0, x1, y, z, n, f, art=2.2, **kw):
    """Waagrechte Reihe kleiner Lichter quer zum Schiff in dunkler Fassung (Spalt zwischen zwei Panzerstufen)."""
    b = (x1 - x0) / n
    kaesten(name + '_f', [klotz((x0 + x1) / 2, y, z - 3, z, (x1 - x0) / 2 + 1, 2.2)], spiegeln=False, **kw)
    kaesten(name, [klotz(x0 + b * (k + 0.5), y, z - 1, z + 0.5, b * 0.34, 1.3) for k in range(n)], art=art, spiegeln=False, **kw)


def kleinkram(name, poly, zf, n, f, saat=1, groesse=(1.0, 5.0), hoch=(0.5, 2.2), art=DUNKEL, frei=(), **kw):
    """Aufbauten (Kästen, Lüfter, Kabelschächte) zufällig auf einer Fläche verteilt; frei = [(x, y, Radius)] bleibt leer."""
    m, r = meter(f), np.random.default_rng(saat)
    p = np.array(poly, np.float32)
    lo, hi = p.min(0), p.max(0)
    li, v = [], 0
    while len(li) < n and v < n * 30:
        v += 1
        x, y = r.uniform(lo, hi)
        a, b = m(r.uniform(*groesse)) / 2, m(r.uniform(*groesse)) / 2
        if r.random() < 0.3:
            b *= 2.2
        if min(cv2.pointPolygonTest(p, (float(x + i), float(y + j)), False) for i in (-a, a) for j in (-b, b)) < 0 or any((x - q[0]) ** 2 + (y - q[1]) ** 2 < q[2] ** 2 for q in frei):
            continue
        h = m(r.uniform(*hoch))
        z = zf(x, y)
        li.append(klotz(x, y, z - 2, z + h, a, b, min(a, b) * 0.12))
        if r.random() < 0.35:
            li.append(klotz(x + a * 0.2, y - b * 0.2, z + h - 0.3, z + h + m(r.uniform(*hoch)) * 0.5, a * 0.5, b * 0.45))
    kaesten(name, li, art=art, fase=0.2, **kw)


def balken(name, a, b, breit, hoch, **kw):
    """Strebe wie leiste, trägt aber die Bemalung des Bilds."""
    A, B = np.array(a, float), np.array(b, float)
    d = (B - A) / np.linalg.norm(B - A)
    u = np.cross(d, [0, 0, 1.0])
    u /= np.linalg.norm(u)
    w = np.cross(u, d)
    ring = lambda c: [tuple(c + u * x * breit / 2 + w * y * hoch / 2) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    schlauch(name, [ring(A), ring(B)], **{'art': DUNKEL, 'fase': 0.6, 'voll': True, **kw})


def rohrweg(name, pfad, r, seiten=14, rund=0.5, muffen=(), **kw):
    """Rohr entlang eines Pfads (x, y, z) mit runden Bögen. r: Radius oder ein Wert je Punkt. muffen = [Anteil des Wegs] mit dickerem Ring."""
    p = [np.array(q, float) for q in pfad]
    rr = list(r) if np.ndim(r) else [r] * len(p)
    weg, rad = [p[0]], [rr[0]]
    for k in range(1, len(p) - 1):
        a, b = p[k] + (p[k - 1] - p[k]) * rund, p[k] + (p[k + 1] - p[k]) * rund
        for t in np.linspace(0, 1, 7):
            weg.append(a * (1 - t) ** 2 + p[k] * 2 * t * (1 - t) + b * t * t)
            rad.append(rr[k])
    weg.append(p[-1])
    rad.append(rr[-1])
    weg = np.array(weg)
    gut = [0] + [i for i in range(1, len(weg)) if np.linalg.norm(weg[i] - weg[i - 1]) > 0.05]
    weg, rad = weg[gut], np.array(rad)[gut]
    d = np.gradient(weg, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    ringe = []
    for c, v, q in zip(weg, d, rad):
        u = np.cross(v, [0, 0, 1.0])
        u /= np.linalg.norm(u) or 1
        w = np.cross(u, v)
        ringe.append([tuple(c + q * (np.cos(t) * u + np.sin(t) * w)) for t in np.linspace(0, 2 * np.pi, seiten, endpoint=False)])
    schlauch(name, ringe, **{'art': DUNKEL, 'fase': 0, 'glatt': True, 'voll': True, **kw})
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(weg, axis=0), axis=1))])
    for k, t in enumerate(muffen):
        q = t * s[-1]
        c = np.array([np.interp(q, s, weg[:, i]) for i in range(3)])
        v = np.array([np.interp(q, s, d[:, i]) for i in range(3)])
        g, b = float(np.interp(q, s, rad)), float(np.interp(q, s, rad)) * 0.55
        drehteil(f'{name}_m{k}', c - v * b, c + v * b, [(0, g * 1.05), (0.08, g * 1.32), (0.92, g * 1.32), (1, g * 1.05)], seiten=seiten + 4, **{'voll': True, **{a: w for a, w in kw.items() if a in ('spiegeln', 'proj')}})


def lampe(name, x, y, z, r, art=KALT, unten=False, **kw):
    """Scheinwerfer: Fassung mit Ring und hellem Glas."""
    s = -1 if unten else 1
    trommel(name + '_f', x, y, z, [(r * 1.25, -4 * s), (r * 1.25, r * 0.4 * s), (r * 1.0, r * 0.5 * s), (r * 0.9, 0)], seiten=18, proj=False, **kw)
    trommel(name, x, y, z, [(r * 0.86, -1 * s), (r * 0.86, r * 0.12 * s), (r * 0.5, r * 0.3 * s)], seiten=18, art=art, proj=False, **kw)


def kuppel(name, x, y, z, r, unten=False, art=DUNKEL, **kw):
    """Sensorkuppel auf einem Ring."""
    s = -1 if unten else 1
    trommel(name + '_r', x, y, z, [(r * 1.2, -5 * s), (r * 1.2, r * 0.22 * s), (r * 1.02, r * 0.3 * s), (r, r * 0.1 * s)], seiten=28, proj=False, **kw)
    w = np.linspace(0, np.pi / 2 - 0.05, 7)
    trommel(name, x, y, z, [(r * 0.98 * np.cos(q), (r * 0.15 + r * 0.8 * np.sin(q)) * s) for q in w], seiten=28, art=art, proj=False, glatt=True, **kw)


def kapseln(name, wand, ys, z, f, r=1.3, **kw):
    """Rettungskapseln: runde Luken in der Bordwand mit Ring und Lampe."""
    m = meter(f)
    for k, y in enumerate(ys):
        x = wand(y, z)
        drehteil(f'{name}{k}', (x + 2, y, z), (x - m(0.5), y + 0.01, z), [(0, m(r)), (0.8, m(r)), (1, m(r) * 0.86)], seiten=16, proj=False, **kw)
        drehteil(f'{name}t{k}', (x, y, z), (x - m(0.7), y + 0.01, z), [(0, m(r) * 0.72), (0.9, m(r) * 0.72), (1, m(r) * 0.6)], seiten=16, art=ROT, proj=False, **kw)
        kaesten(f'{name}l{k}', [klotz(x - m(0.2), y, z + m(r) * 1.25, z + m(r) * 1.25 + m(0.35), m(0.45), m(0.4))], art=2.0, **kw)


# ---- Brücke ------------------------------------------------------------------------------------------------------------------------
def bruecke(name, y0, y1, w, z0, f, hoch=3.6, ecke=0.32, neig=0.9, reihen=1, cx=M, dachdicke=1.0, dach_kw=None, glasteil=2.4):
    """Begehbare Brücke: Boden, Rückwand, Brüstung, nach vorn geneigte Scheiben, Dach, Besatzung an den Pulten. y0 vorn, w halbe Breite, z0 Boden. hoch, neig, glasteil in Metern."""
    m = meter(f)
    c = w * ecke
    um = [(-w, y1), (-w, y0 + c), (-w + c, y0), (w - c, y0), (w, y0 + c), (w, y1)]
    auf = lambda g: [(x + np.sign(x) * (g if i not in (0, 5) else g), y - (g if 1 <= i <= 4 else 0)) for i, (x, y) in enumerate(um)]
    P = lambda q, z: [(cx + x, y, z) for x, y in q]
    H, br = m(hoch), m(1.0)
    o = dict(spiegeln=False)
    schlauch(name + '_boden', [P(auf(m(0.5)), z0 - m(1.6)), P(auf(m(0.9)), z0 - m(0.9)), P(auf(m(0.9)), z0 - 0.05)], fase=0.5, proj=False, **o)
    innen, aussen = auf(0), auf(m(0.35))
    for k in range(5):  # Brüstung unter den Scheiben
        a, b, a2, b2 = innen[k], innen[k + 1], aussen[k], aussen[k + 1]
        schlauch(f'{name}_bruest{k}', [[(cx + x, y, z) for x, y in (a, b, b2, a2)] for z in (z0 - 0.2, z0 + br)], fase=0.15, proj=False, **o)
    dach = auf(m(neig) + m(0.8))
    schlauch(name + '_dach', [P(auf(m(neig) + m(0.1)), z0 + H), P(dach, z0 + H + m(dachdicke) * 0.3), P(dach, z0 + H + m(dachdicke) * 0.75), P(auf(m(neig) - m(0.9)), z0 + H + m(dachdicke) * 1.3)], fase=0.5, **{'art': ROT, **o, **(dach_kw or {})})
    schlauch(name + '_rueck', [[(cx - w, y1 - m(0.3), z), (cx + w, y1 - m(0.3), z), (cx + w, y1 + m(0.4), z), (cx - w, y1 + m(0.4), z)] for z in (z0 - 0.3, z0 + H + 0.3)], fase=0, proj=False, **o)
    fl, oben = [], auf(m(neig))
    for k in range(5):
        a, b, a2, b2 = aussen[k], aussen[k + 1], oben[k], oben[k + 1]
        u1, u2, d1, d2 = (cx + a[0], a[1], z0 + br), (cx + b[0], b[1], z0 + br), (cx + b2[0], b2[1], z0 + H), (cx + a2[0], a2[1], z0 + H)
        fl.append([u1, u2, d1, d2])
        n = max(1, round(np.linalg.norm(np.subtract(a, b)) / m(glasteil)))
        for i in range(n + 1):
            p, q = np.array(u1) + (np.array(u2) - u1) * i / n, np.array(d2) + (np.array(d1) - d2) * i / n
            leiste(f'{name}_pf{k}_{i}', p, q, m(0.22), m(0.22), art=DUNKEL, fase=0, **o)
        leiste(f'{name}_rahmen{k}', u1, u2, m(0.35), m(0.3), art=DUNKEL, fase=0, **o)
    scheiben('glas', fl)
    # Innenraum: Lichtleisten, Fahrerstand, Kommandant, Kartentisch, Bildschirme
    kaesten(name + '_belag', [klotz(cx, (y0 + y1) / 2 + c * 0.45, z0 - 0.1, z0 + m(0.03), w - m(0.5), (y1 - y0) / 2 - c * 0.5)], art=HELL, **o)
    for s in (-1, 0, 1):
        kaesten(f'{name}_licht{s}', [klotz(cx + s * w * 0.6, (y0 + y1) / 2 + c * 0.4, z0 + H - m(0.25), z0 + H + 0.1, m(0.8), (y1 - y0) * 0.36)], art=KALT, **o)
    for s in (-1, 1):
        kaesten(f'{name}_streif{s}', [klotz(cx + s * w * 0.42, (y0 + y1) / 2 + c * 0.4, z0 - 0.1, z0 + m(0.06), m(0.1), (y1 - y0) * 0.36)], art=TUERKIS, **o)
    n = max(2, int((2 * (w - c)) / m(3.4)))
    for r in range(reihen):
        for k in range(n):
            x, y = cx + (k - (n - 1) / 2) * m(3.2), y0 + m(2.9) + r * m(4.2)
            if y < y1 - m(2):
                fahrer(x, y, z0, f, knueppel=False)
                pult(x, y, z0, f, 11)
    yk = y0 + m(3.2) + reihen * m(4.0)
    if yk < y1 - m(2.5):
        trommel(name + '_podest', cx, yk, z0, [(m(1.6), 0), (m(1.6), m(0.25)), (m(1.45), m(0.3))], seiten=18, proj=False, **o)
        figur(cx, yk, z0 + m(0.3), f, arme='haengen')
        yt = yk + m(3.0)
        trommel(name + '_tisch', cx, yt, z0, [(m(0.4), 0), (m(0.35), m(0.7)), (m(1.2), m(0.85)), (m(1.2), m(1.0))], seiten=18, proj=False, **o)
        trommel(name + '_karte', cx, yt, z0 + m(1.0), [(m(1.05), 0), (m(1.05), m(0.05))], seiten=18, art=2.0, proj=False, **o)
        for s, d in ((-1, 0.2), (1, -0.3)):
            figur(cx + s * m(1.8), yt + m(d), z0, f, blick=-90 * s, arme='pult')
    kaesten(name + '_schirme', [klotz(cx + (k - 2) * m(2.3), y1 - m(0.35), z0 + m(1.2), z0 + m(2.6), m(0.95), m(0.1)) for k in range(5) if abs(k - 2) * m(2.3) + m(1) < w], art=1.9, **o)


# ---- Hangar, Jäger -----------------------------------------------------------------------------------------------------------------
def jaeger(name, ort, f, laenge=26, winkel=0.0, unten=False, **kw):
    """Abgestellter Jäger (vereinfacht, nach Art der Mamba): zeigt die Größe. winkel in Grad, 0 = Bug nach vorn. unten: hängt kopfüber an der Decke."""
    m = meter(f)
    c, s, r = np.cos(np.radians(winkel)), np.sin(np.radians(winkel)), (-1 if unten else 1)
    e = m(laenge) / 26.0
    T = lambda x, y, z: (ort[0] + (x * c - y * s) * e, ort[1] + (x * s + y * c) * e, ort[2] + z * e * r)
    o = {'proj': False, 'fase': 0.1, **kw}
    schlauch(name + '_rumpf', [[T(-w, y, z0 + 2), T(-w * 0.6, y, z1 + 2), T(w * 0.6, y, z1 + 2), T(w, y, z0 + 2), T(w * 0.6, y, z0 + 1.0), T(-w * 0.6, y, z0 + 1.0)] for y, w, z0, z1 in ((-13, 0.3, 0.2, 0.5), (-7, 1.3, 0, 1.3), (-2, 1.8, 0, 2.2), (5, 2.0, 0, 1.9), (11, 1.4, 0, 1.3))], art=ROT, **o)
    for g in (-1, 1):
        schlauch(f'{name}_fl{g}', [[T(g * x, y0, 2.2), T(g * x, y1, 2.2), T(g * x, y1, 1.6), T(g * x, y0, 1.6)] for x, y0, y1 in ((1.6, 0, 9), (5.5, -2, 7), (8, -6, 4))], art=ROT, **o)
        schlauch(f'{name}_tr{g}', [[T(g * 3 + a, y, 2.0 + b) for a, b in ((-0.9, -0.7), (0.9, -0.7), (0.9, 0.7), (-0.9, 0.7))] for y in (4, 12)], art=DUNKEL, **o)
        schlauch(f'{name}_ro{g}', [[T(g * 2.4 + a, y, 1.6 + b) for a, b in ((-0.25, -0.25), (0.25, -0.25), (0.25, 0.25), (-0.25, 0.25))] for y in (-9, 3)], art=DUNKEL, **o)
    schlauch(name + '_kz', [[T(-0.8, y, 3.4), T(0.8, y, 3.4), T(0.4, y, z + 2), T(-0.4, y, z + 2)] for y, z in ((-5, 1.5), (-2.5, 2.9), (0.5, 2.5))], art=HELL, **o)
    schlauch(name + '_bock', [[T(x, y, z) for x, y in ((-1.2, -3), (1.2, -3), (1.2, 7), (-1.2, 7))] for z in (-0.3, 1.2)], art=DUNKEL, **o)


def bauchhangar(name, ziel, x0, x1, y0, y1, zu, tief, f, tore=True, **kw):
    """Offenes Hangartor in der Unterseite: Schacht mit Licht, Laufkatzen und aufgeklappten Torflügeln. zu: Höhe der Unterseite."""
    m = meter(f)
    o = {'spiegeln': False, **kw}
    aussparung(ziel, [[(x0, y, zu - 20), (x1, y, zu - 20), (x1, y, zu + tief), (x0, y, zu + tief)] for y in (y0, y1)])
    zd = zu + tief
    kaesten(name + '_decke', [klotz((x0 + x1) / 2, (y0 + y1) / 2, zd - 1, zd + 1, (x1 - x0) / 2 + 1, (y1 - y0) / 2 + 1)], art=HELL, **o)
    kaesten(name + '_wand', [klotz(x, (y0 + y1) / 2, zu + tief * 0.3, zd, 0.8, (y1 - y0) / 2) for x in (x0, x1)] + [klotz((x0 + x1) / 2, y, zu + tief * 0.3, zd, (x1 - x0) / 2, 0.8) for y in (y0, y1)], art=HELL, **o)
    n = max(3, int((y1 - y0) / m(5)))
    kaesten(name + '_spant', [klotz(x, y0 + (y1 - y0) * (k + 0.5) / n, zu + 1, zd, m(0.35), m(0.5)) for k in range(n) for x in (x0, x1)], **o)
    kaesten(name + '_licht', [klotz(x, y0 + (y1 - y0) * k / n, zu + tief * 0.45, zu + tief * 0.45 + m(0.9), m(0.35), m(1.5)) for k in range(1, n) for x in (x0 + m(0.2), x1 - m(0.2))] + [klotz((x0 + x1) / 2 + d * (x1 - x0) * 0.2, (y0 + y1) / 2, zd - 2, zd - 1.2, m(0.9), (y1 - y0) * 0.46) for d in (-1.6, 0, 1.6)], art=KALT, **o)
    kaesten(name + '_rand', [klotz(x, (y0 + y1) / 2, zu - 2.5, zu + 3, 1.6, (y1 - y0) / 2 + 2) for x in (x0 - 0.5, x1 + 0.5)] + [klotz((x0 + x1) / 2, y, zu - 2.5, zu + 3, (x1 - x0) / 2 + 2, 1.6) for y in (y0 - 0.5, y1 + 0.5)], fase=0.4, **o)
    for s, x in ((-1, x0), (1, x1)):
        k = int((y1 - y0) / m(3))
        kaesten(f'{name}_bef{s}', [klotz(x - s * -2.2, y0 + (y1 - y0) * (i + 0.5) / k, zu - 2.9, zu - 2.0, 0.9, m(0.6)) for i in range(k)], art=TUERKIS, **o)
        if tore:  # Torflügel, nach unten außen geklappt
            b = (x1 - x0) * 0.46
            schlauch(f'{name}_tor{s}', [[(x + s * 1.5, y, zu - 2), (x + s * (1.5 + b * 0.5), y, zu - b * 0.82), (x + s * (4.5 + b * 0.5), y, zu - b * 0.80), (x + s * 5.5, y, zu - 1)] for y in (y0 + 2, y1 - 2)], art=ROT, proj=False, fase=0.5, **o)
            for y in np.linspace(y0 + 8, y1 - 8, 4):
                leiste(f'{name}_sch{s}{y:.0f}', (x + s * 2, y, zu), (x + s * (4 + b * 0.5), y, zu - b * 0.8), 2.2, 2.2, art=DUNKEL, **o)


def kommandoturm(name, y0, y1, w, z0, z1, f, schuppen=4, hoch=3.4, reihen=1, hoerner=True, glasteil=2.4, schub=0.0):
    """Gepanzerter Kommandoturm wie ein erhobener Schlangenkopf: schräger Hals aus übereinandergreifenden Schuppen, oben ein Helm mit schmalem Sehschlitz, dahinter
    sitzt die Brücke mit Besatzung. Hörner ziehen nach hinten. Keine Fensterreihen. y0 vorn, y1 hinten, w halbe Breite am Fuß, z0 Fuß, z1 Scheitel; hoch: Sehschlitz in Metern."""
    m, L, H = meter(f), y1 - y0, z1 - z0
    Y, Z = (lambda t: y0 + L * t), (lambda h: z0 + H * h)
    o = dict(spiegeln=False, proj=False)
    def ring(z, v, r, b, vb, rb):  # Grundriss: schmale Stirn, breiteste Stelle bei einem Drittel, nach hinten verjüngt
        l = [(vb, Y(v)), (b, Y(v + (r - v) * 0.34)), (b * 0.86, Y(v + (r - v) * 0.74)), (rb, Y(r))]
        return [(M - a * w, y, z) for a, y in l] + [(M + a * w, y, z) for a, y in l[::-1]]
    kopf = 0.66
    schlauch(name + '_hals', [ring(Z(h), *p) for h, p in ((-0.06, (0.0, 1.0, 0.92, 0.34, 0.50)), (0.16, (0.07, 0.95, 0.80, 0.30, 0.42)), (0.44, (0.17, 0.84, 0.58, 0.24, 0.30)), (kopf, (0.22, 0.76, 0.48, 0.24, 0.26)))], art=DUNKEL, fase=1.0, **o)
    zb = Z(0.755)  # Fußboden der Brücke
    zt = zb + m(hoch)
    schlauch(name + '_kiefer', [ring(z, *p) for z, p in ((Z(kopf) - 1, (0.20, 0.76, 0.50, 0.22, 0.26)), (Z(0.71), (0.10, 0.80, 0.84, 0.30, 0.36)), (zb - m(1.2), (0.06, 0.82, 0.96, 0.42, 0.40)), (zb - m(0.3), (0.07, 0.82, 0.94, 0.42, 0.40)))], art=ROT, fase=1.0, **o)
    bruecke(name + '_bruecke', Y(0.10), Y(0.36), w * 0.80, zb, f, hoch=hoch, ecke=0.52, neig=0.5, dachdicke=0.6, reihen=reihen, glasteil=glasteil)
    schlauch(name + '_hinterkopf', [ring(z, *p) for z, p in ((zb - m(1), (0.33, 0.82, 0.90, 0.80, 0.40)), (zt + m(0.6), (0.33, 0.84, 0.88, 0.80, 0.42)))], art=DUNKEL, fase=0.6, **o)
    schlauch(name + '_helm', [ring(z, *p) for z, p in ((zt + m(0.2), (0.02, 0.84, 1.02, 0.42, 0.44)), (zt + m(1.5), (-0.01, 0.90, 1.06, 0.40, 0.46)), (zt + (z1 - zt) * 0.45, (0.15, 0.92, 0.84, 0.28, 0.36)), (z1, (0.44, 0.88, 0.30, 0.10, 0.16)))], art=ROT, fase=1.2, **o)
    # Stirnkamm und Wangen
    flosse(name + '_kamm', M, [(Y(0.06), zt + m(2)), (Y(0.46), z1 + H * 0.05), (Y(1.02), z1 + H * 0.13), (Y(0.90), zt + m(1.5)), (Y(0.5), zt + m(1))], w * 0.16, zt, 0, art=DUNKEL, spiegeln=False)
    for k in range(schuppen):  # Schuppen am Hals: spitz und nach hinten gezogen, jede greift über die nächste, im Spalt dazwischen glimmt Licht
        s = k / max(schuppen - 1, 1)
        v, h = 0.0 + 0.50 * s, kopf + 0.05 - 0.30 * s
        r = v + 0.44
        neig = w * (0.46 - 0.10 * s) / (H * kopf)
        x = M - w * (1.03 - 0.20 * s)
        flosse(f'{name}_schuppe{k}', x, [(Y(v), Z(-0.05)), (Y(v + 0.02), Z(0.06)), (Y(v + 0.23), Z(h * 0.72)), (Y(v + 0.46), Z(h)), (Y(v + 0.43), Z(h * 0.62)), (Y(r), Z(0.12)), (Y(r - 0.04), Z(-0.05))], max(w * 0.11, m(1.4)), Z(0), neig, art=ROT if k % 2 == 0 else DUNKEL)
        leiste(f'{name}_glimm{k}', (x + neig * H * 0.16 + w * 0.02, Y(r + 0.005), Z(0.16)), (x + neig * H * h * 0.58 + w * 0.02, Y(v + 0.437), Z(h * 0.58)), m(0.5), m(0.5), art=1.9, fase=0)
    if hoerner:
        for k, (a, b, c, d) in enumerate(((0.72, 1.34, 0.96, 1.30), (0.84, 1.20, 0.84, 1.04))):
            flosse(f'{name}_horn{k}', M - w * a, [(Y(0.40), Z(c - 0.14)), (Y(0.52), Z(c - 0.02)), (Y(b), Z(d)), (Y(b + 0.015), Z(d - 0.02)), (Y(0.84), Z(c - 0.16))], w * 0.12, Z(c - 0.1), -w * 0.55 / (H * 0.4), art=ROT if k == 0 else DUNKEL)
        x = M - w * 0.72 - w * 0.55 / 0.4 * (1.30 - 0.86)
        leiste(name + '_hornlicht', (x, Y(1.338), Z(1.293)), (x, Y(1.35), Z(1.293)), m(0.4), m(0.4), art=2.5, fase=0)
    # Bauchschuppen an der Stirnseite des Halses: waagerechte Panzerbänder, jedes steht über dem nächsten vor
    n = 8
    vorn = lambda h: (float(np.interp(h, [-0.06, 0.16, 0.44, kopf], [0.0, 0.07, 0.17, 0.22])), float(np.interp(h, [-0.06, 0.16, 0.44, kopf], [0.34, 0.30, 0.24, 0.24])))
    for k in range(n):
        ha, hb = 0.0 + k * 0.62 / n, 0.0 + (k + 1.25) * 0.62 / n
        ring = []
        for h, raus in ((ha, 0.050), (hb, 0.012)):
            v, b = vorn(h)
            ring.append([(M - b * w * 1.02, Y(v + 0.02), Z(h)), (M - b * w * 0.82, Y(v - raus), Z(h)), (M, Y(v - raus - 0.02), Z(h) - H * 0.012), (M + b * w * 0.82, Y(v - raus), Z(h)), (M + b * w * 1.02, Y(v + 0.02), Z(h)), (M, Y(v + 0.03), Z(h))])
        schlauch(f'{name}_bauch{k}', ring, art=ROT if k % 2 else DUNKEL, fase=0.5, **o)
    # Nacken: Rohre und Kühlrippen an der Rückseite
    for s in (-1, 1):
        rohrweg(f'{name}_nacken{s}', [(M + s * w * 0.20, Y(1.02), Z(0.0)), (M + s * w * 0.18, Y(0.93), Z(0.30)), (M + s * w * 0.15, Y(0.80), Z(0.62)), (M + s * w * 0.15, Y(0.78), Z(0.74))], w * 0.07, seiten=10, muffen=(0.2, 0.4, 0.6, 0.8), spiegeln=False, proj=False)
    for k in range(7):
        h = 0.12 + k * 0.075
        y = Y(float(np.interp(h, [0.16, 0.44, kopf], [0.95, 0.84, 0.76])))
        leiste(f'{name}_rippe{k}', (M - w * 0.34, y, Z(h)), (M + w * 0.34, y, Z(h)), m(1.6), H * 0.03, art=DUNKEL, spiegeln=False)
