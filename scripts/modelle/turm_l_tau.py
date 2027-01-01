"""Schwerer Turm (L) „tau“, siehe turm_l.py."""
import turm_l
from turm_l import ACHSE, LAUFACHSE, RADIUS, ZAPFEN  # noqa: F401


def modell():
    turm_l.bauen('tau')
