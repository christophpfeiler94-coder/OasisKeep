# The Bastion: the Ark of Bukhara's swelling wall towers and the clay ribs of Khiva's rampart, set as a ring of battered buttress towers round the old
# drum. The deck stays bare for the engine and the crew; what is taller stands on the rim.
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
X, Y = -.55, -.55; R = lambda a: T(X, Y, 0) @ rotz(a + 90)                    # R(a): facing outwards at angle a
strike(-14, 14, -14, 14, 16.9, 19.0); strike(6.2, 13, -6.6, .2, 11.5, 28); strike(-7.5, -3.4, -14, -9, 1, 11.8); strike(2.2, 7.2, -14, -9, 1, 11.8)
D = 21                                                                        # half the width of the gate, in degrees
wall = [(14.3, 0, 'ashlar'), (13.9, 2.4, 'ashlar'), (14.02, 2.5, 'cable'), (14.02, 2.9, 'ashlar'), (13.6, 3.1, 'bond'), (12.75, S_(12.2, 12.6), 'ashlar'), (12.9, 12.7, 'cable'), (12.9, 13.0, 'ashlar'), (12.75, 13.1, S_('inlay', 'stars')), (12.75, 14.5, 'ashlar'), (12.85, 14.55, 'plain'), (12.85, 14.85, 'ashlar'), (12.6, 14.95, 'ashlar'), (12.6, 15.7, 'ashlar'), (13.2, 16.0, 'braid'), (13.2, 17.2, 'ashlar'), (13.35, 17.3, 'cope'), (13.35, 17.65, 'ashlar'), (10.35, 17.7, 'ashlar'), (10.35, 16.0, None)]
turnp(b, T(X, Y, 0), wall, -90 + D, 270 - D, 48); turnp(b, T(X, Y, 0), wall[-9:], -90 - D, -90 + D, 8)
AT = [-90 + 43 + i * 45.67 for i in range(7)]
for i in range(44):
    a = -90 + 360 * (i + .5) / 44
    if min(abs((a - t + 180) % 360 - 180) for t in AT) > 9: merlon(b, R(a) @ T(0, -13.15, 17.6), 1.3, 1.9, .6, i % 2 == 0); i % 2 and corbel(b, R(a) @ T(0, -12.62, 0), 15.98, .55, 1.0, .5)
for i, a in enumerate(AT):
    front = i in (0, 6); p = R(a) @ V((0, -12.0, 0)); r = 2.15; top = S_(20.2, 21.4) + front * S_(4.4, 6.0)
    tower_(b, p.x, p.y, r, 0, top, S_([(12.4, 'inlay', 1.2)], [(8.4, 'inlay', 1.0), (12.6, 'stars', 1.7)]) + ([(17.4, 'inlay', 1.2)] if front else []), 16, .7, 2.4)
    if TIER == 2 and not front: q = r + .3; M = T(p.x, p.y, 0); turnp(b, M, [(r, top - .02, 'ashlar'), (q, top + .4, 'inlay'), (q, top + 1.2, 'ashlar'), (q + .1, top + 1.25, 'ashlar'), (q - .5, top + 1.3, 'ashlar'), (q - .5, top + .8, 'bond'), (0, top + .8, None)], 0, 360, 16); [merlon(b, M @ rotz(a + 60 * k) @ T(0, -q, top + 1.25), 1.5, 1.5, .4) for k in range(6)]
    elif front: lantern_(b, p.x, p.y, top + .4, r - .1, S_(3.0, 4.2), 8, S_(12, 20), mat=S_('ark_ashlar', 'gold'))
    else: cupola(b, p.x, p.y, top + 1.5, r - .1, 16, 3, 'ark_dome', neck=[(r, top - .1, 'ashlar'), (r + .3, top + .1, 'cable'), (r + .3, top + .4, 'ashlar'), (r, top + .5, 'stars'), (r, top + 1.3, 'ashlar'), (r + .15, top + 1.35, 'ashlar'), (r - .1, top + 1.5, None)])
    if TIER == 3 and not front: bay(b, R(a) @ T(0, -14.4, 4.4), 1.9, 3.4, .62, 1.7, 0, .2, front='ark_ashlar', fill='ark_window', n=5, vw=.16, sillstone=False); box(b, -.95, .95, .2, 1, 0, 3.4, 'limestone', R(a) @ T(0, -14.4, 4.4))
for i, (t, u) in enumerate(zip(AT, AT[1:])):                                   # between them: a lattice window under a pointed arch
    N = R((t + u) / 2) @ T(0, -13.62, 5.0); bay(b, N, 4.2, 5.9, 1.15, 2.7, 0, .3, front=S_('ark_ashlar', 'ark_islimi'), fill='ark_window', n=6, vw=.24, legs=2.7, sillstone=False); box(b, -2.1, 2.1, .3, 1.4, -.05, 5.95, 'limestone', N); [box(b, s - .03, s + .03, 0, .4, 0, 5.9, 'limestone', N) for s in (-2.1, 2.1)]; framed(b, N, -2.1, 2.1, 0, 5.9, .4, S_('inlay', 'stars'), -.05)
pishtaq(T(-.7, -15.2, 0), 9.6, S_(15.4, 17.6), d=4.2, a=3.2, spring=S_(5.4, 6.0), posts=False)
