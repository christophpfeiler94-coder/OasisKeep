"""A painted building over the grid of buildings.py, seen from the front, left, top, back and right: python3 tools/scans/ortho.py model.glb out.jpg"""
import sys
from atlas import *

t=texels(sys.argv[1],2048);p=t['p'];S=1000
ims=[]
for u,v,d,s in [(0,1,2,1),(2,1,0,-1),(0,2,1,1),(0,1,2,-1),(2,1,0,1)]:  # front from +z, left from -x, top, back, right
    U=((p[:,u]+.6)/1.2*S).astype(int).clip(0,S-2);V=((1.12-p[:,v])/1.2*S if v==1 else (p[:,v]+.6)/1.2*S).astype(int).clip(0,S-2)
    im=np.full((S,S,3),40,np.uint8);o=np.argsort(p[:,d]*s)
    for a in(0,1):
        for b in(0,1):im[V[o]+a,U[o]+b]=(t['rgb'][o]*255).astype(np.uint8)
    for k in range(-5,6):
        x=int((k/10+.6)/1.2*S);cv2.line(im,(x,0),(x,S),(0,255,255),1);cv2.putText(im,f'{k/10}',(x+2,12),0,.45,(255,255,255),1)
    for k in range(-5,12):
        y=int((1.12-k/10)/1.2*S) if v==1 else int((k/10+.6)/1.2*S)
        if 0<=y<S:cv2.line(im,(0,y),(S,y),(0,255,0),1);cv2.putText(im,f'{k/10}',(2,y-2),0,.45,(255,255,255),1)
    ims.append(im)
ims.append(np.zeros_like(ims[0]))
cv2.imwrite(sys.argv[2],np.vstack([np.hstack(ims[:3]),np.hstack(ims[3:])])[...,::-1])
