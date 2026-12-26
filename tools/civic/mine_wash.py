"""What rain, ore and lamps do to the iron mine: rust running down from the seam, dust lying on the ledges, dark varnish on the old faces,
ore trodden into the yard, timber silvered in the sun and blackened over the lamps. bake-building.py multiplies the baked shade by it
(WASH=mine_wash.py), so the shared materials stay clean for other buildings. Lengths in Blender units, as in ironmine.py."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge_wash import fbm, ease, NEUTRAL
A = lambda *c: np.array(c, np.float32)
TX, SX, SY, OX, OY = -1.9, -5.4, 5.2, 4.0, -5.7
SEAM = 5.4, 6.8                                                        # the ore's foot and head, measured across the beds
LAMPS = (TX - 1.62, -1.35, 3.0), (TX + 1.60, .82, 3.05), (TX - 1.55, 2.95, 2.9)
BASE = dict(ironstone=(1.22, 1.19, 1.15), rockback=(1.22, 1.19, 1.15), minefloor=(1.15, 1.12, 1.08), yard_beam=(1.43, 1.36, 1.28), oldwood=(.98, .86, .74), boards=(1.12, 1.05, .98), log_bark=(1.25, 1.2, 1.14), log_sawn=(1.0, .94, .88), yard_cope=(.86, .78, .70), straw=(.88, .82, .74), rope=(.85, .80, .74), iron_forged=(.80, .76, .74), haematite=(1.24, 1.17, 1.12), orefines=(1.24, 1.15, 1.08), hide_tan=(.80, .72, .66), awning=(.95, .92, .88), banner=(.95, .92, .88))
def wash(p, n, mat):
    x, y, z = p.T; out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); d = lambda a, b: np.hypot(x - a, y - b); w = z + .14 * x - .05 * y
    out *= (1 + .12 * broad + .08 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k) + out * A(*c) * k
    def rub(c, k): nonlocal out; k = np.clip(k, 0, 1).astype(np.float32)[:, None]; out = out * (1 - k + A(*c) * k)      # darker or paler than it was
    up = ease(.45, .8, n[:, 2]); side = 1 - up; streak = fbm(np.stack([x, y, z * .10], 1), 1.3, 2); inside = (abs(x - TX) < 2.7) * (y > -1.6) * (y < 5) * (z < 6)
    rock = m('ironstone', 'rockback') * (1 - inside); hill = rock * (z > -1)
    # the hill: iron runs down from the seam in long tongues, old faces carry a dark varnish, dust lies on the ledges
    below = SEAM[0] - w; lay((1.0, .64, .50), hill * side * ease(3.6, .1, below + 1.6 * streak) * ease(-.3, .1, below) * .75); lay((1.05, .80, .67), hill * ease(5.5, .5, below + 1.2 * broad) * ease(-.2, .2, below) * .5)
    lay((.90, .68, .58), hill * ease(1.2, .1, w - SEAM[1] + .5 * fine) * (w > SEAM[1] - .1) * .5)
    lay((.74, .66, .61), hill * side * ease(.02, .42, streak + .3 * broad) * ease(1.0, 5.0, z) * .5)
    lay((1.16, 1.10, 1.02), hill * up * ease(-.25, .45, fine + .6 * broad) * .8); lay((.76, .68, .62), hill * up * ease(.05, .5, -fine - .4 * broad) * .6)
    lay((.90, .79, .70), hill * side * ease(2.4, .8, z + .6 * fine) * .5); lay((1.36, 1.40, 1.28), hill * ease(1.05, .15, z + .5 * fine + .3 * broad) * .8)       # sand blown against its foot
    ore = m('haematite', 'orefines'); lay((1.16, .95, .86), ore * (z > 3) * up * ease(-.2, .5, fine) * .45)
    # inside: damp, and black above every lamp
    timber = m('yard_beam', 'oldwood', 'boards', 'log_bark', 'log_sawn'); rub((.62, .56, .52), m('ironstone', 'boards') * inside * .7); black = np.zeros(len(p), np.float32)
    for a, b, c in LAMPS: r = np.hypot(np.hypot(x - a, y - b) * 1.5, np.maximum(0, abs(z - c - 1.0) - .7)); black = np.maximum(black, ease(1.6, .3, r + .3 * fine) * (z > c + .1))
    rub((.30, .27, .25), (timber | ore | m('ironstone')) * inside * black * .85)
    # timber: silver where sun and rain reach it, brown under the hood, red at the foot, dark where the sledge and hands rub
    rub((1.08, 1.18, 1.30), timber * up * (z > 1) * (1 - inside) * .8); rub((.80, .62, .52), timber * side * ease(1.7, .1, z + .5 * fine) * (y < 0) * (z < 3) * .8); rub((.80, .74, .68), timber * ease(-.05, .5, fine + .5 * streak) * .6)
    plank = m('oldwood') * up * (z < .6) * (abs(x - TX) < 1.2); rub((.80, .62, .54), plank * .8); rub((1.35, 1.35, 1.35), plank * ease(.16, .02, abs(abs(x - TX) - .56) + .05 * fine) * .8)
    tub = m('oldwood') * (abs(x - TX) < 1.25) * (y < -2.4) * (z > .7) * (z < 2.6); rub((1.10, .84, .72), tub * ease(-.35, .4, fine + .4 * broad) * .8)      # the tub, red with what it carries
    rub((.80, .62, .54), m('straw') * (z < 2.4) * ease(-.2, .5, fine) * .7)
    # the yard: paler where feet go, dark with ore round the heap and the sledge way, thinning into the sand
    floor = m('minefloor') * (z < 1.6) * (y < 5); q = .7 * fine; path = np.minimum.reduce([abs(x - TX) * .9 + 9 * (y > 2), np.hypot(np.maximum(0, abs(x - .2) - 1.9), y + 4.9), np.hypot(np.maximum(0, abs(x + 5) - 3), y + 4.3)])
    lay((1.40, 1.32, 1.22), floor * ease(1.5, .2, path + q) * .8); lay((.80, .70, .67), floor * np.maximum(ease(3.4, 1.8, d(OX, OY) + q), ease(1.8, .5, d(1.35, -2.7) + q)) * .8); lay((.90, .76, .70), floor * ease(1.5, .8, abs(x - TX) + q) * .5)
    e = np.minimum.reduce([y + 8.6, x + 9.3, 8.6 - x]); lay((1.43, 1.43, 1.36), floor * ease(1.8, .0, e + q))
    spoil = m('minefloor') * (z > 5); lay((1.1, .94, .86), spoil * ease(-.3, .4, fine) * .7)
    cloth = m('awning', 'banner', 'kilim'); lay((.86, .76, .66), cloth * ease(-.2, .6, broad + .5 * fine) * .55); lay((.80, .70, .60), m('straw', 'terracotta') * ease(.9, .1, z) * .6)
    out[m('hot_iron')] = 1; return np.clip(out, .04, 1 / NEUTRAL) * NEUTRAL
