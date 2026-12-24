"""The fortress masonry: five materials in one array of layers, read by src/fort-stone.js.
photos/ holds four straight-on pictures of masonry. Every whole stone is cut out of them from the middle of one joint to the middle of
the next and becomes one cell of a sheet, so any stone can stand next to any other: the game deals them out afresh for every course of
every wall. The joints are laid again by rule (sandy lime, clearly behind the stone); the chipped edges are those of the pictures.
  0 ashlar  6 x 12 stones, .25 x .115 tiles     1 boss  3 x 6, .5 x .23, the rough foot     2 walk  6 x 8 flags, .25 x .1875
  3 block   8 x 8 square stones, a whole face of a merlon or a coping       4 plain  dressed stone without a joint, repeating
The relief has a sixth layer: weather, four fields of noise (streaks, blotches, grain, drift).
  python3 tools/stone/gen_stone.py   writes tools/stone/out/<name>.png and assets/materials/fort-surface*.webp, fort-small.webp.
Then node tools/stone/pack-stone.mjs   packs the colours. Needs numpy, cv2 and PIL."""
import os, sys
import numpy as np, cv2
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, '..', '..', 'assets', 'materials'); F = np.float32
N, M, SMALL = 2048, 1024, 128                                              # colour, relief and preview sheets
rnd = np.random.default_rng(11)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lum = lambda a: a @ np.array([.3, .59, .11], F)
def photo(name): return np.asarray(Image.open(f'{D}/photos/{name}.webp').convert('RGB').resize((4096, 4096), Image.BICUBIC)).astype(F) / 255   # all measures below are for this size
def soft(a, s): return cv2.GaussianBlur(a, (0, 0), s, borderType=cv2.BORDER_REPLICATE)
def ring(a, s):                                                           # the same on a sheet that repeats
    k = int(s * 4) + 2; b = cv2.copyMakeBorder(a, k, k, k, k, cv2.BORDER_WRAP); return cv2.GaussianBlur(b, (0, 0), s)[k:-k, k:-k]

# ---------- cutting the stones ----------
def courses(g, n):                                                        # the level joints: the darkest line near where each must be
    q = np.percentile(soft(g, 2), 20, axis=1); d = cv2.GaussianBlur(q[:, None], (1, 301), 60)[:, 0] - q; H = len(d)
    y = [max(0, int(k * H / n - 60)) + int(np.argmax(d[max(0, int(k * H / n - 60)):int(k * H / n + 60)])) for k in range(n + 1)]
    return [0] + y[1:-1] + [H]
def heads(g, y0, y1, gap, least):                                         # the upright joints of one course
    h = y1 - y0; q = np.percentile(soft(g, 2)[y0 + h // 5:y1 - h // 5], 35, axis=0); d = cv2.GaussianBlur(q[None], (601, 1), 120)[0] - q; got = []
    while d.max() > least: j = int(np.argmax(d)); got.append(j); d[max(0, j - gap):j + gap] = -1
    return sorted(got)
def stones(name, n, gap, least, w, h, shortest=0):
    a = photo(name); g = lum(a); ys = courses(g, n); out = []
    for y0, y1 in zip(ys, ys[1:]):
        x = heads(g, y0, y1, gap, least)
        for x0, x1 in zip(x, x[1:]):
            if x1 - x0 > shortest: out.append(cv2.resize(a[y0:y1, x0:x1], (w, h), interpolation=cv2.INTER_AREA))
    return out

# ---------- one stone: where its face ends, how deep the joint is ----------
def edge(g, side, reach, least):                                          # how far the joint reaches in from one side, along it
    b = np.rot90(g, side)[:reach]; b = cv2.GaussianBlur(b, (5, 3), 0); dark = np.argmin(b, 0); inner = np.median(b[-6:], 0); deep = b[dark, np.arange(b.shape[1])]
    rows = np.arange(reach)[:, None]; inside = (rows > dark) & (b > deep * .4 + inner * .6); first = np.where(inside.any(0), inside.argmax(0), reach * .4)
    first = cv2.medianBlur(first.astype(np.uint8)[None], 25)[0].astype(F); return np.clip(first, least, reach * .8)
def dress(c, reach, least, ease, bulge=0.):                               # colour, height and roughness of a cell
    h, w = c.shape[:2]; g = lum(c); y, x = np.mgrid[0:h, 0:w].astype(F); d = np.full((h, w), 1e3, F)
    for side in range(4):                                                 # top, right, bottom, left
        e = edge(g, side, reach, least); e = cv2.GaussianBlur(e[None], (5, 1), 0)[0]; m = np.arange(len(g) if side % 2 else w)
        o = {0: y, 1: w - 1 - x, 2: h - 1 - y, 3: x}[side]; at = np.rot90(np.broadcast_to(e[None], (h if side % 2 == 0 else w, len(e))), -side); d = np.minimum(d, o + .5 - at)
    corner = np.hypot(np.maximum(reach * 1.1 - np.minimum(x, w - 1 - x), 0), np.maximum(reach * 1.1 - np.minimum(y, h - 1 - y), 0)); d = np.minimum(d, reach * 1.1 * 1.22 - corner)   # rounded corners
    face = np.clip(d + .5, 0, 1); rim = step(0, ease, d); near = soft(g, 1.2) - soft(g, 9); fine = g - soft(g, 1.2)
    # lit from above: a facet that looks up is bright, one that looks down is dark
    roll = soft(g, 3) - soft(g, 40); lie = np.cumsum(roll - roll.mean(0, keepdims=True), 0) / h * 9
    body = near * 1.6 + fine * .5 + (lie + step(0, ease * 7, d) * .55) * bulge
    return face, (rim, d), body
def lay(cells, reach, least, ease, keep, bulge=0., wear=(9, 1, .06), hue=.7):
    """Cells of one sheet, evened towards the common tone, with the joint laid anew."""
    mean = np.mean([c[8:-8, 8:-8].mean((0, 1)) for c in cells], 0); out = []
    for c in cells:
        h, w = c.shape[:2]; m = c[8:-8, 8:-8].mean((0, 1)); t = m - mean; grey = lum(t); t = grey * keep + (t - grey) * keep * hue        # greens and pinks give way more than light and dark
        face, rim, body = dress(c, reach, least, ease, bulge); c = (c - m) * 1.05 + mean + t
        d, scale = rim[1], w / (341 if w > h * 1.6 else 256); rim = rim[0]; n = lambda s: (lambda q: q / q.std())(soft(rnd.normal(0, 1, (h, w)).astype(F), s * scale))
        # What a stone goes through: bites out of its arrises, pits, the mason's strokes, now and then a crack.
        over = step(0, wear[0] * scale, d); chip = step(.9, 1.7, n(8) + n(2.6) * .4) * step(wear[0] * 2.4 * scale, 2, d); pit = step(2.0, 3.1, n(1.5)) * step(4, 9, d) * rnd.uniform(.3, 1)
        a = rnd.uniform(.5, 1.0) * (1 if rnd.random() < .5 else -1); y, x = np.mgrid[0:h, 0:w].astype(F) / scale; bend = n(18) * 2.2
        strokes = np.sin((x * np.cos(a) + y * np.sin(a) + bend) * 2 * np.pi / 7.5) * step(-.4, 1.1, n(12)) * rnd.choice([0, .4, .8, 1.]) * wear[1]
        split = np.zeros((h, w), F)
        if rnd.random() < wear[2]:
            q = np.array([rnd.uniform(.25, .75) * w, -4.]); aim = way = rnd.uniform(1.0, 2.1); line = [q.copy()]
            while -6 < q[1] < h + 6 and -6 < q[0] < w + 6 and len(line) < 200: way += rnd.normal(0, .7) + (aim - way) * .3; q += np.array([np.cos(way), np.sin(way)]) * 4.5 * scale; line.append(q.copy())
            cv2.polylines(split, [np.round(np.array(line)).astype(np.int32)], False, 1., 1, cv2.LINE_AA); split = np.clip(soft(split, .8 * scale) * (1.5 + n(14) * .6), 0, 1)
        grit = soft(rnd.normal(0, 1, (h, w)).astype(F), .9) * .16 + soft(rnd.normal(0, 1, (h, w)).astype(F), 3) * .3
        lime = MORTAR * (1 + grit[..., None] * .5)
        c = c * (.80 + .20 * step(-.2, .8, rim))[..., None] * (1 + chip * .10 - pit * .34 - split * .55 + strokes * .035)[..., None]   # the arris falls away into the joint; a chip shows fresh stone
        col = lime * (1 - face[..., None]) + c * face[..., None]
        z = face * (.36 + .24 * rim ** .8 + .40 * over) + (body * .55 - chip * .30 - pit * .22 - split * .30 + strokes * .035) * face + grit * (1 - face) * .16
        hollow = np.clip(soft(z, 5 * scale) - z, 0, .5) * 1.0 + np.clip(soft(z, 13 * scale) - z, 0, .5) * .7; col = col * (1 - np.clip(hollow, 0, .72))[..., None]   # what lies deep sees little sky
        rough = np.clip(.86 - (lum(c) - lum(mean)) * .25 - rim * .03 + (1 - face) * .08, .6, .98)
        out.append((np.clip(col, 0, 1), z.astype(F), rough.astype(F)))
    return out
def sheet(cells, cols, rows):
    order = list(range(len(cells))); rnd.shuffle(order); pick = []
    while len(pick) < cols * rows:                                         # too few stones: the same ones again, seen from the other end
        for i in order: pick.append((i, len(pick) >= len(cells)))
    h, w = cells[0][0].shape[:2]; c = np.zeros((rows * h, cols * w, 3), F); z = np.zeros((rows * h, cols * w), F); r = z.copy()
    for k, (i, back) in enumerate(pick[:cols * rows]):
        y, x = k // cols * h, k % cols * w; a = [q[:, ::-1] if back else q for q in cells[i]]; c[y:y + h, x:x + w], z[y:y + h, x:x + w], r[y:y + h, x:x + w] = a
    return c, z, r
MORTAR = np.array([.60, .50, .375], F)

def squared(c, w):                                                        # a square stone from the two ends of a long one
    h, l = c.shape[:2]; k = h // 2; o = max(6, h // 7); left, right = c[:, :k + o], c[:, l - k - o:]; t = step(0, 1, (np.arange(2 * o) + .5) / (2 * o))[None, :, None]
    return cv2.resize(np.concatenate([left[:, :k - o], left[:, k - o:] * (1 - t) + right[:, :2 * o] * t, right[:, 2 * o:]], 1), (w, w), interpolation=cv2.INTER_AREA)
def endless(a, o):                                                        # laps the picture over itself, both ways
    for _ in range(2):
        n = a.shape[0] - o; t = step(0, 1, (np.arange(o) + .5) / o).reshape(-1, *[1] * (a.ndim - 1)); b = a[:n].copy(); b[:o] = a[n:n + o] * (1 - t) + a[:o] * t; a = b.swapaxes(0, 1)
    return a

# ---------- weather ----------
def field(n, sx, sy, seed):
    r = np.random.default_rng(seed).normal(0, 1, (n, n)).astype(F); f = np.fft.fft2(r); y = np.fft.fftfreq(n)[:, None]; x = np.fft.fftfreq(n)[None]
    a = np.fft.ifft2(f * np.exp(-2 * np.pi ** 2 * ((x * sx) ** 2 + (y * sy) ** 2))).real; a -= a.mean(); return (a / a.std()).astype(F)
def weather(n):
    runs = np.maximum(field(n, 2.2, 90, 1), field(n, 4.5, 130, 2) * 1.1) * .9; runs = step(.2, 2.2, runs + field(n, 30, 30, 3) * .45)       # narrow, with long tails
    blot = field(n, 60, 45, 4) * .6 + field(n, 22, 18, 5) * .3 + field(n, 7, 7, 6) * .14
    grain = field(n, 1.1, 1.1, 7) * .5 + field(n, 3, 3, 8) * .6; drift = field(n, 40, 9, 9) * .6 + field(n, 9, 6, 10) * .35
    return np.stack([runs, np.clip(.5 + blot * .24, 0, 1), np.clip(.5 + grain * .2, 0, 1), np.clip(.5 + drift * .22, 0, 1)], -1)

def relief(z, r, k):                                                      # slopes x and y, roughness, height; k scales the depth
    z = cv2.resize(z, (M, M), interpolation=cv2.INTER_AREA); r = cv2.resize(r, (M, M), interpolation=cv2.INTER_AREA); gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) * k; gy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) * k
    q = np.sqrt(1 + gx * gx + gy * gy); return np.stack([.5 - .5 * gx / q, .5 - .5 * gy / q, r, np.clip(z * .8, 0, 1)], -1)
NAMES = ['ashlar', 'boss', 'walk', 'block', 'plain']
def build():
    long = stones('ashlar', 12, 300, .09, 341, 170); print('ashlar', len(long)); got = {}
    got['ashlar'] = sheet(lay(long, 14, 4, 6, .95), 6, 12), 3.1
    rough = stones('boss', 6, 400, .2, 682, 341, 900); print('boss', len(rough)); got['boss'] = sheet(lay(rough, 18, 5, 7, .8, .9, (11, .3, .06)), 3, 6), 3.6
    flags = stones('walk', 8, 300, .08, 341, 256, 500); print('walk', len(flags)); got['walk'] = sheet(lay(flags, 13, 3, 9, .9, 0., (6, .5, .08)), 6, 8), 2.0
    big = stones('ashlar', 12, 300, .09, 682, 341); got['block'] = sheet(lay([squared(c, 256) for c in big], 9, 3, 7, .8, 0., (9, .35, .05)), 8, 8), 2.9
    p = photo('plain'); p = cv2.resize(p, (2400, 2400), interpolation=cv2.INTER_AREA); g = lum(p); p = p - (soft(p, 150) - p.mean((0, 1))) * .85; p = endless(p, 352); g = lum(p); z = (g - ring(g, 14)) * 1.5
    got['plain'] = (np.clip(p, 0, 1), .75 + z, np.clip(.88 - (g - g.mean()) * .3, .6, .98)), 2.2
    return got
def even(got):                                                            # one family: every layer gets the mean tone of the ashlar
    aim = got['ashlar'][0][0].mean((0, 1))
    for k, ((c, z, r), s) in got.items(): m = c.mean((0, 1)); got[k] = (np.clip(c * (aim / m) ** .85, 0, 1), z, r), s
    return got
def main():
    got = even(build()); os.makedirs(f'{D}/out', exist_ok=True); big = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    full, small, dabs = [], [], []
    for k in NAMES:
        (c, z, r), s = got[k]; c = cv2.resize(c, (N, N), interpolation=cv2.INTER_AREA) if c.shape[0] != N or c.shape[1] != N else c; Image.fromarray(big(c)).save(f'{D}/out/{k}.png')
        q = relief(z, r, s); full.append(q); small.append(cv2.resize(q, (SMALL, SMALL), interpolation=cv2.INTER_AREA)); dabs.append(cv2.resize(c, (SMALL, SMALL), interpolation=cv2.INTER_AREA))
    w = weather(M); full.append(w); small.append(cv2.resize(w, (SMALL, SMALL), interpolation=cv2.INTER_AREA))
    planes = lambda l: np.vstack([np.hstack([q[..., i] for i in range(4)]) for q in l])
    Image.fromarray(big(planes(full))).save(f'{OUT}/fort-surface.webp', quality=80, method=6); Image.fromarray(big(planes(small))).save(f'{OUT}/fort-surface-small.webp', quality=84, method=6)
    Image.fromarray(big(np.vstack(dabs))).save(f'{OUT}/fort-small.webp', quality=86, method=6)
    for f in ('fort-surface', 'fort-surface-small', 'fort-small'): print(f, os.path.getsize(f'{OUT}/{f}.webp'))
if __name__ == '__main__': main()
