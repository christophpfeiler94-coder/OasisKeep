# The Tannery: the drying lofts of the Chouara at Fez, storey on storey of open arches full of hanging hides behind the vats, which lie open to the sky; a drying tower with wind slots.
strike(-10.4, 5.4, 1.2, 10.4, 7.25, 13)
X0, X1, Y0, Y1 = -9.95, 5.15, 1.3, 9.95
def hides(x0, x1, y, z, n):
    """Skins over a pole, some tan, some dyed."""
    rod(b, (x0, y, z), (x1, y, z), .09, 'cedar', 6)
    for i in range(n):
        x = x0 + (x1 - x0) * (i + .5) / n; w = (x1 - x0) / n * .36; l = RNG.uniform(1.9, 2.5); m = ('hide', 'leather', 'hide', 'canvas')[(i + int(z)) % 4]; pts = [(-w * .8, 0), (w * .8, 0), (w * .75, -l * .3), (w * 1.05, -l * .8), (w * .6, -l * .75), (w * .3, -l), (-w * .3, -l), (-w * .6, -l * .75), (-w * 1.05, -l * .8), (-w * .75, -l * .3)]
        for y_, d in ((y - .1, -1), (y + .1, 1)): b.face_o([V((x + a, y_, z + c)) for a, c in pts], m, (0, d, 0), [(a, c) for a, c in pts])
def loft(x0, x1, y0, y1, z, h, n, m, row, sides='fblr'):
    """One storey: arches on every side, a floor, a cornice."""
    for s, N, L, k in (('f', T((x0 + x1) / 2, y0, z), x1 - x0, n), ('b', T((x0 + x1) / 2, y1, z) @ rotz(180), x1 - x0, n), ('r', T(x1, (y0 + y1) / 2, z) @ rotz(90), y1 - y0 - 1.4, m), ('l', T(x0, (y0 + y1) / 2, z) @ rotz(-90), y1 - y0 - 1.4, m)):
        w = L / k; a = w * .36; sp = under(h, a, h * .55)
        for i in range(k): F = N @ T(-L / 2 + w * (i + .5), 0, 0); arch_panel(b, w, h, a, sp, .7, F, front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=5, top=False); voussoirs(b, F, a, sp, .16, .1, 'ark_ashlar', 5)
        if s in 'fr': box(b, -L / 2, L / 2, .22, .36, .0, .95, 'cedar', N)          # a rail of cedar
    solid(b, x0, x1, y0, y1, [(0, z + h - .02, 'ashlar'), (.12, z + h + .1, row), (.12, z + h + .7, 'cope'), (.32, z + h + .85, 'ashlar'), (.32, z + h + 1.1, 'ashlar'), (-.3, z + h + 1.15, None)]); [b.face_o([V(p) for p in ((x0, y0, c), (x1, y0, c), (x1, y1, c), (x0, y1, c))], 'ark_ashlar', (0, 0, d)) for c, d in ((z + h + 1.13, 1), (z + h - .02, -1))]; return z + h + 1.1
solid(b, X0, X1, Y0, Y1, [(0, 6.6, 'ashlar'), (.1, 6.7, 'cable'), (.1, 7.0, 'inlay'), (.1, 7.7, 'cope'), (.35, 7.9, 'ashlar'), (.35, 8.2, 'ashlar'), (-1, 8.25, None)]); b.face_o([V(p) for p in ((X0, Y0, 8.2), (X1, Y0, 8.2), (X1, Y1, 8.2), (X0, Y1, 8.2))], 'ark_ashlar', (0, 0, 1))
arcade_(b, T((X0 + X1) / 2, Y1 + .4, 0) @ rotz(180), X1 - X0, 5.8, 4, .4, fill='ark_bond', crest=False); arcade_(b, T(X0 - .4, 5.6, 0) @ rotz(-90), Y1 - Y0, 5.8, 2, .4, fill='ark_bond', crest=False)
h = S_(4.6, 4.3); z1 = loft(X0 + .1, X1 - .1, Y0 + .1, Y1 - .1, 8.2, h, 5, 2, 'inlay'); hides(X0 + 1, X1 - 1, 2.6, 8.2 + h - .7, 7); hides(X0 + 1, X1 - 1, 5.4, 8.2 + h - .7, 7)
x1 = X1 - S_(4.6, 5.2)
if TIER == 3: z2 = loft(X0 + .1, x1, Y0 + 1.6, Y1 - .1, z1, h, 4, 2, 'stars'); hides(X0 + 1, x1 - .9, Y0 + 2.9, z1 + h - .7, 5)
W = 4.4; tx, ty = X1 - W / 2 - .2, Y1 - W / 2 - .3; windcatcher(b, T(tx, ty, 0), W, S_(8.5, 13.0), z1 - .1, 4)
if TIER == 3:
    z3 = loft(X0 + .1, x1 - 2.4, Y0 + 3.4, Y1 - .1, z2, h - .5, 3, 1, 'inlay'); hides(X0 + 1, x1 - 3.2, Y0 + 4.6, z2 + h - 1.2, 4)
    for x in (X0 + 1.2, x1 - 3.6): lantern_(b, x, Y1 - 1.3, z3, .95, 1.7, 6, 10)
    cupola(b, (X0 + x1 - 2.3) / 2, 6.9, z3 + .7, 1.9, 12, 2, 'gold', neck=[(2.2, z3 - .1, 'ashlar'), (2.2, z3 + .5, 'ashlar'), (1.9, z3 + .7, None)])
    x = x1 - 1.4; lantern_(b, x, Y0 + 2.6, z2, .8, 1.5, 6, 8)
else:
    for y in (2.4, 5.4, 8.4):                                              # hides in the wind on the roof, on frames of cedar
        for x in (X0 + .8, -4.7, x1 - .8): rod(b, (x, y, z1 - .1), (x, y, z1 + 3.5), .16, 'cedar', 6)
        hides(X0 + .4, x1 - .4, y, z1 + 3.2, 5)
    for x in (X0 + .8, -4.7, x1 - .8): rod(b, (x, 1.8, z1 + 3.4), (x, 9.0, z1 + 3.4), .13, 'cedar', 6)
    for x in (X0 + .9, X1 - .9): cupola(b, x, Y0 + .9, z1 + .5, .7, 8, 2, 'ark_ashlar', neck=[(.9, z1 - .1, 'ashlar'), (.9, z1 + .35, 'ashlar'), (.7, z1 + .5, None)])
for x in (-6.8, -2.4, 2.0): hanging_lamp(b, x, 1.9, 8.2 + h, .9, .8)
