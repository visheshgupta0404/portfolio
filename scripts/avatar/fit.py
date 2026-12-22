"""Fits the sculpted head to the owner's own face: 468 points measured on their portrait (and on a render of the sculpt)
give a smooth warp for every shape, and the portrait supplies the skin, beard, brow and hair detail.
Measurements live outside the repository (AVATAR_CACHE/fit/faces.json and model.json)."""
import os, json
import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
from sdf import *
import head

CACHE = os.environ.get('AVATAR_CACHE', '.wrangler/avatar'); D = CACHE + '/fit/'
SHAPE = np.array([1.26, 1.08, 1.20]) / 1.17                      # proportions the sculpt was measured at
_f = json.load(open(D + 'faces.json')); PH = _f['faces']['photo.png']; _m = json.load(open(D + 'model.json'))
P = np.array(PH['p'])[:468] * [PH['w'], PH['h'], PH['w']] * [1, -1, -1]
ok = np.array([h is not None for h in _m['hits'][:468]]); M = np.array([h or [0, 0, 0] for h in _m['hits'][:468]], float)
def similarity(a, b):
    """Rotation, scale and shift taking a onto b."""
    ca, cb = a.mean(0), b.mean(0); u, s, vt = np.linalg.svd((b - cb).T @ (a - ca)); d = np.diag([1, 1, np.sign(np.linalg.det(u @ vt))]); R = u @ d @ vt
    k = (s * np.diag(d)).sum() / ((a - ca) ** 2).sum(); return R, k, cb - k * R @ ca
R, K, t0 = similarity(P[ok], (M * SHAPE)[ok])
T = K * P @ R.T + t0                                              # the owner's face in head space
def to_photo(q): p = ((q - t0) / K) @ R; return np.stack([p[..., 0], -p[..., 1]], -1)

# points the detector reads through the mouth or eye openings are not on the skin: judge by distance
off = np.linalg.norm(T - M * SHAPE, axis=1); keep = ok & (off < .028)
keep[np.unique(np.array(_f['topo']['sets']['oval']))] = False     # the outline slides along the head, so handle it by width below
# a point that moves very differently from its neighbours landed on the wrong surface (an eyeball, a tooth, behind the nose)
_near = [set() for _ in range(468)]
for a, b in _f['topo']['tess']: _near[a].add(b); _near[b].add(a)
_two = [sorted(set().union(*[_near[j] for j in n]) | n) for n in _near]; _dv = T - M * SHAPE
for _ in range(3):
    miss = np.array([np.linalg.norm(_dv[i] - np.median(_dv[[j for j in _two[i] if keep[j]] or [i]], axis=0)) for i in range(468)]); keep &= miss < .0042
_anch = np.array([(0, .107, -.01), (0, .10, .04), (0, .03, -.096), (.07, .05, -.03), (.071, 0, -.03), (.0, -.12, -.075), (.045, -.13, -.02), (.05, -.20, -.03), (0, -.20, .015), (0, -.14, .02), (.1, -.26, 0), (.078, -.03, -.012), (.05, .085, .0), (.045, .085, .045)])
_anch = np.concatenate([_anch, _anch * [-1, 1, 1]])
W = 1.0
def outline():
    """Face width per height, from the measured outline, against the sculpt's own outline."""
    ids = np.unique(np.array(_f['topo']['sets']['oval'])); q = T[ids]; return ids, q
_ids, _q = outline()
def _silhouette():
    """For each outline point find the sculpt's point facing the same way, seen from the front."""
    a = []; b = []
    for y0 in np.linspace(-.118, .02, 14):
        w = np.linspace(.02, .1, 400); z = np.linspace(-.02, .09, 60); X, Z = np.meshgrid(w, z); g = np.stack([X, np.full_like(X, y0), Z], -1).astype(F)
        ins = NOEAR(g.reshape(-1, 3)).reshape(X.shape) < 0
        if not ins.any(): continue
        xm = X[ins].max(); zi = Z[ins & (X > xm - .0006)].mean()
        y1 = y0 * SHAPE[1]; s = [np.interp(y1, *_edge(k)) for k in (1, -1)]
        if y1 < _q[:, 1].min() + .006: continue
        for k in (0, 1): a.append(((1, -1)[k] * xm, y0, zi)); b.append(((1, -1)[k] * s[k], y1, zi * SHAPE[2]))
    return np.array(a), np.array(b)
def _edge(k):
    e = _q[_q[:, 0] * k > 0]; e = e[np.argsort(e[:, 1])]; return e[:, 1], np.abs(e[:, 0])
def NOEAR(p):
    q = head.fold(p); d = head.skull(p); d = smin(d, ell(q, (0, -.036, .017), (.0640, .083, .0685)), .02); d = smin(d, ell(q, (0, -.078, .012), (.0490, .043, .0600)), .018)
    d = smin(d, sph(q, (.0420, -.060, .002), .0160), .020); return smin(d, ell(q, (0, -.106, .060), (.0225, .0165, .020)), .020)
_a, _b = _silhouette()
_earp = np.array([(x * k, y, z) for k in (1, -1) for x, y, z in ((.080, -.005, -.014), (.080, -.030, -.014), (.077, -.052, -.010), (.080, -.028, -.028))]); _ear = np.array([(-.0085 * k, .001, 0) for k in (1, -1) for _ in range(4)])
_src = np.concatenate([M[keep], _a, _anch, _earp]); _dst = np.concatenate([T[keep] - M[keep] * SHAPE, _b - _a * SHAPE, np.zeros_like(_anch), _ear])
# depth is the least certain measurement, so it is smoothed more than the outline
_xy = RBFInterpolator(_src, _dst[:, :2], kernel='linear', smoothing=.0045, degree=0); _z = RBFInterpolator(_src, _dst[:, 2:], kernel='linear', smoothing=.03, degree=0)
def _rbf(q): return np.concatenate([_xy(q), _z(q)], 1)
def warp(p):
    p = np.asarray(p, float); s = p.shape; q = p.reshape(-1, 3); o = np.concatenate([_rbf(q[i:i + 60000]) for i in range(0, len(q), 60000)]) if len(q) else q
    return (q * SHAPE + o).reshape(s)
def warp_n(p, n, e=.0006):
    """Normals after the warp, from its local stretch."""
    J = np.stack([(warp(p + np.eye(3)[i] * e) - warp(p - np.eye(3)[i] * e)) / (2 * e) for i in range(3)], -1)
    m = np.einsum('nji,nj->ni', np.linalg.inv(J), n); return (m / np.linalg.norm(m, axis=1, keepdims=True)).astype(F)

if __name__ == '__main__':
    e0 = np.linalg.norm((T - M * SHAPE)[keep][:, :2], axis=1); e1 = np.linalg.norm((T - warp(M))[keep][:, :2], axis=1); w = np.ptp(T[:, 0])
    print('kept', keep.sum(), 'face width mm', round(w * 1170, 1), '| mean miss before', round(e0.mean() / w * 100, 2), '% after', round(e1.mean() / w * 100, 2), '% worst', round(e1.max() / w * 100, 2), '%')
    print('nose depth sculpt/you', round((M * SHAPE)[1, 2] - (M * SHAPE)[168, 2], 4), round(T[1, 2] - T[168, 2], 4), 'cheek depth', round((M * SHAPE)[1, 2] - (M * SHAPE)[234, 2], 4), round(T[1, 2] - T[234, 2], 4))
    print('outline', np.round(_a[::4], 3).tolist(), np.round(_b[::4], 3).tolist())
