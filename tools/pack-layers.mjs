// The shared materials of the town's great buildings: every source texture named in tools/civic/layers.json becomes one layer of
// a texture array (src/civic-materials.js). node tools/pack-layers.mjs   (after tools/civic/gen_textures.py)
// Encoded layers are kept in tools/civic/out/layers, so a second run only encodes what changed.
// Writes assets/materials/civic-colour.bin (1024 px a layer), civic-normal.bin (512 px) and civic-small.webp (the 128 px preview).
// Layers marked "pbr" (tools/civic/gen_stock.py; always the last of the list) have a roughness sheet of their own, <name>_rgh.png:
// those follow the normals in civic-normal.bin, in the same order. A layer whose pictures have not been generated here is taken
// over from the present files as it is, so one new material does not need the sources of all the others.
// A .bin is a 32-bit header length, a JSON header { layers, size, at: [[offset, length], ...] } and one KTX2 (ETC1S) per layer.
import { encodeToKTX2 } from 'ktx2-encoder';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const here=path.dirname(fileURLToPath(import.meta.url)),spec=JSON.parse(fs.readFileSync(here+'/civic/layers.json','utf8')),names=Object.keys(spec),pbr=names.filter(n=>spec[n][2]==='pbr');
if(names.slice(-pbr.length).join()!==pbr.join())throw Error('Layers with a roughness sheet belong at the end');
const SOLID={soil:[124,98,76],water:[68,162,168],dark:[58,48,40],gold:[238,205,130],iron:[79,74,69]};               // no texture of their own
// The paint is lifted for the game's light as tools/pack-building.mjs does with GAIN.
const lift=[1.3,1.19,1.08].map(g=>Array.from({length:256},(_,i)=>{const x=i/255*g;return Math.round(255*(x>.8?.8+.2*Math.tanh((x-.8)/.2):x));}));
const file=(n,s='')=>['civic','citadel'].map(d=>`${here}/${d}/textures/${n}${s}.png`).find(f=>fs.existsSync(f));
const PALE=new Set(['sandstone_light','paving']);                                 // the citadel's pale stones are bright enough
async function pixels(name,size,normal){                                          // normal: false, true or 'rough'
  const f=file(name,normal==='rough'?'_rgh':normal?'_nrm':'');
  if(!f&&!normal&&!SOLID[name])throw Error('No texture for '+name);
  const img=f?sharp(f).resize(size,size,{fit:'fill',kernel:'lanczos3'}).removeAlpha():sharp({create:{width:size,height:size,channels:3,background:normal?{r:128,g:128,b:255}:Object.fromEntries(SOLID[name].map((v,i)=>['rgb'[i],v]))}});
  const data=await img.ensureAlpha().raw().toBuffer();
  if(!normal&&!PALE.has(name))for(let i=0;i<data.length;i++)if(i%4<3)data[i]=lift[i%4][data[i]];
  return new Uint8Array(data);
}
const cache=here+'/civic/out/layers';fs.mkdirSync(cache,{recursive:true});
async function encode(name,size,normal){
  const raw=await pixels(name,size,normal),f=`${cache}/${createHash('sha1').update(raw).update(size+' '+normal).digest('hex')}.ktx2`;
  if(fs.existsSync(f))return fs.readFileSync(f);
  const out=await encodeToKTX2(raw,{isUASTC:false,qualityLevel:normal?200:170,compressionLevel:1,generateMipmap:true,isNormalMap:normal===true,isPerceptual:!normal,isSetKTX2SRGBTransferFunc:!normal,isYFlip:false,imageDecoder:b=>({width:size,height:size,data:b})});
  fs.writeFileSync(f,out);return out;
}
const out=here+'/../assets/materials/civic-',old=['colour','normal'].map(n=>{const b=fs.readFileSync(out+n+'.bin'),k=b.readUInt32LE(0),{at}=JSON.parse(b.subarray(4,4+k));return at.map(([o,l])=>b.subarray(4+k+o,4+k+o+l));});
const known=n=>SOLID[n]||file(n);
if(!isMainThread){
  for(const [i,normal] of workerData)parentPort.postMessage([normal==='rough'?i+pbr.length:i,normal,await encode(names[i],normal?512:1024,normal)]);
}else{
  const jobs=names.flatMap((n,i)=>known(n)?[[i,false],[i,true],...(pbr.includes(n)?[[i,'rough']]:[])]:[]),done=[[],[]];
  const had=old[0].length,shift=pbr.length;                                         // the roughness sheets move up behind the normals of a longer list
  names.forEach((n,i)=>{if(!known(n)){if(!old[0][i])throw Error('No pictures for '+n);old.forEach((l,k)=>{done[k][i]=l[i];});if(pbr.includes(n))done[1][i+shift]=old[1][i+old[1].length-had];console.log('kept',n);}});
  await Promise.all([0,1,2,3].map(k=>new Promise((ok,no)=>{const w=new Worker(new URL(import.meta.url),{workerData:jobs.filter((_,j)=>j%4===k)});w.on('message',([i,n,b])=>{done[n?1:0][i]=b;});w.on('error',no);w.on('exit',ok);})));
  done.forEach((list,n)=>{
    let o=0;const head=Buffer.from(JSON.stringify({layers:list.length,size:n?512:1024,at:list.map(b=>{const r=[o,b.length];o+=b.length;return r;})})),len=Buffer.alloc(4);len.writeUInt32LE(head.length);
    fs.writeFileSync(out+(n?'normal':'colour')+'.bin',Buffer.concat([len,head,...list]));console.log(n?'normal':'colour',o,list.map((x,i)=>(names[i]||'rough')+' '+Math.round(x.length/1024)).join(', '));
  });
  const s=128,cols=6,rows=Math.ceil(names.length/cols),before=fs.readFileSync(out+'small.webp');
  const tiles=await Promise.all(names.map(async(n,i)=>({input:known(n)?Buffer.from(await pixels(n,s,false)):await sharp(before).extract({left:i%cols*s,top:Math.floor(i/cols)*s,width:s,height:s}).ensureAlpha().raw().toBuffer(),raw:{width:s,height:s,channels:4},left:i%cols*s,top:Math.floor(i/cols)*s})));
  await sharp({create:{width:cols*s,height:rows*s,channels:3,background:'#000'}}).composite(tiles).webp({quality:86,effort:6}).toFile(out+'small.webp');
  // The names by number, for the scans that stand in for some of them (src/scan-buildings.js).
  fs.writeFileSync(here+'/../src/civic-names.js','// Written by tools/pack-layers.mjs: the layers of tools/civic/layers.json by their number.\nexport const civicNames=\''+names.join(' ')+'\'.split(\' \');\n');
}
