"""Materials of the farm yards and the tea house, worked from CC0 photographs in photos/ (sources: docs/asset-fidelity.md): clay
render, limewash gone thin, dry thatch, trodden earth, fieldstone, old boards, striped awning linen, plane bark; and drawn here
thread by thread or stroke by stroke: kilim, blue-and-white china, thrown terracotta, plane leaf. Runs after gen_props.py."""
import os, math
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); rd = lambda *q: open(os.path.join(D, *q)).read()
G0 = {'__file__': os.path.join(D, '..', 'citadel', 'gen_textures.py')}; exec(rd('..', 'citadel', 'gen_textures.py').split('def block_field')[0], G0)      # only their tools, not their pictures
P = {'__file__': os.path.join(D, 'gen_props.py'), 'G0': G0}; exec(rd('gen_props.py').split('# ---- repeating surfaces')[0].replace("runpy.run_path(os.path.join(D, '..', 'citadel', 'gen_textures.py'))", 'G0'), P); globals().update({k: P[k] for k in 'N OUT blur load lum save join even soft rich tone relief photo'.split()})
C = lambda *c: np.array(c, np.float32); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mixc = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]; TAU = 2 * math.pi
_f = np.hypot(np.fft.fftfreq(1024)[:, None], np.fft.fftfreq(1024)[None]) * 1024; _n = [0]
def cloud(*f):
    """Soft tiling noise: f are cycles across the sheet, each weaker than the last."""
    _n[0] += 1; w = np.fft.fft2(np.random.default_rng(100 + _n[0]).normal(0, 1, (N, N))); g = 0
    for i, c in enumerate(f): a = np.fft.ifft2(w * np.exp(-((_f - c) / (.45 * c)) ** 2)).real; g = g + a / a.std() / (i + 1) ** .8
    return ((g - g.mean()) / g.std()).astype(np.float32)
flat = lambda a: a / blur(lum(a), 60)[..., None]                       # colour and detail about 1, no slow light
rng = np.random.default_rng(4); X, Y = np.meshgrid(np.arange(N, dtype=np.float32) / N, np.arange(N, dtype=np.float32) / N)
def lines(n, l, w, seed, bend=.5):
    """Chopped straw or scratches: n short strokes that wrap round the sheet."""
    r = np.random.default_rng(seed); a = np.zeros((N, N), np.float32)
    for _ in range(n):
        x, y, t, q = r.random() * N, r.random() * N, r.random() * TAU, l * r.uniform(.4, 1.2); p = np.array([[x + q * s * math.cos(t + bend * s), y + q * s * math.sin(t + bend * s)] for s in np.linspace(0, 1, 5)]); v = float(r.uniform(.5, 1))
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                e = p + (ox, oy)
                if e.max() > 0 and e.min(0).max() < N: cv2.polylines(a, [np.round(e * 16).astype(np.int32)], False, v, w, cv2.LINE_AA, 4)
    return a
# ---- clay render with chopped straw, rain streaks and patches where a new coat was laid on
a = flat(join(load('clay_plaster'))); s = lines(1500, 26, 1, 7); g = cloud(2, 5, 11); g2 = cloud(24, 60); crack = np.clip(1 - np.abs(cloud(5, 12, 30)) * 26, 0, 1) * step(.3, 1.2, cloud(3, 6))
c = mixc(C(.735, .59, .425), C(.655, .51, .355), step(-1.2, 2.0, g)) * (.35 + .65 * a) * (1 + .035 * g2)[..., None]; c = mixc(c, C(.86, .71, .46), s * .5); c *= (1 - .42 * crack)[..., None]
save('clay', c, .5 + relief(a, 1.2, 18) * .8 + .05 * s - .22 * crack + .03 * g2, 5)
# ---- limewash: chalky, thin at the edges of old patches, the clay coming through
b = flat(join(load('limewash'))); e = cloud(4, 9, 20, 45); bare = step(2.35, 2.55, e + .35 * (cloud(3, 5) > .4)); thin = step(.5, 1.9, e); w = tone(b, (1, 1, 1), .8)
c2 = C(.90, .845, .735) * (.45 + .55 * w) * (1 - .05 * step(-1, 1.5, cloud(2, 4)))[..., None]; c2 = mixc(c2, C(.80, .68, .52), thin * .45); c2 = mixc(c2, c * 1.02, bare); rim = np.clip(bare - blur(bare, 3), 0, 1)
save('limewash', c2 * (1 - .5 * rim)[..., None], .5 + relief(b, 1.1, 14) * .9 - .10 * blur(bare, 1.2), 5)
# ---- thatch: bleached palm leaf and reed, darker down in the bundle
a = even(join(load('thatch'))); l = lum(a); l = l / l.mean(); g = cloud(3, 7); f = step(.35, 1.7, l)
c = mixc(C(.34, .235, .135), C(.98, .79, .50), f) * (1 + .07 * g)[..., None]; c = mixc(c, C(.72, .61, .45) * (.5 + .5 * f)[..., None], step(.2, 2.2, cloud(3, 6)) * .3); save('thatch', c, .5 + relief(l[..., None].repeat(3, 2), .9, 16) * .45, 6)
# ---- trodden earth: dust, small stones, dung and chaff
a = even(join(load('earth'))); m = even(join(load('clods'))); g = cloud(3, 6, 14); k = step(.2, 1.5, g); s = lines(650, 20, 1, 19)
c = tone(a, (1.23, .98, .72), .6) * .93; r = tone(m, (1.23, .97, .70), .7) * 1.42; c = c * (1 - .55 * k[..., None]) + r * .55 * k[..., None]; c = mixc(c * (1 - .06 * g)[..., None], C(.86, .72, .44), s * .55); save('earth', soft(c), .5 + relief(a, 1.1, 14) * (1 - k) + relief(m, 1.1, 16) * k * .8 + .06 * s, 4.5)
# ---- fieldstone, bedded in clay
a = even(join(load('fieldstone'), 90), 200, .6); photo('fieldstone', soft(tone(a, (1.24, 1.0, .72), .62) * 1.72), 6, 1.2, 22)
# ---- old boards, silvered where the sun gets at them
a = even(join(load('boards'), 70), 160, .7); g = step(-.6, 1.3, cloud(2, 5)); c = mixc(tone(a, (1.34, .98, .68), .5) * 1.62, tone(a, (1.08, 1.0, .9), .9) * 1.8, g * .6); photo('boards', soft(c), 6, 1.0, 16)
# ---- awning: indigo and undyed stripes in one linen web, faded along the folds
a = flat(join(load('linen'), 90)); l = lum(a); g = cloud(2, 5); g2 = cloud(9, 25); n = 4; u = X * n % 1; wob = .0011 * np.sin(TAU * Y * 3) + .0005 * np.sin(TAU * Y * 17); u = (u + wob * n) % 1; blue = step(.035, .045, u) * (1 - step(.465, .475, u)); pin = (step(.53, .537, u) - step(.558, .565, u)) + (step(.935, .942, u) - step(.963, .97, u))
c = mixc(C(.86, .80, .67) * (1 - .05 * np.clip(g, 0, 2))[..., None], C(.175, .255, .40) * (1 + .18 * step(-.4, 1.6, g + .5 * g2))[..., None] + C(.05, .05, .045) * step(.2, 1.6, g2)[..., None], blue); c = mixc(c, C(.42, .27, .17), np.clip(pin, 0, 1) * .8)
c = mixc(c, C(.62, .52, .38), step(1.3, 3.0, cloud(2, 5, 11)) * .16); save('awning', c * (np.clip(.2 + .8 * l, .4, 1.4) ** 1.8)[..., None], .5 + (l - blur(l, 5)) * .7, 5)
# ---- plane bark: grey-brown plates fallen from cream and olive under-bark
a = even(join(load('planebark'))); l = lum(a) / lum(a).mean(); q = cloud(4, 8, 17, 36) + .8 * (l - 1); lay = step(.15, .32, q); lay2 = step(.95, 1.1, q)
c = mixc(C(.47, .41, .32), C(.62, .575, .43), lay); c = mixc(c, C(.735, .68, .52), lay2) * (.42 + .58 * l)[..., None]; edge = np.clip(np.abs(blur(lay, 1) - blur(lay, 5)) * 1.6, 0, 1) * .35; save('planebark', c * (1 - edge)[..., None], .5 + relief(a, 1, 14) * 1.2 - .13 * blur(lay, 1.5) - .1 * blur(lay2, 1.5), 5)
# ---- kilim: slit-woven bands of stepped medallions and hooks. 128 warps by 192 wefts a sheet, every pattern cell some threads wide
cw, ch = 128, 192; ink = dict(r=(.52, .10, .075), d=(.27, .05, .05), n=(.085, .115, .21), i=(.80, .71, .54), o=(.70, .36, .11), t=(.10, .30, .29), b=(.24, .14, .09)); K = np.zeros((ch, cw, 3), np.float32); put = lambda y, x, k: K.__setitem__((y % ch, x % cw), ink[k])
def field(y0, y1, k): K[y0:y1] = ink[k]
def comb(y, h, k0, k1, w=4): [put(y + j, x, k1 if ((x // w) % 2) ^ (j >= h // 2) else k0) for j in range(h) for x in range(cw)]
def medals(y0, h, n, cols):
    for j in range(h):
        for x in range(cw): w = cw // n; r = abs((x % w) - w / 2 + .5) / (w / 2) + abs(j // 3 * 3 + 1.5 - h / 2) / (h / 2); z = int(np.clip(r * len(cols), 0, len(cols) - 1)); put(y0 + j, x, cols[z] if not (z == len(cols) - 1 and (x // 4 + j // 6) % 7 == 0 and False) else 'i')
def hooks(y0, h, bg, fg, w=16):
    for j in range(h):
        for x in range(cw): t = x % w; k = j // 3; put(y0 + j, x, fg if (t // 2 == k) or (t // 2 == k + 2 and k > 2) or (k == h // 3 - 1 and 2 <= t < 9) else bg)
field(0, ch, 'r'); comb(0, 6, 'i', 'b'); field(6, 12, 'n'); hooks(12, 21, 'o', 'n'); field(33, 39, 'n'); comb(39, 6, 'b', 'i'); medals(45, 60, 4, ['i', 'n', 'o', 't', 'i', 'd', 'r', 'r']); comb(105, 6, 'i', 'b'); field(111, 117, 't'); hooks(117, 21, 'i', 'd', 16); field(138, 144, 't'); comb(144, 6, 'b', 'i'); medals(150, 42, 8, ['o', 'i', 'n', 'i', 'r', 'd'])
k = cv2.resize(K, (N, N), interpolation=cv2.INTER_NEAREST); weft = np.abs(np.sin(math.pi * Y * ch)); warp = np.abs(np.sin(math.pi * X * cw + (np.floor(Y * ch) % 2) * math.pi / 2)); th = weft ** .6 * (.62 + .38 * warp ** .8); ab = np.repeat(cloud(3, 9)[:: N // 64][:64], N // 64, 0); fuzz = blur(rng.normal(0, 1, (N, N)).astype(np.float32), .9); fuzz /= fuzz.std()
wear = step(.5, 2.0, cloud(3, 7, 15)); c = mixc(k * (1 + .10 * ab)[..., None], C(.60, .47, .34), wear * .22) * (.48 + .62 * th + .05 * fuzz)[..., None]; save('kilim', c * 1.12, .5 + .22 * th + .02 * fuzz, 4)
# ---- china: brushed cobalt on a milky glaze; from below: petal foot, vine with blossoms, key band and lip. u runs once round a small pot
SS = 2048; A = np.zeros((SS, SS), np.float32)
def stroke(p, w, v=1.0, close=False):
    p = np.asarray(p, np.float32)
    for ox in (-SS, 0, SS): cv2.polylines(A, [np.round((p + (ox, 0)) * 16).astype(np.int32)], close, v, w, cv2.LINE_AA, 4)
def fill(p, v=.55):
    p = np.asarray(p, np.float32)
    for ox in (-SS, 0, SS): T = np.zeros_like(A); cv2.fillPoly(T, [np.round((p + (ox, 0)) * 16).astype(np.int32)], v, cv2.LINE_AA, 4); np.maximum(A, T, out=A)
q = lambda f: SS * f; ys = lambda v: SS * (1 - v)
for v, w in ((.015, 26), (.05, 9), (.20, 8), (.225, 18), (.70, 18), (.725, 8), (.84, 8), (.865, 16), (.955, 9), (.985, 26)): stroke([(-50, ys(v)), (SS + 50, ys(v))], w, .92)
for i in range(16):
    x = q((i + .5) / 16); w = q(1 / 36); pet = [(x + w * math.sin(t) * (1 if t < math.pi else 1), ys(.06 + .125 * (1 - (1 - math.cos(t)) / 2) ** .8)) for t in np.linspace(0, TAU, 30)]; fill(pet, .38); stroke(pet, 8, .95, True); stroke([(x, ys(.07)), (x, ys(.15))], 7, .9)
vine = lambda t: (q(t), ys(.462 + .085 * math.sin(TAU * t * 2))); stroke([vine(t) for t in np.linspace(-.02, 1.02, 200)], 12, .9)
def blossom(x, y, r):
    for j in range(7):
        a = TAU * j / 7; o = [(x + r * (.58 * math.cos(a) + .40 * math.cos(t) * math.cos(a) - .26 * math.sin(t) * math.sin(a)), y + r * (.58 * math.sin(a) + .40 * math.cos(t) * math.sin(a) + .26 * math.sin(t) * math.cos(a))) for t in np.linspace(0, TAU, 22)]; fill(o, .5); stroke(o, 7, .95, True); stroke([(x + r * .4 * math.cos(a), y + r * .4 * math.sin(a)), (x + r * .8 * math.cos(a), y + r * .8 * math.sin(a))], 5, .9)
    for ox in (-SS, 0, SS): cv2.circle(A, (int(x + ox), int(y)), int(r * .2), .95, -1, cv2.LINE_AA)
for i in range(4): x, y = vine((i + .5) / 4 - .0); s = 1 if i % 2 else -1; blossom(x, y + s * 0, q(.062))
for i in range(28):
    t = (i + .3) / 28; x, y = vine(t); s = 1 if i % 2 else -1; L = q(.052); a = s * 1.15 + .3 * math.sin(i * 2.1); d = (math.cos(a), math.sin(a)); n_ = (-d[1], d[0]); o = [(x + d[0] * L * k + n_[0] * L * .22 * math.sin(math.pi * k) * g_, y + d[1] * L * k + n_[1] * L * .22 * math.sin(math.pi * k) * g_) for g_, r_ in ((1, np.linspace(0, 1, 9)), (-1, np.linspace(1, 0, 9))) for k in r_]; fill(o, .72); stroke([(x, y), (x + d[0] * L, y + d[1] * L)], 4, .95)
for i in range(20):
    x0 = q(i / 20); w = q(1 / 20); f = lambda a, b: (x0 + w * a, ys(.745 + .078 * b)); stroke([f(.05, .05), f(.05, .95), f(.8, .95), f(.8, .3), f(.35, .3), f(.35, .62), f(.58, .62)], 8, .92)
for i in range(24): x = q((i + .5) / 24); [cv2.circle(A, (int(x), int(ys(.91))), r, v, -1, cv2.LINE_AA) for r, v in ((22, .5), (9, .95))]
A = cv2.resize(A, (N, N), interpolation=cv2.INTER_AREA); g = cloud(6, 14, 40); A2 = np.clip(blur(A, 1.6) * .3 + A * .8, 0, 1) * (1 + .13 * g); glz = C(.89, .895, .86) * (1 + .015 * cloud(3, 8))[..., None]; crz = np.clip(1 - np.abs(cloud(14, 30)) * 34, 0, 1) * .10
save('china', mixc(glz, C(.075, .15, .43), np.clip(A2, 0, .96)) * (1 - crz)[..., None], .5 + .015 * blur(A, 1), 2)
# ---- terracotta: throwing rings, a pale bloom of salt, soot
a = flat(join(load('clay_plaster'))); ring = blur((rng.normal(0, 1, (N, 1)).astype(np.float32)).repeat(N, 1), 2.2); ring /= ring.std(); g = cloud(3, 8, 19); c = C(.64, .345, .20) * (.4 + .6 * a) * (1 + .045 * ring)[..., None]; c = mixc(c, C(.80, .62, .47), step(0, 2.6, g) * .38); c = mixc(c, C(.40, .22, .14), step(.4, 2.6, -g) * .34); save('terracotta', c, .5 + .035 * ring + relief(a, 1, 12) * .5, 4)
# ---- plane leaf: one leaf to the sheet, midrib up the middle, five main veins from the foot
def vein(x0, y0, a, l, w, d=0):
    p = [(x0, y0)]
    for i in range(8): a2 = a + .12 * math.sin(i * .9) * (1 if a < math.pi / 2 else -1); p.append((p[-1][0] + l / 8 * math.cos(a2), p[-1][1] - l / 8 * math.sin(a2)))
    cv2.polylines(R, [np.round(np.array(p) * 16).astype(np.int32)], False, 1.0 - .3 * d, max(1, w), cv2.LINE_AA, 4)
    if d < 2: [vein(*p[i], a + s * .72, l * (.42 - .035 * i), max(1, w // 2), d + 1) for i in range(1, 8) for s in (-1, 1)]
R = np.zeros((N, N), np.float32); [vein(N / 2, N * .985, math.pi / 2 + q_, N * l_, 9) for q_, l_ in ((0, .95), (.62, .78), (-.62, .78), (1.2, .6), (-1.2, .6))]
g = cloud(5, 12, 30); g2 = cloud(60, 140); c = mixc(C(.235, .37, .105), C(.36, .47, .15), step(-1, 1.6, g)) * (1 + .06 * g2)[..., None]; c = mixc(c, C(.55, .62, .29), np.clip(R, 0, 1) * .62); c = mixc(c, C(.58, .46, .18), step(1.5, 2.6, cloud(3, 8, 20)) * .6); save('leaf', c, .5 - .10 * blur(R, 2) + .03 * g2, 4)
# ---- cheese: a cream rind that kept the plait of the basket it drained in. apricots: halves drying side by side. dyes: four vats to the
# sheet (saffron, madder / indigo, lime), froth gathered at the rim
y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N; g = cloud(3, 9, 26); g2 = cloud(50, 120); w = np.sin(TAU * 9 * (x + y)) * np.sin(TAU * 9 * (x - y)); w = np.tanh(w * 1.6)
c = mixc(C(.93, .88, .74), C(.80, .66, .42), step(-.2, 2.4, g) * .7) * (1 + .055 * w + .03 * g2)[..., None]; c = mixc(c, C(.62, .47, .27), step(1.5, 2.8, cloud(6, 20)) * .5); save('cheese', c, .5 + .07 * w + .03 * g2, 4)
g = cloud(4, 12); c = mixc(C(.86, .46, .13), C(.66, .24, .07), step(-1, 1.6, g)); c = mixc(c, C(.95, .66, .30), step(.6, 2.2, cloud(9, 26)) * .6) * (1 + .06 * g2)[..., None]; save('apricot', c, .5 + .05 * cloud(20, 60), 4)
X, Y = (x * 2) % 1 - .5, (y * 2) % 1 - .5; r = np.hypot(X, Y) * 2; q = (y >= .5) * 2 + (x >= .5); g = cloud(4, 10, 30); s = np.sin(24 * r + 2.2 * cloud(2, 5)); fr = np.clip(step(.80, .97, r + .045 * g) + step(1.5, 2.3, cloud(9, 22)) * .55, 0, 1) * step(-.9, .6, cloud(60, 140))
D4 = np.array([(.76, .45, .06), (.50, .07, .045), (.045, .10, .30), (.80, .78, .68)], np.float32)[q.astype(int)]; c = D4 * (1 + .10 * g + .05 * s)[..., None]; c = mixc(c, np.clip(D4 * .55 + .42, 0, 1), fr * .75); save('dyes', c, .5 + .015 * s + .05 * fr, 2)
# ---- crust: one loaf from above, pricked and stamped, flour in the cuts. dates: glossy skin, wrinkled. fish: one fish from the side
x, y = np.meshgrid(np.arange(N, dtype=np.float32) / N, np.arange(N, dtype=np.float32) / N)
g = cloud(4, 11, 30); X, Y = x - .5, y - .5; r = np.hypot(X, Y) * 2; a = np.arctan2(Y, X); c = mixc(C(.86, .62, .33), C(.55, .29, .10), step(-1.2, 1.7, g + 1.3 * r)); c = mixc(c, C(.30, .14, .06), step(1.2, 2.4, cloud(7, 18)) * step(.2, .9, r) * .7)
rg = lambda q, w: np.exp(-((r - q) / w) ** 2); st = np.clip(rg(.62, .02) + rg(.30, .018) + np.exp(-(np.sin(4 * a) * r / .05) ** 2) * (r < .6) * (r > .32), 0, 1); dots = np.clip(1.6 - np.hypot((x * 14) % 1 - .5, (y * 14) % 1 - .5) * 9, 0, 1) * (r < .58)
c = mixc(c, C(.93, .82, .62), st * .55); c = c * (1 - .45 * dots)[..., None]; s = step(.8, 2.2, cloud(30, 70)) * (r < .9); c = mixc(c, C(.95, .90, .78), s * .7); save('crust', c, .5 - .08 * st - .10 * dots + .03 * g, 4)
g = cloud(3, 9); w = cloud(16, 40); c = mixc(C(.20, .065, .03), C(.44, .17, .06), step(-1.2, 1.6, g + .5 * w)); c = mixc(c, C(.62, .34, .14), step(1.4, 2.6, cloud(12, 30)) * .5); save('dates', c, .5 + .08 * w, 5)
b_ = np.clip(1 - (y - .18) / .62, 0, 1); c = mixc(C(.80, .82, .80), C(.24, .31, .33), step(.42, .72, b_)); c = mixc(c, C(.72, .62, .40), np.exp(-((b_ - .50) / .05) ** 2) * .5); sx, sy = x * 34, y * 20; sx = sx + .5 * (np.floor(sy) % 2); q = np.hypot((sx % 1) - .2, (sy % 1) - .5); sc = np.exp(-((q - .55) / .10) ** 2) * (x > .24) * (x < .82)
c = c * (1 - .30 * sc)[..., None] * (1 + .04 * cloud(8, 30))[..., None]; e = np.hypot((x - .115) * 1.0, (y - .40) * .42); c = mixc(c, C(.86, .76, .42), (e < .024) * 1.0); c = mixc(c, C(.02, .02, .02), (e < .014) * 1.0); gill = np.exp(-(((x - .225) - .10 * (.5 - (y - .5) ** 2 * 3)) / .008) ** 2) * (np.abs(y - .5) < .3); c = c * (1 - .55 * gill)[..., None]; fin = (x > .84); c = mixc(c, C(.42, .40, .36) * (1 + .25 * np.sin(y * 150))[..., None], fin * .8)
save('fish', c, .5 - .06 * sc - .08 * gill, 4)
# ---- hewn: one dressed stone, no joints: chisel strokes, pits, a little ochre. sheaf: cut wheat straw, side by side. ingot: iron as it leaves the hearth
g = cloud(2, 5); w = cloud(20, 60); m = cloud(70, 160); th = .6 + .5 * cloud(1.5, 3); u = x * np.cos(.55) + y * np.sin(.55); strokes = np.sin((2 * np.pi) * (x * 9 + y * 21) + 2.2 * cloud(5, 12)) * np.clip(cloud(4, 10), 0, 1.6)
c = mixc(C(.60, .50, .37), C(.84, .75, .60), step(-1.6, 1.6, g + .5 * w)); c = mixc(c, C(.66, .47, .28), step(.9, 2.2, cloud(3, 8)) * .55); pit = step(1.7, 2.6, cloud(45, 110)); c = c * (1 + .045 * m + .05 * strokes)[..., None] * (1 - .38 * pit)[..., None]; save('hewn', c, .5 + .05 * w + .05 * strokes + .025 * m - .16 * pit, 5)
rs = np.random.default_rng(4); K = 46; col = np.floor(x * K + .35 * np.sin((2 * np.pi) * y + 3 * np.floor(x * 5)) * 0).astype(int) % K; f_ = (x * K) % 1; rr = rs.random(K); r2 = rs.random(K); body = np.sqrt(np.clip(1 - (2 * f_ - 1) ** 2, 0, 1)); node = np.exp(-(((y * 2 + r2[col]) % 1 - .5) / .012) ** 2)
c = mixc(C(.62, .43, .16), C(.96, .77, .38), rr[col]); c = mixc(c, C(.70, .66, .34), (r2[col] > .86) * .5); c = c * (.52 + .5 * body)[..., None] * (1 + .06 * cloud(4, 60))[..., None]; c = mixc(c, C(.42, .27, .10), node * .7); save('sheaf', c, .3 + .4 * body * (.6 + .4 * r2[col]), 6)
g = cloud(3, 8); w = cloud(18, 50); c = mixc(C(.27, .255, .24), C(.40, .38, .355), step(-1.6, 1.6, .5 * w + .9 * g)); ru = step(.35, 1.5, g + .5 * cloud(10, 26)); c = mixc(c, C(.36, .20, .11), ru * .6); save('ingot', c, .5 + .10 * w - .06 * ru, 4)
print('yards')
