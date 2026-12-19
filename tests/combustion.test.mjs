import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { BYTES, CAPACITY, FRAMES, WIDTH, HEIGHT, VOLUME, decodePlume,
  offset, plumeBudget, plumeSources } from '../src/combustion.js';
import { BUILDING_H } from '../src/dimensions.js';

test('packed 3D flames loop smoothly with rising soot and empty borders between frames',async()=>{
  const data=await readFile(new URL('../assets/vfx/embers.bin',import.meta.url));
  assert.ok(data.length<2*1024*1024);
  const bytes=await decodePlume(data);
  assert.equal(bytes.length,BYTES);
  assert.equal(offset(WIDTH-1,HEIGHT-1,WIDTH-1,FRAMES-1),BYTES-2);
  assert.ok(Math.max(...VOLUME)<=512);
  const deltas=[];
  for(let f=0;f<FRAMES;f++){
    let heat=0,soot=0,height=0,loft=0,diff=0,border=0;
    for(let z=0;z<WIDTH;z++)for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++){
      const i=offset(x,y,z,f),j=offset(x,y,z,(f+1)%FRAMES);
      const h=bytes[i],s=bytes[i+1];
      if(!x||!y||!z||x===WIDTH-1||y===HEIGHT-1||z===WIDTH-1)border+=h+s;
      diff+=Math.abs(h-bytes[j])+Math.abs(s-bytes[j+1]);
      heat+=h;soot+=s;height+=y*h;loft+=y*s;
    }
    assert.equal(border,0);
    assert.ok(heat>500000&&soot>2e6);
    assert.ok(loft/soot>height/heat+15);
    deltas.push(diff);
  }
  assert.ok(Math.min(...deltas)>0);
  assert.ok(deltas.at(-1)<1.5*deltas.reduce((a,b)=>a+b)/FRAMES);
  await assert.rejects(decodePlume(data.subarray(0,2000)));
});
test('fire budgets cap overdraw and the largest visible sources win the available slots',()=>{
  assert.equal(plumeBudget('Low',1440),null);
  for(const p of ['Auto','Medium','High','Ultra','Cinematic']){
    const b=plumeBudget(p,2160);
    assert.ok(b.sources<=CAPACITY&&b.slices<=40);
  }
  const pitch={id:1,x:12,y:14,w:1,h:1,lit:10};
  const shop={id:2,x:6,y:16,w:2,h:2,type:'bakery',fire:{left:12}};
  const pool={x:22,y:15,end:12};
  const s={time:9,buildings:new Map([[1,pitch],[2,shop]]),mil:{oil:[pool]},campfire:{x:1,y:3}};
  function visible(max=10){
    return plumeSources(s,BUILDING_H,()=>1,(x,y,z,w)=>({depth:z,pixels:w*80}),max);
  }
  const first=visible();
  assert.equal(first.length,4);assert.ok(first[0].depth>first[1].depth);
  assert.equal(first.at(-1).id,'camp');assert.ok(first.at(-1).y>1);
  assert.ok(first.some(p=>p.id===pool&&p.y>1));
  assert.ok(!first.some(p=>p.id===1));
  assert.equal(visible(1)[0].id,pool);
  s.time=12;shop.fire.left=.33;
  assert.ok(visible().some(p=>p.id===1));
  assert.ok(!visible().some(p=>p.id===pool));
  assert.ok(visible().some(p=>p.id===2&&p.amount<.5));
  shop.fire=null;
  assert.ok(!visible().some(p=>p.id===2));
  assert.deepEqual(plumeSources(s,BUILDING_H,()=>0,()=>null,10),[]);
});

test('flames sit on the current roof course and drop when a building is incomplete',async()=>{
  const { fireSurface }=await import('../src/render-fire.js');
  const { Mesh, BoxGeometry }=await import('three');
  const b={id:23},mesh=new Mesh(new BoxGeometry(2,2,2));
  mesh.position.set(44,1,19);
  const surface=fireSurface(new Map([[23,{mesh}]]));
  assert.ok(Math.abs(surface(b,44,19,0)-1.893)<1e-5);
  mesh.geometry=new BoxGeometry(2,.2,2);mesh.position.y=.1;
  assert.ok(Math.abs(surface(b,44,19,0)-.093)<1e-5);
  assert.ok(surface(b,49,21,1)<.025);
});
test('both hearth levels have continuous surfaces, mapped cut ends, logs and coals',async()=>{
  const { hearthModel, charcoal }=await import('../src/hearth.js');
  assert.equal(charcoal().length,256*256*4);
  for(const lite of [true,false]){
    const g=hearthModel(lite);
    const {position,uv,normal,_base,_grain}=g.attributes;
    for(const a of [uv,normal,_base,_grain]){
      assert.equal(a.count,position.count);
      assert.ok(a.array.every(Number.isFinite));
    }
    const kinds=new Set();
    for(let i=0;i<position.count;i++)kinds.add(_grain.getX(i));
    assert.deepEqual(kinds,new Set([0,1,2]));
    assert.ok(position.count/3<(lite?550:7600));
    assert.ok(g.boundingBox.min.y<0&&g.boundingBox.max.y<.25);
  }
});
