"""Materials of arms and yard gear, worked from photographs in photos/: straw, archery butt, round shield, steel, lamellar coat,
sackcloth, weathered timber, leather and rawhide; and one sheet of eight strips for the small parts (rope, twine, grip leather,
feathers, ash, horn, lacquer), drawn here. Sources and licences: docs/asset-fidelity.md. Runs after gen_arms.py and replaces
its straw, target, shield, steel, leather and hide."""
import os, math, runpy
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, 'textures')
G = runpy.run_path(os.path.join(D, '..', 'citadel', 'gen_textures.py')); tnoise = G['tnoise']; nfh = G['normal_from_height']
N = 1024; blur = lambda a, q: cv2.GaussianBlur(np.tile(a, (3, 3) + (1,) * (a.ndim - 2)), (0, 0), q)[a.shape[0]:2 * a.shape[0], a.shape[1]:2 * a.shape[1]]
load = lambda n: cv2.cvtColor(cv2.imread(f'{D}/photos/{n}.webp'), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
lum = lambda a: a @ np.array([.3, .59, .11], np.float32)
WARM = np.array([.92, 1.0, 1.11], np.float32)                      # tools/pack-layers.mjs lifts red more than blue: a photograph keeps its own hue
def save(name, rgb, hgt, k=4.0):
    rgb = rgb * WARM; cv2.imwrite(f'{OUT}/{name}.png', cv2.cvtColor((np.clip(rgb, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR)); cv2.imwrite(f'{OUT}/{name}_nrm.png', cv2.cvtColor(nfh(hgt.astype(np.float32), k), cv2.COLOR_RGB2BGR))
def join(a, w=110):
    """Make a photograph repeat: the strip past each edge fades into the opposite side."""
    for ax in (0, 1):
        a = np.moveaxis(a, ax, 0); n = len(a) - w; t = (np.arange(w, dtype=np.float32) / w).reshape(-1, 1, 1); t = t * t * (3 - 2 * t); h = a[:n].copy(); h[:w] = a[:w] * t + a[n:] * (1 - t); a = np.moveaxis(h, 0, ax)
    return cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA)
def even(a, q=150, k=.8):
    """Take out slow changes of light so that the repeat does not show."""
    l = blur(lum(a), q); return a * ((l.mean() / l) ** k)[..., None]
soft = lambda a: np.where(a > .75, .75 + .25 * np.tanh((a - .75) / .25), a); rich = lambda a, k: soft(np.clip(lum(a)[..., None] + (a - lum(a)[..., None]) * k, 0, 2))      # keep the lights from burning out; k: depth of colour
tone = lambda a, c, k=1.0: a * (1 - k) + lum(a)[..., None] * np.array(c, np.float32) * k     # recolour towards c, keeping light and dark
def relief(a, fine=1.2, slow=14): l = lum(a); return blur(l, fine) - blur(l, slow)
def photo(name, a, k, fine=1.2, slow=14): save(name, a, .5 + relief(a, fine, slow) * 1.0, k)
# ---- repeating surfaces
a = even(join(load('straw'))); photo('straw', rich(a * 1.3, 1.1), 5, 1.5, 24)
a = even(join(load('steel')), 90, .9); photo('steel', np.clip((a - .42) * 1.25 + .64, 0, 1) * np.array([1, 1.0, 1.01]), 5, .8, 10)
a = even(load('lamellar'), 110, .95); photo('lamellar', rich(a * 1.75, 1.25), 5, 1.3, 26)
a = even(join(load('burlap'))); photo('burlap', tone(a * .55 + lum(a).mean() * np.array([1.05, 1, .8], np.float32) * .5, (1.32, 1.13, .86), .85) * 1.3, 4, .9, 12)
a = even(join(load('oldwood'), 60)); photo('oldwood', tone(a, (1.27, 1.04, .82), .85) * 1.24, 5, 1.0, 18)
a = even(join(load('leather'))); photo('leather', tone(a, (1.42, .92, .56), .55) * 1.15, 4, 1.0, 14)
g = tnoise(N, N, (3, 7, 18), (.5, .3, .2)); g /= g.std() * 2.4; t = np.clip((g - .25) * 1.1, 0, 1)[..., None]; l = lum(a)[..., None] / lum(a).mean()
save('hide', np.array([.80, .69, .50], np.float32) * (.45 + .55 * l) * (1 - t * .42 * np.array([.6, .9, 1.15])), .5 + relief(a), 4)
# ---- whole pictures: a disc filling the sheet
def disc(name, cx, cy, r, k, gain=1.0):
    p = load(name); M = np.float32([[N / 2 / r, 0, N / 2 - cx * N / 2 / r], [0, N / 2 / r, N / 2 - cy * N / 2 / r]]); a = cv2.warpAffine(p, M, (N, N), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    l = blur(lum(a), 260); photo(name, rich(a * ((l.mean() / l) ** .35)[..., None] * gain, 1.25), k, 1.2, 16)
disc('target', 512, 517, 505, 5, 1.42); disc('shield', 512, 511, 488, 4, 1.75)
# ---- strips, each an eighth of the sheet and repeating along u; from the bottom: rope, twine, grip, barred feather, white feather, ash, horn, lacquer
H = 128; rng = np.random.default_rng(12); u = (np.arange(N) / N)[None].repeat(H, 0).astype(np.float32); v = ((np.arange(H) + .5) / H)[:, None].repeat(N, 1).astype(np.float32); TAU = 2 * math.pi; sheet = np.zeros((N, N, 3), np.float32); hgt = np.zeros((N, N), np.float32)
grain = lambda sx, sy: (lambda q: q / q.std())(cv2.GaussianBlur(np.tile(rng.normal(0, 1, (H, N)).astype(np.float32), (3, 3)), (0, 0), sigmaX=sx, sigmaY=sy)[H:2 * H, N:2 * N]); C = lambda *c: np.array(c, np.float32)
def strip(i, rgb, h):
    y = N - (i + 1) * H; sheet[y:y + H] = rgb[::-1]; hgt[y:y + H] = h[::-1] + 0
s = (u * 8 * 2 + v * 2) % 1; h = np.sqrt(np.clip(1 - (2 * s - 1) ** 2, 0, 1)); f = np.sin(TAU * (u * 40 - v * 9 + .5 * s)) * .5 + .5; n = grain(2, 1); w = grain(60, 40)
strip(0, C(.70, .55, .35) * (.38 + .62 * h * (.78 + .22 * f) + .05 * n * h + .05 * w)[..., None], h * .8 + .12 * f * h)
s = (u * 48 + v * 1) % 1; h = np.sqrt(np.clip(1 - (2 * s - 1) ** 2, 0, 1)); strip(1, C(.72, .62, .45) * (.42 + .58 * h + .05 * grain(2, 1) + .05 * grain(40, 40))[..., None], h * .6)
s = (u * 14 + v * 1) % 1; h = np.clip(s * 1.15, 0, 1) * np.clip((1 - s) * 9, 0, 1); strip(2, C(.36, .21, .12) * (.45 + .7 * h + .06 * grain(2, 2) + .08 * grain(30, 20))[..., None], h * .7)
for i, (c0, c1) in ((3, ((.62, .53, .42), (.25, .18, .13))), (4, ((.90, .87, .79), (.72, .67, .57)))):
    b = np.sin(TAU * (u * 90 - v * 14)) * .5 + .5; m = np.clip(.5 + 2.2 * (np.sin(TAU * (u * 9 - v * 1.3)) + .25 * grain(6, 3)), 0, 1) * (1 if i == 3 else .35); q = np.clip((.09 - v) * 40, 0, 1)
    col = C(*c0) * (1 - m[..., None]) + C(*c1) * m[..., None]; col = col * (.72 + .28 * b + .05 * grain(3, 1))[..., None]; strip(i, col * (1 - q[..., None]) + C(.86, .80, .66) * q[..., None], .3 + .12 * b + .5 * q)
g = grain(90, 1.1); g2 = grain(160, 4); d = np.clip(grain(80, 30) - .4, 0, 1); strip(5, C(.74, .57, .37) * (1 + .075 * g + .08 * g2 - .22 * d)[..., None], .4 + .05 * g)
g = grain(70, 6); g2 = grain(30, 1.2); strip(6, (C(.34, .27, .20) * (1 + .28 * g + .06 * g2)[..., None]) + C(.30, .24, .16) * np.clip(g - .7, 0, 1)[..., None], .4 + .02 * g)
g = grain(40, 20); c = np.clip((grain(9, 4) - 1.75) * 3, 0, 1); a = C(.40, .13, .08) * (1 + .12 * g + .04 * grain(3, 2))[..., None]; e = np.clip(1 - np.abs(v - .5) * 22, 0, 1) * (np.sin(TAU * u * 24) > -.4); a = a * (1 - e[..., None]) + C(.80, .60, .26) * e[..., None]; strip(7, a * (1 - c[..., None]) + C(.68, .53, .34) * c[..., None], .5 - .15 * c + .05 * e)
save('strips', soft(sheet * 1.18), hgt, 3); print('props', len(os.listdir(OUT)))
