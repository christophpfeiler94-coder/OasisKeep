"""Quick Cycles previews: python3 render.py out/<file>.blend [front,right,back,left,top,...]  SPP=, RES=WxH, SIZE=half plot"""
import bpy, math, os, sys
from mathutils import Vector
f = sys.argv[1]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f)); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = int(os.environ.get('SPP', 12)); s.cycles.use_denoising = True
s.render.resolution_x, s.render.resolution_y = (int(v) for v in os.environ.get('RES', '900x800').split('x')); s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .74, .95, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.collection.objects.link(sun); sun.data.energy = 4.4; sun.data.angle = .02; sun.data.color = (1, .89, .74); sun.rotation_euler = (math.radians(50), 0, math.radians(32))
me = bpy.data.meshes.new('land'); me.from_pydata([(-300, -300, 0), (300, -300, 0), (300, 300, 0), (-300, 300, 0)], [], [(0, 1, 2, 3)]); s.collection.objects.link(bpy.data.objects.new('land', me)); m = bpy.data.materials.new('l'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.62, .43, .25, 1); me.materials.append(m)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 50; Z = float(os.environ.get('SIZE', 29.4))
A = dict(front=(25, 34, 4.6, .55), right=(75, 32, 4.6, .55), back=(155, 34, 4.6, .5), left=(-35, 32, 4.6, .55), face=(4, 16, 4.0, .6), top=(20, 66, 4.6, .4), portal=(18, 24, 2.0, .3), roof=(30, 38, 2.3, 1.05), side=(-90, 18, 3.6, .5))
for n in (sys.argv[2] if len(sys.argv) > 2 else 'front,back').split(','):
    az, el, d, h = A[n]; a, e = math.radians(az), math.radians(el); t = Vector((0, -Z * .45 if n == 'portal' else 0, Z * h)); p = t + d * Z * Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); cam.location = p; cam.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = os.path.join(os.path.dirname(os.path.abspath(f)), os.path.basename(f)[:-6] + '_%s.png' % n); bpy.ops.render.render(write_still=True)
