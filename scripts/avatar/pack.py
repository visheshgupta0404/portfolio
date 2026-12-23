"""Packs the sculpted parts into one small file the site can load: JSON header + compact numbers, gzipped."""
import sys, os, json, gzip
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
if os.environ.get('AVATAR_LIBS'): sys.path.insert(0, os.environ['AVATAR_LIBS'])
import numpy as np, body, toon
CACHE = os.environ.get('AVATAR_CACHE', '.wrangler/avatar'); buf = bytearray(); parts = {}
def whole(w):
    """Weights as bytes that add up to exactly 255: anything else makes the surface jitter."""
    b = np.floor(w * 255).astype(int); left = 255 - b.sum(1); o = np.argsort(-(w * 255 - b), 1); b[np.arange(len(b))[:, None], o] += np.arange(w.shape[1])[None] < left[:, None]; assert (b.sum(1) == 255).all(); return b.astype(np.uint8)
def packed(a):
    """Differences between neighbours, low bytes first and then high bytes: squeezes far better. a: (points, parts) of uint16."""
    d = np.diff(a.astype(np.int64), axis=0, prepend=0).astype(np.uint16).T.ravel(); return np.concatenate([d & 255, d >> 8]).astype(np.uint8)
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
for name in (*toon.PARTS, *body.PARTS):
    d = dict(np.load(f'{CACHE}/{name}.npz')); p, n, t = d['p'], d['n'], d['t']; scale = 1
    if name == 'skin': scale = body.HS; p = p * scale + body.HEAD; d['j'], d['w'] = body.weights(p, 'neck', t)          # bends at the neck; the other head parts ride on the head bone
    lo = p.min(0); k = float((p.max(0) - lo).max()) / 65535; assert len(p) < 65536
    h = {'count': len(p), 'lo': [round(float(x), 6) for x in lo], 'k': k, 'p': put(packed(np.round((p - lo) / k).astype(np.uint16))), 'n': put(np.round(n * 127).astype(np.int8).T.ravel()), 'tris': len(t) * 3, 't': put(packed(t.astype(np.uint16)))}
    if 'uv' in d: s = float(np.abs(d['uv']).max()) or 1; h['uvk'] = s / 32767; h['uv'] = put(packed(np.round(d['uv'] / s * 32767).astype(np.int16).astype(np.uint16)))
    if 'c' in d: h['c'] = put(np.clip(np.round(d['c'] * 255), 0, 255).astype(np.uint8).T.ravel())
    if 'w' in d: h['j'] = put(d['j'].astype(np.uint8)); h['w'] = put(whole(d['w']))
    if 'jaw' in d: dv = d['jaw'] * scale; m = float(np.abs(dv).max()); h['morphs'] = {'jaw': {'k': m / 127, 'o': put(np.round(dv / m * 127).astype(np.int8))}}
    parts[name] = h
head = json.dumps({'parts': parts, 'eye': {'at': toon.EYE, 'r': toon.EYE_R}, 'bones': [[n, q, [round(float(x), 5) for x in o]] for n, q, o in body.BONES], 'armRest': float(body.A0), 'head': [float(x) for x in body.HEAD], 'headScale': body.HS}).encode(); head += b' ' * (-len(head) % 4)
open('public/models/me.bin', 'wb').write(gzip.compress(np.uint32(len(head)).tobytes() + head + bytes(buf), 9, mtime=0)); print('me.bin', os.path.getsize('public/models/me.bin') // 1024, 'KB', list(parts))
