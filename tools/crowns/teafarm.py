# The Tea Garden: tea came along the road from China, and so did this pavilion; the tiered mosque of Zharkent (and Karakol's Dungan mosque): storey on storey under wide glazed eaves with swept corners.
strike(-9, 10, -4.6, 9, 9.3, 15); strike(-9, 10.4, 3.5, 9, 6.0, 15)
def eave(x0, x1, y0, y1, z, o, top, rise, mat='roofglaze'):
    """One roof: glazed slopes from the wall above down to eaves whose corners sweep up; top: how far in the next wall stands."""
    K = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; S = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; D = [(0, -1), (1, 0), (0, 1), (-1, 0)]; m = 8
    pt = lambda i, t, f: (lambda A, B, sa, sb: V((A[0] + sa[0] * f + (B[0] + sb[0] * f - A[0] - sa[0] * f) * t, A[1] + sa[1] * f + (B[1] + sb[1] * f - A[1] - sa[1] * f) * t, 0)))(K[i], K[(i + 1) % 4], S[i], S[(i + 1) % 4]); up = lambda t: 1.15 * abs(2 * t - 1) ** 3.2
    for i in range(4):
        for j in range(m):
            t0, t1 = j / m, (j + 1) / m; R = []
            for t in (t0, t1): R.append([pt(i, t, -top) + V((0, 0, z + rise)), pt(i, t, (o - top) * .42) + V((0, 0, z + rise * .36 + up(t) * .25)), pt(i, t, o) + V((0, 0, z + up(t)))])
            w = V((D[i][0], D[i][1], 1.2)); g = lambda p: p.x if D[i][0] == 0 else p.y
            for a in range(2): b.face_o([R[0][a], R[0][a + 1], R[1][a + 1], R[1][a]], mat, w, [(g(R[0][a]), 2.4 - 1.3 * a), (g(R[0][a + 1]), 1.1 - 1.1 * a), (g(R[1][a + 1]), 1.1 - 1.1 * a), (g(R[1][a]), 2.4 - 1.3 * a)])
            d = V((0, 0, -.3)); q = [pt(i, t, 0) + V((0, 0, z - .1)) for t in (t0, t1)]; b.face_o([R[0][2] + d, R[1][2] + d, q[1], q[0]], 'cedar_carved', (0, 0, -1)); b.face_o([R[0][2] + d, R[1][2] + d, R[1][2], R[0][2]], S_('cedar', 'gold'), w)
        c0, c1, c2 = (pt(i, 0, f) + V((0, 0, h_ + .06)) for f, h_ in ((-top, z + rise), ((o - top) * .42, z + rise * .36 + .29), (o, z + 1.15))); tube(b, [c0, c1, c2, c2 + V((S[i][0] * .35, S[i][1] * .35, .5))], .14, S_('cedar', 'gold'), 5)
def storey(x, y, wx, wy, z, h, n, m, fill, r=.24):
    """An open walk of red cedar columns round a room with lattices."""
    for i in range(n): [rod(b, (x - wx + 2 * wx * i / (n - 1), y + s * wy, z), (x - wx + 2 * wx * i / (n - 1), y + s * wy, z + h), r, 'cedar', 8) for s in (-1, 1)]
    for j in range(1, m - 1): [rod(b, (x + s * wx, y - wy + 2 * wy * j / (m - 1), z), (x + s * wx, y - wy + 2 * wy * j / (m - 1), z + h), r, 'cedar', 8) for s in (-1, 1)]
    box(b, x - wx - .25, x + wx + .25, y - wy - .25, y + wy + .25, z + h - .75, z + h, 'cedar_carved', bottom=True)
    if fill:
        ex, ey = wx - 1.1, wy - 1.1; box(b, x - ex, x + ex, y - ey, y + ey, z, z + h - .7, 'ark_ashlar')
        for N, L, k in ((T(x, y - ey, z), 2 * ex, n - 1), (T(x, y + ey, z) @ rotz(180), 2 * ex, n - 1), (T(x + ex, y, z) @ rotz(90), 2 * ey, m - 1), (T(x - ex, y, z) @ rotz(-90), 2 * ey, m - 1)):
            for i in range(k): F = N @ T(-L / 2 + L / k * (i + .5), -.04, .3); q = min(.8, L / k * .36); c = h * .40; b.face_o([F @ V((p, 0, u)) for p, u in [(q, 0)] + arch_pts(q, c, 4) + [(-q, 0)]], 'ark_window', dirv(F, (0, -1, 0))); voussoirs(b, F, q, c, .16, .1, 'ark_ashlar', 4, legs=c)
        for N, L in ((T(x, y - wy, 0), 2 * wx), (T(x + wx, y, 0) @ rotz(90), 2 * wy), (T(x - wx, y, 0) @ rotz(-90), 2 * wy)): box(b, -L / 2, L / 2, -.06, .06, z + .85, z + 1.05, 'cedar', N, bottom=True); box(b, -L / 2, L / 2, -.04, .04, z + .1, z + .7, 'cedar_carved', N)
x, y, wx, wy = .9, 1.9, 9.6, 7.2; h = 10.4
# the ground storey stands on tall columns round the old tea house: the drying racks and the door stay in the open under it
for i in range(5):
    for s in (-1, 1): X_ = x - wx + .4 + (2 * wx - .8) * i / 4; Y_ = y + s * (wy - .3); (talar_column(b, X_, Y_, .3, h - .7, .27, 9))
for s in (-1, 1): talar_column(b, x + s * (wx - .4), y, .3, h - .7, .27, 9)
arcade_(b, T(x, y + wy - 1.0, 0) @ rotz(180), 2 * wx - 2, h - 1.6, 4, .4, fill='ark_window', crest=False)
box(b, x - wx, x + wx, y - wy, y + wy, h - .75, h, 'cedar_carved', bottom=True); eave(x - wx, x + wx, y - wy, y + wy, h, 1.3, 2.2, 2.3); z = h + 2.25; b.face_o([V((x + p, y + q, z - .04)) for p, q in ((-wx + 2, -wy + 2), (wx - 2, -wy + 2), (wx - 2, wy - 2), (-wx + 2, wy - 2))], 'ark_ashlar', (0, 0, 1))
wx, wy = wx - 2.5, wy - 2.3; storey(x, y, wx, wy, z, 4.9, 5, 4, True); z += 4.9
if TIER == 3: eave(x - wx, x + wx, y - wy, y + wy, z, 1.6, 1.7, 2.0); z += 1.95; wx, wy = wx - 2.0, wy - 1.35; storey(x, y, wx, wy, z, 4.4, 4, 3, True, .2); z += 4.4
# the last roof draws up to a point
o = S_(1.6, 1.6); top = min(wx, wy) * .74; eave(x - wx, x + wx, y - wy, y + wy, z, o, top, 2.6); q = z + 2.55; ex, ey = wx - top, wy - top
solid(b, x - ex, x + ex, y - ey, y + ey, [(.25, q - .1, 'ashlar'), (.25, q + .3, 'ashlar'), (0, q + .35, 'ashlar'), (0, q + .5, None)], c=.05); lantern_(b, x, y, q + .5, 1.0, S_(1.7, 2.2), 6, 10, mat=S_('ark_dome', 'gold'))
for s in (-1, 1): hanging_lamp(b, x + s * 7, y - 7.2, h - .8, 1.2, 1.0)
rim(1.8, 6.0)
for a in (-19.0, 19.0):
    for c in (-19.0, 19.0): solid(b, a - .9, a + .9, c - .9, c + .9, [(.12, 0, 'ashlar'), (.12, .7, 'ashlar'), (0, .8, 'bond'), (0, 3.2, 'cope'), (.2, 3.4, 'ashlar'), (.2, 3.7, 'ashlar'), (-.4, 3.75, None)]); [rod(b, (a + p, c + q, 3.7), (a + p, c + q, 5.9), .12, 'cedar', 6) for p in (-.65, .65) for q in (-.65, .65)]; box(b, a - .55, a + .55, c - .55, c + .55, 3.7, 5.0, 'ark_lamp' if TIER == 3 else 'ark_window'); (turnp(b, T(a, c, 0) @ rotz(45), [(0, 5.9, 'cedar_carved'), (2.0, 5.95, 'cedar'), (2.05, 6.15, 'roofglaze'), (1.0, 6.7, 'roofglaze'), (.15, 7.7, None)], 0, 360, 4), spire(b, 7.5, T(a, c, 0), .45))
for s in (-1, 1): rod(b, (s * 2.7, -19.5, 0), (s * 2.7, -19.5, S_(6.4, 7.4)), .3, 'cedar', 10); turnp(b, T(s * 2.7, -19.5, 0), [(.6, 0, 'ashlar'), (.6, .8, 'ashlar'), (.3, 1.1, None)], 0, 360, 10)
H = S_(6.2, 7.2); box(b, -3.4, 3.4, -19.75, -19.25, H - 1.5, H - .9, 'cedar_carved', bottom=True); box(b, -3.6, 3.6, -19.8, -19.2, H - .3, H + .2, 'cedar_carved', bottom=True); eave(-3.2, 3.2, -19.75, -19.25, H + .25, .75, .1, 1.0)
