"""What belongs to a yard where stone is won, shared by quarry.py, marblequarry.py and excavator.py: blocks with their arrises rubbed round,
wedges, picks, crowbars and mallets, the sheaves of a crane, ladders. Used after craft.py. Units: 10 = 1 tile, front = -Y."""
from craft import *
def dressed(mb, M, l, w, h, e=.10, mat='rock_cut', broken=.22, foot=True):
    """A block as the mason leaves it: every arris rubbed round, a corner knocked off here and there."""
    l, w = l / 2, w / 2; knock = [e * U_(1.2, 2.2) if RNG.random() < broken else 0 for _ in range(4)]
    def ring(z, t, top=0):
        q = []
        for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            r = e * 1.25 + knock[k] * top
            for i in range(3): a = math.pi / 2 * (k + i / 2); q.append(M @ V((sx * (l - t - r) + r * math.cos(a), sy * (w - t - r) + r * math.sin(a), z + .012 * nz((sx, sy, i + 9 * l), 2))))
        return q
    loft(mb, ([ring(0, e * .8), ring(e * .3, e * .22)] if foot else []) + [ring(e if foot else 0, 0), ring(h - e * 1.1, 0, .35), ring(h - e * .34, e * .24, .8), ring(h, e * .85, 1)], mat, None, mat)
def lewis(mb, M, h): mb.face_o([M @ V((x, y, h + .008)) for x, y in ((-.17, -.05), (.17, -.05), (.17, .05), (-.17, .05))], 'dark', dirv(M, (0, 0, 1)))      # the slot for the lifting iron
def wedge(mb, M, s=1.0, mat='iron_forged', deep=.3):
    loft(mb, [[M @ V((x * s, y * s, z * s)) for x, y in ((-a, -c), (a, -c), (a, c), (-a, c))] for z, a, c in ((-deep, .06, .02), (.10, .10, .075), (.20, .105, .085), (.24, .085, .065))], mat, None, mat)
def crowbar(mb, a, c, r=.06): a, c = V(a), V(c); d = (c - a).normalized(); s = d.cross(V((0, 0, 1))).normalized(); tube(mb, [a, a.lerp(c, .9), c + s.cross(d) * .06], [r, r, (r * 1.5, r * .4)], 'iron_forged', 6, up=s)
def pick(mb, M, L=3.0, s=1.0):
    """A quarryman's pick, the handle from the origin up along z, a point at both ends."""
    tube(mb, [M @ V((0, 0, 0)), M @ V((0, 0, L * .5)), M @ V((0, 0, L + .1))], [(.075, .06), (.065, .052), (.075, .06)], 'ash', 6, .6, dirv(M, (0, 1, 0))); loft(mb, [[M @ V((x * s, y * s, L + (z - .55 * abs(x) ** 1.7 * .55) * s)) for y, z in ((-w, -h), (w, -h), (w, h), (-w, h))] for x, w, h in ((-1.02, .015, .02), (-.6, .06, .06), (-.14, .10, .11), (.14, .10, .11), (.6, .06, .06), (1.02, .015, .02))], 'iron_forged', 'iron_forged', 'iron_forged')
def sledgehammer(mb, M, L=3.0): tube(mb, [M @ V((0, 0, 0)), M @ V((0, 0, L))], [.06, .055], 'ash', 6, .6); bar(mb, M @ V((-.36, 0, L)), M @ V((.36, 0, L)), .30, .30, 'iron_forged', .06, dirv(M, (0, 0, 1)))
def sheave(mb, M, r, w=.10): lathe(mb, [(r * .28, -w), (r, -w), (r * .80, -w * .3), (r * .80, w * .3), (r, w), (r * .28, w)], 'log_bark', 22, M @ RY(90)); lathe(mb, [(0, -w * 1.25), (r * .28, -w * 1.25), (r * .28, w * 1.25), (0, w * 1.25)], 'scaled', 8, M @ RY(90))
def cheeks(mb, M, r, w=.17):
    out = [(.98 * math.copysign(abs(math.cos(t)) ** .85, math.cos(t)) * (1 - .14 * math.sin(t)), 1.38 * math.sin(t) + .08) for t in (TAU * (i + .5) / 18 for i in range(18))]
    for k in (-1, 1): loft(mb, [[M @ V((k * w + x, y * r * s, z * r * s)) for y, z in out] for x, s in ((-.055, .93), (-.03, 1), (.03, 1), (.055, .93))], 'yard_beam', 'yard_beam', 'yard_beam')
def ladder(mb, a, c, w=.62):
    a, c = V(a), V(c); d = c - a; s = V((w / 2, 0, 0)); [pole(mb, a + k * s, c + k * s * .86, .085, .07, 'oldwood', 6, .01, 2) for k in (-1, 1)]; n = round(d.length / .52)
    for i in range(1, n): t = i / n; p = a.lerp(c, t); e = s * (1 - .14 * t) * 1.18; tube(mb, [p - e, p + e], .048, 'oldwood', 5); [lash(mb, p + k * s * (1 - .14 * t), d, .10, 2, .022, 'twine', seg=5) for k in (-1, 1) if i % 2]
def chisel(mb, a, c, r=.045): a, c = V(a), V(c); tube(mb, [a, a.lerp(c, .75), c], [r, r * .9, (r * 1.5, r * .3)], 'iron_forged', 6)
def mallet(mb, M): lathe(mb, [(.05, 0), (.17, .02), (.24, .2), (.24, .52), (.17, .6), (0, .62)], 'log_bark', 10, M @ T(0, 0, .55)); tube(mb, [M @ V((0, 0, -.1)), M @ V((0, 0, .6))], .06, 'ash', 6, .6)
