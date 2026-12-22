"""Unroll the four towers of the keep: cast rays at each tower axis, sample its texture and depth. -> tower<i>.png, tower<i>_h.npy"""
import bpy,math,numpy as np,cv2,sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
SRC=sys.argv[1];OUT=sys.argv[2]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=SRC)
o=max((x for x in bpy.data.objects if x.type=='MESH'),key=lambda x:len(x.data.polygons));me=o.data;W=o.matrix_world
v=np.array([W@p.co for p in me.vertices]);t=np.array([p.vertices[:] for p in me.polygons]);uv=np.array([l.uv[:] for l in me.uv_layers[0].data]).reshape(-1,3,2)
tex=cv2.imread(SRC+'.png');H,Wd=tex.shape[:2];bvh=BVHTree.FromPolygons([Vector(p) for p in v],t.tolist())
for i,(sx,sy) in enumerate(((-1,-1),(1,-1),(1,1),(-1,1))):
    # tower axes, read off the straight-on views
    ctr=np.array(((-.236,-.300),(.325,-.304),(.247,.269),(-.241,.300))[i]);r=.096
    PX=2400;z0,z1=.02,.60;hh=int((z1-z0)*PX);mid=math.atan2(sy,sx);span=math.radians(250);ww=int(span*r*PX)
    im=np.zeros((hh,ww,3),np.float32);dp=np.full((hh,ww),np.nan,np.float32)
    for y in range(hh):
        z=z1-(y+.5)/PX
        for x in range(0,ww):
            a=mid+(x/ww-.5)*span;d=Vector((math.cos(a),math.sin(a),0));p=Vector((ctr[0],ctr[1],z))+d*.17
            loc,nn,f,dist=bvh.ray_cast(p,-d,.17)
            if f is None: continue
            A,B,C=v[t[f]];P=np.array(loc);v0,v1,v2=B-A,C-A,P-A;d00,d01,d11,d20,d21=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1;den=d00*d11-d01*d01
            if den==0: continue
            b=(d11*d20-d01*d21)/den;c=(d00*d21-d01*d20)/den;u=uv[f][0]*(1-b-c)+uv[f][1]*b+uv[f][2]*c
            fx,fy=u[0]*Wd-.5,(1-u[1])*H-.5;ix,iy=int(fx),int(fy);wx,wy=fx-ix,fy-iy;ix=min(max(ix,0),Wd-2);iy=min(max(iy,0),H-2);q4=tex[iy:iy+2,ix:ix+2].astype(np.float32)
            im[y,x]=(q4[0,0]*(1-wx)+q4[0,1]*wx)*(1-wy)+(q4[1,0]*(1-wx)+q4[1,1]*wx)*wy;dp[y,x]=.17-dist
    cv2.imwrite(f'{OUT}/tower{i}.png',im.clip(0,255).astype(np.uint8));np.save(f'{OUT}/tower{i}_h.npy',dp)
