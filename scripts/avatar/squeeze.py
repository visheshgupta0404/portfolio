"""Makes the sculpted shapes small. The page undoes it in src/apt/unpack.ts; both sides must do the same sums in the same order.

A surface is walked from edge to edge, each new triangle leaning on one that is known already. Its third point is usually near
the place that completes a parallelogram, so only the small miss is stored; most triangles need no point at all, just "the next
one round". The shape itself says roughly which way each point faces, so of the normals, too, only the small miss is stored."""
from collections import deque
import numpy as np

def zigzag(r): r = r.astype(np.int64); return np.where(r >= 0, r * 2, -r * 2 - 1)
def wide(r):
    """Numbers that may need two bytes: all the low bytes first, column by column, then the high ones."""
    z = zigzag(r) & 65535; return (z & 255).astype(np.uint8).T.tobytes() + (z >> 8).astype(np.uint8).T.tobytes()
def bytes_(r): return (r & 255).astype(np.uint8).T.tobytes()

def walk(t):
    """The order of triangles and points, what to do at each edge, and the three known points that predict each new one."""
    edge = {}
    for i, (a, b, c) in enumerate(t.tolist()):
        for x, y, z in ((a, b, c), (b, c, a), (c, a, b)): edge.setdefault((x, y), []).append((i, z))
    new = [-1] * (int(t.max()) + 1); done = bytearray(len(t)); say = bytearray(); refs = []; order = []; lean = []; tris = []
    A, B, C, shut, out, inn, Q = [], [], [], bytearray(), {}, {}, deque()
    def gate(a, b, c): g = len(A); A.append(a); B.append(b); C.append(c); shut.append(0); out[a] = g; inn[b] = g; Q.append(g)
    def add(v, p): new[v] = len(order); order.append(v); lean.append(p); return new[v]
    left = len(t); at = 0
    while left:
        if not Q:                                               # a new piece
            while done[at]: at += 1
            v = []
            for x in t[at].tolist():
                if new[x] < 0: say.append(1); v.append(add(x, (-1, -1, -1)))
                else: say.append(2); refs.append(len(order) - 1 - new[x]); v.append(new[x])
            done[at] = 1; left -= 1; tris.append(v); gate(v[0], v[1], v[2]); gate(v[1], v[2], v[0]); gate(v[2], v[0], v[1]); continue
        g = Q.popleft()
        if shut[g]: continue
        shut[g] = 1; a, b, c = A[g], B[g], C[g]; hit = next(((i, z) for i, z in edge.get((order[b], order[a]), ()) if not done[i]), None)
        if hit is None: say.append(0); continue                 # nothing on the other side
        i, z = hit; done[i] = 1; left -= 1; r, l = out[b] if b in out else -1, inn[a] if a in inn else -1; r = -1 if r < 0 or shut[r] else r; l = -1 if l < 0 or shut[l] else l
        if new[z] < 0: say.append(1); d = add(z, (a, b, c))
        else:
            d = new[z]
            if r >= 0 and B[r] == d: say.append(2)              # the next one round
            elif l >= 0 and A[l] == d: say.append(3)            # the one before
            else: say.append(4); refs.append(len(order) - 1 - d)
        tris.append((b, a, d)); near, far = l >= 0 and A[l] == d, r >= 0 and B[r] == d
        if near: shut[l] = 1
        if far: shut[r] = 1
        if not near: gate(a, d, b)
        if not far: gate(d, b, a)
    return bytes(say), np.array(refs, np.int64), np.array(order), np.array(lean), np.array(tris, np.int64)

def oct_(n, k=127):
    """A direction as two whole numbers. Only + - * / so that every computer gets the same ones."""
    x, y, z = n[:, 0], n[:, 1], n[:, 2]; s = np.abs(x) + np.abs(y) + np.abs(z); s = np.where(s == 0, 1, s); u, v = x / s, y / s; f = z < 0
    u, v = np.where(f, (1 - np.abs(v)) * np.where(u < 0, -1, 1), u), np.where(f, (1 - np.abs(u)) * np.where(v < 0, -1, 1), v); return np.stack([np.floor(u * k + .5), np.floor(v * k + .5)], 1).astype(np.int64)
def facing(q, t):
    """Which way each point faces, from the triangles around it."""
    a, b, c = q[t[:, 0]], q[t[:, 1]], q[t[:, 2]]; f = np.cross(b - a, c - a); n = np.zeros((len(q), 3), np.int64)
    for i in range(3): np.add.at(n, t[:, i], f)
    return n.astype(np.float64)
def around(m): return (m + 127) % 255 - 127                    # the shorter way round

def mesh(d, bits, tile=64):
    """d: p, n, t and maybe uv, c, j + w (whole numbers that add up to 255), and morphs {name: dv}. `tile`: steps per repeat of the texture. Returns header, bytes."""
    say, refs, order, lean, t = walk(d['t']); seed = lean[:, 0] < 0; a, b, c = lean.T; P = lambda q: np.where(seed[:, None], np.concatenate([q[:1] * 0, q[:-1]]), q[a] + q[b] - q[c]); M = lambda q: np.where(seed[:, None], np.concatenate([q[:1] * 0, q[:-1]]), (3 * q[a] + 3 * q[b] - 2 * q[c]) >> 2)
    p = d['p'][order].astype(np.float64); lo = p.min(0); k = float((p.max(0) - lo).max()) / (2 ** bits - 1); q = np.round((p - lo) / k).astype(np.int64); out = [say, wide(refs[:, None]), wide(q - P(q))]
    h = {'n': len(p), 't': len(t), 'lo': [round(float(x), 6) for x in lo], 'k': k}
    out.append(bytes_(around(oct_(d['n'][order].astype(np.float64)) - oct_(facing(q, t)))))
    if 'uv' in d: h['uv'] = tile; m = np.round(d['uv'][order] * tile).astype(np.int64); assert np.abs(m).max() < 16384; out.append(wide(m - P(m)))
    if 'c' in d:
        m = np.clip(np.round(d['c'][order] * 255), 0, 255).astype(np.int64); grey = bool((m[:, 0] == m[:, 1]).all() and (m[:, 1] == m[:, 2]).all()); h['c'] = 1 if grey else 3
        r = m - M(m); out.append(bytes_(r[:, :1] if grey else np.stack([r[:, 1], r[:, 0] - r[:, 1], r[:, 2] - r[:, 1]], 1)))
    if 'w' in d:
        j, w = d['j'][order].astype(int), d['w'][order].astype(np.int64); D = np.zeros((len(p), int(j.max()) + 1), np.int64); np.add.at(D, (np.arange(len(p))[:, None], j), w); use = np.argsort(-D.sum(0), kind='stable'); use = use[D[:, use].any(0)]; D = D[:, use[1:]]; h['b'] = [int(x) for x in use]   # the first one gets what the others leave
        out.append(bytes_(D - M(D)) if D.shape[1] else b'')
    if d.get('morphs'):
        h['m'] = {}
        for name, dv in d['morphs'].items(): dv = dv[order]; s = float(np.abs(dv).max()); h['m'][name] = s / 127; m = np.round(dv / s * 127).astype(np.int64); out.append(bytes_(m - M(m)))
    h['s'] = [len(x) for x in out]; return h, b''.join(out)

def shape_of(u): return (.55 + .45 * np.sin(np.minimum(u * 2.2, 1.57))) * (1 - u ** 3 * .93)
def morton(q):
    r = np.zeros(len(q), np.int64)
    for b in range(10):
        for i in range(3): r |= ((q[:, i] >> b) & 1) << (3 * b + i)
    return r
def ribbons(d, groups, bits, fade):
    """Hair made by sdf.strands: rows of three points. Kept per row: its middle, which way it faces and how it is turned; per hair: its width and colour."""
    p, n, c = d['p'].astype(np.float64), d['n'].astype(np.float64), d['c']; lo = p.min(0) - .002; k = float((p.max(0) + .002 - lo).max()) / (2 ** bits - 1); at = 0; H = []; out = [b''] * 5; wmax = 0; G = []
    for m, seg in groups:
        V = p[at:at + m * (seg + 1) * 3].reshape(m, seg + 1, 3, 3); N = n[at:at + m * (seg + 1) * 3].reshape(m, seg + 1, 3, 3)[:, :, 1]; col = c[at:at + m * (seg + 1) * 3].reshape(m, seg + 1, 3, 3)[:, -1, 0]; at += m * (seg + 1) * 3
        mid = (V[:, :, 0] + V[:, :, 2]) / 2; s = (V[:, :, 2] - V[:, :, 0]) / 2; u = np.arange(seg + 1) / seg; wid = np.linalg.norm(s[:, 0], axis=1) / shape_of(u)[0]; wmax = max(wmax, wid.max()); G.append((m, seg, mid, N, s, col, wid))
    for m, seg, mid, N, s, col, wid in G:
        q = np.round((mid - lo) / k).astype(np.int64); o = np.argsort(morton(q[:, 0] >> (bits - 10)), kind='stable'); q, N, s, col, wid = q[o], N[o], s[o], col[o], wid[o]
        pr = np.zeros_like(q); pr[1:, 0] = q[:-1, 0]; pr[1:, 1] = q[1:, 0] + q[:-1, 1] - q[:-1, 0]
        for r in range(2, seg + 1): pr[:, r] = 2 * q[:, r - 1] - q[:, r - 2]
        f = np.stack([oct_(N[:, r]) for r in range(seg + 1)], 1); pf = np.zeros_like(f); pf[1:, 0] = f[:-1, 0]; pf[:, 1:] = f[:, :-1]
        T = np.zeros_like(mid); T[:, :-1] = q[:, 1:] - q[:, :-1]; T[:, -1] = T[:, -2]; U = unoct(f); S = np.cross(T, U); S /= np.maximum(np.linalg.norm(S, axis=-1, keepdims=True), 1e-9); X = np.cross(U, S)
        turn = np.round(np.arctan2((s * X).sum(-1), (s * S).sum(-1)) / np.pi * 127).astype(np.int64)
        out[0] += wide((q - pr).reshape(-1, 3)); out[1] += bytes_(around(f - pf).reshape(-1, 2)); out[2] += bytes_(turn.T.reshape(-1, 1)); out[3] += bytes_(np.round(wid / wmax * 255).astype(np.int64)[:, None]); out[4] += bytes_(np.clip(np.round(col * 255), 0, 255).astype(np.int64))
    return {'g': [[int(m), int(s)] for m, s in groups], 'lo': [round(float(x), 6) for x in lo], 'k': k, 'wide': float(wmax), 'fade': fade, 's': [len(x) for x in out]}, b''.join(out)
def unoct(f):
    v = f / 127; z = 1 - np.abs(v[..., 0]) - np.abs(v[..., 1]); t = np.maximum(-z, 0); x = v[..., 0] - np.where(v[..., 0] < 0, -t, t); y = v[..., 1] - np.where(v[..., 1] < 0, -t, t); n = np.stack([x, y, z], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
