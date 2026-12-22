"""Builds the cartoon character's parts. Run: python scripts/avatar/build.py [part ...], then pack.py. Needs numpy, scikit-image, fast-simplification."""
import sys, os, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
if os.environ.get('AVATAR_LIBS'): sys.path.insert(0, os.environ['AVATAR_LIBS'])
import numpy as np, toon, body
CACHE = os.environ.get('AVATAR_CACHE', '.wrangler/avatar'); os.makedirs(CACHE, exist_ok=True)
for name in sys.argv[1:] or [*toon.PARTS, *body.PARTS]:
    t0 = time.time(); d = toon.part(name) if name in toon.PARTS else body.PARTS[name](); np.savez(f'{CACHE}/{name}.npz', **d); print(name, len(d['p']), 'points', len(d['t']), 'triangles', round(time.time() - t0, 1), 's', flush=True)
