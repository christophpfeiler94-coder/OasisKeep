// Standalone PBR maps and an intermediate file for tools/blender-engines.py.
// Decode the shipping assets so the result can be rebuilt offline.
import { readFile,mkdir,writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { stock } from '../src/joinery.js';
import { readWorkshop } from '../src/workshop.js';
import { finishes,finishId,inlayId } from '../src/surface-library.js';
import { UNITS } from '../src/defs.js';
import { articulate,rigPlans,wheelRadius } from '../src/engines.js';
import { chart } from './faience.mjs';

const path=name=>new URL('../artifacts/'+name,import.meta.url);
const asset=name=>readFile(new URL('../assets/'+name,import.meta.url));
const dir='OasisKeep-Siege-PBR/';
const n=1024;
await mkdir(path(dir),{recursive:true});
const {data:maps,info}=await sharp(await asset('materials/joinery-surface.webp')).extractChannel(0)
  .raw().toBuffer({resolveWithObject:true});
if(info.channels!==1||info.width!==n*8||info.height!==n*4)throw Error('Incorrect relief format');
const albedo=await asset('materials/joinery.webp');
for(const [name,id] of Object.entries(stock)){
  await mkdir(path(dir+name+'/'),{recursive:true});
  const save=(pipeline,type)=>pipeline.png().toFile(path(dir+name+'/'+name+'-'+type+'.png').pathname);
  await save(sharp(albedo).extract({left:(id%4)*n,top:(id>>2)*n,width:n,height:n}).flip(),'basecolor');
  const normal=Buffer.alloc(3*n*n),rough=Buffer.alloc(n*n),metal=Buffer.alloc(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=((id>>1)*n+y)*8*n+(id%2)*4*n+x,j=(n-y-1)*n+x;
    const r=maps[i],g=maps[i+n];
    const z=Math.sqrt(Math.max(0,1-(r/127.5-1)**2-(g/127.5-1)**2));
    normal[j*3]=r;normal[j*3+1]=g;normal[j*3+2]=Math.round(127.5*(1+z));
    rough[j]=maps[i+2*n];metal[j]=maps[i+3*n];
  }
  const image=(data,channels=1)=>sharp(data,{raw:{width:n,height:n,channels}});
  await save(image(normal,3),'normal-gl');
  await save(image(rough).toColourspace('b-w'),'roughness');
  await save(image(metal).toColourspace('b-w'),'metallic');
  console.log('Prepared',name);
}
const doc=await readFile(new URL('../docs/asset-fidelity.md',import.meta.url),'utf8');
const sources=doc.split('### Timber, leather and metal')[1].split('The eight finishes')[0];
await writeFile(path(dir+'Readme.md'),`# OasisKeep siege materials

Each folder contains the full-resolution 1024 × 1024 maps for one finish.
Use repeating UVs. Connect basecolor as sRGB. Load the other maps as
non-colour data. Feed normal-gl through a tangent-space normal map node
(OpenGL, positive Y). The roughness and metallic maps are single-channel.
Iron and brass have mixed coverage. The remaining finishes are dielectric.

These PNGs are extracted from the game. The wood runs vertically and
the sawn ends cover one square. Use the end grain on the cut faces.
Scuffs, team colours, dirt, lighting, wetness and snow are applied by the
game separately. The growth rings and rope are procedural.

## Build and source credits
${sources}`);

const [x,y,w,h]=chart.banner;
await sharp(await asset('materials/faience.webp')).extract({left:x,top:y,width:w,height:h})
  .png().toFile(path('siege-banner.png').pathname);
const set=await readWorkshop(await asset('models/engines.bin'));
const mesh={};
function classify(code,r){
  const id=code%32,is=name=>id===finishId(finishes[name]);
  if(is('oak'))return ['oak',.421];
  if(is('timber'))return r>.295?['pine',.579]:['heart',.165];
  if(is('steel'))return r>.395?['brass',.645]:['iron',.088];
  if(is('rope'))return ['hemp',.666];
  if(is('leather'))return ['hide',.291];
  if(is('endgrain'))return ['end',.313];
  if(id===inlayId)return ['banner'];
  return ['paint'];
}
function xyz(a,i){return [a.getX(i),-a.getZ(i),a.getY(i)];}
for(const [key,g] of Object.entries(set)){
  if(!key.endsWith('0'))continue;
  const {position,normal,uv,_paint:paint,_finish:f}=g.attributes;
  const p=[],t=[],N=[],C=[],material=[],faces=[],ids=[];
  for(let i=0;i<position.count;i++){
    const a=paint.getX(i),[name,ref]=classify(f.array[4*i],a);
    const tint=ref?Array(3).fill(Math.max(.33,Math.min(1.56,a/ref))):[a,paint.getY(i),paint.getZ(i)];
    const osc=.54+.46*f.getW(i);
    const u=uv.getX(i),v=uv.getY(i);
    p.push(xyz(position,i));N.push(xyz(normal,i));
    C.push([...tint.map(z=>z*osc),1]);ids.push(name);
    t.push(name==='banner'?[(u*4096-x)/w,1-((1-v)*4096-y)/h]:[u,v]);
  }
  for(let i=0;i<g.index.count;i+=3){
    const tri=Array.from(g.index.array.subarray(i,i+3)),name=ids[tri[0]];
    if(tri.some(a=>ids[a]!==name))throw Error('Mixed stock on '+key);
    faces.push(tri);material.push(name);
  }
  mesh[key.slice(0,-1)]={p,t,N,C,material,faces};
}

// Same contact times as the game. Euler angles stay unwrapped for the
// winches so the animation curves keep their complete turn counts.
const fps=30,frames=1+Math.ceil(UNITS.trebuchet.cd*fps);
const rig={};
for(const kind of Object.keys(rigPlans)){
  const parts={};
  for(let frame=1;frame<=frames;frame++){
    const elapsed=(frame-1)/fps,cd=UNITS[kind]?.cd||8;
    const spin=kind==='trebuchet@packed'?-elapsed*.54/wheelRadius:0;
    const counts={},dock=Math.max(0,Math.min(1,1.4-Math.abs(elapsed-4.25)*.46));
    articulate(kind,Math.min(cd,elapsed),cd,spin,dock,(id,x,y,z,a=0,length=1,reverse=false)=>{
      const name=id+'-'+(counts[id]=(counts[id]||0)+1);
      const item=parts[name]||={id,reverse,track:[]};
      item.track.push([frame,x,-z,y,-a,length]);
    });
  }
  rig[kind]=parts;
}
const data={mesh,rig,fps,frames};
await writeFile(path('siege-assembly.json.gz'),gzipSync(JSON.stringify(data)));
console.log(Object.keys(mesh).length,'parts,',frames,'frames at',fps,'fps');
