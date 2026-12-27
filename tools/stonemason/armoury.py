# The Armoury's corner turrets come down to the ground as round towers. The third level sets two lanterns on the gate, four small domes round
# the great one, and marble trees in relief between the windows.
def before(src): return src
def after():
    b = part('Mason'); zt = HZ - 2.2; side = lambda s: rotz(90 * s) @ T(0, -X - .02, 0)
    for x, y in ((-X, Y0), (X, Y0), (-X, YB)): tower_(b, x * .985, y + (.15 if y < 0 else -.15), 1.02, .35, zt + 1.0, ((S1 - .75, 'inlay', .7),), 18, .22, 1.6)
    if TIER == 2: return
    for s in (-1, 1): lantern_(b, s * (PW - .35), PY + .15, PH + .5, 1.0, 2.3, 6, 8)
    for x in (-1, 1):
        for y in (-1, 1): cupola(b, DX + x * 2.62, DY + y * 2.62, RZ + 2.4, .52, 8, 2, neck=[(.6, RZ + 1.55, 'ashlar'), (.6, RZ + 1.95, 'cable'), (.6, RZ + 2.2, 'ashlar'), (.5, RZ + 2.4, None)])
    W = YB - Y0 - .12; m = (Y0 + YB) / 2
    for s in (-1, 1): trees(b, T(s * (X + .02), m, 0) @ rotz(90 * s), W, 4, F + 1.35, S1 - 1.2, (1, 2, 3) if s > 0 else (0, 1, 2))
    trees(b, T(0, YB, 0) @ rotz(180), 2 * X, 6, F + 1.35, S1 - 1.2, (0, 2, 3, 5))
