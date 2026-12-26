"""Full PBR sets for the iron mine (ironmine.py): banded ironstone as it lies in the hill, its weathered backs, the ore itself and the red
dust men tread it into. Worked from photographed rock (photos/, Poly Haven, CC0, each with its height map) with the same steps as
gen_stock.py, whose helpers it borrows: colour, normals and a roughness sheet each. Runs by itself."""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read()
exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
def relief(n, a, fine=.25):
    """The scanned height, with the grain of the photograph on top: a scan is smooth where the stone is not."""
    h = height(n); h = (h - h.min()) / (h.max() - h.min()); l = lum(a); d = blur(l, .8) - blur(l, 7); return np.clip(h + fine * d / (4 * d.std()) * .35, 0, 1)
def tone(a, mean, keep=1.0):
    """Moves a photograph to the colour it has in this country, its own variation left in."""
    m = a.mean((0, 1)); return np.clip(np.array(mean, np.float32) * (1 + (a / m - 1) * keep), 0, 1)
# ---- the hill: sandstone in thin beds, iron run red along the joints. The beds lie level: v runs up the face
a = even(load('cliffside'), 150, .45); h = relief('cliffside', a); red = step(.10, .26, a[..., 0] * .72 - a[..., 1]); red = blur(red, 1.5)[..., None]
c = tone(rich(a, .72), (.62, .455, .345), .92); c = c * (1 - .55 * red) + np.array([.50, .25, .18], np.float32) * (.55 + .95 * lum(a))[..., None] * .55 * red * 1.6
save('ironstone', c, h, 11, np.clip(.93 - .14 * step(.5, .9, h) + .05 * red[..., 0], .7, .98), .34, 6)
# ---- its back, where sun and wind have been at it: the beds gone, a skin of varnish, sand in the hollows
a = even(load('rockface'), 120, .6); h = relief('rockface', a); c = tone(rich(a, .7), (.60, .455, .345), .95); sand = step(.42, .12, blur(h, 2))[..., None]
save('rockback', c * (1 - .5 * sand) + np.array([.69, .55, .41], np.float32) * .5 * sand, h, 9, np.clip(.90 + .06 * sand[..., 0] - .10 * step(.6, .95, h), .74, .98), .30, 6)
# ---- the ore as it stands in the seam: blocks of steel-grey haematite broken out with picks, red earth in the joints between them.
# Only the clean faces shine: how red the photograph is tells how much earth lies on a spot, and earth lies lower than the blocks
a = even(load('ironore'), 150, .55); l = lum(a); red = step(.035, .135, blur(a[..., 0] - .5 * (a[..., 1] + a[..., 2]), 2.2)); d = blur(l, .8) - blur(l, 22); h = np.clip(.5 + d / (4 * d.std()) * .8 - .22 * (blur(red, 3) - .5), 0, 1)
c = tone(rich(a, 1.35), (.44, .345, .31), 1.0); shine = step(.05, .75, 1 - red) * step(-.8, .9, d / d.std())
save('haematite', c, h, 5, np.clip(.90 - .46 * shine, .40, .95), .22, 5)
# ---- the same ore broken small: what the heaps are made of between the lumps
a = even(load('redgravel'), 120, .6); h = relief('redgravel', a, .3); l = lum(a); pale = step(.42, .62, blur(l, 1.2))[..., None]; a = a * (1 - pale) + a.mean((0, 1)) * (.55 + .6 * l / l.mean() * .5)[..., None] * pale
save('orefines', tone(rich(a, .85), (.335, .255, .225), 1.0), h, 9, np.clip(.93 - .12 * step(.5, .85, h), .78, .95), .34, 5)
# ---- the floor: ore dust and chips over the grey ground, paler where it has dried
np.random.seed(9); np.random.normal(0, 1, (4, N, N)); cloud = lambda q: (lambda b: b / b.std())(blur(np.random.normal(0, 1, (N, N)).astype(np.float32), q))      # four sheets on, where the floor has always been drawn from
a = even(load('laterite'), 110, .7); h = relief('laterite', a, .2); l = lum(a); dry = step(-.6, 1.4, cloud(60) + .35 * cloud(14))[..., None]; chip = step(.10, .24, l - blur(l, 14))[..., None]
c = tone(rich(a, .86), (.54, .385, .30), 1.1); c = c * (1 - .45 * dry) + np.array([.64, .505, .395], np.float32) * (.6 + .4 * l / l.mean())[..., None] * .45 * dry
save('minefloor', c + chip * np.array([.10, .085, .07], np.float32), h, 14, np.clip(.96 - .10 * chip[..., 0], .8, .98), .30, 4)
