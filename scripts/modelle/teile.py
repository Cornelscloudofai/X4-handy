"""Baukasten für unsere Schiffe: Rumpf, Kanzel mit Pilot, Rohre, Triebwerke, Gitter, Leuchtschlitze, Raketen, Leitungen.

Alle Maße in Bildpunkten wie in bau.py. Wo es um Menschen geht, steht der Maßstab f dabei: f = 3,3 geteilt durch Zentimeter je Bildpunkt
(die Mamba hat 3,3 cm je Punkt, also f = 1). Damit ist der Pilot in jedem Schiff gleich groß.
"""
import json
import os
import cv2
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import bau
from bau import *  # noqa: F403

M = MITTE
HIER = os.path.dirname(os.path.abspath(__file__))


class Rumpf:
    """Körper aus Querschnitten: je Zeile y, Höhe oben, halbe Breite oben, halbe Breite Mitte, Höhe Mitte, halbe Breite unten, Höhe unten."""

    def __init__(self, tabelle, ecke=(0.66, 0.62, 0.7, 0.6)):
        self.t, self.e = np.array(tabelle, float), ecke

    def profil(self, y):
        zt, wt, wm, zm, wb, zb = [float(np.interp(y, self.t[:, 0], self.t[:, k])) for k in range(1, 7)]
        a, b, c, d = self.e
        return [(wt, zt), (max(wm * a, wt), zm + (zt - zm) * b), (wm, zm), (max(wm * c, wb), zm + (zb - zm) * d), (wb, zb)]

    def oben(self, x, y):
        p = self.profil(y)[:3]
        return float(np.interp(abs(x - M), [a for a, _ in p], [b for _, b in p]))

    def unten(self, x, y):
        p = self.profil(y)[2:][::-1]
        return float(np.interp(abs(x - M), [a for a, _ in p], [b for _, b in p]))

    def bauen(self, name='rumpf', seite=48, **kw):
        ringe = []
        for z in self.t:
            h = self.profil(z[0])
            ringe.append([(M - a, z[0], b) for a, b in h] + [(M + a, z[0], b) for a, b in h[::-1]])
        schlauch(name, ringe, spiegeln=False, **{'fase': 2.5, 'seite': seite, 'bauch': False, **kw})


class Blatt:
    """Umrisse, die platten.py im Bild gefunden hat; angesprochen werden sie mit ihrer Nummer."""

    def __init__(self, name):
        self.p = json.load(open(f'{HIER}/platten/{name}.json'))

    def umriss(self, *nr, fein=1.7, dazu=(), ohne=()):
        """Eine oder mehrere Platten zusammen als ein Umriss; dazu/ohne: weitere Umrisse ergänzen oder abziehen."""
        bild = np.zeros((4096, 4096), np.uint8)
        zeichne = lambda p, v: cv2.fillPoly(bild, [np.round(np.array(p, float) * 4 + 2).astype(np.int32)], v)
        for q in [self.p[n]['poly'] for n in nr] + list(dazu):
            zeichne(q, 255)
        if len(nr) + len(dazu) > 1:
            bild = cv2.morphologyEx(bild, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19)))
        for q in ohne:
            cv2.fillPoly(bild, [np.round(np.array(q, float) * 4 + 2).astype(np.int32)], 0)
        k, _ = cv2.findContours(bild, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = cv2.approxPolyDP(max(k, key=cv2.contourArea), fein * 4, True)[:, 0]
        return [((x - 2) / 4, (y - 2) / 4) for x, y in c.tolist()]


def belegen(blatt, liste, zo, zu=None, **kw):
    """Panzerplatten nach Nummern auflegen: liste = [(Nummern oder Umriss, Höhe, Dicke, Neigung in y)]. zo/zu: Oberfläche oben und unten (zu=None: nur oben)."""
    for k, (nr, hoch, dicke, kipp) in enumerate(liste):
        nr = [nr] if isinstance(nr, int) else nr
        p = blatt.umriss(*nr) if isinstance(nr[0], int) else nr
        n = f'platte_{nr[0]}' if isinstance(nr[0], int) else f'platte_h{k}_{nr[0][0]:.0f}'
        platte(n, p, zo, hoch, dicke, kipp=(0, kipp), **kw)
        if zu:
            platte(n + '_u', p, zu, hoch * 0.75, dicke, kipp=(0, kipp), unten=True, **kw)


def voll(halb):
    """Linke Hälfte (Punkte mit x ≤ Mitte) zu einem ganzen Umriss über die Mittellinie ergänzen."""
    return [(float(x), float(y)) for x, y in halb] + [(2.0 * M - x, float(y)) for x, y in halb[::-1] if abs(x - M) > 0.5]


def schuppe(name, halb, zf, hoch, dicke, heben=0.0, unten_=False, art=ROT, first=7, proj=True, fase=1.3, leihe=None):
    """Dachförmige Platte über der Mittellinie; heben stellt das hintere Ende hoch wie einen Dachziegel."""
    r = -1 if unten_ else 1
    e = ebene(halb, zf)
    y0 = min(p[1] for p in halb)
    z = lambda x, y, d: e(MITTE - abs(x - MITTE), y) + r * (hoch - d + first * (1 - min(abs(x - MITTE) / 34, 1)) + heben * (y - y0))
    li = [(x, y) for x, y in halb]
    mitte = [i for i, p in enumerate(li) if p[0] == MITTE]
    alle = li + [(2 * MITTE - x, y) for i, (x, y) in enumerate(li) if i not in mitte]
    re, k = [], len(li)
    for i in range(len(li)):
        if i in mitte:
            re.append(i)
        else:
            re.append(k)
            k += 1
    n = len(alle)
    v = [(x, y, z(x, y, 0)) for x, y in alle] + [(MITTE + (x - MITTE) * 0.94, y - 1.5 * (1 if y > y0 else -1), z(x, y, dicke)) for x, y in alle]
    f = [list(range(len(li))), re[::-1]]
    f += [[n + i for i in q[::-1]] for q in f]
    rand = {}
    for q in f[:2]:
        for a, b in zip(q, q[1:] + q[:1]):
            rand[(a, b)] = 1
    f += [[b, a, n + a, n + b] for a, b in rand if (b, a) not in rand]
    _teil(name, v, f, art, proj, fase, leihe)


def _teil(name, v, f, art, proj=True, fase=1.3, leihe=None):
    bau._objekt(name, v, f, art, fase, False, duenn=True, proj=proj, leihe=leihe)


# ---- Waffen --------------------------------------------------------------------------------------------------------------------
def rohr(name, x, z, profil, bohrung=0.55, **kw):
    """Waffenrohr genau nach vorn. profil = [(y, Radius)] von hinten nach vorn; vorn kommt eine Bohrung hinein."""
    y0, y1 = profil[0][0], profil[-1][0]
    r = profil[-1][1]
    for sp in ((x, 2 * M - x) if kw.get('spiegeln', True) else (x,)):
        LAEUFE.append((name + ('_r' if sp != x else ''), sp, y1, z, r))
    pr = [((y0 - y) / (y0 - y1), q) for y, q in profil] + [(1, r * bohrung), (1 - min(26 / (y0 - y1), 0.3), r * bohrung * 0.9)]
    drehteil(name, (x, y0, z), (x, y1, z), pr, rund=(x, z), **{'seiten': 24, **kw})


def schelle(name, x, y, z, r, breit=6, **kw):
    """Ring, der ein Rohr am Träger festhält."""
    drehteil(name, (x, y + breit / 2, z), (x, y - breit / 2, z), [(0, r - 1.5), (0.15, r), (0.85, r), (1, r - 1.5)], seiten=20, fase=0.6, proj=False, **kw)


def rakete(name, x, y0, y1, z, r, flossen=True, **kw):
    """Rakete von hinten (y0) nach vorn (y1) mit Leitwerk; die Farben kommen aus dem Bild."""
    n = y0 - y1
    if name.startswith('fluegel'):
        LAEUFE.append((name, x, y1, z, r))
    drehteil(name, (x, y0, z), (x, y1, z), [(0, r * 0.7), (0.03, r), (0.72, r), (0.80, r * 0.92), (0.92, r * 0.5), (1, r * 0.08)], seiten=18, rund=(x, z), **kw)
    for k in range(4 if flossen else 0):
        q = np.pi / 4 + k * np.pi / 2
        c, s = np.cos(q), np.sin(q)
        schlauch(f'{name}_f{k}', [[(x + c * a - s * d, y, z + s * a + c * d) for a, d in ((r * 0.8, -0.5), (r * b, -0.4), (r * b, 0.4), (r * 0.8, 0.5))] for y, b in ((y0 - 1, 2.0), (y0 - n * 0.10, 1.9), (y0 - n * 0.17, 1.0))],
                 fase=0, proj=False, **{k2: v for k2, v in kw.items() if k2 == 'spiegeln'})


# ---- Triebwerk -----------------------------------------------------------------------------------------------------------------
def _kreis(cx, y, cz, r, y_oben, n=32):
    return [(cx + r * np.sin(q), y + (y_oben - y) * (np.cos(q) + 1) / 2, cz + r * np.cos(q)) for q in np.linspace(0, 2 * np.pi, n, endpoint=False) + (np.pi / n if n < 12 else 0)]


def duese(name, cx, cz, r, vorn, oben, unten, schaufeln=14, hals=0.84, ecken=32, glut=(1.7, 2.0, 2.6), **kw):
    """Rundes Triebwerk. vorn: Beginn des Gehäuses; oben/unten: wo die Öffnung oben und unten endet (schräg wie im Bild gemalt). ecken=8: kantige Düse."""
    ring = lambda t, q: _kreis(cx, vorn + (unten - vorn) * t, cz, r * q, vorn + (oben - vorn) * t, ecken)
    aussen = [ring(0, hals), ring(0.07, hals + 0.09), ring(0.42, 0.95), ring(0.45, 1.0), ring(0.74, 1.0), ring(0.77, 0.965), ring(0.97, 0.95), ring(1, 0.92)]
    schlauch(name, aussen, fase=0 if ecken > 12 else 1.2, glatt=ecken > 12, rund=(cx, cz, oben - 3), deckel=(True, False), **kw)
    innen = [ring(1, 0.92), ring(1.0, 0.85), ring(0.93, 0.80), ring(0.925, 0.74), ring(0.86, 0.72), ring(0.855, 0.66), ring(0.76, 0.62), ring(0.70, 0.62)]
    schlauch(name + '_innen', innen, fase=0, glatt=False, proj=False, deckel=(False, True), **kw)
    tief = lambda q, d, g: [(x, y + d, z) for x, y, z in ring(0.74, q * g)]
    for g, a, d in ((1.0, glut[0], 0), (0.80, glut[1], 1.2), (0.54, glut[2], 2.4)):
        schlauch(f'{name}_glut{a}', [tief(0.62, d, g), tief(0.60, d - 1.5, g)], art=a, fase=0, proj=False, **kw)
    yb, yt = vorn + (unten - vorn) * 0.79, vorn + (oben - vorn) * 0.79
    for k in range(schaufeln):
        q = 2 * np.pi * k / schaufeln
        c, s = np.cos(q), np.sin(q)
        zu = lambda e, w, dy: (cx + e * s + w * c, yb + (yt - yb) * (e * c / r + 1) / 2 + dy, cz + e * c - w * s)
        schlauch(f'{name}_s{k}', [[zu(r * 0.16, -r * 0.012, 0), zu(r * 0.16, r * 0.012, 0), zu(r * 0.16, r * 0.012, -r * 0.1), zu(r * 0.16, -r * 0.012, -r * 0.1)],
                                  [zu(r * 0.64, -r * 0.028, 0), zu(r * 0.64, r * 0.028, 0), zu(r * 0.64, r * 0.028, -r * 0.1), zu(r * 0.64, -r * 0.028, -r * 0.1)]], fase=0, proj=False, **kw)
    kn = r * 0.17
    schlauch(name + '_nabe', [[(x, y + d, z) for x, y, z in _kreis(cx, (yb + yt) / 2, cz, kn * g, (yb + yt) / 2, 14)] for g, d in ((1, -r * 0.12), (1, 1), (0.5, r * 0.12))], fase=0, proj=False, **kw)


# ---- Kleinteile ----------------------------------------------------------------------------------------------------------------
def gitter(name, umriss, zf, n, hoch=3.0, rahmen=3.0, laengs=False, **kw):
    """Lüftungsgitter: Viereck (vorn links, vorn rechts, hinten rechts, hinten links) mit schrägen Lamellen in einem Rahmen."""
    a, b, c, d = [np.array(p, float) for p in umriss]
    P = lambda p, h: (p[0], p[1], zf(p[0], p[1]) + h)
    platte(name + '_grund', [tuple(p) for p in (a, b, c, d)], zf, 0.8, 5, art=DUNKEL, proj=False, fase=0, **kw)
    for k, (p, q) in enumerate(((a, b), (b, c), (c, d), (d, a))):
        leiste(f'{name}_r{k}', P(p, hoch * 0.6), P(q, hoch * 0.6), rahmen, hoch, art=DUNKEL, fase=0.5, **kw)
    for k in range(n):
        t = (k + 0.7) / (n + 0.4)
        p, q = (a + (d - a) * t, b + (c - b) * t) if not laengs else (a + (b - a) * t, d + (c - d) * t)
        p, q = p + (q - p) * 0.03, q - (q - p) * 0.03
        laenge = np.linalg.norm((d - a) if not laengs else (b - a)) / (n + 0.4)
        leiste(f'{name}_l{k}', P(p, hoch * 0.55), P(q, hoch * 0.55), laenge * 0.5, hoch * 0.7, art=DUNKEL, fase=0, **kw)


def schlitz(name, a, b, breit=3.2, art=1.85, tief=1.8, **kw):
    """Leuchtschlitz von a nach b (x, y, z) in einer dunklen Fassung; tief: Höhe der Fassung nach unten, wenn darunter eine Lücke ist."""
    A, B = np.array(a, float), np.array(b, float)
    leiste(name, A, B, breit, 1.6, art=art, fase=0, **kw)
    leiste(name + '_f', A - [0, 0, tief / 2], B - [0, 0, tief / 2], breit * 1.9, tief, art=DUNKEL, fase=0.4, **kw)


def leitung(name, x, y0, y1, zf, r=4.0, abstand=5.0, n=8, **kw):
    """Rohrleitung mit Muffen, folgt der Oberfläche zf."""
    ys = np.linspace(y0, y1, n + 1)
    for a, b in zip(ys[:-1], ys[1:]):
        drehteil(f'{name}_{a:.0f}', (x, a, zf(x, a) + abstand), (x, b, zf(x, b) + abstand), [(0, r), (0.86, r), (0.87, r * 1.35), (1, r * 1.35)], seiten=12, proj=False, **kw)


def klappe(name, x0, x1, y0, y1, zf, unten_=True, **kw):
    """Zweiflügelige Fahrwerksklappe mit Scharnieren."""
    m = (x0 + x1) / 2
    for s, (a, b) in enumerate(((x0, m - 0.6), (m + 0.6, x1))):
        platte(f'{name}{s}', [(a, y0 + 3), (a + 2, y0), (b, y0), (b, y1), (a + 2, y1), (a, y1 - 3)] if s == 0 else [(a, y0), (b - 2, y0), (b, y0 + 3), (b, y1 - 3), (b - 2, y1), (a, y1)], zf, 2.6, 5, art=DUNKEL, proj=False, unten=unten_, fase=0.8, **kw)
    r = -1 if unten_ else 1
    for y in (y0 + (y1 - y0) * 0.2, y0 + (y1 - y0) * 0.8):
        for x in (x0 + 1, x1 - 1):
            leiste(f'{name}_h{x:.0f}{y:.0f}', (x, y - 4, zf(x, y) + r * 3), (x, y + 4, zf(x, y) + r * 3), 2.6, 2.6, art=DUNKEL, **kw)


# ---- Kanzel ----------------------------------------------------------------------------------------------------------------------
def fahrer(px, py, boden, f, knueppel=True):
    """Pilot im Sitz; py = Kopf, boden = Höhe des Kabinenbodens. Im Sitzen 0,95 m, mit Helm."""
    T = lambda dx, y, z: (px + dx * f, py + (y - 316.5) * f, boden + (z - 25) * f)
    n = f'{px:.0f}_{py:.0f}'
    o = dict(spiegeln=False, proj=False)
    schlauch('sitz' + n, [[T(-7, y, z0), T(7, y, z0), T(7, y, z1), T(-7, y, z1)] for y, z0, z1 in ((303, 31, 34), (326, 31, 34.5))], fase=0.6 * f, **o)
    schlauch('lehne' + n, [[T(-w, y, z), T(w, y, z), T(w, y + 3.5, z), T(-w, y + 3.5, z)] for w, y, z in ((7, 321, 33), (8, 325, 52), (5, 326.5, 57), (4.5, 327, 66))], fase=0.6 * f, **o)
    schlauch('sockel' + n, [[T(-5, y, 24), T(5, y, 24), T(5, y, 32), T(-5, y, 32)] for y in (306, 324)], fase=0, **o)
    schlauch('leib' + n, [[T(-w, y - t, z), T(w, y - t, z), T(w, y + t, z), T(-w, y + t, z)] for w, y, z, t in ((5, 316, 34.5, 3.6), (5.4, 317.5, 41, 3.4), (7.6, 319.5, 50, 3.6), (5, 320, 54.5, 2.6))], art=STOFF, fase=0.8 * f, **o)
    for s in (-1, 1):
        for g, a, b, r1, r2 in (('ober', (8.3, 318.5, 51), (10, 310, 43), 2.5, 2.0), ('unter', (10, 310, 43), (6.5, 299, 43.5), 2.0, 1.6), ('schenkel', (3.4, 314, 37), (5, 297, 41), 3.3, 2.7),
                                ('wade', (5, 297, 41), (4.6, 284, 29), 2.6, 2.0), ('stiefel', (4.6, 286, 28), (4.6, 278, 28), 2.3, 2.0)):
            drehteil(g + n, T(s * a[0], *a[1:]), T(s * b[0], *b[1:]), [(0, r1 * 0.7 * f), (0.06, r1 * f), (0.94, r2 * f), (1, r2 * 0.7 * f)], seiten=12, art=STOFF, **o)
    kugel('helm' + n, T(0, 316.5, 60), 5.0 * f, HELL, 1.12, spiegeln=False)
    schlauch('visier' + n, [[T(a, 316.5 - b, z) for a, b in ((-4.3, 3.6), (0, 6.0), (4.3, 3.6), (4.3, 2.0), (0, 3.6), (-4.3, 2.0))] for z in (58.2, 61.4)], art=DUNKEL, fase=0.3 * f, **o)
    if knueppel:
        leiste('knueppel' + n, T(0, 300, 34), T(0, 298, 44), 1.4 * f, 1.4 * f, art=DUNKEL, spiegeln=False)


def pult(px, py, boden, f, breit=9.5):
    """Instrumentenpult vor dem Piloten mit drei Anzeigen, dazu Seitenpulte mit leuchtenden Tasten (Lage wie bei fahrer)."""
    T = lambda dx, y, z: (px + dx * f, py + (y - 316.5) * f, boden + (z - 25) * f)
    o = dict(spiegeln=False, proj=False)
    n = f'{px:.0f}_{py:.0f}'
    schlauch('pult' + n, [[T(-breit, 276, z0), T(breit, 276, z0), T(breit, y1, z0), T(-breit, y1, z0)] for z0, y1 in ((36, 288), (47, 287), (52, 282))], fase=0.6 * f, **o)
    for x, w, a in ((-0.59 * breit, 0.23 * breit, 1.62), (0, 0.27 * breit, 1.85), (0.59 * breit, 0.23 * breit, 1.62)):
        schlauch(f'anzeige{n}{x:.0f}', [[T(x - w, y, z), T(x + w, y, z), T(x + w, y - 1, z - 0.8), T(x - w, y - 1, z - 0.8)] for y, z in ((287.4, 47.2), (283.4, 51.4))], art=a, fase=0, **o)
    for s in (-1, 1):
        schlauch(f'seite{n}{s}', [[T(s * (breit + 3.5), y, 32), T(s * (breit - 0.9), y, 32), T(s * (breit - 0.3), y, 40), T(s * (breit + 3.5), y, 41)] for y in (290, 322)], fase=0.5 * f, **o)
        for k in range(4):
            leiste(f'taste{n}{s}{k}', T(s * (breit + 1.5), 294 + k * 6.5, 41), T(s * (breit + 1.5), 297 + k * 6.5, 41), 1.5 * f, 0.9 * f, art=1.65, fase=0, spiegeln=False)


def kanzel(ziel, ringe, boden, sitze, f, boegen=None, rahmen=DUNKEL, wanne=0.84, stark=1.0, breit=9.5):
    """Glashaube mit Rahmen über einer ausgeschnittenen Wanne.

    ziel: Name des Teils, aus dem die Wanne geschnitten wird. ringe: [(y, [(halbe Breite, Höhe), …])], vom Rand zur Mitte; endet ein Ring bei Breite 0, hat die Haube
    einen First, sonst eine flache Scheibe oben. sitze: [(x, y)] mit y = Kopf des Piloten. boegen: Nummern der Ringe mit Querbogen.
    """
    li = [[(M - w, y, z) for w, z in r] for y, r in ringe]
    re = [[(2 * M - x, y, z) for x, y, z in r] for r in li]
    n = len(li[0])
    first = ringe[1][1][-1][0] == 0
    lo, hi = min(z for _, r in ringe for _, z in r), max(z for _, r in ringe for _, z in r)
    y0, y1 = ringe[0][0], ringe[-1][0]
    rand = lambda y: float(np.interp(y, [q[0] for q in ringe], [q[1][0][0] for q in ringe])) * wanne
    ys = np.linspace(y0 + (y1 - y0) * 0.07, y1 - (y1 - y0) * 0.05, 6)
    for z in ziel if isinstance(ziel, (list, tuple)) else [ziel]:
        aussparung(z, [[(M - rand(y), y, boden - 2), (M + rand(y), y, boden - 2), (M + rand(y) * 1.05, y, hi + 40), (M - rand(y) * 1.05, y, hi + 40)] for y in ys])
    fl = []
    for k in range(len(li) - 1):
        for s in (li, re):
            for j in range(n - 1):
                fl.append([s[k][j], s[k][j + 1], s[k + 1][j + 1], s[k + 1][j]][::1 if s is li else -1])
        if not first:
            fl.append([li[k][-1], re[k][-1], re[k + 1][-1], li[k + 1][-1]])
    scheiben('glas', [q for q in ([p for i, p in enumerate(q) if p not in q[:i]] for q in fl) if len(q) > 2])
    a = f * stark
    for k in range(len(li) - 1):
        leiste(f'rand{k}', li[k][0], li[k + 1][0], 3.8 * a, 5.0 * a, art=rahmen, fase=0.6)
        for j in range(1, n):
            mitte = first and j == n - 1
            if np.linalg.norm(np.subtract(li[k][j], li[k + 1][j])) > 0.5:
                leiste(f'strebe{k}{j}', li[k][j], li[k + 1][j], 1.8 * a, 1.8 * a, art=DUNKEL, spiegeln=not mitte)
    for k in boegen if boegen is not None else range(len(li)):
        for j in range(n - 1):
            if np.linalg.norm(np.subtract(li[k][j], li[k][j + 1])) > 0.5:
                leiste(f'holm{k}{j}', li[k][j], li[k][j + 1], 2.4 * a, 2.4 * a, art=DUNKEL)
        if not first:
            leiste(f'quer{k}', li[k][-1], re[k][-1], 2.4 * a, 2.4 * a, art=DUNKEL, spiegeln=False)
    b = [[(M - rand(y) * 1.02, y, boden - 2), (M + rand(y) * 1.02, y, boden - 2), (M + rand(y) * 1.02, y, boden), (M - rand(y) * 1.02, y, boden)] for y in ys]
    schlauch('kabinenboden', b, fase=0, spiegeln=False, proj=False)
    ende = ys[-1]
    schlauch('schott', [[(M - rand(y) * 0.95, y, boden), (M + rand(y) * 0.95, y, boden), (M + rand(y) * 0.95, y, lo + 6 * f), (M - rand(y) * 0.95, y, lo + 6 * f)] for y in (ende - 7 * f, ende)], fase=0.8, spiegeln=False, proj=False)
    for x, y in sitze:
        fahrer(x, y, boden, f)
        pult(x, y, boden, f, breit)


# ---- Große Schiffe: alles, woran man die Größe erkennt ------------------------------------------------------------------------------
# f wie oben (3,3 / Zentimeter je Bildpunkt). m(f) rechnet Meter in Bildpunkte um.
def meter(f):
    return lambda v: v * f / 0.033


def trommel(name, x, y, z, profil, seiten=28, **kw):
    """Rundes Teil auf senkrechter Achse: profil = [(Radius, Höhe über z)] von unten nach oben."""
    w = np.linspace(0, 2 * np.pi, seiten, endpoint=False) + np.pi / seiten
    schlauch(name, [[(x + r * np.sin(q), y + r * np.cos(q), z + h) for q in w] for r, h in profil], **{'fase': 0, 'glatt': False, **kw})


def _hoehen(punkte, unten, ohne=()):
    """Höhe der schon gebauten Oberfläche an den Punkten (x, y); unten: von der Bauchseite her. Wo nichts ist, fehlt der Punkt."""
    v = -1 if unten else 1
    bpy.context.view_layer.update()
    pkt = np.array(punkte, float)
    (x0, y0), (x1, y1) = pkt.min(0), pkt.max(0)
    netze, aus = [], []
    for o in TEILE:
        if not o.data.vertices or (ohne and o.name.startswith(tuple(ohne))):
            continue
        p = np.array([q.co for q in o.data.vertices]) * 100
        if p[:, 0].min() + M < x1 and x0 < p[:, 0].max() + M and M - p[:, 1].max() < y1 and y0 < M - p[:, 1].min():
            netze.append(BVHTree.FromPolygons([q.co.copy() for q in o.data.vertices], [tuple(f.vertices) for f in o.data.polygons]))
    for x, y in pkt:
        tr = [c[0].z * 100 for c in (n.ray_cast(bau.welt(x, y, 900 * v), Vector((0, 0, -v))) for n in netze) if c[0] is not None]
        if tr:
            aus.append((x, y, max(tr) if v > 0 else min(tr)))
    return np.array(aus)


def auflage(x, y, r, unten=False, ohne=()):
    """Ebene durch die Oberfläche unter einem Kreis: (Höhe in der Mitte, Steigung in x, Steigung in y, größter Überstand)."""
    p = _hoehen([(x, y)] + [(x + r * t * np.sin(q), y + r * t * np.cos(q)) for t in (0.4, 0.7, 1.0) for q in np.linspace(0, 2 * np.pi, 16, endpoint=False)], unten, ohne)
    a = np.c_[np.ones(len(p)), p[:, 0] - x, p[:, 1] - y]
    k, *_ = np.linalg.lstsq(a, p[:, 2], rcond=None)
    return float(k[0]), float(k[1]), float(k[2]), float(((p[:, 2] - a @ k) * (-1 if unten else 1)).max())


def ueberstand(poly, e, unten=False, ohne=()):
    """So weit ragt die gebaute Oberfläche im Umriss höchstens über die Ebene e(x, y) hinaus; eine Platte darauf muss mindestens so hoch liegen."""
    p = np.array(poly, float)
    mitte = p.mean(0)
    rand = np.concatenate([p + (np.roll(p, -1, 0) - p) * f for f in (0, 0.25, 0.5, 0.75)])
    h = _hoehen([mitte, *(mitte + (q - mitte) * t for q in rand for t in np.linspace(0.14, 1, 9))], unten, ohne)
    return float(max((z - e(x, y)) * (-1 if unten else 1) for x, y, z in h))


def aufs_deck(poly, e, unten=False, tief=16, schritt=4):
    """Zieht Ecken eines Umrisses so weit zur Mitte, bis unter ihnen wirklich Deck liegt (höchstens tief unter der Ebene e): keine Platte ragt über eine Kante ins Leere."""
    p, aus = np.array(poly, float), []
    mitte = p.mean(0)
    for q in p:
        d = np.linalg.norm(q - mitte)
        u = (q - mitte) / d
        weg = [mitte + u * t for t in np.arange(d * 0.5, d + 6.1, schritt)]  # 6 über die Ecke hinaus: dort liegt noch die Schräge der Platte
        h = {(round(x, 3), round(y, 3)): z for x, y, z in _hoehen(weg, unten)}
        gut = d * 0.5
        for w in weg:
            z = h.get((round(w[0], 3), round(w[1], 3)))
            if z is not None and (e(*w) - z) * (-1 if unten else 1) < tief:
                gut = np.linalg.norm(w - mitte)
        aus.append(tuple(mitte + u * min(d, gut - 6)) if gut < d + 2 else tuple(q))
    return aus


def schmiege(name, poly, abb, hoch, dicke, raster=(6, 6), art=ROT, fase=0.9, spiegeln=True, **kw):
    """Gebogene Panzerplatte: Umriss in einer gedachten Ebene (u, v), abb(u, v) liefert dazu Punkt und Richtung nach außen. Die Platte folgt der Fläche darunter.
    hoch: Zahl oder Funktion (u, v), so weit liegt die Oberseite über der Fläche."""
    bm = bau.bmesh.new()
    bm.faces.new([bm.verts.new((u, v, 0)) for u, v in poly])
    for a in (0, 1):
        lo, hi = min(p[a] for p in poly), max(p[a] for p in poly)
        for k in np.arange(lo + raster[a] / 2, hi, raster[a]):
            bau.bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(k, 0, 0) if a == 0 else (0, k, 0), plane_no=(1, 0, 0) if a == 0 else (0, 1, 0))
    bm.verts.index_update()
    oben, unten, dort = [], [], []
    for q in bm.verts:
        p, n = (np.array(w, float) for w in abb(q.co.x, q.co.y))
        h = hoch(q.co.x, q.co.y) if callable(hoch) else hoch
        oben.append(tuple(p + n * h))
        dort.append(n)
        unten.append(tuple(p + n * (h - dicke)))
    m = len(oben)
    f = [[q.index for q in g.verts] for g in bm.faces]
    seiten = [(e.verts[0].index, e.verts[1].index) for e in bm.edges if len(e.link_faces) == 1]
    bm.free()
    bau._objekt(name, oben + unten, f + [[i + m for i in reversed(g)] for g in f] + [[a, b, b + m, a + m] for a, b in seiten], art, fase, spiegeln, **{'duenn': True, 'glatt': True, **kw})
    for ob, sp in zip(TEILE[-2:] if spiegeln else TEILE[-1:], (1, -1)):
        baum = KDTree(m)
        for i, (x, y, z) in enumerate(oben):
            baum.insert(bau.welt(x if sp > 0 else 2 * M - x, y, z), i)
        baum.balance()
        bau.RINDE[ob.name] = baum, [Vector((n[0] * sp, -n[1], n[2])) for n in dort]


def deckhaut(f, weit=1.5):
    """Abbildung für schmiege auf ein Deck: f(x, y) → Höhe. Die Platte liegt rechtwinklig auf und biegt sich an der Bordkante mit."""
    def abb(x, y):
        n = np.array([(f(x - weit, y) - f(x + weit, y)) / (2 * weit), (f(x, y - weit) - f(x, y + weit)) / (2 * weit), 1.0])
        return (x, y, f(x, y)), n / np.linalg.norm(n)
    return abb


class Wulst:
    """Bordwand, die wie ein Muskel aus dem Rumpf anschwillt. Auf ihrem höchsten Punkt sitzt ein gekippter Turm bündig in der Panzerung.
    x: Wand unter dem Turm, flach: so weit bleibt sie dort eben, vorn/hinten: Länge der Ausläufe, innen: x der Innenkante, halb: Höhe über und unter der Turmachse,
    ende: (x, Höhe der Mitte, halbe Höhe), in die sie ausläuft – das liegt im Rumpf, damit sie ohne Kante verschwindet."""

    def __init__(s, x, y, z, flach, vorn, hinten, innen=450, halb=(34, 36), ende=(426, 6, 20)):
        s.x, s.y, s.z, s.flach, s.vorn, s.hinten, s.innen, s.halb, s.ende = x, y, z, flach, vorn, hinten, innen, halb, ende

    def quer(s, y):
        """Querschnitt bei y: Wand-x, Mitte z, halbe Höhe oben und unten."""
        d = y - s.y
        w = np.clip((abs(d) - s.flach) / (s.vorn if d < 0 else s.hinten), 0, 1)
        e = 0.5 * (1 + np.cos(np.pi * w))
        return s.ende[0] + (s.x - s.ende[0]) * e, s.ende[1] + (s.z - s.ende[1]) * e, *(s.ende[2] + (h - s.ende[2]) * e for h in s.halb)

    def punkt(s, y, v):
        """Punkt der Außenfläche; v von -1 (Unterkante) über 0 (Turmachse) bis 1 (Oberkante)."""
        x, z, ho, hu = s.quer(y)
        q = np.sin(np.pi / 2 * np.clip(v, -1, 1))
        return np.array([s.innen - (s.innen - x) * max(1 - q ** 4, 0) ** 0.25, y, z + (ho if v > 0 else hu) * q])

    def abb(s, y, v):
        v = np.clip(v, -0.97, 0.97)
        n = np.cross(s.punkt(y, v + 0.02) - s.punkt(y, v - 0.02), s.punkt(y + 1, v) - s.punkt(y - 1, v))
        n /= np.linalg.norm(n)
        return s.punkt(y, v), n if n[0] < 0 or abs(n[0]) < 0.2 and n[2] * v > 0 else -n

    def wand(s, y, z):
        """x der Außenfläche in der Höhe z (oder unendlich, wo keine ist)."""
        x, zc, ho, hu = s.quer(y)
        q = (z - zc) / (ho if z > zc else hu)
        return s.innen - (s.innen - x) * (1 - q ** 4) ** 0.25 if abs(q) < 1 and abs(y - s.y) < s.flach + (s.vorn if y < s.y else s.hinten) else 1e4

    def oben(s, x, y, braue=0.0):
        """Höhe der Oberseite bei (x, y); braue: außerhalb der Wand nicht tiefer als dieser Anteil der halben Höhe."""
        xw, zc, ho, _ = s.quer(y)
        q = np.clip((s.innen - x) / (s.innen - xw), 0, 1)
        return zc + ho * max((1 - q ** 4) ** 0.25, braue)

    def bauen(s, name, **kw):
        ys = np.concatenate([np.linspace(s.y - s.flach - s.vorn, s.y - s.flach, 12), np.linspace(s.y + s.flach, s.y + s.flach + s.hinten, 12)])
        schlauch(name, [[(s.innen, y, s.punkt(y, -1)[2])] + [tuple(s.punkt(y, v)) for v in np.linspace(-0.99, 0.99, 27)] + [(s.innen, y, s.punkt(y, 1)[2])] for y in ys], **{'art': DUNKEL, 'proj': False, 'fase': 0, 'glatt': True, **kw})


def merke_turm(n, x, y, z, r, grad=0):
    """Turmplatz und gedachte Mündung für schussbahn.py und die Drehseite eintragen."""
    g = np.radians(grad)
    PLAETZE.append((x, y, z, r, grad) if grad else (x, y, z, r))
    LAEUFE.append((n + '_turm', x - r * 0.44 * np.sin(g), y - r * 1.9, z + r * 0.44 * np.cos(g), r * 0.4) + ((grad,) if grad else ()))


def turmsockel(x, y, z, r, tief=30, grad=0, **kw):
    """Leerer Turmsockel: Panzerring mit Schrauben, darin Zahnkranz und Anschluss für den Turm. z = Oberkante, r = Außenradius.
    grad: 90 = sitzt an der linken Bordwand, 180 = hängt am Bauch; (x, z) bleibt dabei die Mitte der Oberkante."""
    n = f'sockel{x:.0f}_{y:.0f}' + (f'_{grad:.0f}' if grad else '')
    merke_turm(n, x, y, z, r, grad)
    with bau.kippen(x, z, grad):
        _sockel(n, x, y, z, r, tief, **kw)


def flachsockel(x, y, r, unten=False, hoch=0.10, kragen=1.5, ohne=(), bauen=None, **kw):
    """Turmsockel, der fast bündig in der Panzerung sitzt: Er steht rechtwinklig zur Fläche, auch wenn das Deck zur Seite abfällt, nur der Drehkranz schaut heraus."""
    h, sx, _, rest = auflage(x, y, r * 1.2, unten, ohne)
    grad = float(np.degrees(np.arctan2(-sx, -1) if unten else np.arctan(sx)))
    if abs(x - M) < 1:
        grad = 180 if unten else 0
    g, d = np.radians(grad), min(rest, r * 0.45) + r * hoch
    x, z = x - d * np.sin(g), h + d * np.cos(g)
    with bau.kippen(x, z, grad):
        trommel(f'kragen{x:.0f}_{y:.0f}' + ('u' if unten else ''), x, y, z, [(r * kragen, -d - r * 0.55), (r * kragen, -r * 0.22), (r * (kragen - 0.14), -r * 0.10), (r * 1.24, -r * 0.10), (r * 1.22, -r * 0.5)], seiten=40, **{'art': DUNKEL, 'proj': False, **kw})
    (bauen or turmsockel)(x, y, z, r, tief=d + r * 0.6, grad=grad)
    return z


def blinddeckel(x, y, r, ecken=8, art=ROT, **kw):
    """Flacher Panzerdeckel mit Bolzen, liegt schräg auf dem Deck wie ein Sockel; verdeckt gemalte Luken, an denen kein Turm mehr sitzt."""
    h, sx, _, rest = auflage(x, y, r)
    grad = float(np.degrees(np.arctan(sx)))
    g, d = np.radians(grad), min(rest, r * 0.3) + r * 0.06
    x, z = x - d * np.sin(g), h + d * np.cos(g)
    n = f'blinddeckel{x:.0f}_{y:.0f}'
    with bau.kippen(x, z, grad):
        trommel(n, x, y, z, [(r, -d - r * 0.5), (r, -r * 0.08), (r * 0.94, 0)], seiten=ecken, **{'art': art, 'proj': False, 'fase': r * 0.03, **kw})
        trommel(n + 'm', x, y, z, [(r * 0.5, -0.5), (r * 0.5, r * 0.05), (r * 0.44, r * 0.09)], seiten=ecken, art=DUNKEL, proj=False)
        for k in range(ecken):
            q = 2 * np.pi * k / ecken
            trommel(f'{n}b{k}', x + r * 0.76 * np.sin(q), y + r * 0.76 * np.cos(q), z, [(r * 0.06, -0.4), (r * 0.06, r * 0.05), (r * 0.04, r * 0.07)], seiten=6, proj=False)


def _sockel(n, x, y, z, r, tief, **kw):
    trommel(n, x, y, z, [(r * 1.22, -tief), (r * 1.16, -7), (r * 1.02, -4), (r, -1), (r * 0.98, 0), (r * 0.70, 0), (r * 0.67, -1), (r * 0.67, -10), (0.5, -10)], seiten=40, fase=0.6, **kw)
    trommel(n + 'k', x, y, z - 10, [(r * 0.56, 0), (r * 0.56, 4), (r * 0.50, 4), (r * 0.50, 0.5)], seiten=32, proj=False, **kw)
    for k in range(24):
        q = 2 * np.pi * k / 24
        a, b = r * 0.555, r * 0.625
        leiste(f'{n}z{k}', (x + a * np.sin(q), y + a * np.cos(q), z - 7.5), (x + b * np.sin(q), y + b * np.cos(q), z - 7.5), r * 0.07, 4, art=DUNKEL, fase=0, **kw)
    trommel(n + 'a', x, y, z - 10, [(r * 0.24, 0), (r * 0.24, 3), (r * 0.17, 5), (0.5, 5)], seiten=8, proj=False, fase=0.5, **kw)
    trommel(n + 'g', x, y, z - 10, [(r * 0.40, 0), (r * 0.40, 0.8), (r * 0.33, 0.8), (r * 0.33, 0)], seiten=32, art=1.7, proj=False, deckel=(False, False), **kw)
    for k in range(12):
        q = 2 * np.pi * (k + 0.5) / 12
        trommel(f'{n}b{k}', x + r * 0.84 * np.sin(q), y + r * 0.84 * np.cos(q), z, [(r * 0.05, -0.5), (r * 0.05, 1.0), (r * 0.03, 1.4)], seiten=6, proj=False, **kw)


def flosse(name, x0, umriss, dicke, z0=0, neigung=0.0, art=ROT, fase=1.4, **kw):
    """Hochkant stehende Flosse oder Finne: Umriss in (y, z), an der Stelle x0; neigung kippt sie je Höhe nach außen (negatives x)."""
    c = np.mean(umriss, axis=0)
    re = lambda s, k: [(x0 + neigung * (z - z0) + s * dicke / 2 * k, y, z) for y, z in umriss]
    innen = [tuple(p) for p in np.add(c, np.multiply(np.subtract(umriss, c), 0.93))]
    seite = lambda s: [(x0 + neigung * (z - z0) + s * dicke / 2, y, z) for y, z in innen]
    schlauch(name, [seite(-1), re(-1, 0.25), re(1, 0.25), seite(1)], art=art, fase=fase, proj=False, **kw)


def fensterband(name, a, b, n, breit, hoch, art=2.2, **kw):
    """Reihe beleuchteter Fenster von a nach b (x, y, z) in einer dunklen Fassung."""
    A, B = np.array(a, float), np.array(b, float)
    leiste(name + '_f', A, B, hoch * 1.0, hoch * 1.9, art=DUNKEL, fase=0.2, **kw)
    d = (B - A) / np.linalg.norm(B - A)
    for k in range(n):
        c = A + (B - A) * (k + 0.5) / n
        leiste(f'{name}{k}', c - d * breit * 0.3, c + d * breit * 0.3, hoch * 1.25, hoch, art=art if k % 5 != 3 else DUNKEL, fase=0, **kw)


def gelaender(name, punkte, f, **kw):
    """Geländer (1,1 m) entlang der Punkte (x, y, z)."""
    m = meter(f)
    for k, (a, b) in enumerate(zip(punkte[:-1], punkte[1:])):
        A, B = np.array(a, float), np.array(b, float)
        for h in (0.55, 1.1):
            leiste(f'{name}h{k}{h}', A + [0, 0, m(h)], B + [0, 0, m(h)], m(0.07), m(0.07), art=DUNKEL, fase=0, **kw)
        n = max(1, round(np.linalg.norm(B - A) / m(2.0)))
        for i in range(n + 1):
            p = A + (B - A) * i / n
            leiste(f'{name}p{k}_{i}', p, p + [0, 0.01, m(1.1)], m(0.09), m(0.09), art=DUNKEL, fase=0, **kw)


def leiter(name, a, b, f, **kw):
    """Steigleiter von a nach b."""
    m = meter(f)
    A, B = np.array(a, float), np.array(b, float)
    d = (B - A) / np.linalg.norm(B - A)
    u = np.cross(d, [1.0, 0, 0] if abs(d[0]) < 0.9 else [0, 1.0, 0])
    u = np.cross(d, u / np.linalg.norm(u))
    for s in (-1, 1):
        leiste(f'{name}h{s}', A + u * s * m(0.28), B + u * s * m(0.28), m(0.08), m(0.08), art=DUNKEL, fase=0, **kw)
    n = max(2, round(np.linalg.norm(B - A) / m(0.45)))
    for i in range(n):
        p = A + (B - A) * (i + 0.5) / n
        leiste(f'{name}s{i}', p - u * m(0.28), p + u * m(0.28), m(0.06), m(0.06), art=DUNKEL, fase=0, **kw)


def luke(name, x, y, zf, f, laenge=2.4, breite=1.6, unten=False, **kw):
    """Einstiegsluke mit Rahmen, Griffrad und kleiner Lampe."""
    m = meter(f)
    r = -1 if unten else 1
    a, b = m(breite) / 2, m(laenge) / 2
    p = lambda k: [(x - a * k, y - b * k + 1), (x - a * k + 1, y - b * k), (x + a * k - 1, y - b * k), (x + a * k, y - b * k + 1), (x + a * k, y + b * k - 1), (x + a * k - 1, y + b * k), (x - a * k + 1, y + b * k), (x - a * k, y + b * k - 1)]
    o = dict(art=DUNKEL, proj=False, unten=unten, **kw)
    platte(name, p(1.35), zf, 1.4, 4, fase=0.4, **o)
    platte(name + 't', p(1.0), zf, 2.4, 3, fase=0.4, **o)
    trommel(name + 'r', x, y, zf(x, y) + (2.4 if r > 0 else -3.4), [(m(0.3), 0), (m(0.3), 1)], seiten=10, proj=False, **kw)
    leiste(name + 'l', (x - a * 0.5, y - b * 1.17, zf(x, y) + r * 1.7), (x + a * 0.5, y - b * 1.17, zf(x, y) + r * 1.7), 0.8, 0.8, art=1.9, fase=0, **kw)


def mast(name, x, y, z, h, f, **kw):
    """Antennenmast mit Querträgern."""
    r = meter(f)(0.14)
    leiste(name, (x, y, z), (x, y + 0.01, z + h), r * 2, r * 2, art=DUNKEL, fase=0.2, **kw)
    for k, (t, w) in enumerate(((0.45, 0.28), (0.68, 0.2), (0.86, 0.12))):
        leiste(f'{name}q{k}', (x - h * w, y, z + h * t), (x + h * w, y, z + h * t), r * 1.2, r * 1.2, art=DUNKEL, fase=0, **kw)
    leiste(name + 'l', (x, y, z + h), (x, y + 0.01, z + h + r * 2.5), r * 2.4, r * 2.4, art=2.0, fase=0, **kw)


def figur(px, py, boden, f, blick=0.0, arme='haengen', stab=False):
    """Stehender Mensch, 1,85 m mit Helm; blick in Grad (0 = nach vorn). arme: haengen, pult, winken. stab: Leuchtstäbe zum Einweisen."""
    m = meter(f)
    c, s = np.cos(np.radians(blick)), np.sin(np.radians(blick))
    T = lambda dx, dy, z: (px + m(dx * c - dy * s), py + m(dx * s + dy * c), boden + m(z))
    n = f'{px:.0f}_{py:.0f}'
    o = dict(spiegeln=False, proj=False)
    ende = dict(haengen=((0.30, 0.02, 1.12), (0.31, -0.08, 0.86)), pult=((0.29, -0.12, 1.12), (0.2, -0.42, 1.10)), winken=((0.52, -0.02, 1.42), (0.62, -0.06, 1.74)))[arme]
    for k in (-1, 1):
        for g, a, b, r1, r2 in (('schenkel', (0.10, 0, 0.92), (0.12, -0.02, 0.50), 0.095, 0.075), ('wade', (0.12, -0.02, 0.50), (0.13, 0.02, 0.06), 0.072, 0.055), ('stiefel', (0.13, 0.05, 0.05), (0.13, -0.18, 0.05), 0.055, 0.05),
                                ('ober', (0.22, 0, 1.44), ende[0], 0.066, 0.055), ('unter', ende[0], ende[1], 0.055, 0.045)):
            A, B = T(k * a[0], *a[1:]), T(k * b[0], *b[1:])
            drehteil(g + n, A, np.add(B, (0.001, 0.002, 0)), [(0, m(r1 * 0.7)), (0.08, m(r1)), (0.92, m(r2)), (1, m(r2 * 0.7))], seiten=8, art=STOFF, **o)
        if stab:
            a, b = ende[1], (ende[1][0] + 0.10, ende[1][1] - 0.04, ende[1][2] + 0.45)
            leiste('stab' + n, T(k * a[0], *a[1:]), T(k * b[0], *b[1:]), m(0.07), m(0.07), art=2.4, fase=0, spiegeln=False)
    schlauch('leib' + n, [[T(-w, -t, z), T(w, -t, z), T(w, t, z), T(-w, t, z)] for w, z, t in ((0.15, 0.90, 0.10), (0.15, 1.12, 0.10), (0.21, 1.38, 0.12), (0.12, 1.52, 0.08))], art=STOFF, fase=m(0.02), **o)
    schlauch('tornister' + n, [[T(-0.13, 0.10, z), T(0.13, 0.10, z), T(0.12, 0.22, z), T(-0.12, 0.22, z)] for z in (1.05, 1.46)], art=DUNKEL, fase=m(0.02), **o)
    kugel('helm' + n, T(0, 0, 1.68), m(0.145), HELL, 1.05, spiegeln=False)


# ---- Türme: eigene Modelle, die auf jeden Sockel passen ------------------------------------------------------------------------------
class Relief:
    """Baut aus einem Turmbild ein Modell: grobe Blöcke von Hand, darauf legen sich die erkannten Platten von selbst in der richtigen Höhe.

    Jeder Block weiß, zu welcher Gruppe er gehört (0 Fuß, 1 dreht sich, 2 hebt sich mit den Rohren).
    """

    def __init__(self, name, mitte, radius):
        self.b, self.mx, self.my, self.r = Blatt(name), mitte[0], mitte[1], radius
        self.liste = []

    def _maske(self, p):
        b = np.zeros((1024, 1024), np.uint8)
        cv2.fillPoly(b, [np.round(np.array(p, float)).astype(np.int32)], 1)
        return b

    def fuss(self, hoch=38, sektoren=()):
        """Fuß im Sockel, Drehkranz mit Bemalung; sektoren = [(Winkel, halbe Breite, Höhe, Lack ja/nein)], Winkel im Uhrzeigersinn ab vorn, werden gespiegelt."""
        x, y, r = self.mx, self.my, self.r
        GRUPPE[0] = 0
        trommel('fuss', x, y, 0, [(r * 0.40, -r * 0.24), (r * 0.49, -r * 0.20), (r * 0.49, -r * 0.03), (r * 0.55, 0), (r * 0.55, r * 0.02)], seiten=36, spiegeln=False, proj=False)
        GRUPPE[0] = 1
        trommel('kranz', x, y, 0, [(r * 0.56, 4), (r * 0.95, 8), (r, 15), (r, hoch * 0.8), (r * 0.97, hoch), (r * 0.80, hoch), (r * 0.78, hoch * 0.8), (1, hoch * 0.8)], seiten=56, spiegeln=False, voll=True, seite=0)
        self.liste.append((1, self._maske([(x + r * 0.97 * np.sin(q), y + r * 0.97 * np.cos(q)) for q in np.linspace(0, 6.283, 60)]), hoch, False))
        for k, (w, b, h, lack) in enumerate(sektoren):
            for s in ((1,) if w % 180 == 0 else (1, -1)):
                bog = np.radians(np.linspace(w - b, w + b, max(3, int(b / 3))))
                p = [(x + s * r * 0.80 * np.sin(q), y - r * 0.80 * np.cos(q)) for q in bog] + [(x + s * r * 1.02 * np.sin(q), y - r * 1.02 * np.cos(q)) for q in bog[::-1]]
                platte(f'sektor{k}{s}', p, lambda x_, y_: hoch, h, h + hoch * 0.5, art=ROT if lack else DUNKEL, voll=True, spiegeln=False, fase=2)
                self.liste.append((1, self._maske(p), hoch + h, True))

    def block(self, name, gruppe, umriss, z0, z1, einzug=5, spiegeln=True, fase=2.2, glatt=False, **kw):
        """Körper mit senkrechten, oben etwas eingezogenen Wänden. glatt: darauf keine Platten legen."""
        GRUPPE[0] = gruppe
        n, oben = len(umriss), bau._einzug(umriss, einzug)
        v = [(x, y, z0) for x, y in umriss] + [(x, y, z0 + (z1 - z0) * 0.6) for x, y in umriss] + [(x, y, z1) for x, y in oben]
        f = [list(range(n)), list(range(2 * n, 3 * n))] + [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i] for k in range(2) for i in range(n)]
        bau._objekt(name, v, f, DUNKEL, fase, spiegeln, voll=True, **kw)
        for q in (umriss, [(2 * M - x, y) for x, y in umriss]) if spiegeln else (umriss,):
            self.liste.append((gruppe, self._maske(q), z1, glatt))

    def rund(self, umriss, z, spiegeln=True):
        """Bereich, in dem ein rundes Teil oben liegt: keine Platten."""
        for q in (umriss, [(2 * M - x, y) for x, y in umriss]) if spiegeln else (umriss,):
            self.liste.append((9, self._maske(q), z, True))

    def platten(self, hoch=4.5, dicke=7, klein=420):
        oben = np.full((1024, 1024), -1, np.int32)
        zz = np.full((1024, 1024), -1e3)
        for k, (_, m, z, _) in enumerate(self.liste):
            w = (m > 0) & (z > zz)
            oben[w], zz[w] = k, z
        zahl = 0
        for i, p in enumerate(self.b.p):
            m = self._maske(p['poly'])
            for k in np.unique(oben[m > 0]):
                if k < 0 or self.liste[k][3]:
                    continue
                g, _, z, _ = self.liste[k]
                q = cv2.morphologyEx(((oben == k) & (m > 0)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
                ko, _ = cv2.findContours(q, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
                if not ko:
                    continue
                c = max(ko, key=cv2.contourArea)
                if cv2.contourArea(c) < klein:
                    continue
                u = [(float(x), float(y)) for x, y in cv2.approxPolyDP(c, 2.2, True)[:, 0].tolist()]
                if len(u) < 3:
                    continue
                GRUPPE[0] = g
                lack = p['lack'] > 0.45
                platte(f'relief{i}_{k}', u, lambda x, y, z=z: z, hoch * (1.35 if lack else 0.8 + 0.4 * (i % 3) / 2), dicke, art=ROT if lack else DUNKEL, voll=True, spiegeln=False, fase=1.6)
                zahl += 1
        GRUPPE[0] = 0
        return zahl


def zapfen(name, y, z, r, x0, x1, **kw):
    """Drehzapfen quer zum Turm, um den sich die Rohre heben."""
    drehteil(name, (x0, y, z), (x1, y + 0.01, z), [(0, r * 0.7), (0.06, r), (0.40, r), (0.42, r * 0.82), (0.58, r * 0.82), (0.60, r), (0.94, r), (1, r * 0.7)], seiten=24, proj=False, **kw)
