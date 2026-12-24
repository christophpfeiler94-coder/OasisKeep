"""Full PBR sets for the fletcher (fletcher.py): limewash over clay, the floor under its shavings, oiled and carved cedar, and a sheet of
eight bands with what a composite bow is made of. Worked from photos/ (generated for the game) with the same steps as
gen_stock.py, whose helpers it borrows: colour, normals and a roughness sheet each. Runs by itself."""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read()
exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
def join(a, w=110, axes=(0, 1)):
    """Make a photograph repeat: the strip past each edge fades into the opposite side."""
    for ax in axes:
        a = np.moveaxis(a, ax, 0); n = len(a) - w; t = (np.arange(w, dtype=np.float32) / w).reshape(-1, 1, 1); t = t * t * (3 - 2 * t); h = a[:n].copy(); h[:w] = a[:w] * t + a[n:] * (1 - t); a = np.moveaxis(h, 0, ax)
    return a.clip(0, 1)
fit = lambda a, w=N, h=N: np.ascontiguousarray(cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA).clip(0, 1))
def period(a, repeats, w=40):
    """An ornament that repeats: cut at a whole number of its own steps, so that the picture closes without a seam."""
    g = lum(a); g = g - g.mean(); W = g.shape[1]; best = max(range(int(W * .72), W - w), key=lambda s: float((g[:, :W - s] * g[:, s:]).mean() / (g[:, :W - s].std() * g[:, s:].std() + 1e-6)) - 0.0 * s); print('  repeats after', best, 'of', W); return join(a[:, :best + w], w, (1,))
def bands(rows):
    """Bands one above the other, the first at the bottom (v = 0). rows: colour, height, roughness, the share of the sheet."""
    c, h, r, y = [], [], [], 0
    for a, b_, q, share in reversed(rows): k = round(N * share); c.append(fit(a, N, k)); h.append(fit(b_.astype(np.float32), N, k)); r.append(fit((np.ones(a.shape[:2], np.float32) * q).astype(np.float32), N, k))
    return np.vstack(c), np.vstack(h), np.vstack(r)
flat = lambda a, q=60, k=.6: a * ((lambda l: (l.mean() / np.maximum(l, .02)) ** k)(cv2.GaussianBlur(lum(a), (0, 0), q)))[..., None]
def rise(a, fine=1.0, slow=16): l = lum(a); d = cv2.GaussianBlur(l, (0, 0), fine) - cv2.GaussianBlur(l, (0, 0), slow); return np.clip(.5 + d / (4 * d.std()), 0, 1)
# ---- the wall: cream over honey-coloured clay; where the wash has chipped away the clay lies deeper and is duller
a = even(fit(join(load('limecoat'), 170)), 130, .6); l = lum(a); chip = step(.10, .24, a[..., 0] - a[..., 2] - .0); chip = blur(chip * step(.02, .10, blur(l, 26) - blur(l, 2)), 1.0)
h = np.clip(fromlight(a, 1.2, 12) * .8 + .1 - .5 * chip, 0, 1); slow = blur(l, 13) - blur(l, 60)      # the hand of the plasterer; fine relief stays faint, the packed normals (one direction per 4 x 4 texels) would turn it into a mosaic where the sun grazes the wall
save('lime_coat', rich(a, 1.3) * np.array([.95, .90, .82], np.float32), .30 * blur(h, 2.6) + .30 * np.clip(.5 + slow / (4 * slow.std()), 0, 1) + .1, 4.2, np.clip(.88 - .1 * (h - .5) + .10 * chip, .8, .98).astype(np.float32), .36)
# ---- the floor: curls stand proud of the tiles, horn parings and worn tile faces have a faint polish
a = even(fit(join(load('woodshavings'), 170)), 110, .6); l = lum(a); pale = step(.42, .66, blur(l, .8)); h = np.clip(fromlight(a, .9, 14) * .55 + .38 * blur(pale, 2.2), 0, 1)
save('shavings', rich(a, 1.12) * (1.02 + .22 * pale)[..., None] * np.array([1.03, .97, .86], np.float32), blur(h, 1.8), 2.8, np.clip(.92 - .10 * pale * step(.4, .7, h), .76, .95).astype(np.float32), .28)
# ---- cedar: v 0 to .25 a frieze of stars, .25 to .5 a frieze of vines, .5 to 1 plain board; the grain runs along u
p = load('carvedcedar'); H = len(p); cut = [round(H * q) for q in (.0, .5, .75, 1)]; plain, vine, star = p[cut[0] + 26:cut[1] - 16], p[cut[1] + 12:cut[2] - 10], p[cut[2] + 10:cut[3] - 10]
vine, star = period(vine, 4), period(star, 4); plain = flat(join(plain, 200, (1,)), 160, .5)
mirror = np.vstack([plain, plain[::-1]]); deep = lambda a: np.clip(.5 + (cv2.GaussianBlur(lum(a), (0, 0), 1.6) - cv2.GaussianBlur(lum(a), (0, 0), 34)) * 2.6, 0, 1)
dull = lambda a, q0, q1: q0 + (q1 - q0) * (1 - deep(a)); c, h, r = bands([(star, deep(star), dull(star, .52, .92), .25), (vine, deep(vine), dull(vine, .52, .92), .25), (plain, .5 + (rise(plain, .8, 9) - .5) * .30, np.full(plain.shape[:2], .60, np.float32), .5)])
# twenty summers: the red has gone out of it, the grain stands grey where it is proud and brown where oil and dust lie
old = lum(c)[..., None] * np.array([1.27, 1.11, .92], np.float32); dry = step(.45, .8, h)[..., None] * .16; c = c * .50 + old * .58; c = c * (1 - dry) + lum(c)[..., None] * np.array([1.35, 1.26, 1.14], np.float32) * dry
save('cedar_carved', c, h, 7, r, .30, 4)
# ---- the bow: horn for the belly, sinew for the back, bark over it, maple for the core; lacquer in two colours, silk, a goose feather
def row(n, k, a0=8, a1=8): p = load(n); q = len(p) // 4; return p[k * q + a0:(k + 1) * q - a1]
horn, sinew, bark, maple = (flat(join(row('bowbands', k, 14, 14), 260, (1,)), 200, q) for k, q in ((0, .55), (1, .4), (2, .3), (3, .3)))
red, black, silk = period(row('bowlacquer', 0, 16, 10), 4), period(row('bowlacquer', 1, 22, 14), 4), period(row('bowlacquer', 2, 6, 6), 4); feather = join(row('bowlacquer', 3, 14, 26)[:, 200:1980], 200, (1,))
gold = lambda a: step(.10, .34, a[..., 1] - a[..., 2] * 1.05) * step(.30, .5, lum(a)); E = 1 / 8; soft = lambda a, k: .5 + (rise(a, .8, 8) - .5) * k
rows = [(horn * 1.12, soft(horn, .10), .30, E), (sinew, soft(sinew, .8), .52, E), (bark * np.array([.90, .84, .76], np.float32), soft(bark, .45), .66, E), (maple * np.array([.93, .84, .70], np.float32), soft(maple, .18), .68, E), (red, .42 + .22 * gold(red), .26 + .10 * gold(red), E), (black * 1.05, .42 + .22 * gold(black), .24 + .10 * gold(black), E), (silk, soft(silk, .8), .46, E), (feather * 1.25, soft(feather, .6), .78, E)]
c, h, r = bands(rows); save('bow_parts', c, h.astype(np.float32), 5, r, .12, 3)
