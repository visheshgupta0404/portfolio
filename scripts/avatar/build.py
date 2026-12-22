"""Builds the owner's avatar into public/models/. Run: python scripts/avatar/build.py [head|body|paint ...]"""
import sys, os, json, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
if os.environ.get('AVATAR_LIBS'): sys.path.insert(0, os.environ['AVATAR_LIBS'])
from sdf import *
import head, body

CACHE = os.environ.get('AVATAR_CACHE', '.wrangler/avatar'); os.makedirs(CACHE, exist_ok=True)
def save(name, p, n, t, **extra): np.savez(f'{CACHE}/{name}.npz', p=p, n=n, t=t, **extra); print(name, len(p), 'points', len(t), 'triangles', flush=True)

def shell(p, n, t):
    """Keep only the hair that can be seen: drop what lies inside the head."""
    deep = chunks(lambda q: head.skin(q, False), p) < -.0035; t = t[~deep[t].all(1)]; u, i = np.unique(t, return_inverse=True); return p[u], n[u], i.reshape(-1, 3).astype(np.int32)

def part(name):
    t0 = time.time()
    if name == 'skin': p, n, t = mesh(head.skin, (-.125, -.31, -.12), (.125, .125, .125), .0019, 26000); src, t, u = body.unwrap(p, n, t, np.zeros(len(p), int), [head.uv(p)], [1]); save(name, p[src], n[src], t, uv=u)
    if name == 'hair': p, n, t = shell(*mesh(head.hair, (-.10, -.10, -.135), (.10, .150, .125), .0014, 40000)); save(name, p, n, t, uv=head.hair_uv(p))
    if name in body.PARTS: save(name, **body.PARTS[name]())
    if name == 'brow': save(name, *mesh(head.brow, (.004, .002, .045), (.066, .032, .105), .0007, 1500))
    if name == 'teeth': save(name, *mesh(head.teeth, (-.035, -.085, .050), (.035, -.045, .090), .0006, 1200))
    if name == 'paint': np.savez(f'{CACHE}/paint.npy.npz'.replace('.npy', '-map'), **dict(zip(('p', 'col', 'beard', 'rough'), head.paint())))
    if name == 'bake': import bake; bake.run()
    print(name, round(time.time() - t0, 1), 's', flush=True)
if __name__ == '__main__':
    for a in sys.argv[1:]: part(a)
