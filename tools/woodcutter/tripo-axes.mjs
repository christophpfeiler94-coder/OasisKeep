// The axes in the woodcutter's hands: from Tripo's models (H3.5, 8K artwork, kept in the project library under first-person-tools/)
// to assets/models/axe-*.bin and src/woodcutter-axes.js. Fewer triangles, smaller pictures, his own height as the measure, and a haft
// that is as thick as his closed fists where he holds it.
//   node tools/woodcutter/tripo-axes.mjs folder-with-the-glb-files
import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTTextureWebP} from '@gltf-transform/extensions';
import {dedup,meshopt,prune,simplify,weld} from '@gltf-transform/functions';import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
const from=process.argv[2],root=new URL('../../',import.meta.url).pathname,TALL=1.75,FIST=.0195; // metres: the man, and half the haft in his fist
const NAMES={one0:'axe-1-worn',one1:'axe-2-iron',one2:'axe-3-steel',one3:'axe-4-broad',one4:'axe-5-damascus',one5:'axe-6-masters',two:'axe-7-two-handed',dual:'axe-8-twin',star:'axe-9-star'};
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder}),out={};
const step=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
for(const [key,name] of Object.entries(NAMES)){
  const d=await io.read(path.join(from,name+'.glb')),R=d.getRoot(),mat=R.listMaterials()[0],p=R.listMeshes()[0].listPrimitives()[0];p.setAttribute('TANGENT',null);
  // how thick the haft is, every centimetre
  const P=p.getAttribute('POSITION'),a=P.getArray().slice(),n=a.length/3,tall=Math.max(...Array.from({length:n},(_,i)=>a[i*3+1])),rows=Math.ceil(tall*100)+1,box=Array.from({length:rows},()=>[9,-9,9,-9]);
  for(let i=0;i<n;i++){const b=box[Math.round(a[i*3+1]*100)];b[0]=Math.min(b[0],a[i*3]);b[1]=Math.max(b[1],a[i*3]);b[2]=Math.min(b[2],a[i*3+2]);b[3]=Math.max(b[3],a[i*3+2]);}
  const thin=k=>{const raw=box.map(b=>Math.min(1,FIST/Math.max(.001,(b[k*2+1]-b[k*2])/2)));return raw.map((_,i)=>{let s=0,w=0;for(let j=-3;j<=3;j++){const v=raw[i+j];if(v!==undefined){s+=v;w++;}}return s/w;});},tx=thin(0),tz=thin(1),end=key==='two'?.52:key==='dual'?.24:.42;
  let edge=0;for(let i=0;i<n;i++)edge=Math.max(edge,a[i*3]);let lo=9,hi=-9;for(let i=0;i<n;i++)if(a[i*3]>edge-.004){lo=Math.min(lo,a[i*3+1]);hi=Math.max(hi,a[i*3+1]);}
  for(let i=0;i<n;i++){const y=a[i*3+1],w=step(.015,.05,y)*(1-step(end-.08,end,y)),f=Math.min(rows-1.001,y*100),j=Math.floor(f),t=f-j,at=l=>l[j]*(1-t)+l[j+1]*t;
    a[i*3]*=(1+(at(tx)-1)*w)/TALL;a[i*3+1]=y/TALL;a[i*3+2]*=(1+(at(tz)-1)*w)/TALL;}
  P.setArray(a);out[key]={top:+((lo+hi)/2/TALL).toFixed(4),reach:+(edge/TALL).toFixed(4),bump:mat.getNormalScale()};
  const pic=async(t,size,q)=>t.setImage(new Uint8Array(await sharp(t.getImage(),{limitInputPixels:false}).resize(size,size,{kernel:'lanczos3'}).webp({quality:q,effort:5}).toBuffer())).setMimeType('image/webp');
  await Promise.all([pic(mat.getBaseColorTexture(),2048,86),pic(mat.getNormalTexture(),2048,86),pic(mat.getMetallicRoughnessTexture(),1024,84)]);d.createExtension(EXTTextureWebP).setRequired(true);
  await d.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:.16,error:.0012}),dedup(),prune(),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeNormal:10,quantizeTexcoord:14}));
  const file=`assets/models/axe-${key}.bin`;fs.writeFileSync(root+file,await io.writeBinary(d));console.log(file,p.getIndices().getCount()/3,'triangles',(fs.statSync(root+file).size/1024).toFixed(0),'KB',JSON.stringify(out[key]));
}
fs.writeFileSync(root+'src/woodcutter-axes.js',`// Written by tools/woodcutter/tripo-axes.mjs, in his own height. top: how high on the haft the middle of the edge is, reach: how far the\n// edge is from the haft, bump: how strong the relief is. one0 to one5 are the six steps of the ordinary axe.\nexport const AXE_MODELS = ${JSON.stringify(out,null,0).replace(/("\w+"):\{/g,'\n  $1: {').replace(/"(\w+)":/g,'$1: ').replace(/,(?=\w)/g,', ').replace(/\}$/,',\n}')};\n`);
