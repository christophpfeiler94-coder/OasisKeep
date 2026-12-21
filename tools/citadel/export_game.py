"""One mesh, one material (baked base colour + normal), exported as a plain GLB for the game pipeline."""
import bpy, os
G_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "game")
bpy.ops.wm.open_mainfile(filepath=os.path.join(G_DIR, "citadel_bake.blend"))
o = bpy.data.objects["citadel"]
for x in list(bpy.data.objects):
    if x is not o: bpy.data.objects.remove(x, do_unlink=True)
me = o.data
m = bpy.data.materials.new("citadel")
nt = m.node_tree
b = nt.nodes.get("Principled BSDF")
b.inputs["Roughness"].default_value = 0.85
b.inputs["Metallic"].default_value = 0.0
it = nt.nodes.new("ShaderNodeTexImage"); it.image = bpy.data.images.load(os.path.join(G_DIR, "citadel_basecolor.png"))
nt.links.new(it.outputs["Color"], b.inputs["Base Color"])
nn = nt.nodes.new("ShaderNodeTexImage"); nn.image = bpy.data.images.load(os.path.join(G_DIR, "citadel_normal.png"))
nn.image.colorspace_settings.name = "Non-Color"
nm = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(nn.outputs["Color"], nm.inputs["Color"]); nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
me.materials.clear(); me.materials.append(m)
for p in me.polygons: p.material_index = 0
o.name = me.name = "citadel"
bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.export_scene.gltf(filepath=os.path.join(G_DIR, "citadel_plain.glb"), export_format="GLB", use_selection=True,
                          export_apply=True, export_image_format="AUTO", export_yup=True, export_tangents=False)
print("TRIS", sum(len(p.vertices) - 2 for p in me.polygons))
