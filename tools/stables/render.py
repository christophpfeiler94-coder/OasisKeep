"""Preview renders: python3 render.py [front,right,back,left,court,top]"""
import bpy, math, os, sys
D = os.path.dirname(os.path.abspath(__file__)); bpy.ops.wm.open_mainfile(filepath=os.path.join(D, 'out', 'OasisKeep_RoyalStables.blend'))
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = int(os.environ.get('SPP', 24)); s.cycles.use_denoising = True
s.render.resolution_x, s.render.resolution_y = (int(v) for v in os.environ.get('RES', '1000x750').split('x')); s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .74, .95, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.collection.objects.link(sun); sun.data.energy = 4.6; sun.data.angle = .02; sun.data.color = (1, .87, .7); sun.rotation_euler = (math.radians(48), 0, math.radians(-38))
gr = bpy.data.meshes.new('g'); gr.from_pydata([(-90, -90, 0), (90, -90, 0), (90, 90, 0), (-90, 90, 0)], [], [(0, 1, 2, 3)]); go = bpy.data.objects.new('g', gr); s.collection.objects.link(go)
m = bpy.data.materials.new('gs'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.62, .43, .25, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; gr.materials.append(m)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 50
from mathutils import Vector
for n in (sys.argv[1] if len(sys.argv) > 1 else 'front,right,back,left').split(','):
    az, el, d, t = dict(front=(-22, 33, 62, (0, 0, 5)), right=(62, 36, 62, (0, 0, 5)), back=(160, 34, 62, (0, 0, 5)), left=(-75, 36, 62, (0, 0, 5)), court=(8, 48, 34, (0, 2, 3)), top=(-20, 62, 58, (0, 0, 4)), gate=(-14, 14, 34, (0, -10, 6)), stalls=(-6, 26, 20, (-3, 7, 3.4)))[n]
    a, e = math.radians(az), math.radians(el); p = Vector(t) + d * Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); cam.location = p; cam.rotation_euler = (Vector(t) - p).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = os.path.join(D, 'out', 'r_%s.png' % n); bpy.ops.render.render(write_still=True)
