"""Original oasis vegetation, no external art or add-ons.

    blender --background --factory-startup --python tools/blender-botany.py

Build separate silhouettes at three scales. The smallest version uses full
fronds in place of individual pinnae, and runs on the same wind shader.
"""
import bpy
import json
import random
import runpy
from math import sin, cos, pi, tau
from mathutils import Vector
from pathlib import Path

here=Path(__file__).resolve().parent
kit=runpy.run_path(str(here/'blender-props.py'))
out=here.parent/'assets/models/orchard.js'
up=Vector((0,0,1))
def radial(a):
    return Vector((cos(a),sin(a),0))

class Plant:
    def __init__(self):
        self.vertices=[]
        self.faces=[]
        self.colours=[]
        self.paints=[]
    def point(self,p):
        self.vertices.append(p)
        return len(self.vertices)-1
    def face(self,tint,*face):
        self.faces.append(face)
        if tint not in self.colours:self.colours.append(tint)
        self.paints.append(self.colours.index(tint))
    def emit(self,name):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices,[],self.faces)
        mesh.update()
        for col in self.colours:mesh.materials.append(kit['color'](col))
        for poly,i in zip(mesh.polygons,self.paints):poly.material_index=i
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        kit['export'](name)
    def stem(self,base,tip,r1,r2,tint,sides=4):
        axis=(tip-base).normalized()
        across=axis.orthogonal().normalized()
        other=axis.cross(across)
        start=len(self.vertices)
        for k in range(sides):
            a=k*tau/sides
            d=across*cos(a)+other*sin(a)
            self.point(base+d*r1)
            self.point(tip+d*r2)
        for k in range(sides):
            i=start+2*k
            j=start+2*((k+1)%sides)
            self.face(tint,i,j,j+1,i+1)
    def spray(self,p,q,u,z,r,tint):
        # A folded, tapering leaf with a central crease
        d=q-p
        a=self.point(p);b=self.point(p+d*.42-u*r)
        c=self.point(p+d*.49+z*r*.52);e=self.point(p+d*.45+u*r)
        f=self.point(q)
        self.face(tint,a,b,c);self.face(tint,a,c,e)
        self.face(tint,b,f,c);self.face(tint,c,f,e)
    def berry(self,p,r,h,tint,sides=5):
        a=self.point(p+up*h);b=self.point(p-up*h)
        for i in range(sides):self.point(p+radial(i*tau/sides)*r)
        for i in range(sides):
            j=b+1+(i+1)%sides
            self.face(tint,a,b+1+i,j)
            self.face(tint,b,j,b+1+i)

def crown(tree,base,size,lean,lod,seed):
    # Fibonacci phyllotaxis. Preserve the bend and crown axis at all scales.
    rng=random.Random(seed)
    axis=radial(seed*1.93)
    def trunk(t):
        return base+size*(up*(1.46*t-.035)+axis*(lean*t*(2-t))+
            radial(seed)*(sin(t*pi)*.041))
    bark=['785033','734728','795338','8b623f','714729','62402c','926844','895c37']
    rings=[20,11,5][lod]
    sides=[10,7,5][lod]
    for j in range(rings+1):
        t=j/rings
        r=(.061+.022*t**4+.032*(1-t)**12+.006*sin(13*t)) * size
        start=len(tree.vertices)
        for k in range(sides):
            a=tau*(k+(j%2)*.49)/sides
            tree.point(trunk(t)+radial(a)*r)
        if not j:continue
        for k in range(sides):
            i=start+k;other=start+(k+1)%sides
            c=bark[((j*7+k*3)%len(bark)) if lod<2 else 1]
            tree.face(c,i-sides,other-sides,other,i)
            if lod==0:
                # The cut bases of old leaf stalks spiral up the trunk.
                angle=tau*(k+(j%2)*.49)/sides
                middle=tree.point(trunk(t-.017)+radial(angle)*r*1.32)
                bottom=tree.point(trunk(t-.073)+radial(angle)*r*.99)
                left=tree.point(trunk(t-.022)+radial(angle-.31)*r*1.08)
                right=tree.point(trunk(t-.022)+radial(angle+.31)*r*1.08)
                tree.face('976845',left,bottom,middle)
                tree.face('694633',middle,bottom,right)
                tree.face(c,middle,right,i,left)
    start=trunk(1)
    greens=['56662b','6b7b35','687a30','727e31','899240','728442','809347']
    young=['738436','8c9a41','9eab45','a8ad56','94a64d']
    old=['645424','938040','9e8535','84723c','785c27']
    count=[30,23,16][lod]
    for k in range(count):
        tier=k/count
        angle=2.39996323*k+seed
        along,across=radial(angle),radial(angle+pi/2)
        length=(.63+.22*rng.random())*size
        radius=length*(1.03-.69*tier**2)
        fall=(.77-.54*tier)*size
        arch=length*(.45+.73*tier)
        colourset=old if tier<.14 else greens if tier<.74 else young
        col=rng.choice(colourset)
        def path(t):
            return start+along*radius*(t+.13*sin(pi*t))+up*(arch*t-fall*t*t-.19*size*(1-tier))
        n=[7,5,4][lod]
        last=path(0)
        if lod<2:
            for j in range(1,n+1):
                q=path(j/n)
                tree.stem(last,q,size*(.012-.009*(j-1)/n),size*(.012-.009*j/n),'93803a',3)
                last=q
        if lod==2:
            # Thin gaps between fronds must survive a distant view.
            for j in range(n+1):
                t=j/n
                w=.01+.097*sin(t*pi)**.65
                a=tree.point(path(t)-across*w*size)
                b=tree.point(path(t)+across*w*size)
                if j:tree.face(col,a-2,a,b,b-2)
            continue
        leaves=[16,10][lod]
        for j in range(leaves):
            t=.11+.85*j/leaves
            for sign in (-1,1):
                origin=path(t+sign*.007)
                wid=size*(.018 if lod==0 else .03)*(1-.5*t)*rng.uniform(.83,1.15)
                l=size*(.07+.117*sin(pi*t)**.54)*(1-.3*t)
                tip=origin+sign*across*l*rng.uniform(.63,.98)+along*l*(.56+.25*t)
                tip+=up*l*(tier*.73-rng.uniform(.62,1.11)-t*.1)
                mid=origin.lerp(tip,.54)+up*l*.21
                d=along*wid+across*wid*(-.43*sign)
                tint=col if j%5 else rng.choice(colourset)
                a=tree.point(origin-d*.5);b=tree.point(origin+d*.5)
                c=tree.point(tip)
                if lod:tree.face(tint,a,b,c)
                else:
                    x=tree.point(mid-d);y=tree.point(mid+d)
                    tree.face(tint,a,b,y,x)
                    tree.face(tint,x,y,c)
    if lod==0:
        for i in range(4):
            d=radial(seed+i*1.57)
            q=start+size*(d*.15-up*.25)
            tree.stem(start,q,.008*size,.005*size,'af7831')
            for j in range(19):
                pos=q+size*(radial(j*2.39)*rng.uniform(.02,.041)-up*(j*.007))
                tree.berry(pos,.014*size,.025*size,rng.choice(['894322','c27328','8d3719','b85614']),4)


def grass(plant,lod,kind):
    dry=kind=='drygrass'
    wide=kind=='grassstrip'
    green=['758332','a2ad5c','879938','647138','aab14d','88963d','96a14b','b3ad68']
    straw=['b69a53','e1c36f','d6af57','ab8048','be9751','bd963f','907135']
    pal=straw if dry else green
    patches=4 if wide else 2 if dry else 3
    for j in range(patches):
        rng=random.Random(822+j)
        centre=radial(j*2.39)*(.127 if not wide else .074)
        if wide:centre.x+=(j-1.5)*.216
        h=(.374 if not wide else .311)*rng.uniform(.72,1.08)*(.72 if dry else 1)
        count=[31,16,7][lod]
        for i in range(count):
            angle=tau*rng.random()
            d=radial(angle)
            upwind=radial(angle+1.57)
            radius=rng.uniform(.009,.11)
            base=centre+d*radius-up*.025
            high=h*rng.uniform(.7,1.1)*(1-.25*radius)
            width=.009*rng.uniform(.68,1.22)*[1,1.38,2.4][lod]
            reach=rng.uniform(.018,.19)+.54*radius
            tint=rng.choice(straw if i%7==0 else pal)
            n=[5,3,2][lod]
            for k in range(n+1):
                t=k/n
                p=base+up*high*(t-radius*2.1*t**4)+d*reach*t*t
                p+=radial(.6)*(.051*t**1.4)
                cross=radial(angle+1.57+t*.94)*width*(1-.96*t**3)
                a=plant.point(p-cross)
                b=plant.point(p+cross)
                if k:plant.face(tint,a-2,a,b,b-2)
        # A few bent stems of wild oats rise above the grass. Split each
        # head into staggered seeds with fine awns, keeping the same stem
        # positions as the grass thins on the mid-distance mesh.
        seeds=random.Random(931+317*j+410*wide+31*dry)
        for i in range([3,2,0][lod]):
            angle=seeds.uniform(0,tau)
            d=radial(angle)
            base=centre+radial(i*2.39)*.065-up*.017
            length=seeds.uniform(.88,1.27)*h
            span=seeds.uniform(.061,.144)
            mid=base+up*length*.64+d*span*.31
            end=base+up*length+d*span
            tip=end+up*.061+d*.056
            plant.stem(base,mid,.0028,.0023,'7c7131',3)
            plant.stem(mid,end,.0023,.0017,'8b8037',3)
            plant.stem(end,tip,.0017,.0007,'a68d44',3)
            count=5 if lod else 9
            for k in range(count):
                t=k/count
                p=end.lerp(tip,t)
                n=radial(angle+2.4*k)
                axis=(n*.73+up*.66+d*.78).normalized()
                q=p+axis*(.025-.009*t)
                tint=['c9aa63','a58d47','af984c','cfb876','b19955'][k%5]
                if lod:plant.spray(p,q,n.cross(up),up,.0056,tint)
                else:
                    plant.spray(p,q,n.cross(up),up,.0037,tint)
                    across=n.cross(up)*.00096
                    plant.face('c9b271',plant.point(q-across),plant.point(q+across),plant.point(q+axis*.022))

def scrub(bush,lod,kind):
    dry=kind=='shrub2'; salt=kind=='scrubpatch'
    pal=(['74916c','64815c','91a67a','899b66','63764c','9ea369'] if salt else
         ['a28546','91702d','c4a456','c6b567','c6973a','876431'] if dry else
         ['475a21','8ca351','707f2b','8e9744','788d38','5c772c'])
    base=Vector((0,0,-.013))
    for j in range([15,12,8][lod]):
        rng=random.Random(127+j)
        a=j*2.399
        d=radial(a)
        r=rng.uniform(.075,.35)
        h=rng.uniform(.31,.44)*(1-r*1.14)*(.86 if dry else 1)
        tip=base+d*r*(1.65 if salt else 1)+up*h
        mid=base.lerp(tip,.5)-up*.048
        if lod<2:
            bush.stem(base,mid,.012,.008,'6f4f29',4)
            bush.stem(mid,tip,.008,.003,'877036',3)
        if lod==2:
            # At strategic zoom keep the silhouette connected to the root.
            across=radial(a+1.57)*(.099 if salt else .074)
            col=rng.choice(pal)
            start=bush.point(base);end=bush.point(tip+up*.047)
            left=bush.point(mid+across+up*.068)
            right=bush.point(mid-across+up*.068)
            front=bush.point(mid+d*.081+up*.026)
            back=bush.point(mid-d*.052+up*.09)
            bush.face(col,start,left,front);bush.face(col,start,front,right)
            bush.face(col,start,right,back);bush.face(col,start,back,left)
            bush.face(col,left,end,front);bush.face(col,right,front,end)
            bush.face(col,end,left,back);bush.face(col,end,back,right)
            continue
        for k in range(5 if not lod else 3):
            p=mid.lerp(tip,k*.19)
            u=radial(k*2.5+a)
            q=p+u*rng.uniform(.066,.118)+up*.069
            bush.stem(p,q,.006,.0027,'806a30',3)
            for i in range(4 if not lod else 3):
                side=radial(a+1.4*i+k)
                node=p.lerp(q,i*.28)
                end=node+side*(.064 if not lod else .087)+up*.039
                col=rng.choice(pal)
                if not lod:
                    bush.spray(node,end,up.cross(side),up,.021,col)
                else:
                    cross=up.cross(side)*.034
                    bush.face(col,bush.point(node-cross),bush.point(node+cross),bush.point(end))
            if not lod and j%3==0 and k%2==0:
                bush.berry(q+up*.038,.016,.013,'cfad59' if dry else 'd8c784',3)

def meadow(plant,lod):
    # A low patch of curved tips and trifoliate clover. The flower heads
    # stay on the same stems in every LOD so small highlights do not jump.
    rng=random.Random(9381)
    for j in range([42,26,13][lod]):
        base=radial(j*2.39)*rng.uniform(.036,.265)
        angle=rng.random()*tau
        axis=radial(angle)
        side=radial(angle+pi/2)
        h=rng.uniform(.041,.114)
        w=rng.uniform(.003,.0078)*[1,1.31,1.74][lod]
        bend=rng.uniform(.28,1.16)
        tint=rng.choice(['728028','848729','929533','62671c','a49a3b','576823'])
        steps=[3,2,1][lod]
        for i in range(steps+1):
            t=i/steps
            p=base+up*h*(t-.21*t**4-.057)+axis*h*bend*t*t
            a=plant.point(p-side*w*(1-.98*t*t))
            b=plant.point(p+side*w*(1-.98*t*t))
            if i:plant.face(tint,a-2,a,b,b-2)
    rng=random.Random(334)
    for j in range([15,8,4][lod]):
        root=radial(j*2.39)*rng.uniform(.026,.193)
        d=radial(rng.random()*tau)
        p=root+up*rng.uniform(.031,.076)+d*.018
        r=rng.uniform(.017,.036)
        if not lod:plant.stem(root-up*.008,p,.0023,.0013,'697523',3)
        for k in range(3):
            a=j+k*tau/3
            out=radial(a)+up*rng.uniform(.1,.55)
            side=radial(a+pi/2)
            tint=rng.choice(['617020','84922e','809532','758628','8c972d'])
            if not lod:
                # Slight notch in the centre of a folded, heart-shaped leaf.
                base=plant.point(p)
                mid=plant.point(p+out*r*.87-up*r*.11)
                for sign in [-1,1]:
                    half=side*r*sign
                    u=plant.point(p+out*r*.55+half*.45)
                    v=plant.point(p+out*r*.91+half*.33)
                    w=plant.point(p+out*r+half*.14)
                    if sign<0:
                        plant.face(tint,base,u,v,mid);plant.face(tint,mid,v,w)
                    else:
                        plant.face(tint,base,mid,v,u);plant.face(tint,mid,w,v)
            else:
                i=plant.point(p);u=plant.point(p+out*r*.61-side*r*.47)
                v=plant.point(p+out*r);w=plant.point(p+out*r*.61+side*r*.47)
                plant.face(tint,i,u,v,w)
    for j in range(3):
        root=radial(j*2.12)*.137
        p=root+up*(.125-j*.022)+radial(1+j*.68)*.034
        if lod<2:plant.stem(root-up*.007,p,.0024,.0016,'757c2c',3)
        if lod==2:
            plant.berry(p,.018,.006,'f1dfab',4)
            continue
        plant.berry(p,.007,.005,'ecac28',6)
        count=7 if j!=2 else 5
        for k in range(count):
            a=k*tau/count+.67*j
            axis=radial(a)
            side=radial(a+pi/2)
            tip=p+axis*.022+up*(.005+axis.x*.007)
            tint='fff2d6' if j!=2 else 'edbb98'
            if not lod:plant.spray(p,tip,side,up,.006,tint)
            else:plant.face(tint,plant.point(p),plant.point(tip-side*.006),plant.point(tip+side*.006))

kit['begin']()
for level,suffix in enumerate(['','Mid','Far']):
    for name in ['palm','palm2','palmcluster','grass','grassstrip','drygrass','shrub','shrub2','scrubpatch','clover']:
        plant=Plant()
        if name=='palm':
            crown(plant,Vector(),1.02,.08,level,821)
        elif name=='palm2':
            crown(plant,Vector(),1.13,.28,level,107)
        elif name=='palmcluster':
            crown(plant,Vector((.12,0,0)),1.08,.22,level,41)
            crown(plant,Vector((-.25,.12,0)),.73,.19,level,53)
        elif 'grass' in name:grass(plant,level,name)
        elif name=='clover':meadow(plant,level)
        else:scrub(plant,level,name)
        plant.emit(name+suffix)

out.write_text('// Original Blender meshes. Rebuild with tools/blender-botany.py\nexport default '+json.dumps(kit['PARTS'],separators=(',',':'))+';\n')
