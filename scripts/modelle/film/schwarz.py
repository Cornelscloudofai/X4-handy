"""Sucht schwarze oder verdächtige Bilder: python3 schwarz.py <bilderordner> [--weg löscht sie]. Auf- und Abblende (0–1,4 s, ab 128 s) dürfen dunkel sein."""
import glob, os, sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
def hell(f): b = Image.open(f); b.draft('RGB', (240, 135)); return f, float(np.asarray(b.convert('L').resize((64, 36))).mean())
with ThreadPoolExecutor(3) as ex: L = sorted(ex.map(hell, glob.glob(sys.argv[1] + '/*.jpg')))
S = [f for f, h in L if h < 5 and 45 < int(os.path.basename(f)[:4]) < 3835]
print(len(L), 'Bilder,', len(S), 'schwarz', [os.path.basename(f)[:4] for f in S[:3]], '…' if len(S) > 3 else '')
if '--weg' in sys.argv: [os.remove(f) for f in S]
