"""Full PBR sets for the woodcutter (woodcutter.py), whose timber is the date palm: the trunk under its trimmed leaf bases, the sawn end
with its strands and no rings, sawn palm wood, a roof of dry fronds, the ground under a saw, and a door painted blue long ago. Worked
from photos/datepalm.webp (four pictures in one, generated for the game) with the steps and helpers of gen_stock.py: colour, normals
and a roughness sheet each. All of them repeat, but for palm_cut, which is one picture. Runs by itself; python3 gen_woodcutter.py
[name ...] makes single ones."""
import os, sys
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read()
exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
A = lambda *c: np.array(c, np.float32)
mix = lambda a, b_, k: a * (1 - k[..., None]) + b_ * k[..., None]
def small(a, n=N): return cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)
def cloud(rng, n, qx, qy=None):
    """Soft noise that repeats, stretched by qx and qy; mean 0, deviation 1."""
    f = np.fft.rfft2(rng.normal(0, 1, (n, n)).astype(np.float32)); y, x = np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]
    a = np.fft.irfft2(f * np.exp(-2 * np.pi ** 2 * ((x * qx) ** 2 + (y * (qy or qx)) ** 2)), (n, n)).astype(np.float32); return (a - a.mean()) / a.std()
def grain(name, n, turned=False):
    """The fine structure of a photographed board, about 0, its lines along v."""
    a = lum(load(name)); s = min(a.shape); a = cv2.resize(a[:s, :s], (n, n), interpolation=cv2.INTER_AREA); a = np.rot90(a) if turned else a; a = np.ascontiguousarray(a); d = a - cv2.GaussianBlur(a, (0, 0), n / 40); w = n // 8
    t = np.linspace(0, 1, w, dtype=np.float32)
    for ax in (0, 1): d = np.moveaxis(d, ax, 0); e = d.copy(); e[-w:] = d[-w:] * (1 - t[:, None]) + d[:w][::-1] * t[:, None]; d = np.moveaxis(e, 0, ax)
    return np.ascontiguousarray(d / d.std())
def join(a, w=110, axes=(0, 1)):
    """Make a photograph repeat: the strip past each edge fades into the opposite side."""
    for ax in axes:
        a = np.moveaxis(a, ax, 0); n = len(a) - w; t = (np.arange(w, dtype=np.float32) / w).reshape(-1, 1, 1); t = t * t * (3 - 2 * t); h = a[:n].copy(); h[:w] = a[:w] * t + a[n:] * (1 - t); a = np.moveaxis(h, 0, ax)
    return np.ascontiguousarray(a.clip(0, 1))
fit = lambda a, w=N, h=N: np.ascontiguousarray(cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC).clip(0, 1))
def quarter(i, j): a = load('datepalm'); s = len(a) // 2; return a[j * s:(j + 1) * s, i * s:(i + 1) * s]

# Seven leaf bases of the photograph (pixels of its first quarter): the outline of each, and the edge between its front and the cut on top.
BASES = [
    ([(407, 42), (475, 35), (515, 19), (547, 19), (590, 35), (670, 42), (687, 90), (707, 165), (700, 185), (640, 200), (575, 205), (505, 202), (425, 192), (355, 170), (375, 120), (395, 65)],
     [(407, 44), (470, 72), (485, 82), (517, 107), (555, 102), (590, 85), (607, 75), (670, 45)]),
    ([(237, 227), (315, 217), (340, 197), (365, 200), (400, 217), (467, 217), (490, 260), (525, 320), (555, 380), (515, 390), (435, 405), (385, 430), (345, 437), (310, 430), (255, 400), (203, 380), (207, 325), (222, 270)],
     [(237, 230), (295, 260), (315, 277), (345, 280), (380, 272), (467, 220)]),
    ([(675, 182), (725, 180), (755, 162), (795, 162), (825, 177), (887, 182), (895, 210), (892, 300), (855, 332), (775, 362), (745, 340), (675, 320), (585, 305), (630, 245)],
     [(675, 185), (745, 220), (795, 240), (830, 240), (840, 225), (887, 187)]),
    ([(482, 400), (555, 392), (605, 377), (630, 377), (680, 395), (740, 397), (755, 435), (767, 480), (767, 510), (710, 540), (640, 557), (575, 557), (515, 547), (455, 530), (407, 525), (435, 480), (465, 425)],
     [(482, 402), (550, 437), (575, 452), (620, 465), (655, 455), (675, 435), (740, 402)]),
    ([(295, 595), (370, 577), (420, 557), (445, 560), (480, 575), (547, 582), (570, 615), (600, 665), (615, 697), (555, 720), (505, 740), (445, 755), (385, 745), (315, 720), (257, 712), (262, 655), (280, 620)],
     [(295, 597), (362, 622), (377, 627), (400, 640), (445, 640), (475, 622), (547, 585)]),
    ([(140, 755), (197, 745), (230, 732), (260, 732), (295, 755), (347, 760), (375, 805), (415, 860), (447, 900), (385, 925), (315, 947), (260, 957), (225, 950), (175, 920), (129, 895), (131, 825), (132, 780)],
     [(140, 757), (192, 795), (220, 816), (255, 810), (290, 795), (347, 762)]),
    ([(580, 702), (640, 695), (675, 675), (705, 675), (750, 692), (807, 692), (820, 740), (830, 810), (825, 845), (775, 875), (715, 897), (650, 900), (605, 882), (525, 877), (465, 862), (500, 820), (540, 760)],
     [(580, 707), (650, 735), (680, 752), (720, 756), (755, 732), (807, 695)])]
ACROSS, UP = 4, 6                                                       # leaf bases in one repeat of palm_trunk: woodcutter.py sets its own on this grid
def palm_trunk():
    """Leaf bases of the photograph set on a grid that closes: four round, six rows up, each second row half a step on. The tips of a row
    cover the feet of the next one, brown fibre fills what is left."""
    a = quarter(0, 0); rng = np.random.default_rng(12); cw, rh = N / ACROSS, N / UP; f = a[770:878, 355:520]; f = join(f * (.30 / lum(f).mean()), 24); f = np.tile(f, (N // f.shape[0] + 1, N // f.shape[1] + 1, 1))[:N, :N]
    col = np.ascontiguousarray(f * A(.98, .92, .84)); h = .06 + .16 * np.clip(lum(col) * 1.6, 0, 1); cut = np.zeros((N, N), np.float32); g = lum(a); crack = cv2.GaussianBlur(g, (0, 0), 7) - cv2.GaussianBlur(g, (0, 0), .8); last = -1
    for r in reversed(range(UP)):
        for c in range(ACROSS):
            i = rng.choice([k for k in range(len(BASES)) if k != last]); last = i; P, E = np.array(BASES[i][0], np.float32), np.array(BASES[i][1], np.float32); x0, y0 = P.min(0) - 6; x1, y1 = P.max(0) + 6; x0, y0, x1, y1 = (int(v) for v in (x0, max(0, y0), x1, y1))
            m = np.zeros((y1 - y0, x1 - x0), np.float32); cv2.fillPoly(m, [np.round((P - (x0, y0)) * 8).astype(np.int32)], 1.0, cv2.LINE_AA, 3); X, Y = np.meshgrid(np.arange(x0, x1, dtype=np.float32), np.arange(y0, y1, dtype=np.float32)); eb = np.interp(X, E[:, 0], E[:, 1])
            foot = P[:, 1].max(); up = np.clip((foot - Y) / (foot - eb), 0, 1); top = step(1, -3, Y - eb); inner = np.minimum(1, cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5) / 17)
            H = .22 + .70 * up ** .9 * (1 - top) + .70 * top * (1 - .45 * np.clip((eb - Y) / 48, 0, 1)); H = (H - .05) * (.35 + .65 * inner ** .7) - .75 * np.clip(crack[y0:y1, x0:x1], 0, .2) * (1 - top * .5); R = np.dstack([a[y0:y1, x0:x1] * (.42 + .58 * step(0, .62, up))[..., None], H, top, m]).astype(np.float32)
            if rng.random() < .5: R = R[:, ::-1].copy()
            s = cw * 1.27 / (P[:, 0].max() - P[:, 0].min()) * rng.uniform(.97, 1.04); sy = rh * 1.24 / (P[:, 1].max() - P[:, 1].min()) * rng.uniform(.97, 1.05); hh, ww = R.shape[:2]; tone = rng.uniform(.90, 1.10) * A(rng.uniform(.98, 1.03), 1, rng.uniform(.96, 1.03))
            cx = (c + .5 * (r % 2) + .5) * cw + rng.uniform(-8, 8); cy = N - (r + .62) * rh + rng.uniform(-7, 7); M0 = np.array([[s, rng.uniform(-.05, .05), 0], [rng.uniform(-.04, .04), sy, 0]], np.float32); M0[:, 2] = (cx, cy) - M0[:, :2] @ (ww / 2, hh / 2)
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    if not (-cw < cx + ox < N + cw and -2 * rh < cy + oy < N + 2 * rh): continue
                    M = M0.copy(); M[:, 2] += (ox, oy); w = np.dstack([cv2.warpAffine(np.ascontiguousarray(R[..., q]), M, (N, N), flags=cv2.INTER_CUBIC) for q in (slice(0, 3), slice(3, 6))]); k = np.clip(w[..., 5], 0, 1); near = np.clip(cv2.GaussianBlur(k, (0, 0), 9) * 1.5, 0, 1) * (1 - k)
                    col *= (1 - .42 * near)[..., None]; k = k[..., None]; col = col * (1 - k) + np.clip(w[..., :3], 0, 1) * tone * k; k = k[..., 0]; h = h * (1 - k) + w[..., 3] * k; cut = cut * (1 - k) + w[..., 4] * k
    col = col * (1 + .5 * (lum(col) - blur(lum(col), 20)))[..., None] * (1 - cut[..., None] * (1 - A(.97, .90, .79)))
    save('palm_trunk', np.clip(rich(col, .98) * A(1.13, 1.08, 1.0), 0, 1), h.astype(np.float32), 11, np.clip(.93 - .05 * cut, .8, .97).astype(np.float32), .30, 7)

def palm_cut():
    """The sawn end, one picture: the disc fills .46 of the sheet each way from its middle. A palm has no rings, only strands."""
    a = quarter(0, 1); s = len(a); q = (np.mgrid[0:N, 0:N].astype(np.float32) + .5) / N - .5; X, Y = q[1], q[0]; a = cv2.remap(a, 515 + X * 928, 513 + Y * 928, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0, 1); r = np.hypot(X, Y)
    l = lum(a); dark = A(.10, .075, .055); a = mix(a, np.broadcast_to(dark, a.shape), np.clip(step(.462, .50, r) + step(.12, .05, l) * (r > .40), 0, 1)); h = np.clip(.5 + (blur(l, 1) - blur(l, 9)) * 1.4 - .4 * step(.45, .49, r), 0, 1)
    save('palm_cut', rich(a, .98) * A(1.17, 1.13, 1.06), h, 4, np.clip(.88 - .10 * (h - .5), .75, .95).astype(np.float32), .16, 4)

def palm_board():
    """Palm wood sawn along the trunk, the strands running along v: dark, hard threads in a pale, soft ground, and the marks of the saw across."""
    n = 2048; rng = np.random.default_rng(11); g1, g2 = grain('darkbeam', n, True), grain('oldwood', n); wide, long_ = cloud(rng, n, 120, 500), cloud(rng, n, 4, 260); m = np.zeros((n, n), np.float32); shade = cloud(rng, n, 34, 420)
    for i in range(1150):
        x0, y0, L, w, k = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(140, 900), rng.choice([2, 3, 3, 4, 5, 6]), float(rng.uniform(.45, 1)); a, f, ph = rng.uniform(0, 7), rng.uniform(.002, .006), rng.uniform(0, 6); P = np.array([[x0 + a * np.sin(ph + f * t), y0 + t] for t in np.linspace(0, L, 14)])
        for ox in (-n, 0, n):
            for oy in (-n, 0):
                q = P + (ox, oy)
                if q[:, 0].max() < 0 or q[:, 0].min() > n or q[:, 1].max() < 0: continue
                cv2.polylines(m, [np.round(q).astype(np.int32)], False, k, int(w), cv2.LINE_8)
    m = cv2.GaussianBlur(m, (0, 0), .9); col = mix(np.broadcast_to(A(.80, .645, .445), (n, n, 3)), A(.665, .495, .32), np.clip(.45 + .30 * shade + .15 * wide, 0, 1)); col = col * (1 + .055 * np.clip(g1, -2.5, 2) + .04 * np.clip(g2, -2, 2) + .03 * long_)[..., None]
    y = np.mgrid[0:n, 0:n][0].astype(np.float32); saw = np.sin(2 * np.pi * (y / n * 46 + .12 * cloud(rng, n, 160, 60))) * .5 + .5; col = col * (.97 + .045 * saw)[..., None]; col = mix(col, A(.30, .185, .11), m * .86)
    h = .5 + .05 * np.clip(g1, -2, 2) * .5 + .055 * saw + .10 * m - .05 * np.clip(-g2 - 1, 0, 2)
    save('palm_board', small(np.clip(col * A(1.17, 1.14, 1.06), 0, 1).astype(np.float32)), small(h.astype(np.float32)), 5, small((.80 - .10 * m + .03 * saw).astype(np.float32)), .22, 4)

def frond_roof():
    """Dry fronds hung side by side, ribs along v, butts up the roof. One frond of the photograph stays whole: FROND in woodcutter.py cuts
    the loose ones from it."""
    a = quarter(1, 0)[:822]; a = a * (.92 + .16 * np.linspace(0, 1, len(a), dtype=np.float32) ** 2)[:, None, None]; a = join(join(a, 110, (1,)), 120, (0,)); a = even(fit(a), 150, .55); l = lum(a); a = a * ((blur(l, 5) * .35 + l * .65 + .03) / np.maximum(l, .03))[..., None]; h = np.clip(fromlight(a, .8, 13) * .75 + .25 * step(.2, .6, blur(l, 5)), 0, 1)
    save('frond_roof', rich(a, 1.12) * A(1.06, .98, .83), h, 7, np.clip(.90 - .12 * h, .74, .95).astype(np.float32), .34, 6)

def saw_floor():
    a = even(fit(join(quarter(1, 1), 130)), 120, .55); l = lum(a); pale = step(.36, .62, blur(l, .8)); h = np.clip(fromlight(a, .9, 15) * .8 + .2 * blur(pale, 2), 0, 1)
    save('saw_floor', rich(a, 1.0) * A(1.39, 1.35, 1.14), blur(h, .9), 5, np.clip(.95 - .07 * pale, .84, .97).astype(np.float32), .28, 5)

def blue_boards():
    """Planks painted once and left to the sun: the colour holds on the flats, is gone from edges and cracks, and chalks where it is thin."""
    rng = np.random.default_rng(5); a = even(fit(join(load('boards'), 120)), 90, .7); l = lum(a); fine = blur(l, .7) - blur(l, 9); fine /= fine.std(); wide = blur(l, 6) - blur(l, 40); wide /= wide.std(); q, thin = cloud(rng, N, 26, 9), cloud(rng, N, 70, 30)
    left = step(-.95, -.35, .55 * fine + .55 * wide + .42 * q + .35 * thin + .15); grey = mix(np.broadcast_to(lum(a).mean() * A(1.12, 1.02, .90), a.shape), a * 1.1, np.full(l.shape, .7, np.float32)) * (1 + .10 * fine)[..., None]
    paint = mix(np.broadcast_to(A(.17, .40, .44), a.shape), A(.42, .61, .60), np.clip(.35 + .30 * thin + .12 * fine, 0, 1)) * (1 + .10 * np.clip(fine, -3, 2) + .05 * wide)[..., None]; c = mix(grey, paint, left * .94); h = np.clip(fromlight(a, .8, 12) * .8 + .12 * left, 0, 1)
    save('blue_boards', np.clip(c, 0, 1).astype(np.float32), h, 5, np.clip(.86 - .18 * left + .05 * q, .6, .95).astype(np.float32), .30)

if __name__ == '__main__':
    for f in sys.argv[1:] or ('palm_trunk', 'palm_cut', 'palm_board', 'frond_roof', 'saw_floor', 'blue_boards'): globals()[f]()
