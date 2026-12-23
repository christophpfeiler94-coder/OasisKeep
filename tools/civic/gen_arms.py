"""Textures of the drill yard and the tannery, drawn in code: straw, the archery butt, a round shield, steel, goat hide,
tanned leather, striped canvas and the vats' liquor. Used by barracks.py and tannery.py through kit.py."""
import os, math, runpy
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, 'textures'); os.makedirs(OUT, exist_ok=True)
G = runpy.run_path(os.path.join(D, '..', 'citadel', 'gen_textures.py')); hexrgb, tnoise, nfh = G['hexrgb'], G['tnoise'], G['normal_from_height']
rng = np.random.default_rng(83); c8 = lambda h, k=1.0: tuple(int(min(1, x * k) * 255) for x in hexrgb(h))
def save(name, rgb, hgt, k=4.0):
    cv2.imwrite(f'{OUT}/{name}.png', cv2.cvtColor((np.clip(rgb, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR)); cv2.imwrite(f'{OUT}/{name}_nrm.png', cv2.cvtColor(nfh(hgt.astype(np.float32), k), cv2.COLOR_RGB2BGR))
mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
def straw(n=512):
    can = np.zeros((n, n, 3), np.float32); can[:] = hexrgb('#8A6630'); h = np.zeros((n, n), np.float32)
    for i in range(2600):
        x, y = rng.integers(0, n, 2); L = rng.integers(60, 190); s = rng.normal(0, .09); c = hexrgb(['#D9B25E', '#C79A45', '#E8CB82', '#B28438', '#CFA653'][i % 5]); e = i / 2600
        for ox in (-n, 0, n):
            for oy in (-n, 0, n): p, q = (int(x + ox), int(y + oy)), (int(x + ox + s * L), int(y + oy + L)); cv2.line(can, p, q, tuple(float(v) * (.8 + .3 * e) for v in c), 3, cv2.LINE_AA); cv2.line(h, p, q, .3 + .6 * e, 3, cv2.LINE_AA)
    save('straw', can, h, 4); return can, h
S, SH = straw()
def rings(n=512):
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); r = np.hypot(xx - n / 2, yy - n / 2) / (n / 2); c = S.copy(); h = SH * .4; g = tnoise(n, n, (3, 20, 70), (.3, .3, .4))
    for hi, col in ((.93, '#EADBB4'), (.76, '#1D4C86'), (.57, '#EADBB4'), (.38, '#1F8F96'), (.19, '#E2A83C')): t = np.clip((hi - r) * 60, 0, 1) * np.clip(.93 + .35 * g, .55, 1); c = mix(c, np.array(hexrgb(col), np.float32), t)
    for _ in range(9): a, q = rng.uniform(0, 6.28), rng.uniform(.05, .7); cv2.circle(c, (int(n / 2 + n / 2 * q * math.cos(a)), int(n / 2 + n / 2 * q * math.sin(a))), 5, tuple(float(v) for v in hexrgb('#2A1B10')), -1, cv2.LINE_AA)
    save('target', c * (1 + .06 * g)[..., None], h, 3)
rings()
def shield(n=512):
    can = np.zeros((n, n, 3), np.uint8); can[:] = c8('#143A6E'); c = n // 2; P = lambda r, a: (c + r * c * math.cos(a), c + r * c * math.sin(a))
    for r, col in ((1.0, '#C99539'), (.9, '#143A6E'), (.62, '#E2B155'), (.58, '#1F8F96'), (.3, '#E2B155'), (.26, '#143A6E')): cv2.circle(can, (c, c), int(r * c), c8(col), -1, cv2.LINE_AA)
    for k in range(16): a = math.pi * k / 8; cv2.fillPoly(can, [np.int32([P(.64, a - .13), P(.86, a), P(.64, a + .13)])], c8('#E2B155'), cv2.LINE_AA); cv2.circle(can, tuple(int(v) for v in P(.76, a + math.pi / 16)), 8, c8('#E9D9AE'), -1, cv2.LINE_AA)
    for k in range(8): a = math.pi * k / 4; cv2.fillPoly(can, [np.int32([P(.3, a - .3), P(.55, a), P(.3, a + .3)])], c8('#EADBB4'), cv2.LINE_AA)
    f = can.astype(np.float32) / 255; g = tnoise(n, n, (3, 20, 70), (.3, .3, .4)); save('shield', f * (1 + .1 * g)[..., None], cv2.GaussianBlur(f.mean(-1), (0, 0), 3), 4)
shield()
def plain(name, cols, n=512, oct=((2, 6, 24, 90), (.35, .3, .2, .15)), k=3, amp=.5, spot=.35):
    soft = lambda a, q: cv2.GaussianBlur(np.tile(a.astype(np.float32), (3, 3)), (0, 0), q)[n:2 * n, n:2 * n]; g = soft(tnoise(n, n, *oct), 5); g /= g.std() * 2.2; g2 = soft(tnoise(n, n, (3, 7), (.6, .4)), 9); g2 /= g2.std() * 2; fine = tnoise(n, n, (90, 180), (.5, .5))
    t = np.clip(.5 + amp * g, 0, 1); c = mix(mix(np.broadcast_to(np.array(hexrgb(cols[0]), np.float32), (n, n, 3)), np.array(hexrgb(cols[1]), np.float32), t), np.array(hexrgb(cols[2]), np.float32), np.clip((g2 - spot) * 3, 0, 1)); save(name, c * (1 + .05 * fine)[..., None], .5 + .12 * g + .06 * fine, k)
plain('steel', ('#6E747A', '#A9AFB3', '#C9CCCB'), k=1.5); plain('leather', ('#6E4122', '#935C31', '#A8713F')); plain('hide', ('#CDAE80', '#E9D8B4', '#8A6240'), k=2, spot=.5); plain('liquor', ('#3A1D0E', '#55290F', '#6B3A18'), k=2, amp=.3)
def canvas(n=512, m=4):
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); u = (xx / n * m) % 1; g = tnoise(n, n, (2, 12, 60), (.4, .3, .3)); c = np.where((u < .5)[..., None], np.array(hexrgb('#E8D6AE'), np.float32), np.array(hexrgb('#1D4C86'), np.float32))
    e = np.abs(u - .5) < .035; c[e | (u < .035) | (u > .965)] = hexrgb('#D9A441'); w = np.sin(xx * 1.57) * np.sin(yy * 1.57); save('canvas', c * (1 + .06 * w + .07 * g)[..., None], .4 + .2 * w + .05 * g, 2)
canvas()
def cloth(name, w, h, scale, cy, fringe):
    """The town's palm over its wall in gold on lapis."""
    can = np.zeros((h, w, 3), np.uint8); can[:] = c8('#14305F'); gold, pale = c8('#E0AE3A'), c8('#F0CE74'); cx = w / 2; Q = lambda x, y: (int(cx + x * scale), int(cy + y * scale))
    for m, t, col in ((int(.035 * w), int(.016 * w), gold), (int(.065 * w), max(2, int(.005 * w)), pale)): cv2.rectangle(can, (m, m), (w - m, h - m), col, t, cv2.LINE_AA)
    tr = np.int32([Q(-.085, .56), Q(-.05, 0), Q(-.04, -.5), Q(.045, -.5), Q(.06, 0), Q(.1, .56)]); cv2.fillPoly(can, [tr], gold, cv2.LINE_AA)
    for k in range(8): cv2.line(can, Q(-.09, .5 - k * .125), Q(.09, .46 - k * .125), c8('#14305F'), max(2, int(.018 * scale)), cv2.LINE_AA)
    for ang in (-172, -146, -118, -90, -62, -34, -8):
        a = math.radians(ang); rib = [((.8 * t) * math.cos(a), -.52 + (.6 * t) * math.sin(a) + .42 * t * t * (1 if abs(ang + 90) > 10 else .25)) for t in np.linspace(0, 1, 15)]
        for i in range(1, 15):
            (x0, y0), (x1, y1) = rib[i - 1], rib[i]; d = math.hypot(x1 - x0, y1 - y0) + 1e-6; nx, ny = -(y1 - y0) / d, (x1 - x0) / d; L = .1 * math.sin(math.pi * min(1, i / 15 + .12)); cv2.line(can, Q(x0, y0), Q(x1, y1), gold, max(2, int(.035 * scale)), cv2.LINE_AA)
            for q in (-1, 1): cv2.line(can, Q(x0, y0), Q(x1 + nx * q * L + (x1 - x0) * 1.3, y1 + ny * q * L + (y1 - y0) * 1.3), gold, max(2, int(.02 * scale)), cv2.LINE_AA)
    for x, y in ((-.09, -.44), (0, -.4), (.09, -.44)): cv2.circle(can, Q(x, y), int(.055 * scale), pale, -1, cv2.LINE_AA)
    for k in range(5): x = -.5 + k * .22; cv2.rectangle(can, Q(x, .56), Q(x + .12, .66), gold, -1)
    cv2.rectangle(can, Q(-.5, .64), Q(.5, .78), gold, -1)
    f = can.astype(np.float32) / 255; g = tnoise(h, w, (3, 14), (.6, .4)); yy, xx = np.mgrid[0:h, 0:w]; wv = np.sin(xx * 1.57) * np.sin(yy * 1.57)
    if fringe: k = xx > w * (1 - fringe) ; f[k] = np.array(hexrgb('#C99539')) * (.72 + .28 * np.sin(yy[k] * .8))[..., None]
    save(name, f * (1 + .06 * g + .05 * wv)[..., None], .4 + .15 * wv + .25 * f.mean(-1), 2)
cloth('pennant', 768, 480, 200, 250, .045); cloth('crest', 512, 768, 225, 380, 0); print('arms', len(os.listdir(OUT)))
