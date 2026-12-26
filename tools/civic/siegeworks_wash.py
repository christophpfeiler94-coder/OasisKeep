"""What years of work leave on the siege workshop's yard: pitch dripped round the kettle and off the rope, stone dust under the mason's
block, tallow where the axles are greased, the ruts trodden pale, clay run by rain, hides dark where they were wetted, timber silvered
above and dark where shoulders rub it. bake-building.py multiplies the baked shade by it (WASH=siegeworks_wash.py), so the shared
materials stay clean for other buildings. Lengths in Blender units, as in siegeworks.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease
A = lambda *c: np.array(c, np.float32)
F, LX, GA, GX, KX, KY, RZ, TX, TY, B_ = .10, -6.3, 2.9, 3.75, 6.05, -10.35, 10.13, 9.35, 9.35, 3.85       # as in siegeworks.py
NEUTRAL = .7                                                           # what clean material stands at in the sheet of a building with a fire (forgePaint in src/building-detail.js)
BASE = dict(siege_yard=(1.22, 1.27, 1.33), yard_beam=(1.34, 1.29, 1.22), new_timber=(1.16, 1.18, 1.26), straw_clay=(1.28, 1.25, 1.18), earth=(1.25, 1.22, 1.18), yard_cope=(1.26, 1.22, 1.16), limestone=(1.16, 1.13, 1.08), brass=(1.0, .88, .76), liquor=(.14, .11, .10),
            hide_tan=(1.12, .94, .82), terracotta=(.84, .72, .64), stone_split=(1.12, 1.10, 1.08), lime_coat=(1.30, 1.25, 1.17), plan_floor=(1.40, 1.36, 1.28), log_sawn=(1.22, 1.14, 1.04), oldwood=(1.30, 1.26, 1.20), banner=(1.30, 1.30, 1.27), awning=(1.32, 1.30, 1.26),
            saw_floor=(1.36, 1.30, 1.18), palm_board=(1.12, 1.02, .88), log_bark=(1.26, 1.20, 1.14), dates=(.78, .34, .28), strips=(1.30, 1.26, 1.18), straw_cut=(1.30, 1.28, 1.24), kilim=(1.25, 1.22, 1.18), scaled=(1.2, 1.2, 1.2), charcoal=(1.2, 1.2, 1.2), dark=(1, 1, 1))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    out[m('forge_coals')] = 1 / NEUTRAL
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b); w = .55 * fine + .3 * broad
    out *= (.95 + .09 * broad + .06 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    streak = fbm(np.stack([x, y, z * .10], 1), 1.5, 2); up = n[:, 2] > .5; side = abs(n[:, 2]) < .5
    # the ground: the ruts are ground to pale dust, a trodden way leads along the bays, damp and shade stay under the roof
    floor = m('siege_yard') * up; rut = np.minimum(abs(x - LX - GA), abs(x - LX + GA)); lay((1.14, 1.10, 1.03), floor * ease(.95, .2, rut + .25 * fine) * ease(5.0, 3.0, y) * .8)
    edge = np.minimum(15 - abs(x), 15 - abs(y)); lay((1.24, 1.22, 1.16), floor * ease(2.4, .3, edge + 1.3 * w))                                                # drifted sand along the rim
    lay((1.09, 1.06, 1.02), floor * ease(-.1, .6, broad) * .7); lay((.84, .79, .72), floor * ease(-.3, .35, -broad) * .5); lay((1.08, 1.05, 1.0), floor * ease(1.6, .3, abs(y - 3.4) + w) * (x < 3) * .6); lay((.88, .84, .78), floor * (y > 6) * (x < 3) * .5)
    lay((1.22, 1.20, 1.16), floor * ease(2.6, .6, d(6.7, -12.9) + 1.2 * w) * .85); lay((1.10, 1.04, .92), floor * np.maximum(ease(2.9, 1.2, d(8.4, 1.9) + w), ease(3.3, 1.6, d(8.2, -7.7) + w)) * .7)      # stone dust; sawdust
    pitch = np.maximum(ease(1.9, .9, d(KX, KY) + 1.1 * w), .8 * ease(.55, .15, abs(x - GX) + .5 * w + .5 * ease(-1, .5, fine)) * (y < -5) * (y > -13)); lay((.36, .32, .30), floor * pitch * .85); lay((.52, .45, .36), floor * ease(1.3, .5, d(2.35, 3.8) + w) * .8)
    # timber: silvered on top, dark where the rain cannot reach, muddy at the foot; fresh baulks handled and dusty
    dark, new = m('yard_beam'), m('new_timber'); lay((1.12, 1.12, 1.12), dark * up * (.45 + .6 * fine)); lay((.72, .68, .64), dark * (n[:, 2] < -.5) * .8); lay((1.14, 1.08, .98), dark * side * ease(1.3, .1, z + .7 * fine) * .6); lay((.80, .75, .70), dark * side * ease(0, .5, streak) * .45)
    lay((.90, .85, .77), new * ease(-.15, .5, broad + .5 * fine) * .7); lay((.80, .73, .64), new * (n[:, 2] < -.4) * .6); lay((.95, .93, .92), new * up * (z > 8) * ease(-.2, .5, fine) * .8)
    beam = new * (abs(x - GX) < 1.0) * (y < 3) * (z < 4.5); lay((.94, .84, .70), beam * .55); lay((.40, .33, .27), m('strips') * (abs(x - GX) < 1.1) * (y < -5.5) * (y > -13) * (z < 5) * ease(-.45, .25, fine + .4 * broad) * .75)      # pitched rope
    # clay and roof: rain runs, a splashed foot, trodden paths round the drawing
    wall = m('straw_clay') * side; lay((.80, .73, .65), wall * ease(3.6, .8, z + .9 * fine) * .55); lay((.72, .65, .57), wall * ease(-.05, .45, streak) * ease(2.0, 8.6, z) * .6)
    roof = m('earth') * up * (z > 9); lay((.78, .72, .66), roof * ease(.02, .4, fbm(p, .5, 3)) * .7); lay((1.10, 1.06, 1.0), roof * ease(1.4, .3, abs(x + 4.6) + w) * .6); lay((.66, .60, .54), roof * ease(.05, .0, abs(fbm(p, .8, 2) - .03)) * .5)
    draw = m('plan_floor') * (z > RZ); ed = np.minimum(np.minimum(x + 13.65, -5.15 - x), np.minimum(y - 5.15, 13.65 - y)); lay((.86, .78, .66), draw * ease(1.3, .1, ed + .9 * fine) * .55); lay((.90, .84, .76), draw * ease(.05, .5, broad + .3 * fine) * .5); lay((.80, .74, .66), m('lime_coat') * (z > 9) * ease(-.2, .4, fine) * .6)
    # hides hang wet and dry stiff; soot over the coals; dust at the foot of cloth
    hide = m('hide_tan'); lay((.52, .42, .36), hide * ease(-.05, .5, streak + .3 * broad) * .75); lay((.62, .50, .42), hide * side * ease(.8, 0, (z - 2.8) % 2.9 + .3 * fine) * .6)
    fire = np.hypot(d(KX, KY), np.maximum(0, z - .6) * .5); lay((.34, .31, .30), m('stone_split') * ease(1.5, .7, fire + .3 * fine) * .9); lay((.55, .50, .48), m('scaled') * (d(KX, KY) < 1.2) * .6)
    ball = m('limestone') * (z > .1); lay((.80, .72, .62), ball * (n[:, 2] < -.2) * .5); lay((1.05, 1.03, 1.0), ball * up * .6); lay((.84, .76, .66), ball * ease(-.1, .5, broad + .5 * fine) * .5)
    lay((.86, .80, .72), m('banner', 'awning', 'kilim') * ease(-.3, .5, broad + .4 * fine) * .5); lay((.70, .62, .54), m('banner') * ease(10.4, 8.8, z + .5 * fine) * .5); lay((.70, .64, .58), m('oldwood') * side * ease(-.1, .4, streak) * .6)
    return np.clip(out, .04, 1 / NEUTRAL) * NEUTRAL
