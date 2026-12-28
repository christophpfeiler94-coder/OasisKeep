# The Blacksmith: a Persian karkhaneh. The hearth stands in an iwan of its own, the old chimney grows into a tiled stack, a vaulted store under a dome
# to its left (the domed smithies of Bukhara's Toqi). The yard with the anvil stays under the open sky.
eased = lambda p, e=.09: p; merlon.__defaults__ = merlon.__defaults__[:-1] + (5,); cupola_ = cupola      # seen from afar: plain edges, coarser merlons, arches and small domes
def voussoirs(mb, M, a, spring, w=.32, d=.14, mat='ark_ashlar', n=6, k=1.3, legs=0.0): archivolt(mb, M, a, spring, [(0, 0, mat), (0, d, mat), (w, d, mat), (w, 0, None)], min(n, 5 if a < 2 else 8), k, legs)
def cupola(mb, x, y, z, r, ribs=16, seg=4, mat='ark_dome', *a, neck=None, **k): neck and turnp(mb, T(x, y, 0), neck, 0, 360, 14 if r < 2.4 else 24); return cupola_(mb, x, y, z, r, min(ribs, 10) if r < 1.5 else ribs, 2 if r < 3.6 else 3, mat, *a, **k)
def merlon(mb, N, w=1.3, h=2.3, t=.75, slit_=False, n=5):
    q = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .40, h * .80), (w * .17, h * .96), (-w * .17, h * .96), (-w * .40, h * .80), (-w / 2, h * .55)]; slab(mb, q, t, N @ T(0, t / 2, 0), 'limestone')
strike(-12, 12, 2.6, 12, 10.3, 11.9); strike(-10, -3.4, -10, -3, 5.0, 9)
def stack(mb, x, y, z0, z1, h, belts):
    """A square chimney, tapering, with a corbelled open head. h: half its width."""
    M = T(x, y, 0); L = z1 - z0; k = lambda z: .5 * (1 - (z - z0) / L); p = [(.8, z0, 'ashlar'), (.8, z0 + .5, 'cable'), (.8, z0 + .8, 'ashlar'), (k(z0 + 1), z0 + 1, 'bond')]
    for z, row, t in belts: p += [(k(z), z - .4, 'ashlar'), (k(z) + .13, z - .32, 'cable'), (k(z) + .13, z - .04, 'ashlar'), (k(z) + .05, z, row), (k(z) + .05, z + t, 'ashlar'), (k(z) + .13, z + t + .05, 'plain'), (k(z) + .13, z + t + .3, 'ashlar'), (k(z), z + t + .36, 'bond')]
    solid(mb, -h, h, -h, h, p + [(0, z1 - 2.1, 'ashlar'), (.5, z1 - 1.6, 'inlay'), (.5, z1 - .7, 'ashlar'), (.7, z1 - .6, 'cope'), (.7, z1 - .2, 'ashlar'), (.1, z1, 'dark'), (-.35, z1 - .1, 'dark'), (-.5, z1 - 2.5, None)], M=M); mb.face_o([M @ V(p) for p in ((-h, -h, z1 - 2.4), (h, -h, z1 - 2.4), (h, h, z1 - 2.4), (-h, h, z1 - 2.4))], 'dark', (0, 0, 1))
    for a in range(4): brackets(mb, M @ rotz(90 * a) @ T(0, -h, 0), -h, h, z1 - 1.6, .8, .5, 1.1, .3)
wall = S_(10.6, 11.4)
arcade_(b, T(0, 10.38, 0) @ rotz(180), 20.6, wall, 6, .6, fill=S_('ark_ashlar', 'ark_window'))
arcade_(b, T(-10.35, 4.3, 0) @ rotz(-90), 11.4, wall, 4, .5, fill=S_('ark_ashlar', 'ark_window'))
arcade_(b, T(10.35, 6.3, 0) @ rotz(90), 7.4, wall, 2, .5, fill=S_('ark_ashlar', 'ark_window'))
for x, y in ((-10.0, 10.0), (10.0, 10.0), (-10.0, -1.4), (10.0, 2.6)): solid(b, x - .75, x + .75, y - .75, y + .75, [(.12, 0, 'ashlar'), (.12, 1, 'cable'), (.12, 1.3, 'ashlar'), (0, 1.4, 'bond'), (0, wall, 'ashlar'), (.15, wall + .1, 'inlay'), (.15, wall + .8, 'ashlar'), (.25, wall + .9, 'cope'), (.25, wall + 1.2, 'ashlar'), (-.7, wall + 1.3, None)]) if abs(x) < 9 else tower_(b, x * .965, y * .965 if y > 9 else y, .62, 0, wall + 1.2, [(wall * .62, 'inlay', .6)], 14, .15, 1.2)
for x, y in ((-10.0, 10.0), (10.0, 10.0), (-10.0, -1.4), (10.0, 2.6)): cupola(b, x * .965, y * .965 if y > 9 else y, wall + 1.6, .62, 12, 2, S_('ark_ashlar', 'gold'), neck=[(.62, wall + 1.1, 'ashlar'), (.85, wall + 1.2, 'cable'), (.85, wall + 1.5, 'ashlar'), (.62, wall + 1.6, None)])
pishtaq(T(1.25, 1.35, .55), 7.4, S_(12.2, 14.6), d=1.1, a=2.75, spring=S_(6.2, 7.2), posts=False, look='plain')      # the iwan of the hearth
box(b, -2.3, 4.8, 2.4, 9.7, 9.9, S_(11.6, 13), 'ark_bond')                  # its vault runs back to the stack
stack(b, 1.4, 7.2, S_(11.4, 12.8), S_(22, 30), 1.95, S_(((16.4, 'inlay', 1.0),), ((16.8, 'stars', 1.5), (21.4, 'inlay', 1.0), (24.6, 'stars', 1.5))))
z = 10.3; x, y, w = -6.0, 5.7, 7.0; solid(b, x - w / 2, x + w / 2, y - w / 2, y + w / 2, [(.1, z, 'ashlar'), (.1, z + .4, 'ashlar'), (0, z + .5, 'bond'), (0, z + 2.2, 'ashlar'), (.15, z + 2.3, 'inlay'), (.15, z + 2.9, 'ashlar'), (.25, z + 3.0, 'cope'), (.25, z + 3.3, 'ashlar'), (-1.5, z + 3.4, None)])
greatdome(b, x, y, z + 3.2, 3.1, S_(.9, 2.2), S_(16, 24), S_('ark_ashlar', 'dome_plain'), 8)
if TIER == 3:                                                               # a second, gilded dome over the store of bars and its vent
    greatdome(b, 7.4, 6.4, 10.4, 1.95, 1.2, 16, 'ark_ashlar', 6)
else: cupola(b, 7.4, 6.4, 11.4, 1.9, 12, 2, 'ark_ashlar', neck=[(2.3, 10.2, 'ashlar'), (2.3, 10.9, 'inlay'), (2.3, 11.3, 'ashlar'), (1.9, 11.4, None)])
talar(b, -9.7, -4.0, -8.5, -3.3, .75, 9.0, 2, 2, .2)
if TIER == 3: cupola(b, -6.85, -5.9, 10.2, 1.7, 16, 3, 'ark_ashlar', neck=[(2.1, 9.2, 'ashlar'), (2.1, 9.4, 'stars'), (2.1, 10.0, 'ashlar'), (1.7, 10.2, None)])
