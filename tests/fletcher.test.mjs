import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CLOTH } from '../src/cloth-regions.js';
import { WORK_SPOTS } from '../src/economy.js';
import { stance } from '../src/street-life.js';

const file=new URL('../assets/models/fletcher.js',import.meta.url);
const layers=Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json',import.meta.url))));
const layer=Object.fromEntries(layers.map((n,i)=>[n,i]));
// the model as the game sees it: places in model units (10 to a tile), the pattern and its material at every point
async function house(){
  await MeshoptDecoder.ready;
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
  const doc=await io.readBinary(new Uint8Array(Buffer.from((await import(file)).default,'base64')));
  const nodes=doc.getRoot().listNodes().filter(n=>n.getMesh());
  assert.deepEqual(nodes.map(n=>n.getName()),['fletcher']);
  const m=nodes[0].getWorldMatrix(),prims=nodes[0].getMesh().listPrimitives();assert.equal(prims.length,1);
  const get=n=>prims[0].getAttribute(n),n=get('POSITION').getCount(),at=new Float32Array(3*n),tile=new Float32Array(4*n),p=[];
  for(let i=0;i<n;i++){
    get('POSITION').getElement(i,p);for(let r=0;r<3;r++)at[3*i+r]=m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r];
    get('TEXCOORD_1').getElement(i,p);tile[4*i]=p[0];tile[4*i+1]=p[1];
    get('TEXCOORD_2').getElement(i,p);tile[4*i+2]=Math.round(p[0]);tile[4*i+3]=p[1];
  }
  return {n,at,tile,index:new Uint32Array(prims[0].getIndices().getArray())};
}
const H=await house(),points=name=>{const o=[];for(let i=0;i<H.n;i++)if(H.tile[4*i+2]===layer[name])o.push([H.at[3*i],H.at[3*i+1],H.at[3*i+2]]);return o;};

test('the fletcher keeps to its plot and its budget, with a pennant and a banner in the wind',async()=>{
  assert.ok((await stat(file)).size<1.2e6);
  const faces=H.index.length/3;assert.ok(faces>20000&&faces<=38000,`${faces} triangles`);
  let top=0;const cloth=CLOTH.fletcher.map(()=>0);
  for(let i=0;i<H.n;i++){
    const [x,y,z]=H.at.subarray(3*i,3*i+3);
    assert.ok(y>-.2&&Math.abs(z)<10.1&&Math.abs(x)<10.1,`${x} ${y} ${z} lies outside the plot`);top=Math.max(top,y);
    CLOTH.fletcher.forEach(({box:b},k)=>{if(x>b[0]&&y>b[1]&&z>b[2]&&x<b[3]&&y<b[4]&&z<b[5]&&/pennant|banner|flag/.test(layers[H.tile[4*i+2]]))cloth[k]++;});
  }
  assert.ok(top>17&&top<19);assert.ok(cloth.every(n=>n>25),`${cloth} points of cloth`);
});
test('its four new materials end the list and are all in use',()=>{
  assert.deepEqual(layers.slice(104,108),['lime_coat','shavings','cedar_carved','bow_parts']);
  for(const name of layers.slice(104,108))assert.ok(points(name).length>100,name);
});
test('the bowyer kneels on the floor with a stave under their hands',()=>{
  const spot=WORK_SPOTS.fletcher,drawn={};
  assert.ok(stance({type:'fletcher',x:10,y:20,w:2,h:2,rot:0},drawn)); // drawn where they walked to
  for(const [a,b] of [[drawn.x,11+spot.x],[drawn.y,21+spot.y],[drawn.dir,spot.dir]])assert.ok(Math.abs(a-b)<1e-9);
  const X=spot.x*10,Z=spot.y*10,ahead=([x,,z])=>(x-X)*Math.cos(spot.dir)+(z-Z)*Math.sin(spot.dir),aside=([x,,z])=>(z-Z)*Math.cos(spot.dir)-(x-X)*Math.sin(spot.dir);
  const floor=points('shavings').filter(([x,y,z])=>Math.hypot(x-X,z-Z)<2.6&&y<1);
  assert.ok(floor.length>3);const level=floor.reduce((a,p)=>a+p[1],0)/floor.length;
  assert.ok(Math.abs(level-spot.h*10)<.12,`the floor lies at ${level}`);
  const stave=points('bow_parts').filter(p=>ahead(p)>1.9&&ahead(p)<2.6&&p[1]>1.9&&p[1]<2.9).map(aside);
  assert.ok(Math.min(...stave)<-1.2&&Math.max(...stave)>1.2,'the stave lies across the bench');
  for(let i=0;i<H.n;i++){const p=H.at.subarray(3*i,3*i+3);assert.ok(!(Math.hypot(p[0]-X,p[2]-Z)<.55&&p[1]>1.2&&p[1]<6),`something stands in the bowyer: ${p}`);}
});
test('from afar it is a light house whose materials do not run into each other',async()=>{
  const source=(await readFile(new URL('../src/building-worker.js',import.meta.url),'utf8'))
    .replace(/https:[^']*meshopt_simplifier\.js/,import.meta.resolve('meshoptimizer')).replace('./occlusion.js',new URL('../src/occlusion.js',import.meta.url).href);
  let answer;globalThis.self={postMessage:d=>{answer=d;}};
  try{
    await import('data:text/javascript,'+encodeURIComponent(source));
    const position=H.at.map(v=>v/10),normal=new Float32Array(H.at.length);for(let i=1;i<normal.length;i+=3)normal[i]=1;
    await self.onmessage({data:{type:'fletcher',index:H.index,position,normal,uv:new Float32Array(2*H.n),tile:H.tile}});
  }finally{delete globalThis.self;}
  const [mid,far]=answer.levels.map(l=>l.length/3);
  assert.ok(mid<=20000&&mid>8000,`${mid} triangles`);assert.ok(far<=8000&&far>2500,`${far} triangles`);
  for(const l of answer.levels)for(let i=0;i<l.length;i+=3)assert.ok(H.tile[4*l[i]+2]===H.tile[4*l[i+1]+2]&&H.tile[4*l[i]+2]===H.tile[4*l[i+2]+2]);
});
