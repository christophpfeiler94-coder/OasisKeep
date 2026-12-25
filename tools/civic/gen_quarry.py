"""Full PBR sets for the quarry (quarry.py): the bedded sandstone as it stands in the hill, its weathered crust, a face fresh from the pick
and the floor of chips and dust. Worked from photos/ (four scans by Poly Haven, CC0, and one picture made for the game:
docs/asset-fidelity.md) with the same steps as gen_stock.py, whose helpers it borrows: colour, normals and a roughness sheet each.
The scans are tinted to the outcrops the quarry is cut from (assets/models/rock.js). Runs by itself."""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read()
exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
norm = lambda a, lo=1, hi=99: np.clip((a - np.percentile(a, lo)) / (np.percentile(a, hi) - np.percentile(a, lo)), 0, 1).astype(np.float32)
col = lambda *c: np.array(c, np.float32)
def stain(a, dark, mid, pale, own=.35):
    """The light and dark of a scan in the colours of our stone; own: how much of the scan's own hue stays."""
    l = norm(lum(a))[..., None]; c = np.where(l < .5, dark + (mid - dark) * l * 2, mid + (pale - mid) * (l * 2 - 1)); hue = a / (lum(a)[..., None] + .02); hue = hue / hue.mean((0, 1)); return np.clip(c * (1 + own * (hue - 1)), 0, 1).astype(np.float32)
def noise(cells, seed):
    """Smooth noise that repeats, cells = how many lumps lie across (u, v)."""
    g = np.random.default_rng(seed).standard_normal((cells[1], cells[0])).astype(np.float32); g = np.tile(g, (3, 3)); b = cv2.resize(g, (3 * N, 3 * N), interpolation=cv2.INTER_CUBIC); return b[N:2 * N, N:2 * N]
# ---- the rock in the hill: beds with cracks across them; ledges catch dust, the undersides stay dark
a, h = even(load('cliffside'), 150, .75), height('cliffside'); h = norm(h - .75 * blur(h, 120)); fine = fromlight(a, .8, 9)
c = stain(even(a, 60, .35), col(.40, .265, .19), col(.70, .505, .375), col(.90, .71, .555), .30); beds = noise((2, 14), 5) * .5 + noise((3, 40), 6) * .3
c = c * (1 + .07 * beds)[..., None]; up = np.roll(h, 3, 0) - np.roll(h, -3, 0); ledge = step(.02, .12, up); c = c * (1 - .28 * ledge)[..., None] + col(.90, .72, .56) * .28 * ledge[..., None]
save('rock_bed', c, .78 * h + .22 * fine, 9, np.clip(.93 - .10 * step(.5, .9, h), .8, .96).astype(np.float32), .42, 7)
# ---- its crust under sun and wind: flakes that lift at the rim, sand in the hollows
a, h = even(load('sandcrust'), 140, .7), height('sandcrust'); h = norm(h - .8 * blur(h, 90)); fine = fromlight(a, .8, 8)
c = stain(a, col(.50, .355, .26), col(.735, .54, .41), col(.88, .70, .55), .25); sand = step(.55, .15, blur(h, 3)) * .4; c = c * (1 - sand)[..., None] + col(.82, .655, .505) * sand[..., None]
save('rock_crust', c * (1 + .06 * noise((5, 5), 8))[..., None], .6 * h + .4 * fine, 6, (.90, .97), .34, 6)
# ---- the face the pick left: six bands to the picture, as deep as a man's stroke is long, slanting one way and then the other. A furrow
# is dark, so its light gives the relief; the lip between two bands is pale on top and throws a line of shadow
a = cv2.resize(load('pickedface'), (N, N), interpolation=cv2.INTER_AREA); a = even(a, 140, .8)
h = blur(norm(fromlight(a, 6, 44), .3, 99.7), 4)                    # only the bands: normals are packed four texels to one direction, which would turn the strokes into a weave. Those stay in the colour
c = rich(a, 1.12) * col(.97, .665, .505) / a.mean((0, 1)); c = c + .10 * (c - c.mean((0, 1)))
save('rock_cut', c, h, 4.0, (.87, .95), .16, 5)
# ---- the floor: trodden dust, gravel, and chips that lie on it in drifts
a, h = even(load('limegravel'), 140, .8), height('limegravel'); b, hb = even(load('stonechips'), 140, .8), height('stonechips'); hb = norm(hb - .85 * blur(hb, 70)); h = norm(h - blur(h, 60))
c = stain(a, col(.53, .395, .295), col(.72, .55, .42), col(.86, .69, .545), .2); d = stain(rich(b, .35), col(.46, .345, .255), col(.75, .59, .455), col(.93, .79, .645), .1); m = step(.40, .66, blur(hb, 2.2)); m = np.maximum(m, .25 * step(-.2, 1, noise((4, 4), 21)))
save('quarry_floor', c * (1 - m)[..., None] + d * m[..., None], np.clip(.22 * h + .78 * hb * (.35 + .65 * m), 0, 1), 7, np.clip(.96 - .08 * m, .85, .97).astype(np.float32), .40, 5)
