"""What the years do to the Stone Mason's buildings: desert dust at the foot and on whatever lies flat, faint tongues of rain down the walls,
and the paler look of old wood and brass. The marble of the third level (TIER=3) is kept clean and takes about half of it. bake-building.py
multiplies the baked shade by it (WASH=../stonemason/wash.py). Lengths in Blender units, 10 to a tile."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'civic'))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32); K = .5 if os.environ.get('TIER') == '3' else 1
BASE = dict(cedar=(.80, .74, .70), oldwood=(.80, .72, .64), boards=(.82, .75, .68), brass=(.84, .78, .70), carpet=(.92, .88, .86))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    stone = np.char.startswith(mat.astype(str), 'ark_') & ~m('ark_lamp', 'ark_window', 'ark_gate', 'ark_dome'); up = n[:, 2] > .6; side = abs(n[:, 2]) < .6
    broad, fine = fbm(p, .22, 0), fbm(p, 1.1, 1); out[stone] *= (1 + K * (.07 * broad[stone] + .035 * fine[stone]))[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k * K, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    lay((1.03, .98, .92), stone * ease(-.1, .5, broad)); lay((.965, .985, 1.02), stone * ease(.1, -.5, broad))
    run = fbm(np.stack([x, y, z * .06], 1), 2.4, 2); wide = fbm(np.stack([x, y, z * .10], 1), .9, 3)
    lay((.70, .62, .54), stone * side * ease(.12, .6, run + .4 * wide) * .42)
    lay((.82, .71, .57), stone * side * ease(2.2, .3, z + .8 * broad + .5 * fine) * .55)
    lay((.90, .82, .70), stone * up * ease(-.35, .5, fine + broad) * .36)
    lay((.86, .86, .80), m('ark_dome') * ease(.0, .5, wide) * .35)
    return np.clip(out, .04, 1.1)
