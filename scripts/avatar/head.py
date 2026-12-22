"""Head sculpt. Head space: metres, eye line at y=0, +z forward, +x the character's left. Measured from the owner's portrait."""
from sdf import *
from PIL import Image

EYE = (.0305, -.0005, .0645); EYE_R = .0165
def fold(p): return np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)

# ---- mouth curves (a friendly open smile), s = x / half width ----
MW = .0298
def lip_z(s): return .0915 - .0215 * s * s
def up_y(s): return -.0615 + .0058 * s * s
def lo_y(s): return -.0605 - .0092 * np.clip(1 - s * s, 0, 1) ** .75 + .0048 * s * s

def skull(p):
    q = fold(p)
    d = ell(q, (0, .034, -.010), (.0715, .073, .0860))
    d = smin(d, ell(q, (0, .040, .022), (.060, .050, .066)), .02)
    d = smin(d, cap(q, (0, -.015, -.046), (0, -.105, -.040), .044, .043), .035)          # back of the head flows into the neck
    return d

def eye_gap(q):
    """Almond opening, slightly narrowed by the smile, outer corner a touch higher."""
    x, y, z = q[..., 0] - .0305, q[..., 1], q[..., 2]; t = np.clip(np.abs(x) / .0158, 0, 1); y = y - x * .06
    top, low = .0062 * (1 - t ** 2.2), -.0054 * (1 - t ** 2.4)
    return np.maximum(np.maximum(y - top, low - y), np.maximum(np.abs(x) - .0158, .045 - z)) * .8

def skin(p, cut=True):
    q = fold(p); x, y, z = q[..., 0], q[..., 1], q[..., 2]
    d = skull(p)
    d = smin(d, ell(q, (0, -.036, .017), (.0640, .083, .0685)), .02)          # face
    d = smin(d, ell(q, (0, -.078, .012), (.0490, .043, .0600)), .018)            # jaw
    d = smin(d, sph(q, (.0420, -.060, .002), .0160), .020)                      # jaw corner
    d = smin(d, ell(q, (0, -.106, .060), (.0225, .0165, .020)), .020)           # chin
    d = smin(d, ell(q, (.0385, -.034, .0565), (.0235, .021, .0235)), .014)     # smiling cheek
    d = smin(d, cap(q, (.008, .0165, .0815), (.050, .0155, .0580), .0105, .009), .012)  # brow ridge
    # eye sockets
    d = smax(d, -ell(q, (.0305, -.001, .0945), (.0195, .0115, .0160)), .012)
    # eyelids: the skin wraps the eyeball, and the opening is cut through it
    d = smin(d, sph(q, EYE, EYE_R + .0022), .0065)
    # nose
    n = cap(p, (0, .008, .0835), (0, -.026, .1005), .0060, .0080)
    n = smin(n, ell(p, (0, -.0300, .1015), (.0112, .0112, .0124)), .007)
    n = smin(n, ell(q, (.0128, -.0335, .0905), (.0078, .0082, .0108)), .006)
    d = smin(d, n, .0150)
    d = smax(d, -ell(rotz(q, .35, (.0070, -.0425, .097)), (.0070, -.0425, .097), (.0046, .0038, .0072)), .0025)
    # smile fold, from the nose wing around the mouth corner
    d = smax(d, -cap(q, (.0265, -.0385, .0905), (.0425, -.0610, .0705), .0022, .0026), .009)
    # mouth: lips are two tapered curves, with the cavity between them
    s = np.clip(x / MW, 0, 1)
    d = smin(d, ell(q, (0, -.0655, .058), (.041, .026, .033)), .012)           # muzzle
    zc = lip_z(s)
    u = length(np.stack([np.maximum(x - MW, 0), y - up_y(s) - .0032, (z - zc + .0035) * .75], -1)) - (.0047 - .0024 * s * s)
    l = length(np.stack([np.maximum(x - MW, 0), y - lo_y(s) + .0042, (z - zc + .0030) * .75], -1)) - (.0060 - .0032 * s * s)
    d = smin(d, u, .0045); d = smin(d, l, .0045)
    d = smax(d, -cap(q, (0, -.0865, .0905), (.013, -.0850, .0865), .0020), .008) # dip under the lip
    if cut:
        gap = np.maximum(np.maximum(y - up_y(s), lo_y(s) - y), np.maximum(x - MW + .001, .050 - z)) * .85
        d = smax(d, -gap, .0012)
        d = smax(d, -eye_gap(q), .0012)  # eye opening
    # ears
    e = rotz(roty(q, .38, (.071, -.028, -.006)), .10, (.071, -.028, -.006))
    er = ell(e, (.0745, -.0280, -.0135), (.0062, .0300, .0175))
    er = smax(er, -ell(e, (.0815, -.0245, -.0130), (.0058, .0205, .0115)), .004)
    er = smin(er, ell(e, (.0765, -.0290, -.0025), (.0040, .0070, .0040)), .004)
    er = smin(er, ell(e, (.0735, -.0530, -.0075), (.0046, .0075, .0065)), .006)
    d = smin(d, er, .007)
    # neck and upper chest
    d = smin(d, cap(p, (0, -.070, -.020), (0, -.200, -.034), .0450, .0510), .020)
    d = smin(d, cap(q, (.012, -.200, -.002), (.030, -.085, -.022), .010, .011), .018)
    d = smin(d, ell(p, (0, -.262, -.020), (.115, .075, .070)), .030)
    return d

# ---- hair ----
def _locks():
    """Swept locks: each starts at the parting side, rises, and falls across to his left and back."""
    rng = np.random.default_rng(3); out = []
    def on(q, h):
        q = np.array([q], F)
        for _ in range(8): q = q - normals(skull, q) * (skull(q) - h)[:, None]
        return q[0]
    rows = [(.074, 9, -.050, .040, .013), (.045, 8, -.054, .036, .015), (.012, 7, -.052, .032, .013), (-.022, 7, -.048, .032, .010), (-.055, 6, -.040, .032, .007)]
    for z0, n, a, b, h in rows:
        for x0 in np.linspace(a, b, n):
            j = rng.normal(0, 1, 6); x0 = x0 + j[0] * .002; y0 = .084 if z0 > .06 else .135; f = z0 > .06
            P = [(x0, y0 + j[1] * .002, z0), (x0 + .015, (.106 if f else .14), z0 - (.004 if f else .018) + j[2] * .003), (x0 + .034 + j[3] * .003, .13, z0 - .034), (x0 + .050 + j[4] * .004, .12, z0 - .062)]
            H = [h * (.35 if f else .6), h * 1.05, h * .95 + j[5] * .0012, h * .35]
            C = [on(q, k) for q, k in zip(P, H)]
            S = []                                                         # smooth curve through the points
            for i in range(3):
                p0, p1, p2, p3 = C[max(i - 1, 0)], C[i], C[i + 1], C[min(i + 2, 3)]
                for t in (0, .5): S.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
            S.append(C[3]); out.append(([tuple(s) for s in S], [.0040, .0062, .0074, .0076, .0068, .0050, .0016]))
    return out
def hair(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x)
    base = skull(p)
    top = step(.040, .088, y); front = step(-.01, .07, z)
    # combed from his right, up and across to his left, in broad locks
    warp = .010 * noise(p, 24) + .006 * np.sin(z * 45)
    flow = x * .62 + z * .78 + warp
    lift = .0046 + .0120 * top + .0215 * top * front * (.80 - .35 * np.clip(x / .05, -1, 1))
    lift = lift * (1 - .30 * step(.040, .070, ax) * step(.110, .070, y))
    lift = lift - .0036 * step(-.010, -.070, y)                                  # tapered nape
    th = np.arctan2(ax, z + .012); tw = th * np.sign(x)
    # hairline by angle round the head: forehead, squared temple, sideburn, over the ear, nape
    line = np.interp(th, [0, .30, .52, .66, .80, .95, 1.10, 1.25, 1.42, 1.60, 2.00, 2.20, 2.5, 3.15],
                         [.0665, .0655, .0610, .0510, .0400, .0300, .0080, -.0160, -.0220, .0000, .0010, -.0300, -.0700, -.0760])
    line = line + (.0030 * np.sin(tw * 9 + .6) + .0016 * np.sin(tw * 31) + noise(p, 150) * .0016) * step(1.0, .5, th) + noise(p, 200) * .0010
    lift = lift * (.42 + .58 * step(-.002, .030, y - line)); side = step(.55, .85, th); lift = lift * (1 - side * (1 - (.10 + .90 * step(-.004, .046, y - line))))
    a, b = np.sin(flow * 150 + 1.1 * noise(p, 35)), np.sin(flow * 338 + 2 * noise(p, 40))
    lock = (np.sqrt(np.abs(a) + .02) * .0058 + np.sqrt(np.abs(b) + .03) * .0022 - .0048) * top
    short = (noise(p * v(1, .5, 1), 300) * .6 + noise(p, 140) * .5) * .0006 * (1 - top)
    d = base - lift * (1 - .25 * top) - lock * .5 - short
    near = (d < .022) & (y > .045)
    if near.any():
        q = p[near]; e = np.full(len(q), 9., F)
        for path, rad in LOCKS:
            for i in range(len(path) - 1): e = np.minimum(e, cap(q, path[i], path[i + 1], rad[i], rad[i + 1]))
        d = d.copy(); d[near] = smin(d[near], e, .0035)
    d = smax(d, (line - y) * .8, .0045)
    d = smax(d, -ell(fold(p), (.080, -.031, -.012), (.022, .033, .0195)), .004)     # clear the ears
    return d

LOCKS = _locks()

def hair_uv(p):
    """Strand direction as texture coordinates: across the strands, and along them."""
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    return np.stack([(x * .66 + z * .75) * 12, (z * .6 - x * .5 + y * .6) * 4], -1).astype(F)

def brow(p):
    """His left brow (mirrored for the right): thick, arched, tapering outwards."""
    pts = [(.0125, .0142, .0905, .0027), (.0215, .0158, .0885, .0036), (.0330, .0170, .0830, .0037), (.0440, .0162, .0755, .0028), (.0530, .0112, .0650, .0012)]
    d = None
    for a, b in zip(pts, pts[1:]):
        c = cap(p, a[:3], b[:3], a[3], b[3]); d = c if d is None else smin(d, c, .003)
    u = p[..., 0] * .75 + p[..., 1] * 1.0
    d = d - np.sin(u * 1300) * .00008
    s = skin(p, False)
    return smax(d, np.abs(s) - .0024, .0012)

def teeth(p):
    q = p; x, y, z = q[..., 0], q[..., 1], q[..., 2]; s = np.clip(np.abs(x) / MW, 0, 1.1)
    zc = lip_z(s) - .0090
    w = .0074; c = np.round(x / w - .5) + .5
    tile = np.abs(x - c * w) - w * .455
    low = up_y(s) - .0082 + .0030 * s * s
    d = np.maximum(np.abs(z - zc) - .0016, np.maximum(y - (up_y(s) + .005), lo_y(s) - .004 - y))
    return np.maximum(d, np.abs(x) - .0285) - .0007

# ---- painted skin ----
W, H, Y0, Y1 = 1536, 1152, -.24, .13
def uv(p): return np.stack([np.arctan2(p[:, 0], p[:, 2] + .012) / (2 * np.pi) + .5, (p[:, 1] - Y0) / (Y1 - Y0)], -1).astype(F)

def paint():
    w, h = W // 2, H // 2
    th = ((np.arange(w) + .5) / w - .5) * 2 * np.pi; ys = Y1 - (np.arange(h) + .5) / h * (Y1 - Y0)
    T, Y = np.meshgrid(th, ys); dx, dz = np.sin(T), np.cos(T); r = np.full(T.shape, .16)
    P = lambda r: np.stack([dx * r, Y, dz * r - .012], -1).astype(F)
    for _ in range(26): r = np.maximum(r - chunks(lambda q: skin(q, False), P(r)) * .9, .0)
    p = P(r); up = lambda a: np.asarray(Image.fromarray(a.astype(F)).resize((W, H), Image.BICUBIC))
    p = np.stack([up(p[..., i]) for i in range(3)], -1); x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x)
    col = np.ones(p.shape, F) * v(180, 119, 83)
    mix = lambda col, c, k: col + (v(*c) - col) * np.clip(k, 0, 1)[..., None]
    g = lambda c, r: np.exp(-(((ax - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2)) * (z > .02)
    col = mix(col, (208, 146, 104), g((0, .040), (.040, .022)) * .55 + g((.036, -.024), (.016, .012)) * .55 + g((0, -.014), (.006, .024)) * .5)
    col = mix(col, (204, 112, 84), g((.040, -.034), (.018, .014)) * .38 + g((0, -.031), (.016, .010)) * .30)
    col = mix(col, (139, 86, 62), g((.0305, -.010), (.017, .0065)) * .42 + g((.0305, .008), (.018, .006)) * .38)     # around the eyes
    col = mix(col, (150, 92, 66), g((.020, -.040), (.006, .005)) * .5)
    col = mix(col, (168, 108, 78), step(-.118, -.150, y) * .5 + step(.030, -.02, z) * .22)
    col = mix(col, (188, 104, 80), (ax > .072) * .35)
    col = col * (1 + noise(p, 420)[..., None] * .022 + noise(p, 60)[..., None] * .022)
    # lips
    s = np.clip(ax / MW, 0, 1.25); on = z > .055
    du = np.abs(y - (up_y(np.minimum(s, 1)) + .0030)) - (.0050 - .0030 * s ** 2); dl = np.abs(y - (lo_y(np.minimum(s, 1)) - .0040)) - (.0060 - .0036 * s ** 2)
    inside = (y < up_y(np.minimum(s, 1)) + .002) & (y > lo_y(np.minimum(s, 1)) - .002)
    lip = np.maximum(step(.0012, -.0008, du), step(.0014, -.0008, dl)) * step(1.06, .97, s) * on
    col = mix(col, (152, 86, 70), lip * .74); col = mix(col, (178, 104, 90), step(.001, -.004, dl) * lip * .45)
    col = mix(col, (70, 28, 26), (inside & on & (s < 1)) * .9)
    # dark lash line along the upper lid, softer below
    ex = ax - .0305; t = np.clip(np.abs(ex) / .0166, 0, 1); ey = y - ex * .06
    lash = step(.0016, .0003, np.abs(ey - .0068 * (1 - t ** 2.2))) + .35 * step(.0012, .0002, np.abs(ey + .0059 * (1 - t ** 2.4)))
    col = mix(col, (24, 15, 13), lash * (np.abs(ex) < .0166) * on * .92)
    # beard: sideburn, jaw line, chin, moustache; soft edges, darker along the jaw
    th = np.arctan2(ax, z + .012)
    top = np.interp(th, [0, .15, .32, .46, .60, .78, .98, 1.12, 1.26, 1.40], [-.0975, -.0965, -.0910, -.0830, -.0750, -.0630, -.0460, -.0220, .0030, .0300])
    bot = np.interp(th, [0, .5, .9, 1.2, 1.4, 1.6], [-.1340, -.1290, -.1130, -.0930, -.0800, -.0600])
    e = noise(p, 230) * .0020 + noise(p, 70) * .0012
    jaw = .90 * step(.0085, -.0065, y - top + e) * step(-.0055, .0060, y - bot + e) * step(1.40, 1.28, th + e * 8)
    mous = step(.0030, -.0022, np.abs(y - np.interp(ax, [0, .008, .020, .034, .042], [-.0500, -.0490, -.0508, -.0555, -.0620]) + e * .6) - np.interp(ax, [0, .004, .012, .030, .042], [.0020, .0036, .0042, .0036, .0022])) * (ax < .043) * on
    link = step(.0045, -.001, np.abs(ax - .0415) - .0030 + e) * step(-.058, -.066, y) * step(-.092, -.084, y) * on
    soul = step(.003, -.002, np.hypot(ax / 1.5, y + .0885) - .0045 + e) * on
    b = np.clip(np.maximum.reduce([jaw, mous * 1.05, link * .62, soul * .7]), 0, 1) * (1 - lip)
    line = np.interp(th, [.80, .95, 1.10, 1.25, 1.42, 1.60, 2.00, 2.20, 2.5, 3.15], [.0300, .0300, .0080, -.0160, -.0220, .0000, .0010, -.0300, -.0700, -.0760])
    fade = step(-.016, .004, y - line + e * 1.5) * step(.75, 1.0, th) * .85
    b = np.maximum(b, fade)
    b = b * (1 - ((z > -.037) & (z < .012) & (th > 1.12) & (y > -.064) & (y < .010) & (ax > .0705)))   # keep the ears clean
    hairs = .84 + .16 * np.clip(noise(p * v(1, .45, 1), 900) * 1.6, -1, 1)
    col = mix(col, (17, 13, 13), b * .97 * hairs)
    rough = 172 - 32 * (g((0, .030), (.035, .03)) + g((0, -.026), (.012, .014)) + g((.036, -.026), (.016, .012))) - 40 * lip + 70 * b
    return p, col, b, rough

OUT = 'public/models'

def morphs(p):
    """Small moves for talking: 'jaw' drops the lower lip and chin, 'close' brings the lips together."""
    ax, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; s = np.clip(ax / MW, 0, 1); mid = (up_y(s) + lo_y(s)) / 2; h = up_y(s) - lo_y(s)
    low = step(-.0015, .0015, mid - y) * step(.060, .030, ax) * step(-.02, .045, z)
    jaw = low * step(-.150, -.112, y); d = np.zeros_like(p)
    j = d.copy(); j[:, 1] = -.0085 * jaw * (1 - .6 * s ** 4); j[:, 2] = -.0025 * jaw
    c = d.copy(); c[:, 1] = low * h * .93 * np.exp(-np.maximum(lo_y(s) - y, 0) / .016)
    return {'jaw': j, 'close': c}
