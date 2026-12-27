"""The slave has painted corners instead of an artwork, so Ultra gets his materials by the corner:
  blender -b -P tools/ultra/slave-skin.py -- <dir>      reads slave and slave_torch of tools/ultra/export-units.mjs
Writes assets/ultra/units/<kind>-skin.bin: self-shadow, skin, metal, wood and leather, a byte each."""
import bpy, os, sys, numpy as np
d = sys.argv[sys.argv.index('--')+1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/ultra/units/')
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
for kind in ('slave', 'slave_torch'):
    rd = lambda e, t, n: np.fromfile(f'{d}/{kind}.{e}', t).reshape(-1, n)
    p, idx, c = rd('pos', '<f4', 3), rd('idx', '<u4', 3), np.clip(rd('col', '<f4', 3), 0, 1)**(1/2.2)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new(kind); me.from_pydata([(q[0], -q[2], q[1]) for q in p.tolist()], [], idx.tolist())
    for f in me.polygons: f.use_smooth = True
    me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color_index = 0
    o = bpy.data.objects.new(kind, me); bpy.context.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=50, location=(0, 0, -.004))
    m = bpy.data.materials.new('m'); me.materials.append(m)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 128; s.cycles.use_denoising = False; s.render.bake.target = 'VERTEX_COLORS'
    w = bpy.data.worlds.new('w'); s.world = w; w.light_settings.distance = .2
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='AO')
    v = np.empty(len(p)*4, 'f4'); me.color_attributes['ao'].data.foreach_get('color', v); ao = np.maximum(v.reshape(-1, 4)[:, 0], .25)
    x, y, z = p.T; hi, lo = c.max(1), c.min(1); sat = (hi-lo)/np.maximum(hi, .02)
    hue = np.degrees(np.arctan2(np.sqrt(3)*(c[:, 1]-c[:, 2]), 2*c[:, 0]-c[:, 1]-c[:, 2]))
    tool = (z > .105) & ((y < .385) | (y > .45) | (z > .16)) if kind == 'slave' else (z > .115) & ((y > .45) | (y < .385) & (y > .35) & (x > .02))
    metal = tool*np.maximum(sm(.128, .118, y), (y < .16)*sm(.4, .3, sat))*.9 if kind == 'slave' else tool*0
    bags = (np.abs(z) > .042) & (np.abs(z) < .11) & (y > .265) & (y < .355) & (sat > .4) & (x > .005)
    skin = sm(10, 14, hue)*sm(31, 27, hue)*sm(.36, .43, sat)*sm(.7, .64, sat)*sm(.42, .52, hi)*~tool*~bags
    if kind == 'slave': skin *= ((y < .16) | (y > .22) & (np.abs(z) > .07) | (y > .47))
    else: skin *= ((np.abs(z) > .1) & (y < .47) | (y > .52) & (x > 0))
    hard = np.clip(tool*(1-metal)+bags+(y < .05)*(1-skin), 0, 1)
    np.round(np.stack([ao, skin, metal, hard], 1)*255).astype('u1').tofile(out+kind.replace('_', '-')+'-skin.bin')
    print(kind, 'ao %.2f skin %.2f metal %.2f hard %.2f' % tuple(float(a.mean()) for a in (ao, skin, metal, hard)))
