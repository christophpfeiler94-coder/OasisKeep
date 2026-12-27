# The Market becomes a trading dome of Bukhara (Toqi Zargaron): four arches over the crossing, small domes at the corners, one tall ribbed dome.
strike(-12, 12, -12, 12, 8.3, 30); strike(8.7, 12, -12, 12, 1.5, 30); strike(-12, -8.7, -12, 12, 1.5, 30)
if TIER == 2:
    z = chortoq(b, 0, 0, 0, 17.6, 8.6, False, open_=.33); greatdome(b, 0, 0, z, 6.2, 1.5, 16, 'ark_ashlar')
    for x in (-6.9, 6.9):
        for y in (-6.9, 6.9): cupola(b, x, y, z + .7, 1.35, 12, 2, 'ark_ashlar', neck=[(1.6, z - .1, 'ashlar'), (1.6, z + .2, 'inlay'), (1.6, z + .55, 'ashlar'), (1.35, z + .7, None)])
else:
    z = chortoq(b, 0, 0, 0, 17.6, 8.6, False, open_=.33); q = greatdome(b, 0, 0, z, 6.6, 3.2, 24, windows=12)
    for x in (-7.0, 7.0):
        for y in (-7.0, 7.0): lantern_(b, x, y, z + .3, 1.25, 2.6, 6, 12, mat='gold')
    for k in range(4): pishtaq(rotz(90 * k) @ T(0, -9.25, 0), 12.4, 11.6, d=.55, a=5.5, spring=4.6, posts=False, crest=False)
