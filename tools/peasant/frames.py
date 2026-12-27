"""Turns his joints until he stands in each of the 95 poses of the first peasant, with his hands on their tools. Second step of make.sh."""
from fit import *
import sys
from multiprocessing import Pool
c=np.load(WORK+'corr.npz');I0=np.load(WORK+'idle.npy',allow_pickle=True).item()
rng=np.random.default_rng(0);sel=rng.permutation(len(c['ids']))[:1500];ids,xx,ww=c['ids'][sel],c['x'][sel],c['w'][sel]
dom=np.zeros(len(xx),int)-1
DS=np.stack([ww[:,D[q]].sum(1) for q in range(len(F))],1)
own=np.zeros_like(DS)
for q,b in enumerate(F):
    kids=[k for k,c in enumerate(F) if c!=b and isdesc(c,b)];own[:,q]=DS[:,q]-(np.stack([DS[:,k] for k in kids if not any(isdesc(F[k],F[z]) and z!=k for z in kids)],1).sum(1) if kids else 0)
dom=own.argmax(1);sure=own.max(1)>.6
def start(y,G,t,hands,sh):
    """each limb first laid on its own part of the old body, on its own"""
    G=dict(G);RW={}
    pel=lay((xx[:,1]>.5)&(xx[:,1]<.61)&(abs(xx[:,0])<.12),y)
    for i in order:
        if i in F:
            q=F.index(i);k=(dom==q)&sure
            n=names[i]
            if n=='pelvis':Rb=pel[0]
            elif n.startswith('hand'):Rb=hands[n[-1]][2]
            elif n.startswith('calf'):Rb=sh[n[-1]][0]
            elif n.startswith('thigh'):Rb=thigh(n[-1],pel[1](head[i]),*sh[n[-1]][:2])
            elif k.sum()>=8 and not n.startswith(('lowerarm','clavicle','ball','spine_03')):
                Rb=lay(k,y)[0]
            else:Rb=None
            Ra=RW[par[i]] if par[i]>=0 else np.eye(3)
            if Rb is not None:
                G[i]=Ra.T@Rb
                if n.startswith('foot'):e=Ro.from_matrix(G[i]).as_rotvec();l=np.linalg.norm(e);G[i]=qexp(e*min(1,.7/max(l,1e-9))) if l<1.4 else np.eye(3)
            RW[i]=Ra@G.get(i,np.eye(3))
        else:RW[i]=RW[par[i]] if par[i]>=0 else np.eye(3)
    R,p=pose(G,t);v,_=skin(R,p,xx,ww);return G,t+np.median(y-v,0)
def lay(k,y):
    """the turn that lays skin points k on their places in y, and how it carries any other point"""
    a,b=xx[k],y[k];w=np.ones(len(a))
    for _ in range(8):
        ca=(w[:,None]*a).sum(0)/w.sum();cb=(w[:,None]*b).sum(0)/w.sum();u,_s,vt=np.linalg.svd(((a-ca)*w[:,None]).T@(b-cb));dd=np.sign(np.linalg.det(vt.T@u.T));R=vt.T@np.diag([1,1,dd])@u.T;w=1/(1+(np.linalg.norm((a-ca)@R.T+cb-b,axis=1)/.01)**2)
    return R,lambda q:R@(q-ca)+cb
def shins(y):
    """where the first man has his knees and ankles, told by his shins: the robe hides the thighs, and without this a kneeling leg folds the wrong way"""
    out={}
    for s in 'lr':
        R,at=lay((dom==F.index(ix['calf_'+s]))&sure,y);out[s]=(R,at(head[ix['calf_'+s]]),at(head[ix['foot_'+s]]))
    return out
def thigh(s,hip,R,knee): # along from hip to knee, its hinge that of the shin
    def fr(d,x):d=d/np.linalg.norm(d);x=x-x@d*d;x/=np.linalg.norm(x);return np.c_[x,d,np.cross(x,d)]
    return fr(knee-hip,R[:,0])@fr(head[ix['calf_'+s]]-head[ix['thigh_'+s]],np.array([1.,0,0])).T
def run(job):
    G,t=I0['G'],I0['t'];out={}
    fr=job if len(job)<3 else job+job[:1]
    for f in fr:
        y=old[fn.index(f)][ids];hands={s:track(f,s)[:3] for s in 'lr'}
        sh=shins(y);legs=[(ix[n+s],sh[s][k],g) for s in 'lr' for n,k,g in(('calf_',1,.1),('foot_',2,.4))]
        G,t=start(y,G,t,hands,sh);G,t,d=solve(G,t,xx,ww,y,np.ones(len(ids)),hands,it=40,keep=.01,soft=.015,hw=12,reg={'foot_l':.6,'foot_r':.6,'ball_l':3,'ball_r':3},legs=legs)
        if max(np.linalg.norm(pose(G,t)[1][ix['hand_'+s]]-hands[s][0]) for s in 'lr')>.01: # his arms are shorter: he leans in and stretches them
            G,t,d=solve(G,t,xx,ww,y,np.ones(len(ids)),hands,it=150,keep=.003,soft=.02,hw=60,ew=.0005,damp=.2,reg={'foot_l':.6,'foot_r':.6,'ball_l':3,'ball_r':3},legs=legs)
        R,p=pose(G,t);out[f]=(G,t,np.median(d),np.quantile(d,.9),[np.linalg.norm(p[ix['hand_'+s]]-hands[s][0]) for s in 'lr'],[np.degrees(np.linalg.norm(Ro.from_matrix(hands[s][2]@R[ix['hand_'+s]].T).as_rotvec())) for s in 'lr'])
    return out
if __name__=='__main__':
    J={}
    for f in fn:J.setdefault(re.sub(r'\d','',f),[]).append(f)
    for v in J.values():v.sort(key=lambda f:int(re.sub(r'\D','',f) or 0))
    res={}
    with Pool(4) as P:
        for r in P.imap_unordered(run,list(J.values())):res.update(r)
    np.save(WORK+'fit.npy',res,allow_pickle=True)
    for k,v in J.items():print(k,'med',max(res[f][2] for f in v).round(4),'90%',max(res[f][3] for f in v).round(4),'wrist',max(max(res[f][4]) for f in v).round(4),'turn',round(max(max(res[f][5]) for f in v)))
