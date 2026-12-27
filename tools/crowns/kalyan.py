# Po-i-Kalyan at Bukhara: the mosque gets the high twin-shelled dome and the tall screen it has today, the great minaret its belts of blue tile and a lantern.
X, Y = -14.8, -12.8; strike(X - 8, X + 8, Y - 8, Y + 8, 75.2, 90); strike(-3.6, 11.6, 12, 27, 19.2, 40); strike(-6.4, 15.6, 5.6, 6.6, 25.0, 28)
prof = lambda z: 7.75 - (z - 4) * (7.75 - 5.55) / 56                      # the taper of the old shaft
for z, row, h in S_(((14, 'inlay', 1.3), (30, 'stars', 2.0), (46, 'inlay', 1.3), (58, 'stars', 1.6)), ((9, 'inlay', 1.4), (17, 'stars', 3.4), (28, 'inlay', 1.4), (35, 'stars', 3.4), (45, 'inlay', 1.4), (51, 'stars', 3.4), (59, 'inlay', 1.3))):
    r0, r1 = prof(z) + .12, prof(z + h) + .12; turnp0(b, T(X, Y, 0), [(r0 - .2, z - .45, 'ashlar'), (r0 + .15, z - .35, 'cable'), (r0 + .15, z, 'ashlar'), (r0 + .04, z, row), (r1 + .04, z + h, 'ashlar'), (r1 + .15, z + h, 'cable'), (r1 + .15, z + h + .35, 'ashlar'), (r1 - .2, z + h + .45, None)], 0, 360, 30)
if TIER == 2: turnp(b, T(X, Y, 0), [(6.6, 74.6, 'ashlar'), (6.6, 75.6, 'cable'), (6.6, 76, 'ashlar'), (4.4, 76.3, None)], 0, 360, 24); cone(X, Y, 76, 4.8, 9, 12, 'ark_ashlar')
else: turnp(b, T(X, Y, 0), [(6.9, 74.6, 'ashlar'), (6.9, 75.4, 'stars'), (6.9, 76.6, 'cope'), (7.2, 76.9, 'ashlar'), (7.2, 77.3, 'ashlar'), (0, 77.4, None)], 0, 360, 24); lantern_(b, X, Y, 77.8, 4.0, 6.4, 8, 24, mat='gold')
crowned_wall(-4.4, 12.4, 11.6, 27.4, 13.6, 19.8, 'inlay', False)
if TIER == 2: greatdome(b, 4, 19.5, 19.8, 7.3, 8.0, 24, 'ark_ashlar', 12)
else:
    greatdome(b, 4, 19.5, 19.8, 8.2, 12.5, 32, 'dome_plain', 16)
    for s in (-1, 1): greatdome(b, 4 + s * 16.4, 21.5, 14, 4.2, 3.0, 16, 'gold', 8)
    strike(-18, -7, 15.5, 27.5, 14.2, 20); strike(15, 26, 15.5, 27.5, 14.2, 20)
pishtaq(T(4.3, 3.9, .5), S_(21.6, 22.6), S_(29, 34), d=1.4, a=6.6, spring=S_(12.5, 14), posts=True, crest=TIER == 3, look='carved')
if TIER == 3:
    for s in (-1, 1): minaret(b, 4.3 + s * 13.6, 6.0,   .5, 43, 1.9, 16)
