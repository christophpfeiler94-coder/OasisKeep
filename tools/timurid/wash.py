"""What eight hundred summers do to brick and tile: rain that runs down from the ledges, desert dust at the foot and on whatever lies flat,
courses that weathered darker or paler than their neighbours. The glaze stays clean but for a film of dust. bake-building.py multiplies the
baked shade by it (WASH=../timurid/wash.py). Lengths in Blender units, as in timur.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'civic'))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
BASE = dict(cedar_carved=(.86, .78, .70), gate=(.74, .68, .62), brass=(.84, .78, .70), screen=(.72, .66, .60))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    brick = m('t_paving', 't_brick', 't_hazar_a', 't_hazar_b', 't_hazar_c', 't_bannai', 't_loess'); glaze = m('t_mosaic', 't_girih', 't_carved', 't_panels', 't_dome', 't_glaze', 't_trims')
    up = n[:, 2] > .6; side = abs(n[:, 2]) < .6; broad, fine = fbm(p, .13, 0), fbm(p, .85, 1)
    out[brick] *= (1 + .10 * broad[brick] + .04 * fine[brick])[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    lay((1.03, .97, .90), brick * ease(-.1, .5, broad)); lay((.95, .975, 1.01), brick * ease(.1, -.5, broad))
    # rain: narrow tongues that reach down the walls, stronger where the wind drives it, from the west
    run = fbm(np.stack([x, y, z * .05], 1), 1.7, 2); wide = fbm(np.stack([x, y, z * .09], 1), .6, 3)
    lay((.74, .67, .59), brick * side * ease(.12, .60, run + .45 * wide) * (.34 + .18 * np.clip(-n[:, 0], 0, 1)))
    lay((.88, .84, .77), glaze * side * ease(.15, .60, run + .3 * wide) * .30)
    # the desert at the foot, and dust on whatever lies flat
    lay((.86, .75, .61), brick * side * ease(3.4, .2, z + 1.2 * broad + .6 * fine) * .5)
    lay((.90, .82, .70), brick * up * ease(-.35, .5, fine + broad) * .34); lay((.92, .87, .78), glaze * (n[:, 2] > .3) * ease(-.2, .5, wide + fine) * .30)
    return np.clip(out, .04, 1.1)
