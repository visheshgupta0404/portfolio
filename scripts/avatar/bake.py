"""Moves the portrait's detail onto the fitted head: skin and beard, and hair with its outline."""
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates, label, binary_dilation, binary_closing, gaussian_filter1d
from sdf import *
import head, fit

CACHE = os.environ.get('AVATAR_CACHE', '.wrangler/avatar'); OUT = 'public/models'
PHOTO = np.asarray(Image.open(CACHE + '/fit/photo.png').convert('RGB'), float); LUM = PHOTO @ [.299, .587, .114]
def look(img, uv):
    c = [uv[..., 1], uv[..., 0]]; return np.stack([map_coordinates(img[..., i], c, order=1, mode='nearest') for i in range(img.shape[-1])], -1) if img.ndim == 3 else map_coordinates(img, c, order=1, mode='nearest')
def big(a, w, h): return np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.BICUBIC))

# ---- eyes ----
def eyes():
    """Eyeball centre and size: behind the measured lids, centred on the measured corners."""
    out = []
    for a, b in ((362, 263), (133, 33)):
        ca, cb = fit.T[a], fit.T[b]; s = 1 if fit.T[a, 0] > 0 else -1; c0 = np.array([.0305 * s, -.0005, .0645]); mid = (ca + cb) / 2
        k = np.linalg.norm(ca - cb) / (.0316 * fit.SHAPE[0]); c = fit.warp(c0[None])[0]
        front = fit.warp(np.array([[.0305 * s, -.0005, .0645 + .0165]]))[0]; r = float(.0165 * np.clip(k, .85, 1.1)); c = np.array([mid[0], front[1], front[2] - r]); out.append({'at': [round(float(x), 5) for x in c], 'r': round(r, 5)})
    return out

# ---- hair shape ----
C = np.array([0, .030]) ; PHI = np.radians(np.arange(-8, 189, 2.))
def photo_hair():
    """Dark region above the eyes in the portrait, and its outer and inner radius per direction."""
    eye = fit.to_photo(fit.T[[33, 263]])[:, 1].mean(); m = gaussian_filter(LUM, 1.5) < 82; m[int(eye) - 4:] = False
    l, n = label(m); size = np.bincount(l.ravel()); size[0] = 0; m = binary_closing(l == size.argmax(), iterations=22)
    r = np.linspace(.02, .17, 600); outer, inner = [], []
    for a in PHI:
        q = np.stack([C[0] + np.cos(a) * r, C[1] + np.sin(a) * r, np.full_like(r, .04)], -1); v = look(m.astype(float), fit.to_photo(q)) > .5
        outer.append(r[v].max() if v.any() else np.nan); inner.append(r[v].min() if v.any() else np.nan)
    f = lambda a: gaussian_filter1d(np.interp(PHI, PHI[~np.isnan(a)], a[~np.isnan(a)]), 1.2)
    return m, f(np.array(outer)), f(np.array(inner))
MASK, OUTER, INNER = photo_hair()
def fit_hair(p, n, t):
    q = fit.warp(p); d = q[:, :2] - C; r = np.linalg.norm(d, axis=1); a = np.arctan2(d[:, 1], d[:, 0]); a = np.where(a < -np.pi / 2, a + 2 * np.pi, a)
    front = q[:, 2] > .035; o, i = [], []
    for x in PHI:
        s = np.abs(a - x) < np.radians(3); o.append(r[s].max() if s.any() else np.nan); s &= front; i.append(np.quantile(r[s], .02) if s.any() else np.nan)
    f = lambda a: gaussian_filter1d(np.interp(PHI, PHI[~np.isnan(a)], a[~np.isnan(a)]), 1.2)
    o, i = f(np.array(o)), f(np.array(i)); at = lambda v: np.interp(a, PHI, v); k = at(OUTER) / at(o)
    u = np.clip((r - at(i)) / np.maximum(at(o) - at(i), .004), 0, 1); rf = at(INNER) + u * (at(OUTER) - at(INNER))
    rb = r * (1 + (k - 1) * step(.35, 1, r / at(o))); w = step(.015, .055, q[:, 2]) * step(np.radians(8), np.radians(24), a) * step(np.radians(172), np.radians(156), a)
    low = step(np.radians(-14), np.radians(4), a) * step(np.radians(194), np.radians(176), a)
    r2 = r + ((rb * (1 - w) + rf * w) - r) * low; q[:, :2] = C + d * (r2 / np.maximum(r, 1e-6))[:, None]
    m = np.zeros_like(q); fn = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]])
    for c in range(3): np.add.at(m, t[:, c], fn)
    m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12); return q.astype(F), m.astype(F)
AXIS = np.array([0, .5, 1.]) / np.sqrt(1.25)
def hair_uv(p):
    """One round chart centred on the fringe, so there is no seam where people look."""
    d = np.asarray(p, float) - [0, .03, 0]; d /= np.linalg.norm(d, axis=1, keepdims=True); ang = np.arccos(np.clip(d @ AXIS, -1, 1)); up = np.cross(AXIS, [1, 0, 0]) * -1; x, y = d[:, 0], d @ (-up if up[1] < 0 else up)
    s = np.maximum(np.hypot(x, y), 1e-9); return np.stack([.5 + x / s * ang / np.pi * .5, .5 + y / s * ang / np.pi * .5], -1).astype(F)
def raster(uv, t, attr, size):
    out = np.zeros((size, size, attr.shape[1])); hit = np.zeros((size, size), bool); q = np.stack([uv[:, 0], 1 - uv[:, 1]], -1) * size - .5
    for a, b, c in t:
        A, B, Cc = q[a], q[b], q[c]; x0, y0 = np.floor(np.minimum(np.minimum(A, B), Cc)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(A, B), Cc)).astype(int)
        if x1 - x0 > 90 or y1 - y0 > 90: continue
        x0, y0 = max(x0, 0), max(y0, 0); X, Y = np.meshgrid(np.arange(x0, min(x1 + 1, size)), np.arange(y0, min(y1 + 1, size))); den = (B[0] - A[0]) * (Cc[1] - A[1]) - (Cc[0] - A[0]) * (B[1] - A[1])
        if abs(den) < 1e-9: continue
        v = ((X - A[0]) * (Cc[1] - A[1]) - (Cc[0] - A[0]) * (Y - A[1])) / den; w = ((B[0] - A[0]) * (Y - A[1]) - (X - A[0]) * (B[1] - A[1])) / den; m = (v > -.02) & (w > -.02) & (v + w < 1.02)
        out[Y[m], X[m]] = (1 - v[m] - w[m])[:, None] * attr[a] + v[m][:, None] * attr[b] + w[m][:, None] * attr[c]; hit[Y[m], X[m]] = True
    return out, hit
def bake_hair():
    d = np.load(CACHE + '/hair.npz'); p, n = fit_hair(d['p'], d['n'], d['t']); a, hit = raster(hair_uv(d['p']), d['t'], np.concatenate([p, n, d['p']], 1), 1024); q, m, o = a[..., :3], a[..., 3:6], a[..., 6:]
    uv = fit.to_photo(q); real = look(PHOTO, uv); inside = look(gaussian_filter(MASK.astype(float), 3), uv)
    w = step(.15, .42, m[..., 2]) * step(.45, .85, inside) * hit
    x, y, z = o[..., 0], o[..., 1], o[..., 2]; f = (o @ np.array([.66, 0, .75]))[..., None]; v = (o @ np.array([-.5, .6, .6]))[..., None]; g = np.concatenate([f * 900, v * 60, f * 0 + 3], -1).astype(F)
    s = noise(g, 1.) * .55 + noise(g * np.array([2.3, 1.5, 1], F), 1.) * .35; tone = np.median(PHOTO[MASK], axis=0); made = tone * (1 + s[..., None] * .55)
    col = made + (real - made) * w[..., None]; col[~hit] = tone; Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(OUT + '/hair.webp', quality=86); print('hair tone', tone.round(), 'from photo', round((w > .5).sum() / hit.sum(), 2))

# ---- skin ----
def face_area():
    e = [tuple(x) for x in fit._f['topo']['sets']['oval']]; nxt = dict(e); o = [e[0][0]]
    while nxt.get(o[-1]) not in (None, o[0]): o.append(nxt[o[-1]])
    im = Image.new('L', (PHOTO.shape[1], PHOTO.shape[0])); ImageDraw.Draw(im).polygon([tuple(x) for x in fit.to_photo(fit.T[o])], fill=1); m = np.asarray(im) > 0; up = int(fit.to_photo(fit.T[[10]])[0, 1]); top = binary_dilation(m, iterations=60); top[up + 60:] = False
    return gaussian_filter((binary_dilation(m, iterations=4) | top).astype(float), 5)
def bake_skin():
    d = np.load(CACHE + '/paint-map.npz'); p, col, beard, rough = d['p'], d['col'].astype(float), d['beard'], d['rough']; h, w = p.shape[:2]; sm = p[::3, ::3]
    q = fit.warp(sm); du, dv = np.gradient(q, axis=1), np.gradient(q, axis=0); n = np.cross(dv, du); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-12); n *= np.sign((n * (q - [0, 0, -.012]))[..., [0, 2]].sum(-1, keepdims=True))
    Q = np.stack([big(q[..., i], w, h) for i in range(3)], -1); nz = big(gaussian_filter(n[..., 2], 1), w, h); uv = fit.to_photo(Q); real = look(PHOTO, uv)
    chin = fit.T[152, 1]; ear = (np.abs(p[..., 0]) > .069) & (p[..., 2] < .015); g = look(face_area(), uv) * (1 - look(gaussian_filter(binary_dilation(MASK, iterations=5).astype(float), 5), uv)) * step(.30, .62, nz) * step(chin - .006, chin + .006, Q[..., 1]) * ~ear
    g = gaussian_filter(np.minimum(g, 1), 6) * (g > 0)
    # even out the portrait's own light and shade, judged on bare skin only
    lum = real @ [.299, .587, .114]; bare = (g > .5) * (beard < .1) * (lum > 95) * 1.; blur = lambda a, s=70: gaussian_filter(a, s); low = blur(lum * bare) / np.maximum(blur(bare), 1e-3); mean = (lum * bare).sum() / bare.sum()
    real = real * np.clip((mean / np.maximum(low, 40)) ** .65, .75, 1.35)[..., None]
    base = np.array([(real[..., i] * bare).sum() / bare.sum() for i in range(3)]); mine = np.array([(col[..., i] * bare).sum() / bare.sum() for i in range(3)]); soft = gaussian_filter(beard, 7) * .55 + beard * .45; fine = noise(p * np.array([1, .5, 1], F), 430.)
    skin = np.where(beard[..., None] > .02, base * (1 + noise(p, 60.) * .02)[..., None], col * base / mine); ap = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; cup = np.exp(-(((ap - [.078, -.026, -.010]) / [.02, .013, .008]) ** 2).sum(-1)) * ear; skin = skin * np.where(ear, .92, 1)[..., None] * (1 - np.array([.38, .48, .52]) * cup[..., None])
    skin = skin + (np.array([37, 29, 27]) * (1 + .35 * fine)[..., None] - skin) * np.clip(soft * (.80 + .22 * fine), 0, 1)[..., None]
    out = skin + (real - skin) * g[..., None]
    # rims hidden inside the mouth and eyelids must not carry teeth or eye colour
    x, y = np.abs(p[..., 0]), p[..., 1]; s = np.clip(x / head.MW, 0, 1); fr = p[..., 2] > .03
    mouth = step(.0010, -.0004, np.maximum(np.maximum(y - head.up_y(s), head.lo_y(s) - y), x - head.MW)) * fr; e = step(.0007, -.0004, head.eye_gap(head.fold(p)) / .8) * fr
    out = out + (np.array([96, 44, 40]) - out) * mouth[..., None]; out = out + (np.array([34, 22, 18]) - out) * e[..., None]
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(OUT + '/face.webp', quality=90)
    dark = step(110, 60, out @ [.299, .587, .114]); r = np.where(g > .3, 150 + 60 * dark, rough); Image.fromarray(np.clip(gaussian_filter(r, 3), 0, 255).astype(np.uint8)).resize((512, 384)).save(OUT + '/face-rough.webp', quality=80); print('skin tone', base.round())
# ---- teeth: the portrait's own smile ----
def _mouth():
    q = fit.to_photo(fit.T[[61, 291, 0, 17]]); return q.min(0) - 14, q.max(0) + 14
def teeth_uv(p): a, b = _mouth(); u = (fit.to_photo(np.asarray(p, float)) - a) / (b - a); return np.stack([u[:, 0], 1 - u[:, 1]], -1).astype(F)
def bake_teeth(): a, b = _mouth(); Image.fromarray(PHOTO.astype(np.uint8)).crop((*map(int, a), *map(int, b))).save(OUT + '/smile.webp', quality=90)
def run(): bake_skin(); bake_hair(); bake_teeth()
