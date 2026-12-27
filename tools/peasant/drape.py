"""How robe and trousers hang when his thighs fold up against him: bones turn a robe inside out there, so it follows the first man's."""
from fit import *
from reduce import u,T,first,norms
import scipy.sparse as sp
DEEP=('craft','milk','lift')
rest=skin(*pose(*(lambda d:(d['G'],d['t']))(np.load(WORK+'idle.npy',allow_pickle=True).item())),u,dense[first])[0]
_w=dense[first];_arm=_w[:,[i for i in range(nj) if isdesc(i,ix['clavicle_l']) or isdesc(i,ix['clavicle_r'])]].sum(1);_sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
SHARE=_sm(.13,.20,u[:,1])*(1-_sm(.53,.62,u[:,1]))*(1-_sm(.05,.3,_arm)) # from below the knees to the belt
K=np.where(SHARE>0)[0]
_i=old[fn.index('idle')];_key=np.unique(np.round(_i*20000).astype(int),axis=0,return_index=True,return_inverse=True);_f,_v=_key[1],_key[2].ravel();_on=norms(_i[_f],_v[OI]);NEAR=20
_c=dict(np.load(WORK+'corr.npz'));_ok=np.zeros(len(_i),bool);_ok[_c['ids']]=True;_ok=np.where(np.bincount(_v,_ok,len(_f))>0)[0] # not his old hands and sleeves
_nn=norms(rest,T);_d,_j=cKDTree(np.c_[_i[_f][_ok],_on[_ok]*.04]).query(np.c_[rest[K],_nn[K]*.04],k=NEAR);_j=_ok[_j];_q=np.exp(-.5*(_d/np.maximum(_d[:,[6]],.012))**2);_q/=_q.sum(1,keepdims=True)
_e=np.unique(np.sort(np.r_[T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]],1),axis=0);_g=sp.coo_matrix((np.ones(2*len(_e)),(np.r_[_e[:,0],_e[:,1]],np.r_[_e[:,1],_e[:,0]])),shape=(len(u),)*2).tocsr();_g=sp.diags(1/np.maximum(np.asarray(_g.sum(1)).ravel(),1))@_g
_p=cKDTree(rest[K]);_l=_p.sparse_distance_matrix(_p,.022,output_type='coo_matrix').tocsr();_l.data=np.exp(-.5*(_l.data/.009)**2);_l=_l+sp.diags(1-_l.diagonal());_l=sp.diags(1/np.asarray(_l.sum(1)).ravel())@_l
def drape(f,v):
    """v: the skinned man in pose f"""
    if re.sub(r'\d','',f) not in DEEP:return v
    a=_i[_f][_j];b=old[fn.index(f)][_f][_j];ca=(_q[...,None]*a).sum(1);cb=(_q[...,None]*b).sum(1)
    M=np.einsum('vk,vka,vkb->vab',_q,b-cb[:,None],a-ca[:,None]);U,_,Vt=np.linalg.svd(M);S=np.ones((len(K),3));S[:,2]=np.sign(np.linalg.det(U@Vt));R=(U*S[:,None])@Vt
    # each turn agrees with its neighbours', so that the cloth does not crumple
    full=np.zeros((len(u),9));full[K]=R.reshape(-1,9);on=np.zeros(len(u));on[K]=1;den=None
    for _ in range(4):
        den=_g@on;full=np.where(on[:,None]>0,.4*full+.6*(_g@full)/np.maximum(den,1e-9)[:,None],0)
    # and lining and outside go as one
    t=cb-np.einsum('vab,vb->va',full[K].reshape(-1,3,3),ca);M=np.c_[full[K],t]
    for _ in range(3):M=_l@M
    to=np.zeros_like(v);to[K]=np.einsum('vab,vb->va',M[:,:9].reshape(-1,3,3),rest[K])+M[:,9:];o=v+SHARE[:,None]*(to-v)
    s=(SHARE>.02)[:,None]
    for k in range(6):o=np.where(s,o+(.5 if k%2==0 else -.52)*(_g@o-o),o)
    return o
