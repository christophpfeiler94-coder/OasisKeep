"""The Ark Citadel wears the level 1 keep's own masonry. Reads the keep's towers unrolled flat (keep_unroll.py),
takes four stretches of plain masonry, evens out the baked shading, quilts them along minimum-error seams into one tile that
repeats in both directions and derives the relief. Writes textures/keepstone*.png. python3 keep_stone.py <views dir>"""
import cv2, numpy as np, sys, os
V = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'textures')
P, O = 1024, 150                                     # patch pitch and overlap
views = [cv2.imread(f'{V}/tower{i}.png').astype(np.float32) for i in range(4)]
RECT = [(0, 150, 690, 720, 692), (1, 122, 690, 740, 692), (2, 120, 690, 700, 692)]     # tower, x, y, w, h: below the arrow slits
def flat(im):
    lab = cv2.cvtColor((im / 255).astype(np.float32), cv2.COLOR_BGR2LAB)
    for c in range(3): lab[..., c] -= cv2.GaussianBlur(lab[..., c], (0, 0), 48, borderType=cv2.BORDER_REFLECT)
    return lab
def patch(k, flip):
    v, x, y, w, h = RECT[k]; r = flat(views[v][y:y + h, x:x + w]); r[..., 0] *= (1.0, 1.0, 1.15)[k]
    r = cv2.resize(r, (P + O, P + O), interpolation=cv2.INTER_CUBIC); return r[:, ::-1] if flip else r
def seam(e):                                          # vertical minimum-error path through e, as a soft mask (1 = right patch)
    h, w = e.shape; c = e.copy()
    for i in range(1, h):
        p = np.pad(c[i - 1], 1, constant_values=1e9); c[i] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    m = np.zeros((h, w), np.float32); j = int(c[-1].argmin())
    for i in range(h - 1, -1, -1):
        m[i, j:] = 1
        if i: lo = max(0, j - 1); j = lo + int(c[i - 1, lo:min(w, j + 2)].argmin())
    return cv2.GaussianBlur(m, (0, 0), 1.6)
def join(a, b):                                       # b laid to the right of a, sharing O pixels
    e = ((a[:, -O:] - b[:, :O]) ** 2).sum(2); m = seam(e)[..., None]; return np.concatenate([a[:, :-O], a[:, -O:] * (1 - m) + b[:, :O] * m, b[:, O:]], 1)
def wrap(a):                                          # close the ring horizontally
    e = ((a[:, -O:] - a[:, :O]) ** 2).sum(2); m = seam(e)[..., None]; r = a[:, :-O].copy(); r[:, :O] = a[:, -O:] * (1 - m) + a[:, :O] * m; return r
T = lambda a: a.transpose(1, 0, 2)
rows = [wrap(join(patch(*p), patch(*q))) for p, q in (((0, 0), (1, 0)), ((2, 0), (0, 1)))]
lab = T(wrap(join(T(rows[0]), T(rows[1]))))
# the keep's own average stone colour, over all its walls and towers
px = np.concatenate([views[k][y:y + h, x:x + w].reshape(-1, 3) for k, x, y, w, h in RECT]); px = px[px.max(1) > 60]
mean = cv2.cvtColor((px.mean(0)[None, None] / 255).astype(np.float32), cv2.COLOR_BGR2LAB)[0, 0]; print('keep stone, one tile = %.3f map tiles;' % (2 * P / (P + O) * 700 / 2400 * 3.444927 / .977), px.mean(0)[::-1].round(), lab.shape)
h = lab[..., 0] - cv2.GaussianBlur(np.pad(lab[..., 0], 60, mode='wrap'), (0, 0), 14)[60:-60, 60:-60]; h = np.clip(h / 14, -1.4, .7); h = cv2.GaussianBlur(np.pad(h, 8, mode='wrap'), (0, 0), 1.1)[8:-8, 8:-8]
def write(name, lift, k=5.0):
    l = lab + mean; l[..., 0] = np.clip(l[..., 0] + lift, 2, 97); cv2.imwrite(f'{OUT}/{name}.png', np.clip(cv2.cvtColor(l.astype(np.float32), cv2.COLOR_LAB2BGR) * 255, 0, 255).astype(np.uint8))
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; n = np.dstack([-dx * k, dy * k, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    cv2.imwrite(f'{OUT}/{name}_nrm.png', ((n[..., ::-1] * .5 + .5) * 255).astype(np.uint8))
lab[..., 0] = np.clip(lab[..., 0], -34, 17)
mean[1:] *= .9                                       # sunlit average: a shade paler than the raw sheets
write("keepstone", 6); write("keepstone_light", 10)
