"""python3 reduce.py in.glb out.glb triangles - fewer triangles, same picture. The seams of the picture are
welded first, so the collapse cannot open them. A skeleton and its clips come along"""
import bpy, bmesh, sys
src, out, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=2e-5); b.to_mesh(o.data); b.free()
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n/len(o.data.polygons); m.use_collapse_triangulate = True; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='AUTO', export_materials='EXPORT', export_yup=True, export_normals=False, export_animation_mode='ACTIONS', export_force_sampling=False, export_optimize_animation_size=False)
