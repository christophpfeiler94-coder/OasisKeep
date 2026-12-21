"""Bake the assembled citadel into one mesh + one texture atlas, the way the game's Tripo/Meshy buildings ship:
a single material with a base-colour map (albedo with soft baked occlusion) and a tangent-space normal map."""
import bpy, bmesh, math, os, sys, time
D = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(D, "out"); GAME = os.path.join(D, "game"); os.makedirs(GAME, exist_ok=True)
RES = int(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else 4096
t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "OasisKeep_Citadel.blend"))
sc = bpy.context.scene
for o in list(sc.objects):
    if o.users_collection[0].name != "Citadel":
        o.hide_set(True); o.hide_render = True
cit = list(bpy.data.collections["Citadel"].objects)
bpy.ops.object.select_all(action="DESELECT")
for o in cit:
    o.hide_set(False); o.select_set(True)
bpy.context.view_layer.objects.active = cit[0]
bpy.ops.object.duplicate()
bpy.ops.object.make_single_user(object=True, obdata=True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.join()
G = bpy.context.active_object; G.name = G.data.name = "citadel"
for o in cit: o.hide_set(True); o.hide_render = True
me = G.data
print("joined", len(me.polygons), "faces", round(time.time() - t0, 1), "s")

# atlas UVs. Architecture: smart project (islands scaled by real area = uniform texel density) packed into the
# lower-left 15/16 of the atlas. Vegetation: every leaf/clump/bark face maps into one of four small shared tiles in
# the top strip (the source textures are pasted there after the bake), so thousands of tiny islands cost nothing.
VEG = ["OK_foliage", "OK_palmleaf", "OK_palmdry", "OK_palmbark"]
S = 15 / 16
veg_idx = {i: VEG.index(m.name) for i, m in enumerate(me.materials) if m.name in VEG}
atlas = me.uv_layers.new(name="atlas")
me.uv_layers.active = atlas
for l in me.uv_layers: l.active_render = (l.name == "UVMap")
bpy.ops.object.mode_set(mode="EDIT")
bm = bmesh.from_edit_mesh(me)
for f in bm.faces: f.select = f.material_index not in veg_idx
bmesh.update_edit_mesh(me)
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0012, area_weight=0.0, correct_aspect=True,
                         scale_to_bounds=False)
bm = bmesh.from_edit_mesh(me)
src, dst = bm.loops.layers.uv["UVMap"], bm.loops.layers.uv["atlas"]
# the architecture's texel density (atlas units per metre), measured on the packed islands
ratios = []
for f in bm.faces:
    if f.material_index in veg_idx: continue
    for l in f.loops:
        e = l.edge; w = e.calc_length()
        if w > 0.05:
            ratios.append((l[dst].uv - l.link_loop_next[dst].uv).length * S / w)
ratios.sort(); DENS = ratios[len(ratios) // 2]
print("atlas density %.5f uv/m" % DENS)
for f in bm.faces:
    if f.material_index in veg_idx:
        # vegetation: planar-projected at the architecture's density, wrapped into its shared tile, so every
        # triangle keeps the same texel scale as the stone (the artifact's repairUVs leaves it alone)
        k = veg_idx[f.material_index]
        n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        pts = [l.vert.co for l in f.loops]
        uv = [((p.y, p.z) if ax == 0 else (p.x, p.z) if ax == 1 else (p.x, p.y)) for p in pts]
        uv = [(u * DENS, v * DENS) for u, v in uv]
        u0, v0, sz, pad = k / 16, S, 1 / 16, 3 / 4096
        ts = sz - 2 * pad
        mu, mv = min(u for u, _ in uv), min(v for _, v in uv)
        ou, ov = math.floor(mu / ts) * ts, math.floor(mv / ts) * ts
        span = max(max(u for u, _ in uv) - ou, max(v for _, v in uv) - ov)
        k2 = min(1.0, ts / span) if span > 0 else 1.0
        for l, (u, v) in zip(f.loops, uv):
            l[dst].uv = (u0 + pad + (u - ou) * k2, v0 + pad + (v - ov) * k2)
    else:
        for l in f.loops: l[dst].uv = l[dst].uv * S
bmesh.update_edit_mesh(me)
bpy.ops.object.mode_set(mode="OBJECT")
area = sum(p.area for p in me.polygons if p.material_index not in veg_idx)
print("uv done, stone surface %.0f m2, ~%.1f px/m at %d" % (area, RES * S / math.sqrt(area * 1.35), RES), round(time.time() - t0, 1), "s")

sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
sc.render.bake.margin = 8; sc.render.bake.use_clear = True


def target(name, res, color=True):
    img = bpy.data.images.new(name, res, res, alpha=False, float_buffer=False)
    if not color: img.colorspace_settings.name = "Non-Color"
    for m in me.materials:
        nt = m.node_tree
        n = nt.nodes.get("BAKE") or nt.nodes.new("ShaderNodeTexImage"); n.name = "BAKE"
        n.image = img
        for x in nt.nodes: x.select = False
        n.select = True; nt.nodes.active = n
    return img


def save(img, fn):
    img.filepath_raw = os.path.join(GAME, fn); img.file_format = "PNG"; img.save()


sc.cycles.samples = 4
img = target("albedo", RES)
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"}, use_selected_to_active=False)
save(img, "albedo.png"); print("albedo", round(time.time() - t0, 1), "s")

half = RES // 2
sc.cycles.samples = 40
sc.world = sc.world or bpy.data.worlds.new("W")
img = target("ao", half, color=False)
bpy.ops.object.bake(type="AO")
save(img, "ao.png"); print("ao", round(time.time() - t0, 1), "s")

sc.cycles.samples = 4
img = target("normal", half, color=False)
bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT")
save(img, "normal.png"); print("normal", round(time.time() - t0, 1), "s")

# keep only the atlas UVs on the game mesh and give it one material
me.uv_layers.remove(me.uv_layers["UVMap"]); me.uv_layers["atlas"].name = "UVMap"
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(GAME, "citadel_bake.blend"))
print("done", round(time.time() - t0, 1), "s")
