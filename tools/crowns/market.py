# The Market becomes a trading dome of Bukhara (Toqi Zargaron): four arches over the crossing, small domes at the corners, one tall ribbed dome.
strike(-12, 12, -12, 12, 8.3, 30); strike(8.7, 12, -12, 12, 1.5, 30); strike(-12, -8.7, -12, 12, 1.5, 30); strike(-12, 12, 8, 12, 1.5, 30); strike(-12, -5.7, -12, -8.6, .6, 30); strike(8.2, 12, -12, 12, 6, 30); strike(-12, -8.3, -12, 12, 6, 30); strike(5.8, 12, -12, -7.9, .6, 30); strike(7, 12, -12, -4.2, 5, 30)
strike(-3.3, 2.6, -12, -8.6, 1, 30); strike(-5, 5, -12, -8.6, 6.9, 30); strike(-3.1, -2, -12, 3.2, 5.75, 8.7); strike(1.8, 2.6, -12, 3.2, 5.75, 8.7)      # its masts and strings of lanterns
a_ = 17.6 * .33; N = rotz(180) @ T(0, -8.1, 0); P_ = [(a_, 0)] + arch_pts(a_, under(10.0, a_, 4.8), 8) + [(-a_, 0)]      # a lattice closes the arch at the back, behind the shelves
for d in (0, .12): b.face_o([N @ V((x, d, c)) for x, c in P_], 'ark_window', dirv(N, (0, -1 if d == 0 else 1, 0)), P_)
if TIER == 2:
    z = chortoq(b, 0, 0, 0, 17.6, 10.0, False, open_=.33); greatdome(b, 0, 0, z, 6.8, 2.1, 16, 'ark_ashlar', 8, .84)
    for n, f in ((12, .84), (6, .46)):                                      # caps of thick glass let the day in
        for i in range(n): a = TAU * (i + .5) / n; q = 6.6 * f; c = z + 4.0 + 6.6 * .84 * 1.12 * math.sqrt(1 - f * f) + .1; lathe(b, [(.62, c - .4), (.62, c + .1), (.46, c + .15), (.3, c + .42), (0, c + .5)], ['limestone', 'limestone', 'dome_plain', 'dome_plain'], 7, T(q * math.cos(a), q * math.sin(a), 0))
    for x in (-6.9, 6.9):
        for y in (-6.9, 6.9): cupola(b, x, y, z + .7, 1.35, 12, 2, 'ark_ashlar', neck=[(1.6, z - .1, 'ashlar'), (1.6, z + .2, 'inlay'), (1.6, z + .55, 'ashlar'), (1.35, z + .7, None)])
else:
    z = chortoq(b, 0, 0, 0, 17.6, 10.0, False, open_=.33); q = greatdome(b, 0, 0, z, 6.6, 3.2, 24, windows=12)
    for x in (-7.0, 7.0):
        for y in (-7.0, 7.0): lantern_(b, x, y, z + .3, 1.25, 2.6, 6, 12, mat='gold')
    for k in range(4): pishtaq(rotz(90 * k) @ T(0, -9.25, 0), 12.4, 13.2, d=.55, a=5.4, spring=5.6, posts=False, crest=False, look='carved')
