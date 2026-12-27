# Self-occlusion of a figure, baked per texel from its own geometry: blender -b -P tools/ultra/unit-ao.py -- <dir> <kind> [size]
# Reads <kind>.pos/.nor/.uv/.idx (tools/ultra/export-units.mjs) and writes <kind>-ao.png.
import bpy, os, sys, numpy as np
d, kind = sys.argv[sys.argv.index('--')+1:][:2]
size = 1024
rd = lambda e, t: np.fromfile(f'{d}/{kind}.{e}', t)
pos, uv, idx = rd('pos', '<f4').reshape(-1, 3), rd('uv', '<f4').reshape(-1, 2), rd('idx', '<u4').reshape(-1, 3)
if os.path.exists(f'{d}/{kind}.wcol'): idx = idx[rd('wcol', '<f4').reshape(-1, 4)[idx[:, 0], 3] < .5]   # without what he carries
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new(kind)
me.from_pydata([(p[0], -p[2], p[1]) for p in pos.tolist()], [], idx.tolist())
layer = me.uv_layers.new(name='uv')
v = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', v)
q = uv[v].copy(); q[:, 1] = 1 - q[:, 1]
layer.data.foreach_set('uv', q.ravel())
for p in me.polygons: p.use_smooth = True
o = bpy.data.objects.new(kind, me); bpy.context.collection.objects.link(o)
if pos[:, 1].min() > -.02: bpy.ops.mesh.primitive_plane_add(size=50, location=(0, 0, -.004))            # the ground he stands on; a bird in the air has none
img = bpy.data.images.new('ao', size, size, alpha=False, float_buffer=False); img.colorspace_settings.name = 'Non-Color'
mat = bpy.data.materials.new('m'); mat.use_nodes = True; n = mat.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; mat.node_tree.nodes.active = n
me.materials.append(mat)
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.cycles.use_denoising = False
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for x in pr.devices: x.use = True
    s.cycles.device = 'GPU'
except Exception as e: print('cpu', e)
w = bpy.data.worlds.new('w'); s.world = w; w.light_settings.distance = float(np.ptp(pos[:, 1])) * .34
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.object.bake(type='AO', margin=6)
img.filepath_raw = f'{d}/{kind}-ao.png'; img.file_format = 'PNG'; img.save()
