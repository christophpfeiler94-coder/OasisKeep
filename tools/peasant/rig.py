"""Reads a rigged GLB: corners, joints with their parents, places at rest, and the colour picture."""
import json,struct,io,numpy as np
from PIL import Image
def load(path):
    f=open(path,'rb');h=f.read(20);n=struct.unpack('<I',h[12:16])[0];j=json.loads(f.read(n));base=20+n+8
    T={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32};K=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)
    def acc(i):
        a=j['accessors'][i];b=j['bufferViews'][a['bufferView']];f.seek(base+b.get('byteOffset',0));raw=f.read(b['byteLength']);t=np.dtype(T[a['componentType']]);k=K[a['type']];st=b.get('byteStride') or t.itemsize*k;o=a.get('byteOffset',0)
        r=np.lib.stride_tricks.as_strided(np.frombuffer(raw,np.uint8)[o:],(a['count'],t.itemsize*k),(st,1)).copy();return r.view(t).reshape(a['count'],k)
    p=j['meshes'][0]['primitives'][0];A={k:acc(v) for k,v in p['attributes'].items()};A['I']=acc(p['indices']).reshape(-1,3).astype(int)
    N=j['nodes'];par=[-1]*len(N)
    for i,x in enumerate(N):
        for c in x.get('children',[]):par[c]=i
    def loc(x):
        m=np.eye(4);q=x.get('rotation',[0,0,0,1]);a,b,c,d=q;R=np.array([[1-2*(b*b+c*c),2*(a*b-c*d),2*(a*c+b*d)],[2*(a*b+c*d),1-2*(a*a+c*c),2*(b*c-a*d)],[2*(a*c-b*d),2*(b*c+a*d),1-2*(a*a+b*b)]])
        m[:3,:3]=R*np.array(x.get('scale',[1,1,1]));m[:3,3]=x.get('translation',[0,0,0]);return m
    L=[loc(x) for x in N];W=[None]*len(N)
    def wm(i):
        if W[i] is None:W[i]=L[i] if par[i]<0 else wm(par[i])@L[i]
        return W[i]
    for i in range(len(N)):wm(i)
    sk=j['skins'][0];jt=sk['joints'];ibm=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    names=[N[i]['name'] for i in jt];pos={v:k for k,v in enumerate(jt)}
    pj=[]
    for i in jt:
        q=par[i]
        while q>=0 and q not in pos:q=par[q]
        pj.append(pos.get(q,-1))
    colour=j['images'][j['textures'][j['materials'][p.get('material',0)]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']];b=j['bufferViews'][colour['bufferView']];f.seek(base+b.get('byteOffset',0))
    return A,names,pj,np.array([W[i] for i in jt]),ibm,f.read(b['byteLength'])
