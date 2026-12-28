# The Wheat Farm: the fluted tower of Radkan (and Gonbad-e Qabus) as a threshing and seed tower, tall as a sheaf bound upright under its pointed roof, with conical silos at its foot; the threshing floor lies open before it.
strike(-9.6, 9.8, -.6, 9.6, 8.9, 16); strike(-9.6, -.9, -.6, 7.6, 5, 16)
def fluted(x, y, z, r, h, n, rows, d=.95):
    """A tower of n round shafts side by side, belts of tile across them."""
    k = 2 * n * 2; R = lambda j, o=0.0: r + o + d * abs(math.sin(math.pi * j / 4)); P = lambda j, c, f: V((x + f * R(j) * math.cos(TAU * j / k), y + f * R(j) * math.sin(TAU * j / k), c))
    lv = [(z, 1.05, 'ark_ashlar'), (z + 1.0, 1.05, 'ark_ashlar'), (z + 1.1, 1.0, 'ark_bond'), *((c, 1 - .10 * (c - z) / h, m) for c, m in rows), (z + h, .90, None)]
    for (c0, f0, m), (c1, f1, _) in zip(lv, lv[1:]):
        for j in range(k): L = TAU * r / k * 1.15; q = [P(j, c0, f0), P(j + 1, c0, f0), P(j + 1, c1, f1), P(j, c1, f1)]; b.face(q, m, [(j * L, c0), ((j + 1) * L, c0), ((j + 1) * L, c1), (j * L, c1)])
    return z + h
def silo(x, y, r, h):
    M = T(x, y, 0); turnp(b, M, [(r * 1.08, .5, 'ashlar'), (r * 1.08, 1.4, 'cable'), (r, 1.6, 'bond'), (r, h * .55, 'cable'), (r + .06, h * .55 + .2, 'inlay'), (r + .06, h * .55 + .9, 'ashlar'), (r, h * .55 + 1.0, 'bond'), (r, h - .5, 'ashlar'), (r + .4, h, 'cope'), (r + .4, h + .3, 'ashlar'), (r + .1, h + .35, None)], 0, 360, 18); cone(x, y, h + .3, r + .35, r * 1.9, 12, S_('ark_ashlar', 'ark_dome'))
    N = M @ rotz(18) @ T(0, -r - .1, 1.8); q = .5; b.face_o([N @ V((p, 0, c)) for p, c in [(q, 0)] + arch_pts(q, 1.3, 4) + [(-q, 0)]], 'cedar', dirv(N, (0, -1, 0))); voussoirs(b, N, q, 1.3, .2, .14, 'ark_ashlar', 4, legs=1.3)
x, y, r, H = -4.6, 4.2, S_(3.8, 4.1), S_(18.0, 24.0); rows = [(z0, m) for i in range(S_(1, 2)) for z0, m in ((S_(11.5, 9.6) + 7 * i, 'ark_islimi' if TIER == 3 else 'ark_ashlar'), (S_(12.6, 11.2) + 7 * i, 'ark_bond'))]
t = fluted(x, y, .3, r, H - .3, 12, rows); turnp(b, T(x, y, 0), [(r * .9, t - .3, 'ashlar'), (r + .8, t + .7, 'cable'), (r + .8, t + .95, 'stars' if TIER == 3 else 'inlay'), (r + .8, t + 1.9, 'cope'), (r + 1.05, t + 2.1, 'ashlar'), (r + 1.05, t + 2.45, 'ashlar'), (r + .4, t + 2.5, None)], 0, 360, 28)
cone(x, y, t + 2.4, r + .6, S_(7.0, 10.5), S_(16, 24), S_('ark_ashlar', 'ark_dome'))
N = T(x, y - r - 1.45, .5); pishtaq(N, 4.6, S_(7.6, 9.6), d=1.6, a=1.25, spring=S_(3.2, 4.4), crest=False, fill='cedar', look='plain', posts=False)
for a, c, q, k in S_(((4.0, 5.9, 2.35, 8.6),), ((3.3, 6.3, 2.2, 13.0), (7.4, 5.6, 1.9, 8.6))): silo(a, c, q, k)
silo(7.6, 6.6, 1.7, 6.0) if TIER == 2 else None
rim(1.6, 6.0)
for a in (-18.9, 18.9):
    for c in (-18.9, 18.9): turnp(b, T(a, c, 0), [(1.2, 0, 'ashlar'), (1.1, .9, 'bond'), (1.0, 4.0, 'cable'), (1.05, 4.2, 'inlay'), (1.05, 4.9, 'ashlar'), (1.35, 5.2, 'cope'), (1.35, 5.5, None)], 0, 360, 12); cone(a, c, 5.45, 1.4, S_(2.8, 4.2), 10, S_('ark_ashlar', 'ark_dome'))
for s in (-1, 1): solid(b, s * 2.8 - .7, s * 2.8 + .7, -20.1, -18.7, [(.1, 0, 'ashlar'), (.1, .7, 'ashlar'), (0, .8, 'bond'), (0, S_(3.8, 5.4), 'inlay'), (0, S_(4.5, 6.1), 'cope'), (.25, S_(4.7, 6.3), 'ashlar'), (.25, S_(5.0, 6.6), 'ashlar'), (-.3, S_(5.05, 6.65), None)]); cone(s * 2.8, -19.4, S_(5.0, 6.6), .85, S_(2.0, 3.0), 8, S_('ark_ashlar', 'gold'))
