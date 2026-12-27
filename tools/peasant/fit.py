"""Lays the rigged original on the first peasant: his skeleton, his skinning, where each hand has to be in each pose, and the fit
at rest. The later steps import all of it. All lengths are in his own height; feet at y=0, facing +z. First step of make.sh."""
import json,os,re,numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Ro
from rig import load
A,names,par,W0,ibm,_=load(os.environ['PEASANT_GLB']);nj=len(names);WORK=os.environ['PEASANT_WORK']+'/';ix={n:i for i,n in enumerate(names)}
S=1/.9805908;X=A['POSITION'].astype(float)*S
W0=W0.copy();W0[:,:3,3]*=S;head=W0[:,:3,3];R0=W0[:,:3,:3]/np.linalg.norm(W0[:,:3,:3],axis=1,keepdims=True)
Jn=A['JOINTS_0'].astype(int);Wt=A['WEIGHTS_0'].astype(float);Wt/=Wt.sum(1,keepdims=True);dense=np.zeros((len(X),nj));np.add.at(dense,(np.arange(len(X))[:,None],Jn),Wt)
o=json.load(open(WORK+'old.json'));fn=o['names'];old=np.fromfile(WORK+'old.bin','<f4').reshape(len(fn),-1,3).astype(float);H=o['hands'];OI=np.array(o['idx']).reshape(-1,3)
# driven bones; the rest follow their parents (twist bones take their share)
free=['pelvis','spine_01','spine_03','spine_05','neck_01','head','clavicle_l','upperarm_l','lowerarm_l','hand_l','clavicle_r','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','ball_l','thigh_r','calf_r','foot_r','ball_r']
F=[ix[f] for f in free];order=[];
def add(i):
    if i in order:return
    if par[i]>=0:add(par[i])
    order.append(i)
for i in range(nj):add(i)
def isdesc(i,b):
    while i>=0:
        if i==b:return True
        i=par[i]
    return False
D=np.array([[isdesc(i,b) for i in range(nj)] for b in F])
def qexp(v):return Ro.from_rotvec(v).as_matrix()
TW={}
for s in 'lr':
    for n,base,end in (('lowerarm_twist_01_','lowerarm_','hand_'),('lowerarm_twist_02_','lowerarm_','hand_')):
        a=head[ix[base+s]];b=head[ix[end+s]];TW[ix[n+s]]=(ix[base+s],ix[end+s],np.linalg.norm(head[ix[n+s]]-a)/np.linalg.norm(b-a))
def twist(R,ax): # the part of a turn that runs about ax, as an angle
    q=Ro.from_matrix(R).as_quat();return 2*np.arctan2(q[:3]@ax,q[3])
def pose(G,t):
    """G: world turn from rest of every joint given locally: G[i] turns joint i in rest axes, relative to its parent; t: shift of the root"""
    R=np.zeros((nj,3,3));p=np.zeros((nj,3))
    for i in order:
        a=par[i]
        if a<0:R[i]=np.eye(3);p[i]=head[i]+t;continue
        g=G.get(i)
        if g is None and i in TW:
            lo,ha,f=TW[i];ax=head[ha]-head[lo];ax/=np.linalg.norm(ax);an=twist(G.get(ha,np.eye(3)),ax);an=(an+np.pi)%(2*np.pi)-np.pi;g=qexp(ax*an*f)
        R[i]=R[a] if g is None else R[a]@g
        p[i]=p[a]+R[a]@(head[i]-head[a])
    return R,p
def skin(R,p,x,w):
    M=np.einsum('jab,vb->vja',R,x)+(p-np.einsum('jab,jb->ja',R,head))[None];return np.einsum('vj,vja->va',w,M),M
Hn=len(fn)
def solve(G,t,x,w,y,cw,hands,it=12,reg=None,keep=.02,hw=6.,soft=.012,ew=.1,legs=(),damp=0):
    """turns the free bones until skin points x (weights w) lie on y; hands: {s:(wrist,elbow,3x3 or None)}; legs: (joint,place,weight)"""
    G=dict(G);t=t.copy();G0={f:G.get(f,np.eye(3)).copy() for f in F};nf=len(F)
    for k in range(it):
        R,p=pose(G,t);v,M=skin(R,p,x,w);r=y-v;d=np.linalg.norm(r,axis=1);c=cw/(1+(d/soft)**2)
        n=3*nf+3;AA=np.zeros((n,n));bb=np.zeros(n)
        J=np.zeros((len(x),3,n));J[:,:,-3:]=np.eye(3)
        for q,b in enumerate(F):
            ww=w*D[q];s=ww.sum(1)[:,None];a=np.einsum('vj,vja->va',ww,M)-s*p[b] # (a x) : d v = delta x a
            J[:,0,3*q+1]=a[:,2];J[:,0,3*q+2]=-a[:,1];J[:,1,3*q]=-a[:,2];J[:,1,3*q+2]=a[:,0];J[:,2,3*q]=a[:,1];J[:,2,3*q+1]=-a[:,0]
        Q=(J*c[:,None,None]).reshape(-1,n);AA+=Q.T@J.reshape(-1,n);bb+=Q.T@r.ravel()
        W=cw.sum()/40
        for s,(wr,el,Rh) in hands.items():
            for joint,goal,g in ((ix['hand_'+s],wr,hw),(ix['lowerarm_'+s],el,ew)):
                if goal is None:continue
                K=np.zeros((3,n));K[:,-3:]=np.eye(3)
                for q,b in enumerate(F):
                    if D[q][joint] and b!=joint:
                        a=p[joint]-p[b];K[:,3*q:3*q+3]=[[0,a[2],-a[1]],[-a[2],0,a[0]],[a[1],-a[0],0]]
                AA+=W*g*K.T@K;bb+=W*g*K.T@(goal-p[joint])
            if Rh is not None:
                e=Ro.from_matrix(Rh@R[ix['hand_'+s]].T).as_rotvec();K=np.zeros((3,n))
                for q,b in enumerate(F):
                    if D[q][ix['hand_'+s]]:K[:,3*q:3*q+3]=np.eye(3)
                g=.02*hw;AA+=W*g*K.T@K;bb+=W*g*K.T@e
        for joint,goal,g in legs:
            K=np.zeros((3,n));K[:,-3:]=np.eye(3)
            for q,b in enumerate(F):
                if D[q][joint] and b!=joint:
                    a=p[joint]-p[b];K[:,3*q:3*q+3]=[[0,a[2],-a[1]],[-a[2],0,a[0]],[a[1],-a[0],0]]
            AA+=W*g*K.T@K;bb+=W*g*K.T@(goal-p[joint])
        for q,b in enumerate(F): # stay near where it came from
            a=par[b];Ra=R[a] if a>=0 else np.eye(3);e=Ro.from_matrix(Ra@G0[b]@G.get(b,np.eye(3)).T@Ra.T).as_rotvec();g=W*keep*(.02 if reg is None else reg.get(names[b],.02));i=np.arange(3*q,3*q+3)
            AA[i,i]+=g+1e-9*W;bb[i]+=g*e
        AA[np.arange(n-3),np.arange(n-3)]+=W*damp;z=np.linalg.solve(AA,bb)
        for q,b in enumerate(F):
            a=par[b];Ra=R[a] if a>=0 else np.eye(3);dl=z[3*q:3*q+3];l=np.linalg.norm(dl);dl=dl*min(1,.5/max(l,1e-9));G[b]=Ra.T@qexp(dl)@Ra@G.get(b,np.eye(3))
            u,_,vt=np.linalg.svd(G[b]);G[b]=u@vt
        t=t+z[-3:]
        if np.abs(z).max()<2e-4:break
    return G,t,d
# the new hand's own frame at rest: y to the fingers, z out of the palm, x as in HANDS (thumb side on the right, away from it on the left)
def handframe(s):
    k=lambda n:head[ix[n+'_'+s]];w=k('hand');y=(k('middle_01')+k('ring_01')+k('index_01'))/3-w;y/=np.linalg.norm(y);x=k('index_01')-k('pinky_01');x-=x@y*y;x/=np.linalg.norm(x)
    if s=='l':x=-x
    return np.c_[x,y,np.cross(x,y)]
HF={s:handframe(s) for s in 'lr'}
def cloth(steps=160):
    """the robe hangs from both legs and the hips at once: Tripo hung each half from one thigh, which tears it in a crouch"""
    _,at=np.unique(np.round(X*50000).astype(int),axis=0,return_inverse=True);at=at.ravel();m=at.max()+1;q=np.zeros((m,3));q[at]=X;w=np.zeros((m,nj));w[at]=dense
    I=at[A['I']];E=np.unique(np.sort(np.r_[I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]],1),axis=0);E=E[E[:,0]!=E[:,1]]
    from scipy.sparse import coo_matrix,diags
    # a gown's own thickness lies near: let near corners share too, so that front and back of the cloth agree
    near=cKDTree(q).query_pairs(.007,output_type='ndarray');E=np.r_[E,near]
    g=coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(m,m)).tocsr();g=diags(1/np.maximum(g.sum(1).A1 if hasattr(g.sum(1),'A1') else np.asarray(g.sum(1)).ravel(),1))@g
    y=q[:,1];sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));go=(sm(.27,.33,y)*(1-sm(.57,.62,y))*(np.abs(q[:,0])<.2))[:,None]
    for _ in range(steps):w=w*(1-.5*go)+.5*go*(g@w)
    # lining and outside move as one: what lies within a finger's breadth goes the same way
    s_=.011;d=cKDTree(q).sparse_distance_matrix(cKDTree(q),2.2*s_,output_type='coo_matrix').tocsr();d.data=np.exp(-.5*(d.data/s_)**2);d=d+diags(1-d.diagonal());d=diags(1/np.asarray(d.sum(1)).ravel())@d
    for _ in range(6):w=w*(1-go)+go*(d@w)
    return (w/w.sum(1,keepdims=True))[at]
dense0=dense;dense=cloth()
# where a haft lies in the closed palm: how far out of it, whose flesh gives, and how far from the wrist
PALM={'l':.0082,'r':.0102};GY=.050
# the thickness of what each job holds, right and left (src/unit-weapons.js); 0: nothing round
RAD=dict(chop=(.0128,0),mine=(.0118,0),bang=(.0118,.0090),craft=(.0112,0),harvest=(.0120,0),pick=(0,.0090),smash=(.0150,.0150),dig=(.0125,.0125),fish=(.0112,.0112),rope=(.0110,.0110))
TRAY=(.0015,-.012) # how far the bottom of the tray lies above the palms, and how far back they hold it
def track(f,s):
    h=np.array(H[f][s.upper()]);Rw=np.c_[h[9:12],h[12:15],h[15:18]];u,_,vt=np.linalg.svd(Rw);Rw=u@vt
    grip=h[:3]+.85*(h[3:6]-h[:3])+.016*h[15:18];r=RAD.get(re.sub(r'\d','',f),(0,0))['rl'.index(s)] or .012
    job=re.sub(r'\d','',f)
    if job in('smash','dig'): # one haft through both fists: they turn to lie along it
        o_=np.array(H[f]['L' if s=='r' else 'R']);d_=o_[:3]+.85*(o_[3:6]-o_[:3])+.016*o_[15:18]-grip;d_/=np.linalg.norm(d_);x_=Rw[:,0];d_=d_*(1 if d_@x_>0 else -1)
        v_=np.cross(x_,d_);an=np.arctan2(np.linalg.norm(v_),x_@d_);Rw=qexp(v_/max(np.linalg.norm(v_),1e-9)*min(an,np.radians(50)))@Rw
    if job=='lift': # the tray lies on both palms, his thumbs over its edges
        o_=np.array(H[f]['L' if s=='r' else 'R']);g2=o_[:3]+.85*(o_[3:6]-o_[:3])+.016*o_[15:18];m_=(grip+g2)/2;d_=(g2-grip)*(1 if s=='r' else -1);d_[1]=0;d_/=np.linalg.norm(d_) # from his right to his left
        fw=np.cross(d_,[0,1,0]);fw*=np.sign(fw[2]);i_=d_*(1 if s=='r' else -1);y_=.5*i_+.85*fw+np.array([0,-.12,0]);y_/=np.linalg.norm(y_);z_=np.array([0,1.,0]);z_-=z_@y_*y_;z_/=np.linalg.norm(z_)
        Rw=np.c_[np.cross(y_,z_),y_,z_];grip=m_-i_*.076+fw*TRAY[1];r=TRAY[0]
    if job=='bang' and s=='l':Rw=Rw@qexp([0,0,-np.radians(30)])
    w=grip-Rw@np.array([0,GY,PALM[s]+r]);e=h[6:9]-w;e=w+e/np.linalg.norm(e)*np.linalg.norm(head[ix['hand_'+s]]-head[ix['lowerarm_'+s]])
    return w,e,Rw@HF[s].T,Rw
if __name__=='__main__':
    for s in 'lr':print(s,'hand frame',HF[s].round(2).tolist(),'reach',np.linalg.norm(head[ix['lowerarm_'+s]]-head[ix['hand_'+s]]).round(4),'upper',np.linalg.norm(head[ix['lowerarm_'+s]]-head[ix['upperarm_'+s]]).round(4))
    # samples of the skin
    rng=np.random.default_rng(1);I=A['I'];ar=np.linalg.norm(np.cross(X[I[:,1]]-X[I[:,0]],X[I[:,2]]-X[I[:,0]]),axis=1);pk=rng.choice(len(I),120000,p=ar/ar.sum());b=rng.random((120000,2));f=b.sum(1)>1;b[f]=1-b[f];b=np.c_[1-b.sum(1),b]
    sx=np.einsum('vk,vka->va',b,X[I[pk]]);sw=np.einsum('vk,vkj->vj',b,dense[I[pk]]);nn=np.cross(X[I[:,1]]-X[I[:,0]],X[I[:,2]]-X[I[:,0]]);nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-12;sn=nn[pk];sd=sw.argmax(1)
    idle=old[fn.index('idle')];vn=np.zeros_like(idle);q=np.cross(idle[OI[:,1]]-idle[OI[:,0]],idle[OI[:,2]]-idle[OI[:,0]])
    for k in range(3):np.add.at(vn,OI[:,k],q)
    key=np.unique(np.round(idle*20000).astype(int),axis=0,return_inverse=True)[1].ravel();vs=np.zeros((key.max()+1,3));np.add.at(vs,key,vn);vn=vs[key];vn/=np.linalg.norm(vn,axis=1)[:,None]+1e-12
    G={ix['upperarm_l']:qexp([0,0,-1.25]),ix['upperarm_r']:qexp([0,0,1.25])};t=np.zeros(3);hands={s:track('idle',s)[:3] for s in 'lr'}
    keepi=np.ones(len(idle),bool)
    for s in 'lr': # the old mittens and crumpled forearms are no guide
        w,e,_,_=track('idle',s);u=(w-e)/np.linalg.norm(w-e);a=(idle-e)@u;dd=np.linalg.norm(idle-e-a[:,None]*u,axis=1);keepi&=~((a>.03)&(dd<.05))
    ids=np.where(keepi)[0]
    for r in range(14):
        R,p=pose(G,t);v,M=skin(R,p,sx,sw);n=np.einsum('vj,jab,vb->va',sw,R,sn);
        d,i=cKDTree(np.c_[v,n*.03]).query(np.c_[idle[ids],vn[ids]*.03]);G,t,e=solve(G,t,sx[i],sw[i],idle[ids],np.ones(len(ids)),hands,it=3,keep=.002,soft=.03 if r<5 else .008,hw=2)
    print('idle fit: median',np.median(e).round(4),'90%',np.quantile(e,.9).round(4),'t',t.round(3))
    d,i=cKDTree(np.c_[v,n*.03]).query(np.c_[idle[ids],vn[ids]*.03]);good=d<.02
    np.savez(WORK+'corr.npz',ids=ids[good],x=sx[i][good],w=sw[i][good]);np.save(WORK+'idle.npy',dict(G=G,t=t),allow_pickle=True)
    R,p=pose(G,t);np.save(WORK+'idle_v.npy',skin(R,p,X,dense)[0]);print('wrist error',[np.linalg.norm(p[ix['hand_'+s]]-hands[s][0]).round(4) for s in 'lr'],'elbow',[np.linalg.norm(p[ix['lowerarm_'+s]]-hands[s][1]).round(4) for s in 'lr'],good.mean())
