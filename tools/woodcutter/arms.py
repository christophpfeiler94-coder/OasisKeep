"""The arms of the first-person woodcutter: cut from the rigged original, both fists shut round the haft of the axe until the
skin touches the wood, the skin rounded for a view from a hand's breadth away, and its pictures packed anew. See make.sh."""
import sys,os,io,json,struct,numpy as np
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../peasant'))
from fit import *
from fingers import Hand
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
RAD=.0108 # of the haft where he holds it, for a man of height 1 (axe.py)
OUT=WORK+'fp/';os.makedirs(OUT,exist_ok=True)
G={}
for s in 'rl':
    f=WORK+f'fp-grip-{s}.npy'
    if not os.path.exists(f):np.save(f,Hand(s).grip(RAD),allow_pickle=True)
    G.update(np.load(f,allow_pickle=True).item())
R,p=pose(G,np.zeros(3))
N=A['NORMAL'].astype(float);P,_=skin(R,p,X,dense0);Nn=np.einsum('vj,jab,vb->va',dense0,R,N);Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-12
# what moves with what: shoulder to elbow, elbow, two parts of the turning forearm, the hand with its closed fingers
BONES=[(n+'_'+s) for s in 'rl' for n in('upperarm','lowerarm','lowerarm_twist_02','lowerarm_twist_01','hand')]
to={}
for k,b in enumerate(BONES):
    for i in range(nj):
        if isdesc(i,ix[b]):to[i]=k # the deepest wins: BONES runs from the shoulder outwards
W=np.zeros((len(X),len(BONES)))
for i,k in to.items():W[:,k]+=dense0[:,i]
arm=W.sum(1);I=A['I'];I=I[(arm[I]>.55).all(1)];W/=np.maximum(W.sum(1,keepdims=True),1e-9)
UV=A['TEXCOORD_0'].astype(float)
def refine(I,P,N,W,UV,pick):
    """PN triangles: every edge gets a middle that lies on the curve its two normals ask for"""
    E={};n=len(P);P=list(P);N=list(N);W=list(W);UV=list(UV);T=[]
    def mid(a,b):
        k=(a,b) if a<b else (b,a)
        if k not in E:
            d=P[b]-P[a];wa=d@N[a];wb=-d@N[b];m=(P[a]+P[b])/2-(wa*N[a]+wb*N[b])/8
            v=2*(d@(N[a]+N[b]))/max(d@d,1e-14);q=N[a]+N[b]-v*d*.5;q=q/max(np.linalg.norm(q),1e-12)
            E[k]=len(P);P.append(m);N.append(q);W.append((W[a]+W[b])/2);UV.append((UV[a]+UV[b])/2)
        return E[k]
    for t,(a,b,c) in enumerate(I):
        if not pick[t]:T.append((a,b,c));continue
        x,y,z=mid(a,b),mid(b,c),mid(c,a);T+=[(a,x,z),(x,b,y),(z,y,c),(x,y,z)]
    return np.array(T),np.array(P),np.array(N),np.array(W),np.array(UV)
# one normal for corners that lie on each other, or the curve would tear the skin along the seams of the picture
key=np.unique(np.round(X*60000).astype(int),axis=0,return_inverse=True)[1].ravel();q=np.zeros((key.max()+1,3));np.add.at(q,key,Nn);Nn=q[key];Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-12
fine=lambda I,W:(W[:,[1,2,3,4,6,7,8,9]].sum(1)[I]>.4).any(1)
hand=lambda I,W:(W[:,[4,9]].sum(1)[I]>.3).any(1)
# islands of the picture, before the corners multiply
root=np.arange(len(X))
def find(a):
    while root[a]!=a:root[a]=root[root[a]];a=root[a]
    return a
for t in I:
    for a,b in((t[0],t[1]),(t[1],t[2])):
        a,b=find(a),find(b)
        if a!=b:root[a]=b
isl=np.array([find(a) for a in range(len(X))])
SIZE=2048;PAD=5;src=8192;boxes=[]
for k in np.unique(isl[I[:,0]]):
    m=np.zeros(len(X),bool);m[I[isl[I[:,0]]==k].ravel()]=True;u=UV[m];lo=np.floor(u.min(0)*src)-1;hi=np.ceil(u.max(0)*src)+1;w=W[m].mean(0)
    boxes.append([k,lo,hi,1. if w[4]+w[9]>.5 else .62 if w[[1,2,3,6,7,8]].sum()>.5 else .27])
def pack(scale):
    x=y=row=0;at={}
    for k,lo,hi,s in sorted(boxes,key=lambda b:-(b[2][1]-b[1][1])*b[3]):
        w,h=np.ceil((hi-lo)*s*scale).astype(int)+2*PAD
        if x+w>SIZE:x=0;y+=row;row=0
        if y+h>SIZE or w>SIZE:return None
        at[k]=(x+PAD,y+PAD,s*scale);x+=w;row=max(row,h)
    return at
scale=1.
while (at:=pack(scale)) is None:scale*=.97
print(len(boxes),'islands, hands at',round(scale,2),'of the original picture')
raw=open(os.environ['PEASANT_GLB'],'rb').read();n=struct.unpack('<I',raw[12:16])[0];j=json.loads(raw[20:20+n]);base=20+n+8
def image(tex):
    b=j['bufferViews'][j['images'][j['textures'][tex['index']]['source']]['bufferView']];return Image.open(io.BytesIO(raw[base+b.get('byteOffset',0):][:b['byteLength']])).convert('RGB').resize((src,src),Image.LANCZOS)
mat=j['materials'][0];UV2=UV.copy()
for name,tex,fill in(('colour',mat['pbrMetallicRoughness']['baseColorTexture'],(120,85,60)),('normal',mat['normalTexture'],(128,128,255))):
    im=image(tex);out=Image.new('RGB',(SIZE,SIZE),fill)
    for k,lo,hi,s in boxes:
        x,y,f=at[k];g=PAD/f;w,h=np.ceil((hi-lo)*f).astype(int)+2*PAD
        out.paste(im.crop((int(lo[0]-g),int(lo[1]-g),int(lo[0]-g+w/f),int(lo[1]-g+h/f))).resize((int(w),int(h)),Image.LANCZOS),(int(x-PAD),int(y-PAD)))
    out.save(OUT+name+'.png')
for k,lo,hi,s in boxes:
    m=isl==k;x,y,f=at[k];UV2[m]=(np.array([x,y])+(UV[m]*src-lo)*f)/SIZE
T,P,Nn,W,UV2=refine(I,P,Nn,W,UV2,np.ones(len(I),bool));T,P,Nn,W,UV2=refine(T,P,Nn,W,UV2,fine(T,W))
use=np.unique(T);new=np.full(len(P),-1);new[use]=np.arange(len(use));T=new[T];P,Nn,W,UV2=(a[use] for a in(P,Nn,W,UV2))
o=np.argsort(-W,axis=1)[:,:4];w4=np.take_along_axis(W,o,1);w4/=w4.sum(1,keepdims=True)
np.savez(OUT+'arms.npz',T=T,P=P,N=Nn,UV=UV2,J=o,W=w4)
info=dict(bones=BONES,at=[head[ix[b]].round(5).tolist() for b in BONES],
  hand={s:dict(frame=HF[s].round(5).tolist(),grip=(head[ix['hand_'+s]]+HF[s]@np.array([0,GY,PALM[s]+RAD])).round(5).tolist()) for s in 'rl'},rad=RAD)
json.dump(info,open(OUT+'arms.json','w'));print(len(T),'triangles',len(P),'corners');print(json.dumps(info))
