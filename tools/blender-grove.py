"""Create original, UV-mapped trees for Oasis Keep with free Blender.

blender --background --factory-startup --python tools/blender-grove.py
Pass -- --blend to save an editable copy in artifacts, or -- --only cypress
to rebuild one plant and keep the others byte for byte. Geometry, wind
weights, atlas coordinates and leaf colours travel together at all LODs.
"""
import bpy
import gzip
import struct
import random
import sys
from pathlib import Path
from math import sin, cos, pi, tau, sqrt
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
UP = Vector((0,0,1))
ZERO = Vector()
WHITE = (1,1,1)
WOOD, BOOT, PINNA, FROND, FRUIT, SPRAY, LEAF, BRIAR, STEM = range(9)
# Left, top, right, bottom on the 4K sheet. All charts have mip gutters.
PALM = (16,18,2032,4078)
BARK = (2064,17,3056,1007)
FIBRE = (2576,3088,3055,4079)
LEAVES = [(49,36,275,309),(318,118,527,362),(25,311,326,672),
          (424,380,611,612),(481,610,775,961),(45,682,256,930)]

def radial(a):
    return Vector((cos(a),sin(a),0))

def tint(c,value):
    return tuple(v*value for v in c)

def chart(rect,u,v):
    x,y,r,b=rect
    return ((x+(r-x)*u)/4096,1-(b+(y-b)*v)/4096)

def sprays(i):
    x=3072+512*(i%2)
    y=3072+512*(i//2)
    return (x+3,y+3,x+509,y+508)

def frac(x):
    return min(1,max(0,x))

def byte(x):
    return int(255*frac(x)+.5)

def subdivision(n):
    return [i/n for i in range(n+1)]

class Tree:
    def __init__(self,lod):
        self.v=[]
        self.data=[]
        self.faces=[]
        self.lod=lod

    def point(self,p,uv,col,kind=WOOD,flex=0,tip=0,phase=0):
        self.v.append(p)
        self.data.append((uv,col,kind,flex,tip,phase))
        return len(self.v)-1

    def bridge(self,left,right):
        for i in range(len(left)-1):
            self.faces.append((left[i],left[i+1],right[i+1],right[i]))

    def tube(self,path,radius,steps,sides,colour,kind=WOOD,rect=BARK,
             motion=lambda t:(0,0,0),noise=0,spin=0):
        last=None
        axis=(path(.01)-path(0)).normalized()
        side=(UP if abs(axis.z)<.87 else Vector((1,0,0))).cross(axis).normalized()
        for j,t in enumerate(subdivision(steps)):
            axis=(path(t+.001)-path(t-.001)).normalized()
            side=(side-axis*side.dot(axis)).normalized()
            other=axis.cross(side).normalized()
            row=[]
            for u in subdivision(sides):
                a=u*tau+spin
                b=1+noise*(.67*sin(a*5+t*8+spin)+.33*cos(a*8-t*13))
                pt=path(t)+(side*cos(a)+other*sin(a))*radius(t)*b
                col=colour(t) if callable(colour) else colour
                row.append(self.point(pt,chart(rect,u,t),col,kind,*motion(t)))
            if last:self.bridge(last,row)
            last=row
        self.faces.append(tuple(last[:-1]))

    def pod(self,p,r,h,c,phase,sides=5):
        bottom=self.point(p-UP*h,chart(FIBRE,.5,0),tint(c,.6),FRUIT,.29,.12,phase)
        top=self.point(p+UP*h,chart(FIBRE,.5,1),c,FRUIT,.26,.1,phase)
        last=None
        for j,z in enumerate([-.48,.45]):
            ring=[self.point(p+radial(i*tau/sides)*r+UP*h*z,chart(FIBRE,i/sides,j*.3+.4),
                             c,FRUIT,.26,.11,phase) for i in range(sides)]
            ring.append(ring[0])
            if last:self.bridge(last,ring)
            for i in range(sides):
                self.faces.append((ring[i],ring[i+1],top) if j else (ring[i+1],ring[i],bottom))
            last=ring

    def date(self,p,r,h,axis,c,phase):
        # One date is eight faces: it is seen by the hundred, never alone.
        axis=axis.normalized()
        side=axis.cross(Vector((1,0,0)) if abs(axis.x)<.8 else UP).normalized()
        other=axis.cross(side)
        dark=(c[0]*.62,c[1],c[2])
        low=self.point(p-axis*h,chart(FIBRE,.5,.2),dark,FRUIT,.33,.13,phase)
        high=self.point(p+axis*h,chart(FIBRE,.5,.8),c,FRUIT,.31,.1,phase)
        ring=[self.point(p-axis*h*.12+(side*cos(i*pi/2)+other*sin(i*pi/2))*r,chart(FIBRE,.2+.2*i,.45),
                         c,FRUIT,.32,.12,phase) for i in range(4)]
        for i in range(4):
            self.faces.append((ring[i],ring[(i+1)%4],high))
            self.faces.append((ring[(i+1)%4],ring[i],low))

    def write(self,name):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.v,[],self.faces)
        mesh.update()
        if mesh.validate():raise ValueError(name+' has invalid geometry')
        mesh.uv_layers.new(name='Packed atlas')
        layer=mesh.uv_layers.active
        for loop in mesh.loops:
            layer.data[loop.index].uv=self.data[loop.vertex_index][0]
        paint=mesh.color_attributes.new(name='Season',type='FLOAT_COLOR',domain='POINT')
        for i,(_,col,*_) in enumerate(self.data):paint.data[i].color=(*col,1)
        for j,key in enumerate(['Plant part','Flex','Flutter','Phase']):
            attr=mesh.attributes.new(name=key,type='FLOAT',domain='POINT')
            for i,values in enumerate(self.data):attr.data[i].value=values[j+2]
        for poly in mesh.polygons:poly.use_smooth=True
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(MAT)
        mesh.calc_loop_triangles()
        count=len(mesh.vertices)
        assert count<65536
        print(name,count,'vertices',len(mesh.loop_triangles),'triangles',flush=True)
        records=bytearray(struct.pack('<16sII',name.encode(),count,len(mesh.loop_triangles)*3))
        for vertex,item in zip(mesh.vertices,self.data):
            uv,col,kind,flex,tip,phase=item
            x,y,z=vertex.co
            records.extend(struct.pack('<hhhHHBBBBBBBB',
                round(x*8192),round(z*8192),-round(y*8192),
                round(uv[0]*65535),round(uv[1]*65535),
                *(byte(c*.5) for c in col),kind,byte(flex),byte(tip),byte(phase%1),0))
        for face in mesh.loop_triangles:
            records.extend(struct.pack('<HHH',*face.vertices))
        return records,obj

def boots(tree,trunk,radius,seed,size):
    # Overlapping, old leaf bases form a raised fibonacci lattice near the
    # crown. Each cut face tapers toward the trunk and has its own UV island.
    if tree.lod==2:return
    rng=random.Random(seed+5)
    count=161 if not tree.lod else 69
    for j in range(count):
        q=(j+.5)/count
        t=.205+.784*q**.72+rng.uniform(-.011,.011)
        angle=2.39996323*j+seed+rng.uniform(-.103,.103)
        if t<.51 and rng.random()<.54:continue
        d=radial(angle)
        side=radial(angle+pi/2)
        r=radius(t)
        lift=(.009+.03*t**3)*size*rng.uniform(.71,1.27)
        colour=tint((1.2,1.13,1.01),rng.uniform(.62,1.46))
        height=rng.uniform(.66,1.15)
        vertices=[(-.83,-.006,.04),(-.38,.014,.86),(.36,.009,1.1),
                  (.84,-.01,.03),(.03,-.057,-.28),(.01,-.015,1.36)]
        region=PALM if j%4 else FIBRE
        u0=rng.random()*.71
        v0=.19+rng.random()*.66
        group=[]
        for i,(l,h,o) in enumerate(vertices):
            pt=trunk(t+h*height)+d*(r+o*lift)+side*l*r*(.76 if tree.lod else .62)
            uv=chart(region,u0+.13+l*.143,v0+h*2.7)
            col=tint(colour,[.68,1.28,1.14,.6,.21,.77][i])
            group.append(tree.point(pt,uv,col,BOOT))
        a,b,c,e,f,m=group
        tree.faces.extend([(a,f,m),(m,f,e),(b,a,m),(b,m,c),(c,m,e)])
        if not tree.lod and t>.67 and j%2==0:
            # Broken fibres left where the oldest leaf bases were removed.
            origin=tree.v[m]
            for _ in range(rng.randrange(2,6)):
                p=origin+side*rng.uniform(-.011,.011)*size
                mid=p+size*(d*rng.uniform(.004,.023)+UP*rng.uniform(-.04,.008))
                tip=mid+size*(side*rng.uniform(-.019,.02)-UP*rng.uniform(.022,.102))
                w=side*size*.0019
                ids=[tree.point(point,chart(FIBRE,k%2,.97-(k//2)*.42),tint(colour,1.72),BOOT)
                     for k,point in enumerate([p-w,p+w,mid-w,mid+w,tip])]
                tree.faces.extend([(ids[0],ids[1],ids[3],ids[2]),(ids[2],ids[3],ids[4])])

def fruit(tree,start,size,seed):
    if tree.lod==2:return
    rng=random.Random(seed+904)
    for k in range(5):
        a=k*tau/5+seed
        axis=radial(a)
        end=start+size*(axis*rng.uniform(.159,.216)-UP*rng.uniform(.24,.309))
        def stalk(t):
            return start.lerp(end,t)+size*(UP*.095+axis*.045)*sin(t*pi)
        tree.tube(stalk,lambda t:size*(.009-.005*t),4,4,(1.72,1.2,.35),STEM,FIBRE,
                  lambda t:(t*.29,0,k*.2))
        if tree.lod:
            tree.pod(end-UP*.054*size,size*.041,size*.083,(1.7,.76,.19),k*.2)
            continue
        for j in range(31):
            t=j/31
            pos=end+size*(radial(j*2.39996323)*(.021+.018*sin(pi*t))-UP*(t*.141))
            tree.pod(pos,.013*size,.021*size,rng.choice([(1.73,.65,.16),(1.41,.4,.09),
                      (1.74,1.1,.23),(1.35,.51,.22)]),k*.2,4)

def bunches(tree,start,size,seed):
    # The heavy crop of a tended palm. Each bunch hangs on a thick, arching
    # stalk that ends in a broom of thin strands, with the dates threaded
    # along every strand. Red says how bright a date is and blue how dark it
    # ripens, because the crop shader paints the season itself.
    if tree.lod==2:return
    rng=random.Random(seed+1904)
    for k in range(7):
        a=k*tau/7+seed+rng.uniform(-.16,.16)
        axis,side=radial(a),radial(a+pi/2)
        phase=k*.143
        reach=rng.uniform(.31,.41)
        end=start+size*(axis*reach-UP*rng.uniform(.08,.16))
        ripe=rng.uniform(.1,.75)
        def stalk(t):
            return start+axis*size*.035+(end-start-axis*size*.035)*t+UP*size*.17*sin(t*pi)*(1-.3*t)
        tree.tube(stalk,lambda t:size*(.0155-.006*t),7 if not tree.lod else 3,6 if not tree.lod else 3,
                  (1.93,1.27,.31),STEM,FIBRE,lambda t:(t*.27,0,phase))
        if tree.lod:
            # From the middle distance a bunch is a dozen clusters, ragged below.
            for j in range(12):
                t=(j+.5)/12
                spot=end+axis*size*.018+radial(j*2.39996323+k)*size*(.03+.05*sin(pi*min(1,t*1.2)))-UP*size*(.01+.235*t)
                tree.date(spot,size*.026,size*rng.uniform(.036,.05),radial(j*1.7)*.3+UP,
                          (rng.uniform(1.0,1.7),.8,frac(ripe+rng.uniform(-.2,.24))),phase)
            continue
        for j in range(17):
            turn=radial(j*2.39996323+k)
            spread=size*(.014+.068*sqrt((j+.5)/17))
            length=size*rng.uniform(.19,.29)*(1-.19*(j+.5)/17)
            root=stalk(1-.13*rng.random())
            def strand(t):
                return root+turn*spread*sin(min(1,t*1.35)*pi/2)+axis*size*.03*t+UP*size*(.035*sin(pi*min(1,2*t)))-UP*length*max(0,t)**1.25
            tree.tube(strand,lambda t:size*(.0032-.0014*t),5,3,(1.86,1.36,.42),STEM,FIBRE,
                      lambda t:(.27+.06*t,.09*t,phase))
            for i in range(7):
                t=.3+.7*(i+rng.random()*.6)/7
                d=radial(i*2.39996323+j)
                tree.date(strand(t)+d*size*.0105,size*rng.uniform(.0106,.0138),size*rng.uniform(.0185,.0235),
                          d*.42+UP,(rng.uniform(1.02,1.74),.8,frac(ripe+rng.uniform(-.2,.24))),phase)

def palm(tree,base,size,bend,seed,height=1.59,dates=True,head=38,tended=False):
    lod=tree.lod
    axis=radial(seed*1.93)
    def trunk(t):
        return base+size*(UP*(height*t-.041)+axis*(bend*t*(1.9-.9*t))
            +radial(seed)*(sin(t*pi)*.046))
    def radius(t):
        return size*(.066+.023*t**5+.039*(1-t)**12+.0032*sin(24*t+seed))
    tree.tube(trunk,radius,[30,11,5][lod],[18,10,6][lod],
              lambda t:tint((.87,.86,.81),.64+.44*frac(t*3)-.29*t**9),WOOD,PALM,
              noise=.075,spin=seed)
    boots(tree,trunk,radius,seed,size)
    # A flared base hides the junction with the ground, including at a slope.
    if not lod:
        for i in range(13):
            d=radial(i*2.39+seed)
            tree.tube(lambda t:trunk((.077+.015*sin(i*3))*(1-t))+d*size*(.058+(.097+.022*cos(i))*t*t),
                      lambda t:size*(.029-.018*t),6,6,(.79,.73,.68),WOOD,PALM)
    start=trunk(1)
    if tended:bunches(tree,start,size,seed)
    elif dates:fruit(tree,start,size,seed)
    for k in range(head):
        # Same spine, age, tint, twist and placement at all three distances.
        if lod==2 and k%3==1:continue
        rng=random.Random(seed*213+k*17)
        tier=(k+.5)/head
        a=k*2.39996323+seed+rng.uniform(-.135,.135)
        along,across=radial(a),radial(a+pi/2)
        reach=rng.uniform(.85,1.05)
        radius2=reach*(.81+.21*sin(pi*tier)-.611*tier**3)*size
        fall=(1.03-.71*tier)*size
        arch=reach*(.35+.96*tier)*size
        twist=rng.uniform(-.11,.11)
        phase=rng.random()
        sign=1 if twist>0 else -1
        foot=start+along*size*.03-UP*size*(1-tier)*.17
        def path(t):
            return foot+along*radius2*(t+.096*sin(pi*t))+UP*(arch*t-fall*t*t)+across*size*twist*t*t
        def weigh(t,tip=0):
            return (frac(.055+.89*t**1.54),tip,phase)
        # The waxy upper blades are blue-green. Dry outer fronds curl under
        # and darken where the leaflets meet the stem.
        if tier<.145:
            tint0=rng.choice([(1.28,.63,.24),(1.39,.77,.41),(.84,.54,.27)])
        elif tier<.78:
            tint0=rng.choice([(.53,.87,.94),(.47,.78,.85),(.69,1.01,.92),(.42,.69,.76),(.69,.94,.72)])
        else:tint0=rng.choice([(.92,1.13,.77),(1.04,1.18,.74),(.89,1.08,.7)])
        tint0=tint(tint0,rng.uniform(.76,1.15))
        if not lod:
            tree.tube(path,lambda t:size*(.014-.0133*t),13,5,(1.33,1.32,.81),BOOT,FIBRE,
                      lambda t:weigh(t),noise=.03,spin=a)
            pairs=rng.randrange(27,35)
            for i in range(pairs):
                for side in (-1,1):
                    t=.104+.864*(i+rng.random()*.79)/pairs
                    if rng.random() < (.21 if tier<.14 else .047):continue
                    root=path(t)
                    ax=(path(t+.01)-path(t-.01)).normalized()
                    length=.247*size*(.32+.68*sin(pi*t)**.61)*rng.uniform(.79,1.133)
                    if rng.random()<.064:length*=rng.uniform(.23,.66)
                    half=.0119*size*(1-.44*t)*rng.uniform(.72,1.16)
                    tip=root+length*(side*across*rng.uniform(.68,1.02)+ax*(.39+.38*t+rng.uniform(-.07,.102))
                                    +UP*(tier*.89-rng.uniform(.39,1.02)-t*.116))
                    spine=(ax-side*across*.42).normalized()
                    fold=(tip-root).normalized().cross(spine).normalized()
                    if fold.z<0:fold=-fold
                    bendleaf=UP*length*rng.uniform(.085,.245)+along*twist*length*.27
                    angle=rng.uniform(-.77,.77)
                    col=tint(tint0,rng.uniform(.74,1.23))
                    left=2048+128*rng.randrange(4)
                    region=(left+5,3080,left+123,4089)
                    last=None
                    for v in (0,.32,.6,.84):
                        centre=root.lerp(tip,v)+bendleaf*sin(pi*v)
                        w=half*(.68+.46*sin(pi*v))*(1-.57*v*v)
                        ridge=centre+fold*(.44*w)
                        edge=(spine*cos(v*angle)+fold*sin(v*angle))*w
                        strip=[]
                        for j,pt in enumerate([centre-edge,ridge,centre+edge]):
                            uv=chart(region,.5*j,v)
                            c=tint(col,(.63+.45*v)*(1.08 if j==1 else 1))
                            strip.append(tree.point(pt,uv,c,PINNA,*weigh(t,v)))
                        if last:tree.bridge(last,strip)
                        last=strip
                    end=tree.point(tip,chart(region,.5,1),tint(col,1.1),PINNA,*weigh(t,1))
                    tree.faces.extend([(last[0],last[1],end),(last[1],last[2],end)])
        else:
            # Fold the alpha chart on both sides of the actual rachis.
            # Keeping a lit lower face is critical when orbiting the grove.
            x0=2048+1024*(k%2)
            region=(x0+2,1026,x0+1022,3070)
            last=None
            for t in subdivision(9 if lod==1 else 5):
                row=[]
                for b in (-1,0,1):
                    w=abs(b)
                    centre=path(t)
                    pos=centre+across*b*size*.248+UP*size*w*(.125*tier-.162-.027*t)
                    pos+=along*size*twist*(t*w*.6)
                    uv=chart(region,.5+.5*b,t)
                    row.append(tree.point(pos,uv,tint(tint0,.64+t*.47),FROND,*weigh(t,w*.82)))
                if last:tree.bridge(last,row)
                last=row

def fan(tree,base,axis,side,size,width,rect,colour,kind,phase,steps=2,bend=.24,flex=.52):
    # A bent, two-sided leaf or a compound spray. Keep a distinct ridge
    # down the midrib for close leaves, never a camera-facing rectangle.
    across=side.normalized()
    down=axis.normalized().cross(across).normalized()
    if down.z>0:down=-down
    last=None
    for t in subdivision(steps):
        row=[]
        for i in ((-1,0,1) if steps>1 else (-1,1)):
            f=abs(i)
            pt=base+axis*size*t+across*i*size*width*.5+down*(f*width*.065+bend*(t*t-t))*size
            value=.69+.43*t
            row.append(tree.point(pt,chart(rect,.5+i*.5,t),tint(colour,value),kind,flex*.62+flex*.38*t,.12+.88*t,phase))
        if last:tree.bridge(last,row)
        last=row

def bush(tree,seed,spread,dry=False,silver=False):
    rng=random.Random(seed)
    lod=tree.lod
    n=[17,12,6][lod]
    for j in range(n):
        a=j*2.39996323+seed
        d=radial(a)
        side=radial(a+1.57)
        tilt=rng.uniform(.25,.97)
        end=spread*d*tilt+UP*(.34-.18*tilt+rng.uniform(-.05,.05))
        base=-UP*.024+d*.033
        phase=j*.718
        def wood(t):
            return base.lerp(end,t)+side*.035*sin(t*pi)+UP*sin(t*4)*.042
        if lod<2:tree.tube(wood,lambda t:.0084-.0065*t,4 if not lod else 2,5 if not lod else 3,
                           (.94,.83,.75),motion=lambda t:(t*.38,0,phase))
        if dry or lod>0:
            spr=3 if dry and j%4 else j%3
            colour=(1.34,.99,.67) if dry else ((1.24,1.11,1.58) if silver else (.92,.94,.79))
            pos=wood(.22) if lod<2 else base
            axis=(end-pos).normalized()
            fan(tree,pos,axis,side,(end-pos).length+.13,.91,sprays(spr),colour,
                BRIAR if spr==3 else SPRAY,phase,1 if lod==2 else 2,.48,.41)
        if not lod:
            for k in range(5 if dry else 11):
                t=.43+.53*k/11
                pos=wood(t)
                r=k*2.39996323+phase
                length=(.055+.039*rng.random())*(.63 if dry else 1)
                axis=radial(r)*.89+UP*rng.uniform(-.25,.84)
                l,u,x,y=rng.choice(LEAVES)
                tint0=(1.32,.63,.36) if dry else ((1.22,1.17,1.63) if silver else (.83,1.05,.88))
                fan(tree,pos,axis,radial(r+pi/2),length,.64,(3072+l,u,3072+x,y),
                    tint(tint0,rng.uniform(.72,1.23)),LEAF,phase,2,.48,.52*t)
                if silver and k%4==0:
                    tree.pod(pos+axis*length*.53,.006,.007,(1.7,1.37,.7),phase,4)

def acacia(tree,seed=550):
    # A forked umbrella tree for the dry margins. The main branches,
    # fork points and canopy masses are preserved across the three LODs.
    lod=tree.lod
    def trunk(t):
        return Vector((.102*sin(t*2.7),.12*t-.067*sin(t*pi),.964*t-.048))
    tree.tube(trunk,lambda t:.106-.062*t+.047*cos(t*pi*4)*(1-t)**3,
              [19,7,4][lod],[16,8,5][lod],(1.09,1.02,1.01),noise=.154)
    if not lod:
        for i in range(8):
            root=radial(2.4*i)
            tree.tube(lambda t:trunk((.31+.054*sin(i*3))*(1-t))+root*(.052+(.234+.069*cos(i))*t**3)
                      -UP*(.073*t**3)+radial(1.7*i)*.044*sin(4*t),
                      lambda t:.056-.033*t,10,7,(1.02,.94,.87),noise=.16)
    colour=(1.03,1,.91)
    for i in range(10):
        rng=random.Random(seed+119*i)
        a=i*2.39996323+rng.uniform(-.24,.24)
        d=radial(a)
        y=radial(a+pi/2)
        q=(i+1)/10
        pos=trunk(.38+.61*q)
        tip=pos+d*(1.19-.82*q*q)*rng.uniform(.83,1.17)+UP*(1.033-.495*q+rng.uniform(-.114,.128))
        freq=rng.uniform(1.03,2.77)*pi
        bend=rng.uniform(-.171,.177)
        lift=rng.uniform(-.098,.041)
        def limb(t):
            k=t*(1+.138*sin(t*pi))
            return pos.lerp(tip,k)+UP*(lift*sin(freq*t)+.013*sin(t*freq*2.28)-.084*sin(t*pi))+y*bend*sin(t*5)
        tree.tube(limb,lambda t:(.058-.046*t)*(1.12-.38*q),[14,6,3][lod],[9,6,4][lod],colour,noise=.12,
                  motion=lambda t:(t*.16,0,q))
        for j in range(5):
            branch=random.Random(seed+809*i+1741*j)
            angle=a+(j-2)*.92+branch.uniform(-.43,.45)
            axis=radial(angle)
            side=radial(angle+pi/2)
            start=limb(.418+.139*j)
            end=start+axis*branch.uniform(.11,.41)+UP*branch.uniform(.086,.311)
            twist=branch.uniform(-.064,.076)
            phase=2.76*i+.623*j
            def twig(t):
                return start.lerp(end,t)+side*twist*sin(t*6)+UP*.041*sin(3.14*t)
            if lod<2:tree.tube(twig,lambda t:.017-.013*t,6 if not lod else 2,5 if not lod else 3,colour,
                              motion=lambda t:(.16+.19*t,0,phase))
            for k in range([11,6,3][lod]):
                r=phase+2.39996323*k
                l=radial(r)
                length=rng.uniform(.199,.391)*[1,1.25,1.52][lod]
                normal=(l*.89+UP*rng.uniform(-.35,1.21)).normalized()
                startleaf=twig(.58+.42*(k%3)/2)
                tint0=tint((.91,1.043,.97),rng.uniform(.71,1.16))
                fan(tree,startleaf,normal,radial(r+pi/2),length,.776,sprays((i+j+k)%3),
                    tint0,SPRAY,phase+k*.04,2 if not lod else 1,.39,.64)
                if not lod and k%3==0:
                    c,d0,e,f=rng.choice(LEAVES)
                    fan(tree,end,l+UP*.45,radial(r+pi/2),.074,.78,
                        (3072+c,d0,3072+e,f),tint0,LEAF,phase,2,.35,.68)

def cypress(tree,seed=367):
    # The slender cypress of a Persian court. Hundreds of plumes stand on a
    # dark, closed heart and point upward, so that the outline is feathered
    # and the crown never shows daylight. A plume is a spray of folded
    # needles from close by and one bent, cut-out card from further off, on
    # the same foot and with the same colour at every distance.
    lod=tree.lod
    high,wide,foot=2.4,.262,.13
    def lean(t):
        return Vector((.022*sin(t*2.6+1),.019*sin(t*3.1),0))*t
    def girth(t):
        # Full a third of the way up, then drawn out to a long point.
        return wide*(sin(pi*min(.5,.13+t*1.1))**.8 if t<.336 else (1-((t-.336)/.69)**1.75))
    tree.tube(lambda t:UP*(-.05+.42*t),lambda t:.046-.012*t+.03*(1-t)**6,[6,3,1][lod],[11,7,4][lod],
              (.92,.84,.78),noise=.11)
    # The heart takes the leaf grain, almost black, as deep shade.
    def heart(t):
        return girth(t)*[.74,.86,.95][lod]*(1+.07*sin(t*31+seed))*min(1,.12+t*9)
    tree.tube(lambda t:UP*(foot+.02+(high-foot-.12)*t)+lean(t),heart,[26,13,6][lod],[14,9,6][lod],
              lambda t:tint((.145,.19,.2),(.75+.5*t)*(1.75 if lod else 1.15)),PINNA,(2053,3300,2167,4000),
              lambda t:(.03+.2*t*t,0,0),noise=.12)
    count=400
    for k in range(count):
        rng=random.Random(seed*31+k*13)
        if lod==2 and k%3 and k<count-14:continue
        t=((k+.5)/count)**.86
        a=k*2.39996323+rng.uniform(-.2,.2)
        out,across=radial(a),radial(a+pi/2)
        r=girth(t)
        length=(.31-.13*t)*rng.uniform(.74,1.16)
        start=UP*(foot+(high-foot-.2)*t)+lean(t)+out*r*rng.uniform(.6,.76)
        axis=(UP+out*rng.uniform(.1,.42)*(1-.7*t)+across*rng.uniform(-.17,.17)).normalized()
        if t<.07:axis=(axis+out*.5-UP*.25).normalized()
        phase=rng.random()
        flex=.05+.3*t*t
        # Blue-green in the shade of older sprays, yellow-green where new.
        young=rng.random()**2.2
        colour=tint((.315+.15*young,.345+.11*young,.47-.08*young),rng.uniform(.9,1.48)*(.82+.3*t))
        if lod:
            fan(tree,start-axis*length*.12,axis,across,length*[1,1.26,1.62][lod],[0,.74,.92][lod],
                (2050+1024*(k%2),1026,3070+1024*(k%2),3070),(colour[0]*.62,colour[1]*.78,colour[2]*.86),FROND,phase,
                2 if lod==1 else 1,.1,flex)
            continue
        side=(across+out*rng.uniform(-.5,.5)).normalized()
        depth=axis.cross(side).normalized()
        blades=12
        for i in range(blades):
            q=(i+.35)/blades
            turn=(1 if i%2 else -1)
            root=start+axis*length*q*.72+out*.02*sin(q*pi)
            swing=(1-.62*q)*rng.uniform(.5,.86)
            aim=(axis+side*turn*swing+depth*rng.uniform(-.34,.34)).normalized()
            if i==blades-1:aim=axis
            reach=length*(.42-.2*q)*rng.uniform(.8,1.2)
            half=reach*rng.uniform(.115,.16)
            flat=aim.cross(depth).normalized()
            fold=flat.cross(aim).normalized()
            left=2048+128*rng.randrange(4)
            region=(left+5,3230,left+123,4089)
            shade=tint(colour,(.72+.5*q)*rng.uniform(.8,1.2))
            rows=[]
            for v,w in ((0,.55),(.46,1)):
                centre=root+aim*reach*v
                rows.append([tree.point(centre+flat*half*w*j+fold*half*w*(.42 if not j else 0),
                                        chart(region,.5+.5*j,v),tint(shade,.68+.5*v),PINNA,
                                        flex,.1+.35*v*q,phase) for j in (-1,0,1)])
            tree.bridge(*rows)
            end=tree.point(root+aim*reach+UP*reach*.1,chart(region,.5,1),tint(shade,1.3),PINNA,flex,.5*q+.1,phase)
            tree.faces.extend([(rows[1][0],rows[1][1],end),(rows[1][1],rows[1][2],end)])

bpy.ops.wm.read_factory_settings(use_empty=True)
MAT=bpy.data.materials.new('Grove • bark, fronds and leaf sprays')
MAT.use_nodes=True
nodes=MAT.node_tree.nodes
bsdf=nodes.get('Principled BSDF')
links=MAT.node_tree.links
img=nodes.new('ShaderNodeTexImage')
img.location=(-870,400)
img.image=bpy.data.images.load(str(ROOT/'assets/materials/grove.webp'))
season=nodes.new('ShaderNodeVertexColor')
season.layer_name='Season'
season.location=(-840,60)
mix=nodes.new('ShaderNodeMixRGB')
mix.blend_type='MULTIPLY'
mix.inputs[0].default_value=1
mix.location=(-420,400)
links.new(img.outputs['Color'],mix.inputs[1])
links.new(season.outputs['Color'],mix.inputs[2])
links.new(mix.outputs['Color'],bsdf.inputs['Base Color'])
links.new(img.outputs['Alpha'],bsdf.inputs['Alpha'])
surface=nodes.new('ShaderNodeTexImage')
surface.image=bpy.data.images.load(str(ROOT/'assets/materials/grove-surface.webp'))
surface.image.colorspace_settings.name='Non-Color'
surface.image.alpha_mode='CHANNEL_PACKED'
surface.location=(-870,-248)
separate=nodes.new('ShaderNodeSeparateColor')
separate.location=(-555,-223)
combine=nodes.new('ShaderNodeCombineColor')
combine.location=(-374,-230)
combine.inputs[2].default_value=1
normal=nodes.new('ShaderNodeNormalMap')
normal.location=(-205,-230)
links.new(surface.outputs[0],separate.inputs[0])
links.new(separate.outputs[0],combine.inputs[0])
links.new(separate.outputs[1],combine.inputs[1])
links.new(combine.outputs[0],normal.inputs['Color'])
links.new(separate.outputs[2],bsdf.inputs['Roughness'])
links.new(normal.outputs[0],bsdf.inputs['Normal'])
names=['palm','palm2','palmcluster','acacia','shrub','shrub2','scrubpatch','datepalm','cypress']
target=ROOT/'assets/models/grove.bin'
only=sys.argv[sys.argv.index('--only')+1] if '--only' in sys.argv else None
if only and only not in names:raise ValueError('no plant is called '+only)
kept={}
if only:
    old=gzip.decompress(target.read_bytes())
    p=6
    while p<len(old):
        label,count,corners=struct.unpack_from('<16sII',old,p)
        end=p+24+18*count+2*corners
        kept[label.split(b'\0')[0].decode()]=old[p:end]
        p=end
data=bytearray(struct.pack('<4sH',b'OGV1',3*len(names)))
for k,name in enumerate(names):
    for lod in range(3):
        if only and name!=only:
            data.extend(kept[name+str(lod)])
            continue
        model=Tree(lod)
        if name=='palm':palm(model,ZERO,1,.083,821,1.63)
        if name=='palm2':palm(model,ZERO,1.057,.325,107,1.853,False,36)
        if name=='palmcluster':
            palm(model,ZERO,1.02,.148,41,1.61,True,34)
            palm(model,Vector((-.286,-.147,0)),.72,.24,53,1.33,False,27)
        if name=='datepalm':palm(model,ZERO,.91,0,887,1.49,True,26,tended=True)
        if name=='cypress':cypress(model)
        if name=='shrub':bush(model,4,.26)
        if name=='shrub2':bush(model,47,.34,dry=True)
        if name=='scrubpatch':bush(model,712,.351,silver=True)
        if name=='acacia':acacia(model)
        record,obj=model.write(name+str(lod))
        data.extend(record)
        obj.location=(k*4,lod*4,0)
target.write_bytes(gzip.compress(data,compresslevel=9,mtime=0))
print(target,target.stat().st_size,flush=True)
if '--blend' in sys.argv:
    (ROOT/'artifacts').mkdir(exist_ok=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'artifacts/OasisKeep-Grove.blend'),compress=True)
