"""Full PBR sets for the stockpile and what lies in it: brick floor and wall, dark beams, dressed sandstone; bark, sawn wood, split
limestone, cast iron and its seals, sacking, goat hide, wheat straw. Worked from photos/ (made for the game with Nano Banana, some with a
height map of their own: docs/asset-fidelity.md). Besides colour and normals every one has a roughness sheet, <name>_rgh.png, which
tools/pack-layers.mjs sets behind the normals ("pbr" in layers.json). Runs by itself."""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, 'textures'); N = 1024; os.makedirs(OUT, exist_ok=True)
blur = lambda a, q: cv2.GaussianBlur(np.tile(a, (3, 3) + (1,) * (a.ndim - 2)), (0, 0), q)[N:2 * N, N:2 * N]
load = lambda n: cv2.cvtColor(cv2.imread(f'{D}/photos/{n}.webp'), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
height = lambda n: cv2.imread(f'{D}/photos/{n}_height.webp', 0).astype(np.float32) / 255
lum = lambda a: a @ np.array([.3, .59, .11], np.float32)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
WARM = np.array([.92, 1.0, 1.11], np.float32)                         # the packer lifts red more than blue: a photograph keeps its own hue
def even(a, q=120, k=.7): l = blur(lum(a), q); return a * ((l.mean() / l) ** k)[..., None]
def rich(a, k): l = lum(a)[..., None]; return np.clip(l + (a - l) * k, 0, 1)
def fromlight(a, fine=1.0, slow=16): l = lum(a); d = blur(l, fine) - blur(l, slow); return np.clip(.5 + d / (4 * d.std()) , 0, 1)       # no height map: what is dark lies deep
def save(name, rgb, h, k, rough, cavity=.35, spread=5):
    """h: height 0..1, k: how steep, rough: (on the heights, in the hollows) or a sheet, cavity: how dark the hollows are painted."""
    q = h.std() + 1e-6; low = np.clip((blur(h, spread) - h) / (2.2 * q), 0, 1); r = rough if isinstance(rough, np.ndarray) else rough[0] + (rough[1] - rough[0]) * (1 - step(np.percentile(h, 12), np.percentile(h, 70), blur(h, .8)))
    s = blur(h, .7); dx = (np.roll(s, -1, 1) - np.roll(s, 1, 1)) * k; dy = (np.roll(s, -1, 0) - np.roll(s, 1, 0)) * k; n = np.dstack([-dx, dy, np.ones_like(s)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    c = rgb * (1 - cavity * low)[..., None] * WARM; w = lambda f, a: cv2.imwrite(f'{OUT}/{name}{f}.png', (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    w('', c[..., ::-1]); w('_nrm', (n * .5 + .5)[..., ::-1]); w('_rgh', r); print(f'{name:12s} colour {np.round(rgb.mean((0, 1)), 2)}  rough {r.min():.2f}-{r.max():.2f}  slope {np.degrees(np.arccos(n[..., 2])).mean():.0f} deg')
turn = lambda a: np.ascontiguousarray(np.rot90(a))                      # the grain runs along v
# ---- the yard. Joints and faces come from the height maps: sand in a joint is dull, a brick under many feet has a faint polish
h = height('khesht'); a = rich(even(load('khesht')), 1.12); save('yard_floor', a * .93, h, 7, (.66, .97), .30)
h = height('firedbrick'); a = rich(even(load('firedbrick')), 1.06); save('yard_wall', a * .95, h, 9, (.80, .98), .42)
a = turn(even(load('darkbeam'))); save('yard_beam', rich(a, 1.12) * 1.02, fromlight(a, .8, 12), 5, (.62, .92), .3)
a = even(load('sandstone'), 90, .8); save('yard_cope', rich(a, 1.12) * np.array([.93, .88, .80], np.float32), fromlight(a, 1, 14), 5, (.80, .95), .25)
# ---- the goods
a = turn(even(load('logbark'))); save('log_bark', rich(a, .95) * 1.06, fromlight(a, 1.2, 20), 9, (.84, 1.0), .45)
a = load('sawnlog'); save('log_sawn', rich(a, 1.0) * .88, fromlight(a, 1, 10), 3, (.68, .88), .2)
h = height('limestone_split'); a = even(load('limestone_split'), 90, .8); h2 = np.clip(.5 + (h - blur(h, 60)) * 1.1, 0, 1); save('stone_split', a * np.array([.93, .89, .825], np.float32), h2, 12, (.78, .97), .4, 9)
# iron: cast, brushed clean, with only a breath of brown in the pores; what is brown is dull and no metal (src/civic-materials.js)
a = load('wroughtiron'); w = lum(a); fine = blur(w, .8) - blur(w, 9); wide = blur(w, 30) - blur(w, 110); fine /= fine.std(); wide /= wide.std(); hi = height('wroughtiron'); hi = blur(hi, .8) - blur(hi, 22); hi /= hi.std()
def iron(name, lift=0., k=5):                                       # lift: a sheet of raised work, 0..1
    h = np.clip(.5 + .024 * hi + .016 * fine + .3 * (lift - .5) * (np.ndim(lift) > 0), 0, 1); worn = lift * .9 if np.ndim(lift) else np.zeros_like(w); foot = np.clip((blur(worn, 7) - worn) * 2.2, 0, 1)      # dirt stays where a raised edge meets the field
    brown = .5 * step(1.3, 2.6, -hi + .5 * wide) * (1 - worn) + .25 * foot; c = np.array([.60, .595, .59], np.float32) * (1 + .03 * wide + .025 * fine + .5 * worn - .55 * foot)[..., None]
    save(name, c * (1 - brown[..., None]) + np.array([.33, .235, .17], np.float32) * brown[..., None], h, k, np.clip(.46 + .05 * fine + .04 * wide - .12 * worn + .22 * foot + .3 * brown, .26, .9).astype(np.float32), .10, 4)
iron('iron_forged')
def seals():                                                         # the top of an ingot, three strikes one above the other: two seals, a ring round a star of six rays, and a rim
    y, x = np.mgrid[0:N, 0:N].astype(np.float32); H = N / 3; out = np.zeros((N, N), np.float32); bar = lambda d, w_: 1 - step(w_ - 4, w_ + 4, d)
    for r in range(3):
        cy = (r + .5) * H; near = np.abs(y - cy) < H / 2
        for n_, cx in enumerate((N * .27, N * .73)):
            dx, dy = x - cx - (r - 1) * 5, y - cy; q = np.hypot(dx, dy); e = bar(np.abs(q - 122), 14); t0 = .2 * r + .35 * n_
            for m in range(3): c, s_ = np.cos(t0 + m * np.pi / 3), np.sin(t0 + m * np.pi / 3); u, v = np.abs(dx * c + dy * s_), np.abs(dy * c - dx * s_); e = np.maximum(e, bar(v, np.clip(24 - u * .2, 5, 24)) * (1 - step(86, 94, u)))
            out = np.maximum(out, np.where(near, e, 0))
        out = np.maximum(out, np.where(near, bar(np.hypot(x - N / 2, y - cy), 15), 0))
    return blur(out, 1.6)
iron('iron_seal', seals(), 13)
a = even(load('sacking'), 60, .85); save('sack_weave', rich(a * np.array([1.10, 1.0, .88], np.float32), 1.1) * .98, fromlight(a, .7, 7), 4, (.88, 1.0), .25, 3)
a = even(load('goathide'), 90, .5); save('hide_tan', rich(a, .78) * np.array([.96, 1.06, 1.0], np.float32), fromlight(a, .8, 9), 3.2, (.40, .66), .25, 4)
a = turn(even(load('wheatstraw'), 60, .6)); save('straw_cut', a * np.array([1.0, .93, .80], np.float32) * .96, fromlight(a, 1, 14), 7, (.52, .92), .45, 6)
