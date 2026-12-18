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

def camel():
    # A dromedary. +X points along the trail. The saddle, woven panniers,
    # rolled kilims and dyed cord are fixed to the torso. All joints are local.
    sand, honey, dark, eyes = 'cf904d', 'e7b169', '965431', '311f20'
    strap, madder, teal, gold, linen = '653731', '952c2d', '137876', 'e5aa4a', 'f4deaa'
    def trunk(detail):
        ball(sand,(-.025,0,.485),(.317,.131,.145),detail=detail)
        ball(sand,(-.02,0,.584),(.151,.109,.137),detail=detail)
        ball(honey,(.175,0,.465),(.132,.126,.138),detail=detail)
        ball(sand,(-.208,0,.47),(.124,.132,.163),detail=detail)
        rod(dark,(-.306,0,.5),(-.342,.021,.325),.017,6,.009)
        ball('553326',(-.34,.021,.308),(.021,.022,.053),(0,.22,0))
        box(madder,(-.012,0,.591),(.374,.285,.063),bevel=.014 if detail==2 else 0)
        for side in (-1,1):
            box(teal,(0,side*.144,.53),(.366,.026,.188),(side*.09,0,0))
            box(linen,(-.02,side*.193,.528),(.27,.096,.176),bevel=.022 if detail==2 else 0)
            rod(madder,(-.173,side*.137,.657),(.129,side*.137,.657),.057,10 if detail==2 else 6)
    def neck(d):
        # Shoulder pivot at (.216,0,.49)
        rod(sand,(0,0,0),(.143,0,.099),.092,8,.057)
        rod(honey,(.134,0,.071),(.174,0,.288),.059,8,.043)
        ball(sand,(.16,0,.156),(.061,.053,.092),(0,.25,0),d)
        ball(honey,(.183,0,.304),(.085,.062,.066),(0,.27,0),d)
        ball('f0c687',(.264,0,.279),(.071,.047,.049),(0,.18,0),d)
        for side in (-1,1):
            ball('be7b43',(.14,side*.041,.357),(.016,.017,.041),(-side*.54,-.58,0),d)
    trunk(2)
    for side in (-1,1):
        angle=side*.09
        for z in [.45,.60]:
            box(gold,(0,side*.16,z),(.367,.011,.014),(angle,0,0))
        for x in [-.15,-.06,.042,.145]:
            rod(gold,(x,side*.159,.453),(x,side*.17,.416),.005,5,.008)
            ball(madder,(x,side*.17,.408),(.011,.011,.018))
        # Pannier bands, brass rivets and a woven stepped diamond.
        for x in [-.112,.078]:
            box(strap,(x,side*.197,.528),(.015,.102,.18),bevel=.007)
            box(gold,(x,side*.25,.555),(.021,.006,.018))
            rod(strap,(x,side*.099,.656),(x,side*.219,.6),.007)
            rod(gold,(x-.008,side*.137,.657),(x+.008,side*.137,.657),.059,12)
        for j,c in enumerate([teal,gold,madder]):
            r=.083-.021*j
            box(c,(-.018,side*(.244+j*.002),.526),(r,.005,r),(0,PI/4,0))
        for x in [-.166,.164]:
            box(gold,(x,side*.164,.531),(.012,.012,.162),(angle,0,0))
        rod(teal,(-.12,side*.08,.716),(.08,side*.08,.716),.037,10)
        for x in [-.085,.055]: rod(linen,(x,side*.08,.716),(x+.008,side*.08,.716),.038,10)
        for x in [-.224,.213]:
            rod(strap,(x,side*.138,.508),(x*.95,side*.085,.398),.012)
        for x in [-.19,.18]:
            rod(gold,(x,side*.085,.61),(x,side*.095,.69),.011)
            ball(gold,(x,side*.095,.699),(.018,.018,.018))
    export('pack')
    neck(2)
    ball(dark,(.306,0,.275),(.038,.044,.038),(0,.18,0),2)
    for side in (-1,1):
        ball(eyes,(.212,side*.057,.321),(.014,.008,.013),detail=2)
        ball(linen,(.216,side*.064,.326),(.0038,.003,.0038))
        ball(eyes,(.322,side*.032,.282),(.008,.006,.004))
        rod(eyes,(.289,side*.035,.259),(.328,side*.026,.258),.003,5)
        rod(madder,(.255,side*.05,.271),(.15,side*.055,.309),.008)
        rod(teal,(.265,side*.046,.309),(.255,side*.049,.253),.007)
        rod(strap,(.157,side*.05,.302),(.13,side*.029,.34),.006)
        ball(gold,(.252,side*.055,.276),(.011,.01,.011))
        rod(madder,(.11,side*.062,.113),(.154,side*.046,.093),.009)
        ball(teal,(.138,side*.066,.097),(.011,.01,.021))
    for j,c in enumerate([madder,teal,gold]):
        z=.107+j*.016
        rod(c,(.144+j*.003,0,z),(.146+j*.003,0,z+.013),.061,10)
    export('camelNeck')
    for back in (False,True):
        rod(sand,(0,0,0),(0,0,-.224),.062 if back else .049,8,.024)
        ball(sand,(0,0,-.031),(.068 if back else .051,.058,.103),detail=2)
        ball('ba793e',(0,0,-.213),(.027,.027,.039))
        export('haunch' if back else 'shoulder')
    rod(honey,(0,0,0),(0,0,-.196),.024,7,.015)
    ball(dark,(0,0,-.18),(.02,.021,.03))
    export('shin')
    ball(dark,(.011,0,.023),(.045,.033,.024),detail=2)
    for y in [-.012,.012]: ball('57352c',(.039,y,.012),(.021,.014,.011))
    export('hoof')
    trunk(1)
    bpy.context.view_layer.update()
    saved=set(bpy.context.scene.objects)
    neck(1)
    for obj in bpy.context.scene.objects:
        if obj not in saved: obj.location += Vector((.216,0,.49))
    for x in [-.194,.197]:
        for y in [-.075,.075]: rod(sand,(x,y,.45),(x,y,.02),.044,5,.019)
    export('packFar')

def birds():
    white,grey,cream,beak,eye='eee6ce','757679','d2cfc0','db9740','38201c'
    ball(cream,(0,0,0),(.117,.044,.046),(0,-.11,0),2)
    ball(white,(.091,0,.026),(.039,.032,.035),detail=2)
    rod(beak,(.114,0,.023),(.15,0,.018),.013,5,.002)
    for side in [-1,1]:
        ball(eye,(.105,.028*side,.036),(.006,.005,.006))
        ball(grey,(-.121,.012*side,.003),(.06,.018,.01),(0,.12,-.2*side))
    export('dove')
    for side in [-1,1]:
        ball(white,(0,side*.073,.002),(.09,.108,.015),(0,0,side*.33),2)
        for i in range(7):
            angle=.05+.078*i
            x=.048-.016*i
            y=side*(.187-.008*i)
            ball(white if i<4 else grey,(x-.005*i,y,.002),(.015,.11-.007*i,.009),(0,0,side*angle))
        for i in range(2):
            ball('5f6266',(-.042,side*(.092+.021*i),.012),(.057,.007,.005),(0,0,.2*side))
        export('wingL' if side>0 else 'wingR')
    # Hens pecking in the courtyard.
    chestnut='a44e2e'
    ball(chestnut,(0,0,.103),(.091,.059,.069),(0,-.1,0),2)
    for side in (-1,1):
        ball('c47734',(-.011,side*.042,.11),(.066,.022,.045),(0,.25,0),2)
        for i in range(3):
            ball('245557',(-.081,side*.018,.14+.017*i),(.062,.014,.019),(0,.37+.17*i,0))
    export('hen')
    ball('e4a344',(0,0,.033),(.035,.035,.067),(0,.26,0),2)
    ball('d08842',(.019,0,.084),(.042,.035,.037),detail=2)
    for side in (-1,1): ball(eye,(.033,side*.032,.087),(.006,.005,.006))
    for i in range(3): ball('c42a1d',(.001+.015*i,0,.12),(.013,.009,.017))
    ball('ad241d',(.045,0,.056),(.012,.014,.017))
    rod(beak,(.047,0,.075),(.083,0,.071),.015,6,.001)
    export('henHead')
    rod(beak,(0,0,0),(0,0,-.063),.008)
    for i in (-1,0,1): rod(beak,(0,0,-.061),(.03,.015*i,-.063),.004,4,.002)
    export('henFoot')
    ball('c74726',(0,0,0),(.067,.067,.067),detail=2)
    rod('f1b347',(0,0,-.009),(0,0,.009),.069,12)
    export('ball')

def shore():
    """Rounded fractured rocks, cattail stands and small floating lilies."""
    import random
    rng=random.Random(741852)
    tau=2*PI
    def stone(tint,x,y,h,sx,sy,sz,a,detail,seed):
        # Exposed planes and eroded corners, gently tilted bedding.
        obj=ball(tint,(x,y,h),(sx,sy,sz),(.12*math.sin(seed),.18*math.cos(seed),a),detail)
        for vert in obj.data.vertices:
            u,v,z=vert.co
            bend=.12*math.sin(2.5*v+seed)+.06*math.sin(3*u+v-1.6*seed)
            def shoulder(t):return math.copysign(abs(t)**.77,t)
            xx=shoulder(u)*(1+bend*.6)+z*.06
            yy=shoulder(v)*(1-bend*.41)-u*.055
            zz=min(shoulder(z)+bend*.82,.83+u*.14-v*.095)
            zz=min(zz,.94-xx*.33-yy*.22)
            vert.co=(xx,yy,zz)
    palette=['a39173','b39c82','908578','b0a18a','a89987','86817d','927960']
    for group in range(3):
        cluster=[(0,0,.026,.29,.238,.255),( .25,-.145,.009,.145,.12,.115),(-.24,.105,.0,.177,.105,.096)]
        if group==1:cluster=[(-.058,.01,.006,.32,.195,.162),(.14,.155,.028,.162,.13,.159),(-.232,-.14,.005,.14,.12,.072)]
        if group==2:cluster=[(.03,.094,.0,.22,.21,.181),(.069,-.186,.0,.216,.16,.132),(-.201,.008,.0,.134,.112,.099)]
        for lod in [False,True]:
            for i,(x,y,h,sx,sy,sz) in enumerate(cluster):
                stone(palette[(i+2*group)%7],x,y,h,sx,sy,sz,.17+.5*group+i*1.1,1 if lod else (3 if i==0 else 2),group*53+i)
            if not lod:
                for i in range(9):
                    a=tau*i/9+(.33*rng.random())
                    r=.255+.16*rng.random()
                    b=.027+.047*rng.random()
                    stone(rng.choice(palette),math.cos(a)*r,math.sin(a)*r,0,b,b*.68,b*rng.uniform(.51,.91),a*4,1,a)
            export('bank'+str(group)+('Far' if lod else ''))
    for stand in range(2):
        for lod in [False,True]:
            # Folded, tapering leaves with an almost vertical spine and an
            # outward-bending tip. Stagger crowns instead of flat billboards.
            rng.seed(109+stand)
            for i in range(19 if lod else 53):
                angle=i*2.39996323+rng.random()*.61
                u,v=math.cos(angle),math.sin(angle)
                r=.018+rng.random()**.7*.125
                x,y=u*r,v*r
                h=rng.uniform(.37,.79)*(1-.9*r)*(.82 if stand else 1.0)
                spread=.67*r+.07+rng.random()*.11
                width=(.016 if lod else .011)*rng.uniform(.74,1.35)
                tint=rng.choice(['64753b','728640','525d28','929d50','829544','647332','abb064','8c8a47'])
                if i%10==0:tint='b19650'
                verts=[];faces=[]
                steps=3 if lod else 6
                for j in range(steps+1):
                    t=j/steps
                    bow=t*t*(.5+t*.5)*spread
                    twist=angle+.73*t
                    w=width*(.96-t**3*.93)
                    xx=x+u*bow+.011*math.sin(t*5+angle)
                    yy=y+v*bow
                    z=-.04+h*(t-(.15+r)*t**4)
                    across=2 if lod else 3
                    for k in range(across):
                        sign=2*k/(across-1)-1
                        off=.005 if abs(sign)<.3 else 0
                        verts.append((xx-sign*math.sin(twist)*w+off*u,yy+sign*math.cos(twist)*w+off*v,z))
                    if j:
                        for k in range(across-1):
                            start=(j-1)*across+k
                            faces.append((start,start+1,start+1+across,start+across))
                mesh('Sedge',verts,faces,tint)
            for i in range(3 if stand else 5):
                a=tau*i/5
                x,y=math.cos(a)*.09,math.sin(a)*.09
                end=(x*1.26,y*1.26,.46+.15*math.sin(a*2+1)+.14*(1-stand))
                rod('8d8839',(x,y,-.035),end,.005,4,.004)
                rod('6c431e',end,(end[0]+x*.07,end[1]+y*.07,end[2]+.08),.012,5,.008)
                if not lod:rod('d4ac64',end,(end[0]+x*.09,end[1]+y*.09,end[2]+.107),.003,4,.001)
            export('sedge'+str(stand)+('Far' if lod else ''))
    for lod in [False,True]:
        rng.seed(413)
        for i in range(7):
            a=i*2.4
            x,y=math.cos(a)*(.07+.018*i),math.sin(a)*(.07+.018*i)
            r=.055+rng.random()*.044
            v=[(x,y,.0)]
            k=8 if lod else 16
            for j in range(k+1):
                b=a+.14+(tau-.28)*j/k
                v.append((x+r*math.cos(b),y+.9*r*math.sin(b),.005+.004*math.sin(b*4)))
            mesh('Floating pad',v,[(0,j+1,j+2) for j in range(k)],['3c642d','60782b','537331'][i%3])
        if not lod:
            for i in range(13):
                a=tau*i/13
                u,v=math.cos(a),math.sin(a)
                petal=[(0,0,.008),(.025*u-.01*v,.025*v+.01*u,.024),(.046*u,.046*v,.04+.02*(i%2)),(.025*u+.01*v,.025*v-.01*u,.024)]
                mesh('Lotus petal',petal,[(0,1,2),(0,2,3)],'fff1e0' if i%2 else 'edb8aa')
            ball('db9d34',(0,0,.026),(.017,.017,.024))
        export('lotus'+('Far' if lod else ''))


if __name__ == '__main__':
    begin()
    lamp()
    baker()
    camel()
    birds()
    shore()
    OUT.write_text('// Generated from tools/blender-props.py\nexport default '+json.dumps(PARTS,separators=(',',':'))+';\n')
