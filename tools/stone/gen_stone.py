"""The fortress masonry: five materials in one array of layers, read by src/fort-stone.js.
The stones are real ones: walls scanned by Poly Haven (CC0, SCANS below). Every stone of them is cut out from the middle of one joint to
the middle of the next, found by the height map, and becomes one cell of a sheet, so any stone can stand next to any other: the game deals
them out afresh for every course of every wall. Face, chips, pits and relief are the scan's; only the joints are laid again, with lime.
  0 ashlar  6 x 12 stones, .25 x .115 tiles     1 boss  3 x 6, .5 x .23, the rough foot     2 walk  6 x 8 flags, .25 x .1875
  3 block   8 x 8 square stones, a whole face of a merlon or a coping       4 plain  dressed stone without a joint, repeating
The relief has a sixth layer: weather, four fields of noise (streaks, blotches, grain, drift).
  python3 tools/stone/gen_stone.py [cache]   fetches the scans (4K, 80 MB, checked against tools/scans/stone-sources.json) and writes
  tools/stone/out/<name>.png, assets/materials/fort-surface*.webp and fort-small.webp.
Then node tools/stone/pack-stone.mjs   packs the colours. Needs numpy, cv2 and PIL."""
import os, sys, json, hashlib, subprocess
import numpy as np, cv2
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, '..', '..', 'assets', 'materials'); F = np.float32
CACHE = sys.argv[1] if len(sys.argv) > 1 else f'{D}/out/scans'; PINS = f'{D}/../scans/stone-sources.json'
N, M, SMALL = 2048, 1024, 128                                              # colour, relief and preview sheets
rnd = np.random.default_rng(11)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lum = lambda a: a @ np.array([.3, .59, .11], F)
def soft(a, s): return cv2.GaussianBlur(a, (0, 0), s, borderType=cv2.BORDER_REPLICATE)
def ring(a, s):                                                           # the same on a sheet that repeats
    k = int(s * 4) + 2; b = cv2.copyMakeBorder(a, k, k, k, k, cv2.BORDER_WRAP); return cv2.GaussianBlur(b, (0, 0), s)[k:-k, k:-k]

def wide(a, s): small = cv2.resize(a, None, fx=1 / 8, fy=1 / 8, interpolation=cv2.INTER_AREA); return cv2.resize(ring(small, s / 8), a.shape[1::-1], interpolation=cv2.INTER_CUBIC)

# ---------- the scans ----------
pins = json.load(open(PINS)) if os.path.exists(PINS) else {}
def fetched(name, kind):
    at = f'{CACHE}/{name}-{kind}.jpg'; url = f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/4k/{name}/{name}_{kind}_4k.jpg'
    if not os.path.exists(at): os.makedirs(CACHE, exist_ok=True); subprocess.run(['curl', '-sfL', '-A', 'material-builder', '-o', at, url], check=True)
    key = hashlib.sha256(open(at, 'rb').read()).hexdigest(); f = f'{name}/{kind}'
    if pins.setdefault(f, dict(url=url, sha256=key))['sha256'] != key: raise SystemExit('Not the pinned file: ' + f)
    return Image.open(at)
def scan(name):                                                           # red, green, blue, height, ambient occlusion, roughness
    c = np.asarray(fetched(name, 'diff').convert('RGB')).astype(F) / 255; h = np.asarray(fetched(name, 'disp').convert('F')).astype(F); arm = np.asarray(fetched(name, 'arm').convert('RGB')).astype(F) / 255
    lo, hi = np.percentile(h[::8, ::8], [2, 98]); return np.dstack([c, np.clip((h - lo) / (hi - lo), -.3, 1.3), arm[..., 0], arm[..., 1]]).astype(F)

# ---------- cutting the stones ----------
def lows(q, gap, least):                                                  # the joints: the deepest places of a profile that repeats
    n = len(q); q = np.tile(q, 3)[:, None].astype(F); d = (soft(q, n * .03) - soft(q, n * .0015))[n:2 * n, 0]; got, e = [], d.copy()
    while e.max() > least * d.max(): j = int(np.argmax(e)); got.append(j); e[np.minimum(np.abs(np.arange(n) - j), n - np.abs(np.arange(n) - j)) < gap] = -9
    return sorted(got)
def deep(a): return soft(a[..., 3], 3) + a[..., 4] * .5
def stones(name, shortest, longest):                                      # every whole stone of a scanned wall
    a = scan(name); n = len(a); a[..., 3] -= wide(a[..., 3], 110); rows = lows(np.percentile(deep(a), 35, axis=1), int(n * .045), .35); out = []
    for y0, y1 in zip(rows, rows[1:] + [rows[0] + n]):
        if y1 - y0 < n * .05: continue
        c = np.take(a, range(y0, y1), 0, mode='wrap'); h = y1 - y0; g = deep(c); x = lows(np.percentile(g[h // 5:-h // 5], 40, axis=0), int(n * .06), .33)
        for x0, x1 in zip(x, x[1:] + [x[0] + n]):
            if shortest * h < x1 - x0 < longest * h: out.append(np.take(c, range(x0, x1), 1, mode='wrap'))
    return out
def trimmed(c, ratio):                                                    # a stone longer than ratio times its height gives up some of its middle
    k = c.shape[0] // 22; c = c[k:-k, k:-k]                                # half of each joint is left behind: the lime of the scans is laid thick
    h, l = c.shape[:2]; w = int(max(h * ratio, l * .8 if l < h * ratio * 1.25 else 0))
    if l <= w + 8: return c
    k = w // 2; o = min(h // 5, (l - w) // 2 + h // 12); left, right = c[:, :k + o], c[:, l - k - o:]; t = step(0, 1, (np.arange(2 * o) + .5) / (2 * o))[None, :, None]
    return np.concatenate([left[:, :k - o], left[:, k - o:] * (1 - t) + right[:, :2 * o] * t, right[:, 2 * o:]], 1).astype(F)
def fit(cells, w, h): return [np.dstack([cv2.resize(c[..., k:k + 3], (w, h), interpolation=cv2.INTER_AREA) for k in (0, 3)]) for c in cells]

# ---------- one stone: where its face ends, how deep the joint is ----------
def dress(c, reach, joint):
    """How far each spot lies inside the face: the face is what stands above the joint, in one piece, without the odd bump in the lime."""
    h, w = c.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(F); side = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)); z = soft(c[..., 3], 1.2)
    high, low = np.median(z[side > reach * 1.6]), np.percentile(z[side < reach * .5], 40); face = (z > low + (high - low) * joint) & (side >= 3) | (side > reach)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)); m = cv2.morphologyEx(face.astype(np.uint8), cv2.MORPH_OPEN, k); m = (soft(m.astype(F), 1.6) > .5).astype(np.uint8)
    n, part, size, _ = cv2.connectedComponentsWithStats(m); m = (part == 1 + np.argmax(size[1:, 4])).astype(np.uint8)
    return cv2.distanceTransform(m, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)
def lay(cells, reach, ease, keep, bulge=0., hue=.7, joint=.45, depth=1.):
    """Cells of one sheet, evened towards the common tone, with the joint laid anew."""
    mid = lambda c: c[reach:-reach, reach:-reach, :3].mean((0, 1)); mean = np.mean([mid(c) for c in cells], 0); out = []
    for c in cells:
        h, w = c.shape[:2]; m = mid(c); t = m - mean; grey = lum(t); t = grey * keep + (t - grey) * keep * hue        # greens and pinks give way more than light and dark
        d = dress(c, reach, joint); face = np.clip(d + .5, 0, 1); rim = step(0, ease, d); z, ao, rough = c[..., 3], c[..., 4], c[..., 5]; col = c[..., :3] - m + mean + t
        z = z - np.median(z[d > ease]); z = np.clip(z - soft(z, h * .6) * .5, -.45, .3)                             # its own chips and hollows, no more of its lean
        grit = soft(rnd.normal(0, 1, (h, w)).astype(F), .9) * .16 + soft(rnd.normal(0, 1, (h, w)).astype(F), 3) * .3
        lime = MORTAR * (1 + grit[..., None] * .5)
        col = lime * (1 - face[..., None]) + col * (.82 + .18 * rim)[..., None] * face[..., None]
        height = face * (.44 + .31 * rim ** .7 + z * .85 * depth + step(0, ease * 7, d) * bulge) + (.14 + grit * .2) * (1 - face)
        hollow = np.clip(soft(height, 5) - height, 0, .5) * .9 + np.clip(soft(height, 13) - height, 0, .5) * .6 + (1 - ao) * .35 * face
        out.append((np.clip(col * (1 - np.clip(hollow, 0, .72))[..., None], 0, 1), height.astype(F), np.clip(rough * face + .94 * (1 - face), .55, .98).astype(F)))
    return out
def sheet(cells, cols, rows):
    order = list(range(len(cells))); rnd.shuffle(order); pick = []
    while len(pick) < cols * rows:                                         # too few stones: the same ones again, seen from the other end
        for i in order: pick.append((i, len(pick) >= len(cells)))
    h, w = cells[0][0].shape[:2]; c = np.zeros((rows * h, cols * w, 3), F); z = np.zeros((rows * h, cols * w), F); r = z.copy()
    for k, (i, back) in enumerate(pick[:cols * rows]):
        y, x = k // cols * h, k % cols * w; a = [q[:, ::-1] if back else q for q in cells[i]]; c[y:y + h, x:x + w], z[y:y + h, x:x + w], r[y:y + h, x:x + w] = a
    return c, z, r
MORTAR = np.array([.71, .63, .52], F)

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
    got = {}; pick = stones('white_sandstone_bricks_03', 1.2, 5.), stones('white_sandstone_blocks_02', 1.2, 5.); print('stones', *map(len, pick))
    # Two walls of one town: the stones of each are brought to the tone halfway between them.
    tones = [np.mean([c[40:-40, 40:-40, :3].mean((0, 1)) for c in l], 0) for l in pick]
    for l, t in zip(pick, tones):
        for c in l: c[..., :3] *= (np.mean(tones, 0) / t) ** .85
    quarry = pick[0] + pick[1]; cut = lambda ratio, w, h, of=quarry: fit([trimmed(c, ratio) for c in of], w, h)
    got['ashlar'] = sheet(lay(cut(2.1, 341, 170), 14, 6, .8), 6, 12), 3.1
    # The foot of the wall gets the roughest, a whole two courses high.
    rough = sorted(quarry, key=lambda c: -np.std(soft(c[..., 3], 4)[50:-50, 50:-50]) if c.shape[1] > c.shape[0] * 1.9 else 0)[5:23]                       # without the few that are broken
    got['boss'] = sheet(lay(cut(2.1, 682, 341, rough), 24, 11, .7, .16, .6, .45, 1.25), 3, 6), 3.6
    got['walk'] = sheet(lay(cut(1.33, 341, 256), 14, 9, .75, 0., .6, .45, .55), 6, 8), 2.0           # trodden flat
    got['block'] = sheet(lay(cut(1., 256, 256), 11, 7, .7), 8, 8), 2.9
    p = scan('worn_rock_natural_01'); p = fit([p], N, N)[0]; c = p[..., :3]; c = c - (np.dstack([wide(c[..., i], 90) for i in range(3)]) - c.mean((0, 1))) * .8; g = lum(c)[..., None]; c = g + (c - g) * .25; c *= lum(c).mean() / c.mean((0, 1)); z = p[..., 3]
    got['plain'] = (np.clip(c, 0, 1), np.clip(.75 + (z - wide(z, 60)) * .9, 0, 1.1), p[..., 5]), 2.2
    os.makedirs(CACHE, exist_ok=True); json.dump(dict(sorted(pins.items())), open(PINS, 'w'), indent=1); return got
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
