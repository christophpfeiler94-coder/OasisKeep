# Shah-i-Zinda: the street of the tombs at Samarkand. Every tomb gets the tall screen and the high ribbed dome of its own that Timur's court gave it.
D = [(-14, 23, 5.4, 22.5), (12, 23, 6.2, 16.4), (-14, 9, 5.6, 13.6), (14, 9, 5.8, 13.0), (-22, -6, 4.6, 12.6), (-13, -7, 3.9, 9.6), (15, -6, 4.8, 11.0)]
pick = (1, 2, 3, 6) if TIER == 2 else range(7); mats = ['ark_dome', 'gold', 'ark_dome', 'ark_dome', 'gold', 'ark_dome', 'ark_dome']
for i in pick:
    x, y, r, z = D[i]; strike(x - r - .6, x + r + .6, y - r - .6, y + r + .6, z, 45); k = r * .84; crowned_wall(x - r * .98, x + r * .98, y - r * .98, y + r * .98, z - 1.4, z + .5, 'inlay', False)
    t = drum(x, y, z + .5, k, S_(4.6, 7.4) + (i == 0) * 2, S_(8, 12), S_('inlay', 'stars')); cupola(b, x, y, t + .5, k * .97, S_(16, 24), 3, S_('ark_ashlar', mats[i]), S_(1.12, 1.3), neck=[(k, t, 'ashlar'), (k * .97, t + .5, None)])
    if TIER == 3:
        for u, v in ((-1, -1), (1, -1), (-1, 1), (1, 1)): cupola(b, x + u * r * .84, y + v * r * .84, z + 1.4, .7, 8, 2, 'gold', neck=[(.85, z + .5, 'ashlar'), (.85, z + 1.2, 'ashlar'), (.7, z + 1.4, None)])
# the great screens: at the gate, and at the head of the street
pishtaq(T(0, -28.4, .4), 17.6, S_(24, 30), d=1.5, a=4.4, spring=S_(9, 10.5), posts=True, crest=TIER == 3)
box(b, -6.2, 6.2, 24.2, 26.4, 0, 8.1, 'ark_bond'); pishtaq(T(0, 24.2, 8), 12.4, S_(22, 30), d=2.2, a=3.6, fill='ark_window', deep=1.3, posts=TIER == 3, crest=TIER == 3)
if TIER == 3:
    for s in (-1, 1): minaret(b, s * 11.2, -26.4, .4, 38, 1.7, 14)
