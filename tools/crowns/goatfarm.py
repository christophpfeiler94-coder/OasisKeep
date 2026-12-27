# The Goat Farm gets a pigeon tower of Isfahan: a battered drum in bands of ochre and white, pepper pots round its rim, a smaller drum half as high again; the byre behind arches.
H, R = S_(14.0, 16.5), S_(5.3, 5.8); X, Y = -9.2, 9.2
strike(-16, -4.0, 4.3, 16, .45, 20); strike(-16, -4.0, 2, 4.3, 3.4, 20); strike(-16, 3.2, 2, 16, 7.4, 13); strike(-16, 2.3, 2, 5.4, .8, 9)          # the thatch and its poles
def pepper(x, y, z, r, h):
    """A pepper pot: a drum pierced like a honeycomb for the pigeons, under a small dome."""
    M = T(x, y, 0); t = z + h; turnp(b, M, [(r * 1.25, z, 'ashlar'), (r * 1.25, z + .25, 'ashlar'), (r, z + .35, 'limewash' if TIER == 2 else 'ashlar'), (r, t - .35, 'ashlar'), (r * 1.3, t - .1, 'ashlar'), (r * 1.3, t + .15, 'ashlar'), (r * .95, t + .2, 'gold' if TIER == 3 else 'ashlar'), (r * 1.0, t + r * .45, 'gold' if TIER == 3 else 'ashlar'), (r * .66, t + r * 1.0, 'gold' if TIER == 3 else 'ashlar'), (r * .16, t + r * 1.4, 'gold'), (0, t + r * 2.3, None)], 0, 360, 10, .05)
    for i in range(10):
        for j in range(2): q, w = .24 * r, (h - .9) / 2; N = M @ rotz(36 * i + 18 * j) @ T(0, -r * (.96 if j else .96) - .03, z + .5 + w * j); b.face_o([N @ V((a, -.02, c)) for a, c in ((-q, w * .1), (q, w * .1), (q, w * .55), (0, w * .85), (-q, w * .55))], 'dark', dirv(N, (0, -1, 0)))
def drum(x, y, z, r, h, seg, n, bat):
    """One drum of the tower, its rim on a corbelled cornice. n: how many bands."""
    k = lambda t: r + bat * (1 - t); p = [(k(0) + .25, z, 'ashlar'), (k(0) + .25, z + .9, 'cable'), (k(0) + .2, z + 1.15, 'ashlar')]
    for i in range(n):
        a, c = z + 1.3 + (h - 1.3) * i / n, z + 1.3 + (h - 1.3) * (i + 1) / n; t = (c - z) / h; e = S_(.9, 1.3)
        p += [(k((a - z) / h), a, 'bond'), (k(t), c - e - .3, 'cable'), (k(t) + .13, c - e, 'plain'), (k(t) + .13, c - e + .16, S_('inlay', 'stars')), (k(t) + .1, c - .22, 'cope'), (k(t) + .2, c - .05, 'ashlar')]
    t = z + h; p += [(r + .15, t, 'ashlar'), (r + .75, t + .55, 'inlay'), (r + .75, t + 1.1, 'cope'), (r + .9, t + 1.2, 'ashlar'), (r + .9, t + 1.45, 'ashlar'), (r + .3, t + 1.5, 'ashlar'), (r + .3, t + .8, 'ashlar'), (0, t + .8, None)]
    turnp(b, T(x, y, 0), p, 0, 360, seg); return t + 1.4
q = drum(X, Y, 0, R - .8, H, 28, S_(3, 3), .85)
n = S_(6, 8); [pepper(X + (R - .28) * math.cos(TAU * (i + .5) / n), Y + (R - .28) * math.sin(TAU * (i + .5) / n), q, .68, S_(1.9, 2.4)) for i in range(n)]
r2 = R * S_(.42, .46); q2 = drum(X, Y, q - .8, r2, H * S_(.36, .42), 20, S_(1, 2), .25)
if TIER == 2: cupola(b, X, Y, q2 - .1, r2 * .98, 12, 2, 'ark_ashlar')
else: lantern_(b, X, Y, q2 - .1, r2 * .82, 3.0, 8, 16)
for M in (T(X, Y, 0) @ rotz(a) for a in (0, 62)): N = M @ T(0, -R - .28, 0); arch_panel(b, 2.6, 4.6, .8, 2.2, .7, N, front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=4, back_face=False); b.face_o([N @ V((x_, .3, z_)) for x_, z_ in [(.8, 0)] + arch_pts(.8, 2.2, 4) + [(-.8, 0)]], 'cedar', dirv(N, (0, -1, 0)))
# the byre: three arches and a terrace over them
L0, L1 = -4.6, 2.6; arcade_(b, T((L0 + L1) / 2, 4.1, 0), L1 - L0, 8.0, S_(2, 2), .8, crest=False); hanging_lamp(b, -3.0, 6.5, 8.1, 1.2)
box(b, L0, L1, 4.8, 14.7, 8.0, 8.9, 'ark_ashlar', bottom=True); battlement(b, L0 - .2, L1 - .1, 4.1, 14.9, 8.9, 'fb', h=1.0, base=.6, gap=1.5, w=.4)
solid(b, -6.0, 2.6, 14.2, 15.0, [(.1, 0, 'ashlar'), (.1, .8, 'ashlar'), (0, .9, 'bond'), (0, 8.9, None)], 'bl')
# the farmhouse: a new coping on its walls, arches on the side that is seen, a pavilion for the cheeses on the third level
strike(2.4, 15.5, 4, 5.25, 9.6, 12.6); strike(14.2, 16, 4, 16, 9.5, 12.6); strike(2, 15.5, 14.3, 16, 9.5, 12.6); strike(2, 2.9, 4, 16, 9, 12.6)
solid(b, 2.45, 14.85, 4.75, 14.95, [(0, 9.2, 'ashlar'), (0, 9.9, 'cable'), (.1, 10.2, 'inlay'), (.1, 11.1, 'ashlar'), (.3, 11.4, 'cope'), (.3, 11.75, 'ashlar'), (-.55, 11.8, 'ashlar'), (-.55, 11.0, None)])
arcade_(b, T(14.72, 9.85, 0) @ rotz(90), 10.2, 9.0, 3, .5, fill='ark_window' if TIER == 3 else 'ark_bond', crest=False); arcade_(b, T(8.65, 14.72, 0) @ rotz(180), 12.4, 9.0, 3, .5, fill='ark_bond', crest=False)
battlement(b, 2.2, 15.1, 4.5, 15.2, 11.75, 'fblr', h=1.15, base=.01, gap=1.7, w=.42)
if TIER == 3:
    strike(2, 16, 4, 16, 11.9, 16)
    q = chortoq(b, 8.65, 9.85, 11.8, 7.6, 5.2, False, open_=.34); greatdome(b, 8.65, 9.85, q - .05, 3.0, 1.0, 16, windows=8); [hanging_lamp(b, 8.65 + s, 9.85, 16.8, 1.2, .8) for s in (-1.5, 1.5)]
else: [cupola(b, x, y, 12.5, .8, 8, 2, 'ark_ashlar', neck=[(1.0, 11.7, 'ashlar'), (1.0, 12.2, 'inlay'), (1.0, 12.45, 'ashlar'), (.8, 12.5, None)]) for x in (3.2, 14.1) for y in (5.5, 14.2)]
