"""Preview renders with a stand-in lake: python3 render.py [front,right,back,left,boat,...]  SPP=, RES=WxH"""
import bpy, math, os, sys
D = os.path.dirname(os.path.abspath(__file__)); bpy.ops.wm.open_mainfile(filepath=os.path.join(D, 'out', 'OasisKeep_FishingHut.blend'))
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = int(os.environ.get('SPP', 20)); s.cycles.use_denoising = True
s.render.resolution_x, s.render.resolution_y = (int(v) for v in os.environ.get('RES', '900x700').split('x')); s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .74, .95, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.collection.objects.link(sun); sun.data.energy = 4.6; sun.data.angle = .02; sun.data.color = (1, .87, .7); sun.rotation_euler = (math.radians(48), 0, math.radians(-38 + 80))
for n, y0, y1, z, c, r in (('land', -.3, 90, 0, (.62, .43, .25), 1), ('lake', -90, -.3, .16, (.03, .26, .28), .12)):
    me = bpy.data.meshes.new(n); me.from_pydata([(-90, y0, z), (90, y0, z), (90, y1, z), (-90, y1, z)], [], [(0, 1, 2, 3)]); s.collection.objects.link(bpy.data.objects.new(n, me))
    m = bpy.data.materials.new(n); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs[0].default_value = (*c, 1); p.inputs['Roughness'].default_value = r; me.materials.append(m)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 50
from mathutils import Vector
A = dict(front=(18, 30, 42, (0, 0, 5)), right=(75, 30, 42, (0, 0, 5)), back=(150, 34, 42, (0, 2, 5)), left=(-65, 30, 42, (0, 0, 5)), boat=(42, 38, 19, (3.4, -5.4, 2.2)), bow=(100, 18, 19, (3.4, -5.4, 2.6)),
         top=(10, 70, 42, (0, 0, 3)), porch=(-20, 24, 21, (-2.4, -1, 4)), yard=(60, 36, 24, (5.4, 4, 3)), inside=(20, 68, 14, (3.4, -5.4, 2)), oven=(140, 40, 24, (4.5, 6, 3)))
for n in (sys.argv[1] if len(sys.argv) > 1 else 'front,right,back,left').split(','):
    az, el, d, t = A[n]; a, e = math.radians(az), math.radians(el); p = Vector(t) + d * Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); cam.location = p; cam.rotation_euler = (Vector(t) - p).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = os.path.join(D, 'out', 'r_%s.png' % n); bpy.ops.render.render(write_still=True)
