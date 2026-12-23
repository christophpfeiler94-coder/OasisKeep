"""The town lantern for the great buildings: the street lantern of tools/lanterns/ in the materials these buildings already share, so
the texture array stays as it is. A hewn post in a stone foot, iron straps, a brass pan, eight arched windows with a pierced screen
behind them, a cornice and a lobed turquoise dome. Takes the place of the plain lantern() of kit.py, same arguments, same height:
    from lamps import lantern        # after the line that brings in kit or arms
Draws nothing from `random`, so everything else on the building stays where it was. python3 lamps.py: one lamp by itself, in out/ (needs the
textures of build-game.sh)."""
from kit import *
for n, t, r in (('oldwood', 4.2, .9),):                             # arms.py brings it too; the cathedral and the university do without arms.py
    if n not in TILE: TILE[n] = t; MAT[n] = g['make_mat'](n, dict(tex=n, rough=r))
TAU = 2 * math.pi
def strap(mb, M, line, w, t, mat='iron'):
    """A flat bar bent in the plane y = 0 of M: an outer, an inner and two narrow sides."""
    p = [V((r, 0, q)) for r, q in line]; s = V((0, w / 2, 0)); n = []
    for i in range(len(p)): d = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized(); n.append(V((d.z, 0, -d.x)))
    for a, b_, m, q in zip(p, p[1:], n, n[1:]):
        c, d = a + m * t, b_ + q * t
        for f, want in (((c - s, c + s, d + s, d - s), m + q), ((a - s, a + s, b_ + s, b_ - s), -m - q), ((a + s, c + s, d + s, b_ + s), s), ((a - s, c - s, d - s, b_ - s), -s)): mb.face_o([M @ v for v in f], mat, dirv(M, want))
def lantern(mb, x, y, z, h=4.2, sides=8, k=1.0):
    """h: up to the lamp, which stands 1.5 above it. sides: windows. k: width of the lamp."""
    M = T(x, y, z); box(mb, -.5 * k, .5 * k, -.5 * k, .5 * k, 0, .2, 'limestone', M); lathe(mb, [(.44 * k, .2), (.44 * k, .27), (.3 * k, .37), (.31 * k, .43), (.2 * k, .55)], 'limestone', 10, M)
    lathe(mb, [(.2, .5), (.2, .74), (.165, .76)], 'iron', 8, M)
    P = lambda j, f: M @ V(((.165 - .035 * f) * math.cos(TAU * j / 8) * (1 + .06 * math.sin(j * 2.4)), (.165 - .035 * f) * math.sin(TAU * j / 8) * (1 + .06 * math.sin(j * 1.7)), .7 + (h - .7) * f))
    for j in range(8): q = [P(j, 0), P(j + 1, 0), P(j + 1, 1), P(j, 1)]; mb.face(q, 'oldwood', [(x + j * .13, 0), (x + j * .13 + .13, 0), (x + j * .13 + .13, h), (x + j * .13, h)])
    lathe(mb, [(.15, h * .55), (.175, h * .55 + .02), (.175, h * .55 + .08), (.15, h * .55 + .1)], 'iron', 8, M); lathe(mb, [(.14, h - .2), (.17, h - .18), (.17, h - .06), (.12, h - .04)], 'iron', 8, M)
    H = M @ T(0, 0, h)                                             # the lamp: from here on heights count from the top of the post
    lathe(mb, [(.11 * k, -.05), (.17 * k, .01), (.12 * k, .07), (.24 * k, .13), (.38 * k, .22), (.44 * k, .25), (.44 * k, .29), (.35 * k, .32)], 'brass', 12, H)
    R, Z0, Z1 = .36 * k, .31, .87; half = math.pi / sides; w = 2 * R * math.tan(half)
    for i in range(sides):
        N = H @ rotz(360 * i / sides) @ T(0, -R, 0); a = w * .36; foot, spring, top = Z0 + .05, Z1 - .2, Z1 - .05; hole = [(-a, foot), (a, foot), (a, spring), (a * .68, spring + (top - spring) * .62), (0, top), (-a * .68, spring + (top - spring) * .62), (-a, spring)]
        p = [(-w / 2, Z0), (w / 2, Z0), (w / 2, Z1), (-w / 2, Z1)]
        for poly in ((p[0], p[1], hole[1], hole[0]), (p[1], p[2], hole[3], hole[2], hole[1]), (p[2], hole[4], hole[3]), (p[2], p[3], hole[4]), (p[3], hole[5], hole[4]), (p[3], p[0], hole[0], hole[6], hole[5])): mb.face_o([N @ V((u, 0, v)) for u, v in poly], 'brass', dirv(N, (0, -1, 0)), [(u + i, v) for u, v in poly])
        c = V((0, 0, (foot + top) / 2))
        for (u0, v0), (u1, v1) in zip(hole, hole[1:] + hole[:1]): mb.face_o([N @ V(q) for q in ((u0, 0, v0), (u1, 0, v1), (u1, .035, v1), (u0, .035, v0))], 'brass', dirv(N, c - V(((u0 + u1) / 2, 0, (v0 + v1) / 2))))
        # A clipping from the middle of the big lattice sheet, clear of its frame.
        mb.face_o([N @ V((u, .035, v)) for u, v in hole], 'screen', dirv(N, (0, -1, 0)), [(.5 + u / a * .15, .13 + (v - foot) / a * .15) for u, v in hole])
        e = H @ rotz(360 * (i + .5) / sides) @ T(0, -R / math.cos(half), 0); lathe(mb, [(.03, Z0), (.03, Z1)], 'brass', 4, e)
    lathe(mb, [(.38 * k, Z1), (.46 * k, Z1 + .04), (.47 * k, Z1 + .09), (.4 * k, Z1 + .12)], 'brass', 12, H)
    dome_ = [(.385, .97), (.42, 1.03), (.4, 1.12), (.31, 1.22), (.17, 1.29), (.05, 1.33)]; n = 32
    D_ = lambda j, i, o=0.0: H @ V(((dome_[i][0] * k + o) * (1 + .05 * math.cos(TAU * j / 4)) * math.cos(TAU * j / n), (dome_[i][0] * k + o) * (1 + .05 * math.cos(TAU * j / 4)) * math.sin(TAU * j / n), dome_[i][1]))
    L = cumlen(dome_)
    for j in range(0, n, 2):
        for i in range(len(dome_) - 1): mb.face([D_(j, i), D_(j + 2, i), D_(j + 2, i + 1), D_(j, i + 1)], 'turquoise', [(j * .08, L[i]), (j * .08 + .16, L[i]), (j * .08 + .16, L[i + 1]), (j * .08, L[i + 1])])
    for j in range(2, n, 4):                                       # brass seams in the furrows
        t = V((-math.sin(TAU * j / n), math.cos(TAU * j / n), 0)) * .016
        for i in range(len(dome_) - 2): p, q = D_(j, i, .012), D_(j, i + 1, .012); mb.face_o([p - t, p + t, q + t, q - t], 'brass', dirv(H, (math.cos(TAU * j / n), math.sin(TAU * j / n), .4)))
    lathe(mb, [(.06, 1.31), (.03, 1.35), (.055, 1.39), (.02, 1.43), (0, 1.5)], 'brass', 6, H)
    line = [(.15, -.12), (.24, -.1), (.4, .02), (.5, .16), (.485, .27), (.53, .33), (.58, .3), (.55, .26)]
    for i in range(4): strap(mb, H @ rotz(45 + 90 * i), [(r * k if j else r, v) for j, (r, v) in enumerate(line)], .075, .028)
if __name__ == '__main__':
    import sys
    b = part('Lamps'); lantern(b, 0, 0, 0, 3.2); finish('Lamp', 'OasisKeep_Lamp.blend')
