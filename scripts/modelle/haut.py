"""Werkstoffe für die Schiffsmodelle: Bemalung aus dem Bild, ergänzt um berechneten Lack, Stahl und blanke Kanten."""
import json
import os
import bpy


# je Werkstoff die Anschlüsse, die backen.py einzeln in Bilder schreibt
SOCKEL = {}
GROSS = False  # Schiffe ab L: auch der Lack zeigt Blechstöße, damit Flächen aus der Nähe nicht leer wirken
FEIN = 1.0  # große Schiffe: Bleche und Flecken im Verhältnis kleiner (Schiffsdatei setzt den Wert)


class Netz:
    """Kurzschreibweise für Blenders Knotennetze."""

    def __init__(self, mat):
        mat.use_nodes = True
        self.t = mat.node_tree
        self.t.nodes.clear()

    def n(self, art, ein=None, **opt):
        k = self.t.nodes.new(art)
        for a, b in opt.items():
            setattr(k, a, b)
        for a, b in (ein or {}).items():
            s = k.inputs[a]
            if isinstance(b, bpy.types.NodeSocket):
                self.t.links.new(b, s)
            else:
                s.default_value = b
        return k

    def rechne(self, op, a, b=0.0):
        return self.n('ShaderNodeMath', {0: a, 1: b, 2: 0.25 if op == 'MULTIPLY_ADD' else 0.0}, operation=op).outputs[0]

    def misch(self, f, a, b, art='MIX'):
        k = self.n('ShaderNodeMix', data_type='RGBA', blend_type=art)
        for s, w in ((k.inputs[0], f), (k.inputs[6], a), (k.inputs[7], b)):
            if isinstance(w, bpy.types.NodeSocket):
                self.t.links.new(w, s)
            else:
                s.default_value = w
        return k.outputs[2]

    def bereich(self, x, a, b, c=0.0, d=1.0):
        return self.n('ShaderNodeMapRange', {0: x, 1: a, 2: b, 3: c, 4: d}, interpolation_type='SMOOTHSTEP').outputs[0]


def werkstoffe(ordner, glut_staerke=1.5):
    farben = json.load(open(f'{ordner}/farben.json')) if os.path.exists(f'{ordner}/farben.json') else None
    return [_haut(ordner, glut_staerke, farben), _kante(farben)]


def _rauschen(q, pos, mass, tiefe=6, rau=0.6):
    return q.n('ShaderNodeTexNoise', {'Vector': pos, 'Scale': mass * FEIN, 'Detail': tiefe, 'Roughness': rau}).outputs['Fac']


def _haut(ordner, staerke, farben=None):
    m = bpy.data.materials.new('haut')
    q = Netz(m)
    uv = q.n('ShaderNodeUVMap', uv_map='bild').outputs[0]
    def bild(name, farbe=False):
        im = bpy.data.images.load(f'{ordner}/{name}.png', check_existing=True)
        im.colorspace_settings.name = 'sRGB' if farbe else 'Non-Color'
        return q.n('ShaderNodeTexImage', {0: uv}, image=im, interpolation='Cubic', extension='EXTEND').outputs[0]
    art = q.n('ShaderNodeAttribute', attribute_name='art').outputs['Fac']
    proj = q.n('ShaderNodeAttribute', attribute_name='proj').outputs['Fac']
    pos = q.n('ShaderNodeTexCoord').outputs['Object']
    fein, grob, korn = _rauschen(q, pos, 9), _rauschen(q, pos, 1.7, 4), _rauschen(q, pos, 55, 3, 0.7)
    rot = q.rechne('MULTIPLY', q.rechne('GREATER_THAN', art, 0.5), q.rechne('LESS_THAN', art, 1.5))
    glueht = q.rechne('GREATER_THAN', art, 1.5)
    bildlicht = q.rechne('GREATER_THAN', art, 4.5)  # leuchtet in der Farbe des Bilds (Turmwaffen)

    # berechneter Lack (Rostrot, fleckig, mit Kratzern) und Stahl (fast schwarz)
    lack = q.misch(q.bereich(grob, 0.35, 0.68), (0.13, 0.026, 0.010, 1), (0.31, 0.066, 0.017, 1))
    lack = q.misch(q.bereich(fein, 0.56, 0.72), lack, (0.075, 0.022, 0.012, 1))
    lack = q.misch(q.bereich(korn, 0.66, 0.74), lack, (0.36, 0.19, 0.09, 1))
    if farben:  # Farbe der Seitenflächen aus der Umgebung im Bild
        grund = q.misch(0.5, bild('ton_lack', True), (*farben['lack'], 1)) if GROSS else bild('ton_lack', True)
        lack = q.misch(1.0, grund, q.misch(q.bereich(grob, 0.35, 0.68), (0.62, 0.60, 0.60, 1), (1.05, 1.05, 1.05, 1)), 'MULTIPLY')
        lack = q.misch(q.bereich(fein, 0.60, 0.74, 0, 0.7), lack, (0.05, 0.022, 0.014, 1))
        lack = q.misch(q.bereich(korn, 0.68, 0.76, 0, 0.6), lack, (*farben['hell'], 1))
    if GROSS:  # große Flächen: ruhiger Stahl, sonst sieht er aus der Nähe wie Gestein aus
        stahl = q.misch(q.bereich(fein, 0.25, 0.85), (0.020, 0.019, 0.020, 1), (0.036, 0.033, 0.032, 1))
    else:
        stahl = q.misch(q.bereich(fein, 0.35, 0.7), (0.012, 0.0115, 0.012, 1), (0.045, 0.04, 0.038, 1))
    stahl = q.misch(q.bereich(grob, 0.52, 0.74, 0, 0.25 if GROSS else 0.6), stahl, (0.06, 0.028, 0.013, 1))
    stahl = q.misch(q.bereich(korn, 0.68, 0.78, 0, 0.35 if GROSS else 1), stahl, (0.2, 0.15, 0.1, 1))
    # Blechstöße: Zellen mit geraden Kanten, daraus dunkle Fugen und leicht verschiedene Bleche
    zelle = q.n('ShaderNodeTexVoronoi', {'Vector': pos, 'Scale': 2.6 * FEIN, 'Randomness': 0.3}, distance='CHEBYCHEV')
    zelle2 = q.n('ShaderNodeTexVoronoi', {'Vector': pos, 'Scale': 2.6 * FEIN, 'Randomness': 0.3}, distance='CHEBYCHEV', feature='F2')
    fuge = q.bereich(q.rechne('SUBTRACT', zelle2.outputs['Distance'], zelle.outputs['Distance']), 0.02, 0.055)
    ton = q.n('ShaderNodeSeparateColor', {0: zelle.outputs['Color']}).outputs[0]
    if GROSS:  # Schiffbau: Plattengänge längs zum Rumpf, versetzt wie Ziegel, statt unregelmäßiger Zellen
        g = q.n('ShaderNodeSeparateXYZ', {0: pos})
        lage = q.n('ShaderNodeCombineXYZ', {0: g.outputs[1], 1: q.rechne('SUBTRACT', g.outputs[2], q.rechne('MULTIPLY', q.rechne('ABSOLUTE', g.outputs[0]), 0.6))}).outputs[0]
        ziegel = q.n('ShaderNodeTexBrick', {'Vector': lage, 'Color1': (0, 0, 0, 1), 'Color2': (1, 1, 1, 1), 'Mortar': (0.5, 0.5, 0.5, 1), 'Scale': FEIN / 3.4, 'Mortar Size': 0.0024, 'Mortar Smooth': 0.3, 'Bias': 0.0, 'Brick Width': 0.44, 'Row Height': 0.125}, offset=0.37, squash=0.62, squash_frequency=3)
        fuge, ton = q.rechne('SUBTRACT', 1.0, ziegel.outputs['Fac']), q.n('ShaderNodeSeparateColor', {0: ziegel.outputs['Color']}).outputs[0]
    stahl = q.misch(1.0, stahl, q.misch(ton, (0.55, 0.55, 0.55, 1), (1.7, 1.6, 1.5, 1)), 'MULTIPLY')
    stahl = q.misch(fuge, (0.004, 0.004, 0.004, 1), stahl)
    if farben:
        stahl = q.misch(0.55, stahl, q.misch(1.0, bild('ton_metall', True), q.misch(q.bereich(fein, 0.35, 0.7), (0.8, 0.8, 0.8, 1) if GROSS else (0.5, 0.5, 0.5, 1), (1.05, 1.05, 1.05, 1) if GROSS else (1.2, 1.2, 1.2, 1)), 'MULTIPLY'))
        stahl = q.misch(fuge, (0.005, 0.005, 0.005, 1), stahl)
    if GROSS:
        blech = q.misch(ton, (0.84, 0.84, 0.84, 1), (1.12, 1.10, 1.08, 1))
        lack = q.misch(1.0, lack, blech, 'MULTIPLY')
        lack = q.misch(q.rechne('ADD', q.rechne('MULTIPLY', fuge, 0.7), 0.3), (0.045, 0.014, 0.009, 1), lack)
    frei = q.misch(rot, stahl, lack)
    stoff = q.rechne('MULTIPLY', q.rechne('GREATER_THAN', art, 0.1), q.rechne('LESS_THAN', art, 0.45))  # Anzug und Helm
    tuch = q.misch(q.rechne('GREATER_THAN', art, 0.3), (0.10, 0.062, 0.032, 1), (0.42, 0.36, 0.28, 1))
    frei = q.misch(stoff, frei, q.misch(q.bereich(korn, 0.4, 0.7, 0, 0.35), tuch, (0.05, 0.04, 0.03, 1)))

    rand = q.rechne('LESS_THAN', proj, -0.5)
    schmal = q.misch(q.bereich(fein, 0.4, 0.7), (0.035, 0.014, 0.008, 1), (0.13, 0.05, 0.022, 1))
    if GROSS:  # Schmalseiten der Panzerplatten: dunkler Stahl mit Blechstößen statt rostiger Flecken
        schmal = q.misch(0.3, stahl, (0.11, 0.030, 0.014, 1))
    frei = q.misch(rand, frei, schmal)
    voll = q.rechne('GREATER_THAN', proj, 1.5)  # runde Teile: Bemalung mit allen Farben übernehmen
    proj = q.rechne('MINIMUM', q.rechne('MAXIMUM', proj, 0.0), 1.0)

    # Bemalung: auf dunklen Teilen werden aufgemalte Lackplatten ausgeblendet, dort liegen die Platten als echte Teile darüber
    lackmaske = bild('lack')
    gilt = q.rechne('MULTIPLY', proj, q.rechne('MAXIMUM', q.rechne('MAXIMUM', rot, voll), q.rechne('SUBTRACT', 1.0, lackmaske)))
    gemalt = q.misch(0.5, bild('farbe', True), q.misch(q.bereich(korn, 0.3, 0.7), (0.72, 0.72, 0.72, 1), (1.25, 1.25, 1.25, 1)), 'MULTIPLY')
    if GROSS:  # auch die Bemalung zeigt Plattengänge, sonst wirken 100 m breite Flächen aus der Nähe leer und verwaschen
        gemalt = q.misch(1.0, gemalt, q.misch(ton, (0.84, 0.84, 0.84, 1), (1.13, 1.11, 1.09, 1)), 'MULTIPLY')
        gemalt = q.misch(1.0, gemalt, q.misch(fuge, (0.38, 0.36, 0.35, 1), (1, 1, 1, 1)), 'MULTIPLY')
    farbe = q.misch(gilt, frei, gemalt)
    farbe = q.misch(glueht, farbe, q.misch(bildlicht, (0.9, 0.2, 0.03, 1), bild('farbe', True)))

    hoehe = q.rechne('ADD', q.rechne('MULTIPLY', bild('hoehe'), gilt), q.rechne('MULTIPLY', fein, 0.14))
    hoehe = q.rechne('ADD', hoehe, q.rechne('MULTIPLY', korn, 0.04))
    eigen = q.rechne('SUBTRACT', 1.0, q.rechne('MULTIPLY', gilt, 0.5)) if GROSS else q.rechne('MULTIPLY', q.rechne('SUBTRACT', 1.0, gilt), q.rechne('SUBTRACT', 1.0, rot))
    hoehe = q.rechne('ADD', hoehe, q.rechne('MULTIPLY', eigen, q.rechne('MULTIPLY_ADD', fuge, 1.0)))
    huppel = q.n('ShaderNodeBump', {'Strength': 0.4, 'Distance': 0.03, 'Height': hoehe}).outputs[0]
    licht = q.rechne('MULTIPLY', bild('glut'), q.rechne('MULTIPLY', proj, q.rechne('SUBTRACT', 1.0, rot)))
    heiss = q.bereich(art, 1.6, 2.6)
    licht = q.rechne('MAXIMUM', licht, q.rechne('MULTIPLY', glueht, q.rechne('MULTIPLY_ADD', heiss, 1.0)))
    glutfarbe = q.misch(q.rechne('MULTIPLY', heiss, glueht), (1.0, 0.075, 0.004, 1), (1.0, 0.30, 0.03, 1))
    bunt = q.rechne('GREATER_THAN', art, 5.5)  # 6 grün (Plasma), 7 blau (Puls), 8 violett (Boson), 9 weißblau (Scheinwerfer), 10 türkis (Landelicht), 11 Fensterlicht
    glutfarbe = q.misch(q.rechne('MULTIPLY', bildlicht, q.rechne('SUBTRACT', 1.0, bunt)), glutfarbe, bild('farbe', True))
    for grenze, ton in ((5.5, (0.09, 1.0, 0.012, 1)), (6.5, (0.05, 0.62, 1.0, 1)), (7.5, (0.30, 0.07, 1.0, 1)), (8.5, (0.62, 0.86, 1.0, 1)), (9.5, (0.02, 0.85, 0.62, 1)), (10.5, (0.62, 0.40, 0.19, 1))):
        glutfarbe = q.misch(q.rechne('GREATER_THAN', art, grenze), glutfarbe, ton)
    farbe = q.misch(bunt, farbe, glutfarbe)
    rauheit = q.rechne('ADD', q.bereich(fein, 0.3, 0.75, 0.34, 0.58), q.rechne('MULTIPLY', rot, 0.04))
    metall = q.rechne('SUBTRACT', 0.75, q.rechne('MULTIPLY', rot, 0.35))
    metall = q.rechne('MULTIPLY', metall, q.rechne('SUBTRACT', 1.0, stoff))
    b = q.n('ShaderNodeBsdfPrincipled', {'Base Color': farbe, 'Metallic': metall, 'Roughness': rauheit, 'Normal': huppel,
                                         'Emission Color': glutfarbe, 'Emission Strength': q.rechne('MULTIPLY', licht, staerke)})
    aus = q.n('ShaderNodeOutputMaterial', {0: b.outputs[0]})
    SOCKEL[m.name] = dict(netz=q, aus=aus, bsdf=b, farbe=farbe, metall=metall, rauheit=rauheit, licht=q.misch(licht, (0, 0, 0, 1), glutfarbe))
    return m


def _kante(farben=None):
    m = bpy.data.materials.new('kante')
    q = Netz(m)
    art = q.n('ShaderNodeAttribute', attribute_name='art').outputs['Fac']
    pos = q.n('ShaderNodeTexCoord').outputs['Object']
    fein, korn = _rauschen(q, pos, 14), _rauschen(q, pos, 60, 3, 0.7)
    gold = q.misch(q.bereich(fein, 0.36, 0.62), (0.24, 0.075, 0.025, 1), (0.62, 0.36, 0.17, 1))
    gold = q.misch(q.bereich(korn, 0.55, 0.72), gold, (0.8, 0.58, 0.34, 1))
    if farben:  # abgestoßene Kante: Lackfarbe, darunter helles Metall
        d, h = farben['lack'], farben['hell']
        gold = q.misch(q.bereich(fein, 0.34, 0.60), (*[v * 0.8 for v in d], 1), (*[0.5 * v + 0.5 * m for v, m in zip(h, (0.52, 0.42, 0.33))], 1))
        gold = q.misch(q.bereich(korn, 0.55, 0.72), gold, (0.62, 0.52, 0.42, 1))
    stahl = q.misch(q.bereich(fein, 0.42, 0.68), (0.03, 0.026, 0.024, 1), (0.23, 0.165, 0.11, 1))
    farbe, rauheit = q.misch(q.bereich(art, 0.4, 0.6), stahl, gold), q.bereich(fein, 0.3, 0.75, 0.28, 0.5)
    b = q.n('ShaderNodeBsdfPrincipled', {'Base Color': farbe, 'Metallic': 0.85, 'Roughness': rauheit})
    aus = q.n('ShaderNodeOutputMaterial', {0: b.outputs[0]})
    SOCKEL[m.name] = dict(netz=q, aus=aus, bsdf=b, farbe=farbe, metall=0.85, rauheit=rauheit, licht=0.0)
    return m


def glas():
    """Kanzelglas: getönt, spiegelt am Rand stärker als in der Mitte."""
    m = bpy.data.materials.get('glas')
    if m:
        return m
    m = bpy.data.materials.new('glas')
    q = Netz(m)
    kante = q.n('ShaderNodeFresnel', {0: 1.5}).outputs[0]
    durch = q.n('ShaderNodeBsdfTransparent', {0: (0.93, 0.80, 0.64, 1)})
    glanz = q.n('ShaderNodeBsdfGlossy', {0: (1, 0.93, 0.85, 1), 1: 0.04})
    q.n('ShaderNodeOutputMaterial', {0: q.n('ShaderNodeMixShader', {0: q.rechne('ADD', q.rechne('MULTIPLY', kante, 1.3), 0.02), 1: durch.outputs[0], 2: glanz.outputs[0]}).outputs[0]})
    return m


def flamme(laenge, blau=False):
    """Abgasstrahl: innen hell, nach hinten und am Rand auslaufend; durchsichtig und selbstleuchtend. blau: kaltes Triebwerkslicht wie am Waran."""
    m = bpy.data.materials.new('flamme')
    q = Netz(m)
    uv = q.n('ShaderNodeTexCoord').outputs['Generated']
    lang = q.n('ShaderNodeSeparateXYZ', {0: uv}).outputs[1]  # 1 an der Düse, 0 am Ende
    rand = q.rechne('SUBTRACT', 1.0, q.n('ShaderNodeLayerWeight', {0: 0.35}).outputs['Facing'])
    k = q.rechne('MULTIPLY', q.rechne('POWER', lang, 2.2), q.rechne('POWER', rand, 2.0))
    farbe = q.misch(q.bereich(k, 0.1, 0.7), *(((0.01, 0.16, 1.0, 1), (0.25, 0.7, 1.0, 1)) if blau else ((1.0, 0.09, 0.006, 1), (1.0, 0.42, 0.10, 1))))
    e = q.n('ShaderNodeEmission', {0: farbe, 1: q.rechne('MULTIPLY', k, laenge)})
    d = q.n('ShaderNodeBsdfTransparent')
    q.n('ShaderNodeOutputMaterial', {0: q.n('ShaderNodeAddShader', {0: e.outputs[0], 1: d.outputs[0]}).outputs[0]})
    return m
