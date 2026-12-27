"""Closes the tears in the scan and takes him down from 25,000 triangles; hands and forearms keep all of theirs. Fourth step of make.sh."""
from fit import *
import subprocess
from scipy.sparse.csgraph import connected_components as cc
import scipy.sparse as sp
BUDGET=dict(handR=900,handL=900,armR=170,armL=170,head=2050,body=4300)
u,first,inv=np.unique(X.round(6),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();T=inv[A['I'].reshape(-1,3)];T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,2]!=T[:,0])]
n,l=cc(sp.coo_matrix((np.ones(len(T)*2),(np.r_[T[:,0],T[:,1]],np.r_[T[:,1],T[:,2]])),shape=(len(u),)*2),directed=False);big=np.bincount(l).argmax();T=T[l[T[:,0]]==big]
from holes import loops
def fill(T,most=.3):
    """closes the small tears the scan was cut with: each rim gets the lightest set of triangles that spans it"""
    more=[]
    for L in loops(T):
        q=u[L];n_=len(L)
        if n_<3 or n_>14 or np.linalg.norm(q-np.roll(q,-1,0),axis=1).sum()>most:continue
        area=lambda i,j,k:np.linalg.norm(np.cross(q[j]-q[i],q[k]-q[i]));C={};K={}
        for g_ in range(1,n_):
            for i in range(n_-g_):
                k=i+g_
                if g_==1:C[i,k]=0;continue
                C[i,k],K[i,k]=min((C[i,j]+C[j,k]+area(i,j,k),j) for j in range(i+1,k))
        st=[(0,n_-1)]
        while st:
            i,k=st.pop()
            if k-i<2:continue
            j=K[i,k];more.append([L[k],L[j],L[i]]);st+=[(i,j),(j,k)]
    print('closed with',len(more),'triangles');return np.r_[T,np.array(more)] if more else T
def norms(V,T):
    c=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);o=np.zeros_like(V)
    for k in range(3):
        for a in range(3):o[:,a]+=np.bincount(T[:,k],c[:,a],len(V))
    return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
T=fill(T);T=fill(T)
W=dense0[first];g=lambda b:W[:,[i for i in range(nj) if isdesc(i,ix[b])]].sum(1)
hand={s:g('hand_'+s) for s in 'rl'};low={s:g('lowerarm_'+s) for s in 'rl'};headw=g('neck_01')
dist=lambda s:((u-head[ix['lowerarm_'+s]])@(head[ix['hand_'+s]]-head[ix['lowerarm_'+s]]))/((head[ix['hand_'+s]]-head[ix['lowerarm_'+s]])**2).sum()
tw=lambda w:w[T].mean(1);lab=np.zeros(len(T),int)
lab[tw(headw)>.5]=5
for k,s in enumerate('rl'):
    d=tw(dist(s));o=(tw(low[s])>.5);lab[o&(d>.35)]=3+k;lab[o&(d>.93)]=1+k
if __name__=='__main__':
    names=['body','handR','handL','armR','armL','head'];Nn=norms(u,T)
    json.dump(dict(p=u.ravel().tolist(),n=Nn.ravel().tolist(),parts=[dict(name=n_,idx=T[lab==i].ravel().tolist(),tris=BUDGET[n_],w=.012 if i in(1,2) else .02) for i,n_ in enumerate(names)]),open(WORK+'weld.json','w'))
    subprocess.run(['node',os.path.dirname(os.path.abspath(__file__))+'/reduce.mjs',WORK],check=True)
    L=json.load(open(WORK+'light.json'));F=np.concatenate([np.array(x).reshape(-1,3) for x in L]);fl=np.concatenate([[i]*(len(x)//3) for i,x in enumerate(L)])
    np.savez(WORK+'light.npz',F=F,part=fl,u=u,T=T,first=first,lab=lab)
