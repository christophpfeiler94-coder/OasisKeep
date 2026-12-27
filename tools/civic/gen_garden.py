"""One PBR set for the garden (garden.py): `garden_bloom`, a sheet of 5 x 5 pictures of what grows there, each a single petal, leaf or skin
from its foot (v = 0) to its tip, drawn in code. A petal is dark at the heel, veined, and pale along the outline that garden.py cuts (EDGE); a
heart is a rose seen from above, its petals wound into each other. Order from the lower left: the petals of five roses (crimson, damask pink,
blush, saffron, magenta), their hearts, iris standard, iris fall, three tulips (flamed, golden, apricot), leaves (rose, young rose, box, blade,
orange), orange, lavender, moss, white iris, stem. Steps and helpers of gen_stock.py. Runs by itself."""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read(); exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
C = 205; rng = np.random.default_rng(12); A = lambda *c: np.array(c, np.float32); TAU = 2 * np.pi
y, x = np.mgrid[0:C, 0:C].astype(np.float32); u, v = ((x + .5) / C - .06) / .88, (1 - (y + .5) / C - .06) / .88; s = abs(u - .5) * 2       # as cell() in garden.py; s: from the rib to the edge
EDGE = [(.5, 0), (1, .55), (.82, .92), (.5, 1), (.18, .92), (0, .55)]                 # the outline of petal5() in garden.py
def cloud(q, qy=None): a = cv2.GaussianBlur(rng.normal(0, 1, (C, C)).astype(np.float32), (0, 0), q, sigmaY=qy or q); return (a - a.mean()) / a.std()
def within(pts):
    """How deep a point lies inside the outline, 1 = the side of a picture."""
    m = np.zeros((C, C), np.uint8); cv2.fillPoly(m, [np.int32([((.06 + .88 * a) * C, (.94 - .88 * b) * C) for a, b in pts])], 1); return cv2.distanceTransform(m, cv2.DIST_L2, 5) / (.88 * C)
DEEP = within(EDGE); mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
def veins(n, thin=10):
    fan = np.arctan2(u - .5, v + .30) * n * 5 + cloud(16) * .35; w = (.5 + .5 * np.cos(fan)) ** thin; return np.maximum(w, .55 * (.5 + .5 * np.cos(fan * 2.6 + 1)) ** thin) * step(.04, .3, v)
def petal(heel, body, lip, vein=.16, n=9):
    """Dark where it goes down into the flower, full in the middle, pale and thin along its edge."""
    w = veins(n); c = mix(A(*heel), A(*body), step(.05, .62, v + .04 * cloud(12))); c = mix(c, A(*lip), .55 * step(.55, 1.05, v + .04 * cloud(10)) * step(.75, .1, s)); c = c * (1 + .05 * cloud(14) - vein * w * step(1.1, .5, v))[..., None]
    c = mix(c, A(*lip) * 1.06, .80 * step(.045, .012, DEEP) * step(.25, .6, v)); return c, np.clip(.45 + .25 * step(.0, .12, DEEP) - .22 * w + .05 * cloud(9), 0, 1), .56 + .05 * cloud(8)
def heart(heel, body, lip, rings=6):
    """A rose from above: rings of petals wound into each other, every lip bright over the dark of the next."""
    r, a = np.hypot(u - .5, v - .5) * 2, np.arctan2(v - .5, u - .5); c = np.zeros((C, C, 3), np.float32) + A(*body); h = np.full((C, C), .1, np.float32); cl = cloud(10)
    for i in range(rings):
        k = 5 if i < 2 else 3; R = 1.22 - i * .19
        for j in range(k):
            m = (a - i * 1.15 - TAU * j / k + np.pi) % TAU - np.pi; half = TAU / k * .68; edge = R * (1 - .30 * (abs(m) / half) ** 2.6) + .012 * cl; d = (edge - r) / .19; on = (abs(m) < half) * step(-.02, .03, d)
            tone = mix(A(*heel), A(*body), step(1.0, .2, d) * .75 + .1); tone = mix(tone, A(*lip), step(.34, .10, d)) * (1 - .30 * step(.65, 1, abs(m) / half) - .10 * (.5 + .5 * np.cos(m * 34)) ** 6)[..., None]
            c = mix(c, tone, on); h = h * (1 - on) + on * (.2 + .13 * i - .25 * step(.2, 1, d))
    core = step(.10, .03, r); return mix(c, A(*heel) * .8, core), np.clip(h, 0, 1), .56 + .04 * cl
def flamed(ground, flame, heel):
    """A tulip: the flame runs up the rib in tongues and leaves the edge its ground colour."""
    t = cloud(4, 22); f = step(.16, .0, s * .5 - .20 * np.clip(np.sin(np.clip(v, 0, 1) * np.pi), 0, 1) ** .7 - .035 * t); c = mix(A(*ground), A(*flame), f); c = mix(A(*heel), c, step(.0, .28, v)); w = .5 + .5 * np.cos((u - .5) * 70 + t); c = c * (1 - .07 * w ** 3 + .04 * cloud(12))[..., None]
    c = mix(c, A(*ground) * 1.1, .7 * step(.04, .01, DEEP)); return c, .5 + .3 * step(0, .15, DEEP) - .08 * w, .44 + .04 * cloud(8)
def fall(ground, dark, white=(.93, .90, .80)):
    """The hanging petal of an iris: veins over a pale throat, a golden beard down its rib."""
    w = veins(11, 5); throat = step(.62, .25, v + s * .25); c = mix(A(*ground), A(*white), throat * .85); c = mix(c, A(*dark), w * (.35 + .55 * throat)); beard = step(.13, .05, s * .5 + .02 * cloud(3)) * step(.60, .42, v); c = mix(c, A(.95, .66, .10) * (1 + .15 * cloud(1.6))[..., None], beard)
    c = mix(c, A(*ground) * 1.35, .6 * step(.045, .012, DEEP)); return c, np.clip(.45 + .4 * beard - .2 * w, 0, 1), .55 + .2 * beard
def leaf(deep, light, rib, n=7, gloss=.62, edge=None):
    """A midrib, side veins that run up to the edge, the flesh swelling between them, a fine net in the flesh."""
    ph = v * n - s * 1.5; side = .5 + .5 * np.cos(ph * TAU); vein = np.maximum(side ** 22 * (1 - .55 * s), step(.06, .015, s)); net = abs(cloud(2.2)); t = np.clip(.42 + .16 * cloud(12) + .34 * (1 - side) - .10 * s, 0, 1)
    c = mix(mix(A(*deep), A(*light), t) * (1 - .10 * step(.35, .0, net))[..., None], A(*rib), .62 * vein); c = mix(c, A(*(edge or rib)), .5 * step(.75, 1.0, s)); return c, np.clip(.5 + .32 * (1 - side ** 3) - .45 * step(.09, .0, s), 0, 1), gloss + .05 * cloud(6) + .1 * vein
def blade(a=(.15, .28, .11), b=(.38, .54, .24)): w = .5 + .5 * np.cos(u * TAU * 11 + .3 * cloud(4, 60)); c = mix(A(*a), A(*b), np.clip(.30 + .35 * w + .30 * v, 0, 1)); c = mix(c, A(.60, .68, .36), .5 * step(.10, .0, s)); return c * (1 + .06 * cloud(3, 40))[..., None], .4 + .3 * w, .55 + 0 * w
def skin(body, blush, pore, gloss):
    p = step(1.0, 1.8, cloud(1.8)); t = step(-.4, 1.4, cloud(28)); return mix(A(*body), A(*blush), t) * (1 - pore * p)[..., None], .5 - .2 * p, gloss + .1 * p
def spike(deep, light, green):
    """A head of lavender: whorls of small florets with the green stem between."""
    row = v * 7; f = np.minimum(abs(((u * 5 + .5 * (np.floor(row) % 2)) % 1) - .5) * 2, 1); q = (row % 1 - .45) ** 2 * 5 + f ** 2; w = step(1.0, .25, q + .12 * cloud(2)); return mix(mix(A(*deep) * .85, A(*green), step(.8, 1.0, abs(row % 1 - .45) * 2)), mix(A(*deep), A(*light), step(.8, .1, q)), w), .2 + .6 * w, .85 - .1 * w
def tuft(deep, light, q=2.6): w = step(-1.2, 1.5, cloud(q)); return mix(A(*deep), A(*light), w), .2 + .6 * w, .9 - .1 * w
ROSES = [((.26, .010, .025), (.62, .030, .055), (.80, .14, .13)), ((.60, .15, .24), (.87, .38, .47), (.97, .70, .72)), ((.88, .62, .46), (.97, .88, .79), (1.0, .97, .92)), ((.72, .33, .04), (.94, .66, .13), (.99, .86, .42)), ((.34, .015, .16), (.68, .08, .34), (.88, .38, .58))]
CELLS = [petal(*c) for c in ROSES] + [heart(*c) for c in ROSES] + [
         petal((.20, .11, .42), (.40, .28, .70), (.62, .52, .88), .22, 12), fall((.30, .17, .60), (.15, .06, .36)), flamed((.96, .78, .34), (.72, .07, .06), (.55, .50, .14)), flamed((.97, .74, .14), (.90, .45, .05), (.50, .52, .12)), flamed((.96, .66, .42), (.86, .28, .20), (.72, .60, .22)),
         leaf((.09, .19, .07), (.22, .38, .14), (.42, .52, .25), 6), leaf((.20, .16, .07), (.36, .38, .14), (.52, .40, .20), 6, .55, (.45, .16, .10)), leaf((.15, .27, .07), (.31, .45, .13), (.46, .55, .24), 5), blade(), leaf((.07, .19, .05), (.19, .37, .10), (.42, .52, .20), 8, .58),
         skin((.90, .42, .05), (.95, .55, .09), .16, .46), spike((.46, .32, .70), (.78, .66, .96), (.30, .38, .22)), tuft((.10, .17, .05), (.27, .37, .12), 3.0), petal((.62, .55, .72), (.92, .88, .92), (.98, .96, .95), .14, 12), blade((.13, .24, .08), (.30, .44, .16))]
sheet, h, r = np.zeros((5 * C, 5 * C, 3), np.float32), np.zeros((5 * C, 5 * C), np.float32), np.zeros((5 * C, 5 * C), np.float32)
for i, (c, a, g) in enumerate(CELLS): q = np.s_[(4 - i // 5) * C:(5 - i // 5) * C, i % 5 * C:(i % 5 + 1) * C]; sheet[q], h[q], r[q] = c, a, g
sheet, h, r = (cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA) for a in (sheet, h, r))
save('garden_bloom', np.clip(sheet, 0, 1), np.clip(h, 0, 1), 2.2, np.clip(r, .3, .97), .12)
