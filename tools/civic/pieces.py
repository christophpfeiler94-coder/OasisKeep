"""Loose pieces (goods.py: arms on a porter's back; stores.py: what lies in the stockpile and the granary) with their shade baked in,
written raw for ../pack-goods.mjs."""
import json, math, os, struct
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
D = os.path.dirname(os.path.abspath(__file__))
def write(out, file):
    """out: name -> (mesh builder, widest side in tiles, or None where 10 units are a tile and the place of the origin counts)."""
    LAYERS = json.load(open(os.path.join(D, 'layers.json'))); names = list(LAYERS); os.makedirs(os.path.join(D, 'out'), exist_ok=True); report = {}
    rays = []
    for i in range(48): z = 1 - (i + .5) / 48; a = i * 2.39996; r = math.sqrt(1 - z * z); rays.append((r * math.cos(a), r * math.sin(a), z))
    with open(os.path.join(D, 'out', file), 'wb') as f:
        for name, (mb, size) in out.items():
            me = mb.build(name); me.calc_loop_triangles(); co = np.array([v.co for v in me.vertices]); lo, hi = co.min(0), co.max(0); k = size / max(hi[0] - lo[0], hi[1] - lo[1]) if size else .1; mid = (lo + hi) / 2 if size else np.zeros(3); lo[2] = lo[2] if size else 0; tree = BVHTree.FromPolygons([v.co for v in me.vertices], [t.vertices for t in me.loop_triangles]); uv = me.uv_layers[0].data; normals = me.attributes['facing'].data if 'facing' in me.attributes else me.corner_normals; seen = {}
            rows = []
            for t in me.loop_triangles:
                lay = names.index(me.materials[t.material_index].name[3:].split('.')[0]); spec = LAYERS[names[lay]]
                for li in t.loops:
                    vi = me.loops[li].vertex_index; n = V(normals[li].vector); n = n if n.length > .5 else V(t.normal); key = (vi, tuple(round(c, 2) for c in n))
                    if key not in seen:
                        s = n.orthogonal().normalized(); q = n.cross(s); p = V(me.vertices[vi].co) + V(t.normal) * .012 + n * .008; hit = 0
                        for x, y, z in rays: h = tree.ray_cast(p, s * x + q * y + n * z, 1.6); hit += (1 - .55 * h[3] / 1.6) * z if h[0] is not None else 0
                        seen[key] = max(.12, 1 - 1.15 * hit / sum(z for _, _, z in rays))
                    p = me.vertices[vi].co; rows.append(((p.x - mid[0]) * k, (p.z - lo[2]) * k, -(p.y - mid[1]) * k, n.x, n.z, -n.y, uv[li].uv[0], 1 - uv[li].uv[1], lay, spec[0] + 2 * (len(spec) > 1 and spec[1]), seen[key]))
            a = np.array(rows, '<f4'); f.write(struct.pack('<28sI', name.encode(), len(a))); f.write(a.tobytes()); print(name, len(a) // 3, 'tris', 'height', round((hi[2] - lo[2]) * k, 3))
