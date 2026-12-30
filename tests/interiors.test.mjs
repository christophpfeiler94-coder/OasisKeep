import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, walkPlan } from '../src/interior-plans.js';
import { furnish, KINDS } from '../src/interior-rooms.js';
import { BODY, columnsOf, fromDoor, indoors, intoHouse, outOfHouse, outward, roomFree, standing, strides, STRIDE } from '../src/house-walk.js';
import { reckon } from '../src/interiors.js';
import { newGame, step } from '../src/game.js';
import { placeBuilding, tileCost } from '../src/core.js';
import { PLAYER } from '../src/defs.js';
import { runOrder } from '../src/orders.js';
import { validOrder } from '../src/commands.js';
import { CRAFT, readyCutter } from '../src/woodcraft.js';
import { checksum } from '../src/battle.js';

const near=(a,b)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-9),`${a} is not ${b}`);

test('a place in a building and in the country are the same place, whichever way the building stands',()=>{
  for(let rot=0;rot<4;rot++){const b={x:20,y:31,w:3,h:2,rot};near(intoHouse(b,...outOfHouse(b,.4,-.7)),[.4,-.7]);}
  assert.deepEqual([0,1,2,3].map(f=>outward(f).map(v=>v+0)),[[0,1],[1,0],[0,-1],[-1,0]]);
  near(fromDoor({at:[1,2],face:0},1.1,2.5),[.1,.5]);
});

test('he steps over a threshold and is stopped by a wall and a table',()=>{
  const slab=(x0,x1,z0,z1,y)=>[x0,y,z0,x1,y,z0,x1,y,z1,x0,y,z0,x1,y,z1,x0,y,z1],wall=(x,z0,z1,h)=>[x,0,z0,x,0,z1,x,h,z1,x,0,z0,x,h,z1,x,h,z0];
  const g=columnsOf([...slab(-.9,-.3,-.9,.9,.1),...wall(0,-.9,.9,1),...slab(.5,.9,-.5,.5,.3)],null,2,2);
  const kerb=standing(g,-.6,0,0);assert.ok(kerb&&kerb.floor>.05&&kerb.floor<.15);
  assert.equal(standing(g,0,0,0),null);assert.equal(standing(g,.7,0,0),null);assert.ok(standing(g,.25,.7,0));
});

test('no wall is stepped over, however long a picture takes',()=>{
  const wall=x=>[x,0,-1,x,0,1,x,1,1,x,0,-1,x,1,1,x,1,-1],go=(g,way)=>{let x=-.5;for(let k=0;k<12;k++){const n=strides(way);for(let i=0;i<n;i++)if(standing(g,x+way/n,0,0))x+=way/n;}return x;};
  for(let at=0;at<.05;at+=.007){const g=columnsOf(wall(at),null,2,2);for(const way of [.02,.04,.1,.23,.5])assert.ok(go(g,way)<at,`through a wall at ${at} with steps of ${way}`);}
  assert.equal(strides(0),1);assert.equal(strides(STRIDE),1);assert.ok(STRIDE<2*BODY);
});

test('every room is furnished, its way in is free, and he can walk about in it',()=>{
  assert.ok(Object.keys(PLANS).length>25);
  for(const [name,plan] of Object.entries(PLANS)){
    assert.ok(KINDS.includes(plan.kind),`${name}: ${plan.kind}`);assert.ok(plan.name?.length>3);
    const [x0,x1,z0,z1]=plan.room;assert.ok(x1-x0>.4&&z1-z0>.4,`${name} is too small`);
    for(const seed of [1,2,3]){
      const kit=furnish(plan,seed),walk=walkPlan(plan),f=kit.floorAt;assert.ok(kit.pos.length/9>3000&&kit.pos.length/9<(plan.up?170000:130000),`${name} ${kit.pos.length/9}`);
      assert.ok(kit.pos.every(Number.isFinite)&&kit.nor.every(Number.isFinite),`${name}: a corner nowhere`);
      walk.boxes=kit.boxes.filter(q=>q[1]<f+.46&&q[4]>f+.055&&q[3]-q[0]>.004&&q[5]-q[2]>.004).map(q=>[q[0],q[2],q[3],q[5]]);
      const d=walk.doors[0],[nx,nz]=outward(d.face),S=.03,start=[d.at[0]-nx*(d.deep+BODY+.04),d.at[1]-nz*(d.deep+BODY+.04)],seen=new Set(['0,0']),todo=[[0,0]];
      for(let t=.02;t<d.deep+BODY+.04;t+=.02)assert.ok(roomFree(walk,d.at[0]-nx*t,d.at[1]-nz*t),`${name} ${seed}: something stands in the door`);
      assert.ok(!roomFree(walk,d.at[0]-nx*.02,d.at[1]-nz*.02,()=>0),`${name}: a shut door lets him through`);
      while(todo.length){const [i,j]=todo.pop();for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b,k=u+','+v,x=start[0]+u*S,z=start[1]+v*S;if(!seen.has(k)&&indoors(walk,x,z)&&roomFree(walk,x,z)){seen.add(k);todo.push([u,v]);}}}
      assert.ok(seen.size*S*S>.05,`${name} ${seed}: only ${(seen.size*S*S).toFixed(3)} to walk on`);
    }
  }
});

test('the eye opens wider in a dark room than in a bright one',()=>{
  const room=n=>reckon({openings:Array.from({length:n},()=>({hu:.1,hv:.15,way:[0,0,1],shape:0})),lamps:[],size:[2,1,2]},{sunWay:[0,.7,.7],sun:[3,2.8,2.4],sky:[1,1.1,1.3]});
  assert.ok(room(1).gain>room(6).gain);assert.ok(room(6).fill[0]>room(1).fill[0]);
});

test('he can come out on another side of a house, but not leap across the country',()=>{
  const town=()=>{const s=newGame(4,['easy']),k=s.lords[0];s.res.wood=500;s.res.gold=9e3;let hut=null;
    for(let r=4;r<24&&!hut;r++)for(let y=k.y-r;y<=k.y+r&&!hut;y++)for(let x=k.x-r;x<=k.x+r&&!hut;x++)hut=placeBuilding(s,'woodcutter',x,y,PLAYER);
    for(let i=0;i<240;i++)step(s,.05);assert.ok(readyCutter(s,hut));return {s,hut,u:s.units.get(hut.worker)};};
  const a=town(),b=town();
  assert.ok(validOrder(['through',4,10.5,11.5]));for(const o of [['through',4,1],['through',4,NaN,1],['through',4,1,1,1]])assert.ok(!validOrder(o),JSON.stringify(o));
  const {s,u,hut}=a,was=[u.x,u.y],free=(lo,hi)=>{for(let y=Math.floor(u.y)-22;y<u.y+22;y++)for(let x=Math.floor(u.x)-22;x<u.x+22;x++){const d=Math.hypot(x+.5-u.x,y+.5-u.y);if(d>lo&&d<hi&&tileCost(s,x,y,PLAYER)>0)return [x+.5,y+.5];}};
  const to=free(2,4);runOrder(s,PLAYER,['through',u.id,...to]);assert.deepEqual([u.x,u.y],was,'nobody leads him yet');
  for(const t of [a,b])runOrder(t.s,PLAYER,['lead',t.u.id,1]);
  runOrder(s,PLAYER,['through',u.id,...free(CRAFT.through+2,CRAFT.through+9)]);assert.deepEqual([u.x,u.y],was,'too far');
  runOrder(s,PLAYER,['through',u.id,hut.x+.5,hut.y+.5]);assert.deepEqual([u.x,u.y],was,'into a wall');
  for(const t of [a,b]){runOrder(t.s,PLAYER,['through',t.u.id,...to]);for(let i=0;i<40;i++)step(t.s,.05);}
  assert.ok(Math.hypot(u.x-to[0],u.y-to[1])<.1);assert.equal(checksum(a.s),checksum(b.s));
});
