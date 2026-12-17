"""Rebuild original low-poly props with free Blender 4.3 or later.

    blender --background --factory-startup --python tools/blender-props.py

Uses metres in local coordinates (Y up in-game) with one tile as a unit.
Keep separate named parts for wheels, lamp glass and animal joints. The
exporter bakes the Blender modifier stack, shares coincident vertices and
packs a single indexed colour mesh per part. No add-ons, textures or network.
"""
import base64
import bpy
import json
import math
import struct
from mathutils import Vector
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'models' / 'crafted.js'
PI = math.pi
TAU = math.tau
PARTS = {}
PALETTE = {}
def color(value):
    if value not in PALETTE:
        mat = bpy.data.materials.new(name=value)
        mat.diffuse_color = tuple((int(value[i:i+2],16)/255)**2.2 for i in [0,2,4]) + (1,)
        PALETTE[value]=mat
    return PALETTE[value]

def begin():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

def mesh(name, verts, faces, tint, bevel=0, smooth=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(color(tint))
    if bevel:
        m=obj.modifiers.new(name='Caught edges',type='BEVEL')
        m.width=bevel
        m.segments=1
        m.limit_method='ANGLE'
        m.angle_limit=.5
    for polygon in data.polygons: polygon.use_smooth=smooth
    return obj

def loft(tint, rings, sides=8, x=0, y=0, a0=PI/8, bevel=0):
    vertices=[]
    for z,r in rings:
        for i in range(sides):
            a=a0+TAU*i/sides
            vertices.append((x+r*math.cos(a),y+r*math.sin(a),z))
    faces=[tuple(reversed(range(sides)))]
    for j in range(len(rings)-1):
        for i in range(sides):
            a=i+sides*j
            b=(i+1)%sides+sides*j
            faces.append((a,b,b+sides,a+sides))
    faces.append(tuple(range(len(vertices)-sides,len(vertices))))
    return mesh('Turned metal',vertices,faces,tint,bevel)

def rod(tint, p, q, r, sides=6, top=None):
    v=Vector(q)-Vector(p)
    obj=loft(tint, [(0,r),(v.length,r if top is None else top)],sides)
    obj.rotation_mode='QUATERNION'
    obj.rotation_quaternion=v.to_track_quat('Z','Y')
    obj.location=p
    return obj

def box(tint, pos, size, angle=(0,0,0), bevel=0):
    a,b,c=(n/2 for n in size)
    v=[(u,w,h) for h in (-c,c) for u,w in [(-a,-b),(a,-b),(a,b),(-a,b)]]
    obj=mesh('Board',v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],tint,bevel)
    obj.location=pos
    obj.rotation_euler=angle
    return obj

def ball(tint, p, size, rot=(0,0,0), detail=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail, radius=1, location=p)
    obj=bpy.context.object
    obj.data.materials.append(color(tint))
    obj.rotation_euler=rot
    obj.scale=size
    return obj

def export(name):
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get()
    pool={}
    indices=[]
    colors=[]
    for obj in bpy.context.scene.objects:
        if obj.type!='MESH': continue
        ev=obj.evaluated_get(dg)
        data=ev.to_mesh()
        data.calc_loop_triangles()
        for tri in data.loop_triangles:
            tint=data.materials[tri.material_index].name
            if tint not in colors: colors.append(tint)
            for i in tri.vertices:
                x,y,z=ev.matrix_world @ data.vertices[i].co
                key=(round(x*10000),round(z*10000),round(-y*10000),colors.index(tint))
                idx=pool.setdefault(key,len(pool))
                indices.append(idx)
        ev.to_mesh_clear()
    assert len(pool) < 65535
    pack=lambda data: base64.b64encode(data).decode('ascii')
    PARTS[name]=[colors,pack(b''.join(struct.pack('<hhhB',*k) for k in pool)),
                  pack(struct.pack('<%dH'%len(indices),*indices))]
    print(name,len(pool),'vertices',len(indices)//3,'triangles')
    begin()

def lamp():
    bronze,brass,burnished='69422a','d59a47','995e2b'
    loft('b88a5b',[(0,.089),(.029,.089),(.044,.075),(.085,.075),(.098,.059)],8,bevel=.002)
    loft('185c73',[(.06,.079),(.082,.079)])
    loft(bronze,[(.094,.055),(.113,.055),(.129,.034),(.185,.022),(.458,.017),(.479,.04),(.492,.042)])
    for h in [.146,.183,.411,.434]:
        loft(brass,[(h,.025),(h+.007,.025)])
    loft(burnished,[(.485,.041),(.523,.078),(.54,.078),(.546,.071)])
    loft(brass,[(.531,.081),(.541,.081)])
    for i in range(8):
        a=TAU*i/8+PI/8
        pos=lambda r,z:(math.cos(a)*r,math.sin(a)*r,z)
        rod(bronze,pos(.073,.541),pos(.073,.684),.006,5)
        for side in (-1,1):
            b=a+side*PI/8
            rod(brass,pos(.073,.648),(.067*math.cos(b),.067*math.sin(b),.677),.003,4)
        rod(brass,pos(.074,.686),pos(.044,.736),.005,4)
    loft(bronze,[(.677,.079),(.687,.09),(.701,.087),(.711,.066)])
    loft('237675',[(.704,.071),(.738,.044),(.75,.018)])
    loft(brass,[(.681,.088),(.687,.091)])
    loft(brass,[(.742,.019),(.761,.021),(.792,.002)])
    export('lantern')
    loft('ffcb66',[(.54,.069),(.68,.069)])
    export('lanternGlass')
    loft(bronze,[(0,.07),(.09,.07),(.11,.022),(.49,.022),(.54,.08),(.68,.08),(.77,.002)],5)
    export('lanternFar')

def baker():
    # A shallow walnut board with two staggered rows of scored flatbreads.
    box('794028',(0,0,0),(.29,.181,.019),bevel=.006)
    for y in [-.084,.084]: box('ba7d43',(0,y,.009),(.3,.014,.032),bevel=.003)
    for x in [-.134,.134]: box('aa6b3b',(x,0,.009),(.014,.166,.032))
    for j in range(2):
        for i in range(3):
            x=(i-1)*.08
            y=(j-.5)*.068
            ball('db9142' if (i+j)%2 else 'eaab5a',(x,y,.028),(.05,.034,.023),(0,-.17,.23),2)
            for k in [-.013,.013]:
                rod('ffdb87',(x+k-.003,y-.015,.049),(x+k+.005,y+.009,.05),.0035,4)
    export('breadTray')

begin()
lamp()
baker()
OUT.write_text('// Generated from tools/blender-props.py\nexport default '+json.dumps(PARTS,separators=(',',':'))+';\n')
