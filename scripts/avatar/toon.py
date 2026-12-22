"""Cartoon head, sculpted by hand: big friendly eyes, swept-up hair, thick brows, short beard. No photo is used anywhere.
Head space: eye line at y=0, +z forward, +x the character's left."""
from scipy.ndimage import gaussian_filter1d
from sdf import *

EYE, EYE_R = (.0330, .0010, .0535), .0245
def fold(p): return np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
def lin(*c): return (np.array(c, float) / 255) ** 2.2

MW = .0310                                                       # half width of the smile
def lip_z(s): return .0905 - .0200 * s * s
def up_y(s): return -.0595 + .0085 * s * s
def lo_y(s): return -.0600 - .0150 * np.clip(1 - s * s, 0, 1) ** .72 + .0090 * s * s

def skull(p):
    q = fold(p); d = ell(q, (0, .036, -.012), (.0770, .0770, .0880)); d = smin(d, ell(q, (0, .038, .022), (.064, .052, .066)), .02)
    return smin(d, cap(q, (0, -.02, -.040), (0, -.09, -.030), .040, .034), .035)
def skin(p, cut=True):
    q = fold(p); x, y, z = q[..., 0], q[..., 1], q[..., 2]; d = skull(p)
    d = smin(d, ell(q, (0, -.032, .014), (.0690, .080, .0700)), .02); d = smin(d, ell(q, (0, -.072, .014), (.0560, .042, .0600)), .020)
    d = smin(d, ell(q, (0, -.101, .052), (.0250, .0165, .021)), .022); d = smin(d, ell(q, (.0420, -.035, .0500), (.0265, .0235, .0270)), .016)
    d = smax(d, -ell(q, (.0330, .001, .1000), (.0270, .0200, .0200)), .016); d = smin(d, sph(q, EYE, EYE_R + .0026), .0075)
    n = cap(p, (0, .004, .0800), (0, -.024, .0960), .0052, .0085); n = smin(n, ell(p, (0, -.0290, .0985), (.0135, .0120, .0130)), .008)
    n = smin(n, ell(q, (.0130, -.0315, .0885), (.0080, .0080, .0100)), .007); d = smin(d, n, .013)
    d = smax(d, -ell(q, (.0066, -.0405, .0965), (.0040, .0032, .0060)), .003)
    s = np.clip(x / MW, 0, 1); d = smin(d, ell(q, (0, -.0650, .056), (.042, .027, .034)), .014); zc = lip_z(s)
    u = length(np.stack([np.maximum(x - MW, 0), y - up_y(s) - .0024, (z - zc + .0030) * .75], -1)) - (.0038 - .0016 * s * s)
    l = length(np.stack([np.maximum(x - MW, 0), y - lo_y(s) + .0032, (z - zc + .0026) * .75], -1)) - (.0042 - .0020 * s * s)
    d = smin(smin(d, u, .005), l, .005); d = smax(d, -cap(q, (.0345, -.0440, .0880), (.0420, -.0570, .0740), .0014, .0018), .008)
    if cut:
        d = smax(d, -np.maximum(np.maximum(y - up_y(s), lo_y(s) - y), np.maximum(x - MW + .001, .046 - z)) * .85, .0014)
        t = np.clip(np.abs(x - EYE[0]) / .0195, 0, 1); yy = y - EYE[1] - (x - EYE[0]) * .07; top, low = .0132 * (1 - t ** 2.5), -.0084 * (1 - t ** 2.3)
        d = smax(d, -np.maximum(np.maximum(yy - top, low - yy), np.maximum(np.abs(x - EYE[0]) - .0195, .040 - z)) * .8, .0024)
    e = rotz(roty(q, .42, (.076, -.022, -.006)), .10, (.076, -.022, -.006)); er = ell(e, (.0800, -.0200, -.0130), (.0068, .0290, .0185))
    er = smax(er, -ell(e, (.0875, -.0175, -.0120), (.0062, .0190, .0115)), .005); er = smin(er, ell(e, (.0790, -.0440, -.0070), (.0054, .0080, .0070)), .006); d = smin(d, er, .007)
    d = smin(d, cap(p, (0, -.070, -.016), (0, -.200, -.022), .0365, .0395), .018); return smin(d, ell(p, (0, -.236, -.016), (.084, .050, .050)), .026)

# ---- hair: short sides, and a big quiff combed up from the forehead and over to his left ----
def line_of(p):
    th = np.arctan2(np.abs(p[..., 0]), p[..., 2] + .012)
    return np.interp(th, [0, .30, .55, .72, .86, 1.0, 1.12, 1.26, 1.42, 1.60, 1.85, 2.10, 2.4, 3.15], [.0650, .0645, .0600, .0500, .0380, .0240, .0060, -.0120, -.0170, -.0060, -.0300, -.0500, -.0620, -.0660]).astype(F), th
def _locks():
    """Chunky, tapered locks. (start on the hairline, lift, end) with a radius for each point."""
    L = []
    for i, (x0, z0, up, lean, r) in enumerate([(-.052, .044, .020, .040, .0105), (-.044, .055, .027, .050, .0115), (-.034, .063, .032, .056, .0125), (-.022, .069, .036, .056, .0130), (-.009, .072, .037, .052, .0130), (.005, .072, .036, .046, .0125), (.019, .067, .032, .040, .0120), (.032, .059, .027, .032, .0110), (.044, .048, .020, .022, .0095)]):
        P = [(x0, .0665 + (i % 2) * .002, z0 - .001), (x0 + lean * .22, .083, z0 + .0085 + (i % 2) * .003), (x0 + lean * .60, .088 + up * .62, z0 + .005 + (i % 2) * .003), (x0 + lean * 1.0, .088 + up * .92, z0 - .022), (x0 + lean * 1.25, .086 + up * .62, z0 - .060)]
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
    d = dome - lift - np.sin((x * .55 + z * .9) * 105 * (1 - back) + (x * 1.0 + y * .30) * 120 * back + 1.2 * noise(p, 16)) * .0015 * (.35 + .65 * np.maximum(top, back) * step(-.05, .0, y)); near = (d < .05) & (y > .05)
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
    top = np.interp(th, [0, .16, .34, .48, .62, .80, 1.00, 1.14, 1.26, 1.40], [-.0955, -.0945, -.0905, -.0840, -.0775, -.0680, -.0500, -.0240, .0020, .0180]); bot = np.interp(th, [0, .5, .9, 1.2, 1.4, 1.6], [-.1330, -.1270, -.1100, -.0880, -.0620, -.0400])
    jaw = np.maximum(np.maximum(y - top, bot - y) * .8, (th - 1.34) * .06)
    s = np.clip(ax / MW, 0, 1.4); mid = np.interp(ax, [0, .010, .022, .034, .043], [-.0490, -.0478, -.0475, -.0510, -.0600]); half = np.interp(ax, [0, .004, .014, .032, .043], [.0022, .0038, .0044, .0040, .0032])
    mous = np.maximum(np.maximum(np.abs(y - mid) - half, ax - .043), .05 - z) * .85; link = np.maximum(np.maximum(np.abs(ax - .0430) - .0034, np.maximum(y + .056, -.088 - y)), .03 - z) * .85
    r = smin(smin(jaw, link, .008), mous, .006)
    gap = np.maximum(np.maximum(y - up_y(np.minimum(s, 1)) - .0052, lo_y(np.minimum(s, 1)) - .0066 - y), ax - MW - .0025); return smax(r, -gap, .002)
def paint_beard(p, col):
    """Short stubble: dark inside, fading into the skin at its edge."""
    a = beard_area(p) + noise(p, 190) * .0007; k = step(.0010, -.0050, a) * .30 + step(.0014, -.0014, a) * .70; k = k * (.93 + .07 * noise(p, 300)); return col + (lin(34, 21, 17) - col) * (k * .94)[:, None]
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

def brow(p):
    q = fold(p); pts = [(.0110, .0238, .0840, .0040), (.0210, .0268, .0830, .0054), (.0350, .0280, .0770, .0052), (.0480, .0255, .0665, .0040), (.0585, .0185, .0550, .0018)]; d = None
    u = np.linspace(0, 4, 17); pts = np.stack([gaussian_filter1d(np.interp(u, range(5), [k[i] for k in pts]), 1.6, mode='nearest') for i in range(4)], 1)
    for a, b in zip(pts, pts[1:]): c = cap(q, a[:3], b[:3], a[3], b[3]); d = c if d is None else np.minimum(d, c)
    return smax(d, np.abs(skin(p, False)) - .0040, .003)
def teeth(p):
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; s = np.clip(x / MW, 0, 1.1); return smax(np.abs(z - lip_z(s) + .0095) - .0022, np.maximum(np.maximum(y - up_y(s) - .005, up_y(s) - .0082 + .0030 * s * s - y), x - .0295), .0016)
def tongue(p): return ell(p, (0, -.0755, .0700), (.0165, .0058, .0150))

def paint_skin(p, n):
    ax, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; col = np.ones((len(p), 1)) * lin(186, 122, 82); mix = lambda c, k: col + (lin(*c) - col) * np.clip(k, 0, 1)[:, None]
    g = lambda c, r: np.exp(-(((ax - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2)) * (z > .02)
    col = mix((206, 104, 76), g((.043, -.030), (.017, .013)) * .50 + g((0, -.028), (.015, .011)) * .38 + (ax > .080) * step(-.05, -.02, y) * .35); col = mix((208, 144, 100), g((0, .044), (.036, .020)) * .5)
    col = mix((150, 92, 62), step(-.118, -.140, y) * .55); s = np.clip(ax / MW, 0, 1); lip = np.maximum(step(.0044, .0026, np.abs(y - up_y(s) - .0024)), step(.0058, .0036, np.abs(y - lo_y(s) + .0032))) * step(1.08, .98, ax / MW) * (z > .055)
    col = mix((168, 88, 72), lip * .85); inside = (y < up_y(s) + .0010) & (y > lo_y(s) - .0010) & (ax < MW) & (z > .040) & (z < lip_z(s) - .0050); col[inside] = lin(74, 22, 26); return col
def jaw(p):
    ax, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; s = np.clip(ax / MW, 0, 1); my = (up_y(s) + lo_y(s)) / 2; k = step(.001, -.004, y - my) * step(.062, .026, ax) * step(-.01, .045, z) * step(-.150, -.116, y); m = np.zeros_like(p); m[:, 1] = -.0085 * k * (1 - .5 * s ** 3); m[:, 2] = -.0018 * k; return m

def shell(m, deep=-.0030):
    """Drop what lies hidden inside the head."""
    p, n, t = m; k = chunks(lambda q: skin(q, False), p) < deep; t = t[~k[t].all(1)]; u, i = np.unique(t, return_inverse=True); return p[u], n[u], i.reshape(-1, 3).astype(np.int32)
def part(name):
    if name == 'skin':
        p, n, t = mesh(skin, (-.105, -.275, -.112), (.105, .122, .118), .0016, 30000); area = lambda q: (np.abs(beard_area(q) + .001) < .0045) & (q[:, 1] < .02); p, t = finer(p, t, area); p, t = finer(p, t, lambda q: area(q) & (q[:, 2] > .055))
        n = normals(skin, p); p = p - n * chunks(skin, p)[..., None] * .8; n = normals(skin, p); return dict(p=p, n=n, t=t, c=paint_beard(p, paint_skin(p, n)), jaw=jaw(p))
    if name == 'hair': p, n, t = shell(mesh(hair, (-.105, -.085, -.120), (.120, .160, .115), .0017, 24000)); return dict(p=p, n=n, t=t)
    if name == 'brow': p, n, t = shell(mesh(brow, (-.064, .010, .040), (.064, .042, .100), .0008, 3600), -.0025); return dict(p=p, n=n, t=t)
    if name == 'teeth': p, n, t = mesh(teeth, (-.034, -.074, .050), (.034, -.040, .090), .0009, 1200); return dict(p=p, n=n, t=t)
    if name == 'tongue': p, n, t = mesh(tongue, (-.020, -.085, .050), (.020, -.066, .090), .0010, 600); return dict(p=p, n=n, t=t, jaw=jaw(p))
PARTS = ('skin', 'hair', 'brow', 'teeth', 'tongue')
