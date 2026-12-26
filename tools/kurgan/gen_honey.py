"""The honey stone of the level 2 keep: the travertine bricks of the first royal road (tools/road/gen_royal.py, level I, the road's second
level) laid again at the scale of a building. The sheets are drawn by the citadel's own rules (../ark/gen_marble.py), cut from other stones:
cream limestone for its white marble, verd antique for its lapis.
  python3 tools/kurgan/gen_honey.py [names]    writes textures/<name>.png (colour) and <name>_sur.png (slope x, slope y, roughness, height);
node tools/ark/pack-marble.mjs honey turns them into assets/materials/honey-*.
Layers, in the order src/ark-marble.js counts them (SETS.honey); lengths are Blender units, 10 = 1 tile:
  bond      128 single bricks of the road's herringbone, each with its half of the joint; the shader deals them out
  ashlar    16  large slabs in courses
  trims     10  bands that run along walls, one above the other, where the citadel has them (ROWS); `inlay` is the road's border,
                and where the citadel has its vine runs a belt of the strapwork of `girih`
  jali       4  pierced screen of eight-pointed stars
  girih      7  strapwork over verd antique, onyx and porphyry
  medal      -  one star, whole
  gate       -  a leaf of the gate, a lattice shutter and a painted beam
  dome       -  a quarter of a dome from foot to crown, in glazed brick"""
import os, sys
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); ARGS = sys.argv[1:]; sys.argv = sys.argv[:1]; sys.path.insert(0, os.path.join(HERE, '..', 'ark'))
import gen_marble as gm
from gen_marble import road, seed, save, Sheet, piece, box, blur, F, M
gm.OUT = HERE + '/textures'; os.makedirs(gm.OUT, exist_ok=True)
LAYERS = ['bond', 'ashlar', 'trims', 'jali', 'girih', 'medal', 'gate', 'dome']
CUT = dict(white='cream', ivory='cream', lapis='green', green='lapis')    # which slab of the road's photograph stands for which
TONE = dict(white=(.875, .790, .655), ivory=(.845, .745, .600), cream=(.815, .690, .530)); HUE = dict(lapis=(1.0, 1.12, .98))
_cut = gm._cut
def slab(name, w, h, zoom=2.2):
    a = _cut(CUT.get(name, name), w, h, max(zoom, h / (road.slabs.shape[0] / 8 - 20), w / (road.slabs.shape[1] - 12)))
    if name in TONE: m = a.mean((0, 1)); a = np.clip((a - m) * 1.25 + m * .15 + np.array(TONE[name], F) * .85, 0, 1)
    return np.clip(a * np.array(HUE.get(name, (1, 1, 1)), F), 0, 1)
gm.slab = road.slab = slab

def bond():                                                              # the very bricks of the road, graded as it grades them (gen_royal.floor, level 1)
    rnd = seed(11); L, W = 256, 128; gap, ease = 7.8, 11.; stones = road.even(road.honey(L, W), .62, 1.3, (1.05, 1.045, 1.03), .56); pale = road.even(road.marble(L, W), .8, 1.4)
    grit = blur(rnd.normal(0, 1, (M, M)).astype(F), 1.2); s = Sheet(M, M, np.array([.52, .41, .29], F), .93); s.c *= (1 + .16 * grit[..., None]).clip(.7, 1.3); order = rnd.permutation(len(stones)); other = rnd.permutation(len(pale))
    for k in range(128):
        b = pale[other[k % len(pale)]] * np.array([1, .965, .91], F) if rnd.random() < .22 else stones[order[k % len(order)]]
        if rnd.random() < .5: b = b[::-1]
        if rnd.random() < .5: b = b[:, ::-1]
        road.lay(s, b, k % 8 * L + L / 2 - .5, k // 8 * W + W / 2 - .5, 0, L / 2, W / 2, gap, ease, .52 + rnd.normal(0, .05), (0, 0), 0)
    save(s, 'bond', 6, .22)
def trims():
    """The citadel's bands in cream stone, but the border is that of this road: porphyry and onyx by turns beside a pale kerb."""
    gm.save = lambda s, name, *a: (border(s), belt(s), save(s, name, *a))
    try: gm.trims()
    finally: gm.save = save
def border(s):
    a, b = (2 * v for v in gm.ROWS['inlay']); H = b - a; s.c[a - 6:b + 6] = gm.JOINT; s.z[a - 6:b + 6] = 0; s.r[a - 6:b + 6] = .9; s.t[a - 6:b + 6] = 0
    for y0, y1, n, off in ((0, .24, 8, 0), (.76, 1, 8, M / 16)):
        for i in range(n): piece(s, box(i * M / n + off, a + y0 * H, M / n, (y1 - y0) * H), 'ivory', .42, 6)
    for i in range(16): piece(s, box(i * M / 16, a + .25 * H, M / 16, .5 * H), 'red' if i % 2 else 'honey', .30, 5, tone=1.35 if i % 2 else .98)
    for i in range(16): x, y, e = (i + .5) * M / 16, a + .5 * H, H * .13; piece(s, [(x - e, y), (x, y - e), (x + e, y), (x, y + e)], 'white', .3, 3, inset=.5)
def belt(s):
    kept = []; gm.save = lambda q, *a: kept.append(q); gm.girih(); q = kept[0]; a, b = (2 * v for v in gm.ROWS['vine']); n = 5; c = M // 3; h = b - a   # five stars to the sheet
    cell = lambda im: cv2.resize(np.tile(np.roll(im, c // 2, 0)[:c], (1, 2) + (1,) * (im.ndim - 2))[:, :n * c], (M, M // n), interpolation=cv2.INTER_AREA)
    o = (M // n - h) // 2; [f(s)[a:b].__setitem__(slice(None), cell(f(q))[o:o + h]) for f in (lambda k: k.c, lambda k: k.z, lambda k: k.r, lambda k: k.t)]; edge = 24
    for y in (a, b - edge): s.z[y:y + edge] = 0; [piece(s, box(i * M / 8, y, M / 8, edge), 'ivory', .4, 4, inset=1) for i in range(8)]
if __name__ == '__main__':
    for n in ARGS or LAYERS: (globals().get(n) or getattr(gm, n))()
