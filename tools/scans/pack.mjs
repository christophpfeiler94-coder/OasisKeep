// The shared library of scanned materials (src/scan-library.js), packed for the game: node tools/scans/pack.mjs [cache]
// library.json lists the materials in the order of their layers. Each comes from Poly Haven ("poly") or ambientCG ("acg"), both CC0.
// sources.json pins every downloaded file by SHA-256; a new material is added to it on its first run.
//   scan-colour.bin   1024 px a layer, ETC1S: base colour
//   scan-surface.bin  512 px a layer, UASTC: normal x, normal y, roughness, and height darkened by the ambient occlusion
//   scan-small.webp, scan-surface-small.webp   the 128 px previews
// Also writes src/scan-table.js: scale, tint, mean tone (linear) and metal of every layer. Needs npm i --no-save ktx2-encoder.
import { encodeToKTX2 } from 'ktx2-encoder';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),out=root+'/assets/materials/scan-';
const cache=isMainThread?path.resolve(process.argv[2]||root+'/artifacts/scans'):workerData.cache;
const library=JSON.parse(fs.readFileSync(here+'/library.json','utf8')),names=Object.keys(library),N=1024,S=512;
const pins=fs.existsSync(here+'/sources.json')?JSON.parse(fs.readFileSync(here+'/sources.json','utf8')):{};
const agent={headers:{'user-agent':'material-builder'}},sha=b=>createHash('sha256').update(b).digest('hex');
async function fetched(url,file){
  const at=path.join(cache,file);
  if(!fs.existsSync(at)){
    const r=await fetch(url,agent);if(!r.ok)throw Error('Missing scan '+url);
    fs.mkdirSync(path.dirname(at),{recursive:true});fs.writeFileSync(at,Buffer.from(await r.arrayBuffer()));
  }
  const data=fs.readFileSync(at),digest=sha(data);
  if(pins[file]&&pins[file].sha256!==digest)throw Error('Not the pinned file: '+file);
  pins[file]={url,sha256:digest};return data;
}
async function maps({poly,acg,flat,file='diff'}){ // file: what its colour map is called; flat: the scan was published without a height map
                                                                                 // { colour, normal, rough, ao, height } as files
  if(poly){
    const get=k=>fetched(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${poly}/${poly}_${k}_1k.jpg`,`${poly}/${k}.jpg`);
    const [colour,normal,arm]=await Promise.all([file,'nor_gl','arm'].map(get));
    return {colour,normal,arm,height:flat?null:await get('disp')};
  }
  const zip=acg+'/1k.zip';await fetched(`https://ambientcg.com/get?file=${acg}_1K-JPG.zip`,zip);
  const take=k=>execFileSync('unzip',['-p',path.join(cache,zip),`${acg}_1K-JPG_${k}.jpg`],{maxBuffer:1<<28});
  return {colour:take('Color'),normal:take('NormalGL'),rough:take('Roughness'),height:take('Displacement')};
}
const raw=(b,turn,srgb=false)=>{let s=sharp(b);if(turn)s=s.rotate(90);s=s.resize(N,N,{fit:'fill'}).removeAlpha();return (srgb?s.toColourspace('srgb'):s).raw().toBuffer({resolveWithObject:true}).then(({data,info})=>({data,n:info.channels}));};
async function layer(name){
  const def=library[name],m=await maps(def),[c,n,a,h]=await Promise.all([raw(m.colour,def.turn,true),raw(m.normal,def.turn),raw(m.arm||m.rough,def.turn),raw(m.height||m.arm,def.turn)]);
  const colour=new Uint8Array(4*N*N),surface=new Uint8Array(4*N*N),sum=[0,0,0],lin=v=>v<=10.3?v/255/12.92:((v/255+.055)/1.055)**2.4;
  let nx=0,ny=0;for(let i=0;i<N*N;i++){nx+=n.data[i*n.n];ny+=n.data[i*n.n+1];}nx=nx/(N*N)-127.5;ny=ny/(N*N)-127.5; // a tilt of the whole picture would tilt a whole facade
  const ranks=Array.from({length:N*N>>4},(_,i)=>h.data[(i<<4)*h.n]).sort((x,y)=>x-y),lo=ranks[ranks.length*.02|0],hi=Math.max(lo+4,ranks[ranks.length*.98|0]);
  for(let i=0;i<N*N;i++){
    let rgb=[0,1,2].map(k=>c.data[i*c.n+Math.min(k,c.n-1)]);
    if(def.grey){const g=rgb[0]*.3+rgb[1]*.59+rgb[2]*.11;rgb=rgb.map(()=>g);}
    for(let k=0;k<3;k++){colour[4*i+k]=rgb[k];sum[k]+=lin(rgb[k]);}
    colour[4*i+3]=255;
    let x=n.data[i*n.n]-nx,y=n.data[i*n.n+1]-ny;if(def.turn)[x,y]=[y,255-x]; // the picture was turned a quarter clockwise, its directions with it
    const ao=m.arm?a.data[i*a.n]/255:1,rough=m.arm?a.data[i*a.n+1]:a.data[i*a.n];
    const height=Math.min(1,Math.max(0,(h.data[i*h.n]-lo)/(hi-lo)));
    surface.set([x,y,rough,255*(height*.6+.4)*(ao*.75+.25)].map(v=>Math.max(0,Math.min(255,Math.round(v)))),4*i);
  }
  return {colour,surface,mean:sum.map(v=>+(v/(N*N)).toFixed(4))};
}
if(!isMainThread){
  for(const i of workerData.jobs){
    const {colour,surface,mean}=await layer(names[i]),key=sha(Buffer.concat([colour,surface])).slice(0,24),file=k=>`${cache}/packed/${key}-${k}.ktx2`;
    fs.mkdirSync(cache+'/packed',{recursive:true});
    const half=new Uint8Array(await sharp(Buffer.from(surface),{raw:{width:N,height:N,channels:4}}).resize(S,S,{kernel:'lanczos3'}).raw().toBuffer());
    const encode=async(k,data,n,o)=>{
      if(!fs.existsSync(file(k)))fs.writeFileSync(file(k),await encodeToKTX2(data,{generateMipmap:true,isYFlip:false,imageDecoder:b=>({width:n,height:n,data:b}),...o}));
      return fs.readFileSync(file(k));
    };
    const c=await encode('c',colour,N,{isUASTC:false,qualityLevel:200,compressionLevel:1,isPerceptual:true,isSetKTX2SRGBTransferFunc:true});
    const s=await encode('s512',half,S,{isUASTC:true,uastcLDRQualityLevel:1,enableRDO:true,rdoQualityLevel:2.5,needSupercompression:true,isPerceptual:false,isSetKTX2SRGBTransferFunc:false});
    const small=(d,ch)=>sharp(Buffer.from(d),{raw:{width:N,height:N,channels:4}}).resize(128,128).raw().toBuffer();
    parentPort.postMessage({i,c,s,mean,cs:await small(colour),ss:await small(surface),pins});
  }
}else{
  fs.mkdirSync(cache,{recursive:true});const got=[];
  for(const n of names)await maps(library[n]);                              // download and check before the slow part
  await Promise.all([0,1,2,3].map(k=>new Promise((ok,no)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{cache,jobs:names.map((_,i)=>i).filter(i=>i%4===k)}});
    w.on('message',r=>{got[r.i]=r;console.log(names[r.i],Math.round(r.c.length/1024),Math.round(r.s.length/1024));});w.on('error',no);w.on('exit',ok);
  })));
  for(const [k,file] of [['c','colour'],['s','surface']]){
    let o=0;const head=Buffer.from(JSON.stringify({layers:names.length,size:k==='c'?N:S,at:got.map(r=>{const e=[o,r[k].length];o+=r[k].length;return e;})})),len=Buffer.alloc(4);len.writeUInt32LE(head.length);
    fs.writeFileSync(out+file+'.bin',Buffer.concat([len,head,...got.map(r=>r[k])]));console.log(file,o);
  }
  const n=128,cols=1;
  await sharp(Buffer.concat(got.map(r=>Buffer.from(r.cs))),{raw:{width:n,height:n*names.length,channels:4}}).removeAlpha().webp({quality:88,effort:6}).toFile(out+'small.webp');
  const flat=Buffer.alloc(4*n*n*names.length);                              // four grey panels side by side, as src/material-sheets.js reads them
  got.forEach((r,i)=>{for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let k=0;k<4;k++)flat[(i*n+y)*4*n+k*n+x]=r.ss[4*(y*n+x)+k];});
  await sharp(flat,{raw:{width:4*n,height:n*names.length,channels:1}}).webp({quality:88,effort:6}).toFile(out+'surface-small.webp');
  fs.writeFileSync(here+'/sources.json',JSON.stringify(Object.fromEntries(Object.entries(pins).sort()),null,1)+'\n');
  // The tint brings the mean of a scan to the tone the town wants of it (library.json), its own shades about that mean stay.
  const lin=v=>v<=10.3?v/255/12.92:((v/255+.055)/1.055)**2.4,to4=v=>+v.toFixed(4);
  const row=(k,i)=>{const d=library[k],tone=d.tone.map(lin);return `  ${k}: { metres: ${d.metres}, tint: [${tone.map((v,j)=>to4(v/got[i].mean[j]))}], tone: [${tone.map(to4)}], relief: ${d.relief}, metal: ${d.metal||0} },`;};
  fs.writeFileSync(root+'/src/scan-table.js','// Written by tools/scans/pack.mjs from tools/scans/library.json: the layers of the scanned materials, in order.\nexport const SCANS = Object.freeze({\n'+names.map(row).join('\n')+'\n});\n');
}
