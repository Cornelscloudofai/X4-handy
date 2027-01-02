"""Formen für den Hangar: sammelt Flächen je Oberfläche und macht daraus Blender-Netze. Alle Maße in Metern (x rechts, y zum Tor, z hoch)."""
import numpy as np

KACHEL = {'wand': 8.0, 'boden': 10.0, 'lack': 6.0, 'fels': 14.0, 'metall': 5.0}


def dreh(x=0, y=0, z=0):
    """Drehmatrix, Winkel in Grad, Reihenfolge x, y, z."""
    a, b, c = np.radians([x, y, z])
    X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    Q = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return Q @ Y @ X


class Bau:
    def __init__(self):
        self.t = {}

    def _topf(self, stoff, gross):
        return self.t.setdefault((stoff, gross), dict(v=[], f=[], uv=[], ton=[], glatt=[], n=0))

    def netz(self, stoff, v, f, ton=1.0, gross=False, glatt=False, uv=None, skala=1.0, voll=False):
        """Ecken (n×3), Flächen (Listen von Nummern), Farbton (Zahl oder rgb), uv je Flächenecke oder aus der Lage berechnet."""
        v = np.asarray(v, float)
        if voll:  # geschlossener Körper: Außenseiten nach außen drehen (Vorzeichen des Rauminhalts)
            d = [(q[0], q[k], q[k + 1]) for q in f for k in range(1, len(q) - 1)]; a, b, c = (v[[x[k] for x in d]] - v.mean(0) for k in range(3))
            if np.einsum('ij,ij', a, np.stack([b[:, 1] * c[:, 2] - b[:, 2] * c[:, 1], b[:, 2] * c[:, 0] - b[:, 0] * c[:, 2], b[:, 0] * c[:, 1] - b[:, 1] * c[:, 0]], 1)) < 0:
                f = [list(q)[::-1] for q in f]; uv = [np.asarray(u)[::-1] for u in uv] if uv is not None else None; ton = [np.asarray(x)[::-1] for x in ton] if np.ndim(ton) > 1 else ton
        p = self._topf(stoff, gross)
        ton = np.broadcast_to(np.asarray(ton, float), 3) if np.ndim(ton) < 2 else np.asarray(ton)
        K = KACHEL.get(stoff, 5.0) * skala
        for i, q in enumerate(f):
            if uv is not None:
                u = uv[i]
            else:
                e = v[list(q)]; (ax, ay, az), (bx, by, bz) = (e[1] - e[0]).tolist(), (e[2] - e[0]).tolist()
                x, y, z = abs(ay * bz - az * by), abs(az * bx - ax * bz), abs(ax * by - ay * bx)
                u = e[:, :2] / K if z >= x and z >= y else e[:, 1:] / K if x >= y else e[:, ::2] / K
            p['f'].append([k + p['n'] for k in q]); p['uv'].append(u); p['ton'].append(ton); p['glatt'].append(glatt)
        p['v'].append(v); p['n'] += len(v)

    def kasten(self, stoff, mitte, gr, fase=0.06, R=None, **kw):
        """Quader mit gebrochenen Kanten."""
        h = np.asarray(gr, float) / 2; c = min(fase, h.min() * 0.45)
        if fase <= 0:  # schlichter Quader für alles Ferne: ein Viertel der Dreiecke
            v = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * h; v = v if R is None else v @ np.asarray(R).T
            self.netz(stoff, v + np.asarray(mitte, float), [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], **kw); return
        if self.ECKEN is None: Bau.ECKEN, Bau.SEITEN = self._quader()
        v = self.ECKEN[0] * h - self.ECKEN[1] * c
        if R is not None: v = v @ np.asarray(R).T
        self.netz(stoff, v + np.asarray(mitte, float), self.SEITEN, **kw)

    ECKEN = SEITEN = None

    @staticmethod
    def _quader():
        """Ecken und Flächen des Einheitsquaders mit gebrochenen Kanten, einmal bestimmt."""
        h, c = np.ones(3), 0.25
        v, idx, zug = [], {}, []
        for s in np.ndindex(2, 2, 2):
            z = np.array(s) * 2 - 1
            for a in range(3):  # Ecke der Fläche mit Achse a
                q = h - c; q[a] = h[a]; w = np.ones(3); w[a] = 0
                idx[(s, a)] = len(v); v.append(z * q); zug.append((z, z * w))
        f = []
        def dazu(l):
            e = np.array([v[k] for k in l]); n = np.cross(e[1] - e[0], e[2] - e[0])
            f.append(l if np.dot(n, e.mean(0)) > 0 else l[::-1])
        for a in range(3):
            b, d = [k for k in range(3) if k != a]
            for z in (0, 1):
                l = []
                for i, j in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    s = [0, 0, 0]; s[a], s[b], s[d] = z, i, j; l.append(idx[(tuple(s), a)])
                dazu(l)
            for i, j in np.ndindex(2, 2):  # Kante entlang a
                s0, s1 = [0] * 3, [0] * 3
                s0[a], s1[a] = 0, 1; s0[b] = s1[b] = i; s0[d] = s1[d] = j
                dazu([idx[(tuple(s0), b)], idx[(tuple(s1), b)], idx[(tuple(s1), d)], idx[(tuple(s0), d)]])
        for s in np.ndindex(2, 2, 2):
            dazu([idx[(s, 0)], idx[(s, 1)], idx[(s, 2)]])
        return np.array(zug, float).transpose(1, 0, 2), f

    def schlauch(self, stoff, ringe, deckel=True, zu=True, uvlang=False, rund=False, **kw):
        """Verbindet gleich lange Punktringe; zu = Ring geschlossen."""
        ringe = [np.asarray(r, float) for r in ringe]; m = len(ringe[0]); v = np.concatenate(ringe); f = []; uv = [] if uvlang else None
        K = KACHEL.get(stoff, 5.0) * kw.get('skala', 1.0)
        lang = np.concatenate([[0], np.cumsum([np.linalg.norm(b.mean(0) - a.mean(0)) for a, b in zip(ringe, ringe[1:])])]) / K
        um = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(ringe[0], -1, 0) - ringe[0], axis=1))]) / K
        for i in range(len(ringe) - 1):
            for j in range(m if zu else m - 1):
                k = (j + 1) % m
                f.append([i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j])
                if uvlang: uv.append(np.array([[um[j], lang[i]], [um[j + 1], lang[i]], [um[j + 1], lang[i + 1]], [um[j], lang[i + 1]]]))
        if deckel and zu:
            f += [list(range(m))[::-1], [(len(ringe) - 1) * m + j for j in range(m)]]
            if uvlang: uv += [ringe[0][::-1, :2] / K, ringe[-1][:, :2] / K]
        self.netz(stoff, v, f, uv=uv, voll=zu and (deckel or rund), **kw)

    def rohr(self, stoff, punkte, r, n=10, glatt=True, **kw):
        p = np.asarray(punkte, float); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
        u = np.cross(t[0], [0.31, 0.17, 0.93]); u /= np.linalg.norm(u); ringe = []
        r = np.broadcast_to(r, len(p))
        for q, d, rr in zip(p, t, r):
            u = u - d * np.dot(u, d); u /= np.linalg.norm(u); w = np.cross(d, u)
            a = np.linspace(0, 2 * np.pi, n, endpoint=False)
            ringe.append(q + rr * (np.outer(np.cos(a), u) + np.outer(np.sin(a), w)))
        self.schlauch(stoff, ringe, glatt=glatt, uvlang=True, **kw)

    def saeule(self, stoff, mitte, r, h, n=24, R=None, fase=0.05, glatt=False, **kw):
        """Stehende Scheibe oder Säule mit gebrochener Kante (r: Zahl oder (unten, oben)); mitte = Mitte der Unterseite."""
        r0, r1 = (r, r) if np.ndim(r) == 0 else r
        a = np.linspace(0, 2 * np.pi, n, endpoint=False); k = np.stack([np.cos(a), np.sin(a), 0 * a], 1)
        ringe = [k * (r0 - fase), k * r0 + [0, 0, fase], k * r1 + [0, 0, h - fase], k * (r1 - fase) + [0, 0, h]]
        if R is not None: ringe = [q @ np.asarray(R).T for q in ringe]
        self.schlauch(stoff, [q + np.asarray(mitte, float) for q in ringe], glatt=glatt, **kw)

    def ring(self, stoff, mitte, innen, aussen, h, n=64, von=0, bis=360, R=None, fase=0.05, **kw):
        """Flacher Ring oder Ringstück."""
        voll = bis - von >= 360; a = np.radians(np.linspace(von, bis, n, endpoint=not voll)); ringe = []
        for w in a:
            k = np.array([np.cos(w), np.sin(w), 0])
            ringe.append(np.array([k * innen, k * aussen, k * aussen + [0, 0, h - fase], k * (aussen - fase) + [0, 0, h], k * (innen + fase) + [0, 0, h], k * innen + [0, 0, h - fase]]))
        if R is not None: ringe = [q @ np.asarray(R).T for q in ringe]
        ringe = [q + np.asarray(mitte, float) for q in ringe]
        self.schlauch(stoff, ringe + ([ringe[0]] if voll else []), deckel=not voll, rund=voll, **kw)

    def platte(self, stoff, umriss, dicke, lage=(0, 0, 0), R=None, fase=0.08, **kw):
        """Ausgestanzte Platte: umriss in x/y gegen den Uhrzeiger, dicke nach z; R und lage setzen sie in den Raum."""
        p = np.asarray(umriss, float)
        if np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]) < 0: p = p[::-1]
        d = np.roll(p, -1, 0) - p; d /= np.linalg.norm(d, axis=1, keepdims=True); nn = np.stack([d[:, 1], -d[:, 0]], 1)
        m = nn + np.roll(nn, 1, 0); m /= np.maximum((m * m).sum(1, keepdims=True) / 2, 0.3)
        e = p - m * fase; z = lambda q, h: np.column_stack([q, np.full(len(q), h)])
        ringe = [z(p, 0), z(p, dicke - fase), z(e, dicke)]
        R = np.eye(3) if R is None else np.asarray(R)
        self.schlauch(stoff, [q @ R.T + np.asarray(lage, float) for q in ringe], **kw)

    def flaeche(self, stoff, P, **kw):
        """Gitterfläche aus einem Feld (i, j, 3)."""
        a, b = P.shape[:2]; v = P.reshape(-1, 3)
        self.netz(stoff, v, [[i * b + j, i * b + j + 1, (i + 1) * b + j + 1, (i + 1) * b + j] for i in range(a - 1) for j in range(b - 1)], **kw)

    def netze(self):
        """Fertige Blender-Objekte; Attribut „ton“ färbt, uv-Ebene „kachel“ legt die Oberfläche."""
        import bpy
        aus = []
        for (stoff, gross), p in self.t.items():
            m = bpy.data.meshes.new(f'{stoff}{"-gross" if gross else ""}')
            m.from_pydata(np.concatenate(p['v']).tolist(), [], p['f'])
            uv = m.uv_layers.new(name='kachel'); uv.data.foreach_set('uv', np.concatenate([np.asarray(u, float).reshape(-1, 2) for u in p['uv']]).ravel())
            zahl = [len(f) for f in p['f']]
            ton = np.concatenate([np.repeat(np.asarray(t, float).reshape(-1, 3), z, 0) if np.size(t) == 3 else np.asarray(t) for t, z in zip(p['ton'], zahl)])
            c = m.color_attributes.new('ton', 'FLOAT_COLOR', 'CORNER'); c.data.foreach_set('color', np.column_stack([ton, np.ones(len(ton))]).ravel())
            m.polygons.foreach_set('use_smooth', p['glatt'])
            m.update()
            o = bpy.data.objects.new(m.name, m); o['stoff'], o['gross'] = stoff, gross
            bpy.context.scene.collection.objects.link(o); aus.append(o)
        return aus


def kurve(punkte, n):
    """Glatte Kurve durch die Punkte, n gleich weit entfernte Stützstellen."""
    p = np.asarray(punkte, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); aus = []
    for i in range(1, len(q) - 2):
        for t in np.linspace(0, 1, 24, endpoint=False):
            aus.append(0.5 * (2 * q[i] + (q[i + 1] - q[i - 1]) * t + (2 * q[i - 1] - 5 * q[i] + 4 * q[i + 1] - q[i + 2]) * t ** 2 + (3 * q[i] - q[i - 1] - 3 * q[i + 1] + q[i + 2]) * t ** 3))
    aus = np.array(aus + [p[-1]]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(aus, axis=0), axis=1))])
    w = np.linspace(0, s[-1], n)
    return np.stack([np.interp(w, s, aus[:, k]) for k in range(p.shape[1])], 1)
