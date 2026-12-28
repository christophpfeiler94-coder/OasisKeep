# The Camel Yard as a royal caravanserai: Rabati Malik's wall of joined flutes and its high portal over the stalls, corner towers of the Sultan Han round an open yard.
strike(-16, 5.3, -3, .8, 11.95, 14.9); strike(-16, 4.1, .8, 16, 11.95, 14.9); strike(-14.0, 3.6, -3, 1.4, 3.9, 12); strike(4, 16, 0.9, 16, 22.0, 32)       # thatch, poles, the plain watch turret
def flutes(M, L, h, n, d=.42):
    """Rabati Malik: engaged round shafts, joined two and two by arches under the cornice."""
    s = L / n; a = s / 2 - .16
    for i in range(n + 1): turnp(b, M @ T(-L / 2 + s * i, .05, 0), [(d + .22, 0, 'ashlar'), (d + .22, .9, 'ashlar'), (d, 1.1, 'bond'), (d, h, 'ashlar'), (d + .14, h + .2, 'ashlar'), (d + .14, h + .5, 'ashlar'), (.05, h + .55, None)], 180, 360, 6)
    for i in range(n): N = M @ T(-L / 2 + s * (i + .5), 0, 0); arch_panel(b, s, a * 1.265 + 1.2, a, .1, .4, N @ T(0, -.4, h + .4), front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=5, back_face=False, top=False); voussoirs(b, N @ T(0, -.4, h + .4), a, .1, .2, .1, 'ark_ashlar', 4)
    return h + a * 1.265 + 1.6
# the house: flutes on its two outer walls, a cornice of tile, turned shafts at its corners
Z = 22.2
for N, L in ((T(14.75, 7.95, 0) @ rotz(90), 13.2), (T(9.5, 14.75, 0) @ rotz(180), 10.4)):
    b.face_o([N @ V(p) for p in ((-L / 2, 0, 0), (L / 2, 0, 0), (L / 2, 0, Z), (-L / 2, 0, Z))], 'ark_bond', dirv(N, (0, -1, 0))); flutes(N, L - .2, 16.6, 6 if L > 12 else 5)
solid(b, 4.05, 14.8, .85, 14.8, [(0, Z - 2.6, 'cable'), (.12, Z - 2.3, S_('inlay', 'stars')), (.12, Z - 1.0, 'cope'), (.45, Z - .6, 'ashlar'), (.45, Z - .1, 'ashlar'), (-.7, Z, 'ashlar'), (-.7, Z - .6, None)]); battlement(b, 3.7, 15.2, .5, 15.2, Z - .1, h=1.4, base=.02, gap=2.1, w=.5)
b.face_o([V(p) for p in ((4.2, 1, Z - .5), (14.6, 1, Z - .5), (14.6, 14.6, Z - .5), (4.2, 14.6, Z - .5))], 'ark_ashlar', (0, 0, 1))
if TIER == 2: q = chortoq(b, 10.6, 10.4, Z - .5, 6.0, 4.6, False, 12); cupola(b, 10.6, 10.4, q, 2.75, 12, 2, 'ark_ashlar')
else: greatdome(b, 9.45, 7.9, Z - .5, 4.3, 2.4, 16, windows=8)
# the stalls: arches, a terrace, and the great portal in their middle, open right through to the camels
X, W, H = -5.2, S_(8.4, 9.0), S_(20.5, 24.0); h = 11.2; Y = -.5
for x0, x1 in ((-14.9, X - W / 2), (X + W / 2, 4.1)): arcade_(b, T((x0 + x1) / 2, Y, 0), x1 - x0, h, 1, 1.0, crest=False, a=(x1 - x0) * .36); merlons(b, T((x0 + x1) / 2, Y - .2, 0), x1 - x0, h + .9, 1.3, 1.6, .5)
box(b, -14.9, 4.1, Y + 1, 14.7, h, h + .92, 'ark_ashlar', bottom=True); merlons(b, T(-14.95, 7.1, 0) @ rotz(-90), 14.6, h + .9, 1.3, 2.2, .5); merlons(b, T(-5.4, 14.9, 0) @ rotz(180), 18.6, h + .9, 1.3, 1.9, .5)
arcade_(b, T(-5.4, 15.2, 0) @ rotz(180), 18.9, h - 1.0, 5, .5, fill='ark_bond', crest=False); arcade_(b, T(-15.15, 7.0, 0) @ rotz(-90), 15.0, h - 1.0, 4, .5, fill='ark_window', crest=False)
N = T(X, Y - .9, 0); pishtaq(N, W, H, d=2.6, a=W * .33, spring=S_(9.0, 12.5), crest=TIER == 3, posts=False, look='carved')
for s in (-1, 1):
    x = X + s * (W / 2 + .35)
    if TIER == 2: bastion_(b, x, Y + .2, .85, h, H - .4, ((16.6, 'inlay', .8),), n=5, seg=14, foot=1.0); cupola(b, x, Y + .2, H + .9, .7, 8, 2, 'ark_ashlar')
    else: minaret(b, x, Y + .3, h - .2, 24, 1.05, 14)
hanging_lamp(b, X, Y + .5, S_(12.6, 16.8), 1.4, 1.3)
if TIER == 3: q = greatdome(b, X, 6.6, h + .8, 3.4, 1.3, 16, windows=8)
else: cupola(b, X, 6.6, h + 1.9, 3.0, 12, 2, 'ark_ashlar', neck=[(3.4, h + .9, 'ashlar'), (3.4, h + 1.2, 'inlay'), (3.4, h + 1.7, 'ashlar'), (3.0, h + 1.9, None)])
# corner towers on the outer wall, the tall ones behind
for x, y, t, r in ((-14.0, 14.0, S_(15.5, 20), 1.25), (-14.0, -13.9, S_(7.5, 9.5), 1.2)):
    if TIER == 2: bastion_(b, x, y, r, 0, t, ((t * .62, 'inlay', .8),), n=7, seg=16, foot=1.4)
    else: tower_(b, x, y, r, 0, t, ((t * .4, 'inlay', .8), (t * .75, 'stars', .9)), 16, foot=1.4); lantern_(b, x, y, t + .3, r * .95, 2.2, 6, 10, mat='ark_ashlar')
strike(-15.2, -12.4, -15.4, -12.4, 3.0, 7)
for x in (3.35, 13.3): strike(x - 1.4, x + 1.4, -15, -12.5, 7.4, 10); cupola(b, x, -13.75, 8.7, .95, 10, 2, S_('ark_ashlar', 'gold'), neck=[(1.15, 7.3, 'ashlar'), (1.35, 7.6, 'cable'), (1.35, 7.9, 'inlay'), (1.35, 8.4, 'ashlar'), (.95, 8.7, None)])
