# The Granary becomes the ice house of Meybod: a great stepped beehive of mud brick, here in stone, beside a store under beehive domes with a windcatcher; the floor before it stays open.
def beehive(x, y, z, r, h, n, door=True, tile=False, seg=28, e=.92, wide=1.0):
    """A stepped cone: n rings, each a little in from the one below, on the curve of a pointed vault."""
    k = lambda t: r * (1 - t ** 1.55) ** .80 * (1 - .06 * t) + .04; p = [(r * 1.04, z, 'ashlar'), (r * 1.04, z + .7, 'ashlar')]
    for i in range(n):
        a, c = i / n * e, (i + 1) / n * e; za, zc = z + .7 + (h - .7) * a, z + .7 + (h - .7) * c; row = tile and i % 3 == 1
        p += [(k(a), za, 'bond' if i < n * .5 else 'ashlar'), (k(a) * .5 + k(c) * .5 + .05, zc - .34, 'inlay' if row else 'cope'), (k(a) * .5 + k(c) * .5 + .03, zc, 'ashlar')]
    t = z + .7 + (h - .7) * e; q = k(e); turnp(b, T(x, y, 0) @ Matrix.Diagonal((wide, 1, 1, 1)), p + [(q * .9, t, 'ashlar'), (q * .9, t + .5, 'ashlar'), (q * 1.25, t + .7, 'ashlar'), (q * 1.25, t + .95, 'ashlar'), (0, t + 1.0, None)], 0, 360, seg, .05); return t + 1.0
strike(2.55, 10.5, 1.9, 10.5, .85, 14); strike(-10.2, 2.9, 3, 10.5, 9.1, 11); strike(-10.2, 2.9, 2.5, 5, 7.2, 9.2)
if TIER == 3: strike(-7.4, -2.0, -.8, 3.4, 5.0, 8.4)                          # the awning: a porch stands there
X, Y, R = 4.9, 6.6, 3.55; W = 1.48                                          # wider than deep: the goods lie close before it
t = beehive(X, Y, .2, R, S_(17, 25), S_(9, 13), tile=TIER == 3, wide=W); (cupola(b, X, Y, t + .1, 1.0, 10, 2, 'ark_ashlar') if TIER == 2 else lantern_(b, X, Y, t, .95, 1.7, 6, 10, mat='gold'))
if TIER == 3:                                                              # light holes up the cone, as at Meybod
    for j, (z, r) in enumerate(((7.5, 3.12), (12.6, 2.42))):
        for i in range(8): N = T(X, Y, z) @ Matrix.Diagonal((W, 1, 1, 1)) @ rotz(45 * i + 22 * j) @ T(0, -r - .12, 0); q = .3; b.face_o([N @ V((a, 0, c)) for a, c in [(q, 0)] + arch_pts(q, .6, 3) + [(-q, 0)]], 'ark_window', dirv(N, (0, -1, 0))); voussoirs(b, N, q, .6, .16, .12, 'ark_ashlar', 3, legs=.6)
N = T(X, Y - R - .28, .2); arch_panel(b, 3.4, 6.2, .95, 3.0, 2.2, N, front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', sides='ark_ashlar', n=6, back_face=False); voussoirs(b, N, .95, 3.0, .22, .14, 'ark_ashlar', 6, legs=3.0); picture(b, N, -.95, .95, 0, 4.3, 'cedar', .7); solid(b, -1.7, 1.7, 0, 2.2, [(0, 6.1, 'ashlar'), (.12, 6.25, 'inlay'), (.12, 6.75, 'cope'), (.2, 6.85, 'ashlar'), (.2, 7.05, 'ashlar'), (-.3, 7.1, 'ashlar'), (-1.3, 7.7, None)], M=N)
# the store: arches along its walls, a terrace, beehives in a row on it
Z = S_(10.4, 11.6); solid(b, -10.1, 1.0, 4.25, 10.1, [(0, 8.0, 'ashlar'), (0, 8.4, 'cable'), (.12, 8.7, S_('inlay', 'stars')), (.12, Z - .8, 'cope'), (.35, Z - .55, 'ashlar'), (.35, Z - .1, 'ashlar'), (-1, Z, None)]); b.face_o([V(p) for p in ((-10, 4.3, Z - .02), (.9, 4.3, Z - .02), (.9, 10, Z - .02), (-10, 10, Z - .02))], 'ark_ashlar', (0, 0, 1))
arcade_(b, T(-4.9, 10.3, 0) @ rotz(180), 10.3, 7.2, 3, .45, fill='ark_bond', crest=False); arcade_(b, T(-10.32, 7.2, 0) @ rotz(-90), 5.7, 7.2, 2, .45, fill='ark_bond', crest=False)
for x in (-9.75, -7.1, -1.6): turnp(b, T(x, 4.15, 0), [(.5, .7, 'ashlar'), (.5, 1.5, 'cable'), (.42, 1.7, 'bond'), (.36, 7.2, 'ashlar'), (.55, 7.6, 'ashlar'), (.55, 8.1, None)], 0, 360, 10)
if TIER == 2:
    t = beehive(-4.2, 7.3, Z - .1, 2.6, 4.6, 5, seg=20); cupola(b, -4.2, 7.3, t, .4, 6, 2, 'ark_ashlar'); hanging_lamp(b, -7.2, 3.9, 8.2, 1)
    windcatcher(b, T(-8.8, 8.5, 0), 2.4, 17, 0, 3)
else:
    for x in (-5.0, -1.2): t = beehive(x, 7.3, Z - .1, 1.8, 5.0, 5, tile=True, seg=16); cupola(b, x, 7.3, t, .55, 8, 2, 'gold')
    windcatcher(b, T(-8.5, 8.4, 0), 3.0, 21, 0, 3); N = T(-4.1, 3.05, .7); pishtaq(N, 5.6, 9.2, d=1.2, a=2.0, spring=4.4, crest=False, posts=False, look='plain')
for x in S_((-9.45, 9.45), (-9.45, 9.45)): cupola(b, x, -9.25, S_(3.6, 4.9), .72, 8, 2, S_('ark_ashlar', 'gold'), neck=[(1.0, 0, 'ashlar'), (.9, 1.8, 'cable'), (.95, 2.1, 'inlay'), (.95, S_(2.8, 4.1), 'cope'), (1.1, S_(3.0, 4.3), 'ashlar'), (1.1, S_(3.3, 4.6), 'ashlar'), (.72, S_(3.6, 4.9), None)])
