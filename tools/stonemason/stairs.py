# The stairs up to the wall in the stone of the keep: nine steps up to +x beside a parapet, as high and as long as those of ../stone/build.py, for
# the game slides and stretches them to their wall.
def build():
    b = part('Stairs'); n, x0, x1, y0, y1, y2, top = 9, -4.5, 4.45, 2.65, -2.12, -3.06, 8.7; rise, go = top / n, 6 / n
    for k in range(n):
        a = x0 + k * go; e = a + go if k < n - 1 else x1; z = rise * (k + 1)
        b.face_o([V(p) for p in ((a, y1, z), (e, y1, z), (e, y0, z), (a, y0, z))], 'limestone', (0, 0, 1)); b.face_o([V(p) for p in ((a - .10, y1, z - .26), (a - .10, y0, z - .26), (a - .10, y0, z), (a - .10, y1, z))], 'limestone', (-1, 0, 0))
        b.face_o([V(p) for p in ((a - .10, y1, z), (a, y1, z), (a, y0, z), (a - .10, y0, z))], 'limestone', (0, 0, 1)); b.face_o([V(p) for p in ((a, y1, z - rise), (a, y0, z - rise), (a, y0, z - .26), (a, y1, z - .26))], 'limestone', (-1, 0, 0))
        b.face_o([V(p) for p in ((a, y0, 0), (e, y0, 0), (e, y0, z), (a, y0, z))], 'ark_bond', (0, 1, 0), [(a, 0), (e, 0), (e, z), (a, z)])
    b.face_o([V(p) for p in ((x1, y1, 0), (x1, y0, 0), (x1, y0, top), (x1, y1, top))], 'ark_bond', (1, 0, 0), [(y1, 0), (y0, 0), (y0, top), (y1, top)]); b.face_o([V(p) for p in ((1.6, y1, 0), (x1, y1, 0), (x1, y1, top), (1.6, y1, top))], 'ark_bond', (0, -1, 0), [(1.6, 0), (x1, 0), (x1, top), (1.6, top)])
    lo, hi = (-3.6, 3.1), (1.7, 8.35); line = lambda x: lo[1] + (x - lo[0]) * (hi[1] - lo[1]) / (hi[0] - lo[0])                                     # the parapet and its coping
    for y, s in ((y2, -1), (y1, 1)): b.face_o([V(p) for p in ((lo[0], y, 0), (hi[0], y, 0), (hi[0], y, hi[1]), (lo[0], y, lo[1]))], 'ark_bond', (0, s, 0), [(lo[0], 0), (hi[0], 0), (hi[0], hi[1]), (lo[0], lo[1])])
    for i in range(3):
        a, c = lo[0] + (hi[0] - lo[0]) * i / 3 + .02, lo[0] + (hi[0] - lo[0]) * (i + 1) / 3 - .02; P = lambda x, y, z: V((x, y, line(x) + z)); g = .10
        for q, w in ((((a, y2 - g, -.05), (c, y2 - g, -.05), (c, y2 - g, .30), (a, y2 - g, .30)), (0, -1, 0)), (((a, y1 + g, -.05), (c, y1 + g, -.05), (c, y1 + g, .30), (a, y1 + g, .30)), (0, 1, 0)), (((a, y2 - g, .30), (c, y2 - g, .30), (c, y1 + g, .30), (a, y1 + g, .30)), (-.5, 0, 1))): b.face_o([P(*k) for k in q], 'limestone', w)
    for x, h in ((-4.1, 3.9), (1.65, 9.4)):                                # a post at either end, a ball of stone or a small dome on it
        box(b, x, x + 1.0, y2 - .04, y1 + .04, 0, h, 'limestone'); box(b, x - .1, x + 1.1, y2 - .14, y1 + .14, h, h + .36, 'limestone', bottom=True); c = T(x + .5, (y1 + y2) / 2, h + .34)
        lathe0(b, [(.36, 0), (.42, .18), (.40, .42), (.28, .66), (.10, .84), (0, 1.15)], 'ark_dome' if TIER == 3 else 'ark_ashlar', 12, c)
def after(): pass
