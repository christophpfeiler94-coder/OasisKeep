import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CLOTH } from '../src/cloth-regions.js';
import { decodeGrove } from '../src/grove.js';
import { runnelLine, POOLS, RUNNEL } from '../src/runnel-line.js';

const file=new URL('../assets/models/datefarm.js',import.meta.url);
const layers=Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json',import.meta.url))));
const layer=Object.fromEntries(layers.map((n,i)=>[n,i])),own=['palm_weave','frond_thatch','date_heap','date_trunk','grove_soil','straw_clay'];
// the model as the game sees it: places in model units (10 to a tile), the pattern and its material at every point
async function yard(){
  await MeshoptDecoder.ready;
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
  const doc=await io.readBinary(new Uint8Array(Buffer.from((await import(file)).default,'base64'))),out={};
  for(const node of doc.getRoot().listNodes().filter(n=>n.getMesh())){
    const m=node.getWorldMatrix(),prims=node.getMesh().listPrimitives();assert.equal(prims.length,1);
    const get=n=>prims[0].getAttribute(n),n=get('POSITION').getCount(),at=new Float32Array(3*n),tile=new Float32Array(4*n),p=[];
    for(let i=0;i<n;i++){
      get('POSITION').getElement(i,p);for(let r=0;r<3;r++)at[3*i+r]=m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r];
      get('TEXCOORD_1').getElement(i,p);tile[4*i]=p[0];tile[4*i+1]=p[1];
      get('TEXCOORD_2').getElement(i,p);tile[4*i+2]=Math.round(p[0]);tile[4*i+3]=p[1];
    }
    out[node.getName()]={n,at,tile,index:new Uint32Array(prims[0].getIndices().getArray())};
  }
  return out;
}
const model=await yard(),H=model.datefarm;
const points=name=>{const o=[];for(let i=0;i<H.n;i++)if(H.tile[4*i+2]===layer[name])o.push([H.at[3*i],H.at[3*i+1],H.at[3*i+2]]);return o;};

test('the date grove keeps to its plot and its budget, with a well sweep to swing and a banner in the wind',async()=>{
  assert.deepEqual(Object.keys(model).sort(),['cord','datefarm','skin','sweep']);
  assert.ok((await stat(file)).size<1.8e6);
  const faces=Object.values(model).reduce((a,p)=>a+p.index.length,0)/3;assert.ok(faces>20000&&faces<=57000,`${faces} triangles`);
  let top=0;const cloth=CLOTH.datefarm.map(()=>0);
  for(let i=0;i<H.n;i++){
    const [x,y,z]=H.at.subarray(3*i,3*i+3);
    assert.ok(y>-.4&&Math.abs(z)<19.5&&Math.abs(x)<19.5,`${x} ${y} ${z} lies outside the plot`);top=Math.max(top,y);
    if(y>1.2)assert.ok(Math.abs(z)<12.3&&Math.abs(x)<12.3,`${x} ${y} ${z} stands among the palms`);
    CLOTH.datefarm.forEach(({box:b},k)=>{if(x>b[0]&&y>b[1]&&z>b[2]&&x<b[3]&&y<b[4]&&z<b[5]&&layers[H.tile[4*i+2]]==='banner')cloth[k]++;});
  }
  assert.ok(top>9&&top<10.5);assert.ok(cloth.every(n=>n>25),`${cloth} points of cloth`);
});
test('its six materials follow one another in the list and are all in use',()=>{
  const first=layer[own[0]];assert.deepEqual(layers.slice(first,first+6),own);
  for(const name of own)assert.ok(points(name).length>100,name);
});
test('four weeks of ripening dry on the roof, from gold to dark',()=>{
  const bands=[[],[],[],[]];
  for(let i=0;i<H.n;i++)if(H.tile[4*i+2]===layer.date_heap&&H.at[3*i+1]>7.4){const v=H.tile[4*i+1];bands[Math.floor((v-Math.floor(v))*4)].push(H.at[3*i]);}
  const middle=bands.map(b=>{assert.ok(b.length>100,`${b.length} points`);return b.sort((p,q)=>p-q)[b.length>>1];});
  // all of a colour lies on one mat; a basket up there holds dark ones too
  assert.ok(new Set(middle.map(x=>Math.round(x/1.5))).size===4,`${middle}`);
});
test('the water stands in the runnel and in its basins, below their rims and above their beds',()=>{
  const soil=points('grove_soil'),near=(x,z,r)=>soil.filter(p=>Math.hypot(p[0]-x,p[2]-z)<r);
  const line=runnelLine();assert.ok(line.length>50);
  for(const [x,z,ox,oz] of line){
    assert.ok(Math.abs(Math.hypot(ox,oz)-1)<1e-6);
    const bank=near(x+ox*.8,z+oz*.8,1.3);assert.ok(bank.length&&Math.max(...bank.map(p=>p[1]))>RUNNEL.level,`no bank at ${x} ${z}`);
  }
  assert.ok(Math.min(...soil.filter(p=>Math.abs(Math.max(Math.abs(p[0]),Math.abs(p[2]))-RUNNEL.loop)<.2&&p[1]>0).map(p=>p[1]))<RUNNEL.level-.05);
  for(const [x,z] of POOLS){
    const bed=near(x,z,1.7),rim=near(x,z,3.2).filter(p=>Math.hypot(p[0]-x,p[2]-z)>2.4);
    assert.ok(bed.every(p=>p[1]<RUNNEL.pool),`the bed at ${x} ${z}`);assert.ok(Math.max(...rim.map(p=>p[1]))>RUNNEL.pool+.1);
  }
});
test('the farm\'s palms carry heavy bunches on stalks, close by and from the middle distance',async()=>{
  const grove=await decodeGrove(await readFile(new URL('../assets/models/grove.bin',import.meta.url)));
  const count=(g,kind)=>{let n=0;for(let i=0;i<g.rig.length;i+=4)if(g.rig[i]===kind)n++;return n;};
  assert.ok(count(grove.datepalm0,4)>4000&&count(grove.datepalm0,8)>1500);assert.ok(count(grove.datepalm1,4)>400&&count(grove.datepalm1,8)>60);
  const {pos,rig}=grove.datepalm0;let low=9,high=0,out=0;
  for(let i=0;i<rig.length;i+=4)if(rig[i]===4){const k=i/4*3;low=Math.min(low,pos[k+1]);high=Math.max(high,pos[k+1]);out=Math.max(out,Math.hypot(pos[k],pos[k+2]));}
  assert.ok(low>.7&&high<1.45&&out>.3&&out<.55,`${low} ${high} ${out}`); // they hang clear of the ground and inside the crown
});
test('from afar it is a light yard whose materials do not run into each other',async()=>{
  const source=(await readFile(new URL('../src/building-worker.js',import.meta.url),'utf8'))
    .replace(/https:[^']*meshopt_simplifier\.js/,import.meta.resolve('meshoptimizer')).replace('./occlusion.js',new URL('../src/occlusion.js',import.meta.url).href);
  let answer;globalThis.self={postMessage:d=>{answer=d;}};
  try{
    await import('data:text/javascript,'+encodeURIComponent(source));
    const position=H.at.map(v=>v/10),normal=new Float32Array(H.at.length);for(let i=1;i<normal.length;i+=3)normal[i]=1;
    await self.onmessage({data:{type:'datefarm',index:H.index,position,normal,uv:new Float32Array(2*H.n),tile:H.tile}});
  }finally{delete globalThis.self;}
  const [mid,far]=answer.levels.map(l=>l.length/3);
  assert.ok(mid<=20000&&mid>8000,`${mid} triangles`);assert.ok(far<=9000&&far>2500,`${far} triangles`);
  for(const l of answer.levels)for(let i=0;i<l.length;i+=3)assert.ok(H.tile[4*l[i]+2]===H.tile[4*l[i+1]+2]&&H.tile[4*l[i]+2]===H.tile[4*l[i+2]+2]);
  console.log(`# ${H.index.length/3} near, ${mid} in the middle, ${far} far`);
});
