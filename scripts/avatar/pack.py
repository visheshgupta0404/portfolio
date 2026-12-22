"""Packs the sculpted parts into one small binary the site can load: JSON header + compact numbers."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
if os.environ.get('AVATAR_LIBS'): sys.path.insert(0, os.environ['AVATAR_LIBS'])
import gzip, numpy as np, body
CACHE = os.environ.get('AVATAR_CACHE', '.wrangler/avatar')
buf = bytearray(); parts = {}
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
for f in sorted(os.listdir(CACHE)):
    if f not in ('head.npz', 'neck.npz', 'top.npz', 'collar.npz', 'jeans.npz', 'shoes.npz', 'soles.npz', 'hands.npz'): continue
    name = f[:-4]; d = dict(np.load(f'{CACHE}/{f}')); p, n, t = d['p'], d['n'], d['t']
    if name in ('head', 'neck'): p = p * body.HS + body.HEAD; d['j'], d['w'] = body.weights(p, 'neck')
    lo = p.min(0); k = float((p.max(0) - lo).max()) / 65535
    h = {'count': len(p), 'lo': [round(float(x), 6) for x in lo], 'k': k, 'p': put(np.round((p - lo) / k).astype(np.uint16)), 'n': put(np.round(n * 127).astype(np.int8)), 'tris': len(t) * 3, 't': put(t.astype(np.uint16))}
    assert len(p) < 65536
    if 'uv' in d: s = float(np.abs(d['uv']).max()) or 1; h['uvk'] = s / 32767; h['uv'] = put(np.round(d['uv'] / s * 32767).astype(np.int16))
    if 'c' in d: h['c'] = put(np.clip(np.round(d['c'] * 255), 0, 255).astype(np.uint8))
    if 'w' in d: h['j'] = put(d['j'].astype(np.uint8)); h['w'] = put(np.round(d['w'] * 255).astype(np.uint8))
    if name == 'head':
        h['fuv'] = put(np.round(np.clip(d['fuv'], -4, 4) * 8191).astype(np.int16)); h['pw'] = put(np.round(d['pw'] * 255).astype(np.uint8))
        dv = d['jaw'] * body.HS; m = float(np.abs(dv).max()); h['morphs'] = {'jaw': {'k': m / 127, 'o': put(np.round(dv / m * 127).astype(np.int8))}}
    parts[name] = h
head_json = json.dumps({'parts': parts, 'blink': json.load(open(CACHE + '/fit/blink.json')), 'bones': [[n, q, [round(float(x), 5) for x in o]] for n, q, o in body.BONES], 'armRest': float(body.A0), 'head': [float(x) for x in body.HEAD], 'headScale': [float(x) for x in body.HS]}).encode(); head_json += b' ' * (-len(head_json) % 4)
open('public/models/me.bin', 'wb').write(gzip.compress(np.uint32(len(head_json)).tobytes() + head_json + bytes(buf), 9, mtime=0)); print('me.bin', os.path.getsize('public/models/me.bin') // 1024, 'KB', list(parts))
