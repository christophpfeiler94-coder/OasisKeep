"""Hands the arms and the axe over to write.mjs as plain numbers."""
import os,json,numpy as np
O=os.environ['PEASANT_WORK']+'/fp/';a=np.load(O+'arms.npz');x=np.load(O+'axe.npz');M={}
def put(n,k,v,t):np.ascontiguousarray(v.astype(t)).tofile(O+f'{n}-{k}.raw')
for k,t in(('T','<u4'),('P','<f4'),('N','<f4'),('J','u1'),('W','<f4')):put('arms',k,a[k],t)
put('arms','U',a['UV'],'<f4');M['arms']=dict(skin=True)
for n in sorted({k.rsplit('_',1)[0] for k in x.files}):
    for k,t in(('T','<u4'),('P','<f4'),('N','<f4'),('U','<f4')):put(n,k,x[f'{n}_{k}'],t)
    M[n]={}
json.dump(dict(meshes=M,arms=json.load(open(O+'arms.json')),axe=json.load(open(O+'axe.json'))),open(O+'meshes.json','w'))
