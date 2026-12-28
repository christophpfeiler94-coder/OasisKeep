# Ulugh Beg's Observatory at Samarkand: the round house of three storeys gets its royal gate and side screens, and a ring of lantern turrets round the roof.
# The great arc and the sphere on the roof stay free.
for k in S_((0,), (0, 90, 180, 270)):
    N = rotz(k); pishtaq(N @ T(0, -30.2, 1.0), 16 if k == 0 else 14, S_(30, 34) if k == 0 else 24, d=2.2, a=4.6 if k == 0 else 4.0, fill=None if k == 0 else 'ark_window', deep=1.2, spring=S_(12, 14) if k == 0 else 10.5, posts=k == 0, crest=TIER == 3 and k == 0, look='carved' if k == 0 else 'ashlar')
n = S_(8, 16)
turnp0(b, I, [(27.7, 25.2, 'ashlar'), (28.3, 25.7, 'cable'), (28.3, 26.1, S_('inlay', 'stars')), (28.3, 27.4, 'ashlar'), (28.6, 27.6, 'cope'), (28.6, 28.0, 'ashlar'), (26.8, 28.05, 'ashlar'), (26.8, 25.4, None)], 0, 360, 64)
for i in range(n):
    a = 360 * (i + .5) / n; p = rotz(a) @ V((0, -27.6, 0)); q = rotz(a) @ V((0, -28.6, 0)); turnp(b, T(q.x, q.y, 0), [(2.0, 1.0, 'ashlar'), (1.9, 3.4, 'cable'), (1.6, 3.8, 'bond'), (1.5, 15, 'cable'), (1.55, 15.3, 'stars'), (1.55, 16.6, 'ashlar'), (1.5, 16.8, 'bond'), (1.45, 27, 'ashlar'), (1.9, 27.6, 'cope'), (1.9, 28.2, None)], 0, 360, 12)
    if TIER == 2: cupola(b, q.x, q.y, 28.8, 1.6, 10, 2, 'ark_ashlar', neck=[(1.9, 28.1, 'ashlar'), (1.6, 28.8, None)])
    else: beacon(q.x, q.y, 28.1, 1.75, 4.4, 'gold' if i % 2 else 'ark_dome', 8)
