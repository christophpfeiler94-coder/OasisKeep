"""What sun, feet and the saw do to the woodcutter's yard: paths trodden through the dust, sawdust pale under the cut, trunks dark where
they touch the ground, sawn ends gone grey the longer they lie, a thatch bleached on top, the crowns of this morning still green.
bake-building.py multiplies the baked shade by it (WASH=woodcutter_wash.py), so the shared materials stay clean for other buildings.
Lengths in Blender units, as in woodcutter.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
F, CX, HALF, FY, BY, SP = .28, -5.6, 3.7, 2.0, 9.15, 5.35
A0, B0 = A(-4.75, -6.35, F + .78), A(8.15, -5.75, 9.35)                    # the trunk on the saw stage
BASE = dict(lime_coat=(1, .97, .92), clay=(.90, .86, .82), yard_wall=(.93, .89, .84), yard_beam=(1, .98, .96), oldwood=(.95, .94, .92), palm_board=(1, .98, .94), palm_cut=(.92, .89, .85), shavings=(1, .97, .86), stone_split=(.84, .77, .69),
    straw=(.90, .84, .76), iron_forged=(.92, .90, .88), anvil_steel=(1, .99, .97), terracotta=(.82, .76, .72), screen=(.55, .50, .46), brass=(.66, .58, .52), log_bark=(.88, .82, .76), blue_boards=(1, 1, 1), dark=(.6, .5, .4))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5
    out *= (.95 + .09 * broad + .06 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .11], 1), 1.5, 2); w = .6 * fine
    def seg(a, b): ax, ay, bx, by = *a, *b; t = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1); return np.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))
    # the ground: dust lies golden where they saw and split; feet have swept the ways clear, down to the brown earth
    floor = m('saw_floor'); out[floor] *= A(.92, .90, .84); path = np.minimum.reduce([seg((-6.1, -9.4), (-5.9, -4.5)), seg((-5.9, -4.5), (-5.6, 1.8)), seg((-5.7, -2.6), (1.0, 1.4)), seg((1.0, 1.4), (8.2, 1.9)), seg((-5.9, -5.0), (-7.2, -5.6))])
    lay((.80, .73, .65), floor * ease(1.25, .25, path + w) * .85); lay((.88, .83, .76), floor * ease(-.1, .55, broad) * .6); dust = np.minimum.reduce([d(3.4, -6.1) * .72, d(1.9, -1.8), d(-8.2, -5.9) * .9]); lay((1.10, 1.12, 1.12), floor * ease(2.9, 1.0, dust + w) * .9)
    lay((.62, .53, .45), floor * ease(1.0, .1, 9.4 - np.maximum(abs(x), abs(y)) + .5 * fine) * .55); lay((.62, .54, .47), floor * (y > 2.2) * (x > -2.2) * .45)
    # palm trunks: brown and damp below, silver on the back; the one on the stage and the round on the horse are fresh, those in the pile are not
    pal = m('palm_trunk'); lay((.62, .53, .45), pal * ease(1.0, .1, z + .4 * fine) * .6); lay((.86, .82, .77), pal * ease(-.05, .6, fine + .6 * broad) * .5); lay((.80, .74, .68), pal * (y > 2.2) * .5); lay((.88, .90, .92), pal * up * .5)
    ends = m('palm_cut'); old = ends * (y > 2.0) * (y < 4.5); lay((.82, .76, .69), old * (.55 + .45 * np.sin(np.floor((x + 9) / 1.38) * 2.4 + np.floor(z / 1.2) * 1.7))); lay((.70, .66, .62), ends * (y > 9)); lay((.84, .78, .70), ends * (x < -7) * ease(-.2, .4, fine) * .6)
    # sawn wood: yellow on the stage, tea-brown in the stack, each board its own
    bd = m('palm_board'); stage = bd * (y < -3) * (x > .5); lay((1.06, 1.06, 1.02), stage * .8); own = np.sin(np.floor((x - 6.15) / .6) * 2.1 + np.floor((z - .4) / .3) * 3.7); lay((.74, .66, .57), bd * (x > 5.5) * (y > 2) * (.5 + .4 * own)); lay((.80, .73, .65), bd * (x < -7) * (.4 + .5 * fine)); lay((.70, .68, .67), bd * (y > 9) * .8)
    out[m('log_bark') * (y < -3) * (x > .5)] *= A(1.0, .80, .58)                 # the bark left on the squared trunk is fresh and brown
    # thatch: bleached where the sun lies on it, brown in the folds and under it; the crowns in the yard are this morning's
    th = m('frond_roof'); green = th * (z < 3.4) * (y < 3) * (x > 3); roof = th * (z > 4); lay((.99, 1.0, 1.0), roof * up); lay((.86, .80, .70), roof * ease(-.15, .45, broad + .5 * fine) * .75); lay((.90, .95, .78), roof * ease(.05, .5, fbm(p, .35, 3)) * .6); lay((.62, .52, .42), roof * (n[:, 2] < -.3)); lay((.80, .73, .64), roof * ease(2.4, 1.2, y + .4 * fine) * .55)
    lay((.40, 1.0, .26), green); lay((.72, .80, .62), green * ease(-.3, .4, fine) * .6)
    # limewash: rain below the coping, splashes and dust at the foot, a shine where hands and shoulders pass
    wall = m('lime_coat') * side; arch = np.hypot(x - CX, np.maximum(0, z - SP)) - HALF; lay((.78, .70, .60), wall * ease(3.4, .9, z + .9 * fine) * .6); lay((.76, .68, .58), wall * ease(-.05, .45, streak) * ease(-2.6, -.2, arch + .5 * streak) * (z > 4) * .65); lay((.80, .73, .65), wall * (abs(x - CX) < 2.6) * (y < 3) * ease(5.4, 2.6, z + fine) * .4); lay((.90, .85, .78), wall * ease(-.05, .6, broad) * .6)
    lay((.72, .64, .57), wall * (x > -2.6) * (y > 2.8) * ease(2.0, 5.5, z + fine) * .35)
    # clay: damp at the foot, patched and cracked on the vault, dark runs from the wall's top
    clay = m('clay'); lay((.66, .59, .53), clay * ease(1.7, .1, z + .7 * fine) * .8); lay((.98, .90, .80), clay * ease(-.2, .5, broad)); lay((.70, .64, .57), clay * (z > 5.6) * ease(.0, .4, fbm(p, .5, 3)) * .65); lay((.64, .57, .50), clay * (z > 5.6) * ease(.05, .0, abs(fbm(p, .8, 2) - .03)) * .55); lay((.72, .65, .58), clay * side * (z < 6.6) * ease(.0, .5, streak) * ease(3.0, 6.0, z) * .6)
    lay((.78, .71, .64), m('yard_wall') * ease(-.2, .5, fine) * .6); lay((.70, .62, .54), m('yard_wall') * (y > 8) * (y < 8.45) * .5)
    # poles and planks: grey above, dark where hands take hold and where they stand in the ground; iron with a breath of rust
    pole = m('yard_beam', 'oldwood'); lay((.98, 1.02, 1.05), pole * up * .7); lay((.66, .58, .50), pole * ease(.9, .0, z + .3 * fine) * .7); lay((.80, .73, .66), pole * ease(-.1, .5, fine + .4 * streak) * .6); lay((.72, .52, .38), m('iron_forged') * ease(.0, .5, fine + .5 * broad) * .3)
    door = m('blue_boards'); lay((.80, .78, .74), door * ease(2.2, .4, z + .6 * fine) * .7); lay((.86, .90, .90), door * ease(-.2, .5, fine) * .6)
    lay((.88, .82, .74), m('pennant', 'kilim') * ease(-.3, .5, broad + .4 * fine) * .6); lay((.76, .68, .60), m('straw', 'terracotta') * ease(1.2, .1, z + .4 * fine) * .6)
    return np.clip(out, .04, 1)
