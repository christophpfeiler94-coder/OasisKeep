import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import * as T from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CLOTH } from '../src/cloth-regions.js';
import { WORK_SPOTS } from '../src/economy.js';
import { stance } from '../src/street-life.js';
import { HOIST, liftAt, turnAt, newHoist, haul, hang } from '../src/hoist.js';

const file=new URL('../assets/models/quarry.js',import.meta.url);
const layers=Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json',import.meta.url))));
const own=['rock_bed','rock_crust','rock_cut','quarry_floor'],layer=Object.fromEntries(layers.map((n,i)=>[n,i]));
// the model as the game sees it, node by node: places in model units (10 to a tile), the pattern and its material at every point
async function parts(){
  await MeshoptDecoder.ready;
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
  const doc=await io.readBinary(new Uint8Array(Buffer.from((await import(file)).default,'base64'))),o={};
  for(const node of doc.getRoot().listNodes().filter(n=>n.getMesh())){
    const m=node.getWorldMatrix(),prims=node.getMesh().listPrimitives();assert.equal(prims.length,1);
    const get=n=>prims[0].getAttribute(n),n=get('POSITION').getCount(),at=new Float32Array(3*n),tile=new Float32Array(4*n),p=[];
    for(let i=0;i<n;i++){
      get('POSITION').getElement(i,p);for(let r=0;r<3;r++)at[3*i+r]=m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r];
      get('TEXCOORD_1').getElement(i,p);tile[4*i]=p[0];tile[4*i+1]=p[1];
      get('TEXCOORD_2').getElement(i,p);tile[4*i+2]=Math.round(p[0]);tile[4*i+3]=p[1];
    }
    o[node.getName()]={n,at,tile,round:!!get('NORMAL'),index:new Uint32Array(prims[0].getIndices().getArray())};
  }
  return o;
}
const Q=await parts(),H=Q.quarry;
const points=(name,P=H)=>{const o=[];for(let i=0;i<P.n;i++)if(P.tile[4*i+2]===layer[name])o.push([P.at[3*i],P.at[3*i+1],P.at[3*i+2]]);return o;};
const box=P=>[0,1,2].map(r=>{let a=1/0,b=-1/0;for(let i=r;i<P.at.length;i+=3){a=Math.min(a,P.at[i]);b=Math.max(b,P.at[i]);}return [a,b];});

test('the quarry keeps to its plot and its budget, with an awning and a banner in the wind',async()=>{
  assert.ok((await stat(file)).size<1.5e6);
  assert.deepEqual(Object.keys(Q).sort(),['falls','load','quarry','wheel']);
  const faces=Object.values(Q).reduce((a,P)=>a+P.index.length/3,0);assert.ok(faces>20000&&faces<=44000,`${faces} triangles`);
  let top=0;const cloth=CLOTH.quarry.map(()=>0);
  for(const P of Object.values(Q))for(let i=0;i<P.n;i++){
    const [x,y,z]=P.at.subarray(3*i,3*i+3);
    assert.ok(Math.abs(z)<10.15&&Math.abs(x)<10.15,`${x} ${y} ${z} lies outside the plot`);top=Math.max(top,y);
    if(P===H)CLOTH.quarry.forEach(({box:b},k)=>{if(x>b[0]&&y>b[1]&&z>b[2]&&x<b[3]&&y<b[4]&&z<b[5])cloth[k]++;});
  }
  assert.ok(top>14&&top<17,`${top} high`);assert.ok(cloth.every(n=>n>25),`${cloth} points of cloth`);
  assert.ok(box(H)[1][0]<-.3,'the rock goes on below the ground');
});
test('its four stones are full materials and all in use',async()=>{
  const spec=JSON.parse(await readFile(new URL('../tools/civic/layers.json',import.meta.url)));
  for(const name of own){assert.equal(spec[name][2],'pbr');assert.ok(points(name).length>100,name);}
});
test('the quarryman stands on the floor and strikes the wedges',()=>{
  const spot=WORK_SPOTS.quarry,drawn={};
  assert.ok(stance({type:'quarry',x:10,y:20,w:2,h:2,rot:0},drawn));
  const X=(drawn.x-11)*10,Z=(drawn.y-21)*10,ahead=([x,,z])=>(x-X)*Math.cos(drawn.dir)+(z-Z)*Math.sin(drawn.dir),aside=([x,,z])=>(z-Z)*Math.cos(drawn.dir)-(x-X)*Math.sin(drawn.dir);
  const floor=points('quarry_floor').filter(([x,y,z])=>Math.hypot(x-X,z-Z)<2.2&&y<1);
  assert.ok(floor.length>3);const level=floor.reduce((a,p)=>a+p[1],0)/floor.length;
  assert.ok(Math.abs(level-spot.h*10)<.15,`the floor lies at ${level}`);
  const iron=points('iron_forged').filter(p=>Math.abs(ahead(p)-3.3)<.5&&Math.abs(aside(p))<2.5&&p[1]>3.2&&p[1]<4.2);
  assert.ok(iron.length>20,`${iron.length} points of iron under the sledge`);
  for(const P of Object.values(Q))for(let i=0;i<P.n;i++){const p=P.at.subarray(3*i,3*i+3);assert.ok(!(Math.hypot(p[0]-X,p[2]-Z)<.55&&p[1]>1.2&&p[1]<6),`something stands in the quarryman: ${p}`);}
});
test('the crane starts for a hand at the quarry and never leaves a block in the air',()=>{
  const w=newHoist(.3);
  for(let i=0;i<200;i++)haul(w,false,.1);
  assert.equal(w.lift,0);                                            // nobody there: the block stays on the sledge
  let high=0;for(let i=0;i<400&&w.lift<.5;i++){haul(w,true,.1);high=Math.max(high,w.lift);}
  assert.ok(high>=.5);
  for(let i=0;i<400;i++)haul(w,false,.1);
  assert.equal(w.lift,0);
  let last=0;for(let t=0;t<60;t+=.02){const l=liftAt(t);assert.ok(l>-1e-9&&l<1+1e-9&&Math.abs(l-last)<.01,`a jerk at ${t}`);last=l;}
  assert.equal(liftAt(HOIST.up+1),1);
});
test('one pull each way and a single landing even across pauses or an interrupted shift',()=>{
  const lap=HOIST.up+HOIST.hold+HOIST.down+HOIST.rest;
  for(const dt of [1/60,.13,.42]){
    const w=newHoist(.75),cues=[];
    for(let i=0;i<2*lap/dt;i++){
      haul(w,i*dt<HOIST.up/2,dt);
      if(w.pull)cues.push(w.lift<.5?'up':'down');
      if(w.setDown)cues.push('land');
      haul(w,false,0);
      assert.ok(!w.pull&&!w.setDown);
    }
    assert.deepEqual(cues,['up','down','land']);
  }
});
test('the wheel winds as much rope as the falls give up, and the block hangs on their end',async()=>{
  const source=await readFile(new URL('../src/render-assets.js',import.meta.url),'utf8'),text=source.match(/quarry: +\{ file: 'quarry'[\s\S]*?\] \}/)[0];
  assert.match(text,/sunk: true/);assert.match(text,/normals: true/);for(const P of Object.values(Q))assert.ok(P.round,'the model brings its rounded normals');
  const fall=+text.match(/fall: ([\d.]+)/)[1],wheel=box(Q.wheel),load=box(Q.load),falls=box(Q.falls);
  assert.ok(Math.abs(fall*10-(falls[1][1]-falls[1][0]))<.05,'the falls are as long as the game takes them to be');
  assert.ok(falls[1][0]<load[1][1]+.1&&HOIST.travel<fall,'the falls end at the block');
  assert.ok(load[1][1]+10*HOIST.travel<falls[1][1],'the lifted block stays below the peak');
  const mesh=()=>({position:new T.Vector3(),quaternion:new T.Quaternion(),scale:new T.Vector3(1,1,1)}),w={lift:1,time:0},pivot=new T.Vector3(.2,.5,.1);
  const m=mesh();hang(m,{role:'load',pivot},w);assert.ok(Math.abs(m.position.y-.5-HOIST.travel)<1e-9);
  const f=mesh();hang(f,{role:'falls',fall},w);assert.ok(Math.abs(fall*(1-f.scale.y)-HOIST.travel)<1e-9);
  assert.ok(Math.abs(turnAt(1)*HOIST.drum-HOIST.falls*HOIST.travel)<1e-9);
  assert.ok(wheel[1][0]>1,'the wheel turns clear of the ground');
});
test('from afar it is a light model whose materials do not run into each other',async()=>{
  const source=(await readFile(new URL('../src/building-worker.js',import.meta.url),'utf8'))
    .replace(/https:[^']*meshopt_simplifier\.js/,import.meta.resolve('meshoptimizer')).replace('./occlusion.js',new URL('../src/occlusion.js',import.meta.url).href);
  let answer;globalThis.self={postMessage:d=>{answer=d;}};
  try{
    await import('data:text/javascript,'+encodeURIComponent(source));
    const position=H.at.map(v=>v/10),normal=new Float32Array(H.at.length);for(let i=1;i<normal.length;i+=3)normal[i]=1;
    await self.onmessage({data:{type:'quarry',index:H.index,position,normal,uv:new Float32Array(2*H.n),tile:H.tile}});
  }finally{delete globalThis.self;}
  const [mid,far]=answer.levels.map(l=>l.length/3);
  assert.ok(mid<=20000&&mid>8000,`${mid} triangles`);assert.ok(far<=10500&&far>2500,`${far} triangles`);
  for(const l of answer.levels)for(let i=0;i<l.length;i+=3)assert.ok(H.tile[4*l[i]+2]===H.tile[4*l[i+1]+2]&&H.tile[4*l[i]+2]===H.tile[4*l[i+2]+2]);
});
