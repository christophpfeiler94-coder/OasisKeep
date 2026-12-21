"""Render reference-style views of the citadel with Cycles (CPU)."""
import bpy, math, os, sys
from mathutils import Vector

D = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(D, "out")
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
views = args[0].split(",") if args else ["front", "side", "top", "persp"]
res = int(args[1]) if len(args) > 1 else 800
spp = int(args[2]) if len(args) > 2 else 24
tag = args[3] if len(args) > 3 else ""

bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "OasisKeep_Citadel.blend"))
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = spp
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4
sc.render.resolution_x = sc.render.resolution_y = res
sc.render.image_settings.file_format = "JPEG"
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Base Contrast" if "AgX - Base Contrast" in [
    l.name for l in []] else "None"

world = bpy.data.worlds.new("W")
sc.world = world
try:
    world.use_nodes = True
except Exception:
    pass
bg = world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.78, 0.80, 0.84, 1)
bg.inputs[1].default_value = 0.9

sun_d = bpy.data.lights.new("Sun", "SUN")
sun_d.energy = 4.2
sun_d.angle = math.radians(2.5)
sun_d.color = (1.0, 0.93, 0.82)
sun = bpy.data.objects.new("Sun", sun_d)
sc.collection.objects.link(sun)

cam_d = bpy.data.cameras.new("Cam")
cam = bpy.data.objects.new("Cam", cam_d)
sc.collection.objects.link(cam)
sc.camera = cam
cam_d.clip_end = 2000


def look(loc, tgt):
    cam.location = loc
    d = Vector(tgt) - Vector(loc)
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


kit = bpy.data.collections["Kit"]
cit = bpy.data.collections["Citadel"]
ground = bpy.data.objects["Ground_Sand"]


def set_kit(show):
    for o in kit.objects:
        o.hide_render = not show
    for o in cit.objects:
        o.hide_render = show


for v in views:
    set_kit(v == "kit")
    ground.hide_render = v in ("front", "side")
    sun.rotation_euler = (math.radians(50), 0, math.radians(-35))
    if v == "front":
        cam_d.type = "ORTHO"; cam_d.ortho_scale = 70
        look((0, -200, 11), (0, 0, 11))
    elif v == "side":
        cam_d.type = "ORTHO"; cam_d.ortho_scale = 100
        look((200, -9, 11), (0, -9, 11))
        sun.rotation_euler = (math.radians(50), 0, math.radians(60))
    elif v == "rear":
        cam_d.type = "ORTHO"; cam_d.ortho_scale = 70
        look((0, 200, 11), (0, 0, 11))
        sun.rotation_euler = (math.radians(50), 0, math.radians(150))
    elif v == "top":
        cam_d.type = "ORTHO"; cam_d.ortho_scale = 92
        look((0, -9, 200), (0, -9, 0))
        sun.rotation_euler = (math.radians(35), 0, math.radians(-30))
    elif v == "persp":
        cam_d.type = "PERSP"; cam_d.lens = 50
        look((78, -98, 58), (0, -6, 6))
    elif v == "persp2":
        cam_d.type = "PERSP"; cam_d.lens = 45
        look((-70, 70, 60), (0, 0, 6))
        sun.rotation_euler = (math.radians(50), 0, math.radians(150))
    elif v == "court":
        cam_d.type = "PERSP"; cam_d.lens = 24
        look((-14, -20, 16), (6, 14, 9))
    elif v == "gate":
        cam_d.type = "PERSP"; cam_d.lens = 35
        look((14, -72, 9), (0, -30, 11))
    elif v == "kit":
        cam_d.type = "ORTHO"; cam_d.ortho_scale = 100
        look((146 + 90, 30 - 120, 105), (146, 30, 5))
        sun.rotation_euler = (math.radians(45), 0, math.radians(20))
    sc.render.filepath = os.path.join(OUT, "render_%s%s.jpg" % (v, tag))
    bpy.ops.render.render(write_still=True)
    sc.render.resolution_y = res
    print("rendered", v)
