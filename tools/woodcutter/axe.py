"""The woodcutter's axe for the first-person view: a haft that fits his fists (arms.py) and six heads, one for each step of the
upgrade, with the wood and the forged steel they are made of. The haft runs along +y from its foot at 0, the edges look to +x.
All lengths are in his own height. See make.sh."""
import os,json,numpy as np
from PIL import Image
OUT=os.environ['PEASANT_WORK']+'/fp/';os.makedirs(OUT,exist_ok=True);RAD=.0108;TOP=.392
def normals(P,T):
    n=np.zeros_like(P);f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    key=np.unique(np.round(P*2e5).astype(int),axis=0,return_inverse=True)[1].ravel();q=np.zeros((key.max()+1,3))
    for k in range(3):np.add.at(q,key[T[:,k]],f)
    n=q[key];return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-15)
def grid(P,UV,flip=False):
    """a sheet of rings (rings, points round, 3) as triangles"""
    a,b=P.shape[:2];i=np.arange(a*b).reshape(a,b);q=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4);T=np.r_[q[:,[0,1,2]],q[:,[0,2,3]]]
    if flip:T=T[:,::-1]
    return P.reshape(-1,3),UV.reshape(-1,2),T
def join(parts):
    P,U,N,T,n=[],[],[],[],0
    for p,u,t in parts:P.append(p);U.append(u);N.append(normals(p,t));T.append(t+n);n+=len(p)
    return tuple(np.concatenate(a) for a in(P,N,U,T))
smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def haft():
    y=np.r_[-.012,np.linspace(-.0105,.03,9),np.linspace(.04,TOP+.024,46),TOP+.0255];t=np.linspace(0,2*np.pi,33);P=np.zeros((len(y),33,3))
    knob=1+.34*np.exp(-((y+.002)/.010)**2);above=smooth(.19,.27,y);bend=-.006*np.sin(np.clip((y-.19)/(TOP-.19),0,1)*np.pi)
    for i,v in enumerate(y):
        e=1. if 0<i<len(y)-1 else .55 # a soft rim at both ends
        rx=RAD*knob[i]*e*(1+.16*above[i]);rz=RAD*knob[i]*e*(1-.2*above[i]);P[i]=np.c_[bend[i]+rx*np.cos(t),np.full(33,v),rz*np.sin(t)]
    parts=[grid(P,np.stack(np.broadcast_arrays(t[None]/(2*np.pi),y[:,None]*4.2),-1))]
    for i,up in((0,False),(len(y)-1,True)):
        c=np.r_[P[i],[[P[i,:,0].mean(),y[i],0]]];k=np.arange(32);T=np.c_[k,k+1,np.full(32,33)];parts.append((c,c[:,[0,2]]*9+.5,T[:,::-1] if up else T))
    return join(parts)
def band(y0,y1,r,rz):
    """a ring round the haft: brass or leather"""
    y=np.array([y0,y0+.0012,(y0+y1)/2,y1-.0012,y1]);t=np.linspace(0,2*np.pi,33);k=np.array([.93,1,1.02,1,.93]);bend=-.006*np.sin(np.clip((y-.19)/(TOP-.19),0,1)*np.pi)
    P=np.stack([np.c_[b+r*q*np.cos(t),np.full(33,v),rz*q*np.sin(t)] for v,q,b in zip(y,k,bend)]);return grid(P,np.stack(np.broadcast_arrays(t[None]/(2*np.pi)*2,(y[:,None]-y0)*12),-1))
def head(L,top,beard,bulge,hole=.0165):
    """from the hammer end over the eye to the edge; the last stretch is the ground bevel, with an edge of its own"""
    poll=-.027;h0=.0155;ring=np.linspace(0,2*np.pi,41);ca,sa=np.cos(ring),np.sin(ring);pw=lambda c,e:np.sign(c)*np.abs(c)**e
    def sheet(u):
        rows=[];uv=[]
        for q in u:
            x=poll+(L-poll)*q;w=smooth(.018,L,x)**1.25;yt=h0+(top-h0)*w;yb=-h0-(beard-h0)*w**1.15;eye=np.exp(-(x/.0150)**4)
            body=.0095+.0050*eye;body=body+(.0036-body)*smooth(.012,L*.62,x);bev=np.clip((q-.87)/.13,0,1);th=body*(1-bev)+.00025*bev
            e=.42 if q<.99 else 1.;v=pw(sa,e);z=th*pw(ca,.62);yy=(yt+yb)/2+(yt-yb)/2*v;s=(yy-(yt+yb)/2)/((yt-yb)/2)
            rows.append(np.c_[x+bulge*w*(1-s*s)-.3*bulge*w,TOP+yy,z]);uv.append(np.c_[np.full(41,(x+.03)/.13),(yy+.07)/.13])
        return np.array(rows),np.array(uv)
    body=sheet(np.r_[np.linspace(0,.03,3),np.linspace(.06,.87,30)]);bevel=sheet(np.linspace(.87,1,6));P=body[0]
    P[0]=P[0]*[1,.0,.0]+[0,1,1]*np.c_[np.zeros(41),TOP+(P[0][:,1]-TOP)*.9,P[0][:,2]*.86]
    c=np.r_[P[0],[P[0].mean(0)]];k=np.arange(40);cap=(c,c[:,[2,1]]*7,np.c_[k,k+1,np.full(40,41)][:,::-1])
    return join([grid(*body),grid(*bevel),cap])
KIND=[(.054,.0165,.0205,.006),(.060,.021,.029,.008),(.066,.025,.037,.010),(.074,.032,.048,.012),(.080,.036,.055,.013),(.086,.043,.062,.015)]
M=dict(haft=haft(),wrap=join([band(TOP-.047,TOP-.0165,.0138,.0101)]),ring=join([band(TOP-.0535,TOP-.0475,.0144,.0106),band(.022,.027,.0120,.0120)]))
for i,k in enumerate(KIND):M['head%d'%i]=head(*k)
for n,(P,N,U,T) in M.items():
    c=P.mean(0);f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);vol=(P[T[:,0]]*f).sum()/6 # inside out?
    if vol<0:T=T[:,::-1];N=-N;M[n]=(P,N,U,T)
    print(n,len(T),'triangles',(P.max(0)-P.min(0)).round(3))
np.savez(OUT+'axe.npz',**{f'{n}_{k}':a for n,m in M.items() for k,a in zip('PNUT',m)})
# ---- the stuff they are made of
rng=np.random.default_rng(7)
def noise(h,w,fy,fx,oct=5,fall=.55):
    """tiling noise: random waves, finer and weaker"""
    out=np.zeros((h,w));a=1
    for o in range(oct):
        y,x=min(h,int(fy*2**o)),min(w,int(fx*2**o));g=rng.standard_normal((y,x));F=np.fft.fft2(g);Z=np.zeros((h,w),complex);ky=np.fft.fftfreq(y,1/y).astype(int);kx=np.fft.fftfreq(x,1/x).astype(int)
        Z[np.ix_(ky%h,kx%w)]=F*np.exp(-2*((ky[:,None]/y)**2+(kx[None]/x)**2)*4);n=np.fft.ifft2(Z).real;out+=a*n/n.std();a*=fall
    return out/out.std()
def bump(h,k):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=np.stack([-gx,gy,np.ones_like(h)],-1);return ((n/np.linalg.norm(n,axis=-1,keepdims=True)*.5+.5)*255).astype(np.uint8)
def save(n,a):Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(OUT+n+'.png')
h,w=1024,512;warp=noise(h,w,2,2,3)*.35;x=np.arange(w)[None]/w;lines=np.sin(2*np.pi*(x*9+warp));grain=noise(h,w,5,150,3,.7);fibre=noise(h,w,14,220,2,.8);pores=np.clip(noise(h,w,24,240,2)-1.25,0,1.5)
v=.72+.045*lines+.045*grain+.025*fibre-.16*pores;hand=noise(h,w,3,3,3);tone=np.stack([v*1.10,v*.82,v*.55],-1)*(1+.05*hand[...,None])*225
save('wood',tone);Image.fromarray(bump(.5*grain+.5*fibre-1.6*pores+.4*lines,.32)).save(OUT+'wood-n.png')
n_=1024;blows=noise(n_,n_,11,11,2,.4);pits=np.clip(noise(n_,n_,60,60,3)-1.3,0,2);scratch=noise(n_,n_,4,260,2,.7);y,x=np.mgrid[0:n_,0:n_]/n_;fold=noise(n_,n_,4,4,4,.5)
dam=.5+.5*np.sin(2*np.pi*(x*16+fold*.85));dam=smooth(.2,.8,dam)
save('steel',np.stack([128+26*noise(n_,n_,5,5,5)+16*scratch,255-150*np.clip(pits,0,1)-14*np.clip(blows,0,3),dam*255],-1));Image.fromarray(bump(blows*1.7-pits*.9+scratch*.10,1.1)).save(OUT+'steel-n.png')
json.dump(dict(top=TOP,rad=RAD,reach=[k[0]+.7*k[3] for k in KIND]),open(OUT+'axe.json','w'))
