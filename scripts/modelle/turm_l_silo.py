"""Raketensilo (L): fest im Rumpf, acht senkrechte Startrohre, siehe turm_l.py."""
import turm_l

ACHSE, ZAPFEN, LAUFACHSE, RADIUS = (512, 512, 0), (512, 512, 0), (512, 512, 0), 300


def modell():
    turm_l.bauen('silo')
