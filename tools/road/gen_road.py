"""The paved road's own textures: colour, relief, roughness and height for five by five tiles of an old desert town's street.
Two photographs of one street and their height maps (photos/, made for the game with Nano Banana: docs/asset-fidelity.md) become four
patches, each turned its own way. They are sewn together in a chequer, round and round, so the sheet repeats without a seam. A seam always
runs through a joint of one of its two patches: no slab is ever cut in half, it only gets a neighbour it did not have before.
  python3 tools/road/gen_road.py    writes assets/materials/paving*.webp. Runs by itself, needs numpy, cv2 and PIL."""
import heapq, os
import numpy as np, cv2
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(D, '..', '..'); OUT = os.path.join(ROOT, 'assets', 'materials')
M, N, FINE, SMALL = 4096, 2048, 1024, 512                                # worked at M, colour stored at N, relief at FINE, the preview at SMALL
P = M // 2; F = np.float32
def blur(a, q):                                                           # round the edge: the sheet has none
    k = int(q * 4) + 2; b = cv2.copyMakeBorder(a, k, k, k, k, cv2.BORDER_WRAP); return cv2.GaussianBlur(b, (0, 0), q)[k:-k, k:-k]
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lum = lambda a: a @ np.array([.3, .59, .11], F)
fit = lambda a, n: cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)

def photo(name):
    a = cv2.cvtColor(cv2.imread(f'{D}/photos/{name}.webp'), cv2.COLOR_BGR2RGB).astype(F) / 255; h = cv2.imread(f'{D}/photos/{name}_height.webp', 0).astype(F) / 255
    a, h = (cv2.resize(x, (P, P), interpolation=cv2.INTER_CUBIC) if x.shape[0] != P else x for x in (a, h))
    l = blur(lum(a), 260); a = a * ((l.mean() / l) ** .8)[..., None]         # no large bright or dark patches
    lo, hi = np.percentile(h, 4), np.percentile(h, 97); return a, np.clip((h - lo) / (hi - lo), 0, 1)
def whole(a):                                                             # the photographs nearly repeat by themselves; close the last pixels
    w = 48; t = np.linspace(.5, 0, w, dtype=F); a = a.copy()
    for ax in (0, 1):
        b = np.moveaxis(a, ax, 0); first, last = b[:w].copy(), b[-w:].copy(); s = t.reshape((w,) + (1,) * (b.ndim - 1))
        b[:w] = first * (1 - s) + last[::-1] * s; b[-w:] = last * (1 - s[::-1]) + first[::-1] * s[::-1]
    return a
def recoloured(p, seed):                                                  # the same slab a second time: a little darker, paler, warmer or cooler
    a, h = p; got, lab = cv2.connectedComponents((blur(h, 3) > .42).astype(np.uint8)); same = np.arange(got)
    for u, v in ((lab[:, 0], lab[:, -1]), (lab[0], lab[-1])):               # a slab that runs over the edge is one slab
        for i, j in {(i, j) for i, j in zip(u, v) if i and j}: same[same == same[j]] = same[i]
    r = np.random.default_rng(seed); tone = 1 + r.normal(0, .085, got).clip(-.19, .17); hue = r.normal(0, .035, got).clip(-.07, .07)
    k = cv2.distanceTransformWithLabels((lab == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; near = np.zeros(k.max() + 1, np.int64); near[k[lab > 0]] = same[lab[lab > 0]]
    t = blur(tone[near[k]].astype(F), 2); w = blur(hue[near[k]].astype(F), 2); return a * t[..., None] * np.dstack([1 + w, np.ones_like(w), 1 - w]), h
def layer(p, turn, dx, dy): p = recoloured(p, dx); a, h = (np.tile(np.roll(np.rot90(x, turn), (dy, dx), (0, 1)), (2, 2) + (1,) * (x.ndim - 2)) for x in p); return np.concatenate([a, h[..., None]], 2)

def seam(cost, at, wide):                                                 # the cheapest way down the sheet near column `at`, ending where it began
    c = cost[:, np.arange(at - wide, at + wide) % M][::4, ::4]; c = np.minimum(c, np.minimum(np.roll(c, 1, 1), np.roll(c, 1, 0))); R, C = c.shape; best = None
    for a in range(C // 5, C - C // 5, 24):
        d = np.full((R + 1, C), np.inf); src = np.full((R + 1, C), -1, np.int64); d[0, a] = 0; done = np.zeros((R + 1, C), bool); q = [(0., 0, a)]
        while q:
            v, y, x = heapq.heappop(q)
            if done[y, x]: continue
            done[y, x] = True
            if y == R and x == a: break
            for dy, dx, w in ((1, 0, 1), (1, 1, 1.4), (1, -1, 1.4), (0, 1, 1), (0, -1, 1), (-1, 0, 1), (-1, 1, 1.4), (-1, -1, 1.4)):
                j, i = y + dy, x + dx
                if 0 <= j <= R and 0 <= i < C:
                    e = v + w * c[j % R, i]
                    if e < d[j, i]: d[j, i] = e; src[j, i] = y * C + x; heapq.heappush(q, (e, j, i))
        if best is None or d[R, a] < best[0]:
            path = []; y, x = R, a
            while src[y, x] >= 0: path.append((x * 4 + at - wide, y * 4)); y, x = divmod(src[y, x], C)
            path.append((x * 4 + at - wide, 0)); best = (d[R, a], path[::-1])
    print(f'  seam at {at}: {best[0] / R:.3f} of a stone\'s height on the way'); return best[1]
def halves(cost):                                                         # 0 or 1: which side of the two seams a pixel lies on
    a, b = seam(cost, M // 4, 330), seam(cost, 3 * M // 4, 330); m = np.zeros((M, M), np.uint8)
    cv2.fillPoly(m, [np.array(a + b[::-1], np.int32)], 1); return m

def sheet():
    A, B = (tuple(whole(x) for x in photo(n)) for n in ('flagstones', 'cobbles'))
    L = [[layer(A, 0, 0, 0), layer(B, 1, 700, 300)], [layer(B, 0, 200, 900), layer(A, 2, 500, 1200)]]
    y = np.arange(M)[:, None]; lower = (step(M / 4 - 300, M / 4 + 300, y) * (1 - step(3 * M / 4 - 300, 3 * M / 4 + 300, y))).astype(F)
    k = lambda p, q: np.minimum(p[..., 3], q[..., 3]) ** 2 + .004            # in a joint of either patch it costs nothing
    across = halves(k(L[0][0], L[0][1]) * (1 - lower) + k(L[1][0], L[1][1]) * lower)
    down = halves((k(L[0][0], L[1][0]) * (1 - lower) + k(L[0][1], L[1][1]) * lower).T).T
    s = np.zeros((M, M, 4), F)
    for r in (0, 1):
        for c in (0, 1): s[(down == r) & (across == c)] = L[r][c][(down == r) & (across == c)]
    edge = np.zeros((M, M), np.uint8)
    for m in (across, down): edge |= (m != np.roll(m, 1, 0)) | (m != np.roll(m, 1, 1))
    far = cv2.distanceTransform(np.tile(1 - edge, (3, 3)), cv2.DIST_L2, 5)[M:2 * M, M:2 * M]
    return s[..., :3], s[..., 3], far

rgb, h, far = sheet()
# Joints first: where a slab was joined to a stranger its rim is rounded, and dark sand lies between them.
h = h * (.12 + .88 * step(3, 13, far) ** .7); soft = blur(h, 1.2); joint = 1 - step(.16, .40, blur(h, 2.5))
rgb = rgb * (.72 + .28 * step(1, 12, far))[..., None]
# Colour: the photographs are greyer than anything in this desert. Keep every stone's own tone, bring its hue home.
l = lum(rgb)[..., None]; mean = l[joint < .3].mean(); STONE = np.array([163, 138, 114], F) / 255; SAND = np.array([186, 148, 105], F) / 255
stone = (l / mean) ** .92 * (STONE * .64 + .36 * (rgb / l) * lum(STONE)); stone *= STONE / stone[joint < .1].mean(0)
grit = (l / blur(l[..., 0], 30)[..., None]) ** 1.15 * SAND
rim = np.clip((blur(h, 16) - h) * 1.5, 0, .5) * joint                     # a dark line where the sand meets the stone
c = np.clip(stone * (1 - joint[..., None]) + grit * joint[..., None], 0, 1) * (1 - .55 * rim)[..., None]
hollow = np.clip((blur(h, 14) - h) / .5, 0, 1); c *= (1 - .22 * hollow)[..., None]
bend = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); print('mean colour', np.round(c.mean((0, 1)) * 255), 'joints', round(float(joint.mean()), 2))
Image.fromarray((fit(c, N) * 255 + .5).astype(np.uint8)).save(f'{OUT}/paving.webp', quality=74, method=6)
Image.fromarray((fit(c, SMALL) * 255 + .5).astype(np.uint8)).save(f'{OUT}/paving-small.webp', quality=80, method=6)
# Relief: slope in tiles of height per tile, a roughness and the height, side by side as four grey sheets (src/material-sheets.js).
g = blur(h, 1.6) + .35 * (h - blur(h, 6)); dx = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) * 9; dy = (np.roll(g, -1, 0) - np.roll(g, 1, 0)) * 9
n = np.dstack([-dx, -dy, np.ones_like(g)]); n /= np.linalg.norm(n, axis=2, keepdims=True); fine = lum(c); fine = np.clip((blur(fine, 1.2) - blur(fine, 12)) * 1.6, -.14, .14)
rough = np.clip(.80 - fine + .16 * joint, 0, 1)
def relief(size, name, q): t = [fit(x.astype(F), size) for x in (n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, rough, soft)]; Image.fromarray((np.hstack(t) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)
relief(FINE, 'paving-surface', 72); relief(SMALL // 2, 'paving-surface-small', 76)
for f in ('paving', 'paving-small', 'paving-surface', 'paving-surface-small'): print(f, os.path.getsize(f'{OUT}/{f}.webp') // 1024, 'KB')
