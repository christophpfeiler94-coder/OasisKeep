"""Finds the open rims of a mesh."""
import numpy as np
def loops(T):
    e=np.r_[T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]];s=set(map(tuple,e.tolist()));b=[(a,c) for a,c in s if (c,a) not in s];nx={}
    for a,c in b:nx.setdefault(a,[]).append(c)
    out=[]
    while nx:
        a=next(iter(nx));L=[a]
        while True:
            c=L[-1]
            if c not in nx:break
            n_=nx[c].pop()
            if not nx[c]:del nx[c]
            if n_ in L:L=L[L.index(n_):];break
            L.append(n_)
        out.append(L)
    return out
