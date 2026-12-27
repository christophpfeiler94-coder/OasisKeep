# The Garden gets a pavilion of Eight Paradises (Hasht Behesht at Isfahan, the kushk of Eram): arches below, an airy storey of slim columns and wide eaves above; lamps in the niches behind the cascade (chini-khana), chattris at the terrace corners.
strike(-7, 7, 3.6, 10.2, 7.85, 15)
X, Y0, Y1, h = 6.35, 4.15, 9.75, S_(5.4, 6.2); z = 3.6; Ym = (Y0 + Y1) / 2
def eave(x0, x1, y0, y1, z, o=1.0, mat='roofglaze'):
    """A wide eave of glazed tile on little beams, its corners swept up."""
    P = lambda x, y, c: V((x, y, c)); xs, ys = (x0, x1), (y0, y1); K = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; S = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for i in range(4):
        (ax, ay), (bx, by) = K[i], K[(i + 1) % 4]; (sa, ta), (sb, tb) = S[i], S[(i + 1) % 4]; m = 6; n_ = (0, -1) if i == 0 else (1, 0) if i == 1 else (0, 1) if i == 2 else (-1, 0)
        for j in range(m):
            q = []; g = []
            for t in (j / m, (j + 1) / m): lift = .55 * abs(2 * t - 1) ** 3; ix, iy = ax + (bx - ax) * t, ay + (by - ay) * t; ex, ey = ax + sa * o + (bx + sb * o - ax - sa * o) * t, ay + ta * o + (by + tb * o - ay - ta * o) * t; q.append((V((ix, iy, z + .75)), V((ex, ey, z - .1 + lift)))); g.append((ix if n_[0] == 0 else iy))
            (a0, e0), (a1, e1) = q; b.face_o([e0, e1, a1, a0], mat, (n_[0], n_[1], 1.6), [(g[0], 0), (g[1], 0), (g[1], 1.2), (g[0], 1.2)]); d = V((0, 0, -.22)); b.face_o([e0 + d, e1 + d, a1 + d * 3, a0 + d * 3], 'cedar_carved', (0, 0, -1)); b.face_o([e0 + d, e1 + d, e1, e0], 'gold' if TIER == 3 else 'ark_ashlar', (n_[0], n_[1], 0))
# the ground storey: a high arch between two lower ones, open to the carpets inside
W = 5.2; w2 = X - W / 2
for N in (T(0, Y0, z), T(0, Y1, z) @ rotz(180)):
    arch_panel(b, W, h, 1.95, h * .38, .7, N, front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=8, top=False); voussoirs(b, N, 1.95, h * .38, .24, .14, 'ark_ashlar', 8, legs=h * .38)
    for s in (-1, 1): F = N @ T(s * (W / 2 + w2 / 2), 0, 0); arch_panel(b, w2, h, 1.25, h * .40, .7, F, front='ark_bond', reveal='ark_ashlar', back='ark_ashlar', n=6, top=False); voussoirs(b, F, 1.25, h * .40, .2, .12, 'ark_ashlar', 6, legs=h * .4)
for s, u in ((-1, -90), (1, 90)): N = T(s * X, Ym, z) @ rotz(u); arch_panel(b, Y1 - Y0, h, 1.75, h * .4, .6, N, front='ark_bond', reveal='ark_ashlar', back='ark_ashlar', n=6, top=False); voussoirs(b, N, 1.75, h * .4, .2, .12, 'ark_ashlar', 6, legs=h * .4)
b.face_o([V(p) for p in ((-X, Y0, z + h - .02), (X, Y0, z + h - .02), (X, Y1, z + h - .02), (-X, Y1, z + h - .02))], 'cedar_carved', (0, 0, -1)); t = z + h
solid(b, -X, X, Y0, Y1, [(0, t - .05, 'ashlar'), (.12, t + .05, S_('inlay', 'stars')), (.12, t + .7, 'cope'), (.3, t + .8, 'ashlar'), (.3, t + 1.05, 'ashlar'), (-.3, t + 1.1, None)]); t += 1.08; b.face_o([V(p) for p in ((-X, Y0, t), (X, Y0, t), (X, Y1, t), (-X, Y1, t))], 'ark_ashlar', (0, 0, 1))
[hanging_lamp(b, x, Y0 + 1.4, z + h, .8, .7) for x in (-4.4, 0, 4.4)]
# the storey of columns round a room with glowing windows
u, v0, v1, g = X - 1.0, Y0 + .5, Y1 - .4, S_(3.9, 4.6)
for x in S_((-u, -u * .4, u * .4, u), (-u, -u * .62, -u * .24, u * .24, u * .62, u)):
    for y in (v0, v1): marble_column(b, T(x, y, 0), t, t + g, .17, 8)
box(b, -u + 1.3, u - 1.3, v0 + 1.2, v1 - .9, t, t + g, 'ark_ashlar')
for N, L, n in ((T(0, v0 + 1.2, t), 2 * u - 2.6, 3), (T(0, v1 - .9, t) @ rotz(180), 2 * u - 2.6, 3), (T(u - 1.3, (v0 + v1) / 2 + .15, t) @ rotz(90), v1 - v0 - 2.1, 1), (T(-u + 1.3, (v0 + v1) / 2 + .15, t) @ rotz(-90), v1 - v0 - 2.1, 1)):
    for i in range(n): F = N @ T(-L / 2 + L / n * (i + .5), 0, .15); q = .85; b.face_o([F @ V((p, -.03, c)) for p, c in [(q, 0)] + arch_pts(q, g * .42, 5) + [(-q, 0)]], 'ark_window', dirv(F, (0, -1, 0))); voussoirs(b, F, q, g * .42, .2, .14, 'ark_ashlar', 5, legs=g * .42)
for N, L in ((T(0, Y0 + .25, 0), 2 * X - .5), (T(X - .25, Ym, 0) @ rotz(90), Y1 - Y0 - .5)): box(b, -L / 2, L / 2, 0, .22, t + .75, t + .95, 'ark_ashlar', N, bottom=True); [box(b, -L / 2 + L * i / 12 - .07, -L / 2 + L * i / 12 + .07, .04, .18, t, t + .8, 'ark_ashlar', N) for i in range(13)]
t += g; box(b, -u - .3, u + .3, v0 - .3, v1 + .3, t - .05, t + .4, 'cedar_carved', bottom=True); eave(-u - .3, u + .3, v0 - .3, v1 + .3, t + .45, 1.05); t += 1.15
solid(b, -u - .3, u + .3, v0 - .3, v1 + .3, [(0, t - .2, 'inlay'), (0, t + .35, 'cope'), (.1, t + .4, 'ashlar'), (.1, t + .55, 'ashlar'), (-.3, t + .6, None)]); b.face_o([V(p) for p in ((-u, v0, t + .55), (u, v0, t + .55), (u, v1, t + .55), (-u, v1, t + .55))], 'ark_ashlar', (0, 0, 1)); t += .55
if TIER == 2: cupola(b, 0, Ym, t + .9, 1.95, 14, 2, 'ark_dome', 1.0, neck=[(2.3, t - .05, 'ashlar'), (2.1, t + .2, 'inlay'), (2.1, t + .75, 'ashlar'), (1.95, t + .9, None)])
else:
    greatdome(b, 0, Ym, t, 2.2, 1.5, 16, windows=8)
    for x in (-u + .7, u - .7): lantern_(b, x, Ym, t + .35, .95, 1.6, 6, 10, mat='gold')
# chini-khana: lamps in rows of niches on the face of the terrace, either side of the water
for s in (-1, 1):
    N = T(s * 4.1, 2.18, .75); box(b, -2.3, 2.3, 0, .3, 0, 2.85, 'ark_ashlar', N)
    for i in range(5):
        for j in range(2): F = N @ T(-1.8 + .9 * i, -.03, .3 + 1.25 * j); q = .27; b.face_o([F @ V((p, 0, c)) for p, c in [(q, 0)] + arch_pts(q, .5, 3) + [(-q, 0)]], 'ark_window', dirv(F, (0, -1, 0))); voussoirs(b, F, q, .5, .1, .08, 'ark_ashlar', 3, legs=.5)
def chattri(x, y, z, r, h, tile):
    for i in range(4): marble_column(b, T(x, y, 0) @ rotz(90 * i + 45) @ T(r * 1.1, 0, 0), z, z + h, .13, 6)
    turnp(b, T(x, y, 0), [(r * 1.4, z - .05, 'ashlar'), (r * 1.4, z + .15, 'ashlar'), (0, z + .16, None)], 0, 360, 12); turnp(b, T(x, y, 0), [(0, z + h - .02, 'ashlar'), (r * 1.3, z + h, 'inlay'), (r * 1.3, z + h + .4, 'ashlar'), (r * 1.7, z + h + .45, 'ashlar'), (r * 1.7, z + h + .58, 'ashlar'), (r, z + h + .9, None)], 0, 360, 12); return cupola(b, x, y, z + h + .85, r, 10, 2, tile, 1.1)
for x in (-9.0, 9.0): strike(x - 1, x + 1, 2.0, 4.0, 3.75, 6); solid(b, x - .95, x + .95, 2.1, 4.0, [(0, .4, 'bond'), (0, 3.6, 'ashlar'), (.12, 3.7, 'cope'), (.12, 4.0, 'ashlar'), (-.4, 4.05, None)]); b.face_o([V((x + p, 3.05 + q, 4.02)) for p, q in ((-.9, -.9), (.9, -.9), (.9, .9), (-.9, .9))], 'ark_ashlar', (0, 0, 1)); chattri(x, 3.05, 4.05, .8, S_(2.4, 3.0), S_('ark_ashlar', 'ark_dome'))
for x in (-2.9, 2.9): solid(b, x - .75, x + .75, -9.95, -8.5, [(0, 0, 'bond'), (0, 2.4, 'ashlar'), (.12, 2.5, 'cope'), (.12, 2.8, 'ashlar'), (-.3, 2.85, None)]); strike(x - 1.2, x + 1.2, -10.2, -8.3, 1.2, 4); chattri(x, -9.2, 2.85, .62, S_(2.0, 2.7), S_('ark_ashlar', 'gold'))
