"""How the fingers lie: loose, half closed, flat, or shut round a haft of a given radius until the skin touches the wood.
A new tool radius belongs in JOBS here and in RAD in fit.py. Third step of make.sh."""
from fit import *
from scipy.optimize import minimize
FI=['index','middle','ring','pinky']
def rx(a,t):return qexp(np.asarray(a)*np.radians(t))
class Hand:
    def __init__(h,s):
        h.s=s;h.w=head[ix['hand_'+s]];h.F=HF[s];h.sg=1 if s=='r' else -1
        h.k=np.where(dense0[:,[i for i in range(nj) if isdesc(i,ix['hand_'+s])]].sum(1)>.5)[0];h.x=X[h.k];h.d=dense0[h.k];h.dom=h.d.argmax(1)
        z=h.F[:,2];h.ax={}
        for f in FI:
            y=head[ix[f'{f}_03_{s}']]-head[ix[f'{f}_01_{s}']];a=np.cross(y,z);h.ax[f]=a/np.linalg.norm(a)
        L=lambda n:head[ix[f'{n}_{s}']];y=L('thumb_03')-L('thumb_02');h.ty=y/np.linalg.norm(y)
        side=-h.F[:,0]*h.sg; # towards the fingers' side of the palm
        # the pad of the thumb faces across the palm
        pad=.75*side+.65*z;pad-=pad@h.ty*h.ty;pad/=np.linalg.norm(pad);a=np.cross(h.ty,pad);h.tax=a/np.linalg.norm(a);h.pad=pad
        tipk=h.dom==ix['thumb_03_'+s];h.tip=h.x[tipk][np.argmax(h.x[tipk]@h.ty)]
    def run(h,G):
        R=np.zeros((nj,3,3));p=np.zeros((nj,3));R[:]=np.eye(3);p[:]=head
        for i in order:
            if isdesc(i,ix['hand_'+h.s]) and i!=ix['hand_'+h.s]:
                a=par[i];R[i]=R[a]@G.get(i,np.eye(3));p[i]=p[a]+R[a]@(head[i]-head[a])
        return R,p
    def skin(h,G):
        R,p=h.run(G);return (skin(R,p,h.x,h.d)[0]-h.w)@h.F,R,p
    def curl(h,bend,thumb=None):
        G={}
        for f in FI:
            for k,a in enumerate(bend[f]):G[ix[f'{f}_0{k+1}_{h.s}']]=rx(h.ax[f],a)
        if thumb is not None:h.setthumb(G,thumb)
        return G
    def setthumb(h,G,q):
        G[ix['thumb_01_'+h.s]]=h.F@qexp(np.array([q[0],q[1]*h.sg,q[2]*h.sg]))@h.F.T
        G[ix['thumb_02_'+h.s]]=rx(h.tax,q[3]);G[ix['thumb_03_'+h.s]]=rx(h.tax,q[4])
    def grip(h,r,loose=0.):
        """haft along x at (y=GY, z=palm+r)"""
        c=np.array([GY,PALM[h.s]+r]);bend={f:[55,60,30] for f in FI};gap=lambda v:np.hypot(v[:,1]-c[0],v[:,2]-c[1])-r
        for f in FI:
            part=[h.dom==ix[f'{f}_0{j}_{h.s}'] for j in(1,2,3)]
            def cost(q):
                bend[f]=list(q);v,_,_=h.skin(h.curl(bend));e=0
                for k,m in enumerate(part):
                    g=gap(v[m]);e+=(4e4 if k else 1.5e4)*(np.clip(.0003-g,0,None)**2).max()*8+(1.5e3,6e3,8e3)[k]*max(0,g.min()-loose)**2*4
                return e+3e-5*((q[0]-62)**2*.5+(q[1]-68)**2+(q[2]-.55*q[1])**2)+.01*(np.clip(np.array([5,5,0])-q,0,None)**2+np.clip(q-np.array([92,105,65]),0,None)**2).sum()
            o=min((minimize(cost,q0,method='Powell',options=dict(maxiter=40,xtol=1e-2,ftol=1e-4)) for q0 in([45,50,25],[70,75,40])),key=lambda o:o.fun);bend[f]=[float(z) for z in o.x.round(1)]
        G=h.curl(bend);v0,_,_=h.skin(G);tk=np.isin(h.dom,[ix[f'thumb_0{j}_{h.s}'] for j in(2,3)]);t3=h.dom==ix['thumb_03_'+h.s]
        near=np.isin(h.dom,[ix[f'{f}_0{j}_{h.s}'] for f in('index','middle') for j in(1,2,3)]);tree=cKDTree(v0[near]);ixx=v0[h.dom==ix['index_02_'+h.s],0].mean()*h.sg;wide=.0085
        def cost(q):
            H_=dict(G);h.setthumb(H_,q);v,R,p=h.skin(H_);g=gap(v[tk]);cst=3e5*(np.clip(-g,0,None)**2).sum()/tk.sum()*10
            cst+=2e4*max(0,gap(v[t3]).min())**2*10
            tip=(R[ix['thumb_03_'+h.s]]@(h.tip-head[ix['thumb_03_'+h.s]])+p[ix['thumb_03_'+h.s]]-h.w)@h.F;ip=(p[ix['thumb_03_'+h.s]]-h.w)@h.F
            for q_,an,xx in((tip,78 if r>.0115 else 64,ixx+.011),(ip,122 if r>.0115 else 112,ixx+.016)):
                g_=np.array([h.sg*xx,c[0]+np.cos(np.radians(an))*(r+.006),c[1]+np.sin(np.radians(an))*(r+.006)]);cst+=1.2e4*((q_-g_)**2).sum()
            d,_=tree.query(v[tk]);cst+=2e5*(np.clip(.0035-d,0,None)**2).mean()*10
            padw=(R[ix['thumb_03_'+h.s]]@h.pad)@h.F;to=np.array([0,c[0]-tip[1],c[1]-tip[2]]);cst+=.15*(1-padw@to/max(np.linalg.norm(to),1e-6))
            return cst+.6*(np.clip(-q[3:]-3,0,None)/10).sum()+.04*(q[:3]**2).sum()+.00002*(np.clip(-q[3:],0,None)**2).sum()*50+.00001*(np.clip(q[3:]-65,0,None)**2).sum()*50
        best=min((minimize(cost,q0,method='Powell',options=dict(maxiter=60,xtol=1e-3,ftol=1e-5)) for q0 in([.12,-1.2,-.95,28,58],[.1,-1.,-.8,40,50],[.3,-.6,-.4,30,35])),key=lambda o:o.fun)
        h.last=(bend,best.x,best.fun);H_=dict(G);h.setthumb(H_,best.x);v,_,_=h.skin(H_);g=gap(v)
        print(h.s,'r',r,'bend',{f:bend[f] for f in FI},'thumb',best.x.round(2),'cost',round(best.fun,3),'deepest',g.min().round(4),flush=True)
        return H_
JOBS=dict(idle=('relaxed','relaxed'),walk=('relaxed','relaxed'),carry=('relaxed','relaxed'),chop=(.0128,'relaxed'),mine=(.0118,'relaxed'),bang=(.0118,.0090),craft=(.0112,'held'),harvest=(.0120,'held'),pick=('held',.0090),lift=('flat','flat'),smash=(.0150,.0150),dig=(.0125,.0125),fish=(.0112,'held'),milk=('held','held'),rope=(.0110,.0110))
def make(a):
    s,k=a;h=Hand(s);B=lambda i,m,r,p:dict(index=i,middle=m,ring=r,pinky=p)
    if k=='relaxed':return a,h.curl(B([16,26,12],[21,32,16],[25,36,18],[29,38,20]),[.10,.10,.12,8,14])
    if k=='flat':return a,h.curl(B([3,8,4],[4,8,5],[6,9,6],[8,10,7]),[0,0,0,2,4])
    if k=='held':return a,h.curl(B([38,48,24],[44,54,28],[48,56,30],[50,56,30]),[.45,.15,.1,14,22])
    return a,h.grip(k)
if __name__=='__main__':
    from multiprocessing import Pool
    todo=sorted({(s,JOBS[j][i]) for j in JOBS for i,s in enumerate('rl')},key=str)
    with Pool(4) as P:np.save(WORK+'fingers.npy',dict(P.imap_unordered(make,todo)),allow_pickle=True)
