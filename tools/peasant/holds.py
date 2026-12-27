"""One finished pose: the body from frames.py with the fingers of its job, and where his hands are in it."""
from fit import *
from fingers import JOBS
res=np.load(WORK+'fit.npy',allow_pickle=True).item();FG=np.load(WORK+'fingers.npy',allow_pickle=True).item()
def full(f):
    G=dict(res[f][0]);j=re.sub(r'\d','',f)
    for i,s in enumerate('rl'):G.update(FG[(s,JOBS[j][i])])
    return pose(G,res[f][1])
def tracks(f):
    """hands.js for this frame, read off his real hands"""
    R,p=full(f);j=re.sub(r'\d','',f);o_={}
    for i,s in enumerate('rl'):
        Rw=R[ix['hand_'+s]]@HF[s];r=JOBS[j][i];r=r if isinstance(r,float) else TRAY[0] if j=='lift' else .012;g=p[ix['hand_'+s]]+Rw@np.array([0,GY,PALM[s]+r]);w=g-Rw[:,1]*.85*.0385-Rw[:,2]*.016
        o_[s.upper()]=np.r_[w,w+Rw[:,1]*.0385,p[ix['lowerarm_'+s]],Rw[:,0],Rw[:,1],Rw[:,2],p[ix['upperarm_'+s]]].round(4).tolist()
    return o_
