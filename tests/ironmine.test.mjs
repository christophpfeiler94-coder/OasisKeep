import test from 'node:test';
import { AFAR } from '../src/render-quality.js';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CLOTH } from '../src/cloth-regions.js';
import { WORK_SPOTS } from '../src/economy.js';

const file=new URL('../assets/models/ironmine.js',import.meta.url);
const layers=Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json',import.meta.url))));
const layer=Object.fromEntries(layers.map((n,i)=>[n,i]));
const specs=await readFile(new URL('../src/render-assets.js',import.meta.url),'utf8');
const spec=(0,eval)('CLOTH=>('+/ironmine: *(\{ file[\s\S]*?\] \}),\n/.exec(specs)[1]+')')(CLOTH);
// the model as the game sees it: places in model units (10 to a tile), the pattern and its material at every point
async function mine(){
  await MeshoptDecoder.ready;
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
  const doc=await io.readBinary(new Uint8Array(Buffer.from((await import(file)).default,'base64'))),parts={};
  for(const node of doc.getRoot().listNodes().filter(n=>n.getMesh())){
    const m=node.getWorldMatrix(),prims=node.getMesh().listPrimitives();assert.equal(prims.length,1);
    const get=n=>prims[0].getAttribute(n),n=get('POSITION').getCount(),at=new Float32Array(3*n),normal=get('NORMAL')&&new Float32Array(3*n),tile=new Float32Array(4*n),p=[];
    for(let i=0;i<n;i++){
      get('POSITION').getElement(i,p);for(let r=0;r<3;r++)at[3*i+r]=m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r];
      if(normal){get('NORMAL').getElement(i,p);for(let r=0;r<3;r++)normal[3*i+r]=m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2];const l=Math.hypot(...normal.subarray(3*i,3*i+3));for(let r=0;r<3;r++)normal[3*i+r]/=l;}
      get('TEXCOORD_1').getElement(i,p);tile[4*i]=p[0];tile[4*i+1]=p[1];
      get('TEXCOORD_2').getElement(i,p);tile[4*i+2]=Math.round(p[0]);tile[4*i+3]=p[1];
    }
    parts[node.getName()]={n,at,normal,tile,index:new Uint32Array(prims[0].getIndices().getArray())};
  }
  return parts;
}
const parts=await mine(),H=parts.ironmine;
const points=(name,from=H)=>{const o=[];for(let i=0;i<from.n;i++)if(from.tile[4*i+2]===layer[name])o.push([from.at[3*i],from.at[3*i+1],from.at[3*i+2]]);return o;};
const extent=({n,at})=>{const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<3*n;i++){lo[i%3]=Math.min(lo[i%3],at[i]);hi[i%3]=Math.max(hi[i%3],at[i]);}return {lo,hi};};

test('the iron mine keeps to its plot and its budget, with a banner and a shade in the wind',async()=>{
  assert.ok((await stat(file)).size<2.2e6);
  const faces=Object.values(parts).reduce((a,p)=>a+p.index.length/3,0);assert.ok(faces>25000&&faces<=46000,`${faces} triangles`);
  const {lo,hi}=extent(H);assert.ok(Math.max(-lo[0],-lo[2],hi[0],hi[2])<10.45&&hi[1]>12&&hi[1]<14,`${lo} ${hi}`);
  assert.ok(lo[1]<0&&spec.sunk&&spec.origin,'its foot stands in the ground, and the game leaves it there');
  const cloth=CLOTH.ironmine.map(()=>0);
  for(let i=0;i<H.n;i++){
    const [x,y,z]=H.at.subarray(3*i,3*i+3);
    CLOTH.ironmine.forEach(({box:b},k)=>{if(x>b[0]&&y>b[1]&&z>b[2]&&x<b[3]&&y<b[4]&&z<b[5]&&/awning|banner/.test(layers[H.tile[4*i+2]]))cloth[k]++;});
  }
  assert.ok(cloth[0]>25&&cloth[1]>80&&cloth[2]>=5,`${cloth} points of cloth`);
});
test('its five materials are in the shared set and all in use, none of them a metal: raw ore is stone',()=>{
  for(const [name,least] of Object.entries({ironstone:300,rockback:300,haematite:300,minefloor:300,orefines:60}))assert.ok(points(name).length>least,name);
  for(let i=0;i<H.n;i++)if(['ironstone','haematite','orefines'].includes(layers[H.tile[4*i+2]]))assert.ok(H.tile[4*i+3]<2);
});
test('every ladder shows all its rungs, a step apart, and none of them runs through the rock',()=>{
  // x and z of the foot, the height it stands at and the height it reaches: tools/civic/ironmine.py prints them
  for(const [x,foot,from,to] of [[-7.62,1.56,.65,5.94],[-6.62,-.49,4.71,8.85],[4.35,1.11,.12,4.53]]){
    const back=y=>foot-(y-from)*Math.tan(15.5*Math.PI/180),on=([px,y,z])=>Math.abs(px-x)<.3&&y>from+.1&&y<to&&Math.abs(z-back(y))<.12;
    const rungs=[...new Set(points('strips').filter(on).map(p=>Math.round((p[1]-from)/Math.cos(15.5*Math.PI/180)/.5-.6)))];
    assert.ok(rungs.length>=Math.floor((to-from)/.5)-2,`${rungs.length} rungs at ${x}`);
    const before=['ironstone','rockback','haematite'].flatMap(n=>points(n)).filter(([px,y,z])=>Math.abs(px-x)<.45&&y>from+.6&&y<to-1.2&&z>back(y)+.05&&z<back(y)+1);
    assert.equal(before.length,0,`rock before the ladder at ${x}: ${before[0]}`);
  }
});
test('light runs smoothly over its rock: the model brings its own normals and the game keeps them',()=>{
  assert.ok(spec.normals&&H.normal,'normals: true in SPECS, NORMALS=8 when it is packed');
  // where triangles of one stone meet in a point, the light on them differs little, however sharply the thinned mesh is folded there
  const at=new Map();let near=0,all=0;
  for(let i=0;i<H.n;i++)if(['ironstone','rockback'].includes(layers[H.tile[4*i+2]])){
    const k=[0,1,2].map(j=>Math.round(H.at[3*i+j]*100)).join(),n=[...H.normal.subarray(3*i,3*i+3)],l=Math.hypot(...n);assert.ok(l>.9&&l<1.1);
    if(at.has(k)){all++;if(at.get(k).reduce((a,v,j)=>a+v*n[j],0)>.8)near++;}else at.set(k,n);
  }
  assert.ok(all>3000&&near/all>.8,`${near} of ${all} corners`);
});
test('drum and pail move together, the sledge into the adit and back, each about its own place',()=>{
  assert.deepEqual(Object.keys(parts).sort(),['cart','drum','ironmine','pail']);
  assert.equal(new Set(spec.parts.map(p=>p.node.length)).size,1,'names of one length keep one time (src/render.js)');
  assert.equal(new Set(spec.parts.filter(p=>p.node!=='cart').map(p=>p.speed)).size,1);
  const [cart,drum,pail]=['cart','drum','pail'].map(n=>({...spec.parts.find(p=>p.node===n),...extent(parts[n])}));
  for(const k of [1,2])assert.ok(Math.abs((drum.lo[k]+drum.hi[k])/2-drum.pivot[k])<.12,'the drum turns about its own axle');
  assert.ok(Math.abs(Math.abs(drum.amp)*.27-pail.amp)<.12,'as much rope is wound up as the pail rises');
  assert.ok(pail.hi[1]+pail.amp<drum.pivot[1]-.25,'the pail stops below the drum');
  assert.equal(cart.axis[2],-1);assert.ok(cart.hi[2]<9.6,'the sledge stays on the yard');
  assert.ok(cart.lo[2]-cart.amp>-4.4,'and stops before the end of the adit');
  assert.ok(Math.abs(WORK_SPOTS.ironmine.x*10-cart.pivot[0])>2.2,'the miner stands clear of the man behind it');
});
test('the miner stands on the sorting floor with the ore heap before them',()=>{
  const spot=WORK_SPOTS.ironmine,X=spot.x*10,Z=spot.y*10,ahead=([x,,z])=>(x-X)*Math.cos(spot.dir)+(z-Z)*Math.sin(spot.dir),aside=([x,,z])=>(z-Z)*Math.cos(spot.dir)-(x-X)*Math.sin(spot.dir);
  const floor=points('minefloor').filter(([x,y,z])=>Math.hypot(x-X,z-Z)<1.4&&y<1);
  assert.ok(floor.length>3);const level=floor.reduce((a,p)=>a+p[1],0)/floor.length;
  assert.ok(Math.abs(level-spot.h*10)<.12,`the floor lies at ${level}`);
  assert.ok(points('haematite').filter(p=>ahead(p)>.8&&ahead(p)<4&&Math.abs(aside(p))<1.5&&p[1]<2).length>60,'ore within reach of the shovel');
  for(const {n,at} of Object.values(parts))for(let i=0;i<n;i++){const p=at.subarray(3*i,3*i+3);assert.ok(!(Math.hypot(p[0]-X,p[2]-Z)<.6&&p[1]>.6&&p[1]<6),`something stands in the miner: ${p}`);}
});
test('from afar it is a light hill whose materials do not run into each other',async()=>{
  const source=(await readFile(new URL('../src/building-worker.js',import.meta.url),'utf8'))
    .replace(/https:[^']*meshopt_simplifier\.js/,import.meta.resolve('meshoptimizer')).replace('./occlusion.js',new URL('../src/occlusion.js',import.meta.url).href);
  let answer;globalThis.self={postMessage:d=>{answer=d;}};
  try{
    await import('data:text/javascript,'+encodeURIComponent(source));
    const position=H.at.map(v=>v/10),normal=new Float32Array(H.at.length);for(let i=1;i<normal.length;i+=3)normal[i]=1;
    await self.onmessage({data:{type:'ironmine',index:H.index,position,normal,uv:new Float32Array(2*H.n),tile:H.tile,sizes:AFAR}});
  }finally{delete globalThis.self;}
  const [mid,far]=answer.levels.map(l=>l.length/3);
  assert.ok(mid<=20000&&mid>8000,`${mid} triangles`);assert.ok(far<=10500&&far>2500,`${far} triangles`);
  assert.equal(answer.afar.length,AFAR.length);let n=Infinity;for(const l of answer.afar){assert.ok(l.length<=n&&l.length>0);n=l.length;}
  for(const l of [...answer.levels,...answer.afar])for(let i=0;i<l.length;i+=3)assert.ok(H.tile[4*l[i]+2]===H.tile[4*l[i+1]+2]&&H.tile[4*l[i]+2]===H.tile[4*l[i+2]+2]);
});
