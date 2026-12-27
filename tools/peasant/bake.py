"""Puts the light man into every pose, with the shading of the full one, for write.mjs. Sixth step of make.sh."""
from reduce import *
from holds import full,tracks
from drape import drape
z=np.load(WORK+'paint.npz');src=z['src'];w=dense[first];pos=[];nor=[];hands={}
for f in fn:
    v=drape(f,skin(*full(f),u,w)[0]);pos.append(v[src]);nor.append(norms(v,T)[src]);hands[f]=tracks(f)
np.array(pos).astype('<f4').tofile(WORK+'pos.bin');np.array(nor).astype('<f4').tofile(WORK+'nor.bin')
json.dump(dict(names=fn,count=len(src),index=z['F'].ravel().tolist(),uv=z['uv'].ravel().tolist(),hands=hands),open(WORK+'man.json','w'))
