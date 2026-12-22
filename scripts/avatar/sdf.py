"""Tiny sculpting kit: shapes as signed distance fields, turned into smooth meshes."""
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

F = np.float32
def v(*a): return np.array(a, F)
def length(p): return np.sqrt((p * p).sum(-1))
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ell(p, c, r):
    q = p - v(*c); r = v(*r); k0 = length(q / r); k1 = length(q / (r * r)); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def sph(p, c, r): return length(p - v(*c)) - r
def cap(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb; a, b = v(*a), v(*b); ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return length(p - a - t[..., None] * ab) - (ra + (rb - ra) * t)
def rbox(p, c, h, r):
    q = np.abs(p - v(*c)) - (v(*h) - r); return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def rotx(p, a, c=(0, 0, 0)):
    c = v(*c); q = p - c; s, k = np.sin(a), np.cos(a); return np.stack([q[..., 0], k * q[..., 1] - s * q[..., 2], s * q[..., 1] + k * q[..., 2]], -1) + c
def rotz(p, a, c=(0, 0, 0)):
    c = v(*c); q = p - c; s, k = np.sin(a), np.cos(a); return np.stack([k * q[..., 0] - s * q[..., 1], s * q[..., 0] + k * q[..., 1], q[..., 2]], -1) + c
def roty(p, a, c=(0, 0, 0)):
    c = v(*c); q = p - c; s, k = np.sin(a), np.cos(a); return np.stack([k * q[..., 0] + s * q[..., 2], q[..., 1], -s * q[..., 0] + k * q[..., 2]], -1) + c

_rng = np.random.default_rng(7); _lat = _rng.random((64, 64, 64)).astype(F)
def noise(p, f):
    """Smooth value noise in -1..1."""
    q = p * f + 100; i = np.floor(q).astype(int); t = (q - i).astype(F); t = t * t * (3 - 2 * t); o = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (t[..., 0] if dx else 1 - t[..., 0]) * (t[..., 1] if dy else 1 - t[..., 1]) * (t[..., 2] if dz else 1 - t[..., 2])
                o = o + w * _lat[(i[..., 0] + dx) & 63, (i[..., 1] + dy) & 63, (i[..., 2] + dz) & 63]
    return o * 2 - 1

def chunks(f, p, n=400000):
    s = p.shape[:-1]; q = p.reshape(-1, 3); return np.concatenate([f(q[i:i + n]) for i in range(0, len(q), n)]).reshape(s)

def normals(f, p, e=.0008):
    g = np.stack([chunks(f, p + v(*(np.eye(3)[i] * e))) - chunks(f, p - v(*(np.eye(3)[i] * e))) for i in range(3)], -1)
    return g / np.maximum(length(g)[..., None], 1e-9)

def mesh(f, lo, hi, h, tris):
    """Surface of f, simplified to about `tris` triangles, with exact normals from the field itself."""
    ax = [np.arange(lo[i], hi[i] + h, h, dtype=F) for i in range(3)]
    d = np.stack([chunks(f, np.stack(np.meshgrid([x], ax[1], ax[2], indexing='ij'), -1))[0] for x in ax[0]])
    p, t, _, _ = marching_cubes(d, 0, spacing=(h, h, h)); p = (p + np.array(lo)).astype(F); t = t.astype(np.int32)
    if len(t) > tris: p, t = fast_simplification.simplify(p, t, target_reduction=1 - tris / len(t), agg=4)
    for _ in range(2):                                   # pull simplified points back onto the true surface
        n = normals(f, p); p = p - n * chunks(f, p)[..., None] * .8
    n = normals(f, p); a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
    if (np.cross(b - a, c - a) * (n[t[:, 0]] + n[t[:, 1]] + n[t[:, 2]])).sum(-1).mean() < 0: t = t[:, ::-1]
    return p.astype(F), n.astype(F), t.astype(np.int32)
