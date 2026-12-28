# The Great Gate: Babylon's Ishtar Gate met with the Itchan Kala of Khiva. Two huge round towers with belts of glazed tile hold a tall portal screen, the
# same on both faces; over the arch a gallery looks out. The passage and the portcullis are left as they are.
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
strike(-13.6, 13.6, -6, 6, 13.5, 24); strike(-13, 13, -7, -3.9, 1, 11.2); [strike(*sorted((s * 3.95, s * 12.7)), *sorted((q * 2.05, q * 5)), 2.5, 14) for s in (-1, 1) for q in (-1, 1)]
[strike(*sorted((s * 10.2, s * 16)), -2.8, 2.8, 0, 13.5) for s in (-1, 1)]     # its ends of wall: the game lays those anew, in the stone of the walls beside it
top = S_(21.6, 25.5); X, r = 9.3, 4.55
blue = S_([(8.4, 'inlay', 1.2), (15.6, 'stars', 1.6)], [(4.8, 'lapis', 1.1), (8.4, 'stars', 1.6), (18.7, 'lapis', 1.1), (21.2, 'stars', 1.6)])
def crown_(x, y, z, r, n):
    """The corbelled fighting top of a round tower."""
    M = T(x, y, 0); q = r + .75; turnp(b, M, [(r, z - .05, 'ashlar'), (q, z + .9, 'braid'), (q, z + 2.1, 'ashlar'), (q + .12, z + 2.2, 'cope'), (q + .12, z + 2.5, 'ashlar'), (q - .7, z + 2.55, 'ashlar'), (q - .7, z + 1.4, 'bond'), (0, z + 1.4, None)], 0, 360, 28)
    for i in range(n): corbel(b, M @ rotz(360 * i / n) @ T(0, -r, 0), z + .9, .72, 1.5, .5); merlon(b, M @ rotz(360 * (i + .5) / n) @ T(0, -q, z + 2.45), TAU * q / n * .68, 1.9, .55, i % 2 == 0)
for s in (-1, 1):
    tower_(b, s * X, 0, r, 0, top, blue, 28, .8, 2.6); crown_(s * X, 0, top, r, 18)
    for k in range(2):                                                        # a tall window with its arch, to the town and to the road
        N = rotz(180 * k) @ T(s * X, -r - .52, S_(10.8, 14.4 - 1.2)); bay(b, N, 2.5, 4.1, .72, 2.1, 0, .25, front=S_('ark_ashlar', 'ark_islimi'), fill='ark_window', vw=.2, n=5, legs=2.1, sillstone=False); box(b, -1.25, 1.25, .26, 1.4, -.02, 4.12, 'limestone', N, bottom=True); [box(b, u - .03, u + .03, 0, .5, 0, 4.1, 'limestone', N) for u in (-1.25, 1.25)]; framed(b, N, -1.25, 1.25, 0, 4.1, .26, S_('inlay', 'stars'), -.05)
    if TIER == 2: cupola(b, s * X, 0, top + 3.6, 2.9, 16, 3, 'ark_ashlar', neck=[(3.2, top + 1.3, 'ashlar'), (3.2, top + 1.7, 'cable'), (3.2, top + 2.0, 'ashlar'), (3.0, top + 2.1, 'inlay'), (3.0, top + 3.2, 'ashlar'), (3.2, top + 3.3, 'ashlar'), (3.2, top + 3.5, 'ashlar'), (2.9, top + 3.6, None)])
    else: lantern_(b, s * X, 0, top + 1.8, 2.9, 3.6, 8, 20)
h = S_(18.6, 21.6)
for k in range(2):                                                            # the screen, towards the town and towards the road
    N = rotz(180 * k); mb = parts.get('Portal') or part('Portal'); F = N @ T(0, -4.15, 0); arch_panel(mb, 9.7, h, 3.75, 5.3, 1.6, F, front='field', reveal='ark_ashlar', back='ark_bond', sides='ark_bond', n=10, top=True)
    framed(mb, F, -4.85, 4.85, 10.6, h, .75, 'stars', -.05); framed(mb, F, -4.05, 4.05, 10.6, h - .8, .35, 'inlay', -.04); voussoirs(mb, F, 3.75, 5.3, .5, .2, 'ark_ashlar', 10, legs=5.3)
    if TIER == 3: [relief(b, F, *sorted((s * 1.0, s * 2.9)), 12.4, 16.6, int(s > 0), -.12) for s in (-1, 1)]; [box(b, *sorted((s * .85, s * 3.05)), -.1, .1, 12.25, 16.75, 'limestone', F, bottom=True) for s in (-1, 1)]
    run(b, F, -4.8, 4.8, [(0, h - .02, 'ashlar'), (.25, h + .15, 'cable'), (.25, h + .45, 'ashlar'), (0, h + .5, None)])
    # the gallery above: open arches between slim piers, with a rail
    g = S_(3.6, 4.4); [ (arch_panel(b, 1.94, g, .66, g * .5, .5, F @ T(-3.88 + 1.94 * i, .3, h + .45), front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=5, top=False), voussoirs(b, F @ T(-3.88 + 1.94 * i, .3, h + .45), .66, g * .5, .16, .1, 'ark_ashlar', 5, legs=g * .5), box(b, -.7, .7, .1, .3, 0, 1.0, 'ark_jali', F @ T(-3.88 + 1.94 * i, .3, h + .45))) for i in range(5)]
    z = h + .45 + g; run(b, F, -4.85, 4.85, [(-.3, z - .02, 'ashlar'), (.1, z + .15, 'inlay'), (.1, z + .8, 'ashlar'), (.3, z + .9, 'cope'), (.3, z + 1.2, 'ashlar'), (-4.2, z + 1.35, None)]); merlons(b, F @ T(0, -.05, 0), 9.4, z + 1.2, 1.5, 1.6, .5)
box(b, -4.85, 4.85, -2.6, 2.6, 13.75, h + .5, 'ark_bond', bottom=True)          # the room over the passage
if TIER == 3:
    for x in (-3.0, 3.0): cupola(b, x, 0, z + 2.3, 1.35, 12, 2, 'gold', neck=[(1.6, z + 1.1, 'ashlar'), (1.6, z + 1.5, 'inlay'), (1.6, z + 2.1, 'ashlar'), (1.35, z + 2.3, None)])
    greatdome(b, 0, 0, z + 1.1, 2.3, 1.3, 16, 'ark_dome', 8)
