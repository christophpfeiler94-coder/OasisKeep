"""What summers and winters do to the travertine keep: rain that runs from the bands and leaves its mark on the battered walls, desert dust at
the foot and on the ledges, a path trodden dull on the walk, soot over the fires. bake-building.py multiplies the baked shade by it
(WASH=../kurgan/keep2_wash.py). Lengths in Blender units, as in keep2.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'civic'))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
WALK = 18.0
BASE = dict(cedar=(.80, .74, .70), cedar_carved=(.92, .84, .76), oldwood=(.80, .72, .64), boards=(.82, .75, .68), brass=(.80, .74, .66), carpet=(.92, .88, .86))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    stone = np.char.startswith(mat.astype(str), 'ark_') & ~m('ark_lamp', 'ark_window', 'ark_gate', 'ark_dome'); up = n[:, 2] > .6; side = abs(n[:, 2]) < .6
    broad, fine = fbm(p, .16, 0), fbm(p, .9, 1); far = np.maximum(abs(x), abs(y)); outer = far > 20.2
    out[stone] *= (1 + .07 * broad[stone] + .035 * fine[stone])[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    lay((1.03, .98, .92), stone * ease(-.1, .5, broad)); lay((.965, .985, 1.02), stone * ease(.1, -.5, broad))
    # rain: narrow tongues under every band, wider and paler the further they come down
    run = fbm(np.stack([x, y, z * .06], 1), 1.9, 2); wide = fbm(np.stack([x, y, z * .10], 1), .7, 3)
    for top, long, k in ((18.7, 2.4, .5), (14.1, 3.6, .5), (9.1, 4.0, .5), (2.6, 2.0, .4), (24.0, 3.0, .4)):
        t = top - z; lay((.68, .60, .52), stone * side * (outer | (z > WALK + 1)) * (t > 0) * ease(0, .45, run + .35 * wide) * ease(long, 0, t + 1.2 * wide) * k)
    # the desert at the foot, and dust on whatever lies flat
    lay((.82, .71, .57), stone * side * outer * ease(3.6, .2, z + 1.1 * broad + .6 * fine) * .55)
    lay((.90, .82, .70), stone * up * ease(-.35, .5, fine + broad) * .36)
    lay((.82, .76, .70), stone * up * (abs(z - WALK) < .2) * ease(1.1, .2, abs(far - 17.8) + .6 * fine) * .45)
    lay((.84, .78, .71), stone * up * (abs(x) < 3) * (y < -20) * ease(2.6, .3, abs(x) + .7 * fine) * .5)
    for bx, by in ((-5.0, -7.4), (5.0, -7.4)): d = np.hypot(np.hypot(x - bx, y - by), np.maximum(0, abs(z - WALK - 2) - 1.5)); lay((.64, .57, .50), ease(1.8, .2, d + .4 * fine) * .5)
    glaze = m('ark_dome'); lay((.86, .86, .80), glaze * ease(.0, .5, wide) * .35)
    return np.clip(out, .04, 1.1)
