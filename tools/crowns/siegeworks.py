# The Siege Works: the engine hall. The covered slips of the Arsenal of Venice under the ribs of a Persian bazaar: a vaulted shop over the drawing floor,
# a tall cage of ribs round the building scaffold; the third level throws the open arches of Ctesiphon across the whole yard, high over the engines.
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
strike(-4.9, 3.6, 5.0, 14.4, 11.9, 16.5)
def ribarch(mb, M, a, spring, w, t, mat='ark_ashlar', n=9, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, -t / 2, mat), (0, t / 2, mat), (w, t / 2, mat), (w, -t / 2, mat), (0, -t / 2, None)], n, k, legs)      # a free arch, whole all round
def pier(mb, x, y, z1, w=1.2, d=1.4):
    solid(mb, x - w / 2, x + w / 2, y - d / 2, y + d / 2, [(.12, 0, 'ashlar'), (.12, 1.2, 'cope'), (.12, 1.5, 'ashlar'), (0, 1.6, 'bond'), (0, z1 - 1.7, 'ashlar'), (.1, z1 - 1.6, S_('inlay', 'stars')), (.1, z1 - .7, 'ashlar'), (.22, z1 - .6, 'cope'), (.22, z1 - .1, 'ashlar'), (-.3, z1, None)], c=.08); mb.face_o([V((x + p * w / 2, y + q * d / 2, z1 - .05)) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'ark_ashlar', (0, 0, 1))
def slip(mb, cx, a, spring, ys, shell=None, w=.75, t=.9):
    """A covered slip: pointed ribs on piers one behind another along y, a ridge that ties them, a shell between if wanted."""
    n = 9
    for y in ys: ribarch(mb, T(cx, y, 0), a, spring, w, t, n=n); [pier(mb, cx + s * (a + w / 2), y, spring + .05, w + .3, t + .35) for s in (-1, 1)]
    top = spring + a * 1.265 + w; box(mb, cx - .3, cx + .3, ys[0] - .4, ys[-1] + .4, top - .35, top + .15, 'limestone', bottom=True); [turnp(mb, T(cx, y, 0), [(.5, top + .1, 'ashlar'), (.5, top + .5, 'ashlar'), (.2, top + .7, 'gold'), (.42, top + 1.2, 'gold'), (.12, top + 1.7, 'gold'), (0, top + 2.7, None)], 0, 360, 8) for y in ys]
    for y0, y1 in zip(ys, ys[1:]):                                             # purlins of cedar, and the shell on them
        o = arch_pts(a + w * .45, spring, n)
        for k in (3, 6, len(o) - 4, len(o) - 7): beam(mb, (cx + o[k][0], y0, o[k][1]), (cx + o[k][0], y1, o[k][1]), .3, 'cedar')
        if shell:
            for (p, u), (q, v) in zip(o, o[1:]): f = [V((cx + p, y0 + t / 2 - .1, u)), V((cx + p, y1 - t / 2 + .1, u)), V((cx + q, y1 - t / 2 + .1, v)), V((cx + q, y0 + t / 2 - .1, v))]; m = V((p + q, 0, (u + v) - 2 * spring + 1)); mb.face_o(f, shell, m); mb.face_o([x - m.normalized() * .12 for x in f], 'ark_ashlar', -m)
    return top
wz = S_(9.0, 10.0); slip(b, -5.75, 8.55, S_(8.6, 11.2), (4.9, 8.1, 11.3, 14.5), S_('ark_ashlar', 'roofglaze')); slip(b, 9.5, 4.85, S_(18.2, 18.6), (4.6, 9.55, 14.5))
arcade_(b, T(-5.75, 15.1, 0) @ rotz(180), 17.6, wz, 6, .5, fill=S_('ark_ashlar', 'ark_window'), crest=False); arcade_(b, T(-15.0, 9.9, 0) @ rotz(-90), 9.6, wz, 3, .5, fill=S_('ark_ashlar', 'ark_window'), crest=False); arcade_(b, T(9.7, 15.1, 0) @ rotz(180), 9.6, wz, 3, .5, fill=S_('ark_ashlar', 'ark_window'), crest=False)
for y in (6.5, 9.7, 12.9): hanging_lamp(b, -5.75, y, S_(8.6, 11.2) + 8.55 * 1.265 + .5, 3.2, 1.7)      # over the drawing floor
if TIER == 2:                                                               # lamps' piers at the mouth of the yard
    for x in (-14.4, 14.4): pier(b, x, -14.2, 5.0, 1.4, 1.4); cupola(b, x, -14.2, 5.7, .75, 10, 2, 'ark_ashlar', neck=[(.8, 4.9, 'ashlar'), (.8, 5.5, 'ashlar'), (.75, 5.7, None)])
else:
    a, sp, ys = 13.9, 9.5, (2.3, -5.9, -14.1); w = .95
    for y in ys:
        N = T(0, y, 0); ribarch(b, N, a, sp, w, 1.1, n=14); [voussoirs(b, N @ T(0, 0, 0) @ rotz(q) @ T(0, -.55, 0), a + .28, sp, .42, .05, 'turquoise', 14) for q in (0, 180)]; [pier(b, s * (a + w / 2), y, sp + .05, 1.35, 1.6) for s in (-1, 1)]
        top = sp + a * 1.265 + w; turnp(b, N, [(.8, top - .1, 'ashlar'), (.8, top + .4, 'stars'), (.8, top + 1.0, 'ashlar'), (.3, top + 1.2, 'gold'), (.75, top + 2.0, 'gold'), (.2, top + 2.8, 'gold'), (0, top + 4.2, None)], 0, 360, 12)
    box(b, -.4, .4, ys[-1] - .5, ys[0] + .5, top - .5, top + .02, 'limestone', bottom=True); o = arch_pts(a + w * .4, sp, 14)
    for k in (6, 10, len(o) - 7, len(o) - 11): beam(b, (o[k][0], ys[-1], o[k][1]), (o[k][0], ys[0], o[k][1]), .4, 'cedar', .5)
