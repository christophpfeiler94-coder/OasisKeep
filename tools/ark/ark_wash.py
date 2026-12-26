"""What five hundred summers and winters do to the citadel: rain that runs from the brackets and the bands and leaves its mark on the
marble, desert dust at the foot and on the ledges, floors trodden dull where people walk, soot over the fires. bake-building.py
multiplies the baked shade by it (WASH=../ark/ark_wash.py). Lengths in Blender units, as in ark.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'civic'))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
WALK, COURT, SILL = 22.0, 14.0, 3.2
BASE = dict(cedar=(.80, .74, .70), cedar_carved=(.92, .84, .76), oldwood=(.80, .72, .64), roofglaze=(.92, .95, .94), brass=(.80, .74, .66), foliage=(.92, .92, .84), palmleaf=(.95, .95, .88), carpet=(.92, .88, .86), hide=(.92, .86, .78), soil=(.62, .55, .50), limewash=(.93, .84, .70))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    marble = np.char.startswith(mat.astype(str), 'ark_') & ~m('ark_lamp', 'ark_window', 'ark_gate'); up = n[:, 2] > .6; side = abs(n[:, 2]) < .6
    broad, fine = fbm(p, .10, 0), fbm(p, .7, 1); far = np.maximum(abs(x), abs(y)); outer = far > 28.2
    out[marble] *= (1 + .07 * broad[marble] + .035 * fine[marble])[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    lay((1.03, .985, .93), marble * ease(-.1, .5, broad)); lay((.965, .985, 1.02), marble * ease(.1, -.5, broad))
    # rain: narrow tongues under every ledge, wider and paler the further they come down
    run = fbm(np.stack([x, y, z * .05], 1), 1.6, 2); wide = fbm(np.stack([x, y, z * .10], 1), .55, 3)
    for top, long, k in ((21.4, 3.0, .55), (18.0, 1.2, .3), (14.7, 6.5, .60), (28.6, 4.5, .5), (3.2, 2.6, .45)):
        t = top - z; lay((.66, .60, .53), marble * side * (outer | (z > 23)) * (t > 0) * ease(-.02, .42, run + .35 * wide) * ease(long, 0, t + 1.6 * wide) * k)
    lay((.80, .75, .69), marble * side * outer * ease(.0, .5, wide) * ease(3.0, 9.0, z) * ease(14.6, 11, z) * .45)
    # the desert at the foot: blown sand rubs the lowest courses and stays in them
    lay((.80, .70, .57), marble * side * outer * ease(5.2, .4, z + 1.5 * broad + .8 * fine) * .55); lay((.78, .68, .56), marble * side * outer * ease(1.0, .0, z + .5 * fine) * .5)
    # dust on whatever lies flat, thickest along the foot of walls; a path worn along the wall-walk, up the ramp and through the court
    lay((.90, .82, .70), marble * up * ease(-.35, .5, fine + broad) * .38)
    walk = marble * up * (abs(z - WALK) < .2) * (far > 24.4); lay((.80, .75, .70), walk * ease(1.7, .3, abs(far - 27.0) + .8 * fine) * .45)
    way = marble * up * (abs(x) < 3.2) * (y < -6); lay((.84, .79, .73), way * ease(2.6, .4, abs(x) + .9 * fine) * .6)
    yard = marble * up * (abs(z - COURT) < .15); path = np.minimum.reduce([np.hypot(x, np.maximum(0, abs(y + 1) - 5)) - 1.2, np.hypot(np.maximum(0, abs(x) - 13), y + 7.4), np.hypot(abs(x) - 7.4, np.maximum(0, abs(y) - 7.5)) + .4]); lay((.85, .80, .74), yard * ease(1.9, .3, path + fine) * .55)
    # soot over the braziers and the lamps of the gate
    for bx, by, bz, r in ((-3.6, 9.6, 17.4, 2.4), (3.6, 9.6, 17.4, 2.4), (-2.6, -30.4, 12.4, 1.6), (2.6, -30.4, 12.4, 1.6)): d = np.hypot(np.hypot(x - bx, y - by), np.maximum(0, abs(z - bz - 1.5) - 1.5)); lay((.62, .56, .50), (z > bz - .6) * ease(r, .2, d + .4 * fine) * .5)
    glaze = m('ark_dome'); lay((.86, .86, .80), glaze * ease(.0, .5, wide) * .35); lay((1.05, 1.03, .98), glaze * ease(.1, -.4, broad) * .5)
    return np.clip(out, .04, 1.1)
