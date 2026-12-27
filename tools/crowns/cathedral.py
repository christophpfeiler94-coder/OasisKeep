# The Cathedral: Vank at Isfahan and the mother church of Etchmiadzin. Taller belfries, a raised lit drum with a great dome over the crossing, gabled chapels
# along the sides; white and gold on the third level.
strike(-8.6, 8.6, 3, 20, 33.2, 60)
for s in (-1, 1): strike(s * 11.7 - 5.6, s * 11.7 + 5.6, -15.2, -4.2, 31.2, 45)
t = drum(0, 11.5, 29.5, 8.2, S_(9.5, 12.5), 12, S_('inlay', 'stars'), seg=12)
cupola(b, 0, 11.5, t + .8, 7.6, 32, 4, S_('ark_ashlar', 'gold'), S_(1.05, 1.2), neck=[(8.4, t, 'ashlar'), (8.4, t + .4, 'cable'), (7.6, t + .8, None)])
for i in range(12): turnp(b, T(0, 11.5, 0) @ rotz(30 * i + 15) @ T(0, -8.7, 0), [(.7, 29.5, 'ashlar'), (.55, 30.2, 'bond'), (.5, t - 1, 'ashlar'), (.75, t - .5, 'cope'), (.75, t + .3, None)], 0, 360, 8); cone(*(T(0, 11.5, 0) @ rotz(30 * i + 15) @ V((0, -8.7, 0))).xy, t + .3, .75, S_(1.4, 2.2), 6, S_('ark_ashlar', 'gold'))
for s in (-1, 1):                                                           # belfries: the open storey with the bells stays, new storeys stand on it
    x, y = s * 11.7, -9.5; crowned_wall(x - 5.3, x + 5.3, y - 5.3, y + 5.3, 31.2, 33.4, 'inlay', False); q = drum(x, y, 33.4, 4.4, S_(5.4, 8.6), 8, S_('inlay', 'stars'))
    if TIER == 3: q = drum(x, y, q, 3.3, 5.4, 8, 'inlay')
    cone(x, y, q, S_(4.6, 3.6), S_(7.5, 10), 8, S_('ark_ashlar', 'ark_dome'))
    for u in (-1, 1):
        for v in (-1, 1): lantern_(b, x + u * 4.6, y + v * 4.6, 33.8, .7, 1.9, 6, 8, mat=S_('ark_ashlar', 'gold'))
    for k, yy in enumerate((-1.5, 24.6)): turnp(b, T(s * 21.8, yy, 0), [(1.7, 2, 'ashlar'), (1.7, 4, 'cable'), (1.4, 4.4, 'bond'), (1.2, 26, 'ashlar'), (1.6, 26.6, 'inlay'), (1.6, 27.6, 'ashlar'), (1.8, 28, None)], 0, 360, 12); lantern_(b, s * 21.8, yy, 28.4, 1.3, 3.2, 6, 10, mat=S_('ark_ashlar', 'gold'))
    # flying buttresses from the side towers up to the drum
    if TIER == 3:
        for yy in (6.5, 16.5):
            turnp(b, T(s * 20.5, yy, 0), [(1.5, .5, 'ashlar'), (1.5, 2.4, 'cable'), (1.25, 2.8, 'bond'), (1.05, 24.6, 'ashlar'), (1.4, 25.2, 'inlay'), (1.4, 26.2, 'cope'), (1.6, 26.6, 'ashlar'), (1.6, 27.2, 'ashlar'), (0, 29.4, None)], 0, 360, 10)      # each stands on a pier of its own
            P = [(s * (20.5 - 14.4 * u), yy, 26.6 + 9.0 * math.sin(u * math.pi / 2)) for u in (0, .25, .5, .75, 1)]
            for p, q_ in zip(P, P[1:]): beam(b, p, q_, .8, 'limestone', 1.1)
pishtaq(T(0, -16.8, 2.2), 13.2, S_(19, 24), d=1.6, a=4.0, spring=S_(8, 10), posts=TIER == 3, crest=TIER == 3, look='carved')
