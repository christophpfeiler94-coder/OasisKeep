"""Oasis Keep - Citadel Fortress. Procedural Blender build (bpy).
Units: metres. Z up. The fort's front (gate + ramp) faces -Y.
Creates two collections:
  Kit      - modular pieces A-H (+ gate tower) laid out in a row, origin at base
  Citadel  - the assembled fortress, origin at ground centre of the walled square
"""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

D = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(D, "textures")
OUT = os.path.join(D, "out")
os.makedirs(OUT, exist_ok=True)
random.seed(11)
from contextlib import contextmanager
# The citadel's masonry is stretched upward by VS (walls, bastions, towers, palace blocks). Pieces that must keep
# their proportions (domes, cupolas, finials, merlons, trees, the pool, stairs) are built "rigid": unscaled, only
# lifted so their base sits where it lands in the stretched build. UVs stay in true metres, so courses keep their shape.
VS = float(os.environ.get("OASIS_VS", "2.2"))

bpy.ops.wm.read_factory_settings(use_empty=True)
I = Matrix.Identity(4)

# ------------------------------------------------------------------ materials
KEEP = 11.1      # metres one repeat of the masonry spans, so its blocks are as large as on the level 1 keep
TILE = dict(sandstone=KEEP, sandstone_light=KEEP, brick=KEEP * .8, capstone=13, paving=10, trim=1, dome=3, mosaic=1.6,
            cedar=2, door=1, banner=1, foliage=1.5, stucco=2, stucco_dark=2, sand=10,
            gold=1, dark=1, water=4, soil=2, iron=1, palmleaf=1, palmdry=1, palmbark=2.5)
NORM = {"trim", "door", "banner"}          # builders emit final (0..1) UVs for these
MATDEF = {
    "sandstone": dict(tex="masonry", rough=0.9),
    "sandstone_light": dict(tex="masonry_light", rough=0.9),
    "capstone": dict(tex="sandstone_light", rough=0.9),
    "brick": dict(tex="masonry_light", rough=0.9),
    "paving": dict(tex="paving", rough=0.85),
    "trim": dict(tex="trim_band", rough=0.8),
    "dome": dict(tex="dome_tile", rough=0.22),
    "mosaic": dict(tex="mosaic", rough=0.35),
    "cedar": dict(tex="cedar", rough=0.75),
    "door": dict(tex="door", rough=0.7),
    "banner": dict(tex="banner", rough=0.9, double=True),
    "foliage": dict(tex="foliage", rough=0.8),
    "palmleaf": dict(tex="palmleaf", rough=0.7),
    "palmdry": dict(tex="palmdry", rough=0.9),
    "palmbark": dict(tex="palmbark", rough=0.95),
    "stucco": dict(tex="stucco", rough=0.85),
    "stucco_dark": dict(tex="stucco_dark", rough=0.95),
    "sand": dict(tex="sand", rough=1.0),
    "gold": dict(color=(0.86, 0.62, 0.22), rough=0.35, metal=0.0),
    "dark": dict(color=(0.045, 0.032, 0.024), rough=1.0),
    "water": dict(color=(0.06, 0.36, 0.40), rough=0.04),
    "soil": dict(color=(0.20, 0.13, 0.08), rough=1.0),
    "iron": dict(color=(0.08, 0.07, 0.06), rough=0.5, metal=0.8),
}
MAT = {}


def make_mat(name, d):
    m = bpy.data.materials.new("OK_" + name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    if b is None:
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        b = nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(b.outputs[0], out.inputs[0])
    b.inputs["Roughness"].default_value = d.get("rough", 0.8)
    b.inputs["Metallic"].default_value = d.get("metal", 0.0)
    if "tex" in d:
        it = nt.nodes.new("ShaderNodeTexImage")
        it.image = bpy.data.images.load(os.path.join(TEX, d["tex"] + ".png"), check_existing=True)
        it.location = (-500, 250)
        nt.links.new(it.outputs["Color"], b.inputs["Base Color"])
        npath = os.path.join(TEX, d["tex"] + "_nrm.png")
        if os.path.exists(npath):
            nt_ = nt.nodes.new("ShaderNodeTexImage")
            nt_.image = bpy.data.images.load(npath, check_existing=True)
            nt_.image.colorspace_settings.name = "Non-Color"
            nt_.location = (-700, -150)
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.location = (-350, -150)
            nt.links.new(nt_.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    else:
        b.inputs["Base Color"].default_value = (*d["color"], 1.0)
    m.use_backface_culling = not d.get("double", False)
    return m


for k, v in MATDEF.items():
    MAT[k] = make_mat(k, v)

# ------------------------------------------------------------------ geometry helpers


def newell(pts):
    n = Vector((0, 0, 0))
    for i in range(len(pts)):
        a = pts[i]; b = pts[(i + 1) % len(pts)]
        n.x += (a.y - b.y) * (a.z + b.z)
        n.y += (a.z - b.z) * (a.x + b.x)
        n.z += (a.x - b.x) * (a.y + b.y)
    return n


def boxuv(pts):
    n = newell(pts)
    ax = max(range(3), key=lambda i: abs(n[i]))
    if ax == 2:
        return [(p.x, p.y) for p in pts]
    if ax == 0:
        s = 1 if n.x > 0 else -1
        return [(p.y * s, p.z) for p in pts]
    s = -1 if n.y > 0 else 1
    return [(p.x * s, p.z) for p in pts]


class MB:
    """Collects polygons (unshared verts, per-loop UV, material per face)."""

    def __init__(self, S=None):
        self.v, self.f, self.uv, self.m = [], [], [], []
        self.facing = {}                     # face number -> a direction per corner, for shapes that know their own roundness (tools/bake-building.py SMOOTH)
        self.S = VS if S is None else S      # vertical stretch of this piece
        self.anchor = None                   # set: rigid mode, the base height it is lifted from

    def zmap(self, p):
        if self.anchor is None:
            return Vector((p.x, p.y, p.z * self.S))
        return Vector((p.x, p.y, p.z + self.anchor * (self.S - 1)))

    def face(self, pts, mat, uvs=None):
        pts = [self.zmap(Vector(p)) for p in pts]
        if len(pts) < 3 or newell(pts).length < 1e-9:
            return
        if uvs is None:
            uvs = boxuv(pts)
        elif mat not in NORM and self.anchor is None and self.S != 1:
            uvs = [(u, v * self.S) for u, v in uvs]   # metre UVs that follow height stretch with it
        b = len(self.v)
        self.v.extend(pts)
        self.f.append(list(range(b, b + len(pts))))
        self.uv.append(list(uvs))
        self.m.append(mat)

    def face_o(self, pts, mat, want, uvs=None):
        """Face oriented so its normal points along `want`."""
        pts = [Vector(p) for p in pts]
        if newell(pts).dot(Vector(want)) < 0:
            pts = pts[::-1]
            if uvs is not None:
                uvs = list(uvs)[::-1]
        self.face(pts, mat, uvs)

    def build(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in self.v], [], self.f)
        mats = sorted(set(self.m))
        for mn in mats:
            me.materials.append(MAT[mn])
        uvl = me.uv_layers.new(name="UVMap")
        for i, p in enumerate(me.polygons):
            t = TILE[self.m[i]]
            for li, uv in zip(p.loop_indices, self.uv[i]):
                uvl.data[li].uv = (uv[0] / t, uv[1] / t)
            p.material_index = mats.index(self.m[i])
        if self.facing:
            at = me.attributes.new('facing', 'FLOAT_VECTOR', 'CORNER')
            for i, ns in self.facing.items():
                for li, n in zip(me.polygons[i].loop_indices, ns):
                    at.data[li].vector = n
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0015)
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = True
        try:
            me.set_sharp_from_angle(angle=math.radians(38))
        except Exception:
            pass
        me.validate()
        return me


@contextmanager
def rigid(mb, anchor):
    """Build unstretched, lifted from `anchor` (an outer rigid block keeps its own anchor)."""
    old = mb.anchor
    if old is None:
        mb.anchor = anchor
    try:
        yield
    finally:
        mb.anchor = old


def rotz(deg):
    return Matrix.Rotation(math.radians(deg), 4, "Z")


def T(x, y, z):
    return Matrix.Translation((x, y, z))


def box(mb, x0, x1, y0, y1, z0, z1, mat, M=I, top=None, bottom=False, sides=None):
    c = lambda x, y, z: M @ Vector((x, y, z))
    R = M.to_3x3()
    s = sides or mat
    faces = [
        ([c(x0, y0, z0), c(x0, y1, z0), c(x0, y1, z1), c(x0, y0, z1)], (-1, 0, 0), s),
        ([c(x1, y0, z0), c(x1, y1, z0), c(x1, y1, z1), c(x1, y0, z1)], (1, 0, 0), s),
        ([c(x0, y0, z0), c(x1, y0, z0), c(x1, y0, z1), c(x0, y0, z1)], (0, -1, 0), mat),
        ([c(x0, y1, z0), c(x1, y1, z0), c(x1, y1, z1), c(x0, y1, z1)], (0, 1, 0), s),
        ([c(x0, y0, z1), c(x1, y0, z1), c(x1, y1, z1), c(x0, y1, z1)], (0, 0, 1), top or mat),
    ]
    if bottom:
        faces.append(([c(x0, y0, z0), c(x1, y0, z0), c(x1, y1, z0), c(x0, y1, z0)], (0, 0, -1), mat))
    for pts, n, m in faces:
        uvs = None
        if m in NORM:
            nn = R @ Vector(n)
            raw = boxuv(pts)
            if abs(nn.z) < 0.5:
                zs = [p.z for p in pts]
                lo, hi = min(zs), max(zs)
                uvs = [(u / 4, (p.z - lo) / max(hi - lo, 1e-6)) for (u, _), p in zip(raw, pts)]
            else:
                uvs = [(u / 4, 0.04) for (u, _) in raw]
        mb.face_o(pts, m, R @ Vector(n), uvs)


def cumlen(prof):
    L = [0.0]
    for i in range(1, len(prof)):
        L.append(L[-1] + math.dist(prof[i - 1], prof[i]))
    return L


def lathe(mb, prof, mats, segs=48, M=I, a0=0.0, a1=2 * math.pi):
    """Revolve profile [(r,z)...] around Z. Profile goes 'up the outside' for outward normals."""
    L = cumlen(prof)
    for j in range(segs):
        t0 = a0 + (a1 - a0) * j / segs
        t1 = a0 + (a1 - a0) * (j + 1) / segs
        for i in range(len(prof) - 1):
            (r0, z0), (r1, z1) = prof[i], prof[i + 1]
            mat = mats[i] if isinstance(mats, (list, tuple)) else mats
            P = lambda r, t, z: M @ Vector((r * math.cos(t), r * math.sin(t), z))
            pts = [P(r0, t0, z0), P(r0, t1, z0), P(r1, t1, z1), P(r1, t0, z1)]
            if mat in NORM:
                rm = (r0 + r1) * 0.5
                uvs = [(t0 * rm / 4, 0), (t1 * rm / 4, 0), (t1 * rm / 4, 1), (t0 * rm / 4, 1)]
            else:
                rm = (r0 + r1) * 0.5           # one circumference scale per band: no shear on battered towers
                uvs = [(t0 * rm, L[i]), (t1 * rm, L[i]), (t1 * rm, L[i + 1]), (t0 * rm, L[i + 1])]
            if r0 < 1e-6:
                pts, uvs = [pts[0], pts[2], pts[3]], [uvs[0], uvs[2], uvs[3]]
            elif r1 < 1e-6:
                pts, uvs = pts[:3], uvs[:3]
            n = newell(pts)
            if n.length > 0 and abs(n.normalized().z) > 0.85 and mat not in NORM:
                uvs = None
            mb.face(pts, mat, uvs)


def shoelace(prof):
    return sum(prof[i][0] * prof[(i + 1) % len(prof)][1] - prof[(i + 1) % len(prof)][0] * prof[i][1]
               for i in range(len(prof))) * 0.5


def sweep_x(mb, prof, mats, x0, x1, M=I, closed=False, caps=None):
    """Extrude profile [(y,z)...] along X from x0 to x1. Open profiles run clockwise in (y,z)
    (outer side = -y first). Closed profiles are auto-wound clockwise."""
    prof = list(prof)
    if closed:
        if shoelace(prof) > 0:
            prof = prof[::-1]
            if isinstance(mats, (list, tuple)):
                mats = list(mats)[::-1]
        prof = prof + [prof[0]]
    L = cumlen(prof)
    P = lambda x, y, z: M @ Vector((x, y, z))
    for i in range(len(prof) - 1):
        (y0, z0), (y1, z1) = prof[i], prof[i + 1]
        mat = mats[i] if isinstance(mats, (list, tuple)) else mats
        pts = [P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z1), P(x0, y1, z1)]
        if mat in NORM:
            uvs = [(x0 / 4, 0), (x1 / 4, 0), (x1 / 4, 1), (x0 / 4, 1)]
        else:
            uvs = [(x0, L[i]), (x1, L[i]), (x1, L[i + 1]), (x0, L[i + 1])]
        n = newell(pts)
        if n.length > 0 and abs(n.normalized().z) > 0.85 and mat not in NORM:
            uvs = None
        mb.face(pts, mat, uvs)
    if caps:
        R = M.to_3x3()
        poly = prof[:-1] if closed else prof
        mb.face_o([P(x0, y, z) for y, z in poly], caps, R @ Vector((-1, 0, 0)))
        mb.face_o([P(x1, y, z) for y, z in poly], caps, R @ Vector((1, 0, 0)))


def arch_pts(a, spring, n=12, k=1.3):
    """Persian pointed arch from right springing (a,spring) over apex to (-a,spring)."""
    R = k * a
    xc = a - R
    th = math.acos(-xc / R)
    right = [(xc + R * math.cos(th * i / n), spring + R * math.sin(th * i / n)) for i in range(n + 1)]
    right[-1] = (0.0, right[-1][1])
    left = [(-x, z) for (x, z) in reversed(right[:-1])]
    return right + left


def resample(poly, fracs):
    L = cumlen(poly)
    tot = L[-1]
    out = []
    for f in fracs:
        d = f * tot
        for i in range(len(poly) - 1):
            if d <= L[i + 1] + 1e-9:
                t = (d - L[i]) / max(L[i + 1] - L[i], 1e-9)
                out.append((poly[i][0] + (poly[i + 1][0] - poly[i][0]) * t,
                            poly[i][1] + (poly[i + 1][1] - poly[i][1]) * t))
                break
    return out


def arch_panel(mb, w, h, a, spring, t, M=I, front="mosaic", reveal="stucco", back="sandstone",
               sides="sandstone", sill=0.0, fill=None, k=1.3, n=12, back_face=True, top=True):
    """Panel in local XZ (front face at y=0 facing -y, thickness to +y) with a pointed-arch opening."""
    inner = [(a, sill)] + arch_pts(a, spring, n, k) + [(-a, sill)]
    L = cumlen(inner)
    fr = [l / L[-1] for l in L]
    outer = resample([(w / 2, sill), (w / 2, h), (-w / 2, h), (-w / 2, sill)], fr)
    P = lambda x, z, y: M @ Vector((x, y, z))
    R = M.to_3x3()
    fwd, bwd = R @ Vector((0, -1, 0)), R @ Vector((0, 1, 0))
    cx, cz = 0.0, (sill + spring) * 0.5
    for i in range(len(inner) - 1):
        q = [inner[i], outer[i], outer[i + 1], inner[i + 1]]
        mb.face_o([P(x, z, 0) for x, z in q], front, fwd, [(x, z) for x, z in q])
        if back_face:
            mb.face_o([P(x, z, t) for x, z in q], back, bwd, [(x, z) for x, z in q])
        (x0, z0), (x1, z1) = inner[i], inner[i + 1]
        mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        want = R @ Vector((cx - mx, 0, cz - mz))
        mb.face_o([P(x0, z0, 0), P(x1, z1, 0), P(x1, z1, t), P(x0, z0, t)], reveal, want)
    if sill > 0:
        mb.face_o([P(-w / 2, 0, 0), P(w / 2, 0, 0), P(w / 2, sill, 0), P(-w / 2, sill, 0)], front, fwd,
                  [(-w / 2, 0), (w / 2, 0), (w / 2, sill), (-w / 2, sill)])
        if back_face:
            mb.face_o([P(-w / 2, 0, t), P(w / 2, 0, t), P(w / 2, sill, t), P(-w / 2, sill, t)], back, bwd)
        mb.face_o([P(-a, sill, 0), P(a, sill, 0), P(a, sill, t), P(-a, sill, t)], reveal, R @ Vector((0, 0, 1)))
    mb.face_o([P(w / 2, 0, 0), P(w / 2, h, 0), P(w / 2, h, t), P(w / 2, 0, t)], sides, R @ Vector((1, 0, 0)))
    mb.face_o([P(-w / 2, 0, 0), P(-w / 2, h, 0), P(-w / 2, h, t), P(-w / 2, 0, t)], sides, R @ Vector((-1, 0, 0)))
    if top:
        mb.face_o([P(-w / 2, h, 0), P(w / 2, h, 0), P(w / 2, h, t), P(-w / 2, h, t)], sides, R @ Vector((0, 0, 1)))
    if fill:
        poly = inner
        mb.face_o([P(x, z, t - 0.01) for x, z in poly], fill, fwd)


def arcade(mb, w, h, nb, a, spring, t, M=I, **kw):
    bw = w / nb
    for i in range(nb):
        cx = -w / 2 + bw * (i + 0.5)
        arch_panel(mb, bw, h, a, spring, t, M @ T(cx, 0, 0), **kw)


def arch_decal(mb, a, spring, sill, M, mat="dark", n=8, k=1.3):
    """Flat arch-shaped polygon in local XZ facing -y (window / niche)."""
    poly = [(a, sill)] + arch_pts(a, spring, n, k) + [(-a, sill)]
    R = M.to_3x3()
    if mat in NORM:
        top = max(z for _, z in poly)
        uvs = [((x + a) / (2 * a), (z - sill) / (top - sill)) for x, z in poly]
    else:
        uvs = [(x, z) for x, z in poly]
    mb.face_o([M @ Vector((x, 0, z)) for x, z in poly], mat, R @ Vector((0, -1, 0)), uvs)


def merlon_row(mb, x0, x1, y0, y1, z0, h, M=I, spacing=2.0, w=1.0, skip=None, mat="sandstone"):
    n = int((x1 - x0) // spacing)
    off = x0 + ((x1 - x0) - (n - 1) * spacing) / 2 if n > 0 else x0
    for i in range(n):
        x = off + i * spacing
        if skip and any(lo <= x <= hi for lo, hi in skip):
            continue
        with rigid(mb, z0):
            box(mb, x - w / 2, x + w / 2, y0, y1, z0, z0 + h, mat, M)


def merlon_ring(mb, r, z0, h, M=I, spacing=2.0, w=1.0, d=0.6, mat="sandstone", phase=0.0):
    n = max(6, int(round(2 * math.pi * r / spacing)))
    for i in range(n):
        ang = 360.0 * i / n + phase
        with rigid(mb, z0):
            box(mb, -w / 2, w / 2, -d / 2, d / 2, z0, z0 + h, mat, M @ rotz(ang) @ T(0, r, 0))


def finial(mb, z, M=I, s=1.0):
    prof = [(0, z), (0.22 * s, z + 0.05 * s), (0.12 * s, z + 0.22 * s), (0.27 * s, z + 0.42 * s),
            (0.27 * s, z + 0.5 * s), (0.11 * s, z + 0.68 * s), (0.05 * s, z + 1.05 * s), (0, z + 1.3 * s)]
    with rigid(mb, z):
        lathe(mb, prof, "gold", 16, M)


def slit(mb, M):
    """Arrow slit decal: local XZ, centred, facing -y."""
    mb.face_o([M @ Vector(p) for p in [(-0.12, 0, 0), (0.12, 0, 0), (0.12, 0, 1.4), (-0.12, 0, 1.4)]],
              "dark", M.to_3x3() @ Vector((0, -1, 0)))


# ------------------------------------------------------------------ modules
WALL_PROF = [(-3.5, 0), (-0.95, 12.3), (-1.12, 12.33), (-1.12, 12.97), (-0.85, 13.0), (-0.85, 14.0),
             (-0.25, 14.0), (-0.25, 13.0), (2.5, 13.0), (2.5, 0)]
WALL_MATS = ["sandstone", "sandstone", "trim", "sandstone", "sandstone", "sandstone", "sandstone",
             "paving", "sandstone"]
BATTER = math.atan2(3.5 - 0.95, 12.3)   # ~11.7 deg, matches the sheet's +12 deg


def wall_y(z):
    return -3.5 + (3.5 - 0.95) * z / 12.3


def build_wall(L, buttresses=(), merlon_skip=None, slit_skip=None, caps=True):
    """C. Curtain wall segment centred on x=0, outer face toward -y."""
    mb = MB()
    sweep_x(mb, WALL_PROF, WALL_MATS, -L / 2, L / 2, caps="sandstone" if caps else None)
    merlon_row(mb, -L / 2, L / 2, -0.85, -0.25, 14.0, 1.4, skip=merlon_skip)
    for bx in buttresses:
        sweep_x(mb, [(-0.9, 0), (-5.0, 0), (-1.75, 10.6), (-1.0, 11.6)],
                "sandstone", bx - 1.2, bx + 1.2, closed=True, caps="sandstone")
    # arrow slits on the battered face
    x = -L / 2 + 2.0
    while x < L / 2 - 1.5:
        if not (slit_skip and any(lo <= x <= hi for lo, hi in slit_skip)) and \
                not any(abs(x - b) < 2.0 for b in buttresses):
            z = 8.6
            M = T(x, wall_y(z + 0.7) - 0.03, z) @ Matrix.Rotation(-BATTER, 4, "X")
            slit(mb, M)
        x += 3.6
    return mb


def build_bastion():
    """B. Corner bastion tower (battered round), r 8.5 -> 6.4, parapet to 14, merlons to 15.4."""
    mb = MB()
    prof = [(8.5, 0), (6.5, 12.3), (6.68, 12.33), (6.68, 12.97), (6.4, 13.0), (6.4, 14.0),
            (5.8, 14.0), (5.8, 13.0), (0, 13.0)]
    mats = ["sandstone", "sandstone", "trim", "sandstone", "sandstone", "sandstone", "sandstone", "paving"]
    lathe(mb, prof, mats, 56)
    merlon_ring(mb, 6.1, 14.0, 1.4)
    bat = math.atan2(8.5 - 6.5, 12.3)
    for row, z in enumerate((4.6, 8.8)):
        for i in range(10):
            ang = 36 * i + 18 * row
            r = 8.5 - (8.5 - 6.5) * (z + 0.7) / 12.3 + 0.03
            M = rotz(ang) @ T(0, -r, z) @ Matrix.Rotation(-bat, 4, "X")
            slit(mb, M)
    return mb


def build_gate_tower():
    """Tall flanking tower beside the gate with an open belvedere and cupola (~24 m)."""
    mb = MB()
    rr = lambda z: 4.0 - 0.042 * z
    prof, mats = [(rr(0), 0)], []
    for z0, z1 in ((6.0, 6.5), (11.5, 12.0), (15.8, 16.5)):
        prof += [(rr(z0), z0), (rr(z0) + 0.12, z0 + 0.02), (rr(z1) + 0.12, z1 - 0.02), (rr(z1), z1)]
        mats += ["sandstone", "sandstone", "trim", "sandstone"]
    prof += [(rr(18.8), 18.8), (3.55, 18.9), (3.55, 19.3), (2.0, 19.3)]
    mats += ["sandstone", "stucco", "stucco", "paving"]
    lathe(mb, prof, mats, 40)
    # belvedere: core + columns (rigid: the cupola keeps its proportions on the stretched shaft)
    bel = rigid(mb, 19.3); bel.__enter__()
    lathe(mb, [(2.0, 19.3), (2.0, 21.1)], "stucco_dark", 16)
    for i in range(8):
        ang = 2 * math.pi * i / 8 + math.pi / 8
        M = T(2.75 * math.cos(ang), 2.75 * math.sin(ang), 0)
        lathe(mb, [(0.26, 19.3), (0.26, 19.5), (0.17, 19.55), (0.17, 20.85), (0.26, 20.95), (0.26, 21.1)],
              "stucco", 10, M)
    lathe(mb, [(2.0, 21.1), (3.1, 21.1), (3.1, 21.6), (2.85, 21.65)], "stucco", 40)
    dome = [(2.85 * math.cos(p), 21.65 + 2.0 * math.sin(p)) for p in [i * math.pi / 2 / 10 for i in range(11)]]
    dome[-1] = (0, dome[-1][1])
    lathe(mb, dome, "capstone", 40)
    finial(mb, 23.6)
    bel.__exit__(None, None, None)
    # small arched windows in the upper shaft
    for i in range(6):
        ang = 60 * i + 30
        r = rr(17.0) + 0.03
        arch_decal(mb, 0.38, 17.6, 16.7, rotz(ang) @ T(0, -r, 0))
    return mb


def build_gatehouse():
    """A. Main gatehouse. Local z=0 is the gate threshold; front (pishtaq) at y=-7, back at y=0."""
    mb = MB()
    box(mb, -6, 6, -5.8, 0, 0, 11.0, "sandstone", top="paving")
    # pishtaq panel with mosaic and pointed arch opening (5.5 x ~7.2 m)
    a, spring, k = 2.75, 3.8, 1.3
    M = T(0, -7.0, 0)
    arch_panel(mb, 8.4, 9.8, a, spring, 1.2, M, front="mosaic", reveal="stucco", back="sandstone",
               sides="sandstone_light", k=k, n=14, back_face=False)
    # raised frame around the panel
    for x0, x1, z0, z1 in ((-4.2, -3.8, 0, 9.4), (3.8, 4.2, 0, 9.4), (-4.2, 4.2, 9.4, 9.8), (-3.2, 3.2, 8.15, 8.45)):
        box(mb, x0, x1, -7.12, -7.0, z0, z1, "sandstone_light")
    # inner arch frame (stucco reveal ring slightly proud)
    # gate door: two-leaf cedar with iron straps, mapped across the arch
    arch_decal(mb, a, spring, 0.0, T(0, -5.81, 0), mat="door", n=14, k=k)
    # banners either side of the arch
    for sx in (-1, 1):
        cx = sx * 3.38
        hw = 0.5
        z0, z1 = 2.2, 7.0
        zm = z0 + 1.15                      # pennant: straight sides down to zm, then cut to a point at z0
        nseg = 5
        for j in range(nseg):
            f0, f1 = j / nseg, (j + 1) / nseg
            za, zb = z1 - (z1 - zm) * f0, z1 - (z1 - zm) * f1
            bulge = lambda z: -0.06 * math.sin(math.pi * (z1 - z) / (z1 - z0))
            va, vb = 0.016 + 0.984 * (za - z0) / (z1 - z0), 0.016 + 0.984 * (zb - z0) / (z1 - z0)
            p = [(cx - hw, -7.16 + bulge(za), za), (cx + hw, -7.16 + bulge(za), za),
                 (cx + hw, -7.16 + bulge(zb), zb), (cx - hw, -7.16 + bulge(zb), zb)]
            mb.face_o(p, "banner", (0, -1, 0), [(0, va), (1, va), (1, vb), (0, vb)])
        vm = 0.016 + 0.984 * (zm - z0) / (z1 - z0)
        mb.face_o([(cx - hw, -7.16 + bulge(zm), zm), (cx + hw, -7.16 + bulge(zm), zm), (cx, -7.16, z0)], "banner",
                  (0, -1, 0), [(0, vm), (1, vm), (0.5, 0.016)])
        box(mb, cx - hw - 0.12, cx + hw + 0.12, -7.24, -7.14, z1, z1 + 0.08, "gold")
        lathe(mb, [(0, z1 - 0.06), (0.07, z1 + 0.04), (0, z1 + 0.14)], "gold", 8, T(cx - hw - 0.14, -7.19, 0))
        lathe(mb, [(0, z1 - 0.06), (0.07, z1 + 0.04), (0, z1 + 0.14)], "gold", 8, T(cx + hw + 0.14, -7.19, 0))
    return mb


def build_loggia():
    """E. Upper loggia gallery (cedar posts, stucco balustrade, timber roof). Base z=0, back at y=0."""
    mb = MB(S=min(VS, 1.5))
    box(mb, -4.6, 4.6, -6.6, -0.4, 0, 0.25, "stucco", top="paving")
    box(mb, -4.6, 4.6, -1.0, -0.4, 0.25, 3.6, "brick")
    for x in (-2.8, 0, 2.8):
        arch_decal(mb, 0.75, 1.9, 0.25, T(x, -1.01, 0), mat="stucco_dark")
    xs = [-4.25, -2.13, 0, 2.13, 4.25]
    for y in (-6.2,):
        for x in xs:
            lathe(mb, [(0.3, 0.25), (0.3, 0.55), (0.17, 0.6)], "stucco", 12, T(x, y, 0))
            lathe(mb, [(0.17, 0.6), (0.15, 2.9), (0.17, 3.0), (0.32, 3.3), (0.32, 3.3)], "cedar", 12, T(x, y, 0))
    for x in (-4.25, 4.25):
        for y in (-4.2, -2.2):
            lathe(mb, [(0.15, 0.25), (0.14, 3.3)], "cedar", 10, T(x, y, 0))
    box(mb, -4.75, 4.75, -6.45, -5.95, 3.3, 3.7, "cedar")
    for x in (-4.5, 4.5):
        box(mb, x - 0.2, x + 0.2, -6.45, -0.4, 3.3, 3.7, "cedar")
    for i in range(10):
        x = -4.3 + i * 0.955
        box(mb, x - 0.09, x + 0.09, -6.9, -0.4, 3.7, 3.85, "cedar")       # joists / rafters
    box(mb, -5.2, 5.2, -7.0, -0.2, 3.85, 4.1, "cedar", bottom=True)
    box(mb, -5.25, 5.25, -7.05, -6.9, 3.8, 4.15, "trim")                  # fascia
    # balustrade between front posts
    for i in range(len(xs) - 1):
        x0, x1 = xs[i] + 0.2, xs[i + 1] - 0.2
        box(mb, x0, x1, -6.3, -6.1, 0.25, 0.95, "stucco")
        box(mb, x0 - 0.05, x1 + 0.05, -6.36, -6.04, 0.95, 1.05, "cedar")
    return mb


GAME = os.environ.get("OASIS_GAME") == "1"   # game bake: a shorter, steeper flight so the stair foot clears the campfire


def build_ramp():
    """F. Entry ramp & stairs, up to the gate threshold (the courtyard level, 4.2 m x VS); top landing ends at y=0,
    steps run toward -y. Built unstretched (true step heights). Game: steeper and shorter, so its foot stays clear of
    the campfire, which moves out in front when the keep is upgraded (research.js)."""
    top = 4.2 * VS
    nst, run, land = (30, 0.46, 1.5) if GAME else (40, 0.55, 2.0)
    rise = top / nst
    yend = -land - nst * run
    mb = MB(S=1.0)
    box(mb, -3.5, 3.5, -land, 0, 0, top, "sandstone", top="paving")
    for k in range(nst):
        ytop = -land - k * run
        z = top - (k + 1) * rise
        box(mb, -3.5, 3.5, ytop - run, ytop, 0, z, "sandstone", top="paving")
    for sx in (-1, 1):
        x0, x1 = (3.5, 4.2) if sx > 0 else (-4.2, -3.5)
        prof = [(0.0, 0), (0.0, top + 1.1), (land, top + 1.1), (-yend - 0.7, 1.25), (-yend, 1.25), (-yend, 0)]
        sweep_x(mb, [(-u, z) for u, z in prof], "sandstone", x0, x1, closed=True, caps="sandstone")
        box(mb, x0 - 0.06, x1 + 0.06, yend, yend + 0.75, 1.25, 1.4, "sandstone_light")   # coping at the foot
        for yy in (-land + 0.5, -0.5):
            box(mb, x0, x1, yy - 0.3, yy + 0.3, top + 1.1, top + 2.0, "sandstone")
        box(mb, x0 - 0.15, x1 + 0.15, yend - 0.15, yend + 0.75, 0, 1.9, "sandstone_light")  # end post
    return mb


def build_pavilion():
    """D. Inner domed pavilion: arcaded 8x8 base, drum, turquoise dome, gold finial (~13 m)."""
    mb = MB()
    s = 4.0
    lathe(mb, [(2.9 * math.sqrt(2), 0), (2.9 * math.sqrt(2), 5.0)], "stucco_dark", 4, a0=math.pi / 4,
          a1=math.pi / 4 + 2 * math.pi)
    for ang in (0, 90, 180, 270):
        M = rotz(ang) @ T(0, -s, 0)
        arcade(mb, 2 * s, 5.0, 3, 0.82, 2.7, 0.6, M, front="sandstone_light", reveal="stucco",
               back="stucco_dark", sides="sandstone_light", k=1.3)
    sq = lambda h: h * math.sqrt(2)
    lathe(mb, [(sq(2.9), 5.0), (sq(4.25), 5.0), (sq(4.25), 5.15), (sq(4.3), 5.18), (sq(4.3), 5.6),
               (sq(4.0), 5.62), (sq(4.0), 5.8), (0, 5.8)],
          ["stucco_dark", "stucco", "stucco", "trim", "stucco", "stucco", "paving"], 4, a0=math.pi / 4,
          a1=math.pi / 4 + 2 * math.pi)
    # octagonal drum
    oc = lambda r: r / math.cos(math.pi / 8)
    lathe(mb, [(oc(3.15), 5.8), (oc(3.15), 7.0), (oc(3.25), 7.02), (oc(3.25), 7.4), (0, 7.42)],
          ["sandstone_light", "sandstone_light", "trim", "sandstone_light"], 8, a0=math.pi / 8,
          a1=math.pi / 8 + 2 * math.pi)
    for i in range(8):
        arch_decal(mb, 0.35, 6.55, 6.0, rotz(45 * i) @ T(0, -3.16, 0))
    dome = [(3.05, 7.42), (3.3, 7.8), (3.38, 8.3), (3.3, 8.9), (3.05, 9.6), (2.6, 10.3), (1.95, 10.9),
            (1.15, 11.4), (0.5, 11.72), (0, 11.82)]
    with rigid(mb, 7.42):                 # the dome keeps its shape on the taller drum
        lathe(mb, dome, "dome", 48)
        finial(mb, 11.78, s=1.1)
    return mb


def build_turret():
    """G. Corner cupola turret (~8.5 m)."""
    mb = MB()
    prof = [(1.5, 0), (1.38, 2.4), (1.46, 2.42), (1.46, 2.78), (1.36, 2.8), (1.3, 5.0), (1.55, 5.05),
            (1.55, 5.25), (0.75, 5.25)]
    lathe(mb, prof, ["sandstone", "sandstone", "trim", "sandstone", "sandstone", "stucco", "stucco", "paving"], 28)
    with rigid(mb, 5.25):                 # open cupola keeps its proportions on the stretched shaft
        lathe(mb, [(0.75, 5.25), (0.75, 6.45)], "stucco_dark", 12)
        for i in range(6):
            ang = 2 * math.pi * i / 6
            lathe(mb, [(0.1, 5.25), (0.1, 6.45)], "stucco", 8, T(1.12 * math.cos(ang), 1.12 * math.sin(ang), 0))
        lathe(mb, [(0.75, 6.45), (1.5, 6.45), (1.5, 6.7), (1.35, 6.72)], "stucco", 28)
        dome = [(1.35 * math.cos(p), 6.72 + 1.05 * math.sin(p)) for p in [i * math.pi / 2 / 8 for i in range(9)]]
        dome[-1] = (0, dome[-1][1])
        lathe(mb, dome, "capstone", 28)
        finial(mb, 7.72, s=0.6)
    return mb


def build_parapet(L=6.0):
    """H. Modular parapet & merlon section (centred, outer side -y)."""
    mb = MB()
    box(mb, -L / 2, L / 2, -0.3, 0.3, 0, 1.0, "sandstone", bottom=True)
    merlon_row(mb, -L / 2, L / 2, -0.3, 0.3, 1.0, 1.2, spacing=2.0)
    return mb


# ------------------------------------------------------------------ assembly-only pieces
def build_inner():
    """Courtyard platform, rear range (2 storeys), side ranges, upper quarters, wall stairs."""
    mb = MB()
    C = 23.5
    box(mb, -C, C, -C, C, 0, 4.2, "sandstone", top="paving")
    box(mb, -6, 6, -33.0, -26.0, 0, 4.2, "sandstone", top="paving")         # gate podium
    # --- rear range (facade faces -y at y=14)
    box(mb, -17, 17, 15.6, C, 4.2, 10.2, "sandstone_light")
    mb.face_o([(-17, 15.59, 4.2), (17, 15.59, 4.2), (17, 15.59, 7.6), (-17, 15.59, 7.6)], "stucco_dark", (0, -1, 0))
    arcade(mb, 34, 3.4, 10, 1.1, 1.85, 0.6, T(0, 14.0, 4.2), front="sandstone_light",
           reveal="stucco", back="stucco_dark", sides="sandstone_light")
    box(mb, -17, 17, 14.6, 15.6, 7.4, 7.6, "stucco_dark")                      # gallery ceiling
    arcade(mb, 34, 2.6, 10, 0.55, 1.4, 0.6, T(0, 14.0, 7.6), front="brick", reveal="stucco",
           back="sandstone_light", sides="sandstone_light", sill=0.5, fill="dark", top=False)
    box(mb, -17, 17, 14.6, 15.6, 7.6, 10.2, "sandstone_light", top="paving")  # fill behind upper windows
    box(mb, -17.2, 17.2, 13.8, C, 10.2, 10.5, "stucco", top="paving")        # roof slab
    box(mb, -17.2, 17.2, 13.8, 14.0, 9.9, 10.2, "trim")                       # cornice band
    # roof parapet with small merlons (front edge)
    box(mb, -17.2, 17.2, 13.8, 14.25, 10.5, 11.2, "sandstone_light")
    merlon_row(mb, -17.2, 17.2, 13.8, 14.25, 11.2, 0.6, spacing=1.4, w=0.7, mat="sandstone_light",
               skip=[(-4.6, 4.6)])
    # central portal (pishtaq) of the rear range
    arch_panel(mb, 7.0, 8.2, 1.9, 3.3, 0.8, T(0, 13.2, 4.2), front="mosaic", reveal="stucco",
               back="sandstone_light", sides="sandstone_light", fill="stucco_dark", k=1.3, n=12)
    arch_decal(mb, 1.3, 6.0, 4.2, T(0, 13.9, 4.2 - 4.2), mat="door")
    # --- upper quarters on the rear roof (tier 3)
    for sx in (-1, 1):
        cx = sx * 10.25
        box(mb, cx - 4.75, cx + 4.75, 19.7, C, 10.5, 17.0, "brick", top="paving")
        arcade(mb, 9.5, 3.5, 4, 0.75, 1.9, 0.6, T(cx, 18.5, 10.5), front="brick", reveal="stucco",
               back="stucco_dark", sides="brick")
        mb.face_o([(cx - 4.75, 19.69, 10.5), (cx + 4.75, 19.69, 10.5), (cx + 4.75, 19.69, 14.0),
                   (cx - 4.75, 19.69, 14.0)], "stucco_dark", (0, -1, 0))
        box(mb, cx - 4.75, cx + 4.75, 19.1, 19.7, 13.8, 14.0, "stucco_dark")
        box(mb, cx - 4.85, cx + 4.85, 18.4, 18.5, 13.85, 14.15, "trim")
        arcade(mb, 9.5, 3.0, 4, 0.5, 1.6, 0.6, T(cx, 18.5, 14.0), front="brick", reveal="stucco",
               back="brick", sides="brick", sill=0.6, fill="dark", top=False)
        box(mb, cx - 4.75, cx + 4.75, 19.1, 19.7, 14.0, 17.0, "brick")
        box(mb, cx - 4.85, cx + 4.85, 18.4, C, 17.0, 17.3, "trim", top="paving")
        box(mb, cx - 4.85, cx + 4.85, 18.4, 18.7, 17.3, 17.9, "brick")
        merlon_row(mb, cx - 4.85, cx + 4.85, 18.4, 18.7, 17.9, 0.5, spacing=1.2, w=0.6, mat="brick")
    # --- side ranges (facades face the courtyard)
    for sx in (-1, 1):
        R = rotz(90 if sx < 0 else -90)
        ylen, yc = 15.4, 5.7
        # core
        x_in = sx * 19.0
        box(mb, min(sx * C, x_in), max(sx * C, x_in), yc - ylen / 2, yc + ylen / 2, 4.2, 8.4, "sandstone_light")
        xf = sx * 18.99
        mb.face_o([(xf, yc - ylen / 2, 4.2), (xf, yc + ylen / 2, 4.2), (xf, yc + ylen / 2, 8.4),
                   (xf, yc - ylen / 2, 8.4)], "stucco_dark", (-sx, 0, 0))
        arcade(mb, ylen, 4.2, 5, 1.05, 2.5, 0.6, T(sx * 17.2, yc, 4.2) @ R, front="sandstone_light",
               reveal="stucco", back="stucco_dark", sides="sandstone_light")
        box(mb, min(sx * C, sx * 17.0), max(sx * C, sx * 17.0), yc - ylen / 2 - 0.2, yc + ylen / 2 + 0.2,
            8.4, 8.8, "stucco", top="paving")
        box(mb, min(sx * 17.0, sx * 17.35), max(sx * 17.0, sx * 17.35), yc - ylen / 2 - 0.2,
            yc + ylen / 2 + 0.2, 8.8, 9.4, "sandstone_light")
    # --- stairs up to the wall walk (front half of each side wall)
    # (rigid: true step heights from the stretched courtyard up to the stretched wall-walk)
    z0, z1 = 4.2 * VS, 13.0 * VS
    n = int(math.ceil((z1 - z0) / 0.3)); rise, run = (z1 - z0) / n, 18.9 / n
    x0, x1 = sorted((C, C - 2.2))
    with rigid(mb, 0.0):
        for sx in (-1, 1):
            xa, xb = sorted((sx * x0, sx * x1))
            for k in range(n):
                y0 = -21.3 + k * run
                box(mb, xa, xb, y0, y0 + run, z0, z0 + (k + 1) * rise, "sandstone", top="paving")
    # inner face of the front gate
    box(mb, -3.4, 3.4, -C, -C + 0.35, 4.2, 4.2 + 7.0, "sandstone_light")  # frame slab behind decal
    arch_decal(mb, 2.2, 7.4, 4.2, T(0, -C + 0.36, 0) @ rotz(180), mat="door")
    return mb


def build_garden():
    """Courtyard: octagonal pool with fountain, planters (rigid: true heights on the stretched courtyard floor)."""
    mb = MB()
    z = 4.2
    court = rigid(mb, z); court.__enter__()
    oc = 1 / math.cos(math.pi / 8)
    lathe(mb, [(3.0 * oc, z), (3.0 * oc, z + 0.5), (2.55 * oc, z + 0.5), (2.55 * oc, z + 0.3), (0, z + 0.3)],
          ["stucco", "sandstone_light", "stucco", "water"], 8, T(0, -3.0, 0), a0=math.pi / 8,
          a1=math.pi / 8 + 2 * math.pi)
    lathe(mb, [(0.35, z + 0.3), (0.22, z + 1.1), (0.9, z + 1.25), (0.9, z + 1.4), (0.75, z + 1.4),
               (0.7, z + 1.32), (0, z + 1.32)], ["stucco", "stucco", "stucco", "stucco", "stucco", "water"],
          20, T(0, -3.0, 0))
    finial(mb, z + 1.3, T(0, -3.0, 0), s=0.5)
    # water channels (chahar bagh) toward the planters
    for (x0, x1, y0, y1) in ((-0.5, 0.5, -16, -6.2), (-0.5, 0.5, 0.2, 12.5), (-16, -3.2, -3.5, -2.5),
                             (3.2, 16, -3.5, -2.5)):
        box(mb, x0 - 0.25, x1 + 0.25, y0, y1, z, z + 0.12, "sandstone_light")
        box(mb, x0, x1, y0, y1, z + 0.12, z + 0.13, "water")
    for (x, y) in ((-8, -12), (8, -12), (-8, 6), (8, 6)):
        box(mb, x - 2.2, x + 2.2, y - 2.2, y + 2.2, z, z + 0.55, "stucco", top="sandstone_light")
        box(mb, x - 1.9, x + 1.9, y - 1.9, y + 1.9, z + 0.55, z + 0.58, "soil")
    court.__exit__(None, None, None)
    with rigid(mb, 10.5):                  # roof planters on the rear range
        for (x, y) in ((-11, 16.0), (11, 16.0)):
            box(mb, x - 1.0, x + 1.0, y - 0.9, y + 0.9, 10.5, 11.0, "stucco", top="soil")
    return mb


def _ico():
    t = (1 + 5 ** 0.5) / 2
    V = [Vector(v).normalized() for v in [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t),
                                          (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]]
    F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
         (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    cache = {}
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in cache:
            V.append(((V[a] + V[b]) / 2).normalized()); cache[k] = len(V) - 1
        return cache[k]
    F2 = []
    for a, b_, c in F:
        ab, bc, ca = mid(a, b_), mid(b_, c), mid(c, a)
        F2 += [(a, ab, ca), (b_, bc, ab), (c, ca, bc), (ab, bc, ca)]
    return V, F2


ICO_V, ICO_F = _ico()
ICO0_F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
          (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]


def clump(mb, centre, radii, mat, jitter=0.22, flat=0.0, fine=True):
    """A lumpy foliage blob (icosahedron: 80 tris fine, 20 coarse) with per-vertex jitter."""
    with rigid(mb, centre[2]):
        _clump(mb, centre, radii, mat, jitter, flat, fine)


def _clump(mb, centre, radii, mat, jitter, flat, fine):
    pts = []
    verts = ICO_V if fine else ICO_V[:12]
    for v in verts:
        n = 1 + random.uniform(-jitter, jitter)
        z = v.z * (1 - flat) if v.z < 0 else v.z
        pts.append(Vector((centre[0] + v.x * radii[0] * n, centre[1] + v.y * radii[1] * n, centre[2] + z * radii[2] * n)))
    for a, b_, c in (ICO_F if fine else ICO0_F):
        mb.face([pts[a], pts[b_], pts[c]], mat)


def cypress(mb, x, y, z, h=8.0, r=1.0, anchor=None):
    """Mediterranean cypress: slim trunk inside a flame-shaped column of foliage clumps."""
    with rigid(mb, z if anchor is None else anchor):
        _cypress(mb, x, y, z, h, r)


def _cypress(mb, x, y, z, h, r):
    lathe(mb, [(0.16, z), (0.12, z + h * 0.5)], "palmbark", 7, T(x, y, 0))
    n = int(70 + h * 7)
    for i in range(n):
        f = (i + random.random()) / n                      # 0 bottom .. 1 top
        zz = z + 0.45 + f * (h - 0.7)
        env = r * (math.sin(math.pi * min(1.0, 0.16 + f * 0.92)) ** 0.7) * (1.0 - 0.6 * f)
        ang = random.uniform(0, 2 * math.pi)
        rr = env * random.uniform(0.35, 0.8)
        cr = max(0.12, env * random.uniform(0.28, 0.42))
        clump(mb, (x + rr * math.cos(ang), y + rr * math.sin(ang), zz), (cr, cr, cr * random.uniform(1.4, 2.0)),
              "foliage", 0.3, fine=False)
    # inner core so no gaps show through
    lathe(mb, [(0, z + 0.5), (r * 0.45, z + h * 0.2), (r * 0.42, z + h * 0.55), (r * 0.15, z + h * 0.88), (0, z + h * 0.95)],
          "foliage", 8, T(x, y, 0))
    clump(mb, (x, y, z + h - 0.25), (0.18, 0.18, 0.45), "foliage", 0.1)


def bush(mb, x, y, z, r=1.0, anchor=None):
    with rigid(mb, z if anchor is None else anchor):
        _bush(mb, x, y, z, r)


def _bush(mb, x, y, z, r):
    for k in range(random.randint(5, 8)):
        ang = random.uniform(0, 2 * math.pi); d = random.uniform(0, 0.5) * r
        cr = r * random.uniform(0.45, 0.65)
        clump(mb, (x + d * math.cos(ang), y + d * math.sin(ang), z + cr * 0.55 + random.uniform(0, 0.35) * r),
              (cr, cr, cr * 0.8), "foliage", 0.25, flat=0.5)
    for k in range(10):
        ang = random.uniform(0, 2 * math.pi); d = random.uniform(0.3, 0.75) * r
        cr = r * random.uniform(0.2, 0.3)
        clump(mb, (x + d * math.cos(ang), y + d * math.sin(ang), z + random.uniform(0.3, 0.9) * r), (cr, cr, cr), "foliage",
              0.3, fine=False)


def _two_sided(mb, pts, mat, uvs):
    mb.face(pts, mat, uvs)
    mb.face(pts[::-1], mat, uvs[::-1])


def frond(mb, base, az, el, length, dry=False):
    """Date-palm frond: arched rachis with ~20 leaflet pairs set in a shallow V, both faces modelled."""
    mat = "palmdry" if dry else "palmleaf"
    d = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)))
    side = Vector((-math.sin(az), math.cos(az), 0))
    droop = 0.42 * length if not dry else 0.15 * length
    def P(s):                        # point on the rachis, s in 0..1
        return base + d * (length * s) - Vector((0, 0, droop * s * s))
    def tangent(s):
        return (P(min(1, s + 0.02)) - P(max(0, s - 0.02))).normalized()
    # rachis: thin 4-sided tube
    segs = 7
    for i in range(segs):
        s0, s1 = i / segs, (i + 1) / segs
        w0, w1 = 0.05 * (1 - 0.8 * s0), 0.05 * (1 - 0.8 * s1)
        n0 = tangent(s0).cross(side).normalized()
        for k in range(4):
            a0, a1 = k * math.pi / 2, (k + 1) * math.pi / 2
            o = lambda w, a, n: side * (w * math.cos(a)) + n * (w * math.sin(a))
            q = [P(s0) + o(w0, a0, n0), P(s1) + o(w1, a0, n0), P(s1) + o(w1, a1, n0), P(s0) + o(w0, a1, n0)]
            mb.face(q, "palmbark", [(k * 0.25, s0 * 4), (k * 0.25, s1 * 4), ((k + 1) * 0.25, s1 * 4), ((k + 1) * 0.25, s0 * 4)])
    pairs = 20 if not dry else 12
    for i in range(pairs):
        s = 0.22 + 0.76 * i / (pairs - 1)
        p = P(s); t = tangent(s)
        up = t.cross(side).normalized()
        if up.z < 0: up = -up
        L = (0.75 * math.sin(math.pi * (0.15 + 0.85 * (s - 0.22) / 0.76)) + 0.2) * (length / 4.0)
        wdt = 0.055 * (length / 4.0)
        for sgn in (-1, 1):
            # leaflet direction: out to the side, swept forward, lifted into a V
            dirv = (side * sgn * 0.78 + t * 0.55 + up * (0.35 if not dry else -0.4)).normalized()
            dirv += Vector((random.uniform(-.06, .06), random.uniform(-.06, .06), random.uniform(-.08, .02)))
            dirv.normalize()
            nrm = dirv.cross(t).normalized()
            tip = p + dirv * L - Vector((0, 0, 0.12 * L))
            midp = p + dirv * (L * 0.45)
            q = [p, midp + nrm * wdt, tip, midp - nrm * wdt]
            _two_sided(mb, q, mat, [(0.5, 0), (1, 0.45), (0.5, 1), (0, 0.45)])


def palm(mb, x, y, z, h=7.5, lean=(0.0, 0.0), anchor=None):
    """Date palm: ringed, slightly bent trunk of leaf-base scales, a crown of ~24 green fronds and a skirt of dry ones."""
    with rigid(mb, z if anchor is None else anchor):
        _palm(mb, x, y, z, h, lean)


def _palm(mb, x, y, z, h, lean):
    rings, segs = int(h / 0.28), 10
    bend = Vector((math.sin(lean[1]) * h * 0.18, -math.sin(lean[0]) * h * 0.18, 0))
    def ring(i):
        f = i / rings; zz = z + f * h
        c = Vector((x, y, zz)) + bend * (f * f)
        r = 0.27 - 0.06 * f + (0.035 if i % 2 else 0.0)
        off = (math.pi / segs) if i % 2 else 0.0
        return [c + Vector((r * math.cos(off + 2 * math.pi * j / segs), r * math.sin(off + 2 * math.pi * j / segs), 0))
                for j in range(segs + 1)], zz
    prev, pz = ring(0)
    for i in range(1, rings + 1):
        cur, cz = ring(i)
        for j in range(segs):
            mb.face([prev[j], prev[j + 1], cur[j + 1], cur[j]], "palmbark",
                    [(j / segs * 1.6, pz), ((j + 1) / segs * 1.6, pz), ((j + 1) / segs * 1.6, cz), (j / segs * 1.6, cz)])
        prev, pz = cur, cz
    top = Vector((x, y, z + h)) + bend
    clump(mb, (top.x, top.y, top.z + 0.05), (0.42, 0.42, 0.38), "palmdry", 0.25)
    golden = math.pi * (3 - 5 ** 0.5)
    nf = 24
    for k in range(nf):
        az = k * golden + random.uniform(-0.1, 0.1)
        el = math.radians(68 - 95 * (k / nf) + random.uniform(-8, 8))
        frond(mb, top + Vector((0, 0, 0.15)), az, el, random.uniform(3.4, 4.3))
    for k in range(6):
        az = k * 2 * math.pi / 6 + random.uniform(-0.3, 0.3)
        frond(mb, top - Vector((0, 0, 0.35)), az, math.radians(-72 + random.uniform(-8, 8)), random.uniform(2.4, 3.0), dry=True)


def build_vegetation():
    mb = MB()
    z = 4.2
    for (x, y) in ((-8, -12), (8, -12), (-8, 6), (8, 6)):
        cypress(mb, x, y, z + 0.55, h=random.uniform(11.0, 13.0), r=1.25, anchor=z)
        for a in range(3):
            ang = random.uniform(0, 2 * math.pi)
            bush(mb, x + 1.4 * math.cos(ang), y + 1.4 * math.sin(ang), z + 0.55, r=random.uniform(0.45, 0.7), anchor=z)
    for (x, y) in ((-11, 16.0), (11, 16.0)):
        cypress(mb, x, y, 11.0, h=8.0, r=0.9, anchor=10.5)
    palm(mb, -5.0, -6.0, z, h=12.0, lean=(0.05, -0.08))
    palm(mb, 5.2, -0.5, z, h=10.5, lean=(-0.06, 0.07))
    palm(mb, 14.5, -16.5, z, h=12.5, lean=(0.04, 0.05))
    palm(mb, -14.0, -16.0, z, h=11.0, lean=(0.05, -0.05))
    for (x, y) in ((-15.5, -1.0), (-15.5, -6.5), (15.5, -0.5), (15.5, -6.0), (-14.5, 12.0), (14.5, 12.0),
                   (-4.5, 12.2), (4.5, 12.2), (-19.5, 14.5), (19.5, 14.5)):
        bush(mb, x, y, z, r=random.uniform(0.6, 1.1))
    return mb


# ------------------------------------------------------------------ scene assembly
scene = bpy.context.scene
kit = bpy.data.collections.new("Kit")
cit = bpy.data.collections.new("Citadel")
scene.collection.children.link(cit)
scene.collection.children.link(kit)


def obj(name, me, coll, loc=(0, 0, 0), rot=0.0):
    o = bpy.data.objects.new(name, me)
    o.location = (loc[0], loc[1], loc[2] * VS)   # heights of placed pieces follow the stretch
    o.rotation_euler = (0, 0, math.radians(rot))
    coll.objects.link(o)
    return o


meshes = {
    "A_Main_Gatehouse": build_gatehouse().build("A_Main_Gatehouse"),
    "B_Corner_Bastion_Tower": build_bastion().build("B_Corner_Bastion_Tower"),
    "C_Curtain_Wall_Segment": build_wall(12.0, buttresses=(0.0,)).build("C_Curtain_Wall_Segment"),
    "D_Inner_Domed_Pavilion": build_pavilion().build("D_Inner_Domed_Pavilion"),
    "E_Upper_Loggia_Gallery": build_loggia().build("E_Upper_Loggia_Gallery"),
    "F_Entry_Ramp_Stairs": build_ramp().build("F_Entry_Ramp_Stairs"),
    "G_Corner_Cupola_Turret": build_turret().build("G_Corner_Cupola_Turret"),
    "H_Parapet_Merlon_Section": build_parapet().build("H_Parapet_Merlon_Section"),
    "Gate_Flanking_Tower": build_gate_tower().build("Gate_Flanking_Tower"),
}

# Kit row (well away from the citadel), origins at base
for i, (name, me) in enumerate(meshes.items()):
    obj("KIT_" + name, me, kit, (120.0 + 26.0 * (i % 3), 30.0 * (i // 3), 0))

# Citadel
H = 26.0
WL = 2 * H - 2 * 5.9
for sx in (-1, 1):
    for sy in (-1, 1):
        obj("Bastion_%s%s" % ("L" if sx < 0 else "R", "F" if sy < 0 else "B"),
            meshes["B_Corner_Bastion_Tower"], cit, (sx * H, sy * H, 0), rot=random.choice([0, 9, 17]))
obj("Wall_Front", build_wall(WL, merlon_skip=[(-6.6, 6.6)], slit_skip=[(-12.5, 12.5)], caps=False)
    .build("Wall_Front"), cit, (0, -H, 0), 0)
obj("Wall_Rear", build_wall(WL, buttresses=(-7.0, 7.0), caps=False).build("Wall_Rear"), cit, (0, H, 0), 180)
obj("Wall_Left", build_wall(WL, buttresses=(-9.0, 9.0), caps=False).build("Wall_Left"), cit, (-H, 0, 0), -90)
obj("Wall_Right", build_wall(WL, buttresses=(-9.0, 9.0), caps=False).build("Wall_Right"), cit, (H, 0, 0), 90)
for sx in (-1, 1):
    obj("Gate_Tower_" + ("L" if sx < 0 else "R"), meshes["Gate_Flanking_Tower"], cit, (sx * 8.0, -30.5, 0), 0)
obj("Gatehouse", meshes["A_Main_Gatehouse"], cit, (0, -26.0, 4.2))
obj("Gate_Loggia", meshes["E_Upper_Loggia_Gallery"], cit, (0, -26.0, 15.2))
obj("Entry_Ramp", meshes["F_Entry_Ramp_Stairs"], cit, (0, -33.0, 0))
obj("Inner_Buildings", build_inner().build("Inner_Buildings"), cit)
obj("Domed_Pavilion", meshes["D_Inner_Domed_Pavilion"], cit, (0, 19.3, 10.5))
for sx in (-1, 1):
    obj("Turret_" + ("L" if sx < 0 else "R"), meshes["G_Corner_Cupola_Turret"], cit, (sx * 16.4, 16.6, 10.5))
obj("Courtyard_Garden", build_garden().build("Courtyard_Garden"), cit)
obj("Vegetation", build_vegetation().build("Vegetation"), cit)

# render helpers (not part of the asset)
env = bpy.data.collections.new("Render_Env")
scene.collection.children.link(env)
gm = MB()
G = 40
for i in range(-5, 5):
    for j in range(-5, 5):
        x0, y0 = i * G, j * G
        gm.face([(x0, y0, -0.02), (x0 + G, y0, -0.02), (x0 + G, y0 + G, -0.02), (x0, y0 + G, -0.02)], "sand")
obj("Ground_Sand", gm.build("Ground_Sand"), env, (80, 0, 0))

# stats
tris = 0
for o in cit.objects:
    tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
print("CITADEL TRIS", tris)
for name, me in meshes.items():
    print(name, sum(len(p.vertices) - 2 for p in me.polygons))

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "OasisKeep_Citadel.blend"))
print("saved")
