"""What work and weather leave on the spearmaker's yard: soot and ash round the bed of embers, linseed oil dripped on the pebbles, rain
runs and splashes on the pleated clay, cedar silvered above and dark where hands go. bake-building.py multiplies the baked shade by it
(WASH=spearmaker_wash.py), so the shared materials stay clean for other buildings. Lengths in Blender units, as in spearmaker.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
F, HX0, HY0, HZ, EX0, EX1, EY, LY = .34, 2.5, 1.95, 9.0, -2.55, 4.25, -7.15, -3.12       # as in spearmaker.py
BASE = dict(boards=(.86, .80, .74), yard_beam=(1, .97, .93), straw_clay=(.94, .92, .88), clay=(.90, .90, .92), limestone=(.74, .71, .66), yard_cope=(.93, .90, .86), brass=(.66, .58, .52), liquor=(.62, .44, .22), hide_tan=(.86, .78, .70),
            terracotta=(.88, .84, .80), log_sawn=(.86, .80, .74), hearth_clay=(.92, .86, .80), banner=(.95, .95, .93), pennant=(.95, .95, .93), burlap=(.80, .70, .56), yard_wall=(.92, .88, .84), dates=(.7, .3, .25))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b)
    out *= (.95 + .09 * broad + .06 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .10], 1), 1.5, 2); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5; low = z < 3.2
    # cedar, as at the fletcher's
    wood = m('cedar_carved'); out[wood] *= A(.86, .91, .87); lay((.90, 1.03, 1.05), wood * up * (.65 + .5 * fine)); lay((.80, .74, .68), wood * (n[:, 2] < -.5) * .9); lay((.86, .81, .76), wood * side * ease(-.1, .6, fine + broad) * .6)
    lathe = wood * (abs(y - LY) < 1.0) * low * (x > -5.2) * (x < 6.2); lay((.70, .62, .54), lathe * ease(-.3, .4, fine) * .8); lay((.72, .64, .56), wood * up * (y > 3.5) * (z > 1) * (z < 3) * ease(-.35, .4, fine) * .8)
    column = wood * (d(-8.15, 3.0) < 1.0) * side; lay((.66, .58, .52), column * ease(5.6, 3.4, z + .5 * fine) * ease(1.2, 2.0, z) * .7)
    # clay: rain runs from the parapet and out of the grooves, splashes and dust at the foot, a paler ridge where the sun has bleached a pleat
    wall = m('straw_clay') * side; lay((.80, .73, .65), wall * ease(4.6, 1.8, z + .9 * fine) * (y < 2.6) * .55); lay((.72, .65, .57), wall * ease(-.05, .45, streak) * ease(3.0, 8.2, z) * .65)
    lay((.76, .69, .62), wall * (z > HZ - .9) * ease(-.1, .5, streak + .3 * fine) * .6); out[m('straw_clay')] *= 1.03; lay((1.06, 1.05, 1.03), wall * ease(.45, .95, np.maximum(-n[:, 1], n[:, 0])) * (z < 8.4) * .8)
    skirt = m('clay') * (z < 3); lay((.70, .64, .58), skirt * ease(1.7, .1, z + .7 * fine) * .8); lay((1.0, .93, .85), m('clay', 'earth') * ease(-.2, .5, broad))
    inner = m('straw_clay') * (y > 5.5) * (y < 8.7) * (x < 2.6) * (z > .9); lay((.86, .82, .78), inner * .5); fire = np.hypot(d(-7.55, 5.35), np.maximum(0, z - 2.4) * .28); lay((.42, .38, .36), m('straw_clay', 'cedar_carved', 'boards') * (x < -5) * (y > 4) * ease(2.6, .6, fire + .35 * fine) * .7)
    roof = m('earth') * up; lay((.74, .69, .63), roof * ease(.02, .4, fbm(p, .5, 3)) * .8); lay((.66, .60, .54), roof * ease(.05, .0, abs(fbm(p, .8, 2) - .03)) * .7)
    lay((.50, .24, .20), roof * (x > 3) * (y < 7) * ease(.55, .1, np.minimum(abs(y - 4.0), abs(y - 6.0)) + .3 * fine) * .55)                                        # madder dripped from the hair
    # the court: soot and ash round the embers, oil under the trough, feet have polished the way between
    floor = m('pebble_court', 'limestone') * up * (z < F + .4); w = .55 * fine + .3 * broad; ex = np.maximum(0, np.maximum(EX0 - x, x - EX1)); bed = np.hypot(ex, np.maximum(0, abs(y - EY) - .8))
    lay((1.10, 1.07, 1.02), floor * ease(-.1, .6, broad) * .7); lay((.86, .80, .72), floor * ease(-.35, .3, -broad) * .5); lay((.40, .37, .36), floor * ease(1.5, .1, bed + w) * .75); lay((.42, .31, .22), floor * ease(1.25, .2, np.hypot(np.maximum(0, abs(y + 2.6) - 3.6), x + 7.75) + w) * .75)
    lay((.52, .49, .47), floor * ease(1.2, .3, d(5.1, -8.6) + w) * .7); lay((.80, .75, .68), floor * ease(1.3, .3, d(.5, -1.5) + w) * .6)
    clay = m('hearth_clay') * (y < -5); lay((.45, .40, .38), clay * ease(.35, .95, z + .3 * fine) * .7); lay((.30, .27, .26), clay * (abs(y - EY) < .52) * (x > EX0 + .2) * (x < EX1 - .2) * .9)
    # oil soaks into the trough, runs down its outside; bark on the roof has gone grey
    lay((.50, .34, .20), m('new_timber') * (x < -7) * ease(-.6, .3, fine) * .9); lay((.62, .52, .42), m('log_bark') * (x < -7) * ease(-.1, .4, streak) * .7)
    pole = m('spear_parts') * (z > 12); lay((.86, .88, .92), pole * up * .7); out[m('shavings')] *= A(1.10, 1.06, .98); lay((.80, .72, .64), m('yard_cope', 'straw') * (z < 1.6) * ease(1.2, .1, z + .5 * fine) * .6)
    lay((.88, .82, .74), m('banner', 'pennant', 'kilim') * ease(-.3, .5, broad + .4 * fine) * .6); lay((.62, .56, .50), m('yard_beam') * (y < -6) * ease(1.6, 2.8, z) * ease(-.3, .3, fine) * .7)
    return np.clip(out, .04, 1)
