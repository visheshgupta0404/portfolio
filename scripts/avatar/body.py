"""Body and outfit, in world metres, standing with the arms 35 degrees out: light grey ribbed half-zip with a collar,
dark loose jeans, watch on the right wrist, steel kada on the left."""
from sdf import *

A0 = np.radians(35); SH = v(.183, 1.415, -.012); UP, FO = .285, .255
AX = v(np.sin(A0), -np.cos(A0), 0); EL = SH + AX * UP; WR = EL + AX * FO; NO = v(-np.cos(A0), -np.sin(A0), 0)   # NO: towards the palm
HS, HEAD = 1.62, v(0, 1.745, .002)                             # a cartoon-sized head
SOFT = .30                                                     # how deep the cloth folds are (1 = realistic)
BONES = [('pelvis', None, (0, .95, 0)), ('chest', 'pelvis', (0, 1.12, -.01)), ('head', 'chest', (0, 1.50, -.014))]
for s, k in (('l', 1), ('r', -1)):
    m = lambda q: (float(q[0]) * k, float(q[1]), float(q[2]))
    BONES += [(s + 'Sh', 'chest', m(SH)), (s + 'El', s + 'Sh', m(EL)), (s + 'Hand', s + 'El', m(WR)),
              (s + 'Idx', s + 'Hand', m(WR + AX * .092 + v(0, 0, .028))), (s + 'Idx2', s + 'Idx', m(WR + AX * .124 + v(0, 0, .029))),
              (s + 'Fin', s + 'Hand', m(WR + AX * .092 + v(0, 0, -.010))), (s + 'Fin2', s + 'Fin', m(WR + AX * .126 + v(0, 0, -.012))),
              (s + 'Thumb', s + 'Hand', m(WR + AX * .030 + v(0, 0, .030)))]
for s, k in (('l', 1), ('r', -1)): BONES += [(s + 'Hip', 'pelvis', (.092 * k, .90, 0)), (s + 'Knee', s + 'Hip', (.098 * k, .47, 0)), (s + 'Foot', s + 'Knee', (.102 * k, .075, -.012))]
ID = {b[0]: i for i, b in enumerate(BONES)}

def fold(p): return np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
def arm(q):
    """Arm space: distance along the arm from the shoulder, towards the palm, and forward."""
    d = q - SH; return d @ AX, d @ NO, d[..., 2]
def oval(x, z, a, b, n=2.4):
    k = (np.abs(x / a) ** n + np.abs(z / b) ** n) ** (1 / n); return (k - 1) * np.minimum(a, b) * .92

# ---- half-zip ----
def neck_ring(p):
    """Angle and distance round the neck, which leans slightly forward."""
    z = p[..., 2] + .012 - (p[..., 1] - 1.48) * .25; x = p[..., 0]; return np.arctan2(np.abs(x), z), np.sqrt((x / .97) ** 2 + z * z)
def torso(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    a = np.interp(y, [.86, .90, .94, 1.0, 1.10, 1.22, 1.34, 1.42, 1.50], [.178, .182, .184, .180, .173, .181, .192, .180, .120]).astype(F)
    b = np.interp(y, [.86, .90, .94, 1.0, 1.10, 1.22, 1.34, 1.42, 1.50], [.124, .128, .132, .129, .121, .128, .132, .118, .085]).astype(F)
    d = oval(x, z + .004, a, b); d = np.maximum(d, np.maximum(.885 - y, y - 1.49))
    q = fold(p); d = smin(d, cap(q, (.040, 1.436, -.016), (.168, 1.404, -.014), .050, .052), .045)
    return smin(d, ell(q, (.080, 1.315, .070), (.085, .062, .052)), .05)
def top(p, open_=True):
    q = fold(p); L, N, Z = arm(q); d = torso(p)
    r = np.interp(L, [-.05, .05, .20, .285, .36, .44, .472, .488, .520], [.040, .053, .054, .050, .050, .048, .044, .036, .035]).astype(F)
    s = np.maximum(np.sqrt(N * N + (Z * 1.03) ** 2) - r, np.maximum(-.05 - L, L - .516)) * .95
    d = smin(d, s, .060)
    # soft knit folds: rings above the cuff and in the elbow, drapes at the waist and under the arms
    f = np.sin(L * 125 + 2.2 * noise(p, 14) + N * 26) * .0030 * step(.34, .44, L) * step(.486, .465, L)
    f = f + np.sin(L * 95 + 2 * noise(p, 11) - N * 34) * .0024 * np.exp(-((L - .28) / .055) ** 2)
    w = step(.10, .0, L); y = p[..., 1]
    f = f + (noise(p * v(1, .55, 1), 13) * .0050 + np.sin(y * 70 + q[..., 0] * 34 + 2.5 * noise(p, 9)) * .0022 * step(1.10, .97, y)) * w * step(1.40, 1.25, y) * step(.925, .955, y)
    d = d - f * SOFT
    if open_:
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; th, rho = neck_ring(p)
        d = smax(d, -np.maximum(rho - .0700, 1.38 - y), .006)                                  # neck hole
        d = smax(d, -np.maximum(np.maximum(np.abs(x) - np.clip((y - 1.355) * .30, 0, .1), -z + .02), 1.352 - y) * .9, .003)   # open zip
    return d
def collar(p):
    """A folded collar that rests on the sweater: a stand round the neck, and a flap that falls to points in front."""
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; th, rho = neck_ring(p); fr = step(1.15, .35, th); T = torso(p)
    w = .036 + .024 * fr; h = .0045 + .0260 * step(.070 + w * .8, .070, rho)
    flap = np.maximum(np.abs(T - h) - .0030, np.maximum(.068 - rho, rho - .070 - w)) * .85
    stand = np.maximum(np.abs(rho - .0705) - .0030, np.maximum(T - h, 1.40 - y)) * .85
    d = np.maximum(smin(flap, stand, .006), 1.34 - y)
    gap = np.clip((y - 1.352) * .36, .004, .1) + .003
    return smax(d, -np.maximum(np.abs(x) - gap, -z), .003)

# ---- jeans and shoes ----
def jeans(p):
    q = fold(p); x, y, z = q[..., 0], q[..., 1], q[..., 2]
    hip = np.maximum(oval(p[..., 0], z + .004, np.interp(y, [.74, .84, .93, .99], [.150, .160, .152, .140]).astype(F), np.interp(y, [.74, .84, .93, .99], [.080, .104, .104, .096]).astype(F)), np.maximum(.80 - y, y - .985))
    cx = np.interp(y, [.05, .47, .90], [.104, .099, .088]); cz = np.interp(y, [.03, .20, .47, .90], [-.004, -.010, .004, -.002])
    r = np.interp(y, [.02, .06, .20, .47, .70, .90], [.093, .092, .082, .080, .092, .080]).astype(F)
    leg = np.maximum(oval(x - cx, z - cz, r * .93, r * 1.06, 2.2), np.maximum(.024 - y, y - .92))
    d = smin(hip, leg, .050); d = smax(d, -(cap(p, (0, .30, 0), (0, .770, 0), .004, .002)), .010)
    f = np.sin(y * 105 + (z * 22) + 2.6 * noise(p, 13)) * .0042 * np.exp(-((y - .085) / .060) ** 2)
    f = f + np.sin(y * 74 - z * 40 + 2.2 * noise(p, 11)) * .0030 * np.exp(-((y - .47) / .075) ** 2) + np.sin(y * 60 + x * 75 + noise(p, 9) * 2) * .0030 * np.exp(-((y - .82) / .055) ** 2)
    d = d - (f + noise(p * v(1, .4, 1), 16) * .0036) * SOFT
    # the waistband stays inside the sweater
    inner = oval(p[..., 0], z + .004, np.float32(.168), np.float32(.114)); return np.where(y > .87, smax(d, inner + step(.90, .87, y) * .03 * -1, .004), d)
def shoes(p):
    q = fold(p); q = roty(q, -.10, (.104, 0, -.01)); x, y, z = q[..., 0] - .104, q[..., 1], q[..., 2]
    w = np.interp(z, [-.10, -.04, .03, .10, .16], [.034, .037, .041, .047, .040]).astype(F); h = np.interp(z, [-.09, -.02, .05, .10, .16], [.105, .100, .078, .058, .042]).astype(F)
    up = smax(oval(x, z - .046, w, np.full_like(w, .126), 2.8), y - h, .022)
    return smax(up, .022 - y, .003)
def soles(p):
    q = fold(p); q = roty(q, -.10, (.104, 0, -.01)); x, y, z = q[..., 0] - .104, q[..., 1], q[..., 2]
    w = np.interp(z, [-.10, -.04, .03, .10, .16], [.038, .041, .045, .051, .044]).astype(F)
    return smax(oval(x, z - .046, w, np.full_like(w, .132), 2.8), np.abs(y - .015 - .006 * step(.11, .18, z)) - .015, .006)

# ---- hands ----
FING = [('i', .0280, .040, .032, .0088), ('m', .0085, .044, .036, .0090), ('r', -.0108, .041, .033, .0086), ('p', -.0290, .032, .027, .0076)]
def hand_parts(q):
    """Left hand in arm space (origin at the wrist). Relaxed, slightly curled."""
    L, N, Z = arm(q); P = np.stack([L - UP - FO, N, Z], -1)
    palm = smin(rbox(P, (.052, .002, -.001), (.046, .0140, .0390), .0135), cap(P, (-.09, 0, 0), (.010, 0, 0), .0270, .0245), .024)
    palm = smin(palm, ell(P, (.034, .008, .024), (.026, .013, .016)), .012); out = [palm]
    for _, z, a, b, r in FING:
        k = (.0905 - abs(z - .006) * .16, .0005, z); e1 = (k[0] + a * .985, .0075, z * 1.05); e2 = (e1[0] + b * .88, .0075 + b * .46, z * 1.05)
        out.append(smin(cap(P, k, e1, r * 1.08, r), cap(P, e1, e2, r, r * .80), .003))
    out.append(smin(cap(P, (.022, .004, .024), (.056, .010, .053), .0135, .0108), cap(P, (.056, .010, .053), (.084, .014, .060), .0108, .0086), .005))
    return out, P
def hands(p):
    o, _ = hand_parts(fold(p)); d = o[0]
    for f in o[1:]: d = smin(d, f, .0065)
    return smax(d, -.075 - (arm(fold(p))[0] - UP - FO), .001)

# ---- which bone moves which point ----
def pick(W):
    W = np.maximum(W, 0); W = W / np.maximum(W.sum(-1, keepdims=True), 1e-9); j = np.argsort(-W, -1)[:, :4]; w = np.take_along_axis(W, j, -1); return j, w / w.sum(-1, keepdims=True)
def weights(p, kind):
    W = np.zeros((len(p), len(BONES))); q = fold(p); L, N, Z = arm(q); y = p[:, 1]
    if kind == 'legs':
        up = step(.965, .860, y) * step(-.004, .030, q[:, 0]) ; kn = step(.53, .41, y); ft = step(.10, .05, y) * 0
    for s, k in (('l', 1), ('r', -1)):
        side = p[:, 0] * k > 0; g = lambda n: ID[s + n]
        if kind == 'top':
            a = step(-.050, .110, L + np.minimum(N, 0) * .75) * step(.135, .070, N) * step(.085, .150, q[:, 0]); e = step(UP - .050, UP + .050, L)
            W[side, g('Sh')] = (a * (1 - e))[side]; W[side, g('El')] = (a * e)[side]
        if kind == 'hand':
            o, P = hand_parts(q); D = np.stack(o, -1); near = D[:, 1:].argmin(-1); l = P[:, 0]
            in_f = step(.006, -.002, D[:, 1:].min(-1) - D[:, 0]) * np.where(near == 4, step(.020, .045, l), step(.082, .100, l))
            hd = step(-.030, .012, l); two = np.where(near == 4, 0, step(.118, .136, l)); I = near == 0; T = near == 4; R = ~I & ~T
            W[side, g('El')] = (1 - hd)[side]; W[side, g('Hand')] = (hd * (1 - in_f))[side]
            for m, a, b in ((I, 'Idx', 'Idx2'), (R, 'Fin', 'Fin2')): W[side & m, g(a)] = (hd * in_f * (1 - two))[side & m]; W[side & m, g(b)] = (hd * in_f * two)[side & m]
            W[side & T, g('Thumb')] = (hd * in_f)[side & T]
        if kind == 'legs': W[side, g('Hip')] = (up * (1 - kn))[side]; W[side, g('Knee')] = (up * kn)[side]
        if kind == 'foot': W[side, g('Foot')] = 1
    rest = 1 - W.sum(-1); c = step(.98, 1.24, y) if kind != 'neck' else 1
    if kind == 'neck': h = step(1.440, 1.520, y); W[:, ID['head']] = h; W[:, ID['chest']] = 1 - h
    elif kind == 'legs': W[:, 0] = rest
    else: W[:, ID['chest']] += rest * c; W[:, 0] += rest * (1 - c)
    return pick(W)

def unwrap(p, n, t, region, uvs, periods):
    """Texture coordinates per region, splitting points where a pattern wraps or two regions meet."""
    r = region[t].sum(1) * 2 // 3; r = np.where(region[t].sum(1) >= 2, 1, 0) if region.max() < 2 else region[t].max(1)
    U = np.stack([uvs[k][t] for k in range(len(uvs))])[r, np.arange(len(t))]                       # (tris, 3, 2)
    per = np.array(periods)[r][:, None]; U[..., 0] -= np.round((U[..., 0] - U[:, :1, 0]) / per) * per
    key = np.concatenate([t.reshape(-1, 1), np.round(U.reshape(-1, 2) * 4096)], 1); _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    src = t.reshape(-1)[i]; return src, inv.reshape(-1, 3).astype(np.int32), U.reshape(-1, 2)[i].astype(F)

def pack_part(m, kind, uv=None, c=None):
    p, n, t = m
    if uv: src, t, U = unwrap(p, n, t, *uv(p)); p, n = p[src], n[src]
    j, w = weights(p, kind); o = dict(p=p, n=n, t=t, j=j, w=w)
    if uv: o['uv'] = U
    if c: o['c'] = c(p, n)
    return o
def top_uv(p):
    q = fold(p); L, N, Z = arm(q); R = ((L > .02) & (N < .085) & (q[:, 0] > .150)).astype(int); T = .0125
    a = np.arctan2(p[:, 0], p[:, 2] + .004); b = np.arctan2(Z, N); n1, n2 = 88, 30
    return R, [np.stack([a / (2 * np.pi) * n1, p[:, 1] / T], -1), np.stack([b / (2 * np.pi) * n2, L / T], -1)], [n1, n2]
def leg_uv(p):
    s = np.sign(p[:, 0]); a = np.arctan2(p[:, 0] - s * .098, p[:, 2]); return np.zeros(len(p), int), [np.stack([a / (2 * np.pi) * 8, p[:, 1] * 14], -1)], [8]
def shade_top(p, n):
    y = p[:, 1]; q = fold(p); L = arm(q)[0]; k = 1 - .10 * step(.945, .925, y) * (L < .1) - .10 * step(.474, .488, L); return np.repeat(np.clip(k + noise(p, 7) * .03, 0, 1)[:, None], 3, 1)
def shade_legs(p, n):
    y, z = p[:, 1], p[:, 2]; fade = np.exp(-((y - .66) / .15) ** 2) * step(.0, .07, z) * .55 + np.exp(-((y - .47) / .06) ** 2) * step(.02, .07, z) * .35 + noise(p, 18) * .12
    base = np.array([.56, .58, .62]); return np.clip(base * (.80 + .75 * np.clip(fade, -.3, 1))[:, None], 0, 1)

PARTS = {
    'top': lambda: pack_part(mesh(top, (-.56, .87, -.17), (.56, 1.53, .18), .0036, 26000), 'top', top_uv, shade_top),
    'collar': lambda: pack_part(mesh(collar, (-.13, 1.39, -.13), (.13, 1.535, .16), .0016, 7000), 'top', top_uv),
    'jeans': lambda: pack_part(mesh(jeans, (-.22, .01, -.16), (.22, 1.0, .16), .0040, 16000), 'legs', leg_uv, shade_legs),
    'shoes': lambda: pack_part(mesh(shoes, (-.20, -.005, -.14), (.20, .12, .20), .0026, 5000), 'foot'),
    'soles': lambda: pack_part(mesh(soles, (-.20, -.006, -.14), (.20, .05, .21), .0026, 3000), 'foot'),
    'hands': lambda: pack_part(mesh(hands, (.40, .78, -.07), (.66, 1.06, .09), .0016, 9000), 'hand'),
}

def _hands():
    p, n, t = mesh(hands, (.40, .76, -.07), (.68, 1.08, .09), .0016, 8000); f = np.array([-1, 1, 1], F)
    return pack_part((np.concatenate([p, p * f]), np.concatenate([n, n * f]), np.concatenate([t, t[:, ::-1] + len(p)])), 'hand')
PARTS['hands'] = _hands
