# The Fishing Hut becomes a harbour of the Gulf (Siraf, Bandar): boathouse vaults side by side that open to the water, and a lighthouse with its fire over them; boat and jetty stay free.
strike(-10.5, 4.0, -2.4, 10.5, 6.75, 18); strike(-9.6, 3.4, -1.6, 10.5, 5.9, 9.0); strike(-9.7, -4.6, 5.6, 10, 5.5, 18); strike(-10, 3.2, -.3, 1.0, 1.4, 7)
X0, X1, Y0, Y1, h = -9.7, 2.9, -.35, 9.9, 7.6; s = (X1 - X0) / 3; a = s / 2 - .12
# the naves: piers and arches before the old porch, walls behind, a vault over each
arcade_(b, T((X0 + X1) / 2, Y0, .2), X1 - X0, h - .2, 3, .8, crest=False, a=s * .38); arcade_(b, T((X0 + X1) / 2, Y1 + .1, 0) @ rotz(180), X1 - X0, h, 3, .5, fill='ark_window', crest=False)
for x, u in ((X1, 90), (X0, -90)): arcade_(b, T(x, (Y0 + Y1) / 2, 0) @ rotz(u), Y1 - Y0, h, 3, .5, fill='ark_bond' if u < 0 else 'ark_window', crest=False)
b.face_o([V(p) for p in ((X0, Y0, h + .88), (X1, Y0, h + .88), (X1, Y1, h + .88), (X0, Y1, h + .88))], 'ark_ashlar', (0, 0, 1)); b.face_o([V(p) for p in ((X0, Y0, h - .02), (X1, Y0, h - .02), (X1, Y1, h - .02), (X0, Y1, h - .02))], 'cedar_carved', (0, 0, -1))
for i in range(3): vault(b, T(X0 + s * (i + .5), Y0 + .1, 0), a, (Y1 - Y0 if i else 4.6) - .1, h + .8, S_(3, 4), S_('ark_ashlar', 'ark_dome'), 1.15, rib=.35)
for x in (-6.0, -1.9): hanging_lamp(b, x, Y0 + 1.6, h, 1.2, .8)
# the lighthouse: a square foot, a tapering round shaft with belts, a gallery, the fire under its dome
x, y, H = -6.9, 7.05, S_(19.0, 24.0); R = 2.5; solid(b, x - R, x + R, y - R, y + R, [(.2, 0, 'ashlar'), (.2, h + .5, 'bond'), (0, h + 1.2, 'bond'), (0, 11.4, 'ashlar'), (.15, 11.6, 'cable'), (.15, 11.9, S_('inlay', 'stars')), (.15, 12.8, 'cope'), (.4, 13.0, 'ashlar'), (.4, 13.3, 'ashlar'), (-.4, 13.4, None)]); b.face_o([V((x + p, y + q, 13.38)) for p, q in ((-R, -R), (R, -R), (R, R), (-R, R))], 'ark_ashlar', (0, 0, 1))
for u in (0, 90): N = T(x, y, 0) @ rotz(u) @ T(0, -R - .01, 9.6); b.face_o([N @ V((p, -.03, q)) for p, q in [(.5, 0)] + arch_pts(.5, 1.0, 4) + [(-.5, 0)]], 'ark_window', dirv(N, (0, -1, 0))); voussoirs(b, N, .5, 1.0, .2, .14, 'ark_ashlar', 4, legs=1.0)
p = [(2.35, 13.2, 'ashlar'), (2.3, 13.9, 'ashlar')]; n = S_(2, 3)
for i in range(n): c0, c1 = 13.9 + (H - 14.6) * i / n, 13.9 + (H - 14.6) * (i + 1) / n; r = 2.15 - .55 * (i + 1) / n; p += [(2.15 - .55 * i / n, c0, 'bond'), (r, c1 - 1.1, 'cable'), (r + .1, c1 - .9, S_('inlay', 'stars')), (r + .1, c1 - .1, 'ashlar')]
turnp(b, T(x, y, 0), p + [(1.6, H - .7, 'ashlar'), (2.4, H, 'inlay'), (2.4, H + .7, 'cope'), (2.55, H + .8, 'ashlar'), (2.55, H + 1.05, 'ashlar'), (2.1, H + 1.1, 'ashlar'), (2.1, H + .4, 'ashlar'), (0, H + .4, None)], 0, 360, 20)
lathe(b, [(.0, H + .4), (.95, H + .4), (1.05, H + 1.5), (.7, H + 1.6), (.62, H + 2.3), (0, H + 3.2)], ['brass', 'brass', 'brass', 'ark_lamp', 'ark_lamp'], 12, T(x, y, 0))          # the fire basket
k = S_(6, 8); [marble_column(b, T(x, y, 0) @ rotz(360 * (i + .5) / k) @ T(1.62, 0, 0), H + .4, H + 3.9, .17, 8) for i in range(k)]
turnp(b, T(x, y, 0), [(0, H + 3.88, 'ashlar'), (1.85, H + 3.9, 'ashlar'), (2.05, H + 4.1, 'inlay'), (2.05, H + 4.7, 'cope'), (2.2, H + 4.8, 'ashlar'), (2.2, H + 5.0, 'ashlar'), (1.8, H + 5.1, None)], 0, 360, 20); cupola(b, x, y, H + 5.05, 1.75, 12, 2, S_('ark_ashlar', 'gold'), S_(1.1, 1.3))
# a small bollard light on the quay side of the smoking yard
for x_, y_ in ((9.0, 9.0), (9.0, 3.2)) if TIER == 3 else ((9.0, 9.0),): tower_(b, x_, y_, .75, .2, 5.2, ((3.6, 'inlay', .6),), 12, .15, .8); lantern_(b, x_, y_, 5.4, .72, 1.5, 6, 8, mat=S_('ark_ashlar', 'ark_dome'))
