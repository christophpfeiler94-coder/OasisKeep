"""Textures of the Royal Stables. Shares its stone, brick, wood and foliage with the citadel (tools/citadel/gen_textures.py)
and adds what a stable needs: arabesque tile, jali lattice, shingles, hay, a straw-strewn yard, stall doors, saddle
blankets, striped canvas, the horse banner and coats for the horses. OASIS_HORSE = the mount as a plain GLB with PNGs."""
import os, sys, math, runpy
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); CIT = os.path.join(D, '..', 'citadel'); OUT = os.path.join(D, 'textures')
os.makedirs(OUT, exist_ok=True)
G = runpy.run_path(os.path.join(CIT, 'gen_textures.py'))
hexrgb, tnoise, nfh, wrap_blur = G['hexrgb'], G['tnoise'], G['normal_from_height'], G['wrap_blur']
rng = np.random.default_rng(23)
c8 = lambda v: tuple(int(max(0, min(1, x)) * 255) for x in v)


def save(name, rgb, hgt=None, k=4.0):
    cv2.imwrite(f'{OUT}/{name}.png', cv2.cvtColor((np.clip(rgb, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR))
    if hgt is not None:
        cv2.imwrite(f'{OUT}/{name}_nrm.png', cv2.cvtColor(nfh(hgt.astype(np.float32), k), cv2.COLOR_RGB2BGR))


# --- arabesque tile: scrolling vines with leaves and rosettes, repeats in both directions
def arabesque(name, ground, vine, leaf, petal, heart, size=1024):
    can = np.zeros((size, size, 3), np.uint8); can[:] = c8(ground)
    S = size
    def wrapdraw(fn):
        for ox in (-S, 0, S):
            for oy in (-S, 0, S): fn(ox, oy)
    def spiral(cx, cy, r, a0, turn, w):
        pts = []
        for i in range(60):
            t = i / 59; a = a0 + turn * t * 2 * math.pi * 1.35; rr = r * (1 - 0.86 * t)
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
        def d(ox, oy): cv2.polylines(can, [np.int32([(x + ox, y + oy) for x, y in pts])], False, c8(vine), w, cv2.LINE_AA)
        wrapdraw(d)
        for i in range(3, 54, 4):
            x, y = pts[i]; x2, y2 = pts[i + 1]; a = math.atan2(y2 - y, x2 - x) + turn * (1.0 if (i // 4) % 2 else -1.0)
            L = 84 * (1 - 0.35 * i / 60)
            def lf(ox, oy, x=x, y=y, a=a, L=L):
                q = [(0, 0), (L * .45, L * .26), (L, 0), (L * .45, -L * .26)]
                q = [(x + ox + u * math.cos(a) - v * math.sin(a), y + oy + u * math.sin(a) + v * math.cos(a)) for u, v in q]
                cv2.fillPoly(can, [np.int32(q)], c8(leaf), cv2.LINE_AA)
            wrapdraw(lf)
    q = S // 4
    for (cx, cy, sg) in ((q, q, 1), (3 * q, q, -1), (q, 3 * q, -1), (3 * q, 3 * q, 1)):
        spiral(cx, cy, S * .235, math.pi / 4, sg, 12); spiral(cx, cy, S * .235, math.pi * 5 / 4, sg, 12)
    def rosette(cx, cy, r, n=8):
        def d(ox, oy):
            for k in range(n):
                a = 2 * math.pi * k / n
                c = (int(cx + ox + r * .58 * math.cos(a)), int(cy + oy + r * .58 * math.sin(a)))
                cv2.ellipse(can, c, (int(r * .44), int(r * .2)), math.degrees(a), 0, 360, c8(petal), -1, cv2.LINE_AA)
            cv2.circle(can, (int(cx + ox), int(cy + oy)), int(r * .3), c8(heart), -1, cv2.LINE_AA)
            cv2.circle(can, (int(cx + ox), int(cy + oy)), int(r * .13), c8(ground), -1, cv2.LINE_AA)
        wrapdraw(d)
    for cx, cy in ((q, q), (3 * q, q), (q, 3 * q), (3 * q, 3 * q)): rosette(cx, cy, 52)
    rosette(0, 0, 92, 10); rosette(S // 2, S // 2, 92, 10); rosette(S // 2, 0, 58); rosette(0, S // 2, 58)
    img = can.astype(np.float32) / 255
    yy, xx = np.mgrid[0:S, 0:S]; gr = ((xx % 128) < 3) | ((yy % 128) < 3)
    ids = (xx // 128) + 8 * (yy // 128); img *= (1 + rng.normal(0, .06, 64)[ids])[..., None]
    img[gr] *= .7; g = tnoise(S, S, (1, 5, 30), (.3, .3, .4)); img *= (1 + .05 * g)[..., None]
    save(name, img, np.where(gr, -.5, .1) + .03 * g, 2.5)


arabesque('floral_lapis', hexrgb('#142A78'), hexrgb('#D9A740'), hexrgb('#2FA3A6'), hexrgb('#EBC45E'), hexrgb('#F3E8CC'))
arabesque('floral_turq', hexrgb('#1B8792'), hexrgb('#123070'), hexrgb('#183B86'), hexrgb('#F0E4C4'), hexrgb('#D9A740'))


# --- jali: pierced star lattice over darkness
def jali(size=512):
    dark = hexrgb('#120C08'); stone = hexrgb('#D8B280')
    m = np.zeros((size, size), np.uint8); q = size // 2
    def ln(a, b, w):
        for ox in (-size, 0, size):
            for oy in (-size, 0, size): cv2.line(m, (int(a[0] + ox), int(a[1] + oy)), (int(b[0] + ox), int(b[1] + oy)), 255, w, cv2.LINE_AA)
    for cx, cy in ((0, 0), (q, q)):
        for r, w in ((size * .3, 30), (size * .13, 22)):
            p = [(cx + (r if i % 2 == 0 else r * .66) * math.cos(math.pi * i / 8), cy + (r if i % 2 == 0 else r * .66) * math.sin(math.pi * i / 8)) for i in range(16)]
            for i in range(16): ln(p[i], p[(i + 1) % 16], w)
        for i in range(8):
            a = math.pi * i / 4; ln((cx + size * .13 * math.cos(a), cy + size * .13 * math.sin(a)), (cx + size * .36 * math.cos(a), cy + size * .36 * math.sin(a)), 22)
    f = cv2.GaussianBlur(m, (0, 0), 2).astype(np.float32) / 255; g = tnoise(size, size, (1, 6), (.5, .5))
    sh = cv2.GaussianBlur(np.roll(m, 9, 0), (0, 0), 5).astype(np.float32) / 255
    save('jali', (dark[None, None] * (1 - f[..., None]) + stone[None, None] * f[..., None]) * (1 + .06 * g[..., None]) * (1 - .25 * (1 - f) * sh)[..., None], f, 7)


jali()


# --- cedar shingles
def shingles(size=1024, rows=10):
    rh = size // rows; col = np.zeros((size, size, 3), np.float32); hgt = np.zeros((size, size), np.float32)
    grain = wrap_blur(rng.standard_normal((size, size)).astype(np.float32), 1.2)
    grain = cv2.resize(cv2.resize(grain, (size, size // 24)), (size, size), interpolation=cv2.INTER_CUBIC); grain /= grain.std()
    tones = [hexrgb(h) for h in ('#7C5230', '#8E6340', '#6A4527', '#9A7250', '#75553A')]
    for r in range(rows + 1):
        x = int(rng.integers(-60, 0)); y0 = r * rh
        while x < size:
            w = int(rng.integers(52, 96)); drop = int(rng.integers(-7, 8)); t = tones[int(rng.integers(5))] * rng.uniform(.85, 1.12)
            ya, yb = max(0, y0 + 0), min(size, y0 + rh + drop)
            xa, xb = max(0, x + 2), min(size, x + w - 2)
            if yb > ya and xb > xa:
                f = np.linspace(0, 1, yb - ya)[:, None]
                col[ya:yb, xa:xb] = t * (.62 + .42 * f[..., None]); hgt[ya:yb, xa:xb] = .2 + .8 * f
                col[max(ya, yb - 4):yb, xa:xb] *= .55
            x += w
    col = np.where(col.sum(2, keepdims=True) == 0, hexrgb('#2A1A10')[None, None], col); col *= (1 + .1 * grain)[..., None]
    save('shingle', col * 1.28, hgt + .05 * grain, 5)


shingles()


# --- hay, and the yard: packed earth with trodden straw
def strands(img, n, L, cols, w=1, hg=None):
    s = img.shape[0]
    for _ in range(n):
        x, y, a = rng.uniform(0, s), rng.uniform(0, s), rng.uniform(0, math.pi); l = rng.uniform(.4, 1) * L; b = rng.normal(0, .18)
        p = np.array([(x + l * t * math.cos(a + b * t), y + l * t * math.sin(a + b * t)) for t in (0, .5, 1)]); c = cols[int(rng.integers(len(cols)))] * rng.uniform(.8, 1.15); hh = float(rng.uniform(.3, 1))
        for ox in (-s, 0, s):
            for oy in (-s, 0, s):
                q = p + (ox, oy)
                if q.max(0).min() < 0 or q.min(0).max() > s: continue
                cv2.polylines(img, [np.int32(q * 8)], False, tuple(float(v) for v in c), w, cv2.LINE_AA, 3)
                if hg is not None: cv2.polylines(hg, [np.int32(q * 8)], False, hh, w, cv2.LINE_AA, 3)


H = [hexrgb(h) for h in ('#C79A48', '#D9B163', '#B08338', '#E3C27C', '#96702F')]
hay = np.zeros((512, 512, 3), np.float32) + hexrgb('#7E5A26'); hh = np.zeros((512, 512), np.float32); strands(hay, 5200, 70, H, 2, hh)
save('hay', hay * 1.1, hh, 3)
g = tnoise(1024, 1024, (1, 4, 14, 60), (.25, .25, .25, .25)); yard = hexrgb('#A67C4C')[None, None] * (1 + .1 * g[..., None]); yh = .3 * g
yard = np.ascontiguousarray(yard.astype(np.float32)); yh = np.ascontiguousarray(yh.astype(np.float32)); strands(yard, 1900, 46, H[:4], 2, yh)
save('yard', yard * 1.12, yh, 2.5)


# --- stall half-door (whole door), saddle blanket, canvas, banner
wood = cv2.cvtColor(cv2.imread(f'{CIT}/textures/cedar.png'), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
def stalldoor(w=512, h=384):
    col = cv2.resize(wood[:, :], (w, h)) * 1.12; hg = np.zeros((h, w), np.float32); hg[:, ::64] = -.6; hg[:, 1::64] = -.6
    fr = np.ascontiguousarray(np.rot90(cv2.resize(wood, (h, w)))) * .82; m = np.zeros((h, w), np.uint8)
    cv2.rectangle(m, (0, 0), (w, 46), 255, -1); cv2.rectangle(m, (0, h - 46), (w, h), 255, -1); cv2.rectangle(m, (0, 0), (40, h), 255, -1); cv2.rectangle(m, (w - 40, 0), (w, h), 255, -1)
    cv2.line(m, (30, h - 40), (w - 30, 40), 255, 44, cv2.LINE_AA)
    sh = cv2.GaussianBlur(np.roll(m, 7, 0), (0, 0), 5).astype(np.float32)[..., None] / 255; f = m.astype(np.float32)[..., None] / 255
    col = col * (1 - .5 * sh) * (1 - f) + fr * f; hg += f[..., 0]
    e = cv2.Canny(m, 50, 100) > 0; col[e] *= .5
    for x in (20, w - 20):
        for y in (23, h // 2, h - 23): cv2.circle(col, (x, y), 9, c8f('#D9A740'), -1, cv2.LINE_AA)
    save('stalldoor', col, hg, 5)
def c8f(h): return tuple(float(x) for x in hexrgb(h))
stalldoor()


def rug(name, a, b, w=384, h=512):
    im = np.zeros((h, w, 3), np.float32) + hexrgb(a); G_, C_ = c8f('#D9A740'), c8f('#EFE2C2')
    for i, c in ((0, C_), (12, c8f(b)), (44, G_), (52, c8f(a))): cv2.rectangle(im, (i, i), (w - 1 - i, h - 1 - i), c, -1)
    for t in range(30, h - 20, 26):
        for x in (28, w - 28): cv2.circle(im, (x, t), 7, C_, -1, cv2.LINE_AA)
    for t in range(30, w - 20, 26):
        for y in (28, h - 28): cv2.circle(im, (t, y), 7, C_, -1, cv2.LINE_AA)
    for r, c in ((120, G_), (104, c8f(b)), (64, C_), (48, c8f(a)), (22, G_)):
        cv2.fillPoly(im, [np.int32([(w // 2, h // 2 - r * 1.4), (w // 2 + r, h // 2), (w // 2, h // 2 + r * 1.4), (w // 2 - r, h // 2)])], c, cv2.LINE_AA)
    n = rng.normal(0, .05, (h, w, 1)); weave = .05 * ((np.arange(h) % 4 < 2)[:, None, None]); save(name, im * (1 + n - weave), n[..., 0], 2)
rug('rug_red', '#8E2A22', '#1B2C6B'); rug('rug_blue', '#1B2C6B', '#8E2A22')
xx = np.arange(512); cs = np.where(((xx // 64) % 2)[None, :, None] == 0, hexrgb('#EADBB8'), hexrgb('#24488F')).repeat(512, 0).astype(np.float32)
g = tnoise(512, 512, (1, 3, 40), (.3, .3, .4)); save('canvas', cs * (1 + .07 * g[..., None]), g, 1.5)


def horse_mask():
    m = cv2.imread(os.environ.get('OASIS_HORSE_MASK', os.path.join(D, 'horse-silhouette.png')), 0)
    ys, xs = np.where(m > 128); return m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def banner(w=768, h=560):
    im = np.zeros((h, w, 3), np.float32) + hexrgb('#122562'); gold = hexrgb('#E2B044')
    cv2.rectangle(im, (0, 0), (w, h), c8f('#E2B044'), 44); cv2.rectangle(im, (40, 40), (w - 41, h - 41), c8f('#EFE2C2'), 4)
    for x in range(48, w - 30, 44):
        for y in (11, h - 12): cv2.circle(im, (x, y), 6, c8f('#122562'), -1, cv2.LINE_AA)
    for y in range(48, h - 30, 44):
        for x in (11, w - 12): cv2.circle(im, (x, y), 6, c8f('#122562'), -1, cv2.LINE_AA)
    m = horse_mask(); s = min(400 / m.shape[1], 340 / m.shape[0]); m = cv2.resize(m, None, fx=s, fy=s, interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255
    y0, x0 = (h - m.shape[0]) // 2 + 14, (w - m.shape[1]) // 2; r = im[y0:y0 + m.shape[0], x0:x0 + m.shape[1]]; r[:] = r * (1 - m) + gold * m
    for x, y in ((120, 120), (w - 120, 120), (120, h - 120), (w - 120, h - 120)):
        p = [(x + (26 if i % 2 == 0 else 12) * math.cos(math.pi * i / 8), y + (26 if i % 2 == 0 else 12) * math.sin(math.pi * i / 8)) for i in range(16)]; cv2.fillPoly(im, [np.int32(p)], c8f('#E2B044'), cv2.LINE_AA)
    n = tnoise(512, 512, (1, 3), (.5, .5)); n = cv2.resize(n, (w, h)); save('horsebanner', im * (1 + .05 * n[..., None]), n, 1.2)
banner()

# --- ribbed dome glaze: courses only, the ribs are modelled
S = 1024; g = tnoise(S, S, (1, 6, 40), (.3, .3, .4)); yy, xx = np.mgrid[0:S, 0:S]; rowi = yy // 64; ox = (xx + 32 * (rowi % 2)) % S
ids = (ox // 64) + 16 * rowi; t = hexrgb('#1C8E98')[None, None] * (1 + rng.normal(0, .1, 256)[ids] + .08 * g)[..., None]
t = t * (1 - .0) ; gr = ((ox % 64) < 3) | ((yy % 64) < 3); t[gr] *= .62; save('domeglaze', t, np.where(gr, -.4, .1), 2.5)
print('stables textures', len(os.listdir(OUT)))
g = tnoise(512, 512, (1, 4, 18, 60), (.25, .25, .25, .25)); save('plain', hexrgb('#D8AC72')[None, None] * (1 + .08 * g[..., None]), g, 2.2)   # small worked stones
