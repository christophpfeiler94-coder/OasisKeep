// The finished foot soldiers as plain arrays for tools/ultra/unit-ao.py, unit-surfaces.py and unit-motion.py, where there is no graphics
// card for tools/ultra/export-units.mjs: node tools/foot/ultra.mjs <dir> [unit ...]. The corners are in the order of the packed file.
// Beside them those scripts want <unit>.png (the 2K paint) and <unit>-normal.png (Tripo's relief), see make.sh.
import { NodeIO } from '@gltf-transform/core';import { ALL_EXTENSIONS } from '@gltf-transform/extensions';import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';import fs from 'node:fs';
const HEIGHT={archer:.62,spearman:.62,slave:.6,swordsman:.64,halberdier:.65,engineer:.6,hakim:.6},[dir,...units]=process.argv.slice(2);await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
for(const unit of units.length?units:Object.keys(HEIGHT)){
  const text=fs.readFileSync(new URL(`../../assets/models/${unit}.js`,import.meta.url),'utf8'),doc=await io.readBinary(new Uint8Array(Buffer.from(/["'`]([A-Za-z0-9+/=]{1000,})["'`]/.exec(text)[1],'base64')));
  await doc.transform(dequantize());
  const node=doc.getRoot().listNodes().find(n=>n.getMesh()&&(n.getName()==='idle'||n.getMesh().getName()==='idle')),p=node.getMesh().listPrimitives()[0],m=node.getWorldMatrix();
  const get=(name,w)=>{const a=p.getAttribute(name),out=[];for(let i=0;i<a.getCount();i++){const [x,y,z]=a.getElement(i,[]);out.push([m[0]*x+m[4]*y+m[8]*z+w*m[12],m[1]*x+m[5]*y+m[9]*z+w*m[13],m[2]*x+m[6]*y+m[10]*z+w*m[14]]);}return out;};
  const at=get('POSITION',1),box=[0,1,2].map(c=>at.reduce(([a,b],q)=>[Math.min(a,q[c]),Math.max(b,q[c])],[9,-9])),k=HEIGHT[unit]/(box[1][1]-box[1][0]),mid=c=>(box[c][0]+box[c][1])/2;
  const write=(end,a)=>fs.writeFileSync(`${dir}/${unit}.${end}`,Buffer.from(a.buffer));
  write('pos',Float32Array.from(at.flatMap(([x,y,z])=>[(z-mid(2))*k,(y-box[1][0])*k,-(x-mid(0))*k])));
  write('nor',Float32Array.from(get('NORMAL',0).flatMap(([x,y,z])=>{const l=Math.hypot(x,y,z)||1;return [z/l,y/l,-x/l];})));
  const uv=p.getAttribute('TEXCOORD_0'),t=[];for(let i=0;i<uv.getCount();i++)t.push(...uv.getElement(i,[]));write('uv',Float32Array.from(t));write('idx',Uint32Array.from(p.getIndices().getArray()));
  console.log(unit,at.length,'corners');
}
