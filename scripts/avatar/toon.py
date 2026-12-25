"""The character's head, sculpted by hand: friendly eyes, swept-up hair made of strands, thick brows, short beard. No photo is used anywhere.
Head space: eye line at y=0, +z forward, +x the character's left."""
from scipy.ndimage import gaussian_filter1d
from sdf import *

EYE, EYE_R = (.0322, .0005, .0545), .0205
def fold(p): return np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
def lin(*c): return (np.array(c, float) / 255) ** 2.2

MW = .0318                                                       # half width of the smile
def lip_z(s): return .0888 - .0232 * s * s
def up_y(s): return -.0595 + .0072 * s * s
def lo_y(s): return -.0600 - .0150 * np.clip(1 - s * s, 0, 1) ** .72 * .60 + .0072 * s * s

def skull(p):
    q = fold(p); d = ell(q, (0, .036, -.012), (.0770, .0770, .0880)); d = smin(d, ell(q, (0, .038, .022), (.064, .052, .066)), .02)
    return smin(d, cap(q, (0, -.02, -.040), (0, -.09, -.030), .040, .034), .035)
def skin(p, cut=True):
    q = fold(p); x, y, z = q[..., 0], q[..., 1], q[..., 2]; d = skull(p)
    d = smin(d, ell(q, (0, -.030, .011), (.0672, .076, .0695)), .018)                                  # the middle of the face
    d = smin(d, ell(q, (0, -.070, .018), (.0525, .045, .0585)), .020)
    d = smin(d, cap(q, (.0480, -.0640, -.0040), (.0160, -.1025, .0540), .0135, .0135), .024)           # jaw bone: from below the ear to the chin
    d = smin(d, cap(q, (.0555, -.0200, -.0080), (.0500, -.0620, -.0040), .0110, .0125), .016)
    d = smin(d, ell(q, (0, -.1005, .0612), (.0230, .0160, .0188)), .020)                               # a square, forward chin
    d = smin(d, cap(q, (.0390, -.0225, .0540), (.0590, -.0110, .0240), .0125, .0100), .024)            # cheek bones
    d = smax(d, -ell(q, (.0720, -.0540, .0600), (.0160, .0230, .0220)), .026)                          # flat, not puffy, below them
    d = smin(d, cap(q, (.0100, .0165, .0770), (.0460, .0180, .0620), .0066, .0056), .013)              # brow bone
    d = smax(d, -ell(q, (.0325, .001, .0990), (.0250, .0150, .0200)), .013); d = smin(d, sph(q, EYE, EYE_R + .0022), .0060)
    n = cap(p, (0, .008, .0785), (0, -.0232, .0942), .0054, .0080); n = smin(n, ell(p, (0, -.0278, .0950), (.0116, .0098, .0116)), .010)
    n = smin(n, ell(q, (.0136, -.0318, .0858), (.0080, .0070, .0096)), .010); d = smin(d, n, .013)
    d = smax(d, -ell(q, (.0070, -.0392, .0915), (.0042, .0036, .0064)), .003)
    s = np.clip(x / MW, 0, 1); d = smin(d, ell(q, (0, -.0650, .056), (.0430, .026, .0335)), .014); zc = lip_z(s)
    u = length(np.stack([np.maximum(x - MW, 0), y - up_y(s) - .0024, (z - zc + .0030) * .75], -1)) - (.0030 - .0014 * s * s)
    l = length(np.stack([np.maximum(x - MW, 0), y - lo_y(s) + .0032, (z - zc + .0026) * .75], -1)) - (.0040 - .0020 * s * s)
    d = smin(smin(d, u, .005), l, .005); d = smax(d, -cap(q, (.0375, -.0415, .0850), (.0462, -.0560, .0700), .0015, .0019), .009)
    if cut:
        d = smax(d, -np.maximum(np.maximum(y - up_y(s), lo_y(s) - y), np.maximum(x - MW + .001, .046 - z)) * .85, .0014)
        t = np.clip(np.abs(x - EYE[0]) / .0160, 0, 1); yy = y - EYE[1] - (x - EYE[0]) * .09; top, low = .0064 * (1 - t ** 2.2), -.0052 * (1 - t ** 2.4)
        d = smax(d, -np.maximum(np.maximum(yy - top, low - yy), np.maximum(np.abs(x - EYE[0]) - .0160, .040 - z)) * .8, .0018)
        d = smax(d, -cap(q, (.0255, .0124, .0792), (.0445, .0124, .0708), .0004, .0004), .0036)      # the fold above the lid
    e = rotz(roty(q, .42, (.076, -.022, -.006)), .10, (.076, -.022, -.006)); er = ell(e, (.0800, -.0200, -.0130), (.0062, .0268, .0168))
    er = smax(er, -ell(e, (.0875, -.0165, -.0120), (.0060, .0190, .0112)), .0035); er = smin(er, cap(e, (.0835, -.0060, -.0190), (.0835, -.0260, -.0170), .0016, .0018), .0040); er = smin(er, ell(e, (.0815, -.0215, .0005), (.0030, .0048, .0034)), .0035); er = smin(er, ell(e, (.0790, -.0440, -.0070), (.0054, .0080, .0070)), .006); d = smin(d, er, .007)
    d = smin(d, cap(p, (0, -.070, -.018), (0, -.215, -.020), .0425, .0465), .016); d = smin(d, ell(p, (0, -.150, .0215), (.0085, .0110, .0085)), .012); d = smin(d, cap(q, (.0440, -.0480, -.0220), (.0140, -.2000, .0200), .0085, .0085), .020); return smin(d, ell(p, (0, -.250, -.016), (.094, .054, .056)), .026)

# ---- hair: short sides, and a big quiff combed up from the forehead and over to his left ----
def line_of(p):
    th = np.arctan2(np.abs(p[..., 0]), p[..., 2] + .012)
    return np.interp(th, [0, .30, .55, .72, .86, 1.0, 1.12, 1.26, 1.42, 1.60, 1.85, 2.10, 2.4, 3.15], [.0625, .0620, .0580, .0485, .0370, .0240, .0060, -.0120, -.0170, -.0060, -.0300, -.0500, -.0620, -.0660]).astype(F) + np.exp(-((th - .56) / .26) ** 2).astype(F) * np.where(p[..., 0] > 0, .0050, -.0042).astype(F) * step(0, .012, np.abs(p[..., 0])), th
def _locks():
    """Chunky, tapered locks. (start on the hairline, lift, end) with a radius for each point."""
    L = []
    for i, (x0, z0, up, lean, r) in enumerate([(-.052, .044, .020, .040, .0105), (-.044, .055, .027, .050, .0115), (-.034, .063, .032, .056, .0125), (-.022, .069, .036, .056, .0130), (-.009, .072, .037, .052, .0130), (.005, .072, .036, .046, .0125), (.019, .067, .032, .040, .0120), (.032, .059, .027, .032, .0110), (.044, .048, .020, .022, .0095)]):
        P = [(x0 - .003, .0660 + (i % 2) * .002 + x0 * .06, z0 - .002), (x0 + lean * .26, .0800, z0 + .0030 + (i % 2) * .002), (x0 + lean * .68, .088 + up * .32, z0 - .004 + (i % 2) * .003), (x0 + lean * 1.12, .090 + up * .48, z0 - .030), (x0 + lean * 1.36, .087 + up * .34, z0 - .064)]
        L.append((P, [r * .62, r * .86, r * .92, r * .82, r * .40]))
    for x0, z0, r in [(-.044, .012, .012), (-.024, .014, .013), (-.004, .014, .013), (.018, .010, .013), (-.034, -.026, .012), (-.010, -.028, .013), (.014, -.030, .012)]:
        L.append(([(x0 - .012, .102, z0 + .022), (x0 + .006, .110, z0), (x0 + .024, .102, z0 - .032), (x0 + .032, .086, z0 - .052)], [r * .7, r, r * .8, r * .35]))
    out = []
    for P, R in L:                                               # smooth curves through the points
        S, Q = [], []
        for i in range(len(P) - 1):
            p0, p1, p2, p3 = [np.array(P[min(max(k, 0), len(P) - 1)]) for k in (i - 1, i, i + 1, i + 2)]
            for u in (0, .34, .67): S.append(tuple(.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))); Q.append(R[i] + (R[i + 1] - R[i]) * u)
        out.append((S + [P[-1]], Q + [R[-1]]))
    return out
LOCKS = _locks()
def hair(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; line, th = line_of(p); top = step(.0, .095, y); side = step(.62, .95, th)
    lift = .0052 + .0110 * top + .0030 * side; front = step(.55, .30, th); lift = lift * (.35 - .15 * front + (.65 + .15 * front) * step(-.002, .020 + .012 * front, y - line)) - .0026 * step(-.01, -.06, y)
    dome = smin(skull(p), ell(fold(p), (0, -.032, .014), (.0690, .080, .0700)), .02); back = step(.0, -.05, z)
    d = dome - lift - np.sin((x * .55 + z * .9) * 105 * (1 - back) + (x * 1.0 + y * .30) * 120 * back + 1.2 * noise(p, 16)) * .0015 * (.35 + .65 * np.maximum(top, back) * step(-.05, .0, y)); d = smin(d, ell(p, (.002, .064, -.006), (.0810, .0575, .0735)), .012); near = (d < .05) & (y > .05)
    if near.any():
        q = p[near]; e = np.full(len(q), 9., F)
        for path, rad in LOCKS:
            c = None
            for i in range(len(path) - 1): k = cap(q, path[i], path[i + 1], rad[i], rad[i + 1]); c = k if c is None else smin(c, k, .0045)
            e = smin(e, c, .0012)
        d = d.copy(); d[near] = smin(d[near], e, .004)
    d = smax(d, (line - y) * .85, .0040); return smax(d, -ell(fold(p), (.086, -.022, -.010), (.022, .034, .0215)), .004)

# ---- short beard and moustache, painted on the skin ----
def beard_area(p):
    """Below zero where the beard grows; more negative further in."""
    q = fold(p); ax, y, z = q[..., 0], q[..., 1], q[..., 2]; th = np.arctan2(ax, z + .012)
    top = np.interp(th, [0, .16, .34, .48, .62, .80, 1.00, 1.14, 1.26, 1.40], [-.0965, -.0955, -.0925, -.0878, -.0825, -.0735, -.0550, -.0270, .0020, .0180]); bot = np.interp(th, [0, .5, .9, 1.2, 1.4, 1.6], [-.1330, -.1270, -.1100, -.0880, -.0620, -.0400])
    jaw = np.maximum(np.maximum(y - top, bot - y) * .8, (th - 1.34) * .06)
    s = np.clip(ax / MW, 0, 1.4); mid = np.interp(ax, [0, .010, .022, .030, .036, .0400], [-.0490, -.0471, -.0454, -.0460, -.0488, -.0520]); half = np.interp(ax, [0, .004, .014, .024, .033, .0400], [.0018, .0036, .0046, .0043, .0026, -.0012])
    mous = np.maximum(np.maximum(np.abs(y - mid) - half, ax - .0400), .05 - z) * 1.35      # ends at the corners of the mouth; further out is only the smile line
    r = np.minimum(jaw, mous)
    gap = np.maximum(np.maximum(y - up_y(np.minimum(s, 1)) - .0052, lo_y(np.minimum(s, 1)) - .0066 - y), ax - MW - .0025); return smax(r, -gap, .002)
def paint_beard(p, col):
    """Short stubble: dark inside, fading into the skin at its edge."""
    a = beard_area(p) + noise(p, 190) * .0009 + noise(p, 420) * .0007; k = step(.0020, -.0070, a) * .45 + step(.0026, -.0022, a) * .55; k = k * (.93 + .07 * noise(p, 300)); return col + (lin(42, 33, 29) - col) * (k * .90)[:, None]
def finer(p, t, near):
    """Split triangles into four where the painting needs more detail; neighbours are stitched so no gaps open."""
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel().reshape(3, -1).T; cut = near(p[u].mean(1)); idx = np.where(cut, len(p) + np.cumsum(cut) - 1, -1); m = idx[inv]; out = []
    for (a, b, c), (ab, bc, ca) in zip(t, m):
        k = (ab >= 0) + 2 * (bc >= 0) + 4 * (ca >= 0)
        if k == 0: out.append((a, b, c)); continue
        if k == 7: out += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]; continue
        while not (k in (1, 3)): a, b, c, ab, bc, ca = b, c, a, bc, ca, ab; k = (ab >= 0) + 2 * (bc >= 0) + 4 * (ca >= 0)
        out += [(a, ab, c), (ab, b, c)] if k == 1 else [(ab, b, bc), (a, ab, bc), (a, bc, c)]
    return np.concatenate([p, p[u[cut]].mean(1)]).astype(F), np.array(out, np.int32)

BROW_X, BROW_Y, BROW_H = [.0105, .0195, .0340, .0450, .0535], [.0172, .0186, .0202, .0194, .0154], [.0024, .0044, .0043, .0030, .0010]   # thick, only gently arched, close to the eyes
def teeth(p):
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; s = np.clip(x / MW, 0, 1.1); return smax(np.abs(z - lip_z(s) + .0095) - .0022, np.maximum(np.maximum(y - up_y(s) - .005, up_y(s) - .0082 + .0030 * s * s - y), x - .0335), .0016)
def tongue(p): return ell(p, (0, -.0755, .0700), (.0165, .0058, .0150))

def paint_skin(p, n):
    ax, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; col = np.ones((len(p), 1)) * lin(170, 116, 84); mix = lambda c, k: col + (lin(*c) - col) * np.clip(k, 0, 1)[:, None]
    g = lambda c, r: np.exp(-(((ax - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2)) * (z > .02)
    col = mix((186, 108, 84), g((.043, -.026), (.017, .013)) * .28 + g((0, -.028), (.015, .011)) * .38 + (ax > .080) * step(-.05, -.02, y) * .35); col = mix((198, 146, 112), g((0, .044), (.036, .020)) * .5)
    by, bh = np.interp(ax, BROW_X, BROW_Y), np.interp(ax, BROW_X, BROW_H); col = mix((62, 41, 33), step(bh + .0020, bh - .0022, np.abs(y - by)) * step(.0075, .0135, ax) * step(.0550, .0490, ax) * (z > .02) * .66)
    col = mix((84, 56, 44), np.exp(-((ax / .0085) ** 2 + ((y + .0818) / .0036) ** 2)) * (z > .04) * .42)      # a little under the lower lip
    col = mix((154, 102, 74), step(-.118, -.140, y) * .45); s = np.clip(ax / MW, 0, 1); lip = np.maximum(step(.0036, .0020, np.abs(y - up_y(s) - .0022)), step(.0054, .0032, np.abs(y - lo_y(s) + .0030))) * step(1.08, .98, ax / MW) * (z > .055)
    col = mix((148, 88, 74), lip * .80); inside = (y < up_y(s) + .0010) & (y > lo_y(s) - .0010) & (ax < MW) & (z > .040) & (z < lip_z(s) - .0050); col[inside] = lin(74, 22, 26); return col
def shapes(p):
    """How far each point moves for every expression. jaw: mouth open for "a"; close: lips together; smile: corners out and up, cheeks and lower lids with them; round: "o"; raise: brows and forehead up."""
    ax, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; side = np.sign(p[:, 0]); s = np.clip(ax / MW, 0, 1); up, lo = up_y(s), lo_y(s); my = (up + lo) / 2; bump = lambda x0, rx, y0, ry: np.exp(-((ax - x0) / rx) ** 2 - ((y - y0) / ry) ** 2)
    def move(x=0, y=0, z=0): m = np.zeros_like(p); m[:, 0] = x; m[:, 1] = y; m[:, 2] = z; return m
    k = step(.001, -.004, y - my) * step(.066, .029, ax) * step(-.01, .045, z) * step(-.150, -.116, y)
    meet = up - .36 * (up - lo); near = step(MW + .012, MW, ax) * step(.030, .044, z)                                # the line where the lips meet
    shut = np.where(y < lo, (meet - lo) * step(lo - .030, lo - .001, y), np.where(y > up, (meet - up) * step(up + .015, up + .0008, y), meet - y)) * near
    corner, cheek, lid = bump(.0370, .0125, -.0500, .0130), bump(.0440, .0190, -.0290, .0150), bump(EYE[0], .0190, -.0088, .0062) * step(-.0004, -.0040, y); front = step(.018, .036, z)
    mouth = np.exp(-(np.maximum(np.abs(y - my) - .009, 0) / .010) ** 2) * step(MW + .022, MW - .002, ax) * step(.036, .050, z)
    return dict(jaw=move(y=-.0085 * k * (1 - .5 * s ** 3), z=-.0018 * k), close=move(y=shut),
                smile=move((.0034 * corner + .0012 * cheek) * side * front, (.0034 * corner + .0036 * cheek + .0046 * lid) * front, (-.0012 * corner + .0026 * cheek) * front),
                round=move(-.30 * p[:, 0] * mouth, ((my - y) * .10 - .0052 * s * s) * mouth, .0036 * mouth * (1 - .4 * s * s)), **{'raise': move(y=.0050 * np.exp(-((y - .0225) / .0125) ** 2) * step(.068, .050, ax) * front)})

def shell(m, deep=-.0030):
    """Drop what lies hidden inside the head."""
    p, n, t = m; k = chunks(lambda q: skin(q, False), p) < deep; t = t[~k[t].all(1)]; u, i = np.unique(t, return_inverse=True); return p[u], n[u], i.reshape(-1, 3).astype(np.int32)
def part(name):
    if name == 'skin':
        def scalp(p, c):
            line, th = line_of(p); k = step(-.0050, .0030, p[:, 1] - line + noise(p, 260) * .0022) * (p[:, 1] > -.03) * step(1.62, 1.50, th) * (np.abs(p[:, 0]) < .0765); return c + (lin(58, 40, 33) - c) * (k * .75)[:, None]
        p, n, t = mesh(skin, (-.105, -.275, -.112), (.105, .122, .118), .0016, 30000); area = lambda q: (np.abs(beard_area(q) + .001) < .0055) & (q[:, 1] < .02); p, t = finer(p, t, area); p, t = finer(p, t, lambda q: area(q) & (q[:, 2] > .055))
        n = normals(skin, p); p = p - n * chunks(skin, p)[..., None] * .8; n = normals(skin, p); c = scalp(p, paint_beard(p, paint_skin(p, n))); k = ao(lambda q: np.minimum(skin(q), hair(q)), p, n) * (1 - .45 * step(-.150, -.200, p[:, 1])); tint = np.stack([k ** .88, k ** 1.02, k ** 1.08], 1); return dict(p=p, n=n, t=t, c=c * tint, **shapes(p))
    if name == 'hair': p, n, t = shell(mesh(hair, (-.105, -.085, -.120), (.120, .160, .115), .0017, 24000)); return dict(p=p, n=n, t=t)
    if name == 'strand': return hair_strands()
    if name == 'brow': return brow_hairs()
    if name == 'teeth': p, n, t = mesh(teeth, (-.038, -.074, .046), (.038, -.040, .090), .0009, 1200); s = np.clip(np.abs(p[:, 0]) / MW, 0, 1); return dict(p=p, n=n, t=t, uv=np.stack([.5 + p[:, 0] / .076, (p[:, 1] - (up_y(s) - .0082 + .0030 * s * s)) / .0132], 1))
    if name == 'tongue': p, n, t = mesh(tongue, (-.020, -.085, .050), (.020, -.066, .090), .0010, 600); return dict(p=p, n=n, t=t, jaw=shapes(p)['jaw'])

def comb(p, n):
    """Which way the hair lies: up and over from the forehead, across to his left on top, down at the back and sides."""
    x, y, z = p[:, 0], p[:, 1], p[:, 2]; front = step(.040, .062, z) * step(.118, .088, y); top = step(.045, .085, y); back = step(-.045, -.080, z); w = lambda *a: np.array(a, F)[None]
    d = front[:, None] * w(.42, 1.0, .10) + ((1 - front) * top)[:, None] * w(.62, .0, -1.0) + ((1 - front) * (1 - top))[:, None] * w(0, -1.0, -.45); return d + back[:, None] * w(.10, -1.0, -.1) + noise(p, 45)[:, None] * w(.10, 0, .10)
def hair_strands():
    rng = np.random.default_rng(11); p, n, t = shell(mesh(hair, (-.105, -.085, -.120), (.120, .160, .115), .0022, 16000)); out = []
    clear = step(.0012, .0030, chunks(lambda q: skin(q, False), p)); top = step(.055, .085, p[:, 1]) * step(-.085, -.045, p[:, 2])
    for dens, L, W, H, seg in ((clear * top * 40000, (.026, .050), (.0009, .0017), .0014, 6), (clear * (1 - top) * 30000, (.010, .019), (.0007, .0013), .0007, 2)):
        s = scatter(p, t, dens, rng); m = len(s); r = lambda a, b: rng.uniform(a, b, m).astype(F); v, w, f, u, i = strands(hair, s, comb, r(*L), r(*W), r(.4, 1.3) * H, seg)
        tone = rng.normal(1, .22, m).clip(.55, 1.7)[i] * (.62 + .50 * u); warm = rng.random(m)[i]; c = np.stack([.0185 + .009 * warm, .0118 + .004 * warm, .0088 + .002 * warm], 1) * tone[:, None]; out.append((v, w, f, c))
    k = np.cumsum([0] + [len(o[0]) for o in out]); return dict(p=np.concatenate([o[0] for o in out]), n=np.concatenate([o[1] for o in out]), t=np.concatenate([o[2] + k[i] for i, o in enumerate(out)]), c=np.concatenate([o[3] for o in out]) * 4)
def brow_hairs():
    """Eyebrows, hair by hair: upright near the nose, then sweeping outwards."""
    rng = np.random.default_rng(5); m = 380; u = rng.random(m).astype(F) ** .92; X = np.interp(u, [0, .22, .58, .84, 1], BROW_X); Y = np.interp(X, BROW_X, BROW_Y); half = np.interp(X, BROW_X, BROW_H) * .88
    p = np.stack([X, Y + rng.uniform(-1, 1, m) * half, np.full(m, .075)], 1).astype(F); f = lambda q: skin(q, False)
    for _ in range(12): p[:, 2] -= chunks(f, p) * .9
    flow = lambda q, n: np.stack([np.interp(q[:, 0], [.010, .018, .040, .060], [.45, .90, 1, 1]), np.interp(q[:, 0], [.010, .018, .034, .046, .060], [1, .50, .16, -.22, -.52]) - np.interp(q[:, 0], [.016, .030], [0, 60]) * (q[:, 1] - np.interp(q[:, 0], BROW_X, BROW_Y)), np.zeros(len(q))], 1).astype(F)
    v, w, t, r, i = strands(f, p, flow, rng.uniform(.0058, .0088, m).astype(F), rng.uniform(.00034, .00056, m).astype(F), np.full(m, .0007, F), 4); c = np.repeat((np.array([.0125, .0080, .0062]) * rng.uniform(.7, 1.5, m)[:, None])[i][None], 1, 0)[0]; s = v * np.array([-1, 1, 1], F); return dict(p=np.concatenate([v, s]), n=np.concatenate([w, w * np.array([-1, 1, 1], F)]), t=np.concatenate([t, t[:, ::-1] + len(v)]), c=np.concatenate([c, c]) * 4)
PARTS = ('skin', 'hair', 'strand', 'brow', 'teeth', 'tongue')
