"""Bausteine, um aus einem Schiffsbild (Draufsicht, 1024 px) ein 3D-Modell in Blender zu bauen.

Alle Maße sind Bildpunkte: x und y wie im Bild, z ist die Höhe über der Schiffsmitte. 100 Bildpunkte = 1 Blender-Einheit,
der Bug zeigt nach +Y. Jedes Teil bekommt eine Art (rot, dunkel, glut); die Bemalung kommt aus dem Bild (Flächen, die nach
oben oder unten zeigen) oder ist berechnetes Metall (steile Flächen, Kanten).
"""
import math
import bpy
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

MITTE = 512
ROT, DUNKEL, GLUT = 1.0, 0.0, 2.0
STOFF, HELL, GLAS = 0.2, 0.4, 3.0  # Fliegeranzug, Helm, Kanzelglas (Glas wird ein eigenes Objekt)
BILDLICHT, GRUEN, BLAU, VIOLETT, KALT, TUERKIS, FENSTER = 5.0, 6.0, 7.0, 8.0, 9.0, 10.0, 11.0  # leuchtet in der Farbe des Bilds oder in fester Farbe (Turmwaffen)
GRUPPE = [0]  # 0: fester Teil, 1: dreht sich mit dem Turm, 2: hebt sich mit den Rohren, 3: dreht sich beim Feuern (backen.py trennt danach)
TEILE = []
LAEUFE = []  # Mündungen (Name, x, y, z, Radius) für schussbahn.py
PLAETZE = []  # Turmsockel (x, y, Oberkante, Radius[, Kippwinkel]) für schussbahn.py
KIPPEN = []  # Drehungen um die Längsachse, siehe kippen
LAGE = {}  # Teil → Funktion (x, y) → Stelle im Bild, wenn ein Teil nicht dort liegt, wo es gemalt ist
RINDE = {}  # gebogene Platten (teile.schmiege): Name → (Punktbaum, Richtungen der Oberseite); was davon abweicht, ist Schmalseite
FORM = []  # [(Namensanfänge, hin, her)]: gebaut wird in Bildpunkten, hin(x, y) verschiebt danach die Form, her(x, y) findet die Bemalung wieder
VERSATZ = [0.0]  # Mitte des Bilds minus 512: gebaut wird immer um x = 512
BILD = [1024, 1024]  # Breite und Höhe des Ausgangsbilds in Bildpunkten (Raptor: 1254 × 5016)
STEIGUNG = [0.7]  # so weit läuft das Bild an Seitenwänden mit der Höhe weiter (hohe Schiffe: kleiner)
UNTERBILD = [True]  # False (große Schiffe): dunkle Flächen, die nach unten zeigen, bekommen nie das Bild der Oberseite
SCHNEIDER = []


def welt(x, y, z):
    return Vector(((x - MITTE) / 100, (MITTE - y) / 100, z / 100))


def _flaeche_ccw(poly):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1])) / 2


def ebene(poly, zf):
    """Beste Ebene durch die Höhen zf(x, y) der Eckpunkte: gibt z(x, y) zurück."""
    p = np.array([[x, y, 1] for x, y in poly], float)
    z = np.array([zf(x, y) for x, y in poly], float)
    a, b, c = np.linalg.lstsq(p, z, rcond=None)[0]
    return lambda x, y: a * x + b * y + c


class kippen:
    """Was im with-Block gebaut wird, dreht sich um die Längsachse durch (x, z): 90 = Oberseite zeigt zur linken Bordwand hinaus, 180 = nach unten."""
    def __init__(self, x, z, grad):
        self.w = (x, z, math.cos(math.radians(grad)), math.sin(math.radians(grad))) if grad else None

    def __enter__(self):
        if self.w:
            KIPPEN.append(self.w)

    def __exit__(self, *_):
        if self.w:
            KIPPEN.pop()


def _objekt(name, verts, faces, art, fase, spiegeln, seite=None, proj=True, glatt=False, felder=None, duenn=False, leihe=None, rund=None, voll=False, bauch=True, bildlage=None, normale=None):
    """Legt das Teil an, spiegelt es bei Bedarf und bricht die Kanten (Fase mit eigenem Kantenmetall)."""
    for cx, cz, c, sn in reversed(KIPPEN):
        verts, proj = [(cx + (x - cx) * c - (z - cz) * sn, y, cz + (x - cx) * sn + (z - cz) * c) for x, y, z in verts], False
    for anfang, hin, her in FORM:
        if name.startswith(anfang):
            verts, bildlage = [(*hin(x, y), z) for x, y, z in verts], her
    for sp in ((False, True) if spiegeln else (False,)):
        vs = [(2 * MITTE - x if sp else x, y, z) for x, y, z in verts]
        me = bpy.data.meshes.new(name)
        me.from_pydata([welt(*v) for v in vs], [], [tuple(f) for f in faces])
        me.validate()
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.2), verts=bm.verts, edges=bm.edges)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if felder:  # große Flächen: Rand stehen lassen, Fuge, erhabenes Feld in der Mitte
            rand, fuge, tief = (v / 100 for v in felder)
            bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(16), verts=bm.verts, edges=bm.edges)
            gross = [f for f in bm.faces if f.calc_area() > 0.05]
            for dick, h in ((rand, 0.0), (fuge, -tief), (fuge, tief * 1.3)):
                bmesh.ops.inset_individual(bm, faces=gross, thickness=dick, depth=h, use_even_offset=True)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(name + ('_r' if sp else ''), me)
        bpy.context.scene.collection.objects.link(ob)
        if fase:
            m = ob.modifiers.new('fase', 'BEVEL')
            m.width, m.segments, m.limit_method, m.angle_limit = fase / 100, 2, 'ANGLE', math.radians(28)
            m.material, m.use_clamp_overlap = 1, True
        ob['art'], ob['proj'], ob['glatt'] = art, proj, glatt
        ob['seite'], ob['duenn'] = seite or 0.0, duenn
        ob['leihe'] = leihe or (0.0, 0.0)  # Bemalung von einer anderen Stelle des Bildes holen (Versatz in Bildpunkten, linke Hälfte)
        # rund=(Mitte x, Mitte z, letztes brauchbares y): das Bild läuft um den Umfang statt senkrecht nach unten; voll: Bemalung samt Lack übernehmen
        ob['rund'] = (2 * MITTE - rund[0] if sp else rund[0], rund[1], rund[2] if len(rund) > 2 else 1e4) if rund else (0.0, 0.0, 0.0)
        ob['voll'] = bool(voll or rund)
        ob['bauch'] = bauch  # False: Flächen, die nach unten zeigen, bekommen nicht das Bild von oben, sondern berechnetes Metall
        ob['gruppe'] = GRUPPE[0]
        ob['normale'] = (0.0, 0.0, 0.0) if normale is None else (normale[0] * (-1 if sp else 1), normale[1], normale[2])  # Hauptfläche einer Platte; alles andere daran ist Schmalseite
        ob['unterbild'] = bool(UNTERBILD[0] or art == ROT)
        if bildlage:
            LAGE[ob.name] = (lambda x, y, f=bildlage: (2 * MITTE - f(2 * MITTE - x, y)[0], f(2 * MITTE - x, y)[1])) if sp else bildlage
        TEILE.append(ob)


def _einzug(poly, n):
    """Umriss um n Punkte nach innen rücken (Gehrung, bei spitzen Ecken begrenzt)."""
    s = 1 if _flaeche_ccw(poly) > 0 else -1
    out = []
    for i, p in enumerate(poly):
        a, b = np.subtract(p, poly[i - 1]).astype(float), np.subtract(poly[(i + 1) % len(poly)], p).astype(float)
        a /= np.linalg.norm(a) or 1
        b /= np.linalg.norm(b) or 1
        na, nb = np.array([-a[1], a[0]]) * s, np.array([-b[1], b[0]]) * s
        m = na + nb
        k = min(1 / max(1 + float(na @ nb), 0.35), 1.6)
        out.append((p[0] + m[0] * k * n, p[1] + m[1] * k * n))
    return out


def platte(name, poly, zf, hoch=6, dicke=7, art=ROT, fase=1.3, kipp=None, schraeg=2.0, unten=False, spiegeln=True, **kw):
    """Ebene Panzerplatte über dem Umriss. kipp=(je Punkt in x, je Punkt in y) neigt sie zusätzlich."""
    e = ebene(poly, zf)
    cx, cy = np.mean(poly, axis=0)
    kx, ky = kipp or (0, 0)
    r = -1 if unten else 1
    top = [(x, y, e(x, y) + r * (hoch + kx * (x - cx) + ky * (y - cy))) for x, y in poly]
    innen = _einzug(poly, schraeg)
    bot = [(x, y, e(x, y) + r * (hoch - dicke + kx * (x - cx) + ky * (y - cy))) for x, y in innen]
    n = len(poly)
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    nn = np.array([e(0, 0) - e(1, 0) - r * kx, e(0, 1) - e(0, 0) + r * ky, 1.0])
    _objekt(name, top + bot, faces, art, fase, spiegeln, duenn=True, normale=nn / np.linalg.norm(nn), **kw)


def dach(name, rand, grat, zrand, auf, ab, art=ROT, fase=1.2, spiegeln=True, **kw):
    """Klinge oder Schuppe: Umriss auf Höhe zrand(x, y), oben ein Grat (x, y, Höhe), unten derselbe Grat mit -ab.

    auf/ab sind Faktoren für die Höhe des Grats nach oben und unten (ab=None: glatte Unterseite).
    """
    pts = [tuple(p) for p in rand]
    idx = {p: i for i, p in enumerate(pts)}
    kanten = [(i, (i + 1) % len(rand)) for i in range(len(rand))]
    h = {i: 0.0 for i in range(len(rand))}
    vor = None
    for x, y, g in grat:
        i = idx.get((x, y))
        if i is None:
            i = idx[(x, y)] = len(pts)
            pts.append((x, y))
        h[i] = g
        if vor is not None and vor != i:
            kanten.append((vor, i))
        vor = i
    co, _, tri, orig, _, _ = delaunay_2d_cdt([Vector(p) for p in pts], kanten, [list(range(len(rand)))], 1, 1e-5)
    n = len(co)
    hh = [h[o[0]] if o else 0.0 for o in orig]
    rim = {i for i in range(n) if orig[i] and orig[i][0] < len(rand) and hh[i] == 0}
    oben = [(c.x, c.y, zrand(c.x, c.y) + hh[i] * auf) for i, c in enumerate(co)]
    unten = [(c.x, c.y, zrand(c.x, c.y) - hh[i] * (ab or 0)) for i, c in enumerate(co)]
    m = {i: (i if i in rim else n + i) for i in range(n)}
    _objekt(name, oben + unten, [list(t) for t in tri] + [[m[i] for i in reversed(t)] for t in tri], art, fase, spiegeln, **kw)


def kissen(name, poly, zm, halb, rand=10, art=DUNKEL, fase=1.5, spiegeln=True, kante=0.25, **kw):
    """Flacher Körper: Umriss in der Mitte zm(x, y), oben und unten um halb(x, y) abgesetzt und eingerückt. kante: Dicke am Rand als Anteil; bei Flügeln größer, damit Platten am Rand aufliegen."""
    innen = _einzug(poly, rand)
    n = len(poly)
    v = [(x, y, zm(x, y) + halb(x, y) * kante) for x, y in poly] + [(x, y, zm(x, y) - halb(x, y) * kante) for x, y in poly]
    v += [(x, y, zm(x, y) + halb(x, y)) for x, y in innen] + [(x, y, zm(x, y) - halb(x, y)) for x, y in innen]
    f = [list(range(2 * n, 3 * n)), list(range(4 * n - 1, 3 * n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        f += [[i, j, 2 * n + j, 2 * n + i], [i, n + i, n + j, j], [n + i, 3 * n + i, 3 * n + j, n + j]]
    _objekt(name, v, f, art, fase, spiegeln, **kw)


def schlauch(name, ringe, art=DUNKEL, fase=1.2, spiegeln=True, deckel=(True, True), **kw):
    """Körper aus Querschnitten (jeder Ring gleich viele Punkte (x, y, z))."""
    n = len(ringe[0])
    v = [p for r in ringe for p in r]
    f = [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i] for k in range(len(ringe) - 1) for i in range(n)]
    if deckel[0]:
        f.append(list(range(n)))
    if deckel[1]:
        f.append(list(range((len(ringe) - 1) * n, len(ringe) * n)))
    _objekt(name, v, f, art, fase, spiegeln, **kw)


def achteck(cx, y, cz, hw, hh, flach=0.46, y_oben=None):
    """Achteckiger Ring quer zum Schiff; y_oben verschiebt die Oberkante (schräger Schnitt)."""
    p = [(-hw * flach, hh), (hw * flach, hh), (hw, hh * flach), (hw, -hh * flach), (hw * flach, -hh), (-hw * flach, -hh), (-hw, -hh * flach), (-hw, hh * flach)]
    yo = y if y_oben is None else y_oben
    return [(cx + a, y + (yo - y) * (b / hh + 1) / 2, cz + b) for a, b in p]


def drehteil(name, a, b, profil, seiten=20, art=DUNKEL, fase=0, **kw):
    """Rundes Teil auf der Achse a→b, profil = [(Anteil 0–1, Radius)]."""
    A, B = np.array(a, float), np.array(b, float)
    d = (B - A) / np.linalg.norm(B - A)
    u = np.cross(d, [0, 0, 1.0])
    u /= np.linalg.norm(u)
    w = np.cross(u, d)
    ringe = [[tuple(A + (B - A) * t + r * (math.cos(q) * u + math.sin(q) * w)) for q in np.linspace(0, 2 * math.pi, seiten, endpoint=False)] for t, r in profil]
    schlauch(name, ringe, art=art, fase=fase, glatt=True, **kw)


def feder(name, a, b, r, dick, windungen, art=DUNKEL, **kw):
    """Schraubenfeder von a nach b."""
    A, B = np.array(a, float), np.array(b, float)
    d = (B - A) / np.linalg.norm(B - A)
    u = np.cross(d, [0, 0, 1.0])
    u /= np.linalg.norm(u)
    w = np.cross(u, d)
    ringe, n = [], windungen * 16
    for i in range(n + 1):
        q = 2 * math.pi * i / 16
        rad = math.cos(q) * u + math.sin(q) * w
        c = A + (B - A) * i / n + rad * r
        ringe.append([tuple(c + dick * (math.cos(s) * rad + math.sin(s) * d)) for s in np.linspace(0, 2 * math.pi, 8, endpoint=False)])
    schlauch(name, ringe, art=art, fase=0, glatt=True, **kw)


def aussparung(ziel, ringe):
    """Schneidet einen Hohlraum (Querschnitte wie bei schlauch) aus dem zuletzt gebauten Teil ziel, z. B. die Cockpitwanne."""
    vorher = len(TEILE)
    schlauch('schneider', ringe, fase=0, spiegeln=False)
    s = TEILE.pop()
    assert len(TEILE) == vorher
    SCHNEIDER.append(s)
    ob = next(o for o in reversed(TEILE) if o.name.startswith(ziel))
    m = ob.modifiers.new('aussparung', 'BOOLEAN')
    m.operation, m.object, m.solver = 'DIFFERENCE', s, 'EXACT'
    ob.modifiers.move(len(ob.modifiers) - 1, 0)


def leiste(name, a, b, breit, hoch, art=ROT, fase=0.35, **kw):
    """Gerade Strebe mit rechteckigem Querschnitt von a nach b (Rahmen, Griffe)."""
    A, B = np.array(a, float), np.array(b, float)
    d = (B - A) / np.linalg.norm(B - A)
    u = np.cross(d, [0, 0, 1.0] if abs(d[2]) < 0.9 else [0, 1.0, 0])
    u /= np.linalg.norm(u)
    w = np.cross(u, d)
    ring = lambda c: [tuple(c + u * x * breit / 2 + w * y * hoch / 2) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    schlauch(name, [ring(A - d * breit * 0.3), ring(B + d * breit * 0.3)], art=art, fase=fase, proj=False, **kw)


def kugel(name, c, r, art=DUNKEL, lang=1.0, **kw):
    """Kugel (Helm, Gelenk); lang streckt sie in Flugrichtung."""
    q = np.linspace(0.06, math.pi - 0.06, 9)
    drehteil(name, (c[0], c[1] + r * lang, c[2]), (c[0], c[1] - r * lang, c[2]), [((1 - math.cos(k)) / 2, r * math.sin(k)) for k in q], seiten=16, art=art, proj=False, **kw)


def scheiben(name, flaechen):
    """Kanzelglas: einzelne Flächen aus je drei oder vier Punkten, ohne Dicke."""
    v = [p for f in flaechen for p in f]
    n, idx = 0, []
    for f in flaechen:
        idx.append(list(range(n, n + len(f))))
        n += len(f)
    _objekt(name, v, idx, GLAS, 0, False, proj=False)


def fertig(name):
    """Alle Teile ausrechnen, Bildlage und Art an die Flächen schreiben und zu einem Schiff verbinden."""
    import schwebt
    fest = schwebt.andruecken(TEILE)  # nichts darf in der Luft hängen
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    glas = [ob for ob in TEILE if ob['art'] == GLAS]
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('bild')
    fa, fp = bm.faces.layers.float.new('art'), bm.faces.layers.float.new('proj')
    fg = bm.faces.layers.int.new('gruppe')
    zahl = 0
    for ob in TEILE:
        if ob in glas:
            continue
        lage = LAGE.get(ob.name)
        me = ob.evaluated_get(dg).to_mesh()
        me.transform(ob.matrix_world)
        n0 = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[n0:]:
            nz, kante = f.normal.z, f.material_index == 1
            f.material_index = 1 if kante else 0
            f[fa] = ob['art']
            f[fg] = ob['gruppe']
            steil = abs(nz) < 0.42
            f[fp] = 0.0 if (steil and not ob['seite']) or not ob['proj'] else 1.0
            if ob.name in RINDE:
                baum, dort = RINDE[ob.name]
                if f.normal.dot(dort[baum.find(f.calc_center_median())[1]]) < 0.6:
                    f[fp] = -1.0
            elif ob['duenn'] and abs(nz) < 0.5 and (not ob['normale'][2] or abs(f.normal.dot(Vector(ob['normale']))) < 0.9):
                f[fp] = -1.0  # Schmalseite einer Platte: rohes, dunkles Metall statt Lack
            f.smooth = bool(ob['glatt'])
            if not ob['bauch'] and nz < 0.1 or not ob['unterbild'] and nz < -0.3:
                f[fp] = 0.0
            if ob['voll'] and f[fp] > 0:
                f[fp] = 2.0
            if ob['rund'][2]:
                rx, rz, ry = ob['rund']
                lx, ly = ob['leihe']
                lx = -lx if rx > MITTE else lx
                f[fp] = 2.0 if abs(f.normal.y) < 0.9 and ob['proj'] else 0.0
                for l in f.loops:
                    x, y, z = l.vert.co.x * 100 + MITTE - rx, MITTE - l.vert.co.y * 100, l.vert.co.z * 100 - rz
                    q = math.atan2(x, z)
                    q = q if abs(q) <= math.pi / 2 else math.copysign(math.pi - abs(q), q)
                    l[uv].uv = ((rx + lx + math.hypot(x, z) * 0.93 * q / (math.pi / 2) + VERSATZ[0]) / BILD[0], 1 - (min(y, ry) + ly) / BILD[1])
                continue
            lx, ly = ob['leihe']
            lx = -lx if f.calc_center_median().x > 0 else lx
            for l in f.loops:
                x, y, z = l.vert.co.x * 100 + MITTE, MITTE - l.vert.co.y * 100, l.vert.co.z * 100
                if steil and ob['seite']:  # Seitenwand: statt nach außen läuft das Bild mit der Höhe weiter
                    s = -1 if x < MITTE else 1
                    x = MITTE + s * (ob['seite'] + z * STEIGUNG[0])
                if lage:
                    x, y = lage(x, y)
                l[uv].uv = ((x + lx + VERSATZ[0]) / BILD[0], 1 - (y + ly) / BILD[1])
        zahl += len(bm.faces) - n0
        ob.evaluated_get(dg).to_mesh_clear()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for ob in TEILE + SCHNEIDER:
        if ob not in glas:
            bpy.data.objects.remove(ob)
    for merk in (TEILE, SCHNEIDER, LAEUFE, PLAETZE, LAGE, FORM, RINDE):
        merk.clear()
    UNTERBILD[0], STEIGUNG[0], VERSATZ[0], BILD[:] = True, 0.7, 0.0, [1024, 1024]
    schiff = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(schiff)
    import haut
    for ob in glas:
        ob.name = f'{name}_glas'
        ob.parent = schiff
        ob.data.materials.append(haut.glas())
    print(f'{name}: {zahl} Flächen, {len(me.vertices)} Punkte, {fest} lose Teile angedrückt')
    return schiff
