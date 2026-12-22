"""Rock the boat as the game does (render.js 'bob': two crossed wobbles and a lift) and test it against the jetty, piles and
quay at the extremes, and that its floor stays above the highest wave. python3 check_boat.py [amp]"""
import bpy, os, sys, math, itertools
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
D = os.path.dirname(os.path.abspath(__file__)); bpy.ops.wm.open_mainfile(filepath=os.path.join(D, 'out', 'OasisKeep_FishingHut.blend'))
amp = float(sys.argv[1]) if len(sys.argv) > 1 else .05; P = Vector((3.4, -5.5, .16)); h = math.radians(-67); ax, side = Vector((math.cos(h), math.sin(h), 0)), Vector((-math.sin(h), math.cos(h), 0))
obs = bpy.data.collections['FishingHut'].objects; boat = obs['Boat'].data; bv = [v.co.copy() for v in boat.vertices]; bf = [tuple(p.vertices) for p in boat.polygons]; bad = 0
stat = {o.name: BVHTree.FromPolygons([v.co for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons]) for o in obs if 'node' not in o}
for a, c, l in itertools.product((-1, 0, 1), (-1, 0, 1), (-.1, 0, .1)):
    M = Matrix.Translation(P + Vector((0, 0, l))) @ Matrix.Rotation(amp * a, 4, ax) @ Matrix.Rotation(amp * .6 * c, 4, side) @ Matrix.Translation(-P); vv = [M @ v for v in bv]; t = BVHTree.FromPolygons(vv, bf)
    for n, s in stat.items():
        k = [(i, j) for i, j in t.overlap(s)]
        if n == 'Lines': k = []                                 # the mooring lines end inside the rail on purpose
        if k: bad += 1; print('HIT', n, len(k), (a, c, l), [round(x, 2) for x in vv[bf[k[0][0]][0]]])
fl = [v for v in bv if abs(v.z - .79) < .003]; lo = min((Matrix.Translation(P + Vector((0, 0, -.1))) @ Matrix.Rotation(amp * a, 4, ax) @ Matrix.Rotation(amp * .6 * c, 4, side) @ Matrix.Translation(-P) @ v).z for v in fl for a in (-1, 1) for c in (-1, 1))
near = min((v - Vector(w[0])).length for v in bv for w in [stat['Jetty'].find_nearest(v)]); print('collisions', bad, 'lowest floor %.2f (highest wave .44)' % lo, 'gap to the jetty at rest %.2f' % near)
