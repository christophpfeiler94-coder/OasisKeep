// The woodcutter's load and his rare finds: from Tripo's models (project library, first-person-tools/) to assets/models/prop-*.bin,
// centred and in his own height, with fewer triangles and smaller pictures.
//   node tools/woodcutter/tripo-props.mjs folder-with-the-glb-files
import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTTextureWebP} from '@gltf-transform/extensions';
import {dedup,meshopt,prune,simplify,weld} from '@gltf-transform/functions';import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
const from=process.argv[2],root=new URL('../../',import.meta.url).pathname,TALL=1.75;
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
for(const [name,size,keep] of [['log-bundle',2048,16000],['heartwood',1024,6000],['star-iron',1024,6000]]){
  const d=await io.read(path.join(from,name+'.glb')),R=d.getRoot(),mat=R.listMaterials()[0],p=R.listMeshes()[0].listPrimitives()[0];p.setAttribute('TANGENT',null);
  const P=p.getAttribute('POSITION'),a=P.getArray().slice(),lo=[9,9,9],hi=[-9,-9,-9];
  for(let i=0;i<a.length;i++){lo[i%3]=Math.min(lo[i%3],a[i]);hi[i%3]=Math.max(hi[i%3],a[i]);}
  for(let i=0;i<a.length;i++)a[i]=(a[i]-(lo[i%3]+hi[i%3])/2)/TALL;P.setArray(a);
  const pic=async(t,s,q)=>t.setImage(new Uint8Array(await sharp(t.getImage(),{limitInputPixels:false}).resize(s,s,{kernel:'lanczos3'}).webp({quality:q,effort:5}).toBuffer())).setMimeType('image/webp');
  await Promise.all([pic(mat.getBaseColorTexture(),size,86),pic(mat.getNormalTexture(),size,86),pic(mat.getMetallicRoughnessTexture(),size/2,84)]);d.createExtension(EXTTextureWebP).setRequired(true);
  await d.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:keep*3/p.getIndices().getCount(),error:.004}),dedup(),prune(),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeNormal:10,quantizeTexcoord:14}));
  const file=`assets/models/prop-${name}.bin`;fs.writeFileSync(root+file,await io.writeBinary(d));console.log(file,p.getIndices().getCount()/3,'triangles',(fs.statSync(root+file).size/1024).toFixed(0),'KB',lo.map((l,i)=>((hi[i]-l)*100).toFixed(0)+' cm').join(' x '));
}
