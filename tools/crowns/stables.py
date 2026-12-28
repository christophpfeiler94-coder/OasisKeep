# The Stables get a riding school: a long hall under a pointed barrel vault on ribs (the Imam Zahir stables of the caravanserais, Taq Kasra's curve) over the stalls behind the yard, and a taller gate.
strike(-14.9, 14.9, 3.4, 14.9, 9.9, 13.6); strike(-14.6, -6.8, 4.6, 6, 7.4, 20); strike(-5.6, 5.6, -14.4, -9.4, 12.6, 17)
Y0, Y1, h = 4.4, 14.3, 10.2; a = (Y1 - Y0) / 2 - .25; LX = 11.9
arcade_(b, T(0, Y0, 0), 2 * LX, h, 7, .8, crest=False)
for s in (-1, 1): solid(b, s * LX - .3, s * LX + .3, Y0, Y1, [(0, 7.0, 'bond'), (0, h + .9, None)])
box(b, -LX, LX, Y1 - .5, Y1 + .1, 6.8, h, 'ark_bond'); solid(b, -LX - .3, LX + .3, Y0 + .1, Y1, [(0, h - .05, 'ashlar'), (.2, h + .15, 'cable'), (.2, h + .5, S_('inlay', 'stars')), (.2, h + 1.0, 'ashlar'), (.4, h + 1.15, 'cope'), (.4, h + 1.4, 'ashlar'), (-.4, h + 1.45, None)]); b.face_o([V(p) for p in ((-LX, Y0, h), (LX, Y0, h), (LX, Y1, h), (-LX, Y1, h))], 'cedar_carved', (0, 0, -1)); z = h + 1.4
b.face_o([V(p) for p in ((-LX, Y0, z), (LX, Y0, z), (LX, Y1, z), (-LX, Y1, z))], 'ark_ashlar', (0, 0, 1))
if TIER == 3:                                                              # a gallery of small arches lifts the vault over the yard
    for N, L, n in ((T(0, Y0 + .5, z), 2 * LX - .8, 8), (T(0, Y1 - .3, z) @ rotz(180), 2 * LX - .8, 8), (T(LX - .4, (Y0 + Y1) / 2 + .1, z) @ rotz(90), Y1 - Y0 - .8, 3), (T(-LX + .4, (Y0 + Y1) / 2 + .1, z) @ rotz(-90), Y1 - Y0 - .8, 3)): arcade_(b, N, L, 3.7, n, .5, fill='ark_window', crest=False)
    z += 4.5
vault(b, T(-LX + .1, (Y0 + Y1) / 2 + .05, 0) @ rotz(-90), a, 2 * LX - .2, z, S_(6, 8), S_('ark_ashlar', 'ark_dome'), S_(.95, 1.12))
for i in range(S_(0, 5)): x = -8.4 + 4.2 * i; cupola(b, x, (Y0 + Y1) / 2, z + a * 1.265 * 1.12 + .5, .8, 8, 2, 'gold', neck=[(1.0, z + a * 1.2, 'ashlar'), (1.0, z + a * 1.265 * 1.12 + .3, 'ashlar'), (.8, z + a * 1.265 * 1.12 + .5, None)])
# round towers at the ends of the hall
for x in (-13.35, 13.35):
    for y in (13.2,):
        strike(x - 1.7, x + 1.7, y - 1.9, y + 1.9, 8.6, 14); tower_(b, x, y, 1.35, 7.0, S_(14, 20), ((11.6, 'inlay', .8),), 16, .1, .8); lantern_(b, x, y, S_(14.2, 20.2), 1.15, S_(1.7, 2.3), 6, S_(8, 12), mat=S_('ark_ashlar', 'ark_dome'))
N = T(0, -15.0, 0); H = S_(15.4, 18.6); pishtaq(N, S_(11.6, 12.4), H, d=1.25, a=3.45, spring=S_(6.2, 7.4), crest=TIER == 3)
solid(b, -5.0, 5.0, -13.7, -10.2, [(0, 12.6, 'ashlar'), (.2, 12.8, 'cope'), (.2, 13.3, 'ashlar'), (-.3, 13.35, None)]); b.face_o([V(p) for p in ((-5, -13.7, 13.33), (5, -13.7, 13.33), (5, -10.2, 13.33), (-5, -10.2, 13.33))], 'ark_ashlar', (0, 0, 1))
for s in (-1, 1): solid(b, s * 3.6 - .55, s * 3.6 + .55, -13.8, -12.2, [(0, 13.3, 'ashlar'), (0, H - 4, 'ashlar'), (-.3, H - 3, None)])      # stays behind the screen
if TIER == 3: q = greatdome(b, -9.85, -6.7, 8.8, 3.9, 1.2, 16, windows=8); strike(-14, -5.6, -10.9, -2.6, 9.4, 18)
hanging_lamp(b, 0, 5.4, 10.2, 1.4, 1.1); hanging_lamp(b, 0, -14.3, S_(10.2, 11.4), 1.2, 1.2)
