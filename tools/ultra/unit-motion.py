"""How freely every corner of a figure moves, for the vertex stage of Ultra Fidelity (src/ultra/motion.js).
  python3 tools/ultra/unit-motion.py <dir> [kind ...]     reads <kind>.pos/.idx/.wcol/.col of tools/ultra/export-units.mjs
Writes assets/ultra/units/<kind>-motion.bin, four bytes a corner in the order of the mesh, the same for all its poses:
  r  128 stands still; below it a skirt or coat, which billows outwards; above it a cape, tail or tassel, which swings
  g  how much breath lifts it      b  how far it follows the head of a beast      a  0 wind, 128 swings of its own will, 255 flaps
Heights and boxes are in the units of the finished figure, facing +x. A skirt is told from the arm beside it by the way
along the surface from the belt. Corners at one place always get one weight, so no seam opens."""
import os, sys, numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
MOST = .06                                                  # units at full weight; FULL in src/ultra/motion.js
d = sys.argv[1]; out = os.path.join(os.path.dirname(__file__), '../../assets/ultra/units/')
A = 9.
# skirt: belt, hem, reach of the hem. keep: boxes that stand still. loose: box, axis, held, free, reach, own will, what is left out by its colour
# faint: a small creature breathes less
# box = x0,y0,z0,x1,y1,z1. head: x where the neck begins to turn, x where it turns fully, lowest y
S = {
 'peasant': dict(skirt=(.35, .205, .014), loose=[((.01, .45, -.06, A, .55, -.018), 1, .545, .455, .012, 0)]),
 'engineer': dict(skirt=(.34, .165, .013)),
 'archer': dict(skirt=(.35, .165, .013)),
 'crossbowman': dict(ring=.1, link=.014, skirt=(.25, .105, .015), keep=[(-A, 0, .105, A, .4, A)]),
 'spearman': dict(tall=.56, skirt=(.31, .165, .013), loose=[((.02, .40, -.05, A, .52, -.018), 1, .51, .41, .010, 0)]),
 'swordsman': dict(ring=.07, skirt=(.32, .17, .011), keep=[(.03, .15, -A, A, .3, -.078)]),
 'dervish': dict(skirt=(.35, .062, .027)),
 'hakim': dict(skirt=(.34, .125, .021), loose=[((.012, .40, .018, A, .55, .065), 1, .545, .415, .013, 0)]),
 'halberdier': dict(ring=.06, skirt=(.37, .165, .014)),
 'immortal': dict(ring=.09, link=.016, skirt=(.31, .10, .012), keep=[(.098, 0, -A, A, .5, A), (-A, 0, .115, A, A, A), (-A, .25, .095, A, .38, A), (-A, .34, -A, -.098, A, A)],
                  loose=[((-.1, .15, -.065, -.045, .5, .065), 1, .47, .17, .022, 0, .25)]),
 'drummer': dict(ring=.09, link=.016, skirt=(.34, .10, .015), keep=[(.085, 0, -A, A, .52, A)], loose=[((-A, .62, -A, A, A, A), 1, .635, .71, .011, 0)]),
 'prospector': dict(skirt=(.33, .20, .010), keep=[(-A, 0, .085, A, A, A), (-A, 0, -A, A, A, -.085)]),
 'boy': dict(tall=.455, skirt=(.235, .165, .008)),
 'girl': dict(tall=.45, skirt=(.235, .085, .015)),
 'slave': dict(skirt=(.33, .235, .011), keep=[(-A, 0, .105, A, A, A)], loose=[((-A, .475, .008, -.02, .55, .05), 1, .545, .485, .011, 0)]), 'slave@torch': dict(skirt=(.33, .20, .012), keep=[(-A, 0, .105, A, A, A)]),
 'horsearcher': dict(beast=(.32, .60, .30), head=(.17, .40, .45), loose=[
   ((-A, .10, -.07, -.375, .60, .07), 1, .57, .12, .055, .5),
   ((-.305, .29, .085, -.035, .50, A), 1, .49, .31, .011, 0), ((-.305, .29, -A, -.035, .50, -.085), 1, .49, .31, .011, 0)]),
 'camelknight': dict(beast=(.34, .58, .28), head=(.22, .42, .48), loose=[
   ((-A, .28, -.03, -.405, .55, .03), 1, .53, .30, .035, .5), ((-.42, .565, -.16, -.17, .95, .16), 0, -.18, -.38, .034, 0),
   ((-.245, .36, .085, 0, .415, A), 1, .41, .37, .009, 0), ((-.245, .36, -A, 0, .415, -.085), 1, .41, .37, .009, 0), ((.19, .38, -A, .26, .49, A), 1, .48, .40, .011, 0)]),
 'warelephant': dict(beast=(.40, .82, .32), loose=[
   ((-A, .14, -.06, -.555, .64, .06), 1, .62, .16, .058, .5), ((.45, .08, -.045, A, .52, .11), 1, .50, .11, .046, .5),
   ((.21, .57, .13, .42, .87, A), 2, .14, .275, .042, 1, 'hide'), ((.21, .57, -A, .42, .87, -.13), 2, -.14, -.275, .042, 1, 'hide'),
   ((.004, 1.26, -A, A, 1.47, -.11), 0, .01, .24, .042, 0), ((-.28, .34, .19, .11, .43, A), 1, .425, .35, .011, 0), ((-.28, .34, -A, .11, .43, -.19), 1, .425, .35, .011, 0),
   ((-.345, 1.12, -A, -.045, 1.20, A), 1, 1.195, 1.14, .008, 0), ((.09, .94, -.10, .175, 1.10, .10), 1, 1.09, .95, .014, 0)]),
 'nanny': dict(horns=.48, beast=(.20, .42, .14), head=(.12, .25, .28), loose=[((-A, .36, -A, -.285, A, A), 0, -.285, -.34, .016, .5), ((.2, .36, .055, .3, .49, A), 1, .48, .38, .010, .5)]),
 'billy': dict(horns=.47, beast=(.18, .40, .14), head=(.12, .25, .28), loose=[((-A, .33, -A, -.265, A, A), 0, -.265, -.34, .018, .5), ((.22, .27, -A, A, .36, A), 1, .355, .29, .010, 0)]),
 'dromedary': dict(beast=(.36, .62, .30), head=(.24, .42, .38), loose=[((-A, .26, -.05, -.462, .52, .05), 1, .50, .29, .030, .5)]),
 'packcamel': dict(broad=.14, beast=(.36, .62, .30), head=(.24, .42, .38), loose=[((-A, .26, -.05, -.475, .50, .05), 1, .48, .29, .030, .5)]),
 'hen': dict(faint=.3, beast=(.05, .15, .07), loose=[((-A, .10, -A, -.045, A, A), 0, -.045, -.10, .004, 0)]),
 'rooster': dict(faint=.3, beast=(.07, .17, .08), loose=[((-A, .11, -A, -.045, A, A), 0, -.045, -.13, .009, 0)]),
 'sandworm': dict(beast=(.0, .72, 1.2), loose=[((-A, -A, -A, -1.44, A, A), 0, -1.44, -2.08, .032, 1)]),  # the tip of its tail
 # in the air the poses do it all; only the ends of the wing feathers give in the wind
 'dove': dict(loose=[((-A, -A, .15, A, A, A), 2, .15, .25, .004, 0), ((-A, -A, -A, A, A, -.15), 2, -.15, -.25, .004, 0)]),
 'eagle': dict(loose=[((-A, -A, .42, A, A, A), 2, .42, .62, .009, 0), ((-A, -A, -A, A, A, -.42), 2, -.42, -.62, .009, 0)]),
}
def sm(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def inside(p, b, soft=0):
    return np.all((p >= np.array(b[:3])) & (p <= np.array(b[3:])), 1)
total = 0
for kind in sys.argv[2:] or S:
    s, f = S[kind], f"{d}/{kind.replace('@', '_')}"
    p = np.fromfile(f+'.pos', '<f4').reshape(-1, 3); idx = np.fromfile(f+'.idx', '<u4').reshape(-1, 3); n = len(p)
    held = np.zeros(n, bool)
    if os.path.exists(f+'.wcol'): held = np.abs(np.fromfile(f+'.wcol', '<f4').reshape(-1, 4)[:, 3]) > .5
    paint = np.zeros((n, 3))
    if os.path.exists(f+'.col'): paint = np.clip(np.fromfile(f+'.col', '<f4').reshape(-1, 3), 0, 1)**(1/2.2)
    elif os.path.exists(f+'.png'):
        im = np.asarray(Image.open(f+'.png').convert('RGB'), 'f4')/255; H, W = im.shape[:2]; t = np.fromfile(f+'.uv', '<f4').reshape(-1, 2)
        paint = im[np.clip((t[:, 1] % 1*H).astype(int), 0, H-1), np.clip((t[:, 0] % 1*W).astype(int), 0, W-1)]
    _, first, at = np.unique(np.round(p*2e4).astype('i8'), axis=0, return_index=True, return_inverse=True); at = at.ravel()
    q = p[first]; m = len(q); arms = np.zeros(m, bool); np.logical_or.at(arms, at, held)
    skirt, swing, own, breath, head = (np.zeros(m) for _ in range(5))
    x, y, z = q.T
    if 'skirt' in s:
        belt, hem, reach = s['skirt']; tall = s.get('tall', .6)
        e = at[idx]; e = np.concatenate([e[:, [0, 1]], e[:, [1, 2]], e[:, [2, 0]]]); near = cKDTree(q).query_pairs(s.get('link', .008), output_type='ndarray')
        e = np.concatenate([e, near[(np.abs(z[near]) < .066).all(1)]])      # layers of dress lie on each other, but a hand on a coat is no coat
        e = e[~arms[e].any(1)]; w = np.linalg.norm(q[e[:, 0]]-q[e[:, 1]], axis=1)+1e-6
        g = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (m, m)).tocsr(); g.sum_duplicates()
        ring = np.flatnonzero((np.abs(y-belt) < .016) & (np.abs(z) < s.get('ring', .055)) & (np.abs(x) < .125) & ~arms)
        way = dijkstra(g, directed=False, indices=ring, min_only=True); way[~np.isfinite(way)] = 9
        fell = np.clip((belt-y)/(belt-hem), 0, 1); c = paint[first]; hi, lo = c.max(1), c.min(1); sat = (hi-lo)/np.maximum(hi, .02)
        hue = np.degrees(np.arctan2(np.sqrt(3)*(c[:, 1]-c[:, 2]), 2*c[:, 0]-c[:, 1]-c[:, 2]))
        hand = sm(4, 9, hue)*sm(28, 22, hue)*sm(.25, .33, sat)*sm(.68, .6, sat)*sm(.42, .55, hi)*sm(.05, .065, np.abs(z))
        skirt = reach*fell**1.35*sm(hem-.02, hem-.002, y)*np.maximum(sm(.14, .09, way-np.clip(belt-y, 0, None)*1.25), sm(.425, .39, y/tall))*(1-hand)
        for b in s.get('keep', []): skirt[inside(q, b)] = 0
        skirt[arms] = 0
        # the chest in front, between belt and throat, without the arms and what they hold
        breath = sm(.60, .70, y/tall)*sm(.87, .78, y/tall)*sm(.078, .045, np.abs(z))*sm(-.02, .025, x)*sm(.085, .07, x)*~arms
    if 'beast' in s:
        lo, hi, half = s['beast']; mid = (lo+hi)/2
        breath = sm(half, half*.45, np.abs(x))*sm((hi-lo)*.62, (hi-lo)*.2, np.abs(y-mid))*sm(.015, .05, np.abs(z))*sm(s.get('broad', 9), s.get('broad', 9)-.02, np.abs(z))*s.get('faint', 1)
    if 'head' in s:
        a, b, low = s['head']; head = sm(a, b, x)*sm(low-.06, low+.06, y)
        if 'horns' in s: head[(y > s['horns']) & (x > 0)] = 1             # the skull is one piece
    for box, ax, a, b, reach, will, *dark in s.get('loose', []):
        w = inside(q, box)*np.clip((q[:, ax]-a)/(b-a), 0, 1)**1.3*reach
        for k in s.get('keep', []): w[inside(q, k)] = 0
        if dark:
            c = paint[first]; hi = c.max(1)
            w[(hi-c.min(1) > .48*hi) | (c[:, 2] > c[:, 0]) if dark[0] == 'hide' else hi > dark[0]] = 0   # an ear, without the cloth beside it
        if 'skirt' in s: w[arms] = 0
        more = w > swing; swing[more] = w[more]; own[more] = will; skirt[w > 0] = 0
    free = np.where(swing > 0, 128+np.round(np.clip(swing/MOST, 0, 1)*127), 128-np.round(np.clip(skirt/MOST, 0, 1)*127))
    a = np.round(own*255)
    v = np.stack([free, np.round(breath*255), np.round(head*255), a], 1).astype('u1')[at]
    v.tofile(f'{out}{kind.replace("@", "-")}-motion.bin'); total += v.nbytes
    print(f'{kind:12s} {n:6d}  skirt {np.mean(skirt > .002):.2f}  swing {np.mean(swing > .002):.2f}  breath {np.mean(breath > .1):.2f}  head {np.mean(head > .1):.2f}')
print('total %.2f MB' % (total/1e6))
