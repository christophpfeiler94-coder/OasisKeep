"""Lays the light man out flat again and paints him from the original's 8K colour: body in 2048 x 2048, hands and forearms in the strip
below (HAND_CHART in src/lod-index.js). Fifth step of make.sh."""
from reduce import *
import io,xatlas
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
z=np.load(WORK+'light.npz');F,part=z['F'],z['part'];W_,H_,ST=2048,2048,256;PAD=3
Nn=norms(u,T);skinp=np.isin(part,[1,2,3,4])
def unwrap(sel,res,scale=1.):
    f=F[sel];k,fi=np.unique(f,return_inverse=True);fi=fi.reshape(-1,3);at=xatlas.Atlas();at.add_mesh(u[k].astype('f4'),fi.astype('u4'),Nn[k].astype('f4'))
    co=xatlas.ChartOptions();co.max_iterations=4;co.max_cost=3.;co.normal_deviation_weight=1.5;co.fix_winding=True;po=xatlas.PackOptions();po.padding=PAD;po.bruteForce=False;po.bilinear=True;po.rotate_charts=True
    return k,at,co,po
# body: one square page, as dense as fits
k,at,co,po=unwrap(~skinp,2048);lo,hi=300.,3000.
for _ in range(11):
    m=(lo+hi)/2;po.texels_per_unit=m;po.resolution=2048;at.generate(co,po)
    if at.atlas_count==1:lo=m
    else:hi=m
po.texels_per_unit=lo;at.generate(co,po);vm,fi,uv=at[0];print('body texels per height',lo,'charts',at.chart_count,'use',at.utilization,at.width,at.height)
bv=k[vm];bf=fi.astype(int);buv=uv*[at.width,at.height]/[2048,2048]*[2048,2048]
# skin: charts laid on shelves
k,at,co,po=unwrap(skinp,2048);po.texels_per_unit=1000;po.resolution=4096;at.generate(co,po);vm,fi,uv=at[0];fi=fi.astype(int);uv=uv*[at.width,at.height]/1000
n,l=cc(sp.coo_matrix((np.ones(len(fi)*2),(np.r_[fi[:,0],fi[:,1]],np.r_[fi[:,1],fi[:,2]])),shape=(len(vm),)*2),directed=False)
ch=[]
for i in range(n):
    q=uv[l==i];best=None
    for t in np.linspace(0,np.pi/2,31):
        M=np.array([[np.cos(t),-np.sin(t)],[np.sin(t),np.cos(t)]]);r=q@M.T;e=np.ptp(r,axis=0)
        if best is None or e.prod()<best[0]:best=(e.prod(),r-r.min(0),e)
    r,e=best[1:]
    if e[1]>e[0]:r=r[:,::-1]*[1,-1];r=r-r.min(0);e=e[::-1] # a turn, no mirror
    ch.append((e[1],e[0],i,r))
ch.sort(key=lambda c:-c[0])
SW=2048-6*34 # the last bit keeps the flat colours of his tools
def shelves(s):
    pos={};x=y=PAD;h=0
    for ch_,cw,i,r in ch:
        w,hh=cw*s+2*PAD,ch_*s+2*PAD
        if x+w>SW:y+=h;x=PAD;h=0
        if y+hh>ST-1:return None
        pos[i]=(x,y);x+=w;h=max(h,hh)
    return pos
lo,hi=200,4000
for _ in range(20):
    m=(lo+hi)/2
    if shelves(m):lo=m
    else:hi=m
pos=shelves(lo);suv=np.zeros_like(uv,dtype=float)
for _,_,i,r in ch:suv[l==i]=r*lo+pos[i]
suv+=[0,2048];print('skin texels per height',lo,'charts',n)
src=np.r_[bv,k[vm]];Fo=np.r_[bf,fi+len(bv)];UV=np.r_[buv,suv];partO=np.r_[np.zeros(len(bf),int),np.ones(len(fi),int)];print('vertices',len(src),'triangles',len(Fo))
# ---- paint
FI0=A['I'].reshape(-1,3);keep=np.array([True]*len(FI0));PX=X;c=np.cross(PX[FI0[:,1]]-PX[FI0[:,0]],PX[FI0[:,2]]-PX[FI0[:,0]]);ar=np.linalg.norm(c,axis=1)/2;tn=c/np.maximum(ar*2,1e-12)[:,None]
rng=np.random.default_rng(1);cnt=np.maximum(3,(ar/ar.sum()*1.6e6)).astype(int);ti=np.repeat(np.arange(len(FI0)),cnt);b=rng.random((len(ti),2));fl=b.sum(1)>1;b[fl]=1-b[fl];b=np.c_[1-b.sum(1),b]
tree=cKDTree((PX[FI0[ti]]*b[:,:,None]).sum(1))
SS=2;Wp,Hp=W_*SS,(H_+ST)*SS;tid=np.full((Hp,Wp),-1,np.int32);bc=np.zeros((Hp,Wp,2),'f4')
for t,(a,b_,c_) in enumerate(UV[Fo]*SS):
    x0,y0=np.floor(np.minimum(np.minimum(a,b_),c_)-3).astype(int);x1,y1=np.ceil(np.maximum(np.maximum(a,b_),c_)+3).astype(int);x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,Wp-1),min(y1,Hp-1)
    xx,yy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);d=(b_[0]-a[0])*(c_[1]-a[1])-(c_[0]-a[0])*(b_[1]-a[1])
    if abs(d)<1e-9:continue
    v=((xx-a[0])*(c_[1]-a[1])-(c_[0]-a[0])*(yy-a[1]))/d;w=((b_[0]-a[0])*(yy-a[1])-(xx-a[0])*(b_[1]-a[1]))/d;q=1-v-w
    e=np.minimum(np.minimum(v,w),q);hgt=abs(d)/max(np.linalg.norm(b_-a),np.linalg.norm(c_-a),np.linalg.norm(c_-b_));inside=e>=-1e-4;near=e*hgt>-3.0
    s=tid[y0:y1+1,x0:x1+1];g=(inside|(near&(s<0)));s[g]=t;bc[y0:y1+1,x0:x1+1][g]=np.c_[v[g],w[g]]
ys,xs=np.where(tid>=0);t=tid[ys,xs];w=bc[ys,xs];w=np.c_[1-w.sum(1),w];P3=u[src][Fo];N3=Nn[src][Fo];pt=(P3[t]*w[:,:,None]).sum(1);nn=(N3[t]*w[:,:,None]).sum(1);nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9
img=np.asarray(Image.open(io.BytesIO(load(os.environ['PEASANT_GLB'])[5])).convert('RGB').resize((4096,4096),Image.LANCZOS)).astype('f4');U0=A['TEXCOORD_0'];out=np.zeros((Hp,Wp,3),'f4');have=np.zeros((Hp,Wp),bool)
for s in range(0,len(pt),1000000):
    q=pt[s:s+1000000];d,i=tree.query(q,k=12,workers=4);tt=ti[i];ok=(tn[tt]*nn[s:s+1000000][:,None]).sum(2)>.25;j=np.where(ok.any(1),ok.argmax(1),0);tt=tt[np.arange(len(q)),j]
    a,b_,c_=(PX[FI0[tt]][:,m] for m in range(3));v0,v1,v2=b_-a,c_-a,q-a;d00,d01,d11,d20,d21=[(x*y).sum(1) for x,y in((v0,v0),(v0,v1),(v1,v1),(v2,v0),(v2,v1))];de=np.maximum(d00*d11-d01*d01,1e-18)
    v=(d11*d20-d01*d21)/de;w_=(d00*d21-d01*d20)/de;W3=np.clip(np.c_[1-v-w_,v,w_],0,1);W3/=W3.sum(1,keepdims=True);tu=(U0[FI0[tt]]*W3[:,:,None]).sum(1)*4096-.5
    x0=np.floor(tu).astype(int);fr=tu-x0;g=lambda dx,dy:img[np.clip(x0[:,1]+dy,0,4095),np.clip(x0[:,0]+dx,0,4095)];fx,fy=fr[:,:1],fr[:,1:]
    out[ys[s:s+1000000],xs[s:s+1000000]]=(g(0,0)*(1-fx)+g(1,0)*fx)*(1-fy)+(g(0,1)*(1-fx)+g(1,1)*fx)*fy
have[ys,xs]=True
# the original has near-black shadows painted under the shirt where it hangs over the belt; bending opens that fold and would show them
step=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
turn=abs(np.arctan2(pt[:,0],pt[:,2]));rim=.633+.0055*step(.3,1.2,turn)+.0025*step(1.6,2.6,turn);k=np.where((pt[:,1]>rim-.003)&(pt[:,1]<.665)&(np.hypot(pt[:,0],pt[:,2])<.15))[0]
c=out[ys[k],xs[k]];lum=c@np.array([.3,.59,.11],'f4');way=step(-.003,.002,pt[k,1]-rim[k])*(1-step(.655,.665,pt[k,1]));lit=np.where(lum<150,150*(np.maximum(lum,4)/150)**.22,lum);linen=np.array([202,145,80],'f4')/155
dark=1-step(60,150,lum);tone=c/np.maximum(lum,4)[:,None]*(1-dark[:,None])+linen*dark[:,None];out[ys[k],xs[k]]=c+way[:,None]*(tone*lit[:,None]-c)
o=out.reshape(H_+ST,SS,W_,SS,3).sum((1,3));h=have.reshape(H_+ST,SS,W_,SS).sum((1,3));o/=np.maximum(h,1)[...,None];m=h>0
from scipy.ndimage import distance_transform_edt
near=distance_transform_edt(~m,return_distances=False,return_indices=True);o=o[near[0],near[1]]
# the plain colours the tools borrow until their own models are there: TEX in src/unit-weapons.js
TEX=dict(steel=(111,62,40),wood=(170,123,75),leather=(150,102,59),straw=(107,75,36),bread=(107,63,39));new={}
for i,(nm,rgb) in enumerate(TEX.items()):
    x=2048-6*34+4+i*34;o[2048+110:2048+142,x:x+32]=rgb;new[nm]=[round((x+16)/2048,4),round((2048+126)/2304,4)];print(nm,new[nm])
Image.fromarray(np.clip(o+.5,0,255).astype('uint8')).save(WORK+'skin.png');np.savez(WORK+'paint.npz',src=src,F=Fo,uv=UV/[W_,H_+ST],part=partO)
