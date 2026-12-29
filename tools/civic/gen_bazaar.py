"""Two PBR sets for the market (market.py), drawn in code. `bazaar_awning`: striped linen, the stripes along v, u repeats; upper half
madder and cream, lower half saffron and turquoise, both faded, darned and dusty. `bazaar_wares`: 5 x 5 pictures of what is for sale (WARES
in market.py names them in this order, from the lower left): five silks and prints of the weaver, three glazed plates of Rishtan and two block
prints, skins and cut faces of fruit, heaps of nuts, chilli and tea, the end of a bolt of cloth. Helpers of gen_stock.py. Runs by itself."""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read(); exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
rng = np.random.default_rng(41); A = lambda *c: np.array(c, np.float32); TAU = 2 * np.pi; mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
def noise(n, q, qy=None): a = cv2.GaussianBlur(np.tile(rng.normal(0, 1, (n, n)).astype(np.float32), (3, 3)), (0, 0), q, sigmaY=qy or q)[n:2 * n, n:2 * n]; return (a - a.mean()) / a.std()
# ---------------------------------------------------------------- the awnings
y, x = np.mgrid[0:N, 0:N].astype(np.float32); u, v = (x + .5) / N, 1 - (y + .5) / N
def stripes(ground, dye, line, n=4):
    t = (u * n) % 1 + .006 * noise(N, 5, 60); wide = step(.24, .255, t) * step(.76, .745, t); thin = step(.115, .125, t) * step(.165, .155, t) + step(.835, .845, t) * step(.885, .875, t)
    c = mix(np.ones((N, N, 3), np.float32) * A(*ground), A(*dye), wide); return mix(c, A(*line), np.clip(thin, 0, 1) * .9)
top = stripes((.90, .84, .70), (.60, .13, .09), (.66, .20, .13)); low = stripes((.93, .72, .28), (.10, .44, .46), (.86, .42, .14)); c = np.where((v > .5)[..., None], top, low)
bleach = .5 + .5 * np.tanh(noise(N, 60)); c = mix(c, lum(c)[..., None] * .35 + A(.90, .80, .64) * .65, .10 + .20 * bleach)      # the sun has been at them for years
warp, weft = np.sin(x * TAU / 4), np.sin(y * TAU / 4); slub = noise(N, 1.0, 26) * .6 + noise(N, 24, 1.0) * .8; c = c * (1 + .045 * warp * weft + .035 * slub + .03 * noise(N, 30))[..., None]; h = .5 + .10 * warp * weft + .06 * slub
for i in range(26):                                                    # darns: small patches of other thread
    px, py, w, l = rng.integers(20, N - 40), rng.integers(20, N - 40), rng.integers(8, 20), rng.integers(4, 9); q = np.s_[py:py + l, px:px + w]; c[q] = c[q] * .72 + A(.80, .70, .52) * .28 * (1 + .25 * np.sign(np.sin(np.arange(w) * TAU / 4)))[None, :, None]; h[q] += .12
c = mix(c, A(.62, .47, .30), .16 * step(.6, 2.2, noise(N, 26)))
save('bazaar_awning', np.clip(c, 0, 1), np.clip(h, 0, 1), 1.0, (.90, .97), .10)
# ---------------------------------------------------------------- the wares
S = 5; C = 410; y, x = np.mgrid[0:C, 0:C].astype(np.float32); u, v = ((x + .5) / C - .06) / .88, (1 - (y + .5) / C - .06) / .88; r, a = np.hypot(u - .5, v - .5) * 2, np.arctan2(v - .5, u - .5); full = np.ones((C, C, 3), np.float32)
cloud = lambda q, qy=None: noise(C, q, qy); weave = np.sin(x * TAU / 6) * np.sin(y * TAU / 6); soft = lambda d, w=.02: step(w, -w, d)      # soft: 1 inside a shape whose distance is d
def woven(c, sheen=.55): return c * (1 + .05 * weave + .03 * cloud(1, 14) + .04 * cloud(40))[..., None], .5 + .12 * weave, sheen + .06 * cloud(9)
def ikat(g, a1, a2, a3):
    """Silk whose warp was dyed before it was woven: every edge runs out in flames."""
    j = .055 * cloud(1.6, 34) + .02 * cloud(5, 50); p = (v * 2 + j) % 1 - .5; q = abs((u * 2) % 1 - .5) * 2; c = full * A(*g); d = np.hypot(q * .55, p * 1.1); c = mix(c, A(*a1), soft(d - .50)); c = mix(c, A(.94, .90, .78), soft(d - .37)); c = mix(c, A(*a2), soft(d - .30)); c = mix(c, A(*a3), soft(d - .13)); e = np.hypot((1 - q) * .6, (abs(p) - .5) * 1.2); return woven(mix(mix(c, A(.94, .90, .78), soft(e - .20)), A(*a3), soft(e - .14)), .42)
def brocade(g, gold, n=4):
    p, q = (u * n) % 1 - .5, (v * n + .5 * (np.floor(u * n) % 2)) % 1 - .5; R, t = np.hypot(p, q), np.arctan2(q, p); f = np.maximum(soft(R - .20 - .09 * np.cos(6 * t)), soft(abs(R - .40) - .022)) * (1 - soft(R - .07)); m, _, _ = woven(mix(full * A(*g), A(*gold) * (1 + .18 * weave)[..., None], f)); return m, .45 + .3 * f + .08 * weave, .52 - .18 * f
def suzani():
    c = full * A(.91, .85, .70); h = np.zeros((C, C), np.float32)
    for cx, cy, R in ((.5, .5, .30), (0, 0, .24), (1, 0, .24), (0, 1, .24), (1, 1, .24)):
        d, t = np.hypot(u - cx, v - cy), np.arctan2(v - cy, u - cx); w = .012 * np.cos(14 * t)
        for k, col in ((1.0, (.62, .09, .10)), (.76, (.93, .80, .55)), (.64, (.70, .13, .12)), (.40, (.10, .17, .33)), (.22, (.86, .52, .16))): m = soft(d - R * k - w * k, .008); c = mix(c, A(*col), m); h = np.maximum(h, m * .4)
    for k in range(4): t = TAU * (k + .5) / 4 + TAU / 8; cx, cy = .5 + .40 * np.cos(t), .5 + .40 * np.sin(t); m = soft(np.hypot(u - cx, v - cy) - .07 - .02 * np.cos(5 * np.arctan2(v - cy, u - cx)), .008); c = mix(c, A(.20, .34, .24), m); h = np.maximum(h, m * .4)
    s = .5 + .5 * np.sin((u + v) * 260); return c * (1 - .09 * s * (h > .1) + .03 * weave)[..., None], .4 + h * (.6 + .4 * s), .8 - .2 * h
def ribbons():
    L = [(.50, .07, .16), (.92, .74, .30), (.12, .36, .40), (.93, .88, .76), (.42, .14, .38), (.88, .44, .16), (.14, .20, .42)]; k = np.floor(u * 21 + .02 * cloud(4, 60)).astype(int) % 7; return woven(np.array(L, np.float32)[k], .40)
def printed(g, b, w=(.92, .86, .74)):
    n = 4; p, q = (u * n) % 1 - .5, (v * n) % 1 - .5; R, t = np.hypot(p, q), np.arctan2(q, p); c = full * A(*g); c = mix(c, A(*w), soft(abs(R - .43 - .03 * np.cos(8 * t)) - .018)); c = mix(c, A(*b), soft(R - .33 - .05 * np.cos(8 * t))); c = mix(c, A(*w), soft(R - .20 - .05 * np.cos(8 * t))); c = mix(c, A(*g), soft(R - .12)); e = np.hypot(abs(p) - .5, abs(q) - .5); c = mix(c, A(*w), soft(e - .09) * (1 - soft(e - .05))); return woven(c * (1 + .06 * cloud(3))[..., None], .88)
def plate(deep, mid, line, n=8):
    """White slip under a clear glaze, painted from the rim inward."""
    j = .008 * cloud(12); R = r + j; c = full * A(.93, .91, .84); petal = lambda k, o, R0, w: soft(abs(R - R0) - w * np.clip(np.cos(k * (a + o) / 2) ** 2, 0, 1) ** .7, .025)
    c = mix(c, A(*deep), soft(abs(R - .93) - .045)); c = mix(c, A(*mid), petal(n * 2, 0, .76, .10)); c = mix(c, A(*deep), petal(n * 2, np.pi / n / 2, .76, .045)); c = mix(c, A(*line), soft(abs(R - .62) - .016)); c = mix(c, A(*mid), petal(n, 0, .40, .18)); c = mix(c, A(*deep), petal(n, 0, .40, .09)); c = mix(c, A(*line), soft(R - .17)); c = mix(c, A(.94, .92, .84), soft(R - .11)); c = mix(c, A(*deep), soft(R - .06))
    return c * (1 + .035 * cloud(20))[..., None], .5 + .03 * cloud(8), .14 + .04 * abs(cloud(14))
def rind(): t = (u * 5 + .05 * cloud(7, 14) + .03 * cloud(3)) % 1; w = step(.5, .22, abs(t - .5) * 2 + .22 * cloud(4, 9) * .5); c = mix(full * A(.44, .58, .25), A(.08, .20, .08), w); return c * (1 + .06 * cloud(3))[..., None], .5 + .05 * cloud(10), .34 + .05 * cloud(9)
def melon():
    R = r + .012 * cloud(9); c = mix(full * A(.86, .13, .13), A(.95, .33, .27), step(.1, .8, r) * .6 + .12 * cloud(5)); c = mix(c, A(.90, .90, .74), step(.80, .87, R)); c = mix(c, A(.16, .34, .13), step(.93, .97, R)); h = .5 + .12 * cloud(3)
    for i in range(46): t = i * 2.39996; q = .30 + .38 * rng.random(); d = np.hypot((u - .5 - q / 2 * np.cos(t)) * np.cos(t) + (v - .5 - q / 2 * np.sin(t)) * np.sin(t), 1.9 * (-(u - .5 - q / 2 * np.cos(t)) * np.sin(t) + (v - .5 - q / 2 * np.sin(t)) * np.cos(t))); m = soft(d - .020, .006); c = mix(c, A(.07, .04, .03), m); h += .3 * m
    return c, np.clip(h, 0, 1), .30 + .08 * abs(cloud(3))
def netted(): n = abs(cloud(5)); m = abs(cloud(8, 12)); w = np.maximum(step(.16, .05, n), step(.12, .03, m)); c = mix(full * A(.90, .66, .18) * (1 + .08 * cloud(30))[..., None], A(.84, .76, .54), w * .8); return c, .4 + .4 * w, .72 + .1 * w
def skin(a1, a2, gloss, spots=.10, big=26, sp=(.4, .3, .2)): t = step(-1.0, 1.2, cloud(big) + (v - .5) * 1.0); c = mix(full * A(*a1), A(*a2), t); return mix(c, A(*sp), spots * step(1.2, 2.0, cloud(2.2)) * 5 * .5), .5 + .10 * cloud(2.5), gloss + .05 * cloud(8)
def grains(n, cols, size, long=1.0, seed=1, bg=(.10, .06, .04), glint=.25, rough=.6):
    """A heap seen from close by: n grains thrown one over the other, each lit along its back."""
    q = np.random.default_rng(seed); c = np.zeros((C, C, 3), np.float32) + A(*bg); h = np.zeros((C, C), np.float32)
    for i in range(n):
        px, py, t = q.uniform(-8, C + 8), q.uniform(-8, C + 8), q.uniform(0, np.pi); s = size * q.uniform(.8, 1.2); m = int(s * max(1, long)) + 3; x0, x1, y0, y1 = max(0, int(px) - m), min(C, int(px) + m), max(0, int(py) - m), min(C, int(py) + m)
        if x1 <= x0 or y1 <= y0: continue
        X, Y = x[y0:y1, x0:x1] - px, y[y0:y1, x0:x1] - py; e = np.hypot((X * np.cos(t) + Y * np.sin(t)) / long, -X * np.sin(t) + Y * np.cos(t)) / s; k = step(1.0, .82, e); d = np.clip(1 - e * e, 0, 1) ** .5; col = A(*cols[q.integers(len(cols))]) * q.uniform(.86, 1.12); w = np.s_[y0:y1, x0:x1]
        c[w] = mix(c[w], col * (.55 + .5 * d)[..., None] + glint * (d ** 8 * .3)[..., None], k); h[w] = h[w] * (1 - k) + k * (.25 + .5 * d + .25 * i / n)
    return c, h, rough + .05 * cloud(8)
def arils(): c, h, g = grains(1500, [(.62, .03, .07), (.74, .06, .10), (.50, .02, .05)], 13, 1.3, 5, (.30, .02, .04), .6, .22); w = np.maximum(step(.06, .02, abs(np.sin(a * 2.5 + .3 * cloud(20))) * r * .5), step(.80, .88, r + .02 * cloud(9))); return mix(mix(c, A(.93, .84, .62), w), A(.62, .16, .10), step(.93, .97, r)), h * (1 - .5 * w), g + .3 * w
def bolt(): s = .5 + .5 * np.sin((r * 13 + a / TAU + .12 * cloud(14)) * TAU); c = full * A(.90, .84, .70) * (.58 + .42 * s)[..., None]; return mix(c, A(.30, .19, .11), soft(r - .16)), .3 + .5 * s, .9 + 0 * s
CELLS = [ikat((.64, .07, .11), (.93, .72, .22), (.10, .18, .42), (.70, .09, .12)), ikat((.13, .22, .48), (.16, .50, .50), (.72, .12, .15), (.94, .75, .28)), brocade((.05, .24, .20), (.80, .61, .24)), suzani(), ribbons(),
         plate((.06, .13, .42), (.18, .42, .66), (.07, .16, .44)), plate((.03, .33, .38), (.16, .60, .60), (.30, .17, .10), 6), plate((.38, .19, .09), (.44, .56, .22), (.55, .29, .10), 10), printed((.10, .16, .36), (.20, .34, .56)), printed((.56, .10, .09), (.12, .15, .30)),
         rind(), melon(), netted(), skin((.60, .08, .08), (.86, .38, .20), .42, .10, 34, (.45, .10, .06)), arils(),
         skin((.93, .74, .12), (.97, .84, .28), .46, .05, 30, (.86, .64, .10)), skin((.12, .04, .13), (.20, .07, .19), .20, .03, 30, (.3, .16, .26)), skin((.20, .08, .18), (.40, .22, .28), .60, .12, 22, (.55, .42, .44)), skin((.55, .63, .22), (.74, .78, .38), .26, .06, 20, (.80, .80, .55)), skin((.13, .06, .16), (.28, .14, .28), .34, .10, 20, (.45, .40, .52)),
         grains(1100, [(.80, .68, .46), (.74, .60, .38), (.84, .74, .54), (.48, .54, .22)], 15, 1.5, 6), grains(950, [(.60, .35, .17), (.68, .42, .22), (.54, .30, .14)], 16, 1.7, 7, rough=.75), grains(620, [(.64, .05, .03), (.74, .09, .04), (.50, .03, .03)], 11, 4.2, 8, (.20, .02, .01), .7, .30), grains(2600, [(.20, .24, .11), (.28, .32, .14), (.15, .17, .09), (.34, .32, .17)], 5, 3.4, 9, (.07, .08, .04), .1, .9), bolt()]
sheet, h, g = np.zeros((S * C, S * C, 3), np.float32), np.zeros((S * C, S * C), np.float32), np.zeros((S * C, S * C), np.float32)
for i, (c, a_, k) in enumerate(CELLS): q = np.s_[(S - 1 - i // S) * C:(S - i // S) * C, i % S * C:(i % S + 1) * C]; sheet[q], h[q], g[q] = c, a_, k
sheet, h, g = (cv2.resize(a_, (N, N), interpolation=cv2.INTER_AREA) for a_ in (sheet, h, g))
save('bazaar_wares', np.clip(sheet, 0, 1), np.clip(h, 0, 1), 2.0, np.clip(g, .12, .97), .10)
