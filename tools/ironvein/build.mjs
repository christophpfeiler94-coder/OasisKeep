// The iron veins of the map: assets/models/ironvein.js, drawn by src/iron-vein.js.   node tools/ironvein/build.mjs [cache]
// Four photographed rocks from Poly Haven (CC0) that look like iron ore, thinned, laid together as three groups of a tile each, with one
// colour sheet and one surface sheet (normal x and y, roughness) between them. sources.json pins every download by SHA-256.
// Needs npm i --no-save ktx2-encoder.
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier as S } from 'meshoptimizer';
import { encodeToKTX2 } from 'ktx2-encoder';
import { createHash } from 'node:crypto';
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
await S.ready;await MeshoptEncoder.ready;
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),cache=path.resolve(process.argv[2]||root+'/artifacts/ironvein');
const pinFile=here+'/sources.json',pins=fs.existsSync(pinFile)?JSON.parse(fs.readFileSync(pinFile,'utf8')):{};
const agent={headers:{'user-agent':'material-builder'}};
async function fetched(url,file){
  const at=path.join(cache,file);
  if(!fs.existsSync(at)){
    const r=await fetch(url,agent);if(!r.ok)throw Error('Missing scan '+url);
    fs.mkdirSync(path.dirname(at),{recursive:true});fs.writeFileSync(at,Buffer.from(await r.arrayBuffer()));
  }
  const data=fs.readFileSync(at),sha256=createHash('sha256').update(data).digest('hex');
  if(pins[file]&&pins[file].sha256!==sha256)throw Error('Not the pinned file: '+file);
  pins[file]={url,sha256};return data;
}
// Where each rock's picture lies on the sheet, how its colour is moved [saturation, then a factor for red, green and blue], and its least
// roughness: two of them were photographed wet.
const ROCKS={
  rust:{id:'namaqualand_boulder_04',cell:[0,0],tone:[1.15,1.04,.88,.8],rough:.6},
  crag:{id:'namaqualand_boulder_02',cell:[1,0],tone:[1.2,1.2,.94,.82],rough:.55},
  ore:{id:'rock_07',cell:[0,1],tone:[.62,1.42,1.34,1.38],rough:.4},
  shard:{id:'rock_09',cell:[1,1],tone:[1.15,1.12,.98,.94],rough:.45},
};
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
for(const rock of Object.values(ROCKS)){
  const id=rock.id,list=await (await fetch('https://api.polyhaven.com/files/'+id,agent)).json(),{url,include}=list.gltf['1k'].gltf,dir=id+'/';
  await fetched(url,dir+id+'.gltf');for(const [k,v] of Object.entries(include))await fetched(v.url,dir+k);
  const pick=k=>path.join(cache,dir,Object.keys(include).find(n=>n.includes(k)));
  rock.maps={colour:pick('_diff_'),normal:pick('_nor_gl_'),arm:pick('_arm_')};
  const doc=await io.read(path.join(cache,dir,id+'.gltf')),node=doc.getRoot().listNodes().find(n=>n.getMesh()),prims=node.getMesh().listPrimitives();
  if(prims.length!==1)throw Error(id+' has several parts');
  await doc.transform(weld());
  const prim=node.getMesh().listPrimitives()[0],get=n=>Float32Array.from(prim.getAttribute(n).getArray()),place=new T.Matrix4().fromArray(node.getWorldMatrix());
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(get('POSITION'),3));g.setAttribute('normal',new T.BufferAttribute(get('NORMAL'),3));
  g.applyMatrix4(place);g.computeBoundingBox();const size=g.boundingBox.getSize(new T.Vector3()),mid=g.boundingBox.getCenter(new T.Vector3());
  g.translate(-mid.x,-mid.y,-mid.z);const k=1/Math.max(...size);g.scale(k,k,k);                 // its longest side is 1, its middle at 0
  Object.assign(rock,{pos:g.attributes.position.array,nrm:g.attributes.normal.array,uv:get('TEXCOORD_0'),index:Uint32Array.from(prim.getIndices().getArray())});
  let lo=9,hi=-9;for(const v of rock.uv){lo=Math.min(lo,v);hi=Math.max(hi,v);}if(lo<-.001||hi>1.001)throw Error(id+': tile coordinates leave the picture');
  console.log(id,rock.index.length/3,'triangles',size.toArray().map(v=>(v*k).toFixed(2)).join(' x '));
}
fs.writeFileSync(pinFile,JSON.stringify(Object.fromEntries(Object.entries(pins).sort(([a],[b])=>a<b?-1:1)),null,1)+'\n');

// [rock, triangles, longest side in tiles, x, share buried, z, turn (degrees about x, y, z)]. The vein runs along x.
const GROUPS=[
  [['crag',900,1.12,-.10,.36,.02,6,76,6],['ore',420,.66,.28,.30,.20,-52,20,18],['rust',420,.62,.36,.42,-.26,10,120,-12],['shard',150,.44,-.36,.22,.36,-30,60,20],['shard',120,.36,.02,.2,-.42,24,200,-14],['ore',110,.25,.02,.25,.50,12,100,0],['shard',70,.17,.52,.2,.44,0,10,30],['ore',70,.15,-.56,.2,.12,0,60,0]],
  [['rust',560,.86,-.16,.44,-.10,14,30,16],['crag',620,.88,.26,.38,.08,-8,250,-8],['ore',340,.56,-.30,.28,.28,-44,-40,-10],['shard',170,.46,.10,.2,-.40,-24,140,12],['ore',110,.28,.40,.2,.42,-10,20,14],['shard',80,.2,-.02,.2,.54,6,40,-20],['ore',60,.13,-.54,.2,-.30,0,10,0]],
  [['ore',460,.84,.02,.34,.00,-30,82,16],['crag',560,.80,-.32,.40,-.20,0,200,-10],['shard',200,.52,.36,.22,.24,-26,-20,18],['rust',320,.50,.32,.45,-.30,4,-70,10],['shard',110,.30,-.22,.2,.40,16,140,20],['ore',80,.2,.10,.2,.52,0,20,0],['shard',60,.14,.56,.2,-.06,0,80,0]],
];
const groups=GROUPS.map((parts,n)=>{
  const P=[],N=[],U=[],I=[];
  for(const [name,want,size,x,y,z,a,b,c] of parts){
    const r=ROCKS[name],attr=new Float32Array(r.pos.length/3*5);
    for(let i=0;i<r.pos.length/3;i++)attr.set([r.nrm[3*i]*.35,r.nrm[3*i+1]*.35,r.nrm[3*i+2]*.35,r.uv[2*i]*.6,r.uv[2*i+1]*.6],5*i);
    const [cut]=S.simplifyWithAttributes(r.index,r.pos,3,attr,5,[1,1,1,1,1],null,want*3,1,['Prune']);
    if(Math.abs(cut.length/3-want)>want*.1)throw Error(name+' did not thin: '+cut.length/3);
    const q=new T.Quaternion().setFromEuler(new T.Euler(...[a,b,c].map(v=>v*Math.PI/180),'YXZ')),m=new T.Matrix4().compose(new T.Vector3(x,0,z),q,new T.Vector3(size,size,size));
    let low=9,top=-9;for(const i of cut){const h=new T.Vector3().fromArray(r.pos,3*i).applyMatrix4(m).y;low=Math.min(low,h);top=Math.max(top,h);}
    m.elements[13]=-low-(top-low)*y;
    const at=new Map(),v=new T.Vector3(),corner=i=>{
      if(at.has(i))return at.get(i);
      v.fromArray(r.pos,3*i).applyMatrix4(m);P.push(v.x,v.y,v.z);v.fromArray(r.nrm,3*i).applyQuaternion(q).normalize();N.push(v.x,v.y,v.z);
      U.push((r.cell[0]+r.uv[2*i])/2,(r.cell[1]+r.uv[2*i+1])/2);at.set(i,P.length/3-1);return P.length/3-1;};
    for(let t=0;t<cut.length;t+=3){
      const f=[cut[t],cut[t+1],cut[t+2]],deep=f.every(i=>v.fromArray(r.pos,3*i).applyMatrix4(m).y<-.12);   // never seen: the land covers it
      if(!deep)I.push(...f.map(corner));
    }
  }
  // How much sky each point sees past its neighbours, kept as a grey in the points.
  const ao=new Uint8Array(P.length/3*3),tri=I.length/3,e=new Float32Array(tri*9);
  for(let t=0;t<tri;t++){const [a,b,c]=[0,1,2].map(k=>I[3*t+k]*3);for(let k=0;k<3;k++){e[9*t+k]=P[a+k];e[9*t+3+k]=P[b+k]-P[a+k];e[9*t+6+k]=P[c+k]-P[a+k];}}
  const hit=(o,d)=>{for(let t=0;t<9*tri;t+=9){
    const px=d[1]*e[t+8]-d[2]*e[t+7],py=d[2]*e[t+6]-d[0]*e[t+8],pz=d[0]*e[t+7]-d[1]*e[t+6],det=e[t+3]*px+e[t+4]*py+e[t+5]*pz;if(Math.abs(det)<1e-9)continue;
    const sx=o[0]-e[t],sy=o[1]-e[t+1],sz=o[2]-e[t+2],u=(sx*px+sy*py+sz*pz)/det;if(u<0||u>1)continue;
    const qx=sy*e[t+5]-sz*e[t+4],qy=sz*e[t+3]-sx*e[t+5],qz=sx*e[t+4]-sy*e[t+3],w=(d[0]*qx+d[1]*qy+d[2]*qz)/det;if(w<0||u+w>1)continue;
    const far=(e[t+6]*qx+e[t+7]*qy+e[t+8]*qz)/det;if(far>.004&&far<.7)return true;}return false;};
  const RAYS=48;
  for(let i=0;i<P.length/3;i++){
    const nn=N.slice(3*i,3*i+3),o=[0,1,2].map(k=>P[3*i+k]+nn[k]*.012);let open=0,all=0;
    for(let r=0;r<RAYS;r++){
      const y=1-(2*r+1)/RAYS,s=Math.sqrt(1-y*y),a=r*2.399963,d=[Math.cos(a)*s,y,Math.sin(a)*s],w=d[0]*nn[0]+d[1]*nn[1]+d[2]*nn[2];if(w<=.05)continue;
      all+=w;if(d[1]<0?!(o[1]/-d[1]<.7):!hit(o,d))open+=w;else if(d[1]<0)open+=w*.35;                 // the sand throws some light back
    }
    ao.fill(Math.round(255*Math.max(.22,Math.min(1,open/all))),3*i,3*i+3);
  }
  console.log('group',n,tri,'triangles',P.length/3,'points, height',Math.max(...P.filter((_,i)=>i%3===1)).toFixed(2));
  return {P,N,U,I,ao};
});

// ---------- the two sheets ----------
const C=1024,colour=Buffer.alloc(4*(2*C)**2),surface=Buffer.alloc(4*(2*C)**2);
for(const r of Object.values(ROCKS)){
  const raw=f=>sharp(f).resize(C,C).removeAlpha().raw().toBuffer(),[c,n,a]=await Promise.all([raw(r.maps.colour),raw(r.maps.normal),raw(r.maps.arm)]),[sat,...gain]=r.tone;
  for(let y=0;y<C;y++)for(let x=0;x<C;x++){
    const i=3*(y*C+x),o=4*((y+r.cell[1]*C)*2*C+x+r.cell[0]*C),grey=c[i]*.3+c[i+1]*.59+c[i+2]*.11,shade=.4+.6*a[i]/255;
    for(let k=0;k<3;k++)colour[o+k]=Math.max(0,Math.min(255,(grey+(c[i+k]-grey)*sat)*gain[k]*shade));
    surface[o]=n[i];surface[o+1]=n[i+1];surface[o+2]=Math.max(r.rough*255,a[i+1]);colour[o+3]=surface[o+3]=255;
  }
}
const decode=async b=>{const {data,info}=await sharp(Buffer.from(b)).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data:new Uint8Array(data)};};
const png=(data,to)=>sharp(data,{raw:{width:2*C,height:2*C,channels:4}}).resize(to,to).png().toBuffer();
const pack=async(data,to,srgb)=>encodeToKTX2(new Uint8Array(await png(data,to)),{isUASTC:false,qualityLevel:srgb?200:230,compressionLevel:2,
  generateMipmap:true,isPerceptual:srgb,isNormalMap:false,isSetKTX2SRGBTransferFunc:srgb,isYFlip:false,imageDecoder:decode});
const sheets=[await pack(colour,2048,true),await pack(surface,1024,false)];console.log('sheets',sheets.map(s=>s.length));

const doc=new Document(),buffer=doc.createBuffer(),scene=doc.createScene(),mat=doc.createMaterial('ironvein');
sheets.forEach((s,i)=>{const t=doc.createTexture(['colour','surface'][i]).setImage(s).setMimeType('image/ktx2');i?mat.setNormalTexture(t):mat.setBaseColorTexture(t);});
const {KHRTextureBasisu}=await import('@gltf-transform/extensions');doc.createExtension(KHRTextureBasisu).setRequired(true);
groups.forEach(({P,N,U,I,ao},n)=>{
  const add=(type,a,norm=false)=>doc.createAccessor().setType(type).setArray(a).setNormalized(norm).setBuffer(buffer);
  const prim=doc.createPrimitive().setMaterial(mat).setIndices(add('SCALAR',Uint16Array.from(I))).setAttribute('POSITION',add('VEC3',Float32Array.from(P)))
    .setAttribute('NORMAL',add('VEC3',Float32Array.from(N))).setAttribute('TEXCOORD_0',add('VEC2',Float32Array.from(U))).setAttribute('COLOR_0',add('VEC3',ao,true));
  scene.addChild(doc.createNode('vein'+n).setMesh(doc.createMesh('vein'+n).addPrimitive(prim)));
});
await doc.transform(reorder({encoder:MeshoptEncoder}),quantize({pattern:/^(POSITION|NORMAL|TEXCOORD_0)$/,quantizePosition:14,quantizeNormal:10,quantizeTexcoord:14}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
const file=root+'/assets/models/ironvein.js';fs.writeFileSync(file,"export default '"+Buffer.from(await io.writeBinary(doc)).toString('base64')+"';\n");
console.log(file,fs.statSync(file).size,'bytes');
