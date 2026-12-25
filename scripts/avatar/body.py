"""Body and outfit, in world metres, standing with the arms 35 degrees out: light grey ribbed half-zip with a collar,
dark straight jeans, watch on the right wrist, steel kada on the left."""
from scipy.interpolate import PchipInterpolator
from scipy.sparse import coo_matrix
from sdf import *
from toon import lin

A0 = np.radians(35); SH = v(.183, 1.415, -.012); UP, FO = .285, .255
AX = v(np.sin(A0), -np.cos(A0), 0); EL = SH + AX * UP; WR = EL + AX * FO; NO = v(-np.cos(A0), -np.sin(A0), 0)   # NO: towards the palm
HS, HEAD = 1.43, v(0, 1.722, .002)                             # slightly larger than life
HK = 1.06                                                      # and slightly large hands, so gestures read well
# Fingers: name, knuckle (along the hand, across it), how far it fans out, the three bone lengths, thickness.
FING = [('Idx', .0920, .0285, .07, (.042, .025, .019), .0084), ('Mid', .0960, .0095, .01, (.046, .029, .020), .0087), ('Rng', .0920, -.0095, -.05, (.042, .027, .020), .0083), ('Pky', .0830, -.0275, -.13, (.033, .020, .017), .0072)]
def chain(l, z, fan, ls, bend=.10):
    """Joint positions of a finger in hand space (along, towards the palm, forward), resting almost straight."""
    q = [np.array([l, .0015, z])]; a = .04
    for n in ls: a += bend; q.append(q[-1] + n * np.array([np.cos(a) * np.cos(fan), np.sin(a), np.cos(a) * np.sin(fan)]))
    return q
CH = {n: chain(l, z, fan, ls) for n, l, z, fan, ls, _ in FING}
CH['Thumb'] = [np.array(q) for q in ((.018, .006, .020), (.049, .013, .041), (.076, .016, .053), (.099, .018, .059))]
RAD = {**{n: r for n, _, _, _, _, r in FING}, 'Thumb': .0100}
hand_at = lambda q: WR + (AX * float(q[0]) + NO * float(q[1]) + v(0, 0, 1) * float(q[2])) * HK
BONES = [('pelvis', None, (0, .95, 0)), ('chest', 'pelvis', (0, 1.12, -.01)), ('head', 'chest', (0, 1.50, -.014))]
for s, k in (('l', 1), ('r', -1)):
    m = lambda q: (float(q[0]) * k, float(q[1]), float(q[2]))
    # Collar bone, then two bones each for the upper arm and forearm: the second one only twists, so sleeves turn evenly.
    BONES += [(s + 'Clav', 'chest', m(v(.030, 1.430, -.004))), (s + 'Sh', s + 'Clav', m(SH)), (s + 'Sh2', s + 'Sh', m(SH + AX * .15)), (s + 'El', s + 'Sh2', m(EL)), (s + 'El2', s + 'El', m(EL + AX * .15)), (s + 'Hand', s + 'El2', m(WR))]
    for n, q in CH.items(): BONES += [(s + n, s + 'Hand', m(hand_at(q[0]))), (s + n + '2', s + n, m(hand_at(q[1]))), (s + n + '3', s + n + '2', m(hand_at(q[2])))]
for s, k in (('l', 1), ('r', -1)): BONES += [(s + 'Hip', 'pelvis', (.092 * k, .90, 0)), (s + 'Knee', s + 'Hip', (.098 * k, .47, 0)), (s + 'Foot', s + 'Knee', (.102 * k, .075, -.012))]
ID = {b[0]: i for i, b in enumerate(BONES)}

def fold(p): return np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
def arm(q):
    """Arm space: distance along the arm from the shoulder, towards the palm, and forward."""
    d = q - SH; return d @ AX, d @ NO, d[..., 2]
def curve(x, xs, ys): return PchipInterpolator(xs, ys)(np.clip(x, xs[0], xs[-1])).astype(F)     # a smooth line through the given sizes
def oval(x, z, a, b, n=2.4):
    k = (np.abs(x / a) ** n + np.abs(z / b) ** n) ** (1 / n); return (k - 1) * np.minimum(a, b) * .92

def fold_noise(p, sx, sy, sz): return noise(p * v(sx, sy, sz), 1)
def ridge(a): return 1 - np.abs(a) * 1.6                       # soft crease lines
# ---- half-zip ----
def neck_ring(p):
    """Angle and distance round the neck, which leans slightly forward."""
    z = p[..., 2] + .012 - (p[..., 1] - 1.48) * .25; x = p[..., 0]; return np.arctan2(np.abs(x), z), np.sqrt((x / .97) ** 2 + z * z)
def torso(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; Y = [.86, .885, .915, .96, 1.05, 1.15, 1.25, 1.34, 1.41, 1.46, 1.50]
    a = curve(y, Y, [.163, .165, .171, .174, .167, .163, .171, .180, .172, .142, .112]); b = curve(y, Y, [.112, .114, .119, .121, .114, .111, .118, .123, .114, .098, .084])
    d = oval(x, z + .004, a, b, 2.25); d = smax(d, np.maximum(.885 - y, y - 1.49), .008)
    q = fold(p); d = smin(d, cap(q, (.044, 1.470, -.018), (.166, 1.409, -.014), .050, .052), .060)      # shoulders slope down from the neck
    return smin(d, ell(q, (.078, 1.318, .064), (.088, .066, .050)), .065)                                 # chest
def creases(p):
    """Where knitwear really folds: above the hem, under the arms, round the elbows and above the cuffs."""
    q = fold(p); L, N, Z = arm(q); x, y, z = p[..., 0], p[..., 1], p[..., 2]; w = noise(p, 7); body = step(.03, -.04, L)
    waist = np.sin(y * 105 + 3.2 * w + np.abs(x) * 14) * step(1.13, 1.00, y) * step(.925, .955, y) * .0021 * body * (.55 + .45 * noise(p, 11))
    pit = ridge(fold_noise(np.stack([x * .8 + y * .5, y - np.abs(x) * .9, z], -1), 9, 26, 9)) * np.exp(-(((q[..., 0] - .150) / .055) ** 2 + ((y - 1.27) / .085) ** 2)) * .0040
    elbow = np.sin(L * 128 + 2.6 * w + Z * 26) * np.exp(-((L - UP) / .062) ** 2) * (.0026 + .0018 * step(-.02, .03, N))
    cuff = np.sin(L * 165 + 3.0 * w) * np.exp(-((L - .435) / .036) ** 2) * .0020; upper = ridge(fold_noise(np.stack([L, N, Z], -1), 13, 22, 22)) * np.exp(-((L - .12) / .09) ** 2) * .0016
    return waist + pit + (elbow + cuff + upper) * (L > 0) * step(.14, .09, N)
def top(p, open_=True):
    q = fold(p); L, N, Z = arm(q); d = torso(p)
    r = curve(L, [-.05, .02, .09, .18, .285, .35, .43, .478, .500, .520], [.046, .0555, .0545, .0490, .0440, .0455, .0400, .0355, .0350, .0345])
    s = smax(np.sqrt(N * N + (Z * 1.02) ** 2) - r, np.maximum(-.05 - L, L - .516), .005)
    d = smin(d, s, .052) - creases(p)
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
    """Straight, clean trousers that follow the leg: fuller thigh, narrower knee, slight calf."""
    q = fold(p); x, y, z = q[..., 0], q[..., 1], q[..., 2]
    hip = np.maximum(ell(p, (0, .905, -.004), (.160, .150, .110)), y - .985)
    cx = curve(y, [.03, .25, .47, .70, .90], [.103, .102, .099, .094, .088]); cz = curve(y, [.03, .12, .32, .47, .70, .90], [-.006, -.010, -.012, .000, .004, -.002])
    r = curve(y, [.02, .10, .22, .34, .47, .60, .76, .90], [.0690, .0680, .0700, .0730, .0725, .0800, .0900, .0920])
    leg = smax(oval(x - cx, z - cz, r * .92, r * 1.06, 2.1), np.maximum(.026 - y, y - .92), .006)
    w = noise(p, 6); out = step(.02, .10, x)
    knee = np.sin(y * 92 + 2.8 * w + x * 20) * np.exp(-((y - .475) / .070) ** 2) * (.0022 + .0022 * step(.02, -.05, z)); hem = np.sin(y * 118 + 3.4 * w + z * 12) * step(.200, .090, y) * step(.024, .040, y) * .0034
    lap = ridge(noise(np.stack([y * 26 - x * 30, x * 7, z * 9], -1), 1)) * np.exp(-(((y - .835) / .055) ** 2 + ((x - .075) / .070) ** 2)) * .0042; thigh = ridge(noise(np.stack([x * 13 + y * 6, y * 5 - x * 7, z * 11], -1), 1)) * step(.42, .56, y) * step(.86, .72, y) * .0020
    d = smin(hip, leg, .055) - knee - hem - lap - thigh; d = smax(d, -(cap(p, (0, .30, 0), (0, .765, 0), .004, .002)), .012)
    inner = oval(p[..., 0], z + .004, np.float32(.158), np.float32(.106)); return np.where(y > .87, smax(d, inner + step(.90, .87, y) * .03 * -1, .004), d)   # the waistband stays inside the sweater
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
def hand_space(q): L, N, Z = arm(q); return np.stack([L - UP - FO, N, Z], -1) / HK
def hand_parts(P):
    palm = rbox(P, (.050, .0010, .0005), (.047, .0130, .0385), .0125)
    palm = smin(palm, ell(P * v(1, 1, 1), (-.012, 0, 0), (.060, .0215, .0265)), .026)                       # wrist
    palm = smin(palm, ell(P, (.036, .0095, .0210), (.030, .0120, .0165)), .012); palm = smin(palm, ell(P, (.040, .0085, -.0240), (.034, .0105, .0130)), .012)   # the two pads
    out = [palm]
    for n, q in CH.items():
        r = RAD[n]; k = (1.32, 1.06, 1.0, .80) if n == 'Thumb' else (1.08, 1.03, .95, .78); d = None
        for i in range(3): c = cap(P, q[i], q[i + 1], r * k[i], r * k[i + 1]); d = c if d is None else smin(d, c, .003)
        out.append(d)
    return out
def hands(p):
    P = hand_space(fold(p)); o = hand_parts(P); d = np.minimum.reduce(o[1:5]); d = smin(o[0], d, .0075); d = smin(d, o[5], .0100)
    return smax(d, -.070 - P[..., 0], .001) * HK
def paint_hands(p, n):
    """Skin with warmer knuckles, a paler palm and nails."""
    q = fold(p); P = hand_space(q); D = np.stack(hand_parts(P)[1:], -1); near = D.argmin(-1); m = n @ np.stack([AX, NO, v(0, 0, 1)], 1) * v(1, 1, 1); m = np.where(p[:, :1] < 0, (n * v(-1, 1, 1)) @ np.stack([AX, NO, v(0, 0, 1)], 1), m)
    c = np.repeat(lin(181, 125, 93)[None], len(p), 0).astype(F); mix = lambda c, k, t: c + (t - c) * k[:, None]
    c = mix(c, step(.35, .9, m[:, 1]) * .45, lin(206, 152, 122))
    for i, (name, J) in enumerate(CH.items()):
        w = near == i
        for j in (1, 2): c = mix(c, np.exp(-(length(P - J[j].astype(F)) / .0085) ** 2) * w * .35, lin(160, 94, 74))
        a, b = J[2].astype(F), J[3].astype(F); ax = (b - a) / length(b - a); s = (P - a) @ ax / length(b - a); back = -v(0, 1, 0) if name != 'Thumb' else v(.1, -.80, .45); side = np.abs((P - a) @ np.cross(ax, back))
        c = mix(c, w * step(.42, .56, s) * step(.55, .80, m @ (back / length(back))) * step(RAD[name] * .80, RAD[name] * .58, side) * .75, lin(226, 178, 160))
    return c

# ---- which bone moves which point ----
def pick(W):
    W = np.maximum(W, 0); W = W / np.maximum(W.sum(-1, keepdims=True), 1e-9); j = np.argsort(-W, -1)[:, :4]; w = np.take_along_axis(W, j, -1); return j, w / w.sum(-1, keepdims=True)
def spread(W, t, n):
    """Let each point's bones flow into its neighbours, so the surface bends evenly with no creases."""
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(W), len(W))).tocsr(); A.data[:] = 1; k = 1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    for _ in range(n): W = W * .5 + (A @ W) * k[:, None] * .5
    return W
SMOOTH = {'top': 34, 'legs': 16, 'hand': 5, 'foot': 0, 'neck': 6}
def weights(p, kind, t):
    W = np.zeros((len(p), len(BONES))); q = fold(p); L, N, Z = arm(q); y = p[:, 1]
    if kind == 'legs': up = step(.965, .850, y) * step(-.004, .030, q[:, 0]); kn = step(.54, .40, y)
    for s, k in (('l', 1), ('r', -1)):
        side = p[:, 0] * k > 0; g = lambda n: ID[s + n]
        def put(n, w): W[side, g(n)] = np.broadcast_to(w, (len(p),))[side]
        if kind == 'top':
            a = step(-.075, .105, L + np.minimum(N, 0) * .75) * step(.135, .070, N) * step(.085, .150, q[:, 0]); e = step(UP - .050, UP + .050, L); u = step(.02, .25, L); f = step(UP + .04, UP + .23, L)
            put('Sh', a * (1 - e) * (1 - u)); put('Sh2', a * (1 - e) * u); put('El', a * e * (1 - f)); put('El2', a * e * f)
            put('Clav', (1 - a) * step(.050, .150, q[:, 0]) * step(1.27, 1.40, y))
        if kind == 'hand':
            P = hand_space(q); D = np.stack(hand_parts(P), -1); near = D[:, 1:].argmin(-1); hd = step(-.030, .010, P[:, 0]); fin = np.zeros(len(p))
            for i, (n, J) in enumerate(CH.items()):
                J = [j.astype(F) for j in J]; ln = [length(J[j + 1] - J[j]) for j in range(3)]; s0 = (P - J[0]) @ ((J[1] - J[0]) / ln[0]); s1 = (P - J[1]) @ ((J[2] - J[1]) / ln[1]); s2 = (P - J[2]) @ ((J[3] - J[2]) / ln[2]); on = near == i
                w = (step(.004, .026, s0) * step(.012, .000, D[:, i + 1] - np.minimum(D[:, 0], 0)) if n == 'Thumb' else step(-.012, .010, s0)) * on; b, c = step(-.006, .006, s1), step(-.005, .005, s2); fin += w
                put(n, hd * w * (1 - b)); put(n + '2', hd * w * b * (1 - c)); put(n + '3', hd * w * b * c)
            put('El2', 1 - hd); put('Hand', hd * (1 - fin))
        if kind == 'legs': put('Hip', up * (1 - kn)); put('Knee', up * kn)
        if kind == 'foot': put('Foot', 1)
    rest = np.maximum(1 - W.sum(-1), 0)
    if kind == 'neck': h = step(1.440, 1.530, y); W[:, ID['head']] = h; W[:, ID['chest']] = 1 - h
    elif kind == 'legs': W[:, 0] += rest
    elif kind == 'top': c = step(.96, 1.26, y); W[:, ID['chest']] += rest * c; W[:, 0] += rest * (1 - c)
    return pick(spread(W, t, SMOOTH[kind]))

def unwrap(p, n, t, region, uvs, periods):
    """Texture coordinates per region, splitting points where a pattern wraps or two regions meet."""
    r = region[t].sum(1) * 2 // 3; r = np.where(region[t].sum(1) >= 2, 1, 0) if region.max() < 2 else region[t].max(1)
    U = np.stack([uvs[k][t] for k in range(len(uvs))])[r, np.arange(len(t))]                       # (tris, 3, 2)
    per = np.array(periods)[r][:, None]; U[..., 0] -= np.round((U[..., 0] - U[:, :1, 0]) / per) * per
    key = np.concatenate([t.reshape(-1, 1), np.round(U.reshape(-1, 2) * 4096)], 1); _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    src = t.reshape(-1)[i]; return src, inv.reshape(-1, 3).astype(np.int32), U.reshape(-1, 2)[i].astype(F)

def pack_part(m, kind, uv=None, c=None):
    p, n, t = m; j, w = weights(p, kind, t)
    if uv: src, t, U = unwrap(p, n, t, *uv(p)); p, n, j, w = p[src], n[src], j[src], w[src]
    o = dict(p=p, n=n, t=t, j=j, w=w)
    if uv: o['uv'] = U
    if c: o['c'] = c(p, n)
    return o
def top_uv(p):
    q = fold(p); L, N, Z = arm(q); R = ((L > .02) & (N < .085) & (q[:, 0] > .150)).astype(int); T = .0110
    a = np.arctan2(p[:, 0], p[:, 2] + .004); b = np.arctan2(Z, N); n1, n2 = 108, 32
    return R, [np.stack([a / (2 * np.pi) * n1, p[:, 1] / T], -1), np.stack([b / (2 * np.pi) * n2, L / T], -1)], [n1, n2]
def leg_uv(p):
    s = np.sign(p[:, 0]); a = np.arctan2(p[:, 0] - s * .098, p[:, 2]); return np.zeros(len(p), int), [np.stack([a / (2 * np.pi) * 8, p[:, 1] * 14], -1)], [8]
def shade_top(p, n):
    y = p[:, 1]; L = arm(fold(p))[0]; k = 1 - .10 * step(.934, .926, y) * (L < .1) - .10 * step(.476, .484, L); return np.repeat((np.clip(k, 0, 1) * ao(lambda q: np.minimum(top(q), collar(q)), p, n))[:, None], 3, 1)       # ribbed hem and cuffs, a touch darker
def seams(p):
    """Stitched lines down the sides, round the hems, the fly and the pockets."""
    q = fold(p); x, y, z = q[:, 0], q[:, 1], q[:, 2]; line = lambda a, w: np.exp(-(a / w) ** 2); cx = curve(y, [.03, .25, .47, .70, .90], [.103, .102, .099, .094, .088])
    side = line(z + .004, .0022) * (x > cx) * (y < .86); hem = line(y - .052, .0018) * (y < .1); fly = line(x - .014, .0016) * (z > 0) * step(.80, .82, y); pocket = line(np.hypot(x - .150, y - .905) - .075, .0018) * (z > .01) * (y < .90); return 1 - .30 * np.clip(side + hem + fly * .7 + pocket, 0, 1)
def shade_shoes(p, n):
    q = roty(fold(p), -.10, (.104, 0, -.01)); x, y, z = q[:, 0] - .104, q[:, 1], q[:, 2]; line = lambda a, w: np.exp(-(a / w) ** 2)
    k = 1 - .38 * line(z - .118 - .9 * x * x / .04, .0020) * (y > .02) - .30 * line(np.abs(x) - .017, .0018) * step(.045, .055, z) * step(.118, .110, z) - .25 * line(z + .050 - (y - .06) * .5, .0020) * (y > .03) - .22 * step(.034, .024, y); return np.repeat((np.clip(k, 0, 1) * ao(lambda a: np.minimum(shoes(a), soles(a)), p, n))[:, None], 3, 1)
def laces(p):
    q = roty(fold(p), -.10, (.104, 0, -.01)) - v(.104, 0, 0); d = None
    for z in (.052, .068, .084, .100): h = float(np.interp(z, [.05, .10], [.079, .0585])); c = cap(q, (-.018, h - .004, z - .003), (.018, h - .004, z + .003), .0034); d = c if d is None else np.minimum(d, c)
    return d
def shade_legs(p, n):
    y, z = p[:, 1], p[:, 2]; fade = np.exp(-((y - .62) / .20) ** 2) * step(-.03, .09, z); return np.clip(np.array([.56, .58, .62]) * ((.86 + .20 * fade) * seams(p) * ao(jeans, p, n))[:, None], 0, 1)

PARTS = {
    'top': lambda: pack_part(mesh(top, (-.56, .87, -.17), (.56, 1.53, .18), .0032, 30000), 'top', top_uv, shade_top),
    'collar': lambda: pack_part(mesh(collar, (-.13, 1.39, -.13), (.13, 1.535, .16), .0016, 9000), 'top', top_uv, lambda p, n: np.repeat(ao(lambda q: np.minimum(top(q), collar(q)), p, n)[:, None], 3, 1)),
    'jeans': lambda: pack_part(mesh(jeans, (-.22, .01, -.16), (.22, 1.0, .16), .0032, 20000), 'legs', leg_uv, shade_legs),
    'shoes': lambda: pack_part(mesh(shoes, (-.20, -.005, -.14), (.20, .12, .20), .0022, 9000), 'foot', c=shade_shoes),
    'laces': lambda: pack_part(mesh(laces, (-.20, .03, -.02), (.20, .11, .16), .0014, 4000), 'foot'),
    'soles': lambda: pack_part(mesh(soles, (-.20, -.006, -.14), (.20, .05, .21), .0026, 3000), 'foot'),
}

def _hands():
    p, n, t = mesh(hands, (.42, .72, -.065), (.70, 1.05, .095), .0012, 14000); f = np.array([-1, 1, 1], F)
    return pack_part((np.concatenate([p, p * f]), np.concatenate([n, n * f]), np.concatenate([t, t[:, ::-1] + len(p)])), 'hand', c=paint_hands)
PARTS['hands'] = _hands
