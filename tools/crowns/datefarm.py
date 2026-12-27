# The Date Grove: over the palms rises the great white press house of a Sistan village, a big dome with wind scoops round it, beside a drying terrace on arches; garden walls with corner towers round the grove (Shahdad, Bam).
strike(-10.6, 10.8, -1.4, 10.8, 5.0, 11)
# the press house
X0, X1, Y0, Y1, h = -10.3, .7, -.1, 10.7, S_(9.6, 10.6); x, y = (X0 + X1) / 2, (Y0 + Y1) / 2
arcade_(b, T(x, Y0 - .25, 0), X1 - X0, h, 3, .6, crest=False, a=1.25); arcade_(b, T(X0 - .1, y, 0) @ rotz(-90), Y1 - Y0, h, 3, .6, fill='ark_window', crest=False); arcade_(b, T(x, Y1 + .1, 0) @ rotz(180), X1 - X0, h, 3, .6, fill='ark_window', crest=False); arcade_(b, T(X1 + .1, y, 0) @ rotz(90), Y1 - Y0, h, 3, .6, fill='ark_bond', crest=False)
b.face_o([V(p) for p in ((X0, Y0, h + .9), (X1, Y0, h + .9), (X1, Y1, h + .9), (X0, Y1, h + .9))], 'ark_ashlar', (0, 0, 1)); t = h + .9
if TIER == 2:
    turnp(b, T(x, y, 0), [(5.3, t - .05, 'ashlar'), (5.3, t + .9, 'cable'), (5.2, t + 1.1, 'inlay'), (5.2, t + 1.7, 'ashlar'), (4.8, t + 1.9, None)], 0, 360, 28); cupola(b, x, y, t + 1.8, 4.75, 20, 2, 'ark_ashlar', 1.08)
    for i in range(6): N = T(x, y, t + 5.4) @ rotz(60 * i + 30) @ T(0, -4.6, 0); box(b, -.45, .45, -.35, 1.6, -.2, 1.5, 'ark_ashlar', N); b.face_o([N @ V((p, -.37, c)) for p, c in ((-.28, .2), (.28, .2), (.28, 1.2), (-.28, 1.2))], 'dark', dirv(N, (0, -1, 0)))       # scoops that catch the wind, as on the domes of Sistan
else:
    q = greatdome(b, x, y, t, 4.9, 3.2, 20, 'ark_ashlar', 10)
    for a, c in ((X0 + 1.1, Y0 + .9), (X1 - 1.0, Y0 + .9), (X0 + 1.1, Y1 - 1.0), (X1 - 1.0, Y1 - 1.0)): lantern_(b, a, c, t + .4, .95, 2.0, 6, 8, mat='gold')
# the drying terrace on open arches, trays of dates lying in the sun
U0, U1, k = .9, 10.6, S_(5.8, 6.6); arcade_(b, T((U0 + U1) / 2, Y0 - .1, 0), U1 - U0, k, 3, .7, crest=False); arcade_(b, T(U1, y, 0) @ rotz(90), Y1 - Y0, k, 3, .7, crest=False); arcade_(b, T((U0 + U1) / 2, Y1, 0) @ rotz(180), U1 - U0, k, 3, .7, crest=False); [b.face_o([V(p) for p in ((U0, Y0, c), (U1, Y0, c), (U1, Y1, c), (U0, Y1, c))], m, (0, 0, d)) for c, d, m in ((k + .92, 1, 'ark_ashlar'), (k - .02, -1, 'cedar_carved'))]
for i in range(2):
    for j in range(3): a, c = U0 + 1.9 + 3.6 * i, Y0 + 1.6 + 3.1 * j; box(b, a - 1.5, a + 1.5, c - 1.15, c + 1.15, k + .9, k + 1.2, 'cedar', top='dates')
for i in range(3): hanging_lamp(b, U0 + 1.6 + 3.2 * i, Y0 + .9, k, .9, .8)
windcatcher(b, T(U1 - 1.5, Y1 - 1.5, 0), S_(2.4, 2.9), S_(15.5, 20.5), 0, 3)
if TIER == 3: windcatcher(b, T(X1 + 1.4, Y1 - 1.2, 0), 2.2, 24.0, 0, 3)
rim(2.2)
for a in (-19.0, 19.0):
    for c in (-19.0, 19.0): r = .95; tower_(b, a, c, r, 0, S_(5.2, 7.0), ((3.4, 'inlay', .7),), 14, .25, 1.2); q = S_(5.2, 7.0); cupola(b, a, c, q + .4, .95, 10, 2, S_('ark_ashlar', 'ark_dome'), neck=[(1.2, q - .1, 'ashlar'), (1.2, q + .2, 'ashlar'), (.95, q + .4, None)])
pishtaq(T(0, -20.1, 0), 7.0, S_(8.4, 11.0), d=1.2, a=2.1, spring=S_(3.4, 5.0), crest=False, posts=False, look='plain')
