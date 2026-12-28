# The Bakery: a great domed oven house in the way of Kerman's bath and bread vaults, light caps scattered over its dome; the chimney wears the banded brickwork of Bukhara; a vaulted loggia over the counter.
strike(-10, 5.4, -4.5, 9, 13.0, 21); strike(-9.6, .6, -9.4, -3.25, 8.3, 13); strike(-8.8, -5.9, -4, -2.9, 10.5, 18)
for q in ((-11, -8.95, -4, 8), (4.05, 5.6, -4, 2.6), (-10, 5, 6.85, 9), (-10, 5, -5, -3.35)): strike(*q, 12.3, 14)                        # the ends of the old beams
X, Y = -2.45, 1.9; Z = 13.2
# the walls of the house: a cornice, arches at the back and the side
solid(b, -9.25, 4.3, -3.25, 7.05, [(0, Z - 2.0, 'cable'), (.1, Z - 1.75, 'ashlar'), (.1, Z - 1.6, S_('inlay', 'stars')), (.1, Z - .5, 'cope'), (.4, Z - .2, 'ashlar'), (.4, Z + .3, 'ashlar'), (-.4, Z + .35, None)]); b.face_o([V(p) for p in ((-9.2, -3.2, Z + .3), (4.2, -3.2, Z + .3), (4.2, 7, Z + .3), (-9.2, 7, Z + .3))], 'ark_ashlar', (0, 0, 1))
arcade_(b, T(-9.75, 1.9, .9) @ rotz(-90), 10.4, Z - 3.8, 3, .55, fill='ark_window', crest=False); arcade_(b, T(-3.4, 7.55, .9) @ rotz(180), 11.6, Z - 3.8, 3, .55, fill='ark_bond', crest=False)
for x in (-9.3, .1, 3.95): turnp(b, T(x, -3.35, 0), [(.6, .9, 'ashlar'), (.6, 1.9, 'cable'), (.45, 2.1, 'bond'), (.42, Z - 2.6, 'ashlar'), (.62, Z - 2.2, 'ashlar'), (.62, Z - 1.6, None)], 0, 360, 10)
# the dome, stepped at its foot like an oven, with caps of glass that light the bakehouse
R = S_(5.0, 5.2); z = Z + .3
if TIER == 2:
    for k, r_, c in ((0, 0, 1.0), (6, .56, .86), (12, .86, .46)):                                                 # caps of thick glass in the low dome
        for i in range(k): a = TAU * (i + .5 * (k == 12)) / k; q = V((X + R * .94 * r_ * math.cos(a), Y + R * .94 * r_ * math.sin(a), z + 1.4 + R * .94 * 1.2 * .72 * math.sqrt(1 - r_ * r_) - .12)); lathe(b, [(.46, q.z), (.46, q.z + .3), (.34, q.z + .32)], 'limestone', 8, T(q.x, q.y, 0)); lathe(b, [(.34, q.z + .3), (.24, q.z + .52), (0, q.z + .6)], 'ark_lamp', 8, T(q.x, q.y, 0))
    t = cupola(b, X, Y, z + 1.4, R * .94, 16, 2, 'ark_ashlar', .72, neck=[(R * 1.06, z, 'ashlar'), (R * 1.06, z + .5, 'cable'), (R * 1.04, z + .7, 'inlay'), (R * 1.02, z + 1.2, 'ashlar'), (R * .94, z + 1.4, None)])
else: greatdome(b, X, Y, z, R * .98, 1.5, 24, 'dome_plain', 12)
for x in (-8.6, 3.6):
    for y in (-2.6, 6.4): (cupola(b, x, y, z + .9, .75, 8, 2, 'ark_ashlar', neck=[(.95, z, 'ashlar'), (.95, z + .7, 'ashlar'), (.75, z + .9, None)]) if TIER == 2 else lantern_(b, x, y, z + .4, .8, 1.7, 6, 8, mat='gold'))
# the chimney
M = T(5.75, 4.85, 0); H = S_(19.5, 26.5); strike(4, 7.6, 3, 6.8, 13.4, 17); p = [(2.0, 11.4, 'ashlar'), (1.75, 12.2, 'bond')]
n = S_(3, 4); k = (H - 13.0 - 2) / n
for i in range(n): c = 13.0 + k * i; p += [(1.5, c - .3, 'cable'), (1.55, c, S_('inlay', 'stars')), (1.55, c + .8, 'ashlar'), (1.62, c + .85, 'ashlar'), (1.62, c + 1.05, 'bond')]
turnp(b, M, p + [(1.4, H - 2, 'ashlar'), (2.0, H - 1.2, 'cable'), (2.0, H - .9, 'inlay'), (2.0, H - .2, 'cope'), (2.15, H - .1, 'ashlar'), (2.15, H + .15, 'ashlar'), (.85, H + .25, 'dark'), (.85, H - 1.2, 'dark'), (0, H - 1.2, None)], 0, 360, 16)
# the loggia over the counter: two vaulted bays on slim shafts
x0, x1, y0, y1, h = -9.4, -.2, -9.4, -3.7, 9.0
for x in (x0 + .4, (x0 + x1) / 2, x1 - .4): turnp(b, T(x, y0 + .4, 0), [(.6, .8, 'ashlar'), (.6, 1.3, 'ashlar'), (.34, 1.6, 'ashlar'), (.3, 4.9, 'ashlar'), (.55, 5.4, 'ashlar'), (.55, 5.7, None)], 0, 360, 10)
s = (x1 - x0) / 2
for i in range(2): N = T(x0 + s * (i + .5), y0, 5.6); arch_panel(b, s, h - 5.6, s / 2 - .55, .1, .75, N, front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=6, top=False); voussoirs(b, N, s / 2 - .55, .1, .2, .12, 'ark_ashlar', 6)
for q, u in ((x0, -90), (x1, 90)): N = T(q, (y0 + y1) / 2, 5.6) @ rotz(u); arch_panel(b, y1 - y0, h - 5.6, (y1 - y0) / 2 - .75, .1, .7, N, front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=6, top=False); voussoirs(b, N, (y1 - y0) / 2 - .75, .1, .2, .12, 'ark_ashlar', 6)
solid(b, x0, x1, y0, y1, [(0, h - .02, 'ashlar'), (.12, h + .1, 'inlay'), (.12, h + .7, 'cope'), (.3, h + .85, 'ashlar'), (.3, h + 1.1, 'ashlar'), (-.3, h + 1.15, None)]); [b.face_o([V(p) for p in ((x0, y0, c), (x1, y0, c), (x1, y1, c), (x0, y1, c))], 'ark_ashlar', (0, 0, d)) for c, d in ((h + 1.13, 1), (h - .02, -1))]
for i in range(2): x = x0 + s * (i + .5); cupola(b, x, (y0 + y1) / 2, h + 1.7, 1.75, 12, 2, S_('ark_ashlar', 'ark_dome'), neck=[(2.0, h + 1.1, 'ashlar'), (2.0, h + 1.4, 'ashlar'), (1.75, h + 1.7, None)]); hanging_lamp(b, x, y0 + 1.2, h, 1.3, .8)
# a tablet of tile over the door, where the palm of plaster was
box(b, .5, 3.45, -4.05, -3.2, 8.9, 11.0, 'ark_ashlar', bottom=True); strip(b, I, .7, 3.25, 9.4, 10.5, 'stars', -4.08)
