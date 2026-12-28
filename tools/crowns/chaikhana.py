# The Tea House: the storeyed tea houses and summer mosques of Bukhara and Samarkand (Bolo Hauz, Lyab-i Hauz). A lit upper storey over the old roof with
# a columned porch looking down on the pool; on the third level three domes and a belvedere. Beds, pool and tree keep their places.
strike(-9.8, 19.6, 3.4, 20, 13.0, 23)
crowned_wall(-9.2, 19.2, 3.4, 19.4, 12.6, 14.4, 'inlay', False)
Z = 14.4; H_ = S_(8.0, 9.0)
crowned_wall(-8.6, 18.6, 10.6, 18.9, Z, Z + H_ + .4, S_('inlay', 'stars'))
arcade_(b, T(5, 9.95, Z), 26.0, H_, 7, .6, fill='ark_window', crest=False); arcade_(b, T(5, 19.4, Z) @ rotz(180), 26.0, H_, 7, .5, fill='ark_window', crest=False)
for s, x in ((-90, -9.1), (90, 19.1)): arcade_(b, T(x, 14.7, Z) @ rotz(s), 8.0, H_, 2, .5, fill='ark_window', crest=False)
talar(b, S_(-3.5, -9.0), S_(13.5, 19.0), 3.7, 10.4, Z, Z + H_ + S_(-1.2, -.8), S_(5, 8), 1, .27)
for x in (S_(-3.2, -8.7), S_(13.2, 18.7)): rail(b, V((x, 4.0)), V((x, 9.6)), Z, 1.3, .3, posts=3)
rail(b, V((S_(-3.2, -8.7), 4.0)), V((S_(13.2, 18.7), 4.0)), Z, 1.3, .3, posts=3.2)
x0, x1 = S_(-3.5, -9.0), S_(13.5, 19.0); y0, y1, z0 = 3.2, 10.5, Z + H_ + S_(-.85, -.45); q = [V((x0 - .5, y0, z0)), V((x1 + .5, y0, z0)), V((x1 + .5, y1, z0 + 2.4)), V((x0 - .5, y1, z0 + 2.4))]
l = x1 - x0 + 1; b.face_o(q, 'roofglaze', (0, -1, 3), [(0, 0), (l, 0), (l, 7.7), (0, 7.7)])                      # a glazed lean-to over the porch
for k in (0, 1): b.face_o([V((q[k].x, y0, z0)), V((q[k].x, y1, z0 + 2.4)), V((q[k].x, y1, z0 - .1))], 'ark_ashlar', (k * 2 - 1, 0, 0))
for i in range(S_(4, 7)): hanging_lamp(b, S_(-3.5, -9) + (17, 28)[TIER - 2] * (i + .5) / S_(4, 7), 6.6, Z + H_ - 2.0, 1.2, .8)
T_ = Z + H_ + .4
if TIER == 2:
    greatdome(b, 14.0, 14.7, T_, 3.2, 1.2, 16, 'ark_ashlar', 8)
    for x in (-5.5, -.5, 4.5, 9): cupola(b, x, 14.7, T_ + .8, 1.5, 12, 2, 'ark_ashlar', neck=[(1.8, T_, 'ashlar'), (1.8, T_ + .3, 'inlay'), (1.8, T_ + .7, 'ashlar'), (1.5, T_ + .8, None)])
else:
    greatdome(b, 5.0, 14.7, T_, 4.0, 2.4, 24, windows=12)
    for x in (-4.6, 14.6): greatdome(b, x, 14.7, T_, 2.7, 1.6, 16, 'gold', 8)
    for x in (-8.4, 18.4):
        for y in (11.0, 18.6): lantern_(b, x, y, T_ + .4, .85, 2.2, 6, 8)
# two gate posts with lanterns at the front, for the guests
for s in (-1, 1):
    x = s * 5.2; solid(b, x - .8, x + .8, -19.7, -18.1, [(.15, .4, 'ashlar'), (.15, 1.2, 'ashlar'), (0, 1.3, 'bond'), (0, S_(5.2, 6.6), 'inlay'), (0, S_(5.9, 7.3), 'cope'), (.25, S_(6.1, 7.5), 'ashlar'), (.25, S_(6.4, 7.8), 'ashlar'), (-.3, S_(6.45, 7.85), None)]); lantern_(b, x, -18.9, S_(6.9, 8.3), .7, 1.7, 6, 8, mat=S_('ark_ashlar', 'gold'))
