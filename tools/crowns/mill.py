# The Mill: a windmill tower under a high ribbed helmet, a tiled gallery round its head, and behind it the tall wind walls of Nashtifan that gather the storm; the sails turn free before it.
X, Y = 1.1, 1.25; M = T(X, Y, 0)
strike(-8, 8, -5.5, 9.5, 18.05, 25); strike(-8, 8, -3.0, 9.5, 12.7, 18.1); strike(-8, -1.8, -5.5, 0, 12.7, 18.1); strike(4.0, 8, -5.5, 0, 12.7, 18.1)
# the head of the tower: a gallery on corbels wherever the sails do not pass, a drum of windows, the helmet
A0, A1 = -28, 208
turnp(b, M, [(5.9, 10.6, 'ashlar'), (6.0, 11.0, 'cable'), (6.0, 11.4, 'ashlar'), (6.9, 12.6, 'inlay'), (6.9, 13.5, 'cope'), (7.1, 13.6, 'ashlar'), (7.1, 13.9, 'ashlar'), (4.6, 13.95, None)], A0, A1, 24)
turnp(b, M, [(6.95, 13.9, 'braid'), (6.95, 14.9, 'cope'), (7.05, 15.0, 'ashlar'), (7.05, 15.25, 'ashlar'), (6.5, 15.3, 'ashlar'), (6.5, 13.9, None)], A0, A1, 24)
[corbel(b, M @ rotz(A0 + 90 + (A1 - A0) * (i + .5) / 13) @ T(0, -6.1, 0), 12.6, .75, 1.4, .5) for i in range(13)]
turnp(b, M, [(5.3, 12.2, 'ashlar'), (4.8, 12.9, 'bond'), (4.7, 17.6, 'ashlar'), (4.7, 18.3, None)], 0, 360, 28)
for i in range(7): N = M @ rotz(A0 + 90 + (A1 - A0) * (i + .5) / 7) @ T(0, -4.86, 14.0); q = .75; b.face_o([N @ V((a, -.02, c)) for a, c in [(q, 0)] + arch_pts(q, 2.0, 4) + [(-q, 0)]], 'ark_window', dirv(N, (0, -1, 0))); voussoirs(b, N, q, 2.0, .24, .2, 'ark_ashlar', 4, legs=2.0)
for i in range(S_(0, 8)): q = RAD(A0 + (A1 - A0) * (i + .5) / 8); marble_column(b, M @ T(6.7 * math.cos(q), 6.7 * math.sin(q), 0), 15.2, 18.6, .17, 8)
if TIER == 3: turnp(b, M, [(4.8, 18.4, 'ashlar'), (7.2, 18.5, 'inlay'), (7.2, 18.95, 'ashlar'), (4.6, 19.7, None)], A0, A1, 24)
turnp(b, M, [(4.3, 18.0, 'ashlar'), (4.75, 18.35, 'cable'), (4.75, 18.75, S_('inlay', 'stars')), (4.75, S_(19.5, 20.6), 'ashlar'), (4.85, S_(19.6, 20.7), 'ashlar'), (4.85, S_(19.9, 21.0), 'ashlar'), (4.3, S_(20.0, 21.1), None)], 0, 360, 28)
cupola(b, X, Y, S_(20.0, 21.1), 4.3, S_(12, 16), 2, S_('ark_ashlar', 'ark_dome'), S_(1.05, 1.4))
# the foot: buttresses with a tread of stone, joined by arches, round the back and the seen side
turnp(b, M, [(8.15, .9, 'ashlar'), (8.0, 1.8, 'cable'), (7.95, 2.2, 'ashlar'), (7.7, 2.4, None)], -40, 170, 20)
for a in (18, 54, 90, 126): N = M @ rotz(a + 90) @ T(0, -5.6, 0); slab(b, [(0, .8), (3.1, .8), (2.9, 4.0), (1.3, 9.6), (.6, 11.0), (0, 11.0)], .95, N @ rotz(-90), 'limestone')
turnp(b, M, [(6.85, 8.2, 'ashlar'), (6.95, 8.4, S_('inlay', 'stars')), (6.8, 9.5, 'ashlar'), (6.6, 9.7, None)], -40, 190, 24)
# the wind walls of Nashtifan behind: fins with slots between them, tied by beams
H = S_(15.0, 21.0); n = S_(6, 7)
for i in range(n):
    x = -9.9 + 19.4 * i / (n - 1); h = H - abs(i - (n - 1) / 2) * S_(0, 1.1); box(b, x - .35, x + .35, 9.0, 10.3, 0, h, 'ark_bond'); solid(b, x - .35, x + .35, 9.0, 10.3, [(0, h - .1, 'ashlar'), (.15, h, 'cope'), (.15, h + .4, 'ashlar'), (-.2, h + .6, None)]); cupola(b, x, 9.65, h + .5, .42, 6, 2, S_('ark_ashlar', 'gold'))
    if i: s = 19.4 / (n - 1); arch_panel(b, s - .7, 2.6, s / 2 - .55, .2, .7, T(x - s / 2, 9.3, h - 4.6 if x > 0 else h - 4.6 - S_(0, 1.1)), front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=5); box(b, x - s, x, 9.45, 9.75, 6.6, 6.95, 'cedar', bottom=True); arch_panel(b, s - .7, 3.4, s / 2 - .55, 1.0, .8, T(x - s / 2, 9.25, .0), front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=5)
