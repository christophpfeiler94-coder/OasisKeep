"""Full PBR sets for the spearmaker (spearmaker.py): a court of river pebbles set on edge in clay, and a sheet of eight bands with what a
spear is made of, from the pole in its bark to the oiled shaft; and the fresh timber of the siege workshop (siegeworks.py). Worked from
scans of real surfaces in photos/ (Poly Haven, CC0: docs/asset-fidelity.md) with the steps and helpers of gen_stock.py and
gen_fletcher.py: colour, normals and a roughness sheet each. Runs by itself; python3 gen_spears.py [name ...] makes single ones."""
import os, sys
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__))
for f, end in (('gen_stock.py', '# ---- the yard'), ('gen_fletcher.py', '# ---- the wall')):
    src = open(os.path.join(D, f)).read(); src = src if f == 'gen_stock.py' else src[src.index('def join('):]; exec(compile(src[:src.index(end)], f, 'exec'))
ONLY = sys.argv[1:]; want = lambda n: not ONLY or n in ONLY
A = lambda *c: np.array(c, np.float32)
def cloud(rng, n, qx, qy=None):
    """Soft noise that repeats, stretched by qx and qy; mean 0, deviation 1."""
    f = np.fft.rfft2(rng.normal(0, 1, (n, n)).astype(np.float32)); y, x = np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]
    a = np.fft.irfft2(f * np.exp(-2 * np.pi ** 2 * ((x * qx) ** 2 + (y * (qy or qx)) ** 2)), (n, n)).astype(np.float32); return (a - a.mean()) / a.std()
def tint(a, dark, light, lo=.02, hi=.98):
    """A photograph's own light and dark, in two other colours."""
    l = lum(a); p, q = np.quantile(l, (lo, hi)); t = np.clip((l - p) / (q - p), 0, 1)[..., None]; return dark * (1 - t) + light * t
if want('pebble_court'):
    # cream, buff, grey and rust-brown stones as the river leaves them, polished by feet, in clay the colour of the desert
    rng = np.random.default_rng(5); a = fit(load('riverpebble')); h = fit(height('riverpebble')); h = (h - h.min()) / (h.max() - h.min()); stone = step(.30, .52, blur(h, 1.0)); l = lum(a)
    n, who = cv2.connectedComponents((np.tile(blur(h, 1.2), (3, 3)) > .50).astype(np.uint8)); _, near = cv2.distanceTransformWithLabels((who == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)       # which stone a texel belongs to, over the edge of the sheet as well
    of = np.zeros(near.max() + 1, np.int32); of[near[who > 0]] = who[who > 0]; who = of[near][N:2 * N, N:2 * N]
    kinds = np.stack([A(.80, .73, .60), A(.70, .61, .47), A(.62, .585, .53), A(.52, .50, .475), A(.60, .44, .33), A(.86, .82, .74)]); pick = rng.choice(6, n, p=(.26, .26, .20, .12, .09, .07)); own = kinds[pick] * rng.uniform(.88, 1.10, (n, 1)).astype(np.float32); own = blur(own[who].astype(np.float32), .8)
    vein = np.clip(l / np.maximum(blur(l, 9), .05), .6, 1.5)[..., None]; face = own * (.55 + .45 * vein); clay = (.50 + .30 * (l - .55))[..., None] * A(1.0, .83, .62)
    dust = np.clip(.12 + .12 * cloud(rng, N, 60), 0, .45)[..., None]; c = face * (1 - dust) + A(.76, .65, .50) * dust; c = clay * (1 - stone[..., None]) + c * stone[..., None]
    save('pebble_court', c, blur(h, 2.2), 5.0, (.50 + .42 * (1 - stone) + .22 * dust[..., 0]).astype(np.float32), .34, 4)
if want('new_timber'):
    # a beam a few days off the saw: straw yellow, knots, the long hollows of the adze across it
    rng = np.random.default_rng(9); a = even(fit(load('pineboard')), 150, .9); a = turn(a); l = lum(a); g_ = l - blur(l, 60); c = tint(a, A(.55, .37, .20), A(.93, .77, .53), .001, .80); c = c * .50 + A(.875, .705, .465) * (.80 + .20 * np.clip(l / l.mean(), .4, 1.4))[..., None] * .50
    adze = cloud(rng, N, 46, 16); adze = np.abs(adze) ** .6 * np.sign(adze); w = cloud(rng, N, 90, 160); c = c * (1 + .035 * adze + .04 * w)[..., None]
    save('new_timber', np.clip(c, 0, 1), np.clip(.5 + .16 * adze + 1.1 * (blur(l, .8) - blur(l, 10)), 0, 1), 4.6, np.clip(.74 - .5 * g_, .6, .9).astype(np.float32), .16, 4)
if want('spear_parts'):
    # v by eighths: a pole in its bark; under the drawknife; peeled; scorched where it was straightened over the coals; oiled; Indian cane
    # with its knots; horsehair, dyed with madder and black. Lines run along u, the shaft's length
    E = 1 / 8; rng = np.random.default_rng(3); W = 1400; K = 200; strand = lambda q, s=1.2: cv2.resize(cloud(rng, N, q, s)[:K * 2], (W, K))
    def along(name, k0, k1, w=260): p = turn(load(name)) if name != 'maple' else load(name); H_ = len(p); return flat(join(p[int(H_ * k0):int(H_ * k1)], w, (1,)), 170, .7)
    soft = lambda a, k: .5 + (rise(a, .8, 8) - .5) * k; size = lambda a: cv2.resize(a, (W, K), interpolation=cv2.INTER_AREA)
    bark = size(along('cherrybark', .36, .60)); bark = bark * A(1.12, 1.06, .97) * 1.12; pale = size(along('maple', .08, .34)); pale = np.clip(pale * A(.93, .84, .66), 0, 1); pale = pale * (1 + .035 * strand(60)[..., None])
    m = strand(120, 14) + .5 * strand(26, 7); left = step(.35, .55, m)[..., None]; bast = step(-.1, .25, m)[..., None]; drawn = pale * (1 - bast) + pale * A(.86, .74, .52) * bast; drawn = drawn * (1 - left) + bark * .95 * left
    burn = np.clip(.16 + .30 * strand(70, 60) + .10 * strand(20, 5), 0, .75)[..., None]; scorch = pale * A(.95, .88, .76) * (1 - burn) + A(.27, .15, .075) * burn
    oil = tint(size(flat(join(load('pineboard')[150:330], 260, (1,)), 170, .7)), A(.30, .145, .05), A(.70, .42, .185)) * (1 + .05 * strand(80)[..., None])
    p = turn(load('canes')); p = p / np.maximum(cv2.GaussianBlur(p.mean(1, keepdims=True), (0, 0), 1.5), .05) * p.mean((0, 1)); knot = (lambda l: np.clip((cv2.GaussianBlur(l, (0, 0), 25) - cv2.GaussianBlur(l, (0, 0), 2)) * 9, 0, 1))(lum(p).mean(0, keepdims=True).repeat(len(p), 0)); cane = size(p) * A(1.30, 1.22, .98) * 1.18; knot = size(knot)
    hair = np.clip(.56 + .13 * strand(300, 1.6) + .12 * strand(120, 5), .2, 1.1)[..., None]; red = A(.62, .085, .06) * hair + A(.16, .05, .03) * np.clip(hair - .62, 0, 1); dusk = A(.17, .125, .10) * hair + A(.13, .10, .08) * np.clip(hair - .6, 0, 1); hh = .5 + .4 * (np.clip(hair[..., 0], 0, 1) - .5)
    J = lambda a: join(np.dstack([a] * 3) if a.ndim == 2 else a, 200, (1,)); G = lambda a: J(a)[..., 0]
    c, h, r = bands([(J(bark), G(soft(bark, .9)), .86, E), (J(drawn), G(np.clip(soft(pale, .3) + .22 * left[..., 0], 0, 1)), G(.70 + .14 * left[..., 0]), E), (J(pale), G(soft(pale, .25)), .66, E), (J(scorch), G(soft(pale, .25)), .64, E),
                     (J(oil), G(soft(oil, .15)), .34, E), (J(cane), G(np.clip(.45 + .4 * knot, 0, 1)), .42, E), (J(red), G(hh), .50, E), (J(dusk), G(hh), .46, E)])
    save('spear_parts', np.clip(c, 0, 1), h.astype(np.float32), 5, r, .14, 3)
