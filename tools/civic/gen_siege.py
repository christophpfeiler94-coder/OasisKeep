"""Full PBR sets for the siege workshop (siegeworks.py): the trodden gravel of its yard under axe chips and sawdust, and the drawing
floor on its roof: white gypsum with a throwing engine set out on it full size, with compass, straightedge and a snapped cord, as
masters did on such floors. Yard and gypsum are worked from photos/ (Poly Haven, CC0, and the wall of the fletcher) with the steps and
helpers of gen_stock.py and gen_fletcher.py; the drawing is made here, line by line. The fresh timber is gen_spears.py's new_timber.
Runs by itself; python3 gen_siege.py [name ...] makes single ones."""
import os, sys, math
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_spears.py')).read()
exec(compile(src[:src.index("if want('pebble_court')")], 'gen_spears.py', 'exec'))
if want('siege_yard'):
    rng = np.random.default_rng(17); a = even(fit(load('yardgravel')), 120, .8); h = fit(height('yardgravel')); h = (h - h.min()) / (h.max() - h.min()); l = lum(a)
    c = rich(a, .55) * (.60 / l.mean()); c = c * A(1.0, .955, .86); c = c * (1 + .05 * cloud(rng, N, 70))[..., None]
    saw = np.clip(.10 + .24 * cloud(rng, N, 55) + .16 * cloud(rng, N, 12), 0, .62); saw = (saw * (.75 + .25 * step(-.6, .5, cloud(rng, N, 1.2))))[..., None]; c = c * (1 - saw) + A(.83, .69, .47) * (.94 + .08 * cloud(rng, N, 1.0))[..., None] * saw
    chip, up = np.zeros((N, N, 4), np.float32), np.zeros((N, N), np.float32)                                                                       # what the axe and the adze throw: flat slivers, thicker at one end
    for i in range(2600):
        x, y, t = rng.uniform(0, N), rng.uniform(0, N), rng.uniform(0, math.pi); near = cv2.getRectSubPix(saw[..., 0].astype(np.float32), (1, 1), (float(x), float(y)))[0, 0]
        if rng.random() > .25 + 1.6 * near: continue
        L = 3 + 17 * rng.random() ** 2.6 * (1.4 if i % 19 == 0 else 1); w = min(L * .7, rng.uniform(1.4, 4.6)); d, s = np.array([math.cos(t), math.sin(t)]), np.array([-math.sin(t), math.cos(t)]); k = rng.uniform(.3, 1); col = A(.90, .75, .51) * rng.uniform(.72, 1.06) * (A(1, .93, .82) if i % 5 == 0 else 1)
        q = np.array([d * L + s * w * k * .5, d * L * .8 + s * w, -d * L + s * w * .8, -d * L * .9 - s * w, d * L * .9 - s * w * k])
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                p = q + (x + ox, y + oy)
                if p.max() < -30 or p.min() > N + 30: continue
                p = np.round(p * 16).astype(np.int32); cv2.fillPoly(chip, [p], (*map(float, col), 1.0), cv2.LINE_AA, 4); cv2.fillPoly(up, [p], float(rng.uniform(.5, 1)), cv2.LINE_AA, 4)
    k = chip[..., 3:]; under = np.clip(np.roll(blur(up, 2.2), (3, 3), (0, 1)) - up, 0, 1)[..., None]; c = c * (1 - .45 * under); c = c * (1 - k) + chip[..., :3] * (.92 + .10 * cloud(rng, N, 5, 1.2))[..., None] * k
    save('siege_yard', c, np.clip(.62 * blur(h, 1.2) + .30 * blur(up, 1.3) + .04 * cloud(rng, N, 40), 0, 1), 4.2, np.clip(.92 - .16 * k[..., 0], .7, .96).astype(np.float32), .30, 4)
if want('plan_floor'):
    # the whole sheet is one floor. Drawn at twice the size, then taken down with its plaster
    S = 2 * N; rng = np.random.default_rng(23); ink, red, cut = (np.zeros((S, S), np.float32) for _ in range(3)); pt = lambda x, y: (int(round(x * S * 16)), int(round((1 - y) * S * 16)))
    BOLD = 1.75                                                        # drawn with a brush, to be read from the ground
    def line(m, a, b_, w=3.0, k=1.0): cv2.line(m, pt(*a), pt(*b_), k, max(1, int(round(w * BOLD))), cv2.LINE_AA, 4)
    def ring(m, c, r, w=3.0, a0=0, a1=360, k=1.0): cv2.ellipse(m, pt(*c), (int(r * S * 16), int(r * S * 16)), 0, -a1, -a0, k, max(1, int(round(w * BOLD))), cv2.LINE_AA, 4)
    def dash(m, a, b_, w=3.0, n=24): [line(m, tuple(np.array(a) + (np.array(b_) - a) * (i / n)), tuple(np.array(a) + (np.array(b_) - a) * ((i + .55) / n)), w) for i in range(n)]
    def baulk(m, a, b_, t, w=5.0, pegs=()):
        """A timber between two points, drawn as two edges and its ends."""
        a, b_ = np.array(a), np.array(b_); d = (b_ - a) / np.linalg.norm(b_ - a); s = np.array([-d[1], d[0]]) * t / 2; [line(m, tuple(p), tuple(q), w) for p, q in ((a + s, b_ + s), (a - s, b_ - s), (a + s, a - s), (b_ + s, b_ - s))]; [ring(m, tuple(a + (b_ - a) * k), t * .16, 3) for k in pegs]
    for r in (.03, .97): line(ink, (.03, r), (.97, r), 9); line(ink, (r, .03), (r, .97), 9); q = r + (.012 if r < .5 else -.012); line(red, (.042, q), (.958, q), 4); line(red, (q, .042), (q, .958), 4)
    for i in range(1, 12): line(cut, (.05 + .075 * i, .05), (.05 + .075 * i, .95), 2, .5); line(cut, (.05, .05 + .075 * i), (.95, .05 + .075 * i), 2, .5)
    # the engine from the side, beam drawn down, and the ghost of the beam as it lets fly
    AX = np.array([.44, .60]); G_ = .30; ang = math.radians(-34); d = np.array([-math.cos(ang), math.sin(ang)]); tip, tail = AX + d * .37, AX - d * .115
    baulk(ink, (.10, G_), (.80, G_), .030, 7, (.05, .2, .5, .8, .95)); [baulk(ink, (x, G_ + .015), tuple(AX + np.array([s * .012, -.004])), .026, 7, (.12, .88)) for x, s in ((.20, -1), (.68, 1))]; baulk(ink, (.44, G_ + .015), tuple(AX - (0, .03)), .022, 6); baulk(ink, (.265, .425), (.615, .425), .020, 6, (.06, .5, .94)); [baulk(ink, a, c, .014, 5) for a, c in (((.30, G_ + .015), (.44, .415)), ((.58, G_ + .015), (.44, .415)))]
    baulk(ink, tuple(tail), tuple(tip), .026, 8, (.05, .24)); [ring(ink, tuple(AX), r, 6) for r in (.012, .022)]; [line(ink, tuple(AX + d * k + np.array([d[1], -d[0]]) * .017), tuple(AX + d * (k + .012) - np.array([d[1], -d[0]]) * .017), 5) for k in np.linspace(.05, .33, 9)]
    box_ = np.array([(-.055, -.02), (.055, -.02), (.068, -.115), (.03, -.135), (-.03, -.135), (-.068, -.115)]) + tail; [line(ink, tuple(box_[i]), tuple(box_[(i + 1) % 6]), 8) for i in range(6)]; [line(ink, tuple(tail + (-.062 + .0 * i, -.045 - .025 * i)), tuple(tail + (.062, -.045 - .025 * i)), 4) for i in range(3)]; [line(ink, tuple(tail), tuple(tail + (s * .055, -.02)), 6) for s in (-1, 1)]
    ball = np.array([.33, G_ + .036]); line(ink, tuple(tip), tuple(ball), 4); line(ink, tuple(tip), tuple(ball + (.03, 0)), 4); ring(ink, tuple(ball + (.016, .0)), .017, 7)
    ring(red, tuple(AX), .37, 4, 24, 222); ring(red, tuple(AX), .115, 4, -60, 120); dash(red, tuple(AX), tuple(AX + np.array([math.cos(math.radians(98)), math.sin(math.radians(98))]) * .37), 5, 22); [ring(red, tuple(AX + np.array([math.cos(math.radians(t)), math.sin(math.radians(t))]) * .37), .008, 5) for t in range(40, 220, 15)]
    line(red, (.44, .10), (.44, .985 - .03), 3, .8); line(red, (.06, G_ - .04), (.90, G_ - .04), 3); [line(red, (x, G_ - .052), (x, G_ - .028), 4) for x in np.arange(.10, .801, .05)]
    # below it the frame from above; beside it a wheel, set out with the compass, and the joint of a brace
    for y in (.075, .195): baulk(ink, (.10, y), (.62, y), .020, 6, (.04, .5, .96))
    for x in (.14, .36, .58): baulk(ink, (x, .085), (x, .185), .018, 6)
    line(ink, (.15, .09), (.35, .18), 5); line(ink, (.15, .18), (.35, .09), 5); ring(red, (.36, .135), .060, 4)
    W = (.80, .145); [ring(ink, W, r, w) for r, w in ((.080, 7), (.066, 5), (.020, 6), (.009, 5))]; [line(ink, (W[0] + .02 * math.cos(t), W[1] + .02 * math.sin(t)), (W[0] + .066 * math.cos(t), W[1] + .066 * math.sin(t)), 6) for t in np.arange(8) * math.pi / 4]; [ring(red, (W[0] + .04 * math.cos(t), W[1] + .04 * math.sin(t)), .040, 3, k=.8) for t in np.arange(6) * math.pi / 3]
    baulk(ink, (.79, .70), (.93, .70), .036, 6); baulk(ink, (.86, .72), (.86, .90), .034, 6, (.3, .8)); baulk(ink, (.80, .72), (.85, .80), .020, 5); ring(red, (.86, .70), .07, 3); [line(ink, (.075 + .0, .90 - .018 * i), (.075 + (.13, .10, .12, .07)[i], .90 - .018 * i), 3, .7) for i in range(4)]
    a = even(fit(join(load('limecoat'), 170)), 130, .8); g_ = lum(a); a = rich(a, .55) * (.80 / g_.mean()) * A(.99, .97, .92); wear = np.clip(.80 + .22 * cloud(rng, N, 26) + .12 * cloud(rng, N, 5), .30, 1); half = lambda m: cv2.resize(cv2.GaussianBlur(m, (0, 0), .9), (N, N), interpolation=cv2.INTER_AREA)
    i_, r_, c_ = half(ink) * wear, half(red) * wear * .9, half(cut); a = a * (1 - .16 * c_[..., None]); a = a * (1 - i_[..., None]) + A(.17, .115, .085) * i_[..., None]; a = a * (1 - r_[..., None]) + A(.66, .20, .115) * r_[..., None]
    scuff = np.clip(.05 + .16 * cloud(rng, N, 34, 20), 0, .4)[..., None]; a = a * (1 - scuff) + A(.70, .58, .43) * scuff; save('plan_floor', a, np.clip(.5 + .06 * cloud(rng, N, 30) - .30 * np.clip(i_ + r_, 0, 1) - .2 * c_, 0, 1), 1.6, np.clip(.74 + .5 * scuff[..., 0], .6, .95).astype(np.float32), .06)
