"""The avatar's head: the owner's own 3D bust (AVATAR_CACHE/fit/base.glb) reshaped to the 468 points measured on their
portrait, with the portrait itself on the front of the face. Run: python scripts/avatar/scan.py  (then pack.py)"""
import os, io, json, struct
import numpy as np
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, binary_dilation, binary_erosion, gaussian_filter1d
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree
from sdf import *
import fit, bake

CACHE = os.environ.get('AVATAR_CACHE', '.wrangler/avatar'); OUT = 'public/models'; T = fit.T
def load():
    f = open(CACHE + '/fit/base.glb', 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + n]); b = f[28 + n:]; pr = j['meshes'][0]['primitives'][0]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
        return np.frombuffer(b, dt, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    im = j['images'][j['textures'][j['materials'][pr['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v = j['bufferViews'][im['bufferView']]
    return acc(pr['attributes']['POSITION']) * [-1, 1, -1], acc(pr['attributes']['TEXCOORD_0']).copy(), acc(pr['indices']).reshape(-1, 3).astype(np.int32), np.asarray(Image.open(io.BytesIO(b[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB'), float)

def smooth(p, t, rounds=8):
    """Taubin smoothing on the welded surface: removes lumps, keeps size."""
    u, inv = np.unique(np.round(p, 6), axis=0, return_inverse=True); inv = inv.ravel(); w = inv[t]; e = np.concatenate([w[:, [0, 1]], w[:, [1, 2]], w[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(u), len(u))).tocsr(); A.data[:] = 1; L = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A; q = u.copy()
    for _ in range(rounds):
        for k in (.5, -.53): q = q + k * (L @ q - q)
    return q[inv], inv
def normals_of(p, t, inv):
    m = np.zeros((inv.max() + 1, 3)); f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    for c in range(3): np.add.at(m, inv[t[:, c]], f)
    m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12); return m[inv]

def shape():
    V, uv, t, atlas = load(); h = json.load(open(CACHE + '/fit/glbhits.json')); ok = np.array([x is not None for x in h['hits'][:468]]); M = np.array([x or [0, 0, 0] for x in h['hits'][:468]], float) + h['off']
    V, inv = smooth(V.astype(float), t); R, k, s0 = fit.similarity(M[ok], T[ok]); V = k * V @ R.T + s0; M = k * M @ R.T + s0; d = T - M
    near = fit._two; keep = ok.copy()
    for _ in range(3): keep &= np.array([np.linalg.norm(d[i] - np.median(d[[j for j in near[i] if keep[j]] or [i]], axis=0)) for i in range(468)]) < .005
    keep[np.unique(np.array(fit._f['topo']['sets']['oval']))] = False
    far = V[np.random.default_rng(1).choice(len(V), 900, False)]; far = far[(far[:, 2] < T[:, 2].min() - .012)]                    # everything behind the face stays as it is
    src = np.concatenate([M[keep], far]); xy = np.concatenate([d[keep, :2], np.zeros((len(far), 2))]); z = np.concatenate([d[keep, 2:] * .5, np.zeros((len(far), 1))])
    f = RBFInterpolator(src, xy, kernel='linear', smoothing=.003, neighbors=80, degree=0); g = RBFInterpolator(src, z, kernel='linear', smoothing=.04, neighbors=80, degree=0)
    e = np.linalg.norm((M + np.c_[f(M), g(M)] - T)[keep][:, :2], axis=1) / np.ptp(T[:, 0]) * 100; print('points kept', keep.sum(), 'miss before', round(np.linalg.norm(d[keep, :2], axis=1).mean() / np.ptp(T[:, 0]) * 100, 2), '% after', round(e.mean(), 2), '%')
    return V + np.c_[f(V), g(V)], uv, t, inv, atlas

def cut_y(z): return np.interp(z, [-.05, -.015, .03, .07], [-.084, -.099, -.120, -.134])     # above the bust's jacket collar all the way round
def neck(p):
    """A neck that starts exactly on the bust's own neck line and opens out to the chest under the sweater."""
    ring = p[np.abs(p[:, 1] - cut_y(p[:, 2])) < .004]; zc = (ring[:, 2].min() + min(ring[:, 2].max(), .05)) / 2; a = np.arctan2(ring[:, 0], ring[:, 2] - zc); r = np.hypot(ring[:, 0], ring[:, 2] - zc); A = np.linspace(-np.pi, np.pi, 73)
    prof = np.array([np.quantile(r[np.abs((a - x + np.pi) % (2 * np.pi) - np.pi) < .16], .5) for x in A[:-1]]); prof = gaussian_filter1d(prof, 2, mode='wrap'); prof = np.r_[prof, prof[0]]; P = []
    end = 1 / np.sqrt((np.sin(A) / .118) ** 2 + (np.cos(A) / .072) ** 2)
    for s in np.linspace(-.16, 1, 30):
        w = np.clip((s - .30) / .70, 0, 1) ** 1.7; rr = prof * (1 - w) + end * w - (.0012 if s < 0 else 0); z = zc + (-.018 - zc) * w + np.cos(A) * rr; y0 = cut_y(zc + np.cos(A) * prof); P.append(np.c_[np.sin(A) * rr, y0 + (-.31 - y0) * s, z])
    P = np.concatenate(P); n = 73; q = np.array([(i * n + j, i * n + j + 1, (i + 1) * n + j, (i + 1) * n + j + 1) for i in range(29) for j in range(n - 1)]); t = np.concatenate([q[:, [0, 2, 1]], q[:, [1, 2, 3]]]).astype(np.int32)
    print('neck radius', prof.min().round(3), prof.max().round(3), 'centre', round(zc, 3)); return P, t

def join(p, n, NP, NN):
    """The last centimetre and a half of the head settles onto the neck, so no edge shows."""
    d, i = cKDTree(NP).query(p, 6); w = 1 / np.maximum(d, 1e-5) ** 2; w /= w.sum(1, keepdims=True); m = (NN[i] * w[..., None]).sum(1); m /= np.linalg.norm(m, axis=1, keepdims=True); gap = ((p - (NP[i] * w[..., None]).sum(1)) * m).sum(1, keepdims=True)
    k = step(.018, .001, p[:, 1] - cut_y(p[:, 2]))[:, None]; p = p + m * (.0004 - gap) * k * (np.abs(gap) < .02); n = n * (1 - k) + m * k; return p, n / np.linalg.norm(n, axis=1, keepdims=True)
def patch(p, n, uv, t, inv, atlas):
    """A few dozen triangles of the bust have no place in its texture (they point at one black dot): lend them a neighbour's colour."""
    H = len(atlas); L = atlas @ [.299, .587, .114]; q = uv * H; a, b = q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]]; area = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / 2; mid = q[t].mean(1); lum = L[mid[:, 1].astype(int).clip(0, H - 1), mid[:, 0].astype(int).clip(0, H - 1)]
    P = p[t].mean(1); _, nb = cKDTree(P).query(P, 14); med = np.median(lum[nb], 1); bad = (area < .05) | (lum < 12) | ((med > 110) & (lum < med * .3) & (area < 1)); ok = np.where((area > 1) & (lum > 20) & (np.abs(lum - med) < 25))[0]; j = ok[cKDTree(P[ok]).query(P[bad])[1]]; bi = np.where(bad)[0]
    e = t[bi].ravel(); new = len(p) + np.arange(len(e)); t = t.copy(); t[bi] = new.reshape(-1, 3); uv = np.r_[uv, np.repeat(mid[j] / H, 3, 0)]; print('patched', len(bi), 'of', len(t)); return np.r_[p, p[e]], np.r_[n, n[e]], uv, t, np.r_[inv, inv[e]]

def run():
    p, uv, t, inv, atlas = shape(); keepv = p[:, 1] > cut_y(p[:, 2]) - .006; NP, NT = neck(p); t = t[keepv[t].all(1)]
    u, i = np.unique(t, return_inverse=True); t = i.reshape(-1, 3).astype(np.int32); p, uv, inv = p[u], uv[u], np.unique(inv[u], return_inverse=True)[1]; n = normals_of(p, t, inv)
    p, n = join(p, n, NP, normals_of(NP, NT, np.arange(len(NP)).reshape(-1, 73)[:, np.r_[0:72, 0]].ravel())); p, n, uv, t, inv = patch(p, n, uv, t, inv, atlas)
    # ---- how much of the portrait each point takes: facing the camera, and safely inside the face or hair
    px = fit.to_photo(p); area = bake.face_area() > .5; solid = binary_erosion(area | bake.MASK, iterations=9); chin = T[152, 1]
    w = bake.look(gaussian_filter(solid.astype(float), 7), px) * step(.38, .70, n[:, 2]) * step(chin - .002, chin + .010, p[:, 1]) * (p[:, 2] > .0)
    for _ in range(3): a = np.zeros(inv.max() + 1); c = a.copy(); np.add.at(a, inv[t].ravel(), np.repeat(w[t].mean(1), 3)); np.add.at(c, inv[t].ravel(), 1); w = np.minimum(w, (a / np.maximum(c, 1))[inv])
    # ---- even light on the portrait
    ph = bake.PHOTO; lum = bake.LUM; bare = area & (lum > 95) & ~binary_dilation(bake.MASK, iterations=8); yy = np.arange(ph.shape[0])[:, None]; bare = bare & (yy < fit.to_photo(T[[2]])[0, 1]); bl = lambda a: gaussian_filter(a, 75); low = bl(lum * bare) / np.maximum(bl(bare * 1.), 1e-3); mean = lum[bare].mean()
    gain = np.where(bl(bare * 1.) > .02, np.clip((mean / np.maximum(low, 40)) ** .55, .8, 1.25), 1); gain = gaussian_filter(gain, 20); ph = ph * gain[..., None]
    # ---- match the bust's colours to the portrait
    H = atlas.shape[0]; at = lambda img: bake.look(img, uv * [H, H] - .5); A = at(atlas); B = bake.look(ph, px); lA = A @ [.299, .587, .114]; sel = w > .8; sk = sel & (lA > 135); hr = sel & (lA < 90) & (p[:, 1] > .05)
    gs, gh = np.median(B[sk], 0) / np.median(A[sk], 0), np.median(B[hr], 0) / np.median(A[hr], 0); print('skin gain', gs.round(2), 'hair gain', gh.round(2)); L = atlas @ [.299, .587, .114]; k = step(80, 130, L)[..., None]; atlas = atlas * (gh * (1 - k) + gs * k)
    tone = np.median(B[sk], 0); htone = np.median(B[hr], 0)
    # ---- back and sides of the hair: real strand direction instead of the bust's blurry weave
    # colour as seen along the surface (not across the atlas, where tiny pieces of skin sit next to hair), used to tell hair from skin and to fill holes
    vc = at(atlas); good = (at(L) > 26) * 1.; W = np.zeros(inv.max() + 1); C = np.zeros((len(W), 3)); np.add.at(W, inv, good); np.add.at(C, inv, vc * good[:, None]); e = inv[t]; e = np.concatenate([e[:, [0, 1]], e[:, [1, 2]], e[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    for _ in range(4):
        w2, c2 = W.copy(), C.copy(); np.add.at(w2, e[:, 0], W[e[:, 1]] * .5); np.add.at(c2, e[:, 0], C[e[:, 1]] * .5); k2 = np.maximum(w2, 1e-6); W, C = np.minimum(w2, 1), c2 / k2[:, None] * np.minimum(w2, 1)[:, None]
    vc = (C / np.maximum(W, 1e-6)[:, None])[inv]
    q = np.concatenate([p, vc], 1); a, hit = bake.raster(np.c_[uv[:, 0], 1 - uv[:, 1]], t, q, H); P = a[..., :3]; x, y, z = P[..., 0], P[..., 1], P[..., 2]; sc = a[..., 3:6]; lum2 = sc @ [.299, .587, .114]; now = atlas @ [.299, .587, .114]; hole = hit & (lum2 > 95) & (now < lum2 * .42); hole = binary_dilation(hole, iterations=1) & hit & (lum2 > 95); atlas = np.where(hole[..., None], sc, atlas)
    side = hit * step(95, 125, lum2) * np.clip(step(.055, .070, np.abs(x)) + step(.03, .0, z), 0, 1); even = tone * (now / (tone @ [.299, .587, .114]))[..., None]; atlas = atlas + (even - atlas) * (side * .62)[..., None]
    hairy = hit & (lum2 < 74) & ((z < -.012) | (y > .045)) & (y > -.085); hm = np.clip(gaussian_filter(hairy * 1., 3) / np.maximum(gaussian_filter(hit * 1., 3), 1e-3) * 1.15, 0, 1) * hairy; f = (P @ np.array([.66, 0, .75]))[..., None]; v = (P @ np.array([-.5, .6, .6]))[..., None]; sd = step(.045, .062, np.abs(x))[..., None] * step(.075, .045, y)[..., None]
    f = f * (1 - sd) + (P @ np.array([0, .45, .9]))[..., None] * sd; g3 = np.concatenate([f * 1000, v * 70, f * 0 + 3], -1).astype(F); s = noise(g3, 1.) * .5 + noise(g3 * np.array([2.2, 1.4, 1], F), 1.) * .3 + noise(P.astype(F), 45.) * .22
    fade = step(-.082, -.040, y) ; hair = htone * (1.3 + s * 1.1)[..., None]; hair = hair * fade[..., None] + (hair * .55 + tone * .45) * (1 - fade[..., None]); atlas = atlas + (hair - atlas) * (hm * .88)[..., None]
    # ---- the neck line dissolves into plain skin
    nk = step(.034, .004, y - cut_y(z)) * hit; mot = (1 + noise(P.astype(F), 260.) * .02)[..., None]; ntone = tone * [.93, .90, .88]; beard = step(118, 80, L) * (z > -.02); atlas = atlas + (ntone * mot - atlas) * (nk * (1 - beard * step(.0, .016, y - cut_y(z))))[..., None]
    grown = atlas.copy(); m = hit.copy()                                                              # bleed colours past the islands' edges
    for _ in range(4):
        b = gaussian_filter(m * 1., 1); nw = (b > .02) & ~m; grown[nw] = np.stack([gaussian_filter(grown[..., c] * m, 1) for c in range(3)], -1)[nw] / b[nw][:, None]; m |= nw
    Image.fromarray(np.clip(grown, 0, 255).astype(np.uint8)).save(OUT + '/head.webp', quality=88)
    lo, hi = np.floor(px[w > .01].min(0) - 6), np.ceil(px[w > .01].max(0) + 6); size = hi - lo; Image.fromarray(np.clip(ph, 0, 255).astype(np.uint8)).crop((*map(int, lo), *map(int, hi))).save(OUT + '/face.webp', quality=90)
    fuv = (px - lo) / size; fuv[:, 1] = 1 - fuv[:, 1]
    # ---- eyelid curves in picture space, for blinking
    eyes = []
    for up, dn in (((33, 246, 161, 160, 159, 158, 157, 173, 133), (33, 7, 163, 144, 145, 153, 154, 155, 133)), ((362, 398, 384, 385, 386, 387, 388, 466, 263), (362, 382, 381, 380, 374, 373, 390, 249, 263))):
        U, D = [(fit.to_photo(T[list(q)]) - lo) for q in (up, dn)]; c = (U[0] + U[-1]) / 2; ax = (U[-1] - U[0]) / 2; hw = np.hypot(*ax); ax = ax / hw; loc = lambda q: np.stack([(q - c) @ ax / hw, (q - c) @ [-ax[1], ax[0]] / hw], -1)
        fits = [np.polyfit(loc(q)[:, 0], loc(q)[:, 1], 4)[::-1].tolist() for q in (U, D)]; eyes.append({'c': c.tolist(), 'ax': ax.tolist(), 'hw': float(hw), 'up': fits[0], 'low': fits[1]})
    # ---- talking: lower lip and jaw
    my = (T[13, 1] + T[14, 1]) / 2; ax, y, z = np.abs(p[:, 0] - T[13, 0]), p[:, 1], p[:, 2]; jaw = step(.001, -.010, y - my) * step(.066, .028, ax) * step(-.01, .04, z) * step(cut_y(z), cut_y(z) + .022, y); m = np.zeros_like(p); m[:, 1] = -.0062 * jaw; m[:, 2] = -.0016 * jaw
    np.savez(CACHE + '/head.npz', p=p, n=n, t=t, uv=np.c_[uv[:, 0], 1 - uv[:, 1]], fuv=fuv, pw=w, jaw=m); NN = normals_of(NP, NT, np.arange(len(NP)).reshape(-1, 73)[:, np.r_[0:72, 0]].ravel()); mt = 1 + noise(NP.astype(F), 60.) * .03
    np.savez(CACHE + '/neck.npz', p=NP, n=NN, t=NT, c=np.clip(((ntone / 255) ** 2.2)[None] * mt[:, None], 0, 1)); json.dump({'size': size.tolist(), 'eyes': eyes}, open(CACHE + '/fit/blink.json', 'w')); print('head', len(p), len(t), 'photo share', round((w > .5).mean(), 2), 'tone', tone.round())
if __name__ == '__main__': run()
