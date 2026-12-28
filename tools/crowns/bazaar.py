# The Bazaar: Taq-e Bostan's builders never saw a market like this one: the trading domes of Bukhara and the Grand Timcheh of Qom, whose vaults open to the
# sky in lit lanterns. Tall gates on all four sides, later one immense glazed dome with a gallery of windows.
strike(-9, 9, -9, 9, 41.0, 60)
for x in (-14.6, 14.6):
    for y in (-14.6, 14.6): strike(x - 5.8, x + 5.8, y - 5.8, y + 5.8, S_(24.5, 21.5), S_(34, 32)) if TIER == 3 else None
for k in range(4): pishtaq(rotz(90 * k) @ T(0, -23.2, .4), 17.4, S_(24.6, 29.5), d=1.4, a=5.9, spring=S_(9.0, 11), posts=True, crest=TIER == 3)
if TIER == 2:
    turnp(b, I, [(6.4, 38.6, 'ashlar'), (6.4, 40.8, 'cable'), (6.4, 41.2, 'inlay'), (6.4, 42.0, 'ashlar'), (0, 42.1, None)], 0, 360, 24); t = drum(0, 0, 42, 5.2, 6.0, 8); cupola(b, 0, 0, t + .5, 4.9, 16, 3, 'ark_ashlar', neck=[(5.2, t, 'ashlar'), (4.9, t + .5, None)])
    for i in range(8): cupola(b, 14.7 * math.cos(TAU * (i + .5) / 8), 14.7 * math.sin(TAU * (i + .5) / 8), 34.6, 1.5, 10, 2, 'ark_ashlar', neck=[(1.9, 28.0, 'ashlar'), (1.9, 34.2, 'cable'), (1.9, 34.4, 'ashlar'), (1.5, 34.6, None)])
else:
    strike(-18, 18, -18, 18, 27.4, 60); crown_z = 26.6
    turnp(b, I, [(17.6, crown_z - 1, 'ashlar'), (17.6, crown_z + .8, 'ashlar'), (0, crown_z + .9, None)], 0, 360, 40)
    greatdome(b, 0, 0, crown_z + .8, 14.8, 5.2, 40, windows=24)
    for x in (-14.6, 14.6):
        for y in (-14.6, 14.6): turnp(b, T(x, y, 0), [(5.0, 20.6, 'ashlar'), (5.0, 21.9, 'ashlar'), (0, 22, None)], 0, 360, 20); q = drum(x, y, 21.9, 4.3, 5.4, 8, 'stars'); cupola(b, x, y, q + .4, 4.1, 16, 3, 'gold', neck=[(4.3, q, 'ashlar'), (4.1, q + .4, None)])
