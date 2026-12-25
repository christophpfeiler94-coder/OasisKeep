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
# ---- the ore: haematite, steel-grey with a violet cast where it breaks clean, blood-red in thin bands and where it is rubbed.
# Only the clean faces shine. The red lies where another photograph, a speckled rock, is pale
a = even(load('darkrock'), 120, .7); h = relief('darkrock', a, .35); l = lum(a); l = l / l.mean(); np.random.seed(9); cloud = lambda q: (lambda b: b / b.std())(blur(np.random.normal(0, 1, (N, N)).astype(np.float32), q))
t = lum(even(load('tigerrock'), 90, .8)); t = (t - t.mean()) / t.std(); wave = 10 * cloud(70) + 3.5 * cloud(20); y = np.arange(N, dtype=np.float32)[:, None]; bed = sum(k * np.sin(2 * np.pi * (n * y / N + n * wave / N * w)) for n, k, w in ((7, .8, 1.6), (17, .6, 1.2), (39, .35, .8)))
earth = step(.15, 1.55, .62 * blur(t, 1.0) + .55 * blur(t, 5) + .62 * bed + .30 * cloud(60)); earth = np.clip(earth + .7 * step(1.25, 1.9, l) + .6 * step(.32, .12, h), 0, 1)
steel = np.array([.43, .37, .375], np.float32) * (.35 + .65 * l + .07 * t)[..., None]; rust = np.array([.56, .255, .175], np.float32) * (.50 + .50 * l + .11 * t)[..., None]
spark = step(1.7, 2.8, cloud(1.1)) * (1 - earth); save('haematite', steel * (1 - earth[..., None]) + rust * earth[..., None] + spark[..., None] * .12, np.clip(h + .035 * t, 0, 1), 8, np.clip(.46 - .10 * step(.5, .8, h) + .04 * t + .46 * earth - .12 * spark, .26, .94), .30, 5)
# ---- the floor: ore dust and chips over the grey ground, paler where it has dried
a = even(load('laterite'), 110, .7); h = relief('laterite', a, .2); l = lum(a); dry = step(-.6, 1.4, cloud(60) + .35 * cloud(14))[..., None]; chip = step(.10, .24, l - blur(l, 14))[..., None]
c = tone(rich(a, .86), (.54, .385, .30), 1.1); c = c * (1 - .45 * dry) + np.array([.64, .505, .395], np.float32) * (.6 + .4 * l / l.mean())[..., None] * .45 * dry
save('minefloor', c + chip * np.array([.10, .085, .07], np.float32), h, 14, np.clip(.96 - .10 * chip[..., 0], .8, .98), .30, 4)
