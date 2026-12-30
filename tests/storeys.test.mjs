import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, towerPlan, walkPlan } from '../src/interior-plans.js';
import { furnish } from '../src/interior-rooms.js';
import { reach, grasp, heights, ladder, length, onLadder, stair, stairHeight, stand } from '../src/storeys.js';
import { LAYER, columnsOf, layered, outward } from '../src/house-walk.js';
import { WALK, comers, rampart } from '../src/ramparts.js';
import { STAIR_DIR } from '../src/stair-kit.js';
import { newGame } from '../src/game.js';
import { placeBuilding } from '../src/core.js';
import { PLAYER, MAP_W } from '../src/defs.js';

test('he climbs a stair to the floor above, and stops where a floor ends',()=>{
  const s=stair(-.5,.5,-.1,.1,1,0,1),walk={room:{x0:-1,x1:1,z0:-1,z1:1},floor:0,doors:[],up:{floors:[{y:1,rects:[[-1,1,-1,1]],holes:[s.hole]}],stairs:[s]}},at=(x,z)=>heights(walk,x,z);
  assert.equal(stairHeight(s,0,.5),null);let h=0;
  for(let x=-.7;x<.8;x+=.02){const f=stand(at,x,0,h);assert.ok(f,`stuck at ${x.toFixed(2)}, ${h}`);assert.ok(Math.abs(f.h-h)<=.2);h=f.h;}
  assert.equal(h,1);
  assert.equal(stand(at,s.hole[0]+.05,0,1),null,'over the open stair');           // not down through the hole
  assert.equal(stand(at,.3,.8,0).h,0);                                              // under the floor he stays below
  assert.equal(stand(at,.93,0,0)?.h,0);
});

test('a jump lifts him over a ledge he cannot step on, and no higher',()=>{
  const at=(x)=>x<0?[{h:0}]:[{h:.35}];
  assert.equal(stand(at,.2,0,0),null);assert.equal(stand(at,.2,0,0,.19).h,.35);assert.equal(stand(at,.2,0,0,.1),null);
});

test('a ladder is taken from its foot and from its head, and ends where the floor is',()=>{
  const l=ladder(0,0,0,0,1),p={x:0,y:0,way:[0,1],h0:0,h1:1,off:l.off};
  assert.equal(grasp(p,0,0,0,-1,0),null);assert.ok(grasp(p,0,-.05,0,1,0)<.01);assert.ok(grasp(p,0,l.off,0,-1,1)>length(p)-.01);assert.equal(grasp(p,.3,0,0,1,0),null);
  assert.deepEqual(onLadder(p,0),{x:0,y:0,h:0});const top=onLadder(p,length(p));assert.ok(Math.abs(top.h-1)<1e-9&&Math.abs(top.y-l.off)<1e-9);
});

test('the action key reaches a ladder from beside its foot and from around its hatch, on the right floor only',()=>{
  const l=ladder(0,0,0,0,1),p={x:0,y:0,way:[0,1],h0:0,h1:1,off:l.off};
  assert.equal(reach(p,.2,-.1,0).way,1);assert.equal(reach(p,.6,0,0),null);assert.equal(reach(p,0,0,.5),null);
  for(const [x,y] of [[0,l.off],[.2,.05],[0,-.25]]){const r=reach(p,x,y,1);assert.equal(r.way,-1);assert.ok(Math.abs(onLadder(p,r.at).h-1)<.01);}
  const gate={...p,h0:1.03,h1:1.39,off:1.1,flat:true};assert.equal(reach(gate,0,-.1,1.03).way,1);assert.equal(reach(gate,0,1.1,1.39).way,-1);
});

// every floor, ladder and door of every storeyed building, on foot from its front door
const S=.03,tall=Object.entries(PLANS).filter(([,p])=>p.up);
const ends={tower:.4,watchtower:.2,bastion:.4};
for(const [t,deck] of [['tower',2.33],['watchtower',4.48],['bastion',1.613]])for(const [k,c] of [[],[{face:1,along:ends[t]},{face:3,along:-ends[t]}],[{face:2,along:-ends[t]}]].entries())tall.push([t+k,towerPlan(t,deck,0,c)]);
test('every upper floor and every ladder can be reached from the front door',()=>{
  assert.deepEqual(['keep','keep2','arkkeep','cathedral','university','observatory'].filter(k=>!PLANS[k]?.up),[]);
  for(const [name,p] of tall)for(const seed of [1,2]){
    const k=furnish(p,seed),w=walkPlan(p);w.boxes=k.boxes.filter(q=>!q.floor&&q[3]-q[0]>.004&&q[5]-q[2]>.004);
    const at=(x,z)=>heights(w,x,z),d=w.doors[0],[ox,oz]=outward(d.face),seen=new Set(),todo=[[d.at[0]-ox*(d.deep+.12),d.at[1]-oz*(d.deep+.12),w.floor]],met=new Set(),got=new Set();
    const lads=p.up.ladders.map(l=>({x:l.x,y:l.z,way:outward(l.way),h0:l.y0,h1:l.y1,off:l.off,lean:l.lean||0}));
    assert.ok(stand(at,...todo[0]),`${name}: he cannot come in`);
    while(todo.length){
      const [x,z,h]=todo.pop(),f=stand(at,x,z,h);if(!f)continue;const key=Math.round(x/S)+','+Math.round(z/S)+','+Math.round(f.h/.3);if(seen.has(key))continue;seen.add(key);
      for(const q of p.up.floors)if(Math.abs(q.y-f.h)<.01)met.add(q.y);
      lads.forEach((l,i)=>{if(!got.has(i)&&grasp(l,x,z,...l.way,f.h)!==null){got.add(i);const e=l.off+l.lean;if(l.h1<p.up.deck-.01)todo.push([l.x+l.way[0]*e,l.y+l.way[1]*e,l.h1]);}});
      for(const [a,b] of [[S,0],[-S,0],[0,S],[0,-S]])todo.push([x+a,z+b,f.h]);
    }
    assert.equal(met.size,p.up.floors.length,`${name} ${seed}: floors ${[...met]}`);assert.equal(got.size,lads.length,`${name} ${seed}: ladders ${[...got]}`);
    assert.ok(Math.max(...lads.map(l=>l.h1))>=p.up.deck-.01,`${name}: no way onto the roof`);
    for(const d of w.doors){const [a,b]=outward(d.face);assert.ok(stand(at,d.at[0]-a*(d.deep+.1),d.at[1]-b*(d.deep+.1),d.y),`${name}: nothing behind a door`);}
  }
});

test('a tower has a door on the wall-walk wherever a wall comes up',()=>{
  const p=towerPlan('tower',2.33,0,[{face:1,along:.4},{face:3,along:-.4}]),up=p.doors.filter(d=>d.up);
  assert.deepEqual(up.map(d=>d.face),[1,3]);assert.ok(up.every(d=>d.y0===WALK));assert.equal(p,towerPlan('tower',2.33,0,[{face:1,along:.4},{face:3,along:-.4}]));
});

test('a model of several heights is walked in layers',()=>{
  const slab=(y,x0,x1)=>[x0,y,-1,x1,y,-1,x1,y,1,x0,y,-1,x1,y,1,x0,y,1],pos=[...slab(.09,-1,1),...slab(1.35,0,1),...slab(2.7,.5,1)],by=new Map(),grid=base=>{if(!by.has(base))by.set(base,columnsOf(pos,null,2,2,null,base));return by.get(base);};
  assert.ok(Math.abs(layered(grid,-.5,0,.05).h-.09)<.05);assert.ok(Math.abs(layered(grid,.3,0,1.35).h-1.35)<.05);assert.ok(Math.abs(layered(grid,.7,0,2.7).h-2.7)<.05);
  const below=layered(grid,.3,0,.09);assert.ok(Math.abs(below.h-.09)<.05&&below.roof<1.5&&below.roof>1.1);
  assert.equal(layered(grid,-.5,0,2.7).h,undefined,'no floor out there');assert.deepEqual(layered(()=>null,0,0,0),{hit:true},'nobody walks into what has not been read');assert.ok(LAYER<1);
});

test('he goes up the stairs onto the wall, along it and up to a tower',()=>{
  for(let rot=0;rot<4;rot++){
    const s=newGame(4,['easy']),k=s.lords[0],put=(t,x,y,r=0)=>{const b=placeBuilding(s,t,x,y,PLAYER,{free:true});if(b)b.rot=r;return b;};let made=null;
    const [dx,dy]=STAIR_DIR[rot],px=dy?1:0,py=dx?1:0;
    for(let r=6;r<30&&!made;r++)for(let y=k.y-r;y<=k.y+r&&!made;y++)for(let x=k.x-r;x<=k.x+r&&!made;x++){
      let free=true;for(let j=-4;j<=4&&free;j++)for(let i=-4;i<=4;i++)if(s.map.occ[(y+j)*MAP_W+x+i]||s.map.terrain?.[(y+j)*MAP_W+x+i]){free=false;break;}if(!free)continue;
      const walls=[-2,-1,0,1,2].map(i=>put('wall',x+px*i,y+py*i)),st=put('stairs',x-dx,y-dy,rot);if(walls.every(Boolean)&&st)made={x,y};else for(const b of [...walls,st])if(b){s.map.occ[b.y*MAP_W+b.x]=0;s.buildings.delete(b.id);}
    }
    assert.ok(made,`no room for a wall ${rot}`);
    const at=(x,y)=>{const out=rampart(s,x,y),b=s.buildings.get(s.map.occ[Math.floor(y)*MAP_W+Math.floor(x)]);return !b||b.type==='stairs'&&!out.length?[...out,{h:0}]:out;};let h=0;
    for(let t=-1.8;t<=0;t+=.02){const f=stand(at,made.x+.5+dx*t,made.y+.5+dy*t,h);assert.ok(f,`rot ${rot}: stuck at ${t.toFixed(2)}, ${h.toFixed(2)}`);h=f.h;}
    assert.ok(Math.abs(h-WALK)<.02,`rot ${rot}: on the wall at ${h}`);
    for(let t=0;t<2;t+=.05)assert.ok(stand(at,made.x+.5+px*t,made.y+.5+py*t,h),`rot ${rot}: along the wall at ${t}`);
    assert.equal(stand(at,made.x+.5+dx*.4,made.y+.5+dy*.4,h),null,'over the battlements');
    assert.equal(stand(at,made.x+.5+dx*.9,made.y+.5+dy*.9,0)?.h,0);
    assert.deepEqual(comers(s,{type:'tower',x:made.x+px*3,y:made.y+py*3,w:2,h:2}).length>0,true);
  }
});
