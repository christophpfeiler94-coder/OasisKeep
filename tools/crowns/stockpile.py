# The Stockpile as the court of a great store khan (Sultan Han at Aksaray, the Ganj Ali Khan square): arcaded galleries on the two far sides, kushks at the corners, an arch at the gate; goods and sky stay open.
YARD = globals().get('YARD', False); APART = 25 if YARD else 0                 # for joined yards the sides stand apart from each other, see yard.py
strike(-10.3, -4.6, 4.8, 10.3, 3.0, 10); r0 = 10.15
def kushk(x, y, r, z, top, tile):
    """A watch kushk on a round tower."""
    M = T(x, y, 0); turnp(b, M, [(r * 1.25, 0, 'ashlar'), (r * 1.2, 1.4, 'cable'), (r * 1.15, 1.7, 'bond'), (r * 1.0, z - 1.6, 'cable'), (r * 1.06, z - 1.4, S_('inlay', 'stars')), (r * 1.06, z - .6, 'ashlar'), (r * 1.5, z, 'cope'), (r * 1.5, z + .35, 'ashlar'), (0, z + .4, None)], 0, 360, 14)
    for i in range(6): marble_column(b, M @ rotz(60 * i + 30) @ T(r * 1.12, 0, 0), z + .35, z + top, .15, 6)
    turnp(b, M, [(0, z + top - .02, 'ashlar'), (r * 1.3, z + top, 'inlay'), (r * 1.3, z + top + .5, 'ashlar'), (r * 1.6, z + top + .6, 'ashlar'), (r * 1.6, z + top + .75, 'ashlar'), (r * 1.1, z + top + 1.05, None)], 0, 360, 14); return cupola(b, x, y, z + top + 1.0, r * 1.08, 10, 2, tile, 1.15)
h, n = S_(6.4, 7.0), 5; D = 1.35; tile = S_('ark_ashlar', 'ark_dome')
strike(-8.6, 8.6, 9.2, 10.3, 2.2, 3); strike(-10.3, -9.2, -8.4, 8.6, 2.2, 3)
def gallery(N, L, z, h, n, up=False):
    arcade_(b, N @ T(0, 0, z), L, h, n, D, crest=False); b.face_o([N @ V(p) for p in ((-L / 2, 0, z + h - .02), (L / 2, 0, z + h - .02), (L / 2, D, z + h - .02), (-L / 2, D, z + h - .02))], 'ark_ashlar', (0, 0, -1))
    for i in range(n): x = -L / 2 + L / n * (i + .5); (hanging_lamp(b, *(N @ V((x, D * .5, z + h * .88))), .6, .7) if i % 2 == 1 and not up else None)
for far, N in ((1, T(0, r0 - D + APART, 0)), (0, T(-r0 + D - APART, 0, 0) @ rotz(90))):
    L = 20 if YARD else 17.6; gallery(N, L, .3, h, n)
    if TIER == 2 or not far: merlons(b, N @ T(0, D - .5, 0), L, h + 1.2, 1.2, 1.9, .45); q = N @ V((0, D / 2, 0)); cupola(b, q.x, q.y, h + 1.9, .95, 10, 2, S_('ark_ashlar', 'gold'), neck=[(1.15, h + 1.1, 'ashlar'), (1.15, h + 1.35, 'inlay'), (1.15, h + 1.7, 'ashlar'), (.95, h + 1.9, None)])
    else:                                                                  # a second gallery of small arches, a dome over every other bay
        gallery(N, L, h + 1.2, 4.4, 7, True)
        for i in range(0 if YARD else 1, n): x = -L / 2 + L * i / n; q = N @ V((x, D / 2, 0)); cupola(b, q.x, q.y, h + 7.1, .72, 8, 2, 'gold', neck=[(.92, h + 6.4, 'ashlar'), (.92, h + 6.9, 'ashlar'), (.72, h + 7.1, None)])
for x, y, z, r in ((9.0, -9.0, S_(5.0, 6.0), .9), (-9.1, -9.0, S_(5.6, 7.4), .9), (9.0, 9.0, S_(7.6, 13.4), 1.0)): kushk(x, y, r, z, S_(2.2, 2.6), tile)
# the tower of the crane stands behind, its beam reaches over the yard
H = S_(12.0, 19.5); x, y, r = -8.9, 8.9, 1.42; solid(b, x - r, x + r, y - r, y + r, [(.05, 0, 'ashlar'), (.05, 1.6, 'ashlar'), (0, 1.7, 'bond'), (0, H * .5, 'cable'), (.1, H * .5 + .3, S_('inlay', 'stars')), (.1, H * .5 + 1.2, 'ashlar'), (0, H * .5 + 1.3, 'bond'), (0, H - .8, 'ashlar'), (.35, H, 'inlay'), (.35, H + .6, 'cope'), (.5, H + .7, 'ashlar'), (.5, H + .95, 'ashlar'), (-.6, H + 1.0, None)], c=.05)
if TIER == 2: q = chortoq(b, x, y, H + .9, 2.5, 2.6, False, 8, .32); cupola(b, x, y, q - .1, 1.2, 10, 2, 'ark_ashlar')
else: lantern_(b, x, y, H + 1.2, 1.25, 2.8, 8, 12)
c = V((x + 1.2, y - 1.2, 9.6)); e = V((-5.4, 5.4, 10.4)); cedar(b, c, e, .3, .36); cedar(b, (x + 1.3, y - 1.3, 7.4), c.lerp(e, .62), .2, .22); rod(b, e - V((-.2, .2, .1)), e - V((-.2, .2, 3.6)), .05, 'burlap', 5); lathe(b, [(0, e.z - 4.2), (.28, e.z - 4.0), (.28, e.z - 3.6), (0, e.z - 3.4)], 'iron', 8, T(e.x + .2, e.y - .2, 0))
# the gate
for s in (-1, 1): strike(s * 4 - .9, s * 4 + .9, -10.2, -8.2, 2.4, 4)
if TIER == 2: pishtaq(T(0, -10.1 - APART, 0), 7.8, 9.4, d=1.35, a=2.75, spring=4.0, crest=False, posts=False, look='plain')
else:
    pishtaq(T(0, -10.1 - APART, 0), 7.8, 11.6, d=1.35, a=2.75, spring=5.2, crest=False, posts=False, look='ashlar')
hanging_lamp(b, 0, -9.4 - APART, S_(7.6, 9.0), 1.0, 1.0)
