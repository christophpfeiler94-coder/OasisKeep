"""The lanterns' texture sheet: every chart of plan.py painted from photographs, with its relief. python3 paint.py [preview folder]
Writes assets/materials/lantern.webp (colour) and lantern-surface.webp (slope u, slope v, metal, roughness, side by side in grey)."""
import cv2, os, sys
import numpy as np
from PIL import Image
from plan import *
D = os.path.dirname(os.path.abspath(__file__)); PAD = 5
load = lambda p: np.asarray(Image.open(os.path.join(D, p)).convert('RGB'), 'f4') / 255
PH = {n: load(f'photos/{n}.webp') for n in ('brass', 'verdigris', 'iron', 'glass', 'stone')}; PH['wood'] = load('../civic/photos/oldwood.webp')
def even(im, s=.16):
    """Take the photograph's broad light and dark out of it, so that no patch of it shows as such."""
    k = int(im.shape[0] * s) | 1; return np.clip(im - cv2.GaussianBlur(im, (0, 0), k / 2, borderType=cv2.BORDER_REFLECT) * .8 + im.mean((0, 1)) * .8, 0, 1)
for n in ('brass', 'iron', 'stone', 'wood'): PH[n] = even(PH[n])
lum = lambda c: c @ np.array([.3, .55, .15], 'f4')
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * (t[..., None] if np.ndim(a) == 3 or np.ndim(b) == 3 or (np.ndim(b) == 1 and np.ndim(t) == 2) else t)
col = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], 'f4')

class Chart:
    def __init__(s, name):
        c = s.c = CHARTS[name]; s.name = name; s.w, s.h, s.d = c['w'], c['h'], c['d']; nx, ny = round(s.w * s.d), round(s.h * s.d)
        s.U, s.V = np.meshgrid((np.arange(-PAD, nx + PAD) + .5) / s.d, (np.arange(-PAD, ny + PAD) + .5) / s.d); s.U = s.U.astype('f4'); s.V = s.V.astype('f4'); s.round = 'fold' in c or name in ('wood', 'chain')
        s.seed = sum(map(ord, name))
    def photo(s, n, wide, dx=.13, dy=.37, turn=False, sharp=0):
        """A photograph `wide` tiles across. On round parts its two ends are blended, so that the seam is lost."""
        im = PH[n]; N = im.shape[0]; dx, dy = (dx + s.seed * .137) % 1, (dy + s.seed * .311) % 1
        def at(u, v): u, v = (v, u) if turn else (u, v); return cv2.remap(im, ((u / wide + dx) * N).astype('f4'), ((v / wide + dy) * N).astype('f4'), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)
        a = at(s.U % s.w if s.round else s.U, s.V)
        if s.round: u = s.U % s.w; b = at(u + s.w, s.V); a = mix(b, a, step(0, .22, u / s.w))
        if sharp: a = np.clip(a + (a - cv2.GaussianBlur(a, (0, 0), 2)) * sharp, 0, 1)
        return a
    def noise(s, size, k=0, octaves=3):
        r = np.random.default_rng(s.seed * 31 + k); out = 0; amp = 1; tot = 0
        for o in range(octaves):
            sz = size / 2 ** o; nx = max(2, round(s.w / sz)); ny = int(s.h / sz) + 4; g = r.random((ny, nx)).astype('f4'); g = np.concatenate([g, g[:, :3]], 1) if s.round else np.concatenate([g, r.random((ny, 3)).astype('f4')], 1)
            x = (s.U % s.w if s.round else np.clip(s.U, 0, s.w)) / s.w * nx; y = np.clip(s.V, 0, s.h) / sz + 1; xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - xi, y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
            xi = np.clip(xi, 0, nx); out = out + amp * ((g[yi, xi] * (1 - fx) + g[yi, xi + 1] * fx) * (1 - fy) + (g[yi + 1, xi] * (1 - fx) + g[yi + 1, xi + 1] * fx) * fy); tot += amp; amp *= .55
        return out / tot
    def bends(s):
        """Turned parts: how near each row lies to an outer edge (worn bright) and to an inner corner (dirt), and its height."""
        pr = s.c['profile']; at = run(pr); out = np.zeros_like(s.V); inn = np.zeros_like(s.V)
        for i in range(1, len(pr) - 1):
            a, b = np.array(pr[i][:2]) - pr[i - 1][:2], np.array(pr[i + 1][:2]) - pr[i][:2]; t = math.atan2(a[0] * b[1] - a[1] * b[0], a @ b)
            (out if t > 0 else inn)[:] += np.exp(-((s.V - at[i]) / .0011) ** 2) * min(1, abs(t) * 1.3)
        return np.clip(out, 0, 1), np.clip(inn, 0, 1), np.interp(s.V, at, [p[1] for p in pr]).astype('f4'), np.interp(s.V, at, [p[0] for p in pr]).astype('f4')

def slope(h, d, amount=1.0):
    gy, gx = np.gradient(cv2.GaussianBlur(h, (0, 0), .6)); return np.clip(-gx * d * amount, -1.4, 1.4), np.clip(-gy * d * amount, -1.4, 1.4)
def hollow(h, d, r=.0016): return h - cv2.GaussianBlur(h, (0, 0), r * d)                     # above 0: stands out, below: lies deep
class Paint:
    """Colour, height in tiles, metal and roughness of one chart."""
    def brass(s, c, wide=.15, deep=.00035, gold=1.0):
        p = c.photo('brass', wide, sharp=.4); l = lum(p); l = (l - l.mean()) / (l.std() + 1e-4); s.h = l * deep * .35; t = np.clip(.5 + l * .20, 0, 1); n = c.noise(.03, 1)
        s.rgb = mix(mix(col('5c4020'), col('b0853f'), t), col('e6c27a'), step(.62, 1, t) * .7) * (.86 + .28 * n)[..., None]; s.rgb = s.rgb * .72 + p * .34; s.metal = np.ones_like(l); s.rough = .42 - .10 * t + .16 * step(.45, .75, n); return s
    def copper(s, c, wide=.20):
        p = c.photo('verdigris', wide, sharp=.5); g = step(-.06, .10, p[..., 1] - p[..., 0] - .02); l = lum(p); s.rgb = mix(np.clip(p * np.array([1.25, .95, .70], 'f4'), 0, 1), np.clip(p * np.array([.92, 1.10, 1.06], 'f4'), 0, 1), g); s.h = (l - .5) * .0007 + g * .0003; s.metal = 1 - g * .92; s.rough = .46 + g * .36; s.green = g; return s
    def iron(s, c, wide=.13):
        p = c.photo('iron', wide, sharp=.5); l = lum(p); rust = step(.02, .12, p[..., 0] - p[..., 2]); s.h = (l - l.mean()) * .0022; n = step(.52, .78, c.noise(.022, 2)); r = np.clip(rust * .8 + n * .55, 0, 1)
        s.rgb = mix(p * .92 + .02, col('7a4526') * (.5 + l[..., None] * 1.3), r * .85); s.metal = 1 - r * .9; s.rough = .50 + r * .36; return s
    def stone(s, c, wide=.22):
        p = c.photo('stone', wide, sharp=.6); l = lum(p); s.rgb = np.clip(p * np.array([1.18, 1.13, 1.05], 'f4') + .05, 0, 1); s.h = (l - .5) * .006; s.metal = np.zeros_like(l); s.rough = np.full_like(l, .93); return s
    def tint(s, colour, t, metal=None, rough=None):
        t = np.clip(t, 0, 1); s.rgb = mix(s.rgb, np.broadcast_to(colour, s.rgb.shape), t)
        if metal is not None: s.metal = mix(s.metal, metal, t)
        if rough is not None: s.rough = mix(s.rough, rough, t)
        return s
    def relief(s, h, c, dark=.9, bright=.5, r=.0014):
        """Chased or cut work: dirt settles in its hollows, its crowns are rubbed bright."""
        s.h = s.h + h; k = hollow(h, c.d, r) / (np.abs(h).max() * .5 + 1e-9); s.tint(col('2a1c10'), np.clip(-k, 0, 1) * dark, .25 if s.metal.max() > .5 else 0, .8); s.rgb = s.rgb * (1 + np.clip(k, 0, 1) * bright)[..., None]; s.rough = s.rough - np.clip(k, 0, 1) * .12; return s
    def age(s, c, sand=.0, drip=.5):
        out, inn, z, r = c.bends(); n = c.noise(.012, 5); s.rgb = s.rgb * (1 + out * (.25 + .7 * n))[..., None]; s.rough = s.rough - out * .1; s.tint(col('24180f'), inn * (.5 + .5 * n), .2, .85)
        s.tint(col('4f8a78'), inn * step(.45, .7, c.noise(.018, 6)) * drip, .05, .85); return s
GRIME, DUST, SOOT = col('2a1c10'), col('b08a5c'), col('120e0b')
circle = lambda u, v, r, s=.0004: 1 - step(r - s, r + s, np.hypot(u, v))
def cells(x, n, w): k = w / n; return (x % k) - k / 2, k                                        # position within one of n repeats, their width

def lathed(c, s, kind, hand):
    pr, fold = c.c['profile'], c.c['fold']; at = run(pr); out, inn, z, r = c.bends(); U, V = c.U, c.V; N = (16 if not hand else 12) // fold
    if kind == 'pan':
        a, b = at[2 if not hand else 1], at[5 if not hand else 2]; m = step(a, a + .003, V) * (1 - step(b - .003, b, V)); x, k = cells(U, N * 2, c.w)                    # gadroons up the bowl, a beaded rim, soot on the floor inside
        s.relief(m * np.sqrt(np.clip(1 - (x / (k * .5)) ** 2, 0, 1)) * .0016, c); v0 = (at[6 if not hand else 3] + at[7 if not hand else 4]) / 2; x, k = cells(U, N * 5, c.w); s.relief(circle(x, V - v0, .0019, .0012) * .0011, c, .6)
        fl = step(at[-2], at[-2] + .004, V); s.tint(SOOT, fl * .75, .1, .9); s.tint(DUST, (1 - step(0, .02, V)) * .25, 0, .95)
    if kind == 'cornice':
        s.tint(SOOT, (1 - step(at[1] - .002, at[1] + .004, V)) * .92, .05, .95); v0 = at[5 if not hand else 3] + .0022; x, k = cells(U, N * 4, c.w); s.relief(circle(x, V - v0, k * .30, .0012) * .0012, c, .8)
        v1 = (at[3 if not hand else 2] + at[4 if not hand else 3]) / 2; x, k = cells(U, N * 3, c.w); s.relief(step(.15, .5, np.cos(x / k * TAU) * .5 + .5 - np.abs(V - v1) / .006) * .0009, c)
        s.tint(DUST, step(at[-3], at[-1], V) * (.25 + .35 * c.noise(.02, 8)), 0, .95)
    if kind == 'dome':
        L = at[-1]; x, k = cells(U + c.w / N / 2, N, c.w); rib = np.exp(-(x / .0021) ** 2) * (1 - step(L * .86, L * .93, V)); s.h = s.h + rib * .0011
        b = Paint().brass(c); s.rgb = mix(s.rgb, b.rgb * 1.05, step(.3, .7, rib)); s.metal = mix(s.metal, b.metal, step(.3, .7, rib)); s.rough = mix(s.rough, b.rough, step(.3, .7, rib)); edge = np.exp(-((np.abs(x) - .0027) / .0007) ** 2) * (1 - step(L * .86, L * .93, V)); s.tint(GRIME, edge * .75, .1, .9)
        for a, w in ((at[1 if not hand else 1] * .8, .0024), (L * .88, .0030)): t = np.exp(-((V - a) / w) ** 4); s.h = s.h + t * .0010; s.rgb = mix(s.rgb, b.rgb, step(.3, .7, t)); s.metal = mix(s.metal, 1, step(.3, .7, t)); s.rough = mix(s.rough, b.rough, step(.3, .7, t)); s.tint(GRIME, np.exp(-((np.abs(V - a) - w * 1.05) / .0006) ** 2) * .8, .1, .9)
        run_ = c.noise(.004, 9, 2) * .6 + .4 * np.clip(1 - V / L, 0, 1); s.tint(col('9cc4b4'), step(.62, .85, run_) * (1 - step(L * .1, L * .6, V)) * .45 * (1 - step(.3, .7, rib)), .0, .92); s.tint(DUST, step(L * .35, L * .95, V) * step(.4, .7, c.noise(.02, 11)) * .35, 0, .95)
        if kind == 'finial': s.rgb = s.rgb * 1.12
    if kind == 'rod': tw = np.sin((U / c.w + V * 95) * TAU); s.relief(step(-.3, .8, tw) * .0011 * step(.008, .012, V) * (1 - step(c.h - .012, c.h - .008, V)), c, .9, .5)
    if kind == 'cup': s.tint(SOOT, step(c.h * .55, c.h * .7, V) * .85, .1, .7)
    s.age(c); s.tint(SOOT, inn * .25)

def make(name):
    c = Chart(name); s = Paint(); hand = name.startswith('h_'); kind = name[2:] if hand else name; U, V = c.U, c.V
    if kind in ('block', 'slab', 'foot'):
        s.stone(c); n = c.noise(.05, 1); m = c.noise(.012, 2)
        if kind == 'foot':
            out, inn, z, r = c.bends(); s.rgb = s.rgb * (1 + out * .22)[..., None]; s.tint(col('5f4a33'), inn * .75); at = run(c.c['profile']); x, k = cells(U, 16, c.w)
            v0 = (at[3] + at[4]) / 2; s.relief(-step(.55, .8, np.cos(x / k * TAU) * .5 + .5 - np.abs(V - v0) / .011) * .0014, c, .55, .1); up = z
        elif kind == 'block':
            up = .0425 - V; x, k = cells(U, 1, c.w); f = np.maximum(np.abs(x) - (k / 2 - .011), np.abs(V - .017) - .0085); s.relief(-np.exp(-(f / .0011) ** 2) * .0014, c, .7, .1); s.rgb = s.rgb * (1 + .2 * np.exp(-(np.abs(V - .003) / .002) ** 2) + .15 * np.exp(-((c.w / 2 - np.abs(x)) / .002) ** 2))[..., None]
        else:
            up = np.full_like(U, .045); q = np.hypot(U - c.w / 2, V - c.w / 2); s.tint(col('5f4a33'), np.exp(-((q - .076) / .006) ** 2) * .6)
        chips = step(.60, .66, c.noise(.016, 7)); s.h = s.h - chips * .0010; s.rgb = s.rgb * (1 - chips * .10)[..., None]; s.tint(col('7d6243'), step(.45, .8, n) * .40); s.tint(col('544433'), step(.55, .75, m) * .28)
        s.tint(col('c49a66'), np.clip(1 - step(.004, .030, up + (n - .5) * .03), 0, 1) * .8 + (.35 * step(.4, .7, m) if kind == 'slab' else 0)); s.rgb = s.rgb * .96
    elif kind == 'wood':
        p = c.photo('wood', .26, .02, .1, sharp=.6); l = lum(p); s.h = (l - .5) * .006; s.metal = np.zeros_like(l); s.rough = .86 - .1 * step(.4, .7, l); s.rgb = np.clip((p * .9 + .02) * np.array([1.14, .93, .72], 'f4'), 0, 1); n = c.noise(.06, 3)
        x = (U / c.w - .37 - .06 * np.sin(V * 9) + .03 * (c.noise(.03, 4) - .5)); x = (x + .5) % 1 - .5; crack = np.exp(-(x / .012) ** 2) * step(.04, .08, V) * (1 - step(.24, .30, V)); s.h = s.h - crack * .0035; s.tint(col('140c07'), crack * .95)                    # the long seasoning crack
        z = V + POST['z'][0]
        for a, w in ((.1425, .004), (.283, .003), (.300, .003), (.440, .004)): s.tint(col('24170d'), np.exp(-((z - a) / w) ** 2) * .75)
        for a in (.283, .440): s.tint(col('6e4326'), step(.45, .8, c.noise(.008, 6)) * np.clip(1 - (a - z) / .055, 0, 1) * (z < a) * .55)                                                                         # rust has run from the iron
        s.tint(DUST, np.clip(1 - (z - .14) / .10, 0, 1) * step(.35, .7, n) * .45); s.rgb = s.rgb * (.82 + .4 * n)[..., None]
    elif kind in ('shoe', 'hoop', 'collar'):
        s.iron(c)
        if kind == 'collar': b = Paint().brass(c); at = run(c.c['profile']); t = step(at[4] - .001, at[4] + .001, V); s.rgb = mix(s.rgb, b.rgb, t); s.h = mix(s.h, b.h, t); s.metal = mix(s.metal, b.metal, t); s.rough = mix(s.rough, b.rough, t)
        out, inn, z, r = c.bends(); s.age(c, drip=.2 if kind == 'collar' else 0); at = run(c.c['profile']); v0 = sum(at[3:5] if kind == 'shoe' else at[1:3]) / 2; x, k = cells(U + .01, 2 if kind == 'shoe' else 3, c.w); q = np.hypot(x, V - v0); R = .0036 if kind == 'shoe' else .0024
        s.h = s.h + np.sqrt(np.clip(1 - (q / R) ** 2, 0, 1)) * .0016; s.tint(GRIME, np.exp(-((q - R * 1.1) / .0007) ** 2) * .8, .1, .9); s.rgb = s.rgb * (1 + .5 * circle(x, V - v0, R * .6, .001))[..., None]
        if kind == 'shoe': s.tint(col('a07a50'), (1 - step(.0, .012, V)) * .6, 0, .95)
    elif kind == 'strap':
        s.iron(c, .11); per = 2 * (.0115 + .0042); b = [x * c.h / per for x in (0, .0115, .0157, .0272, .0314)]; e = np.min([np.abs(V - q) for q in b], 0); s.rgb = s.rgb * (1 + .9 * np.exp(-(e / .0009) ** 2) * c.noise(.01, 4))[..., None]; mid = np.abs(V - (b[2] + b[3]) / 2); s.relief(-np.exp(-((mid - .0025) / .0006) ** 2) * .0009, c, .8, .2)
    elif kind in ('chain', 'bar'):
        (s.iron(c, .06) if kind == 'chain' else s.brass(c, .10, .0002))
        if kind == 'chain': b = Paint().brass(c, .08, .0002); s.rgb = b.rgb * .92; s.metal = b.metal; s.rough = b.rough + .04; s.tint(GRIME, step(.5, .75, c.noise(.007, 3)) * .5, .3, .8)
        else: s.tint(GRIME, (1 - step(.0030, .0042, V)) * .45, .4, .8); s.rgb = s.rgb * (1 + .3 * np.exp(-((V - .006) / .0012) ** 2))[..., None]
    elif kind.startswith('frame'):
        L = HAND if hand else STREET; s.brass(c, .11); hole = np.array(arch(L), 'f4') * c.d; inside = np.zeros(U.shape, 'u1'); pts = np.round((hole + np.array([c.w / 2 * c.d + PAD - .5, PAD - .5])) * 16).astype('i4'); cv2.fillPoly(inside, [pts], 255, shift=4)
        q = cv2.distanceTransform(255 - inside, cv2.DIST_L2, 5) / c.d; e = np.minimum(np.minimum(U, c.w - U), np.minimum(V, c.h - V))                              # distance from the window, from the panel's edge
        s.relief(-(np.exp(-((q - .0022) / .0006) ** 2)) * .0008, c, .9, .3); s.relief(-np.exp(-((e - .0016) / .0005) ** 2) * step(.003, .0035, q) * .0007, c, .8, .2); s.rgb = s.rgb * (1 + .6 * np.exp(-(q / .0009) ** 2))[..., None]
        x = np.abs(U - c.w / 2); top = L['arch']['top']; m = step(.0042, .0052, q) * step(.0032, .0042, e) * step(L['arch']['spring'], L['arch']['spring'] + .006, V)                                                    # leaf scrolls chased into the corners above the arch
        cx, cy = c.w / 2 - .0068, top - .0035; rr = np.hypot(x - cx, V - cy); aa = np.arctan2(V - cy, x - cx); rose = step(-.2, .5, np.cos(aa * 6)) * (rr < .0052) * (rr > .0014) + (rr < .0011) + np.exp(-((rr - .0062) / .0005) ** 2); s.relief(np.clip(rose, 0, 1) * m * .0010, c, 1, .6)
        for y in (.0036, c.h - .0036):
            for sx in (-1, 1): R = np.hypot(U - c.w / 2 - sx * (c.w / 2 - .0040), V - y); s.h = s.h + np.sqrt(np.clip(1 - (R / .0017) ** 2, 0, 1)) * .0013; s.tint(GRIME, np.exp(-((R - .0019) / .0005) ** 2) * .8, .1, .9)
        s.tint(GRIME, np.exp(-(V / .004) ** 2) * .5 + np.exp(-((c.h - V) / .004) ** 2) * .5, .3, .8); s.tint(SOOT, step(top - .03, c.h, V) * step(.4, .75, c.noise(.02, 3)) * .5, .3, .8); s.tint(col('4f8a78'), step(.58, .75, c.noise(.014, 6)) * np.exp(-(V / .012) ** 2) * .7, .1, .85); s.tint(col('4f8a78'), step(.66, .8, c.noise(.010, 9)) * .35, .2, .8)
    elif kind.startswith(('pane', 'grille')):
        # Glass holds the colour that passes through it. The hand lamp has amber, turquoise and ruby panes in turn.
        L = HAND if hand else STREET; q = Chart(name.replace('grille', 'pane')); s.rgb = q.photo('glass', .13, sharp=.8); l = lum(s.rgb); hue = {'a': None, 'b': (.20, .86, .80), 'c': (1.0, .16, .10)}[name[-1]] if hand else None; k = .55 + 1.0 * l / l.mean() * .45
        if hue: s.rgb = np.array(hue, 'f4') * k[..., None] * .9 + .03
        else: s.rgb = np.clip(s.rgb * np.array([1.06, 1.12, 1.35], 'f4') + .03, 0, 1)
        s.h = (l - l.mean()) * .006 + (q.noise(.018, 1, 2) - .5) * .0026; s.metal = np.zeros_like(l); s.rough = .10 + .20 * step(.45, .8, q.noise(.02, 2)); a = L['arch']; x = np.abs(U - c.w / 2)
        soot = step(a['foot'] + (a['top'] - a['foot']) * .45, a['top'] * 1.02, V + (q.noise(.012, 3) - .5) * .03); s.tint(col('1d120a'), soot * .72, 0, .6); s.tint(col('8d6f49'), np.exp(-((V - a['foot']) / .006) ** 2) * .55 + np.exp(-((a['half'] - x) / .0022) ** 2) * (V < a['spring']) * .4, 0, .85)
        if kind.startswith('grille'):
            f = Paint(); g = Chart(name); fr = make((('h_' if hand else '') + 'frame_' + ('a' if name[-1] in 'ac' else 'b')))[1]; b = Paint().brass(g, .10); hole = np.array(arch(L), 'f4') * c.d; inside = np.zeros(U.shape, 'u1'); cv2.fillPoly(inside, [np.round((hole + np.array([c.w / 2 * c.d + PAD - .5, PAD - .5])) * 16).astype('i4')], 255, shift=4)
            bars = np.zeros(U.shape, 'f4'); import shape
            for p, e in shape.lattice(L):
                d = e - p; n = d.length; d = d / n; X, Y = U - c.w / 2 - p.x, V - p.y; t = X * d.x + Y * d.y; bars = np.maximum(bars, (1 - step(L['bar'] * .62, L['bar'] * .62 + .0009, np.abs(X * d.y - Y * d.x))) * (t > 0) * (t < n))
            w = np.maximum(bars, 1 - inside / 255.); f = fr if fr.rgb.shape == s.rgb.shape else b; pick = lambda A, B: np.where((inside > 0)[..., None] if A.ndim == 3 else inside > 0, A, B)
            s.rgb = mix(s.rgb, pick(b.rgb, f.rgb), w); s.metal = mix(s.metal, pick(b.metal, f.metal), w); s.rough = mix(s.rough, pick(b.rough, f.rough), w); s.h = mix(s.h, pick(b.h, f.h) + .0016, w)
    else:
        for k in ('pan', 'cornice', 'dome', 'finial', 'cup', 'rod'):
            if kind == k: (s.copper(c) if k == 'dome' else s.brass(c)); lathed(c, s, k, hand)
    return c, s

def main():
    colour = np.full((SHEET, SHEET, 3), .35, 'f4'); data = np.zeros((SHEET, SHEET, 4), 'f4'); data[..., :2] = .5; data[..., 3] = .7
    for name in CHARTS:
        c, s = make(name); x, y = c.c['x'] - PAD, c.c['y'] - PAD; h, w = s.h.shape; x1, y1 = min(SHEET, x + w), min(SHEET, y + h); h, w = y1 - y, x1 - x; gx, gy = slope(s.h, c.d)
        colour[y:y1, x:x1] = np.clip(s.rgb, .01, .98)[:h, :w]; n = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); data[y:y1, x:x1] = np.clip(np.stack([gx * n * .5 + .5, gy * n * .5 + .5, np.broadcast_to(s.metal, gx.shape), np.clip(s.rough, .06, 1)], -1), 0, 1)[:h, :w]
    out = os.path.join(D, '../../assets/materials/'); im = lambda a: Image.fromarray(np.round(a * 255).astype('u1')); a, b = im(colour), im(np.concatenate([data[..., i] for i in range(4)], 1))
    a.save(out + 'lantern.webp', quality=86, method=6); b.save(out + 'lantern-surface.webp', quality=74, method=6); print('lantern.webp', os.path.getsize(out + 'lantern.webp'), 'lantern-surface.webp', os.path.getsize(out + 'lantern-surface.webp'))
    if len(sys.argv) > 1: a.save(sys.argv[1] + '/sheet.png'); b.resize((2048, 512)).save(sys.argv[1] + '/surface.png')
if __name__ == '__main__': main()
