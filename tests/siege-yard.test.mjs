import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { arena } from './arena.mjs';
import { placeBuilding, spawnUnit } from '../src/core.js';
import { recruit, siegeBuilds, stepMilitary, SIEGE_BUILD_T } from '../src/military.js';
import { SIEGE_CREW } from '../src/defs.js';
import { WORK_SPOTS } from '../src/economy.js';
import { CLOTH } from '../src/cloth-regions.js';
import { stance } from '../src/street-life.js';
import { walkAside } from '../src/motion.js';
import { HOIST, turnAt } from '../src/hoist.js';
import { inspectGear, snapshot } from '../src/engine-parts.js';
import { readWorkshop } from '../src/workshop.js';
import { LANE, LOTS, assembly, raised, crewPlace, lanePlace, laneTaken, engineYards } from '../src/engine-yard.js';

const layers=Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json',import.meta.url))));
const layer=Object.fromEntries(layers.map((n,i)=>[n,i]));
// a model as the game sees it, node by node: places in model units (10 to a tile) and the material at every point
async function parts(name){
  await MeshoptDecoder.ready;
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
  const doc=await io.readBinary(new Uint8Array(Buffer.from((await import('../assets/models/'+name+'.js')).default,'base64'))),o={};
  for(const node of doc.getRoot().listNodes().filter(n=>n.getMesh())){
    const m=node.getWorldMatrix(),[prim]=node.getMesh().listPrimitives(),get=n=>prim.getAttribute(n),n=get('POSITION').getCount();
    const at=new Float32Array(3*n),tile=new Float32Array(4*n),of=new Uint16Array(n),p=[];
    for(let i=0;i<n;i++){
      get('POSITION').getElement(i,p);for(let r=0;r<3;r++)at[3*i+r]=m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r];
      get('TEXCOORD_1').getElement(i,p);tile[4*i]=p[0];tile[4*i+1]=p[1];
      get('TEXCOORD_2').getElement(i,p);tile[4*i+2]=of[i]=Math.round(p[0]);tile[4*i+3]=p[1];
    }
    o[node.getName()]={n,at,of,tile,index:new Uint32Array(prim.getIndices().getArray()),faces:prim.getIndices().getCount()/3};
  }
  return o;
}
const specs=await readFile(new URL('../src/render-assets.js',import.meta.url),'utf8');
const S=await parts('siegeworks'),P=await parts('spearmaker');
const each=(M,f)=>{for(const [name,q] of Object.entries(M))for(let i=0;i<q.n;i++)f(q.at[3*i],q.at[3*i+1],q.at[3*i+2],name,q.of[i]);};
const engines=await readWorkshop(await readFile(new URL('../assets/models/engines.bin',import.meta.url))),kinds=Object.keys(SIEGE_CREW);

for(const [name,M,half,nodes,most,high] of [['siegeworks',S,15.35,['drum','falls','keel','load','saw','siegeworks'],52000,[19,20.6]],['spearmaker',P,10.3,['bow','shaft','spearmaker'],40000,[12.5,14]]])
test('the '+name+' keeps to its plot and its budget, its cloth in the wind',async()=>{
  assert.ok((await stat(new URL('../assets/models/'+name+'.js',import.meta.url))).size<2.6e6);
  assert.deepEqual(Object.keys(M).sort(),nodes);
  const faces=Object.values(M).reduce((a,q)=>a+q.faces,0);assert.ok(faces>20000&&faces<most,faces+' triangles');
  const cloth=CLOTH[name].map(()=>0);let top=0;
  each(M,(x,y,z,node)=>{
    assert.ok(Math.abs(x)<half&&Math.abs(z)<half,`${x} ${y} ${z} lies outside the plot`);top=Math.max(top,y);
    if(node===name)CLOTH[name].forEach(({box:b},k)=>{if(x>b[0]&&y>b[1]&&z>b[2]&&x<b[3]&&y<b[4]&&z<b[5])cloth[k]++;});
  });
  assert.ok(top>high[0]&&top<high[1],top+' high');assert.ok(cloth.every(n=>n>=12),cloth+' points of cloth');
});
test('from afar both are light, and no timber takes the colour of its neighbour',async()=>{
  const source=(await readFile(new URL('../src/building-worker.js',import.meta.url),'utf8'))
    .replace(/https:[^']*meshopt_simplifier\.js/,import.meta.resolve('meshoptimizer')).replace('./occlusion.js',new URL('../src/occlusion.js',import.meta.url).href);
  let answer;globalThis.self={postMessage:d=>{answer=d;}};
  try{
    await import('data:text/javascript,'+encodeURIComponent(source));
    for(const [type,H,middle,distant] of [['siegeworks',S.siegeworks,22000,9500],['spearmaker',P.spearmaker,18000,8000]]){
      const position=H.at.map(v=>v/10),normal=new Float32Array(H.at.length);for(let i=1;i<normal.length;i+=3)normal[i]=1;
      await self.onmessage({data:{type,index:H.index.slice(),position,normal,uv:new Float32Array(2*H.n),tile:H.tile}});
      const [mid,far]=answer.levels.map(l=>l.length/3);if(process.env.SHOW)console.log(type,H.faces,mid,far);
      assert.ok(mid<=middle&&mid>8000,`${type}: ${mid} triangles in the middle`);assert.ok(far<=distant&&far>2500,`${type}: ${far} triangles far`);
      for(const l of answer.levels)for(let i=0;i<l.length;i+=3)assert.ok(H.of[l[i]]===H.of[l[i+1]]&&H.of[l[i]]===H.of[l[i+2]]);
    }
  }finally{delete globalThis.self;}
});
test('nothing but the ground and the sills of the next engine lies in the lane, as wide as a siege tower',()=>{
  const x0=LANE.x*10-8.1,x1=LANE.x*10+8.1;let sills=0;
  each(S,(x,y,z,node)=>{
    if(x<x0+.3||x>x1-.3||z<-3.6||z>13.6||y<.45||y>8)return;
    if(node==='keel')sills++;else assert.fail(`${node} at ${x} ${y} ${z}`);
  });
  assert.ok(sills>400);
});
test('the hoist hangs clear of the roof and its rope is as long as its falls',()=>{
  const box=n=>{const b=[1/0,-1/0,1/0,-1/0,1/0,-1/0];for(let i=0;i<S[n].at.length;i++){const r=i%3;b[2*r]=Math.min(b[2*r],S[n].at[i]);b[2*r+1]=Math.max(b[2*r+1],S[n].at[i]);}return b;};
  const falls=box('falls'),load=box('load');
  assert.ok(Math.abs(falls[3]-falls[2]-8.47)<.06);
  assert.ok(load[3]+5.6<19.17,'the load stops below the block');
  assert.ok(Math.abs(turnAt(1,{travel:.56,falls:1,drum:.038})-.56/.038)<1e-9);assert.equal(turnAt(.5),.5*HOIST.travel*HOIST.falls/HOIST.drum);
});
test('the turner kneels on the pebbles behind the lathe, and the string does not slip on the shaft',()=>{
  const at={};assert.ok(stance({type:'spearmaker',x:10,y:20,w:2,h:2,rot:0},at));
  const X=(at.x-11)*10,Z=(at.y-21)*10;let level=0,n=0,shaft=0,r=0;
  each(P,(x,y,z,node,of)=>{
    if(of===layer.pebble_court&&Math.hypot(x-X,z-Z)<2.2&&y<1){level+=y;n++;}
    if(node==='shaft'&&Math.abs(z-3.12)<.5){shaft++;r=Math.max(r,Math.hypot(y-1.9,z-3.12));}
    if(node==='spearmaker')assert.ok(!(Math.hypot(x-X,z-Z)<.5&&y>1.2&&y<5),`something stands in the turner: ${x} ${y} ${z}`);
  });
  assert.ok(n>3&&Math.abs(level/n-WORK_SPOTS.spearmaker.h*10)<.15,`the floor lies at ${level/n}`);
  const [,turn]=specs.match(/node: 'shaft'[^}]*turn: ([\d.]+)/),[,amp]=specs.match(/node: 'bow'[^}]*amp: ([\d.]+)/),string=amp/turn;   // the radius it runs on
  assert.ok(shaft>20&&r>.1&&r<string+.12,r+' thick');assert.ok(Math.abs(string-.152)<.01,string+' is not where the string lies');
});
test('an engine is taken apart without losing a face and raised from the wheels up',()=>{
  for(const kind of kinds){
    const whole=snapshot(inspectGear(kind,engines),1),{geo,lots,pieces}=assembly(whole);
    assert.ok(pieces>100,kind+' '+pieces);assert.equal(geo.index.count,whole.index.count);
    const sum=a=>a.reduce((s,i)=>s+(i*2654435761>>>0),0);assert.equal(sum(Array.from(geo.index.array)),sum(Array.from(whole.index.array)));
    assert.equal(lots[0],0);assert.equal(lots.at(-1),geo.index.count);assert.ok(lots.length>LOTS*.7&&lots.length<=LOTS+1,kind+' '+lots.length);
    const height=k=>{let s=0;for(let i=lots[k];i<lots[k+1];i++)s+=geo.attributes.position.getY(geo.index.array[i]);return s/(lots[k+1]-lots[k]);};
    for(let k=1;k<lots.length;k++)assert.ok(lots[k]>lots[k-1]&&lots[k]%3===0);
    assert.ok(height(0)<height(Math.floor(lots.length/2))&&height(1)<height(lots.length-2),kind+' grows upward');
  }
});
test('the timbers come down one lot after the other and all stand when the work is done',()=>{
  let last=0;
  for(let t=0;t<=SIEGE_BUILD_T;t+=.05){const {done,hang}=raised(t);assert.ok(done>=last&&done<=LOTS&&hang>=0&&hang<=1);last=done;}
  assert.deepEqual(raised(0),{done:0,hang:1});assert.deepEqual(raised(SIEGE_BUILD_T),{done:LOTS,hang:0});
});
test('the crew works round the engine, clear of its wheels, whichever way the workshop faces',()=>{
  for(let rot=0;rot<4;rot++)for(const kind of kinds){
    const b={x:20,y:30,w:3,h:3,rot},lane=lanePlace(b,{}),box=inspectGear(kind,engines).bounds,seen=[];
    for(let i=0;i<SIEGE_CREW[kind];i++){
      const u={};assert.ok(crewPlace(b,kind,i,u),kind+i);
      const dx=u.x-lane.x,dy=u.y-lane.y,ahead=dx*Math.cos(lane.dir)+dy*Math.sin(lane.dir),aside=Math.abs(dy*Math.cos(lane.dir)-dx*Math.sin(lane.dir));
      assert.ok(ahead>box.max.x*1.3+.05||aside>box.max.z*1.3+.05,`${kind} ${i} stands in the engine`);
      assert.ok(Math.abs(u.x-21.5)<1.75&&Math.abs(u.y-31.5)<1.75,`${kind} ${i} is too far out`);
      assert.ok(Math.cos(u.dir)*dx+Math.sin(u.dir)*dy<0,`${kind} ${i} looks away`);
      for(const o of seen)assert.ok(Math.hypot(o.x-u.x,o.y-u.y)>.4);seen.push(u);
    }
    assert.equal(crewPlace(b,kind,SIEGE_CREW[kind],{}),false);
  }
});
function order(kind,rot,roster){
  const s=arena();s.roster=roster;Object.assign(s.res,{wood:900,iron:900,stone:900,gold:9000});
  const b=placeBuilding(s,'siegeworks',30,30,0,{free:true,rot});b.rot=rot;
  for(let i=0;i<SIEGE_CREW[kind];i++)spawnUnit(s,'engineer',0,26.5+i,38.5);
  assert.ok(recruit(s,kind,'siege',b.id).ok);
  const step=()=>{stepMilitary(s,.05);s.time+=.05;};
  return {s,b,step};
}
test('the finished engine rolls out of the lane; in older battles it appears where it always did',()=>{
  for(let rot=0;rot<4;rot++){
    const {s,b,step}=order('ram',rot,9);for(let i=0;i<1200&&siegeBuilds(s).length;i++)step();
    const u=[...s.units.values()].find(u=>u.kind==='ram'),lane=lanePlace(b,{});assert.ok(u,'built');
    const dx=u.x-lane.x,dy=u.y-lane.y,ahead=dx*Math.cos(lane.dir)+dy*Math.sin(lane.dir),aside=Math.abs(dy*Math.cos(lane.dir)-dx*Math.sin(lane.dir));
    assert.ok(ahead>1&&ahead<2.6&&aside<1.1,`${rot}: ${ahead} ahead, ${aside} aside`);
    assert.ok(laneTaken(s,b),'its crew still stands in the lane');
    u.x+=1.5*Math.cos(lane.dir);u.y+=1.5*Math.sin(lane.dir);assert.ok(!laneTaken(s,b),'until it drives off');
  }
  const {s,b,step}=order('ram',1,8);for(let i=0;i<1200&&siegeBuilds(s).length;i++)step();
  const u=[...s.units.values()].find(u=>u.kind==='ram');assert.deepEqual([Math.floor(u.x),Math.floor(u.y)],[b.x-1,b.y-1]);
});
test('the yard shows the order in hand, hands the engine over and is empty again',()=>{
  const gear=inspectGear('catapult',engines);gear.mat=[{},{}];
  const scene={list:new Set(),add(m){this.list.add(m);},remove(m){this.list.delete(m);}},wanted=[];let there=false;
  const yards=engineYards(scene,{model:()=>there?{gear}:null,want:k=>wanted.push(k),side:o=>o?1:0});
  const {s,b,step}=order('catapult',0,9);
  const lane=lanePlace(b,{}),landings=[];
  const seat=(x,z)=>{assert.equal(x,lane.x);assert.equal(z,lane.y);landings.push(s.time);};
  yards.frame(s);assert.deepEqual(wanted,['catapult']);assert.equal(scene.list.size,0);there=true;
  let most=0;
  for(let i=0;i<1200;i++){
    step();const job=siegeBuilds(s)[0],u=[...s.units.values()].find(u=>u.kind==='catapult');
    if(u){const r={x:u.x,y:u.y};assert.ok(yards.launch(s,u,r));assert.ok(r.rolls&&Math.hypot(r.ox,r.oy)>1);assert.ok(Math.abs(u.x+r.ox-r.x)<1e-9);
      for(let k=0;k<400&&r.rolls;k++)r.rolls=walkAside(r,0,0,.05,.8);assert.equal(Math.hypot(r.ox,r.oy),0);
      yards.frame(s);assert.equal(scene.list.size,0);assert.ok(!yards.launch(s,u,{}));break;}
    yards.frame(s,seat);
    yards.frame(s,seat); // a paused redraw sees the same timber
    if(job.t>0){assert.equal(scene.list.size,2);const [body]=scene.list;assert.ok(body.geometry.drawRange.count>=most);most=body.geometry.drawRange.count;}
    else assert.equal(scene.list.size,0);
    for(const e of s.units.values())if(e.sjAt){const at={};assert.ok(yards.place(s,e,at));assert.ok(Math.hypot(at.x-31.5,at.y-31.5)<2.3);}
  }
  assert.equal(landings.length,Math.floor(LOTS/4));
  assert.equal(new Set(landings).size,landings.length);
  assert.ok(most>0);assert.ok([...s.units.values()].some(u=>u.kind==='catapult'));
});
