"""The royal roads' textures: the two finer pavings a lord's roads get from the university (RESEARCH.roads).
photos/ holds two floors of herringbone bricks and a set of marble slabs, seen from straight above. Every brick is cut out of its
floor and laid again by rule: a bond that repeats exactly every four tiles, each stone at its own height and with its own faint
tilt, so that a polished street mirrors the sky in many small faces. The trims (wall face, coping, inlaid band, star) are drawn as
stones of the slabs, four tiles long. Their columns are the ones that src/render-road.js reads (TRIM).
  python3 tools/road/gen_royal.py    writes assets/materials/royal*.webp. Runs by itself, needs numpy, cv2 and PIL."""
import os, sys
import numpy as np, cv2
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, '..', '..', 'assets', 'materials'); F = np.float32
TILES, M, N, SMALL = 4, 4096, 2048, 512; T = M // TILES                   # worked at M, colour stored at N, relief at N/2, the preview at SMALL
R2 = 2 ** .5
rnd = np.random.default_rng(7)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lum = lambda a: a @ np.array([.3, .59, .11], F)
def blur(a, q):
    k = int(q * 4) + 2; b = cv2.copyMakeBorder(a, k, k, k, k, cv2.BORDER_WRAP); return cv2.GaussianBlur(b, (0, 0), q)[k:-k, k:-k]
def photo(name): return cv2.cvtColor(cv2.imread(f'{D}/photos/{name}.webp'), cv2.COLOR_BGR2RGB).astype(F) / 255

# ---------- the bricks ----------
def bond(n):                                                              # a herringbone of 2 x 1 stones: centre and direction (0 along a)
    for k in range(-n, n):
        for m in range(-n, n): yield k + 2 * m + 1, k - 2 * m + .5, 0; yield k + 2 * m + 2.5, k - 2 * m, 1
def cut(a, cx, cy, turn, L, W, l, w):                                     # one stone, straightened to l x w pixels
    c, s = np.cos(turn), np.sin(turn); src = np.array([[cx - c * L + s * W, cy - s * L - c * W], [cx + c * L + s * W, cy + s * L - c * W], [cx - c * L - s * W, cy - s * L + c * W]], F)
    if min(src[:, 0].min(), src[:, 1].min(), 2 * cx - src[:, 0].max(), 2 * cy - src[:, 1].max()) < 3: return None
    far = np.array([2 * cx, 2 * cy]) - src
    if src.min() < 3 or far.min() < 3 or max(src.max(), far.max()) > a.shape[0] - 4: return None
    return cv2.warpAffine(a, cv2.getAffineTransform(src, np.array([[0, 0], [l, 0], [0, w]], F)), (l, w), flags=cv2.INTER_AREA)
def honey(l, w):                                                          # this floor is a true lattice, 12 x 6 repeats to the picture
    a = photo('honeybricks'); y0 = a.shape[0] / 12; u = y0 / R2; got = []
    for ca, cb, v in bond(18):
        b = cut(a, (ca - cb) / R2 * u + 85, (ca + cb) / R2 * u + 83, np.pi / 4 * (3 if v else 1), u - 10, u / 2 - 10, l, w)
        if b is not None: got.append(b)
    return got
def marble(l, w):                                                         # and this one is not quite: find each stone between its joints
    a = photo('marblebricks'); g = lum(a) * 255; near = cv2.morphologyEx(g, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    m = cv2.erode((near - cv2.GaussianBlur(g, (0, 0), 1) < 16).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2); n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4); got = []
    for i in range(1, n):
        x, y, bw, bh, area = st[i]
        if area < 9000: continue
        (cx, cy), (p, q), t = cv2.minAreaRect((np.argwhere(lab[y:y + bh, x:x + bw] == i)[:, ::-1] + [x, y]).astype(F))
        if p < q: p, q, t = q, p, t + 90
        if not (205 < p < 240 and 66 < q < 86): continue
        b = cut(a, cx, cy, np.radians(t), p / 2 - 5, q / 2 - 4, l, w)
        if b is not None: got.append(b)
    return got
def even(stones, keep, vein, tone=(1, 1, 1), hue=1):                             # a floor of one family: pull each stone's mean towards the common one
    mean = np.mean([b.mean((0, 1)) for b in stones], 0); out = []           # and bring its veins out, which would drown in so small a stone
    for b in stones: m = b.mean((0, 1)); x = mean + (m - mean) * keep + (b - m) * vein; g = lum(x)[..., None]; out.append(np.clip((g + (x - g) * hue) * np.array(tone, F), 0, 1))
    return out

class Sheet:                                                              # colour, height, roughness and slope of a floor under work
    def __init__(s, w, h, ground, rough): s.w, s.h = w, h; s.c = np.empty((h, w, 3), F); s.c[:] = ground; s.z = np.zeros((h, w), F); s.r = np.full((h, w), rough, F); s.t = np.zeros((h, w, 2), F)
    def put(s, mask, x0, y0, colour, z, rough, tilt):                       # mask 0..1 over a patch; runs on over the edges of the sheet
        h, w = mask.shape; ys = np.arange(y0, y0 + h) % s.h; xs = np.arange(x0, x0 + w) % s.w; at = np.ix_(ys, xs); k = mask[..., None]
        s.c[at] = s.c[at] * (1 - k) + colour * k; s.r[at] = s.r[at] * (1 - mask) + rough * mask; s.z[at] = np.maximum(s.z[at], z); s.t[at] = s.t[at] * (1 - k) + np.array(tilt, F) * k
def lay(s, stone, cx, cy, turn, L, W, gap, ease, rough, lean, drop):       # one brick: its rounded box, eased rim, own height and lean
    r = int(np.hypot(L, W) + 4); x0, y0 = int(cx) - r, int(cy) - r; y, x = np.mgrid[0:2 * r + 1, 0:2 * r + 1].astype(F); x += x0 - cx; y += y0 - cy
    c, q = np.cos(turn), np.sin(turn); u, v = x * c + y * q, -x * q + y * c; hl, hw = L - gap / 2, W - gap / 2; rad = 5
    d = -(np.hypot(np.maximum(abs(u) - hl + rad, 0), np.maximum(abs(v) - hw + rad, 0)) + np.minimum(np.maximum(abs(u) - hl, abs(v) - hw) + rad, 0) - rad)
    H, Wd = stone.shape[:2]; img = cv2.remap(stone.astype(F), ((u / (2 * hl) + .5) * (Wd - 1)).astype(F), ((v / (2 * hw) + .5) * (H - 1)).astype(F), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    mask = np.clip(d + .5, 0, 1); rim = step(0, ease, d); img = img * (.86 + .14 * step(0, ease * .7, d))[..., None]
    fine = lum(img); fine = fine - cv2.GaussianBlur(fine, (0, 0), 5)
    s.put(mask, x0, y0, img, (rim ** .7 * (1 - drop)) * mask, np.clip(rough - fine * .9 + (1 - rim) * .22, .12, 1), lean)

SLAB = dict(green=0, black=1, lapis=2, red=3, honey=4, ivory=5, white=6, cream=7)
slabs = photo('marbleslabs')
TINT = dict(ivory=(.90, .88, .83), white=(.89, .87, .83), cream=(.93, .90, .85), honey=(.88, .80, .70), lapis=(.95, 1.02, 1.05), green=(1, 1, .95), black=(1, 1, 1), red=(1, 1, 1))
def slab(name, w, h, zoom=2.2):                                           # a piece of a slab, w x h pixels, from anywhere in its band
    band = slabs.shape[0] / 8; top, high = SLAB[name] * band + 9, band - 18; k = min(1, high * zoom / h, (slabs.shape[1] - 8) * zoom / w); sw, sh = w / zoom * k, h / zoom * k
    x = rnd.uniform(2, slabs.shape[1] - sw - 3); y = top + rnd.uniform(0, high - sh)
    p = cv2.warpAffine(slabs, np.array([[sw / w, 0, x], [0, sh / h, y]], F), (int(w), int(h)), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
    if rnd.random() < .5: p = p[::-1]
    if rnd.random() < .5: p = p[:, ::-1]
    return np.clip(p * np.array(TINT[name], F) * (1 + rnd.normal(0, .025)), 0, 1)

def floor(level):
    if level == 1: w = T / 12; axis = 0; gap, ease, base, spread, tilt = 6.5, 9, .55, .05, .012
    else: w = TILES * T / (2 * R2 * 20); axis = np.pi / 4; gap, ease, base, spread, tilt = 4.2, 6, .25, .05, .014
    l = int(2 * w); wd = int(w)
    if level == 1: stones = even(honey(l, wd), .62, 1.3, (1.05, 1.045, 1.03), .56); extra = even(marble(l, wd), .8, 1.4)
    else: stones = even(marble(l, wd), .85, 1.7, (.985, .995, .995)); extra = even([slab('ivory' if i % 3 else 'white', l, wd, 1.) / np.array(TINT['ivory'], F) for i in range(90)], .65, 1.5, (.965, .955, .935))   # some with bolder veins
    print(level, len(stones), 'stones', len(extra), 'pale ones')
    grit = rnd.normal(0, 1, (M, M)).astype(F); grit = blur(grit, 1.1) * 1.6 + blur(grit, 5) * 3.2
    ground = np.array([.52, .41, .29] if level == 1 else [.58, .53, .46], F) * (1 + .10 * grit[..., None]).clip(.6, 1.4)
    s = Sheet(M, M, ground, .93); bag = []; pale = []; c, q = np.cos(axis), np.sin(axis); seen = set(); n = int(TILES / (w / T)) + 6
    for ca, cb, v in bond(n):
        x, y = (ca * c - cb * q) * w, (ca * q + cb * c) * w
        if not (-.01 < x < M - .01 and -.01 < y < M - .01): continue
        if (round(x), round(y)) in seen: continue
        seen.add((round(x), round(y)))
        if not bag: bag = list(rnd.permutation(len(stones)))
        b = stones[bag.pop()]
        if extra and rnd.random() < (.22 if level == 1 else .42):
            if not pale: pale = list(rnd.permutation(len(extra)))
            b = extra[pale.pop()] * np.array([1, .965, .91] if level == 1 else [1, 1, 1], F)
        if rnd.random() < .5: b = b[::-1]
        if rnd.random() < .5: b = b[:, ::-1]
        tone = 1 + rnd.normal(0, .028); warm = rnd.normal(0, .012); b = np.clip(b * tone * np.array([1 + warm, 1, 1 - warm], F), 0, 1)
        lay(s, b, x, y, axis + v * np.pi / 2, w, w / 2, gap, ease, base + rnd.normal(0, spread), rnd.normal(0, tilt, 2), abs(rnd.normal(0, .07)))
    return s

# ---------- the trims ----------
def piece(s, poly, name, rough=.3, ease=5, z=1., tone=1., inset=1.5, tilt=.010, turned=False):   # an inlaid stone of any outline
    q = np.array(poly, F); x0, y0 = np.floor(q.min(0)).astype(int) - 3; w, h = np.ceil(q.max(0)).astype(int) + 4 - [x0, y0]; big = np.zeros((h * 4, w * 4), np.uint8)
    cv2.fillPoly(big, [np.round((q - [x0, y0]) * 4 * 16).astype(np.int32)], 255, shift=4); d = cv2.resize(cv2.distanceTransform(big, cv2.DIST_L2, 5) / 4, (w, h), interpolation=cv2.INTER_AREA) - inset
    img = slab(name, h, w).transpose(1, 0, 2) if turned else slab(name, w, h); img = img * tone * (.80 + .20 * step(0, ease * .8, d))[..., None]; fine = lum(img); fine = fine - cv2.GaussianBlur(fine, (0, 0), 4)
    mask = np.clip(d + .5, 0, 1); rim = step(0, ease, d); s.put(mask, x0, y0, img, rim ** .7 * mask * z, np.clip(rough + rnd.normal(0, .03) - fine * .7 + (1 - rim) * .2, .1, 1), rnd.normal(0, tilt, 2))
box = lambda x, y, w, h: [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
FACE, COPE, BAND, STAR = (16, 112), (128, 224), (240, 368), (384, 1024); LONG = M   # columns at twice their size in the sheet
def carved(s, x0, x1):                                                    # a braid between two fillets, cut into the wall's face
    y, x = np.mgrid[0:LONG, 0:x1 - x0].astype(F); mid = (x1 - x0) * .54; per = 170.667; a = 2 * np.pi * y / per; amp = 19
    one, two = (abs(x - mid - q * amp * np.sin(a)) for q in (1, -1)); over = np.cos(a) > 0
    rope = lambda d: np.clip(1 - (d / 8.5) ** 2, 0, 1) ** .5
    h = np.maximum(rope(one) * np.where(over, 1, .72), rope(two) * np.where(over, .72, 1))
    eye = np.hypot(x - mid, (y + per / 4) % (per / 2) - per / 4); h = np.maximum(h, np.clip(1 - (eye / 6) ** 2, 0, 1) ** .5 * .8)
    fillet = np.maximum(step(13, 9, x), step(x1 - x0 - 12, x1 - x0 - 8, x)); return np.maximum(h, fillet)
def star(s, cy, kind):                                                    # the crossing's inlay, .3 tiles round
    cx = (STAR[0] + STAR[1]) / 2; R = .3 * T; p = lambda r, a: (cx + R * r * np.cos(np.radians(a)), cy + R * r * np.sin(np.radians(a)))
    arc = lambda r, a, b, n=6: [p(r, t) for t in np.linspace(a, b, n)]; ring = lambda r0, r1, a, b: arc(r1, a, b) + arc(r0, b, a)
    for i in range(16): piece(s, ring(.90, 1, i * 22.5, i * 22.5 + 22.5), 'ivory')
    for i in range(16): piece(s, ring(.80, .895, i * 22.5 + 11.25, i * 22.5 + 33.75), 'lapis' if kind else 'green', .2, tone=1.0 if kind else .95)
    cv = .60; core = .36
    for i in range(8):
        a = i * 45 + (0 if kind else 22.5)
        piece(s, [p(.785, a), p(cv, a + 22.5), p(core, a + 22.5), p(core * .93, a)], 'ivory', .26); piece(s, [p(.785, a), p(cv, a - 22.5), p(core, a - 22.5), p(core * .93, a)], 'honey', .24)
        piece(s, [p(.785, a + 3)] + arc(.79, a + 3, a + 42) + [p(.785, a + 42), p(cv + .015, a + 22.5)], 'red' if kind else 'lapis', .22)
    for i in range(8): piece(s, [p(.345, i * 45 + 22.5), p(.345, i * 45 + 67.5), p(.17, i * 45 + 45)], 'lapis', .2); piece(s, [p(.33, i * 45 + 22.5), p(.17, i * 45 + 45), p(.09, i * 45 + 22.5), p(.17, i * 45)], 'white', .25)
    piece(s, arc(.095, 0, 345, 24), 'honey', .2)
def trims(level):
    s = Sheet(1024, LONG, np.array([.40, .33, .25] if level == 1 else [.36, .31, .25], F), .9); rnd2 = np.random.default_rng(level)
    s.c[:] *= 1 + .06 * rnd2.normal(0, 1, (LONG, 1024, 1)).astype(F)
    f0, f1 = FACE; c0, c1 = COPE; b0, b1 = BAND; bw = b1 - b0
    if level == 1:
        for i in range(16): piece(s, box(f0 - 6, i * 256, 46, 256), 'cream', .62, 7, tone=.93, tilt=.02, turned=True)
        for i in range(16): piece(s, box(f0 + 40, i * 256 + 128, f1 - f0 - 34, 256), 'cream', .6, 7, tilt=.02, turned=True)
        for i in range(12): piece(s, box(c0 - 6, i * LONG / 12, c1 - c0 + 12, LONG / 12), 'cream', .5, 8, tone=1.04, tilt=.015, turned=True)
        for i in range(16): piece(s, box(b0 - 4, i * 256, bw * .80, 256), 'ivory', .48, 7, tone=.97, tilt=.012, turned=True)
        for i in range(32): piece(s, box(b0 + bw * .80 - 4, i * 128 + 64, bw * .20 + 6, 128), 'red' if i % 2 else 'honey', .5, 5, tone=1.05 if i % 2 else .8, turned=True)
    else:
        for i in range(8): piece(s, box(f0 - 6, i * 512, f1 - f0 + 12, 512), 'white', .34, 5, turned=True)
        h = carved(s, f0, f1); k = s.z[:, f0:f1]; s.z[:, f0:f1] = k * (.45 + .55 * h); s.c[:, f0:f1] *= (.66 + .34 * step(.05, .8, h))[..., None]; s.r[:, f0:f1] += .2 * (1 - h)
        for i in range(8): piece(s, box(c0 - 6, i * 512, c1 - c0 + 12, 512), 'ivory', .27, 8, tone=1.03, turned=True)
        for i in range(16): piece(s, box(b0 - 6, i * 256, bw * .36 + 6, 256), 'ivory', .28, 5, turned=True)
        for a in (.36, .86):
            for i in range(16): piece(s, box(b0 + bw * a, i * 256 + 128, bw * .09, 256), 'honey', .2, 3, tone=.95, inset=.8, turned=True)
        for i in range(32): piece(s, box(b0 + bw * .45, i * 128, bw * .41, 128), 'lapis', .18, 4, tone=1.05, inset=.8, turned=True)
        for i in range(32): x = b0 + bw * .655; y = i * 128 + 64; piece(s, [(x - 21, y), (x, y - 32), (x + 21, y), (x, y + 32)], 'white', .22, 3, inset=.4); piece(s, [(x - 8, y), (x, y - 12), (x + 8, y), (x, y + 12)], 'honey', .2, 2, inset=.3)
        for i in range(16): piece(s, box(b0 + bw * .95, i * 256, bw * .05 + 6, 256), 'black', .2, 3, tone=1.6, inset=.6, turned=True)
        for i in range(4): star(s, i * 1024 + 320, i % 2)
    for i in range(4):                                                    # a post's side and its cap, seen from above
        x, y = 384, i * 1024 + 672; piece(s, box(x, y, 128, 128), 'cream' if level == 1 else 'white', .55 if level == 1 else .32, 7)
        if level == 2:
            yy, xx = np.mgrid[0:128, 0:128].astype(F) - 63.5; q = np.maximum(abs(xx), abs(yy)); r = np.hypot(xx, yy); a = np.arctan2(yy, xx); leaf = 30 * (.62 + .38 * abs(np.cos(4 * a)))
            h = np.maximum(step(46, 50, q), np.maximum(step(leaf + 2, leaf - 5, r) * (.6 + .4 * abs(np.cos(4 * a))), step(9, 6, r))); s.z[y:y + 128, x:x + 128] *= .45 + .55 * h; s.c[y:y + 128, x:x + 128] *= (.68 + .32 * h)[..., None]
        piece(s, box(x + 160, y, 128, 128), 'cream' if level == 1 else 'ivory', .5 if level == 1 else .26, 7)
    return s

# ---------- writing ----------
fit = lambda a, w, h: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
def save(a, name, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, a.shape[1], a.shape[0], os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
def write(s, name, deep, sizes):                                          # colour, then slope, slope, roughness and height side by side
    z = blur(s.z, .8); dx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) * .5 * deep; dy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) * .5 * deep
    n = np.dstack([s.t[..., 0] - dx, s.t[..., 1] - dy, np.ones_like(z)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    hollow = np.clip((blur(z, 7) - z) * 1.1, 0, .45); c = s.c * (1 - .32 * hollow[..., None])
    print(name, 'mean colour', np.round(c.mean((0, 1)) * 255))
    for (w, h, rw, rh, end, q, rq) in sizes:
        save(fit(c, w, h), name + end, q); save(np.hstack([fit(x.astype(F), rw, rh) for x in (n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, s.r, z)]), name + '-surface' + end, rq)
if __name__ == '__main__':
    for level in (1, 2):
        if len(sys.argv) < 2 or 'floor' in sys.argv: write(floor(level), f'royal{level}', 5, [(N, N, N // 2, N // 2, '', 78, 74), (SMALL, SMALL, SMALL // 2, SMALL // 2, '-small', 80, 78)])
        if len(sys.argv) < 2 or 'trim' in sys.argv: write(trims(level), f'royal{level}-trim', 7, [(512, 2048, 512, 2048, '', 82, 78), (128, 512, 128, 512, '-small', 84, 80)])
