"""Build the editable siege study from the shipping meshes.

First run node tools/export-engines.mjs, then use Blender 4.3 or later
with --background --factory-startup --python-exit-code 1 --python tools/blender-engines.py.
"""
import bpy
import gzip
import json
import math
from mathutils import Vector
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'artifacts'
TEXTURES = OUT / 'OasisKeep-Siege-PBR'
with gzip.open(OUT / 'siege-assembly.json.gz', 'rt') as f:
    data = json.load(f)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.frame_end = data['frames']
scene.render.fps = data['fps']
scene.unit_settings.system = 'NONE'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
# Keep the file renderable in distribution builds without OIDN.
scene.cycles.use_denoising = False
scene.render.resolution_x = 2400
scene.render.resolution_y = 1500
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new('Studio sky')
scene.world.use_nodes = True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value = (.58, .69, .88, 1)
scene.world.node_tree.nodes.get('Background').inputs[1].default_value = .58


def surface(key):
    m = bpy.data.materials.new('Siege • ' + key.title())
    m.use_nodes = True
    nodes = m.node_tree.nodes
    link = m.node_tree.links.new
    shader = nodes.get('Principled BSDF')
    shader.location = (140, 180)
    nodes.get('Material Output').location = (500, 180)
    colour = nodes.new('ShaderNodeVertexColor')
    colour.layer_name = 'Tint'
    colour.location = (-760, 500)
    base = colour.outputs[0]
    shader.inputs['Roughness'].default_value = .79

    def image(name, height, colour=False):
        if key == 'banner':
            path = OUT / 'siege-banner.png'
        else:
            path = TEXTURES / key / (key + '-' + name + '.png')
        tile = nodes.new('ShaderNodeTexImage')
        tile.location = (-770, height)
        tile.image = bpy.data.images.load(str(path), check_existing=True)
        if not colour:
            tile.image.colorspace_settings.name = 'Non-Color'
        return tile.outputs[0]

    if key != 'paint':
        blend = nodes.new('ShaderNodeMixRGB')
        blend.location = (-300, 330)
        blend.blend_type = 'MULTIPLY'
        blend.inputs[0].default_value = 1
        link(image('basecolor', 300, True), blend.inputs[1])
        link(base, blend.inputs[2])
        base = blend.outputs[0]
        if key != 'banner':
            normal = nodes.new('ShaderNodeNormalMap')
            normal.location = (-270, -350)
            link(image('normal-gl', -670), normal.inputs['Color'])
            link(normal.outputs[0], shader.inputs['Normal'])
            link(image('roughness', -25), shader.inputs['Roughness'])
            link(image('metallic', -345), shader.inputs['Metallic'])
    link(base, shader.inputs['Base Color'])
    return m


all_mats = {}
meshes = {}
for key, model in data['mesh'].items():
    mesh = bpy.data.meshes.new('Mill • ' + key)
    mesh.from_pydata(model['p'], [], model['faces'])
    mesh.update()
    assert len(mesh.polygons) == len(model['material'])
    keys = sorted(set(model['material']))
    for name in keys:
        if name not in all_mats:
            all_mats[name] = surface(name)
        mesh.materials.append(all_mats[name])
    mesh.polygons.foreach_set('material_index', [keys.index(k) for k in model['material']])
    uv = mesh.uv_layers.new(name='Stock')
    uv.data.foreach_set('uv', [v for i in mesh.loops for v in model['t'][i.vertex_index]])
    tint = mesh.color_attributes.new(name='Tint', type='FLOAT_COLOR', domain='POINT')
    tint.data.foreach_set('color', [v for rgb in model['C'] for v in rgb])
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.normals_split_custom_set_from_vertices(model['N'])
    meshes[key] = mesh

layout = {
    'ram': (-.91, -1.32, -8, 'Battering ram'),
    'catapult': (1.14, -1.21, -14, 'Catapult'),
    'trebuchet': (.24, 1.03, -15, 'Trebuchet'),
    'siegetower': (-1.61, 1.04, -22, 'Siege tower'),
    'trebuchet@packed': (2, .82, -35, 'Transport wagon'),
}


def attach(name, mesh, group):
    obj = bpy.data.objects.new(name, mesh)
    group.objects.link(obj)
    return obj


def animate(obj, field, axis, keys):
    if all(v == keys[0][1] for _, v in keys):
        getattr(obj, field)[axis] = keys[0][1]
        return
    for frame, value in keys:
        getattr(obj, field)[axis] = value
        obj.keyframe_insert(field, index=axis, frame=frame, group='Linkage')


for kind, parts in data['rig'].items():
    x, y, yaw, title = layout[kind]
    group = bpy.data.collections.new(title)
    scene.collection.children.link(group)
    parent = attach(title, None, group)
    parent.empty_display_type = 'PLAIN_AXES'
    parent.empty_display_size = .25
    parent.location = (x, y, 0)
    parent.rotation_euler[2] = math.radians(yaw)
    for name, part in parts.items():
        obj = attach(name, meshes[part['id']], group)
        obj.parent = parent
        # The local Z half turn mirrors the opposite side before rotation
        # about the world Y axle. Retain all the windlass revolutions.
        obj.rotation_mode = 'ZYX'
        obj.rotation_euler[2] = math.pi if part['reverse'] else 0
        track = part['track']
        channels = [('location', 0), ('location', 1), ('location', 2),
                    ('rotation_euler', 1), ('scale', 0)]
        for idx, (field, axis) in enumerate(channels):
            animate(obj, field, axis, [(row[0], row[idx + 1]) for row in track])
        if part['id'] == 'shot':
            occupied = {row[0] for row in track}
            for frame in range(1, data['frames']+1):
                if frame == 1 or ((frame in occupied) != (frame-1 in occupied)):
                    obj.hide_render = obj.hide_viewport = frame not in occupied
                    for prop in ['hide_render', 'hide_viewport']:
                        obj.keyframe_insert(prop, frame=frame, group='Load and release')
        if obj.animation_data:
            action = obj.animation_data.action
            action.name = title + ' • ' + name
            for curve in action.fcurves:
                for point in curve.keyframe_points:
                    point.interpolation = 'CONSTANT' if curve.data_path.startswith('hide_') else 'LINEAR'

studio = bpy.data.collections.new('Studio')
scene.collection.children.link(studio)
ground = bpy.data.meshes.new('Sand')
ground.from_pydata([(-60,-60,0), (60,-60,0), (60,60,0), (-60,60,0)], [], [(0,1,2,3)])
floor = attach('Stage', ground, studio)
floor.location.z = -.003
mat = bpy.data.materials.new('Limestone floor')
mat.diffuse_color = (.38, .288, .19, 1)
ground.materials.append(mat)


def point_at(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z', 'Y').to_euler()


def softbox(name, pos, size, power, rgb):
    lamp = bpy.data.lights.new(name, 'AREA')
    lamp.shape = 'DISK'
    lamp.size = size
    lamp.energy = power
    lamp.color = rgb
    obj = attach(name, lamp, studio)
    obj.location = pos
    point_at(obj, (0,0,.55))


softbox('Daylight', (-3,-4,6), 2.4, 570, (1,.83,.66))
softbox('Fill', (5,0,3), 4, 255, (.82,.91,1))
softbox('Rim', (-2,4,4), 2, 520, (1,.8,.55))
cam = attach('Overview', bpy.data.cameras.new('Overview'), studio)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 5.93
cam.location = (2.4,-11,7.1)
point_at(cam,(.15,-.06,.57))
scene.camera = cam
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.region_3d.view_perspective = 'CAMERA'
        area.spaces.active.shading.color_type = 'TEXTURE'
        area.spaces.active.overlay.show_overlays = False
for i, label in [(1,'Cast'), (8,'Release'), (61,'Ram strike'), (128,'Bridge down'), (256,'Reloaded')]:
    scene.timeline_markers.new(label, frame=i)
scene.frame_set(1)
bpy.ops.file.pack_all()
assert len(bpy.data.images) >= 33
assert all(im.packed_file for im in bpy.data.images if im.source == 'FILE')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'OasisKeep-Siege.blend'), compress=True)
