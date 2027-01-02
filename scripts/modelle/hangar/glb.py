"""GLB-Dateien mit reinem numpy lesen, auch die platzsparend gespeicherten (ganze Zahlen, verschachtelte Felder)."""
import json
import struct
import numpy as np

ART = {5120: '<i1', 5121: '<u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
TEILER = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}


def lies(pfad):
    """(Teile, Bilder): Teile mit name, knoten, lage, normale, uv, ecken in glTF-Achsen (y oben); Bilder {Name: (Endung, Bytes)}"""
    d = open(pfad, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); start = 28 + n
    def feld(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(ART[a['componentType']]); b = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; w = t.itemsize * b; s = v.get('byteStride') or w; o = start + v.get('byteOffset', 0) + a.get('byteOffset', 0)
        r = np.lib.stride_tricks.as_strided(np.frombuffer(d, np.uint8, (a['count'] - 1) * s + w, o), (a['count'], w), (s, 1)).copy().view(t).reshape(-1, b)
        return np.maximum(r / TEILER[a['componentType']], -1) if a.get('normalized') else r
    knoten, eltern = j['nodes'], {k: i for i, q in enumerate(j['nodes']) for k in q.get('children', [])}
    def lage(i):  # Verschiebung und Maßstab über alle Eltern (Drehungen kommen in unseren Dateien nicht vor)
        q = knoten[i]; assert not any(abs(x) > 1e-6 for x in q.get('rotation', [0, 0, 0, 1])[:3]) and 'matrix' not in q, 'Drehung im Knoten'
        t, s = np.array(q.get('translation', (0, 0, 0)), float), np.array(q.get('scale', (1, 1, 1)), float)
        if i in eltern: t0, s0 = lage(eltern[i]); return t0 + s0 * t, s0 * s
        return t, s
    teile = []
    for i, q in enumerate(knoten):
        if 'mesh' not in q: continue
        t, s = lage(i)
        for p in j['meshes'][q['mesh']]['primitives']:
            a = p['attributes']; teile.append(dict(name=j['meshes'][q['mesh']]['name'], knoten=q.get('name', ''), nr=i, ort=t, mass=s, roh=feld(a['POSITION']) * 1.0, normale=feld(a['NORMAL']) * 1.0, uv=feld(a['TEXCOORD_0']) * 1.0 if 'TEXCOORD_0' in a else None, ecken=feld(p['indices']).reshape(-1).astype(np.uint32)))
            teile[-1]['lage'] = teile[-1]['roh'] * s + t
    bilder = {}
    for b in j.get('images', []): v = j['bufferViews'][b['bufferView']]; o = start + v.get('byteOffset', 0); bilder[b['name']] = (b['mimeType'].split('/')[1].replace('jpeg', 'jpg'), d[o:o + v['byteLength']])
    return teile, bilder
