"""One PBR set for the garden (garden.py): `garden_bloom`, a sheet of 4 x 4 pictures of what grows there, each a single petal, leaf or skin
from its foot (v = 0) to its tip, drawn in code with veins, a paler heel and a bruised edge. Order from the lower left: crimson, damask pink,
blush, saffron; iris, apricot, almond blossom, magenta; rose leaf, box leaf, iris blade, orange leaf; pomegranate, orange, lavender, moss.
Steps and helpers of gen_stock.py. Runs by itself."""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read(); exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
C = N // 4; rng = np.random.default_rng(12); A = lambda *c: np.array(c, np.float32)
y, x = np.mgrid[0:C, 0:C].astype(np.float32); u, v = (x + .5) / C, 1 - (y + .5) / C; s = abs(u - .5) * 2       # s: from the rib to the edge
def cloud(q, qy=None): a = cv2.GaussianBlur(rng.normal(0, 1, (C, C)).astype(np.float32), (0, 0), q, sigmaY=qy or q); return (a - a.mean()) / a.std()
def petal(heel, body, edge, vein=.10, n=11):
    """Veins fan out from the foot; the heel is pale, the lip a shade deeper."""
    fan = np.arctan2(u - .5, v + .35); w = .5 + .5 * np.cos(fan * n * 6 + cloud(9) * .5); w = w ** 3 * step(.02, .3, v); t = step(.02, .45, v + .05 * cloud(14))[..., None]; e = step(.72, 1.0, np.maximum(v, s * .92) + .03 * cloud(10))[..., None]
    c = A(*heel) * (1 - t) + A(*body) * t; c = c * (1 - .55 * e) + A(*edge) * .55 * e; return c * (1 + .06 * cloud(18) - vein * w)[..., None], .5 - .25 * w + .1 * cloud(12), .52 + .05 * cloud(8)
def leaf(deep, light, rib, n=7, gloss=.62):
    """A midrib, side veins that run up to the edge, the flesh swelling between them."""
    side = .5 + .5 * np.cos((v * n - s * 1.5) * 2 * np.pi); vein = np.maximum(side ** 14 * (1 - .6 * s), step(.07, .01, s)); t = np.clip(.5 + .22 * cloud(12) + .25 * (1 - side), 0, 1)[..., None]
    c = (A(*deep) * (1 - t) + A(*light) * t) * (1 - .5 * vein[..., None]) + A(*rib) * .5 * vein[..., None]; return c, .5 + .3 * (1 - side ** 3) - .45 * step(.09, .0, s), gloss + .06 * cloud(6) + .1 * vein
def blade(): w = .5 + .5 * np.cos(u * 2 * np.pi * 13); c = A(.23, .37, .17) * (1 - w)[..., None] + A(.37, .52, .25) * w[..., None]; return c * (1 + .08 * cloud(3, 40))[..., None] * (.8 + .3 * v)[..., None], .4 + .3 * w, .55 + 0 * w
def skin(body, blush, pore, gloss):
    p = step(1.0, 1.8, cloud(2.2)); t = step(-.4, 1.4, cloud(34))[..., None]; return (A(*body) * (1 - t) + A(*blush) * t) * (1 - pore * p)[..., None], .5 - .2 * p, gloss + .1 * p
def tuft(deep, light, q=2.6): w = step(-1.2, 1.5, cloud(q)); return A(*deep) * (1 - w)[..., None] + A(*light) * w[..., None], .2 + .6 * w, .9 - .1 * w
CELLS = [petal((.72, .24, .16), (.66, .045, .07), (.42, .015, .04)), petal((.93, .74, .58), (.87, .36, .45), (.76, .20, .33)), petal((.88, .84, .62), (.95, .86, .80), (.93, .68, .67), .06), petal((.80, .52, .12), (.95, .70, .12), (.90, .48, .06)),
         petal((.86, .72, .30), (.34, .23, .62), (.20, .12, .45), .22, 15), petal((.90, .66, .30), (.93, .50, .24), (.85, .33, .17)), petal((.84, .32, .42), (.96, .76, .80), (.95, .84, .86), .05), petal((.86, .55, .60), (.70, .11, .38), (.50, .05, .27)),
         leaf((.12, .24, .08), (.23, .38, .13), (.44, .52, .24), 8), leaf((.15, .27, .07), (.31, .45, .13), (.46, .55, .24), 5, .62), blade(), leaf((.09, .22, .06), (.19, .36, .10), (.40, .50, .20), 9, .60),
         skin((.62, .10, .07), (.80, .32, .16), .10, .42), skin((.90, .42, .05), (.95, .55, .09), .16, .46), tuft((.30, .20, .50), (.58, .46, .80)), tuft((.13, .20, .06), (.30, .40, .13), 3.4)]
sheet, h, r = np.zeros((N, N, 3), np.float32), np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)
for i, (c, a, g) in enumerate(CELLS): q = np.s_[(3 - i // 4) * C:(4 - i // 4) * C, i % 4 * C:(i % 4 + 1) * C]; sheet[q], h[q], r[q] = c, a, g
save('garden_bloom', np.clip(sheet, 0, 1), np.clip(h, 0, 1), 2.2, np.clip(r, .3, .97), .12)
