"""What lies in the stockpile and the granary: one piece is ten units of a good, made to stand on a pad of 3.9 units and to be piled on
itself (rise in src/stores.js). python3 stores.py, then node ../pack-goods.mjs stores.raw stores.bin. 'python3 stores.py show' puts
one pile of each in out/OasisKeep_Stores.blend."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yards import *
import pieces
random.seed(9); out = {}; RISE = {}
def item(name, rise):
    def add(fn): mb = MB(S=1.0); fn(mb); out[name] = (mb, None); RISE[name] = rise
    return add
@item('wood', .70)
def _(b):
    for k in range(5):
        y = -1.52 + .76 * k; r = .375 + .025 * math.sin(k * 2.1); L = 1.86 + .06 * math.sin(k * 3.7); o = .05 * math.sin(k * 1.9); w = lambda t: .03 * math.sin(t * 2 + k)
        P = [V((x, y + w(x), r + .01)) for x in (-L + o, -.7, .7, L + o)]; tube(b, P, [r * 1.03, r, r * .98, r * .95], 'log_bark', 12, up=(0, 0, 1), caps=False)
        for p, q, s in ((P[0], r * 1.03, -1), (P[-1], r * .95, 1)):
            c = p + V((s * .012, 0, 0)); n = 12; t = k * 1.3 + s; ring = [(c + V((0, q * cs(TAU * i / n)[0], q * cs(TAU * i / n)[1])), (.5 + .478 * cs(TAU * i / n + t)[0], .5 + .478 * cs(TAU * i / n + t)[1])) for i in range(n)]        # one sawn face, every log turned its own way
            b.face_o([v for v, _ in ring], 'log_sawn', (s, 0, 0), [u for _, u in ring])
@item('stone', 1.13)
def _(b):
    for i, (x0, x1, y0, y1) in enumerate(((-1.88, -.06, -1.86, .12), (.05, 1.85, -1.88, -.14), (-1.84, .16, .24, 1.88), (.27, 1.88, -.02, 1.84))):
        adobe(b, x0, x1, y0, y1, 0, 1.12 + .03 * math.sin(i * 2), 'stone_split', r=.09, wob=.05, step=.62)
@item('iron', .74)
def _(b):                                                            # cast loaves, two rows of four, the next layer across; two seals stand up from each (iron_seal)
    def ring(M, l, w, z, c): return [M @ V(p) for p in ((l - c, -w, z), (l, -w + c, z), (l, w - c, z), (l - c, w, z), (-l + c, w, z), (-l, w - c, z), (-l, -w + c, z), (-l + c, -w, z))]
    for lay in range(2):
        N = rotz(90 * lay) @ T(0, 0, .37 * lay)
        for k in range(8):
            i, j = k % 2, k // 2; u = k + 8 * lay; M = N @ T(-.945 + 1.89 * i + .02 * math.sin(u * 2.7), -1.41 + .94 * j + .025 * math.sin(u * 1.9), 0) @ rotz(1.6 * math.sin(u * 2.3) + 180 * (u % 3 == 1)); mid = M @ V((0, 0, .15))
            R_ = [ring(M, *q) for q in ((.915, .435, 0, .05), (.92, .44, .05, .05), (.835, .355, .325, .045), (.795, .315, .365, .035))]
            for a, c in zip(R_, R_[1:]):
                for e in range(8): f = (e + 1) % 8; q = [a[e], c[e], c[f], a[f]]; b.face_o(q, 'iron_forged', sum(q, V((0, 0, 0))) / 4 - mid)
            r = u % 3; b.face_o(R_[3], 'iron_seal', (0, 0, 1), [((p.x / .795) * .47 + .5, (r + .5 + p.y / .315 * .47) / 3) for p in (M.inverted() @ v for v in R_[3])])
@item('wheat', .92)
def _(b):
    for k in range(3):
        y = -1.22 + 1.22 * k; f = -1 if k % 2 else 1; M = T(.04 * math.sin(k * 3), y, .5) @ rotz(180 if f < 0 else 0); pr = [(-1.8, .50), (-.9, .44), (-.1, .36), (.6, .47), (1.05, .5)]
        tube(b, [M @ V((x, 0, 0)) for x, _ in pr], [r for _, r in pr], 'straw_cut', 12, .92, up=(0, 0, 1)); lash(b, M @ V((-.1, 0, 0)), (1, 0, 0), .37, 4, .045, 'straw')
        for i in range(120):
            a = RNG.random() * TAU; r = .52 * math.sqrt(RNG.random()); c = V((0, math.cos(a), math.sin(a))); x0 = RNG.uniform(.45, .9); p = V((x0, 0, 0)) + c * r * .85; e = V((RNG.uniform(1.25, 1.7), 0, 0)) + c * r * 1.15 + V((0, 0, .04)); e = V((e.x, e.y, e.z)); s = c.cross(V((1, 0, 0))) * .03; q = RNG.random() * 4
            [b.face_o([M @ (p - s), M @ (p + s), M @ e], 'sheaf', dirv(M, c * w), [(q, 0), (q + .1, 0), (q + .05, 1)]) for w in (1, -1)]
            d = (e - p).normalized(); u = d.cross(c).normalized(); L = RNG.uniform(.34, .46); low = (M @ (e + d * L)).z; e = e + V((0, 0, max(0, .06 - low))); R = .062                                # the ear, four-sided, tapering
            ring = lambda t, w: [M @ (e + d * L * t + (u * math.cos(TAU * j / 4) + d.cross(u) * math.sin(TAU * j / 4)) * R * w) for j in range(4)]; A, B_ = ring(0, .5), ring(.3, 1); tip = M @ (e + d * L); [b.face_o([A[j], A[(j + 1) % 4], B_[(j + 1) % 4], B_[j]], 'sheaf', A[j] + B_[(j + 1) % 4] - (A[0] + A[2] + B_[0] + B_[2]) / 2) or b.face_o([B_[j], B_[(j + 1) % 4], tip], 'sheaf', B_[j] + B_[(j + 1) % 4] - B_[0] - B_[2]) for j in range(4)]
        for i in range(50): a = RNG.random() * TAU; c = V((0, math.cos(a), math.sin(a))); r = .5; p = V((-1.4, 0, 0)) + c * r * .92; e = V((RNG.uniform(-1.98, -1.75), 0, 0)) + c * r * RNG.uniform(.9, 1.12); s = c.cross(V((1, 0, 0))) * .035; q = RNG.random() * 4; [b.face_o([M @ (p - s), M @ (p + s), M @ (e + s * .6), M @ (e - s * .6)], 'sheaf', dirv(M, c * w), [(q, 0), (q + .1, 0), (q + .1, .5), (q, .5)]) for w in (1, -1)]
@item('flour', .86)
def _(b):
    for k in (-1, 1):
        M = T(k * .97, 0, 0) @ rotz(3 * k); n, m = 10, 14; W, L, H = 1.86, 3.35, 1.0
        def P(i, j, s): x, y = 2 * i / n - 1, 2 * j / m - 1; e = max(0, (1 - abs(x) ** 3.4) * (1 - abs(y) ** 5)); w = 1 - .05 * abs(y) ** 3; return M @ V((x * W / 2 * w, y * L / 2, H / 2 + s * H / 2 * e ** .42 * (.93 + .05 * nz((x * 2 + k, y * 3, s), .9)) + (0 if s < 0 else .02 * math.sin(7 * y + k))))
        for i in range(n):
            for j in range(m):
                for s in (-1, 1): b.face_o([P(i, j, s), P(i + 1, j, s), P(i + 1, j + 1, s), P(i, j + 1, s)], 'sack_weave', dirv(M, (0, 0, s)), [(k + W * a / n, L * c / m) for a, c in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))])
        for y in (-1, 1): tube(b, [M @ V((-W * .46 + W * .92 * i / 9, y * L * .497, H / 2 + .035 * (-1) ** i)) for i in range(10)], .035, 'twine', 5, caps=False)
        for x in (-1, 1): [clump(b, M @ V((x * W * .44, y * L * .49, H / 2)), (.12, .14, .11), 'sack_weave', .2, fine=False) for y in (-1, 1)]
@item('tea', 1.42)
def _(b):
    W = 1.68; H = 1.4
    for d in (0, 90, 180, 270): plank(b, rotz(d) @ T(0, -W, .05) @ RY(0), 2 * W, H - .07, 1, .12, 'yard_beam') if 0 else [timber(b, rotz(d) @ V((-W - .04, -W, .27 + .44 * i)), rotz(d) @ V((W - .06, -W, .27 + .44 * i)), .1, .41, 'yard_beam') for i in range(3)]
    for x in (-1, 1): [timber(b, (x * (W - .13), y * (W - .13), 0), (x * (W - .13), y * (W - .13), H + .02), .2, .2, 'yard_beam') for y in (-1, 1)]
    for x in (-1, 1): tube(b, [(x * (W + .07), y, z) for y, z in ((-.5, .95), (-.4, .74), (0, .68), (.4, .74), (.5, .95))], .05, 'rope', 6, up=(1, 0, 0))
    n = 8; Q = lambda i, j: V((-W + .06 + (2 * W - .12) * i / n, -W + .06 + (2 * W - .12) * j / n, H - .22 + .36 * math.sin(math.pi * i / n) * math.sin(math.pi * j / n) + .09 * math.sin(i * 2.3 + j * 3.1)))
    for i in range(n):
        for j in range(n): b.face_o([Q(i, j), Q(i + 1, j), Q(i + 1, j + 1), Q(i, j + 1)], 'foliage', (0, 0, 1))
    for i in range(190):
        x, y = RNG.uniform(-.92, .92), RNG.uniform(-.92, .92); p = Q((x + 1) * n / 2, (y + 1) * n / 2); a = RNG.random() * TAU; d = V((math.cos(a), math.sin(a), RNG.uniform(0, .5))).normalized(); s = V((-d.y, d.x, RNG.uniform(-.3, .3))).normalized(); L = RNG.uniform(.28, .42); u = V((0, 0, 1)); q = RNG.random()
        w = [p + u * .03, p + d * L * .45 + s * L * .24 + u * .07, p + d * L + u * .05, p + d * L * .45 - s * L * .24 + u * .07]; [b.face_o(w, 'leaf', u * f, [(.5, .1), (.62, .45), (.5, .9), (.38, .45)]) for f in (1, -1)]
@item('leather', .74)
def _(b):
    hides(b, T(0, 0, .02), 5, 3.5, 2.7, .135, ('hide_tan', 'hide_tan'))
    for x in (-.8, .8): tube(b, [(x, y, z) for y, z in ((-1.42, .02), (-1.46, .4), (-1.36, .74), (0, .76), (1.36, .74), (1.46, .4), (1.42, .02))], .045, 'rope', 6, .7, (1, 0, 0), caps=False)
@item('bread', .66)
def _(b):
    for i in range(4): timber(b, (-1.75, -1.3 + .87 * i, .09), (1.75, -1.3 + .87 * i, .09), .84, .1, 'boards')
    for x in (-1.3, 1.3): timber(b, (x, -1.8, .03), (x, 1.8, .03), .2, .08)
    for i in range(3):
        for j in range(3):
            x, y = -1.16 + 1.16 * i + .05 * math.sin(i * 3 + j * 2), -1.16 + 1.16 * j + .05 * math.sin(i * 2 + j * 5); t = RNG.uniform(-10, 10); M = T(x, y, .14) @ rotz(t); pr = [(.44, 0), (.555, .1), (.56, .24), (.44, .38), (.24, .455), (0, .48)]; pr = [(r * (1 + .04 * math.sin(i * 7 + j)), z) for r, z in pr]; seg = 16
            for k in range(len(pr) - 1):
                for s in range(seg): f = lambda a, c: (lambda v: (M @ V((pr[a][0] * v[0], pr[a][0] * v[1], pr[a][1])), (.5 + .5 * v[0] * (1 - pr[a][1] / .48 * .0) * [1, .97, .9, .72, .4, 0][a], .5 + .5 * v[1] * [1, .97, .9, .72, .4, 0][a])))(cs(TAU * c / seg)); q = [f(k, s), f(k, s + 1), f(k + 1, s + 1), f(k + 1, s)]; q = q if pr[k + 1][0] else q[:3]; o = cs(TAU * (s + .5) / seg); b.face_o([v for v, _ in q], 'crust', dirv(M, (o[0], o[1], .2 + k * .5)), [u for _, u in q])
@item('dates', 1.24)
def _(b):
    basket(b, 0, 0, 0, 1.42, 1.12, None, 22, 1.2); R = 1.6; n = 12; top = lambda r: 1.0 + .34 * (1 - (r / R) ** 2)
    for i in range(3):
        r0, r1 = R * i / 3, R * (i + 1) / 3; [b.face_o([V((r * cs(TAU * k / n)[0], r * cs(TAU * k / n)[1], top(r) - .1)) for r, k in (((r0, j), (r1, j), (r1, j + 1), (r0, j + 1)) if i else ((r1, j), (r1, j + 1), (0, j)))], 'dates', (0, 0, 1)) for j in range(n)]
    for i in range(150):
        r = R * .96 * math.sqrt((i + .5) / 150); a = i * 2.39996; p = V((r * math.cos(a), r * math.sin(a), top(r) - .03 + .04 * math.sin(i * 2.7))); t = RNG.random() * TAU; d = V((math.cos(t), math.sin(t), RNG.uniform(-.25, .25))).normalized(); tube(b, [p - d * .19, p - d * .13, p + d * .12, p + d * .19], [.03, .088, .088, .03], 'dates', 6, .9, up=(0, 0, 1))
    for i in range(5): a = i * 1.3; tube(b, [(.9 * math.cos(a), .9 * math.sin(a), 1.25), (.3 * math.cos(a + .5), .3 * math.sin(a + .5), 1.42), (-.4 * math.cos(a), -.4 * math.sin(a), 1.36)], .022, 'straw', 5)
@item('cheese', .80)
def _(b):
    rug(b, T(0, 0, 0), 3.7, 3.7, 'straw', (0, 0, 2, 2), n=(4, 4), tassel=False, t=.02)
    for i in (-1, 1):
        for j in (-1, 1): M = T(i * .92 + .03 * math.sin(i * 3 + j), j * .92, .03) @ rotz(17 * i + 40 * j); lathe(b, [(0, 0), (.80, 0), (.87, .06), (.90, .2), (.905, .4), (.89, .62), (.82, .74), (.72, .765), (0, .77)], 'cheese', 26, M)
@item('fish', .70)
def _(b):
    X, Y, H = 1.85, 1.6, .66
    for y in (-Y, Y): [timber(b, (-X, y, .17 + .31 * i), (X, y, .17 + .31 * i), .09, .29, 'oldwood') for i in range(2)]
    for x in (-X + .06, X - .06): [timber(b, (x, -Y, .17 + .31 * i), (x, Y, .17 + .31 * i), .09, .29, 'oldwood') for i in range(2)]
    b.face_o([V((-X, -Y, .1)), V((X, -Y, .1)), V((X, Y, .1)), V((-X, Y, .1))], 'boards', (0, 0, 1)); b.face_o([V((-X, -Y, .26)), V((X, -Y, .26)), V((X, Y, .26)), V((-X, Y, .26))], 'palmleaf', (0, 0, 1))
    prof = [(0, .02, .015), (.05, .10, .07), (.13, .18, .115), (.25, .235, .15), (.42, .25, .155), (.6, .19, .115), (.75, .115, .065), (.86, .07, .025), (1, .22, .008)]
    def fish(M, L):
        n = 10; R = [[(M @ V(((t - .5) * L, h * L * .72 * math.cos(TAU * j / n), w * L * .8 * math.sin(TAU * j / n))), (t, .5 - .5 * math.cos(TAU * j / n) * min(1, h / .25) * .8)) for j in range(n)] for t, h, w in prof]
        for a, c in zip(R, R[1:]):
            for j in range(n): q = [a[j], c[j], c[(j + 1) % n], a[(j + 1) % n]]; o = TAU * (j + .5) / n; b.face_o([v for v, _ in q], 'fish', dirv(M, (0, math.cos(o), math.sin(o))), [u for _, u in q])
    for lay in range(2):
        for k in range(5 - lay): fish(T(.06 * math.sin(k * 2.9 + lay), -.96 + .48 * k + .24 * lay, .42 + .2 * lay) @ rotz((180 if (k + lay) % 2 else 0) + RNG.uniform(-6, 6)) @ RX(RNG.uniform(-16, 16)), RNG.uniform(2.95, 3.15))
TILE['marble_cut'] = 8.5; MAT['marble_cut'] = g['make_mat']('marble_cut', dict(tex='marble_cut', rough=.5))
@item('marble', 1.13)
def _(b):                                                            # sawn blocks, straighter than the stone beside them, a hand's breadth of air between
    for i, (x0, x1, y0, y1) in enumerate(((-1.86, -.08, -1.86, -.04), (.08, 1.86, -1.84, .30), (-1.84, -.06, .12, 1.86), (.10, 1.84, .46, 1.86))):
        adobe(b, x0, x1, y0, y1, 0, 1.125 + .015 * math.sin(i * 2), 'marble_cut', r=.06, wob=.015, step=.9)
TILE['spice'] = 1; MAT['spice'] = g['make_mat']('spice', dict(tex='spice', rough=.94))
@item('spice', .84)
def _(b):                                                            # ground spice in a low tray of four, each heaped to a cone, a wooden scoop left in one
    W, H = 1.8, .5
    b.face_o([V((-W, -W, .1)), V((W, -W, .1)), V((W, W, .1)), V((-W, W, .1))], 'boards', (0, 0, 1))
    for d in (0, 90, 180, 270): timber(b, rotz(d) @ V((-W, -W, .28)), rotz(d) @ V((W, -W, .28)), .11, .46, 'oldwood')
    for x in (-1, 1): [timber(b, (x * W, y * W, 0), (x * W, y * W, .85), .26, .26, 'oldwood') for y in (-1, 1)]
    timber(b, (-W, 0, .29), (W, 0, .29), .09, .40, 'oldwood'); timber(b, (0, -W, .27), (0, W, .27), .09, .38, 'oldwood')
    for k in range(4):
        cx, cy = (-.9, .9)[k % 2], (-.9, .9)[k // 2]; n = 14; w = .80; top = .80 - .04 * (k % 3); u0, v0 = (.03, .53)[k % 2], (.53, .03)[k // 2]
        def P(i, j):
            x, y = 2 * i / n - 1, 2 * j / n - 1; r = min(1, math.hypot(x, y) / 1.12); z = .34 + (top - .34) * (1 - r) ** .9 / (1 + .9 * max(0, .28 - r)) + .018 * nz((x * 2 + k * 5, y * 2, k), 1.4); return V((cx + x * w, cy + y * w, z))
        for i in range(n):
            for j in range(n): b.face_o([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], 'spice', (0, 0, 1), [(u0 + .44 * a / n, v0 + .44 * c / n) for a, c in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))])
    tube(b, [(-1.0, .55, .62), (-.55, .28, .70), (-.05, -.05, .80)], .05, 'oldwood', 7)
    lathe(b, [(0, -.1), (.16, -.07), (.21, .06), (.18, .06), (.12, -.03), (0, -.05)], 'oldwood', 12, T(-1.1, .6, .64) @ RX(18))
if 'show' in sys.argv:
    for i, n in enumerate(out):
        mb = part(n); src = out[n][0]
        for k in range(2):
            M = T(-10 + 5 * (i % 5), 5 - 5 * (i // 5), RISE[n] * k) @ rotz(90 * k + 2 * math.sin(i + k))
            for f, uv, m in zip(src.f, src.uv, src.m): mb.face([M @ src.v[j] for j in f], m, uv)
    finish('Stores', 'OasisKeep_Stores.blend')
else: pieces.write(out, 'stores.raw')
