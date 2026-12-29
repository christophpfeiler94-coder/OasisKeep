"""Bake a Blender collection into game form: one 4K atlas (albedo x soft occlusion, tangent normals), one material.
  python3 tools/bake-building.py <file.blend> <collection> <name> <outdir> [resolution]
Objects with a custom property `node` become separate nodes of that name (moving parts), all others the node <name>.
PACK=1 repacks many small charts more tightly. CELL=5 first cuts big flat quads into cells of that size, so that the parts of a
floor or wall hidden behind something else are dropped too.
TILED=1 keeps the materials as repeating tiles instead: each vertex carries its tile coordinates (second UV) and its material's
number and roughness (third UV, tools/civic/layers.json), and the sheet holds only the soft occlusion (src/civic-materials.js).
MORE=<json in tools/> names further materials with the number each has: {name: [roughness, metal, number]} (the citadel's own marble).
WASH=<file in tools/civic> multiplies the shade by that file's wash(position, normal, material): soot, ash, wet stone (the forge).
GLOW=<samples> bakes the light its glowing materials throw into the sheet's alpha (src/building-detail.js brightens it while the fire burns);
GLOWRES=<pixels> does so on a smaller sheet, for buildings with much wall and many lamps.
SMOOTH=1 (or an angle, 66) writes normals into the model that round off its curves and bevels: every corner takes the mean of the faces that
meet there at less than that angle, the bigger ones counting more, whatever seams of the pattern run between them. Pack with NORMALS=8 and set
`normals: true` in SPECS (src/render-assets.js), else the game computes its own, hard at every seam.
LEAFY=1 lets leaves take their light from the crown they sit on instead of each its own way (with SMOOTH).
BELOW=.9 also keeps what only shows from below (0 to 1, how steeply one may look up): for buildings people walk up to in the woodcutter's
view. Without it the undersides of corbels, ledges and lintels are missing there and the sky shows through.
An object named Core (keep.py) is the solid behind loose stones: it stays whole, however little of it shows, and takes little of the sheet.
Faces nothing can see are dropped, so they cost neither triangles nor atlas. Vegetation shares small wrapped tiles."""
import bpy, bmesh, math, os, sys, time, random
import numpy as np, cv2
from mathutils import Vector
from mathutils.bvhtree import BVHTree
blend, coll, name, OUT = sys.argv[1:5]; RES = int(sys.argv[5]) if len(sys.argv) > 5 else 4096
os.makedirs(OUT, exist_ok=True); t0 = time.time(); log = lambda *a: print('BAKE', *a, round(time.time() - t0, 1), 's', flush=True)
bpy.ops.wm.open_mainfile(filepath=blend); sc = bpy.context.scene
obs = list(bpy.data.collections[coll].objects); nodes = [name] + sorted({o['node'] for o in obs if 'node' in o})
for o in list(sc.objects):
    if o not in obs: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT')
for o in obs:
    o.data = o.data.copy(); a = o.data.attributes.new('node', 'INT', 'FACE'); a.data.foreach_set('value', [nodes.index(o.get('node', name))] * len(o.data.polygons)); a = o.data.attributes.new('solid', 'INT', 'FACE'); a.data.foreach_set('value', [int(o.name == 'Core')] * len(o.data.polygons))
    for u in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(u)
    o.data.uv_layers[0].name = 'UVMap'; o.select_set(True)
bpy.context.view_layer.objects.active = obs[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join()
G = bpy.context.active_object; me = G.data
# ---- drop what can't be seen
CELL = float(os.environ.get('CELL', 0)); TILED = os.environ.get('TILED') == '1'
if CELL:
    bm = bmesh.new(); bm.from_mesh(me); uvl = bm.loops.layers.uv.active; nl = bm.faces.layers.int['node']; sl = bm.faces.layers.int['solid']; big = [f for f in bm.faces if len(f.verts) == 4 and f.calc_area() > 2.2 * CELL * CELL]
    for f in big:
        P = [l.vert.co.copy() for l in f.loops]; U = [l[uvl].uv.copy() for l in f.loops]; n = max(1, round(max((P[1] - P[0]).length, (P[2] - P[3]).length) / CELL)); m = max(1, round(max((P[3] - P[0]).length, (P[2] - P[1]).length) / CELL))
        q = lambda A, i, j: A[0].lerp(A[1], i / n).lerp(A[3].lerp(A[2], i / n), j / m); V_ = [[bm.verts.new(q(P, i, j)) for j in range(m + 1)] for i in range(n + 1)]
        for i in range(n):
            for j in range(m):
                k = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; h = bm.faces.new([V_[a][b_] for a, b_ in k]); h.material_index = f.material_index; h[nl] = f[nl]; h[sl] = f[sl]; h.smooth = f.smooth
                for l, (a, b_) in zip(h.loops, k): l[uvl].uv = q(U, a, b_)
    bmesh.ops.delete(bm, geom=big, context='FACES'); bm.normal_update(); bm.to_mesh(me); bm.free(); log('cut', len(big), 'big faces')
SMOOTH = float(os.environ.get('SMOOTH', 0)); SMOOTH = 66 if SMOOTH == 1 else SMOOTH
if SMOOTH:                                                             # worked out while the hidden faces are still there, laid on the model at the end
    n_ = len(me.loops); vi, le = np.empty(n_, np.int32), np.empty(len(me.polygons), np.int32); me.loops.foreach_get('vertex_index', vi); me.polygons.foreach_get('loop_total', le); fi = np.repeat(np.arange(len(le)), le)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); fn, fa = np.empty(len(le) * 3, np.float32), np.empty(len(le), np.float32); me.polygons.foreach_get('normal', fn); me.polygons.foreach_get('area', fa); fn = fn.reshape(-1, 3)
    first = np.repeat(np.cumsum(le) - le, le); k_ = np.arange(n_) - first; p0, p1, p2 = co[vi[first + (k_ - 1) % le[fi]]], co[vi], co[vi[first + (k_ + 1) % le[fi]]]; e0, e1 = p0 - p1, p2 - p1
    wide = np.arccos(np.clip((e0 * e1).sum(1) / np.maximum(1e-9, np.linalg.norm(e0, axis=1) * np.linalg.norm(e1, axis=1)), -1, 1)); w_ = wide * fa[fi]; N_ = fn[fi].copy()
    _, at_ = np.unique(np.round(co[vi] * 400).astype(np.int32), axis=0, return_inverse=True); at_ = at_.ravel(); order = np.argsort(at_, kind='stable'); cut = np.flatnonzero(np.diff(at_[order])) + 1; lim = math.cos(math.radians(SMOOTH))
    for g in np.split(order, cut):
        if len(g) > 1: a = fn[fi[g]]; N_[g] = ((a @ a.T > lim) * w_[g]) @ a
    if 'facing' in me.attributes:                                     # shapes that know their own roundness bring it (MB.facing in citadel/build.py)
        a = np.empty(n_ * 3, np.float32); me.attributes['facing'].data.foreach_get('vector', a); a = a.reshape(-1, 3); k_ = (a ** 2).sum(1) > .5; N_[k_] = a[k_]; me.attributes.remove(me.attributes['facing'])
    N_ /= np.maximum(1e-9, np.linalg.norm(N_, axis=1))[:, None]; bad = ~(np.linalg.norm(N_, axis=1) > .5); N_[bad] = fn[fi[bad]]; me.attributes.new('round', 'FLOAT_VECTOR', 'CORNER').data.foreach_set('vector', N_.ravel()); log('smooth')
if SMOOTH and os.environ.get('LEAFY') == '1':                           # away from the middle of the leaves around it, which lies inside the crown
    from mathutils.kdtree import KDTree
    mi_ = np.empty(len(le), np.int32); me.polygons.foreach_get('material_index', mi_); leaf = np.flatnonzero(np.isin(mi_, [i for i, m in enumerate(me.materials) if m and m.name == 'OK_foliage'])); start = np.cumsum(le) - le
    mid = np.array([co[vi[start[f]:start[f] + le[f]]].mean(0) for f in leaf]); tree = KDTree(len(leaf)); [tree.insert(p, i) for i, p in enumerate(mid)]; tree.balance()
    for f in leaf:
        c = slice(start[f], start[f] + le[f]); out = np.array([p - mid[[i for _, i, _ in tree.find_range(p, 1)]].mean(0) if tree.find(p)[2] < 1 else fn[f] for p in co[vi[c]]]) + (0, 0, .12); out /= np.linalg.norm(out, axis=1)[:, None] + 1e-6
        n = out + .35 * fn[f] * np.sign(fn[f] @ out.mean(0) or 1); N_[c] = n / np.linalg.norm(n, axis=1)[:, None]
    me.attributes['round'].data.foreach_set('vector', N_.ravel()); log('leaves', len(leaf))
bm = bmesh.new(); bm.from_mesh(me); bvh = BVHTree.FromBMesh(bm); random.seed(1)
STEP = max(G.dimensions) / 50; dirs = []; BELOW = float(os.environ.get('BELOW', 0))
for i in range(round(180 * (1 + BELOW))):
    z = 1 - (1.02 + BELOW) * (i + .5) / round(180 * (1 + BELOW)); r = math.sqrt(max(0, 1 - z * z)); a = i * 2.399963; dirs.append(Vector((r * math.cos(a), r * math.sin(a), max(z, .01) if not BELOW else z)).normalized())
def seen(f):
    n = f.normal; c = f.calc_center_median(); k = len(f.verts); pts = [c.lerp(v.co, .985) for v in f.verts] + [c]       # sample big faces densely: a wall seen through one arch must stay
    for i in range(k):
        a, b_ = f.verts[i - 1].co, f.verts[i].co; m = max(2, min(24, int(max((a - b_).length, (a - c).length) / STEP) + 1))
        pts += [c.lerp(a.lerp(b_, (v + .5) / m), .985 * (u + 1) / m) for u in range(m - 1, -1, -1) for v in range(m)]
    for p in pts:
        for d in dirs:
            if d.dot(n) > .02 and (d.z >= 0 or p.z > -3 * d.z) and bvh.ray_cast(p + n * .004, d)[0] is None: return True      # looked at from below: by someone who stands on the ground
    return False
import multiprocessing as mp                                           # every face by itself: shared out among the processors
bm.faces.ensure_lookup_table(); core = bm.faces.layers.int['solid']; n0 = len(bm.faces); JOBS = mp.cpu_count() if hasattr(os, 'fork') and n0 > 20000 else 1
hidden = lambda job: [i for i in range(job, n0, JOBS) if not bm.faces[i][core] and not seen(bm.faces[i])]
def work(job, out): out.put(hidden(job))
if JOBS > 1:
    ctx = mp.get_context('fork'); box_ = ctx.SimpleQueue(); crew = [ctx.Process(target=work, args=(j, box_)) for j in range(JOBS)]; [c.start() for c in crew]; gone = sorted(sum((box_.get() for _ in crew), [])); [c.join() for c in crew]
else: gone = hidden(0)
kill = [bm.faces[i] for i in gone]; bmesh.ops.delete(bm, geom=kill, context='FACES'); bm.to_mesh(me); bm.free(); log('hidden faces dropped', len(kill), 'of', n0)
# ---- atlas
VEG = ['OK_foliage', 'OK_palmleaf', 'OK_palmdry', 'OK_palmbark']; S = 15 / 16
veg = {i: VEG.index(m.name) for i, m in enumerate(me.materials) if m and m.name in VEG}
if not veg: S = 1.0
at = me.uv_layers.new(name='atlas'); me.uv_layers.active = at
for l in me.uv_layers: l.active_render = l.name == 'UVMap'
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bm = bmesh.from_edit_mesh(me); at_ = bm.loops.layers.uv['atlas']
for f in bm.faces:
    f.select_set(f.material_index not in veg)
    for l in f.loops: l[at_].uv = (0, 0)                          # plants stay out of the packing
bmesh.update_edit_mesh(me)
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0009, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
def small_core(k=.3):                                                   # hardly seen, so it need not take the sheet from the rest
    bm = bmesh.from_edit_mesh(me); q, s = bm.loops.layers.uv['atlas'], bm.faces.layers.int['solid']
    for f in bm.faces:
        if f[s]:
            for l in f.loops: l[q].uv = l[q].uv * k
    bmesh.update_edit_mesh(me)
if os.environ.get('PACK') == '1': bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); small_core(); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='ADD', margin=.0007, shape_method='CONCAVE'); log('packed')
bm = bmesh.from_edit_mesh(me); dst = bm.loops.layers.uv['atlas']; rat = []
for f in bm.faces:
    if f.material_index in veg: continue
    for l in f.loops:
        w = l.edge.calc_length()
        if w > .02: rat.append((l[dst].uv - l.link_loop_next[dst].uv).length * S / w)
rat.sort(); DENS = rat[len(rat) // 2]; log('texels per unit', round(DENS * RES, 1))
for f in bm.faces:
    if f.material_index in veg:
        k = veg[f.material_index]; ax = max(range(3), key=lambda i: abs(f.normal[i])); P = [l.vert.co for l in f.loops]
        uv = [((p.y, p.z) if ax == 0 else (p.x, p.z) if ax == 1 else (p.x, p.y)) for p in P]; uv = [(u * DENS, v * DENS) for u, v in uv]
        pad = 3 / 4096; ts = 1 / 16 - 2 * pad; mu, mv = min(u for u, _ in uv), min(v for _, v in uv); ou, ov = math.floor(mu / ts) * ts, math.floor(mv / ts) * ts
        sp = max(max(u for u, _ in uv) - ou, max(v for _, v in uv) - ov); q = min(1, ts / sp) if sp > 0 else 1
        for l, (u, v) in zip(f.loops, uv): l[dst].uv = (k / 16 + pad + (u - ou) * q, S + pad + (v - ov) * q)
    else:
        for l in f.loops: l[dst].uv = l[dst].uv * S
bmesh.update_edit_mesh(me); bpy.ops.object.mode_set(mode='OBJECT'); log('atlas')
def rounded(m, off=False):
    n = np.empty(len(m.loops) * 3, np.float32); m.attributes['round'].data.foreach_get('vector', n)
    if off: m.attributes.remove(m.attributes['round'])
    return n.reshape(-1, 3)
def lay_on(m, n): m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); m.normals_split_custom_set(n.tolist())
if SMOOTH: lay_on(me, rounded(me))                                     # the soft shade runs round the curves too
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.bake.margin = 8; sc.render.bake.use_clear = True; sc.world = sc.world or bpy.data.worlds.new('W')
def bake(kind, res, spp, color=True, **kw):
    img = bpy.data.images.new(kind, res, res, alpha=False); sc.cycles.samples = spp
    if not color: img.colorspace_settings.name = 'Non-Color'
    for m in me.materials:
        nt = m.node_tree; n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = img
        for x in nt.nodes: x.select = False
        n.select = True; nt.nodes.active = n
    bpy.ops.object.bake(type=kind, **kw); fn = os.path.join(OUT, kind.lower() + '.png'); img.filepath_raw = fn; img.file_format = 'PNG'; img.save(); log(kind); return cv2.imread(fn)
def shade(ao): return .6 + .4 * (ao.astype(np.float32) / 255) ** .8
def export(outobs):
    bpy.ops.object.select_all(action='DESELECT')
    for o, n in zip(outobs, nodes): o.name = o.data.name = n; o.select_set(True); log('node', n, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons))
    bpy.context.view_layer.objects.active = outobs[0]
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}_plain.glb', export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_tangents=False); log('done')
if TILED:
    import json
    L = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'civic', 'layers.json'))); names = list(L)
    if os.environ.get('MORE'): L.update(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), os.environ['MORE']))))
    number = lambda k: names.index(k) if k in names else L[k][2]
    f = np.clip(shade(cv2.medianBlur(bake('AO', RES, 16, False), 3)) * 255, 0, 255).astype(np.uint8)
    if veg: f[:RES // 16] = 255                                    # plants read plain white
    if os.environ.get('WASH') or os.environ.get('GLOW'):              # the forge: colour in the shade, firelight in its alpha
        import importlib.util
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); me.calc_loop_triangles(); T3 = me.loop_triangles; nt_ = len(T3)
        tl, tv, tm = (np.empty(nt_ * k, np.int32) for k in (3, 3, 1)); tn = np.empty(nt_ * 3, np.float32); T3.foreach_get('loops', tl); T3.foreach_get('vertices', tv); T3.foreach_get('material_index', tm); T3.foreach_get('normal', tn)
        au = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['atlas'].data.foreach_get('uv', au); au = au.reshape(-1, 2)[tl].reshape(-1, 3, 2) * RES - .5; pv = co[tv].reshape(-1, 3, 3); tn = tn.reshape(-1, 3); own = np.full((RES, RES), -1, np.int32); face = np.zeros((RES, RES, 3), np.float32); rn = rounded(me)[tl].reshape(-1, 3, 3) if SMOOTH else np.repeat(tn[:, None], 3, 1); pos = np.zeros((RES, RES, 3), np.float32)
        for i in range(nt_):                                          # which triangle, and where in space, each texel shows
            q = au[i]; x0, y0 = np.maximum(0, np.floor(q.min(0)).astype(int)); x1, y1 = np.minimum(RES - 1, np.ceil(q.max(0)).astype(int)); e, g = q[1] - q[0], q[2] - q[0]; det = e[0] * g[1] - e[1] * g[0]
            if abs(det) < 1e-9: continue
            X_, Y_ = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); dx, dy = X_ - q[0, 0], Y_ - q[0, 1]; u = (dx * g[1] - dy * g[0]) / det; v = (dy * e[0] - dx * e[1]) / det; k = (u > -.02) & (v > -.02) & (u + v < 1.02)
            own[Y_[k], X_[k]] = i; face[Y_[k], X_[k]] = rn[i, 0] + u[k][:, None] * (rn[i, 1] - rn[i, 0]) + v[k][:, None] * (rn[i, 2] - rn[i, 0]); pos[Y_[k], X_[k]] = pv[i, 0] + u[k][:, None] * (pv[i, 1] - pv[i, 0]) + v[k][:, None] * (pv[i, 2] - pv[i, 0])
        own, pos, face = own[::-1], pos[::-1], face[::-1]; void = (own < 0).astype(np.uint8); _, lab = cv2.distanceTransformWithLabels(void, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); src = np.zeros(lab.max() + 1, np.int64); src[lab[void == 0]] = np.flatnonzero(void == 0); near = src[lab]; log('texels', int((void == 0).sum()))
        out = np.repeat(f[..., :1], 3, 2) if f.ndim == 3 else np.repeat(f[..., None], 3, 2)
        if os.environ.get('WASH'):
            sp = importlib.util.spec_from_file_location('wash', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'civic', os.environ['WASH'])); W = importlib.util.module_from_spec(sp); sp.loader.exec_module(W)
            at_i = np.flatnonzero(void == 0); ti = own.ravel()[at_i]; nm_ = np.array([m.name[3:].split('.')[0] for m in me.materials]); c = np.empty((len(at_i), 3), np.float32)
            for i in range(0, len(at_i), 400000): s = slice(i, i + 400000); c[s] = W.wash(pos.reshape(-1, 3)[at_i[s]], face.reshape(-1, 3)[at_i[s]], nm_[tm[ti[s]]])
            full = np.ones((RES * RES, 3), np.float32); full[at_i] = c[:, ::-1]; ao8 = (out.astype(np.float32) / 255 - .6) / .4; out = np.clip((.60 + .40 * ao8) * full[near] ** (1 / 2.2) * 255, 0, 255).astype(np.uint8); log('wash')
        if os.environ.get('GLOW'):
            sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0; sc.cycles.max_bounces = 3
            GR = int(os.environ.get('GLOWRES', RES)); img = bpy.data.images.new('DIFFUSE', GR, GR, alpha=False, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; sc.cycles.samples = int(os.environ['GLOW'])
            for m in me.materials: m.node_tree.nodes['BAKE'].image = img; m.node_tree.nodes.active = m.node_tree.nodes['BAKE']
            sc.render.bake.margin = 4; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); g = np.empty(GR ** 2 * 4, np.float32); img.pixels.foreach_get(g); g = cv2.resize(g.reshape(GR, GR, 4)[::-1, :, 0].copy(), (RES, RES), interpolation=cv2.INTER_LINEAR); log('glow', np.percentile(g[g > 0], (50, 90, 99, 99.9)) if (g > 0).any() else 0)
            g = np.minimum(cv2.medianBlur(g.astype(np.float32), 3) * 3 + .02, g); nrm = np.where(void[..., None] == 0, tn[np.maximum(own, 0)], 0); s_, w_ = np.zeros_like(g), np.full_like(g, 1e-6)
            for dy in range(-3, 4):                                   # smoothed over the surface: only texels close by in space and facing the same way count, so nothing leaks between charts
                for dx in range(-3, 4):
                    q = lambda a: np.roll(a, (dy, dx), (0, 1)); w = np.exp(-((q(pos) - pos) ** 2).sum(-1) * 18) * np.clip((q(nrm) * nrm).sum(-1), 0, 1) ** 4; s_ += q(g) * w; w_ += w
            g = np.where(void == 0, s_ / w_, 0).ravel()[near].reshape(RES, RES); g = np.clip(g / float(os.environ.get('GLOWMAX', 1.2)), 0, 1) ** .5
            if veg: g[:RES // 16] = 0                              # no fire shines on the plants' own strip
            out = np.dstack([out, (g * 255).astype(np.uint8)])
        f = out
    n = len(me.loops); tile, ao_, lay = (np.empty(2 * n, np.float32) for _ in range(3)); me.uv_layers['UVMap'].data.foreach_get('uv', tile); me.uv_layers['atlas'].data.foreach_get('uv', ao_); lay = lay.reshape(-1, 2)
    A = dict(sandstone='masonry', sandstone_light='masonry_light', brick='masonry_light', capstone='sandstone_light', trim='trim_band', dome='dome_tile') if 'masonry' in L and 'citadel' in name else {}
    key = [A.get(k, k) for k in (m.name[3:].split('.')[0] for m in me.materials)]; ls, lt, mi = (np.empty(len(me.polygons), np.int32) for _ in range(3)); me.polygons.foreach_get('loop_start', ls); me.polygons.foreach_get('loop_total', lt); me.polygons.foreach_get('material_index', mi)
    idx = np.repeat(mi, lt); lay[:, 0] = np.array([number(k) for k in key])[idx]; lay[:, 1] = 1 - np.array([L[k][0] + 2 * (len(L[k]) > 1 and L[k][1]) for k in key])[idx]   # glTF turns v over; 2 + roughness marks a metal
    ao_ = ao_.reshape(-1, 2); ao_[np.isin(idx, list(veg))] = (.5, 1 - 1 / 32); cv2.imwrite(f'{OUT}/basecolor.png', f)
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    for nm, a in (('UVMap', ao_), ('tile', np.round(tile * 2048) / 2048), ('layer', lay)): me.uv_layers.new(name=nm).data.foreach_set('uv', a.ravel())
    m = bpy.data.materials.new(name); m.use_nodes = True; it = m.node_tree.nodes.new('ShaderNodeTexImage'); it.image = bpy.data.images.load(f'{OUT}/basecolor.png'); m.node_tree.links.new(it.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
else:
  alb = bake('DIFFUSE', RES, 4, pass_filter={'COLOR'}).astype(np.float32)
  ao = cv2.medianBlur(bake('AO', RES // 2, 32, False), 3); nrm = bake('NORMAL', RES // 2, 4, False, normal_space='TANGENT')
  ao = (cv2.resize(ao, (RES, RES), interpolation=cv2.INTER_LINEAR).astype(np.float32) / 255) ** .8
  out = alb * (.6 + .4 * ao)
  if veg:
      t, tn = RES // 16, RES // 32
      for k, n in enumerate(['foliage', 'palmleaf', 'palmdry', 'palmbark']):
          T = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'citadel', 'textures', n)
          out[:t, k * t:(k + 1) * t] = cv2.resize(cv2.imread(T + '.png'), (t, t), interpolation=cv2.INTER_AREA); nrm[:tn, k * tn:(k + 1) * tn] = cv2.resize(cv2.imread(T + '_nrm.png'), (tn, tn), interpolation=cv2.INTER_AREA)
  cv2.imwrite(f'{OUT}/basecolor.png', np.clip(out, 0, 255).astype(np.uint8)); cv2.imwrite(f'{OUT}/normal.png', nrm)
  # ---- one material, one mesh a node
  me.uv_layers.remove(me.uv_layers['UVMap']); me.uv_layers['atlas'].name = 'UVMap'
  m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .88; b.inputs['Metallic'].default_value = 0
  it = nt.nodes.new('ShaderNodeTexImage'); it.image = bpy.data.images.load(f'{OUT}/basecolor.png'); nt.links.new(it.outputs[0], b.inputs['Base Color'])
  nn = nt.nodes.new('ShaderNodeTexImage'); nn.image = bpy.data.images.load(f'{OUT}/normal.png'); nn.image.colorspace_settings.name = 'Non-Color'
  nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(nn.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', [0] * len(me.polygons))
ids = [a.value for a in me.attributes['node'].data]; outobs = []
for i, n in enumerate(nodes):
    o = G.copy(); o.data = me.copy(); sc.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if ids[f.index] != i], context='FACES'); bm.to_mesh(o.data); bm.free(); [o.data.attributes.remove(o.data.attributes[k]) for k in ('node', 'solid')]; outobs.append(o)
    if SMOOTH: lay_on(o.data, rounded(o.data, True))
bpy.data.objects.remove(G); export(outobs)
