# The Barracks get a round tower at each corner that had none. On the third level those carry lanterns, two more stand on the gate, and marble
# trees fill bays of the outer walls.
def before(src): return rework(src, ("box(b, -13.2, X0 + .1, 3.0,", "box(b, -12.5, X0 + .1, 3.0,"))   # behind the west windows, not in them
def after():
    b = part('Mason'); C = ((13.05, -.35), (13.05, 13.05), (-12.55, 13.05)); belts = ((S1 - .85, 'inlay', .75),)
    for x, y in C:
        if TIER == 2: bastion_(b, x, y, 1.3, F - .3, RZ + 1.0, belts, 8, batter=.25)
        else: tower_(b, x, y, 1.3, F - .3, RZ + 1.6, belts + ((HZ - .85, 'stars', .8),), batter=.25); lantern_(b, x, y, RZ + 2.0, 1.32, 2.9, 8, 8)
    if TIER == 2: return
    for s in (-1, 1): lantern_(b, s * (PW - .45), PY + .3, PH + .6, 1.3, 2.9, 8, 8)
    trees(b, T(X1 + .03, (Y0 + YB) / 2, 0) @ rotz(90), YB - Y0, 4, F + 1.5, S1 - 1.1, (1, 2)); trees(b, T(.4, YB, 0) @ rotz(180), X1 + 12.8, 7, F + 1.5, S1 - 1.1, (1, 3, 5))
