// The stones of the land: assets/models/stones.js and the finer pictures of Ultra Fidelity in assets/ultra/stones/, drawn by src/stones.js.
//   node tools/stones/build.mjs [cache]      Needs npm i --no-save ktx2-encoder.
// Photographed stones from Poly Haven (CC0) that lie whole and closed, thinned and laid together as outcrops, cliffs, rubble and
// shore boulders, each in three levels of detail. All share one colour sheet and one surface sheet (normal x and y, roughness, open sky).
// sources.json pins every download by SHA-256.
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier as S } from 'meshoptimizer';
import { encodeToKTX2 } from 'ktx2-encoder';
import { createHash } from 'node:crypto';
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
await S.ready;await MeshoptEncoder.ready;
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),cache=path.resolve(process.argv[2]||root+'/artifacts/stones/scans');
const pinFile=here+'/sources.json',pins=fs.existsSync(pinFile)?JSON.parse(fs.readFileSync(pinFile,'utf8')):{},used={},agent={headers:{'user-agent':'material-builder'}};
async function fetched(url,file){
  const at=path.join(cache,file);
  if(!fs.existsSync(at)){
    const r=await fetch(url,agent);if(!r.ok)throw Error('Missing scan '+url);
    fs.mkdirSync(path.dirname(at),{recursive:true});fs.writeFileSync(at,Buffer.from(await r.arrayBuffer()));
  }
  const sha256=createHash('sha256').update(fs.readFileSync(at)).digest('hex');
  if(pins[file]&&pins[file].sha256!==sha256)throw Error('Not the pinned file: '+file);
  used[file]={url,sha256};
}
// Each scan has a quarter of the sheets. Every picture is brought to one middle grey first, large shadows and stains by half.
// tone: share of its own colour kept, then a factor for red, green and blue: one bed of pale sandstone. rough: the least roughness; some were photographed damp.
const SCANS={
  block:{id:'namaqualand_boulder_03',cell:[0,0],tone:[.55,1.0,.90,.79],rough:.62},
  slab:{id:'namaqualand_boulder_05',cell:[1,0],tone:[.75,1.02,.915,.80],rough:.62},
  crag:{id:'namaqualand_boulder_02',cell:[0,1],tone:[.55,1.0,.90,.79],rough:.62},
  small:{id:'namaqualand_boulders_01',cell:[1,1],tone:[.7,1.02,.91,.80],rough:.6},
};
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder}),STONES={};
for(const [key,scan] of Object.entries(SCANS)){
  const {id}=scan,list=await (await fetch('https://api.polyhaven.com/files/'+id,agent)).json(),{url,include}=list.gltf['2k'].gltf,dir=id+'/';
  await fetched(url,dir+id+'.gltf');await Promise.all(Object.entries(include).map(([k,v])=>fetched(v.url,dir+k)));
  const pick=k=>path.join(cache,dir,Object.keys(include).find(n=>n.includes(k)));
  scan.maps={colour:pick('_diff_'),normal:pick('_nor_gl_'),arm:pick('_arm_')};
  const doc=await io.read(path.join(cache,dir,id+'.gltf'));await doc.transform(weld());
  for(const node of doc.getRoot().listNodes().filter(n=>n.getMesh())){
    const name=key==='small'?(node.getName().endsWith('_a')?'chip':'cobble'):key,prim=node.getMesh().listPrimitives()[0],get=n=>Float32Array.from(prim.getAttribute(n).getArray());
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(get('POSITION'),3));g.setAttribute('normal',new T.BufferAttribute(get('NORMAL'),3));
    g.applyMatrix4(new T.Matrix4().fromArray(node.getWorldMatrix()));g.computeBoundingBox();const size=g.boundingBox.getSize(new T.Vector3()),mid=g.boundingBox.getCenter(new T.Vector3());
    g.translate(-mid.x,-mid.y,-mid.z);const k=1/Math.max(...size);g.scale(k,k,k);                 // its longest side is 1, its middle at 0
    STONES[name]={cell:scan.cell,pos:g.attributes.position.array,nrm:g.attributes.normal.array,uv:get('TEXCOORD_0'),index:Uint32Array.from(prim.getIndices().getArray()),cuts:new Map()};
    let lo=9,hi=-9;for(const v of STONES[name].uv){lo=Math.min(lo,v);hi=Math.max(hi,v);}if(lo<-.005||hi>1.005)throw Error(name+': tile coordinates leave the picture '+lo+' '+hi);
    console.log(name,id,STONES[name].index.length/3,'triangles',size.toArray().map(v=>(v*k).toFixed(2)).join(' x '));
  }
}
fs.writeFileSync(pinFile,JSON.stringify(Object.fromEntries(Object.entries(used).sort(([a],[b])=>a<b?-1:1)),null,1)+'\n');

// Thinned to about so many triangles; every level of every group asks for its own number.
function thin(name,want){
  const r=STONES[name];if(r.cuts.has(want))return r.cuts.get(want);
  const attr=new Float32Array(r.pos.length/3*5);
  for(let i=0;i<r.pos.length/3;i++)attr.set([r.nrm[3*i]*.35,r.nrm[3*i+1]*.35,r.nrm[3*i+2]*.35,r.uv[2*i]*.6,r.uv[2*i+1]*.6],5*i);
  const by=flags=>S.simplifyWithAttributes(r.index,r.pos,3,attr,5,[1,1,1,1,1],null,want*3,1,flags)[0];
  let cut=by([]);if(cut.length/3>want*1.1)cut=by(['Permissive']);                                       // only if need be across the seams of its picture
  if(!cut.length||cut.length/3>Math.max(70,want*1.25))throw Error(name+' did not thin: '+cut.length/3+' for '+want);
  r.cuts.set(want,cut);return cut;
}
// [stone, triangles, longest side, x, share buried, z, turn (degrees about x, y, z), flat]. The beds of a group dip the same way.
const GROUPS={
  // outcrops, a tile each, their beds along x
  rock0:[['block',900,1.12,-.12,0.40,-.06,6,18,84],['crag',800,1.06,.26,0.42,.24,6,14,-6],['block',420,0.67,.40,0.38,-.26,8,130,-8],['block',260,0.50,-.44,0.38,.36,10,70,-8],['chip',130,0.26,.02,0.20,.56,14,60,0],['chip',80,0.18,-.60,0.20,-.02,0,150,10]],
  rock1:[['block',1000,1.25,.02,0.36,-.10,8,100,-7],['crag',640,0.91,-.22,0.42,.32,6,-8,-7],['block',380,0.63,.46,0.40,.22,12,210,80],['slab',240,0.50,.44,0.22,-.36,10,30,-8],['chip',120,0.26,.18,0.20,.56,20,20,8],['chip',70,0.16,-.56,0.20,.40,0,70,0]],
  rock2:[['crag',1300,1.40,.00,0.34,.02,5,10,-6],['block',620,0.86,.10,0.30,-.28,7,160,82],['block',300,0.54,-.46,0.40,.30,8,-40,-8],['chip',110,0.24,.44,0.22,.44,0,40,0],['chip',80,0.20,.56,0.20,-.24,10,130,0]],
  rock3:[['block',800,1.04,.18,0.36,-.14,6,205,-7],['block',620,0.86,-.32,0.38,.10,8,75,82],['crag',520,0.82,.20,0.40,.38,8,6,-7],['block',300,0.52,-.36,0.40,-.40,6,20,-8],['chip',110,0.24,.56,0.20,.24,12,90,6],['cobble',80,0.16,-.52,0.25,.48,0,10,0]],
  // loose boulders round the rim, drawn at a quarter to half of this
  stray0:[['block',420,1.08,.0,0.42,.0,8,30,82],['chip',90,0.34,.52,0.25,.28,10,60,0],['chip',60,0.22,-.46,0.20,.38,0,140,0]],
  stray1:[['chip',420,1.00,.0,0.28,.0,8,60,-6],['block',110,0.43,-.46,0.40,.34,8,20,0]],
  // rock faces for the great massifs: three tiles across, each reaching a little into its neighbours
  cliff0:[['block',2300,2.86,-.76,0.32,-.10,5,14,84],['block',2000,2.65,.96,0.34,-.12,5,196,82],['crag',1900,2.92,.10,0.36,.98,6,4,-5],['crag',1300,2.38,-.20,0.38,-1.12,5,186,-5],['block',620,1.35,1.46,0.38,.84,9,140,-6],['block',620,1.30,-1.50,0.38,.94,10,60,-7],['block',340,0.86,.52,0.34,1.42,8,24,80],['chip',150,0.42,-.36,0.20,1.60,10,50,0],['chip',110,0.30,1.02,0.20,1.52,0,120,0]],
  cliff1:[['block',2400,2.97,-.30,0.34,-.16,6,104,-6],['block',1700,2.38,1.18,0.32,.10,5,30,84],['block',1300,2.05,-1.36,0.36,.22,6,210,82],['crag',1700,2.70,.02,0.36,1.02,6,-6,-6],['crag',1100,2.16,.44,0.38,-1.20,5,176,-5],['block',500,1.19,1.44,0.38,1.06,10,-30,-6],['block',420,1.08,-1.22,0.38,-1.12,8,80,-6],['chip',140,0.40,-.96,0.20,1.46,10,80,0],['chip',90,0.26,.58,0.20,1.62,0,20,0]],
  // rubble: angular, flat side down, scattered to half a tile
  scree0:[['block',110,.24,.02,.22,.03,10,30,0],['chip',70,.15,.24,.22,-.12,0,110,0],['chip',56,.13,-.22,.2,.16,20,200,0],['block',56,.12,-.06,.25,-.30,0,60,0],['cobble',44,.10,.30,.25,.24,0,20,0],['chip',32,.075,.10,.2,.36,0,300,30],['chip',32,.08,-.38,.2,-.10,0,45,0],['chip',24,.05,.42,.2,.04,0,0,0],['cobble',24,.05,-.24,.2,.40,0,90,0],['chip',24,.045,-.16,.2,-.12,0,70,0]],
  scree1:[['chip',96,.20,-.12,.24,-.06,8,60,4],['chip',80,.17,.20,.2,.18,16,250,0],['block',60,.13,.10,.25,-.26,0,20,0],['chip',44,.10,-.30,.2,.22,0,130,20],['block',36,.09,.38,.22,-.14,6,80,0],['cobble',36,.08,-.04,.25,.38,0,0,0],['chip',24,.06,-.42,.2,-.16,0,200,0],['chip',24,.05,.26,.2,.40,0,40,0],['cobble',20,.045,-.20,.2,-.36,0,10,0]],
  // boulders standing in the shallows, worn round
  bank0:[['cobble',640,.70,-.04,.12,.0,0,20,0],['cobble',200,.30,.34,.3,.16,0,130,10],['chip',80,.17,-.36,.2,.24,0,60,0]],
  bank1:[['chip',620,.66,.02,.22,.0,4,50,-6],['cobble',260,.36,-.34,.3,.14,0,80,0],['cobble',100,.18,.30,.25,.28,0,10,0]],
  bank2:[['slab',560,.74,.0,.16,-.02,6,30,-6],['cobble',240,.34,.30,.3,.22,0,150,0],['chip',90,.18,-.32,.2,.28,10,20,0]],
  // the pebbles of the ground, one stone each: drawn by the thousand and very small (src/ultra/ground-cover.js)
  pebble0:[['chip',96,1,0,.2,0,8,0,0]],
  pebble1:[['cobble',96,1,0,.24,0,0,0,0]],
  // what a catapult throws: a whole stone, seen from every side
  shot:[['chip',420,1,0,0,0,0,0,0]],
};
const LEVELS=[['',1],['Mid',.34],['Far',.11]];
let seed=9;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
function lay(name,parts,share){
  const P=[],N=[],U=[],I=[],tone=[];seed=name.length*977+name.charCodeAt(name.length-1);
  for(const [stone,want,size,x,y,z,a,b,c] of parts){
    const r=STONES[stone],own=.80+rnd()*.20,few=Math.max(name.startsWith('scree')?8:14,Math.round(want*share));
    if(share<.2&&size<(name.startsWith('scree')?.07:.14))continue;                                       // too small to be seen from there
    const cut=thin(stone,few),q=new T.Quaternion().setFromEuler(new T.Euler(...[a,b,c].map(v=>v*Math.PI/180),'YXZ')),m=new T.Matrix4().compose(new T.Vector3(x,0,z),q,new T.Vector3(size,size,size));
    const whole=thin(stone,300);let low=9,top=-9;for(const i of whole){const h=new T.Vector3().fromArray(r.pos,3*i).applyMatrix4(m).y;low=Math.min(low,h);top=Math.max(top,h);}
    m.elements[13]=name==='shot'?0:-low-(top-low)*y;                                                      // the same height in every level
    const at=new Map(),v=new T.Vector3(),corner=i=>{
      if(at.has(i))return at.get(i);
      v.fromArray(r.pos,3*i).applyMatrix4(m);P.push(v.x,v.y,v.z);v.fromArray(r.nrm,3*i).applyQuaternion(q).normalize();N.push(v.x,v.y,v.z);
      const [s,w]=[0,1].map(k=>Math.min(.9995,Math.max(.0005,r.uv[2*i+k])));U.push((r.cell[0]+s)/2,(r.cell[1]+w)/2);tone.push(own);at.set(i,P.length/3-1);return P.length/3-1;};
    for(let t=0;t<cut.length;t+=3){
      const f=[cut[t],cut[t+1],cut[t+2]],deep=name!=='shot'&&f.every(i=>v.fromArray(r.pos,3*i).applyMatrix4(m).y<(name.startsWith('bank')?-.3:-.14));
      if(!deep)I.push(...f.map(corner));                                                                  // what the land covers is left out
    }
  }
  // How much sky each point sees past its neighbours (red) and the tone of its stone (green).
  const shade=new Uint8Array(P.length/3*3),tri=I.length/3,e=new Float32Array(tri*9),reach=name.startsWith('cliff')?1.6:.7;
  for(let t=0;t<tri;t++){const [a,b,c]=[0,1,2].map(k=>I[3*t+k]*3);for(let k=0;k<3;k++){e[9*t+k]=P[a+k];e[9*t+3+k]=P[b+k]-P[a+k];e[9*t+6+k]=P[c+k]-P[a+k];}}
  const hit=(o,d)=>{for(let t=0;t<9*tri;t+=9){
    const px=d[1]*e[t+8]-d[2]*e[t+7],py=d[2]*e[t+6]-d[0]*e[t+8],pz=d[0]*e[t+7]-d[1]*e[t+6],det=e[t+3]*px+e[t+4]*py+e[t+5]*pz;if(Math.abs(det)<1e-10)continue;
    const sx=o[0]-e[t],sy=o[1]-e[t+1],sz=o[2]-e[t+2],u=(sx*px+sy*py+sz*pz)/det;if(u<0||u>1)continue;
    const qx=sy*e[t+5]-sz*e[t+4],qy=sz*e[t+3]-sx*e[t+5],qz=sx*e[t+4]-sy*e[t+3],w=(d[0]*qx+d[1]*qy+d[2]*qz)/det;if(w<0||u+w>1)continue;
    const far=(e[t+6]*qx+e[t+7]*qy+e[t+8]*qz)/det;if(far>.004&&far<reach)return true;}return false;};
  const RAYS=32,ground=!/^(shot|bank)/.test(name);
  for(let i=0;i<P.length/3;i++){
    const nn=N.slice(3*i,3*i+3),o=[0,1,2].map(k=>P[3*i+k]+nn[k]*.012);let open=0,all=0;
    for(let r=0;r<RAYS;r++){
      const y=1-(2*r+1)/RAYS,s=Math.sqrt(1-y*y),a=r*2.399963,d=[Math.cos(a)*s,y,Math.sin(a)*s],w=d[0]*nn[0]+d[1]*nn[1]+d[2]*nn[2];if(w<=.05)continue;
      all+=w;if(ground&&d[1]<0&&o[1]/-d[1]<reach)open+=w*.35;else if(!hit(o,d))open+=w;                    // the sand throws some light back
    }
    shade.set([Math.round(255*Math.max(.2,Math.min(1,open/all))),Math.round(255*tone[i]),255],3*i);
  }
  return {P,N,U,I,shade};
}
const meshes={};
for(const [name,parts] of Object.entries(GROUPS)){
  const row=LEVELS.map(([end,share])=>name==='shot'&&end?null:meshes[name+end]=lay(name,parts,share)).filter(Boolean),top=k=>{const v=row[0].P.filter((_,i)=>i%3===k);return (Math.max(...v)-Math.min(...v)).toFixed(2);};
  console.log(name,row.map(m=>m.I.length/3).join(' / '),'triangles,',top(0),'x',top(2),'height',Math.max(...row[0].P.filter((_,i)=>i%3===1)).toFixed(2));
}

// ---------- the two sheets ----------
const MIDDLE=205,EVEN=.8;                                                                               // how bright the stones are, how even
const C=2048,colour=Buffer.alloc(4*(2*C)**2),surface=Buffer.alloc(4*(2*C)**2);
for(const r of Object.values(SCANS)){
  const raw=f=>sharp(f).resize(C,C).removeAlpha().toColourspace('srgb').raw().toBuffer(),[c,n,a]=await Promise.all([raw(r.maps.colour),raw(r.maps.normal),raw(r.maps.arm)]),[sat,...gain]=r.tone;
  const broad=await sharp(await sharp(r.maps.colour).resize(64,64).greyscale().blur(2.2).png().toBuffer()).resize(C,C,{kernel:'cubic'}).greyscale().raw().toBuffer();
  for(let y=0;y<C;y++)for(let x=0;x<C;x++){
    const i=3*(y*C+x),even=(MIDDLE/Math.max(30,broad[y*C+x]))**EVEN,o=4*((y+r.cell[1]*C)*2*C+x+r.cell[0]*C),grey=c[i]*.3+c[i+1]*.59+c[i+2]*.11,hollow=.72+.28*a[i]/255;
    for(let k=0;k<3;k++){const v=(grey+(c[i+k]-grey)*sat)*even*gain[k]*hollow;colour[o+k]=Math.max(0,v>200?200+55*(1-Math.exp((200-v)/55)):v);}
    surface[o]=n[i];surface[o+1]=n[i+1];surface[o+2]=Math.max(r.rough*255,a[i+1]);colour[o+3]=surface[o+3]=255;
  }
}
const decode=async b=>{const {data,info}=await sharp(Buffer.from(b)).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data:new Uint8Array(data)};};
const pack=async(data,to,srgb,q)=>encodeToKTX2(new Uint8Array(await sharp(data,{raw:{width:2*C,height:2*C,channels:4}}).resize(to,to).png().toBuffer()),{isUASTC:false,qualityLevel:q,compressionLevel:2,
  generateMipmap:true,isPerceptual:srgb,isNormalMap:false,isSetKTX2SRGBTransferFunc:srgb,isYFlip:false,imageDecoder:decode});
if(process.env.PREVIEW)await sharp(colour,{raw:{width:2*C,height:2*C,channels:4}}).resize(1024).jpeg().toFile(process.env.PREVIEW);
const kept=cache+'/sheets.json',print=createHash('sha256').update(colour).update(surface).digest('hex'),done=fs.existsSync(kept)?JSON.parse(fs.readFileSync(kept)):{};
const SHEETS=[[colour,2048,true,205],[surface,2048,false,215],[colour,3328,true,225],[surface,3328,false,225]];     // the slow part, only when a picture has changed; the encoder takes 12 million points at most
for(const [i,s] of SHEETS.entries())if(done[i]!==print&&!(i>1&&process.env.QUICK)){fs.writeFileSync(`${cache}/sheet${i}.ktx2`,await pack(...s));done[i]=print;fs.writeFileSync(kept,JSON.stringify(done));console.log('packed',i);}
const sheets=[0,1].map(i=>new Uint8Array(fs.readFileSync(`${cache}/sheet${i}.ktx2`)));
fs.mkdirSync(root+'/assets/ultra/stones',{recursive:true});
for(const [i,n] of [[2,'colour'],[3,'surface']])if(done[i]===print){fs.copyFileSync(`${cache}/sheet${i}.ktx2`,`${root}/assets/ultra/stones/${n}.ktx2`);console.log('Ultra',n,fs.statSync(`${cache}/sheet${i}.ktx2`).size);}
console.log('sheets',sheets.map(s=>s.length));

const doc=new Document(),buffer=doc.createBuffer(),scene=doc.createScene(),mat=doc.createMaterial('stones');
sheets.forEach((s,i)=>{const t=doc.createTexture(['colour','surface'][i]).setImage(s).setMimeType('image/ktx2');i?mat.setNormalTexture(t):mat.setBaseColorTexture(t);});
doc.createExtension(KHRTextureBasisu).setRequired(true);
for(const [name,{P,N,U,I,shade}] of Object.entries(meshes)){
  const add=(type,a,norm=false)=>doc.createAccessor().setType(type).setArray(a).setNormalized(norm).setBuffer(buffer);
  const prim=doc.createPrimitive().setMaterial(mat).setIndices(add('SCALAR',Uint16Array.from(I))).setAttribute('POSITION',add('VEC3',Float32Array.from(P)))
    .setAttribute('NORMAL',add('VEC3',Float32Array.from(N))).setAttribute('TEXCOORD_0',add('VEC2',Float32Array.from(U))).setAttribute('COLOR_0',add('VEC3',shade,true));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
}
await doc.transform(reorder({encoder:MeshoptEncoder}),quantize({pattern:/^(POSITION|NORMAL|TEXCOORD_0)$/,quantizePosition:14,quantizeNormal:10,quantizeTexcoord:14}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
const file=root+'/assets/models/stones.js';fs.writeFileSync(file,"export default '"+Buffer.from(await io.writeBinary(doc)).toString('base64')+"';\n");
console.log(file,fs.statSync(file).size,'bytes');
