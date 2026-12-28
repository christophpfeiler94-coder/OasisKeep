# The Bathhouse: the hammam of Sultan Amir Ahmad at Kashan, a roofscape of domes set with bull's-eye glass round one high light well; steam rises from it.
strike(-11, 11, -7, 9, 11.0, 18); strike(-11, -8.3, -7, 9, 1.6, 13); strike(8.6, 11, -7, 9, 1.6, 13); strike(3, 8, -6.4, -3.6, 3.0, 12)
def eyes(x, y, z, r, n, h=1.2, mat='ark_ashlar'):
    """A low dome with rings of thick glass caps."""
    t = cupola(b, x, y, z + .7, r, 14, 2, mat, h, neck=[(r * 1.14, z, 'ashlar'), (r * 1.14, z + .3, 'inlay'), (r * 1.14, z + .6, 'ashlar'), (r, z + .7, None)])
    for k, f in () if mat == 'gold' else ((n, .82), (n // 2, .48)):
        for i in range(k): a = TAU * (i + .5) / k; q = r * f; m = .4 + .19 * r; c = z + .7 + r * h * (.80 if f > .6 else 1.045) - .06 * r; lathe(b, [(.46 * m, c - .3), (.46 * m, c + .1), (.34 * m, c + .14), (.24 * m, c + .34), (0, c + .4)], ['limestone', 'limestone', 'dome_plain', 'dome_plain'], 7, T(x + q * math.cos(a), y + q * math.sin(a), 0))
    return t
Z = 12.2; crowned_wall(-9.3, 9.3, -4.4, 7.5, 10.6, Z, S_('inlay', 'stars'), False)
for x, y in ((-9.3, 7.2), (9.3, 7.2), (-9.3, -4.6), (9.3, -4.1)): turnp(b, T(x, y, 0), [(1.0, .9, 'ashlar'), (1.0, 2.4, 'cable'), (.8, 2.7, 'bond'), (.72, 10.3, 'cable'), (.8, 10.6, 'inlay'), (.8, 11.4, 'ashlar'), (1.1, 11.7, 'cope'), (1.1, Z + .1, 'ashlar'), (0, Z + .15, None)], 0, 360, 12)
arcade_(b, T(-10.0, 1.4, .9) @ rotz(-90), 10.2, 9.2, 3, .6, fill='ark_window', crest=False); arcade_(b, T(10.0, 1.6, .9) @ rotz(90), 10.0, 9.2, 3, .6, fill='ark_window', crest=False); arcade_(b, T(0, 8.1, .9) @ rotz(180), 16.4, 9.2, 5, .55, fill='ark_window', crest=False)
pishtaq(T(-1.75, -6.6, .9), 8.6, S_(13.0, 16.4), d=1.7, a=3.0, spring=S_(6.0, 7.2), posts=TIER == 3, crest=TIER == 3, look='carved')
for s in (-1, 1): bay(b, T(-1.75 + s * 6.1, -5.45, .9), 3.5, 10.6, 1.0, 5.4, 1.0, .5, front='ark_bond', fill='ark_window', reveal='ark_ashlar', vw=0, n=6) if s < 0 else bay(b, T(6.0, -5.0, .9), 6.6, 10.6, 1.5, 5.2, 1.0, .5, front='ark_bond', fill='ark_window', reveal='ark_ashlar', vw=0, n=6)
if TIER == 2:
    eyes(-3.6, 1.7, Z, 4.6, 14, .95); eyes(5.0, 3.8, Z, 2.8, 10, 1.0); eyes(5.2, -1.6, Z, 2.2, 8, 1.0); eyes(.7, 5.6, Z, 1.5, 6); eyes(-7.9, 5.9, Z, 1.2, 6); eyes(-7.9, -3.0, Z, 1.2, 6)
else:
    t = drum(-2.6, 1.7, Z, 4.4, 4.4, 8, 'stars'); cupola(b, -2.6, 1.7, t + .3, 4.1, 24, 3, 'dome_plain', neck=[(4.4, t, 'ashlar'), (4.1, t + .3, None)])
    eyes(5.6, 4.4, Z, 2.5, 8); eyes(5.6, -1.2, Z, 2.3, 8); eyes(-7.6, 6.0, Z, 1.25, 6); eyes(-7.6, -2.8, Z, 1.25, 6); eyes(1.9, 6.0, Z, 1.2, 6)
solid(b, 7.3, 8.9, 1.0, 2.6, [(0, Z, 'bond'), (0, S_(17, 20), 'ashlar'), (.15, S_(17.1, 20.1), 'inlay'), (.15, S_(17.8, 21), 'cope'), (.3, S_(18, 21.2), 'ashlar'), (.3, S_(18.3, 21.6), 'dark'), (-.3, S_(18.3, 21.6), None)]); lid(7.4, 8.8, 1.1, 2.5, S_(18.2, 21.5), 'dark')
