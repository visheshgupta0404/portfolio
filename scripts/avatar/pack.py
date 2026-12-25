"""Packs the sculpted parts into one small file the site can load: JSON header + squeezed shapes (squeeze.py), gzipped."""
import sys, os, json, gzip
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
if os.environ.get('AVATAR_LIBS'): sys.path.insert(0, os.environ['AVATAR_LIBS'])
import numpy as np, body, toon, squeeze
CACHE = os.environ.get('AVATAR_CACHE', '.wrangler/avatar'); OUT = os.environ.get('AVATAR_OUT', 'src/apt/models/me.bin'); buf = bytearray(); parts = {}
BITS = {'skin': 14}                                              # steps of 0.03 mm on the face; 13 bits elsewhere: 0.14 mm on the clothes
def whole(w):
    """Weights as bytes that add up to exactly 255: anything else makes the surface jitter."""
    b = np.floor(w * 255).astype(int); left = 255 - b.sum(1); o = np.argsort(-(w * 255 - b), 1); b[np.arange(len(b))[:, None], o] += np.arange(w.shape[1])[None] < left[:, None]; assert (b.sum(1) == 255).all(); return b.astype(np.uint8)
def half(d):
    """Only what is on his left; the page mirrors it. Hands, shoes and brows are the same on both sides."""
    keep = d['p'][:, 0] > 0; t = d['t'][keep[d['t']].all(1)]; at = np.cumsum(keep) - 1; return {**{k: v[keep] for k, v in d.items() if k != 't'}, 't': at[t]}
for name in (*toon.PARTS, *body.PARTS):
    d = dict(np.load(f'{CACHE}/{name}.npz')); twin = name in ('brow', 'hands', 'shoes', 'laces', 'soles')
    if twin: d = half(d)
    if name in ('strand', 'brow'):                               # long hairs in seven rows and short ones in three; brows in five
        n, t = len(d['p']), len(d['t']); long = (n * 8 - t * 9) // (21 * 8 - 24 * 9); h, b = squeeze.ribbons(d, [(n // 15, 4)] if name == 'brow' else [(long, 6), ((n - long * 21) // 9, 2)], 14, [1, 0] if name == 'brow' else [.62, .5])
    else:
        if name == 'skin': p = d['p'] * body.HS + body.HEAD; d['j'], d['w'] = body.weights(p, 'neck', d['t']); d['p'] = p          # bends at the neck; the other head parts ride on the head bone
        if 'w' in d: d['w'] = whole(d['w'])
        d['morphs'] = {k: d.pop(k) * (body.HS if name == 'skin' else 1) for k in ('jaw', 'close', 'smile', 'round', 'raise') if k in d}
        h, b = squeeze.mesh(d, BITS.get(name, 13), {'jeans': 128, 'teeth': 1024}.get(name, 64))
    if twin: h['twin'] = 1
    h['at'] = len(buf); buf.extend(b); parts[name] = h
head = json.dumps({'parts': parts, 'eye': {'at': toon.EYE, 'r': toon.EYE_R}, 'bones': [[n, q, [round(float(x), 5) for x in o]] for n, q, o in body.BONES], 'armRest': float(body.A0), 'head': [float(x) for x in body.HEAD], 'headScale': body.HS}).encode()
open(OUT, 'wb').write(gzip.compress(np.uint32(len(head)).tobytes() + head + bytes(buf), 9, mtime=0)); print(OUT, os.path.getsize(OUT) // 1024, 'KB', list(parts))
