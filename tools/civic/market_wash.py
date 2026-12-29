"""What years of trade leave on the market: a lane trodden pale down its middle and dark along the stalls, splashed juice before the fruit, a
stain of spice round the sacks, rain below the copings, dust on the awnings where the wind lays it down. bake-building.py multiplies the
baked shade by it (WASH=market_wash.py). The lanterns burn after dark, so clean material stands at NEUTRAL (GLOWS in
src/building-detail.js). Lengths in Blender units, as in market.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32); NEUTRAL = .7
F, Y0, H, GY = .5, 4.0, 8.2, 3.2                                         # as in market.py
BASE = dict(limestone=(1.20, 1.16, 1.09), lime_coat=(1.12, 1.06, .98), yard_floor=(1.26, 1.22, 1.16), yard_wall=(1.32, 1.24, 1.14), yard_cope=(1.10, 1.06, 1.0), bazaar_awning=(1.22, 1.18, 1.10), awning=(1.30, 1.27, 1.20), bazaar_wares=(1.26, 1.24, 1.20), garden_bloom=(1.18, 1.18, 1.14),
            carpet=(1.16, 1.12, 1.08), kilim=(1.18, 1.14, 1.10), china=(1.25, 1.24, 1.20), brass=(1.10, 1.0, .84), spice=(1.24, 1.22, 1.18), cedar_carved=(1.12, 1.05, .95), field=(1.12, 1.12, 1.08), vine=(1.12, 1.12, 1.08), frieze=(1.14, 1.13, 1.08), braid=(1.12, 1.12, 1.08), chain=(1.12, 1.12, 1.08), earth=(1.05, 1.0, .94), terracotta=(1.05, .96, .88), dates=(.55, .48, .42))
def wash(p, n, mat):
    x, y, z = p.T; out = np.full((len(p), 3), 1.18, np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); w = .55 * fine + .3 * broad; out *= (.96 + .08 * broad + .05 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .10], 1), 1.5, 2); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5; low = z < F + .35
    floor = m('yard_floor', 'limestone') * up * low; lay((.94, .88, .80), floor * ease(-.3, .5, broad + .4 * fine) * .7); lay((1.34, 1.30, 1.24), floor * ease(1.9, .5, abs(x + .35) + .8 * w) * .8)
    lay((.66, .60, .52), floor * ease(1.5, .3, abs(abs(x + .35) - 2.9) + .7 * w) * .55)      # dirt gathers along the stalls
    lay((.72, .55, .48), floor * ease(1.3, .2, np.hypot(x + 3.0, (y + 7.6) * .6) + .7 * w) * .7); lay((.95, .70, .38), floor * ease(1.6, .4, np.hypot((x - 7.0) * .55, y + 5.7) + .6 * w) * .75); lay((.80, .74, .68), floor * ease(.4, .0, abs(z - F) + .3 * fine) * (abs(x) > 8.6) * .5)
    kerb = m('yard_cope'); lay((.76, .69, .60), kerb * side * ease(.45, .05, z + .2 * fine) * .8); lay((1.10, 1.08, 1.04), kerb * up * (abs(x + .35) < 2.4) * (y < -9) * .8)
    wall = m('yard_wall', 'lime_coat') * side; lay((.72, .63, .54), wall * ease(3.2, 1.4, z + .8 * fine) * .55); lay((.80, .72, .64), wall * ease(-.05, .45, streak) * ease(H - 4.5, H - .5, z) * .5); lay((1.08, 1.02, .94), wall * ease(.1, .6, broad) * .5)
    stone = m('limestone') * side; lay((.84, .76, .66), stone * ease(-.05, .5, fine + .5 * streak) * .6); lay((.70, .62, .53), stone * ease(1.9, .4, z + .5 * fine) * .55); lay((.78, .70, .62), stone * ease(8.0, 11.0, z) * ease(-.1, .4, streak) * .5)
    lay((.66, .58, .50), m('lime_coat', 'boards') * (y > Y0 + .7) * (z < H) * .55)                                                    # dim behind the arches, lamp soot under the ceiling
    tile = m('field', 'vine', 'frieze', 'braid', 'chain'); lay((.88, .83, .74), tile * ease(-.1, .5, streak + .3 * fine) * .5)
    cloth = m('bazaar_awning', 'awning'); lay((.84, .74, .60), cloth * ease(.0, .7, broad + .5 * fine) * .55); lay((1.08, 1.06, 1.02), cloth * up * ease(.0, -.6, broad) * .6)
    lay((.80, .72, .62), m('terracotta', 'sack_weave') * ease(1.0, .55, z + .2 * fine) * .6); lay((.78, .68, .50), m('brass') * ease(-.1, .5, fbm(p, 2.6, 4)) * .5)
    wood = m('cedar_carved', 'yard_beam', 'blue_boards'); lay((.80, .74, .66), wood * side * ease(-.1, .6, fine + broad) * .5); lay((.62, .56, .50), wood * ease(1.0, .5, z) * .5)
    return np.clip(out, .04, 1 / NEUTRAL) * NEUTRAL
