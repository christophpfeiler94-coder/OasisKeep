"""Arms on their way from the workshop to the armoury, as a porter carries them and as they lie in store: swords bedded on straw in
an ash tray, a sheaf of spears, bows and crossbows strapped together, a lamellar coat with its helm, tanned hides in rolls.
The same pieces as in the drill yard (arms.py) and the same materials. python3 goods.py, then node ../pack-goods.mjs"""
from arms import *
import json, struct, sys
import numpy as np
from mathutils.bvhtree import BVHTree
out = {}
def flat(x=0.0, y=0.0, z=0.0, turn=0.0): return T(x, y, z) @ rotz(turn) @ Matrix(((0, 0, 1, 0), (-1, 0, 0, 0), (0, -1, 0, 0), (0, 0, 0, 1)))          # upright piece -> lying along x, its flat side up
def item(name, size):
    """size: widest side in tiles."""
    def add(fn): mb = MB(S=1.0); fn(mb); out[name] = (mb, size)
    return add
@item('swords', .33)
def _(b):
    for y in (-.8, .8): timber(b, (-1.75, y, .2), (1.75, y, .2), .09, .4)
    for x in (-1.7, 1.7): timber(b, (x, -.75, .2), (x, .75, .2), .09, .34); tube(b, [(x, -.3, .28), (x * 1.09, -.24, .31), (x * 1.12, 0, .32), (x * 1.09, .24, .31), (x, .3, .28)], .04, 'rope', 5, .6)
    for k in range(5): timber(b, (-1.72, -.66 + .33 * k, .05), (1.72, -.66 + .33 * k, .05), .31, .07, edge=0)
    n, m = 12, 6; h = lambda i, j: .26 + .11 * math.sin(math.pi * min(max(j / m, 0), 1)) + .025 * math.sin(i * 2.1 + j * 3.7); P = lambda i, j: V((-1.66 + 3.32 * i / n, -.75 + 1.5 * j / m, h(i, j)))
    for i in range(n):
        for j in range(m): q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; b.face_o(q, 'straw', (0, 0, 1), [(p.x + 3, p.y) for p in q])
    for k in range(6): tuft(b, (-1.5 + .6 * k, .5 * math.sin(k * 2.3), .33), (math.cos(k * 2.1), math.sin(k * 2.1), .3), 7, .3, 1.1, .03, .16)
    for k, (x, y, t, s) in enumerate(((-1.12, -.42, 4, .98), (1.1, -.1, 183, .98), (-1.1, .3, -3, .98), (1.1, .56, 177, .92))): sword(b, flat(x, y, .47 + .02 * (k % 2), t), s, straight=k == 2)
@item('spears', .46)
def _(b):
    for k in range(7):
        a = TAU * k / 6; r = 0 if k == 6 else .15; y, z = r * math.cos(a), r * math.sin(a) + .22; o = .16 * math.sin(k * 2.7); spear(b, (-2.35 + o, y, z), (1.65 + o, y * 1.08, .22 + (z - .22) * 1.08), .074, .52)
    for x in (-1.3, .75): lash(b, (x, 0, .22), (1, .04, 0), .245, 4, .036, seg=10)
@item('bows', .37)
def _(b):
    for k in range(3): bow(b, flat(0, .06 * (k - 1), .07 + .17 * k, 2.5 * (k - 1)), 1.18)
    for s in (-1, 1): lash(b, (s * .62, .3, .24), (1, s * -.12, 0), .15, 3, .03, 'twine', flat=1.75, seg=10, up=(0, 0, 1))
@item('crossbows', .34)
def _(b):
    crossbow(b, T(-.1, .0, .24) @ rotz(90), 1.1); crossbow(b, T(.28, .02, .62) @ rotz(-90 + 3), 1.1)
    for x in (-.52, .72): lash(b, (x, .0, .41), (1, 0, .0), .19, 3, .03, 'rope', flat=1.7, seg=10, up=(0, 0, 1))
@item('armour', .145)
def _(b): coat(b, T(0, 0, -.5), 1.0, stand=False); helm(b, T(0, .02, 1.82), .92)
@item('leather', .32)
def _(b):
    for k, (y, z, r, mat, seed) in enumerate(((-.4, .4, .4, 'leather', 1), (.41, .39, .39, 'hide', 2.4), (0, 1.07, .4, 'leather', 4))):
        roll(b, T(.06 * math.sin(seed), y, z - r), 3.05 - .16 * k, r, mat, seed)
        if k < 2: [lash(b, (x, y, z), (1, 0, 0), r * 1.03, 2, .026, 'twine', seg=12) for x in (-.85, .85)]
    for x in (-.5, .5): tube(b, [(x, y, z) for y, z in ((-.86, .1), (-.84, .62), (-.44, 1.3), (0, 1.52), (.44, 1.3), (.86, .62), (.86, .1), (.4, -.03), (-.4, -.03), (-.86, .1))], .036, 'rope', 5, .6, (1, 0, 0), caps=False)

LAYERS = json.load(open(os.path.join(D, 'layers.json'))); names = list(LAYERS); os.makedirs(os.path.join(D, 'out'), exist_ok=True); report = {}
rays = []
for i in range(48): z = 1 - (i + .5) / 48; a = i * 2.39996; r = math.sqrt(1 - z * z); rays.append((r * math.cos(a), r * math.sin(a), z))
with open(os.path.join(D, 'out', 'goods.raw'), 'wb') as f:
    for name, (mb, size) in out.items():
        me = mb.build(name); me.calc_loop_triangles(); co = np.array([v.co for v in me.vertices]); lo, hi = co.min(0), co.max(0); k = size / max(hi[0] - lo[0], hi[1] - lo[1]); mid = (lo + hi) / 2; tree = BVHTree.FromPolygons([v.co for v in me.vertices], [t.vertices for t in me.loop_triangles]); uv = me.uv_layers[0].data; normals = me.corner_normals; seen = {}
        rows = []
        for t in me.loop_triangles:
            lay = names.index(me.materials[t.material_index].name[3:].split('.')[0]); spec = LAYERS[names[lay]]
            for li in t.loops:
                vi = me.loops[li].vertex_index; n = V(normals[li].vector); key = (vi, tuple(round(c, 2) for c in n))
                if key not in seen:
                    s = n.orthogonal().normalized(); q = n.cross(s); p = V(me.vertices[vi].co) + V(t.normal) * .012 + n * .008; hit = 0
                    for x, y, z in rays: h = tree.ray_cast(p, s * x + q * y + n * z, 1.6); hit += (1 - .55 * h[3] / 1.6) * z if h[0] is not None else 0
                    seen[key] = max(.12, 1 - 1.15 * hit / sum(z for _, _, z in rays))
                p = me.vertices[vi].co; rows.append(((p.x - mid[0]) * k, (p.z - lo[2]) * k, -(p.y - mid[1]) * k, n.x, n.z, -n.y, uv[li].uv[0], 1 - uv[li].uv[1], lay, spec[0] + 2 * (len(spec) > 1 and spec[1]), seen[key]))
        a = np.array(rows, '<f4'); f.write(struct.pack('<28sI', name.encode(), len(a))); f.write(a.tobytes()); print(name, len(a) // 3, 'tris', 'height', round((hi[2] - lo[2]) * k, 3))
