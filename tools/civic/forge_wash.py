"""What a fire and a smith's trade do to the forge: soot over the hearth and round the flue, ash on the pan's rim, coal dust,
wet stone round the trough, paths worn by feet, rain below the copings. bake-building.py multiplies the baked shade by it
(WASH=forge_wash.py), so the shared materials stay clean for the other buildings. All lengths in Blender units."""
import numpy as np
HX, HD, HT, HOOD, HY = 1.4, 4.95, 3.55, 6.95, 7.55                     # as in blacksmith.py
NEUTRAL = .70                                                           # clean material in the sheet, so that ash can be paler: src/hearth-glow.js lifts it again
RNG = np.random.default_rng(5); LAT = [RNG.random((32, 32, 32), np.float32) for _ in range(4)]
def noise(p, f, k=0):
    """Smooth noise -1..1 in space."""
    q = p * f; i = np.floor(q).astype(np.int32); t = q - i; t = t * t * (3 - 2 * t); L = LAT[k % 4]; o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + L[(i[:, 0] + a) & 31, (i[:, 1] + b) & 31, (i[:, 2] + c) & 31] * abs(1 - a - t[:, 0]) * abs(1 - b - t[:, 1]) * abs(1 - c - t[:, 2])
    return o * 2 - 1
fbm = lambda p, f, k=0: .55 * noise(p, f, k) + .3 * noise(p, f * 2.1, k + 1) + .15 * noise(p, f * 4.3, k + 2)
def ease(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
BASE = dict(stone_split=(.84, .77, .69), iron_forged=(.95, .92, .90), terracotta=(.80, .80, .80), yard_cope=(.98, .95, .91), liquor=(.17, .24, .33), brass=(.64, .60, .58), fieldstone=(1.0, .97, .94),
    ash=(.92, .87, .80), log_sawn=(.90, .85, .80), clay=(.93, .98, 1.10), yard_beam=(1.22, 1.18, 1.14), boards=(1.12, 1.08, 1.04), yard_wall=(1.12, 1.10, 1.07), forge_floor=(1.22, 1.20, 1.17), hot_iron=(1, 1, 1))
SOOT = np.array((.30, .28, .265), np.float32); ASH = np.array((1.50, 1.47, 1.43), np.float32); WET = np.array((.58, .58, .60), np.float32)
def wash(p, n, mat):
    x, y, z = p.T; one = np.ones(len(p), np.float32); out = np.ones((len(p), 3), np.float32); m = lambda *k: np.isin(mat, k)
    for k, c in BASE.items(): out[mat == k] = c
    broad, fine = fbm(p, .22, 0), fbm(p, .9, 1); fire = m('forge_coals', 'hot_iron'); cloth = m('flag', 'banner', 'cloth')
    out *= (1 + .13 * broad + .08 * fine)[:, None]
    def lay(c, k): nonlocal out; k = np.clip(k * .82, 0, 1)[:, None]; out = out * (1 - k) + out * c * k
    st = np.stack([x, y * .5, z * .12], 1); streak = fbm(st, 1.5, 2)                         # runs down or up a wall
    # soot: a black tongue above the mouth of the hearth, spread over the breast, thinning up the shaft
    face = m('yard_wall', 'hearth_clay', 'scaled', 'yard_beam', 'fieldstone', 'yard_cope', 'braid')
    up = z - (HT + 2.0); wide = 2.2 + .12 * up; tongue = ease(0, .7, up) * ease(6.5, .6, up) * ease(wide + 1.0, wide - 1.2, abs(x - HX) + .5 * fine) * (y < 7.4) * (y > 3)
    lay(SOOT, face * tongue * (.72 + .55 * streak)); inner = (abs(x - HX) < 3.2) * (y > HD + .02) * (y < HY + .3) * (z > HT) * (z < HOOD + .02)
    lay(SOOT * .8, face * inner * (.25 + .85 * ease(HT + 1.1, HT + 3.0, z + .5 * fine))); lay(ASH * (1.1, 1.0, .95), m('hearth_clay') * inner * ease(HT + 1.1, HT + .2, z) * .5)
    top = z - 13.4; lay(SOOT * .9, (y > 5) * (abs(x - HX) < 2) * ease(-.4, 2.6, top + 1.4 * streak) * m('yard_wall', 'braid') * .9)          # the crown
    lay(SOOT, m('yard_wall') * (y > 8.5) * (abs(x - HX) < 2) * ease(1.6, 0, np.hypot((x - HX) * 1.1, (z - 3.7) * .62)) * .85)                   # round the soot door
    near = ease(8.5, 2.5, np.hypot(x - HX, y - 4.5)); lay(SOOT, m('yard_beam', 'thatch', 'oldwood') * (z > 8) * near * (n[:, 2] < .4) * .62)      # smoked roof timbers
    roof = m('clay', 'earth') * (n[:, 2] > .5) * (z > 5); out[roof > 0] *= (1.12, 1.10, 1.06); lay(np.array((.60, .56, .52)), roof * near * ease(-.5, .5, broad + .4 * fine) * .9); lay(np.array((.74, .70, .66)), roof * ease(.0, .35, fbm(p, .55, 3)) * .8)
    lay(np.array((1.22, 1.20, 1.17)), roof * ease(.05, .4, -fbm(p, .4, 1)) * .8); lay(np.array((.56, .50, .44)), roof * ease(.055, .0, abs(fbm(p, .8, 2) - .03)) * .8)      # patched with paler clay, cracked
    # the rim: ash and heat on the inside, grease and soot on the outside
    lay(ASH, m('yard_cope') * ease(1.1, .2, abs(y - 3.3)) * ease(-.3, .4, fine) * .5); lay(SOOT, m('yard_cope') * ease(-.1, .6, broad + fine) * .45)
    lay(SOOT, m('yard_wall', 'fieldstone') * (y < HD) * (y > 2) * (abs(x - HX) < 3.4) * (z < HT) * ease(1.5, .2, np.hypot((x - HX) * .9, z - 1.4)) * .7)                                      # above the ash hole
    # floor: ash raked out of the hearth, coal dust, scale round the anvil, wet stone, the smith's path
    floor = m('forge_floor'); d = lambda a, b: np.hypot(x - a, y - b); w = .7 * fine
    lay(ASH * 1.12, floor * ease(2.6, .5, d(1.4, 1.8) + w) * .85); lay(SOOT * 1.4, floor * np.maximum(ease(3.0, .8, d(-3.2, 4.0) + w), ease(2.3, .7, d(6.4, .9) + w)) * .8)
    lay(SOOT * 1.6, floor * ease(2.6, .9, d(2.5, -1.25) + w) * ease(.6, 1.6, d(.65, -1.5)) * .55); lay(WET, floor * np.maximum(ease(2.5, 1.0, np.hypot((x - 7.7), (y + 1.7) * .5) + w), ease(1.9, .9, d(-3.25, 1.35) + w)) * .85)
    path = np.minimum.reduce([np.hypot(x - 1.0, np.maximum(0, abs(y + 4.3) - 2.6)), d(.65, -1.5) * .8, np.hypot(np.maximum(0, abs(x + 2.8) - 3.0), y + 1.0)]); lay(np.array((1.30, 1.20, 1.08)), floor * ease(1.5, .2, path + w) * .75)
    earth = m('earth') * (z < 5); lay(SOOT * 2.2, earth * ease(2.0, .3, d(1.1, -8.4) + w) * .7); lay(SOOT * 2.6, earth * ease(-.6, .5, broad) * (y < -7.4) * .35)
    # walls: dust and damp at the foot, rain below the coping, a dark band where shoulders and tools rub
    wall = m('yard_wall', 'clay', 'fieldstone') * (abs(n[:, 2]) < .5); lay(np.array((.66, .60, .54)), wall * ease(2.4, .2, z + .8 * fine) * .75); lay(np.array((.70, .67, .64)), wall * (z < 9.5) * ease(-.05, .5, streak) * ease(4.5, 9.0, z) * .6)
    lay(SOOT * 1.5, wall * (y < 7.6) * (y > 4) * (x < -1.6) * ease(5.2, 2.2, z + fine) * .6); lay(SOOT * 2.2, wall * (y < 7.6) * (x > -8.6) * ease(-.3, .5, broad + .3 * streak) * .35)
    # stones, wood and hides pick up dirt where hands and boots go
    kerb = m('stone_split'); lay(SOOT * 2.3, kerb * ease(-.25, .5, broad + .7 * fine) * .6); lay(WET, kerb * (x > 5.5) * (y > -4.5) * ease(1.9, 1.2, z) * ease(-.4, .4, streak) * .55)
    lay(np.array((.58, .52, .46)), m('boards') * ease(-.3, .5, fine) * .6); lay(np.array((.62, .56, .50)), m('bellows_hide') * ease(-.2, .5, fine) * .5); lay(SOOT * 2.4, m('terracotta', 'thatch') * (z < 4) * ease(-.2, .6, fine + broad) * .5)
    lay(np.array((.80, .74, .64)), cloth * ease(-.3, .5, broad + .5 * fine) * .55); pot = m('liquor') * (np.hypot(x - 3.45, y + 5.65) < 1); lay(np.array((.5, .35, .22)), pot * one)
    out[fire] = 1; return np.clip(out, .04, 1 / NEUTRAL) * NEUTRAL
