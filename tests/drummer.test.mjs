import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, march } from './arena.mjs';
import { newGame } from '../src/game.js';
import { UNITS, DRUM } from '../src/defs.js';
import { spawnUnit, damageUnit, canPlace, placeBuilding } from '../src/core.js';
import { recruit, drummed, orderMove, orderAttack, orderAttackMove } from '../src/military.js';
import { tick, checksum } from '../src/battle.js';
import { saveFile, importSave } from '../src/save.js';
import { sourceUnit } from '../tools/source-unit.mjs';

const seconds=(s,n)=>march(s,Math.round(n*20));
// one swordsman hacking at a sturdy foe who cannot hit back; returns the health taken in the given time
function bout(drums,{time=12}={}){
  const s=arena(),a=spawnUnit(s,'swordsman',0,60,60),b=spawnUnit(s,'hakim',1,61.1,60);
  const men=drums.map(([dx,dy])=>spawnUnit(s,'drummer',0,60+dx,60+dy));
  b.hp=b.maxHp=1e6;march(s);orderAttack(s,[a.id],b.id);
  for(let i=0;i<time*20;i++){march(s);a.fatigue=0;a.morale=b.morale=85;b.hx=b.x=61.1;b.hy=b.y=60;b.dir=Math.PI;b.reactionAt=undefined;b.guardUntil=1e9;}
  return {taken:1e6-b.hp,men,s,a,b};
}

test('a drummer in earshot raises damage by a fifth, and a second one adds nothing',()=>{
  const plain=bout([]).taken,one=bout([[-3,0]]).taken,two=bout([[-3,0],[-2,2]]).taken,far=bout([[-DRUM.range-1,0]]).taken;
  assert.ok(plain>100);
  assert.ok(Math.abs(one/plain-1-DRUM.power)<.03,one/plain+'');
  assert.ok(Math.abs(two-one)<1e-6);
  assert.ok(Math.abs(far-plain)<1e-6);
});

test('the effect ends in the same tick he falls, walks off or breaks',()=>{
  const {s,a,men:[d]}=bout([[-3,0]],{time:3});
  assert.ok(d.drumming&&d.anim==='work'&&drummed(s,a));
  orderMove(s,[d.id],50,60);march(s,2);
  assert.equal(d.anim,'walk');assert.equal(drummed(s,a),false);
  orderMove(s,[d.id],d.x,d.y);seconds(s,1.5);assert.ok(drummed(s,a));
  damageUnit(s,d,1e4);assert.equal(drummed(s,a),false);
});

test('he drums by himself for a fight or a marching troop, and rests otherwise',()=>{
  const s=arena(),d=spawnUnit(s,'drummer',0,60,60),men=[0,1,2,3].map(i=>spawnUnit(s,'spearman',0,58+i,62));
  seconds(s,2);assert.ok(!d.drumming);
  orderMove(s,men.slice(0,2).map(u=>u.id),66,63);seconds(s,1);assert.ok(!d.drumming);
  orderMove(s,men.map(u=>u.id),52,63);seconds(s,1);assert.ok(d.drumming);
  seconds(s,12);assert.ok(!d.drumming);
  const beats=s.events.filter(e=>e.type==='drum');
  assert.ok(beats.length>3);
  for(const b of beats)assert.ok([0,1,2,3].includes(b.stroke));
});

test('told to attack he follows his comrades, unarmed, and halts to drum when they meet the enemy',()=>{
  const s=arena(),men=[0,1,2,3].map(i=>spawnUnit(s,'swordsman',0,50+i,60)),d=spawnUnit(s,'drummer',0,49,60);
  const foes=[0,1,2].map(i=>spawnUnit(s,'halberdier',1,64,59+i));
  march(s);orderAttackMove(s,[...men,d].map(u=>u.id),66,60);
  let on=0;for(let i=0;i<20*20;i++){march(s);if(d.drumming)on++;}
  assert.ok(on>60);assert.ok(foes.every(f=>!s.units.has(f.id))||on>200);
  const keep=s.buildings.get(s.keepId[1]);d.x=men[0].x=60;d.y=men[0].y=60;
  for(const u of men)if(s.units.has(u.id)){u.x=60;u.y=60;u.hp=u.maxHp;}
  orderAttack(s,[...men.filter(u=>s.units.has(u.id)),d].map(u=>u.id),keep.id);
  seconds(s,8);
  assert.ok(Math.hypot(d.x-60,d.y-60)>5);assert.ok(men.some(u=>s.units.has(u.id)&&Math.hypot(u.x-d.x,u.y-d.y)<4.5));
});

test('he is trained at any barracks for gold alone',()=>{
  const s=arena(),L=s.lords[0];s.res.gold=100;s.pop.idle=2;
  assert.equal(recruit(s,'drummer').ok,false);
  let b=null;for(let r=2;r<14&&!b;r++)for(let y=L.y-r;y<L.y+r&&!b;y++)for(let x=L.x-r;x<L.x+r;x++)if(canPlace(s,'barracks',x,y,0,{free:true}).ok){b=placeBuilding(s,'barracks',x,y,0,{free:true});break;}
  assert.ok(recruit(s,'drummer').ok);assert.equal(s.res.gold,100-UNITS.drummer.cost.gold);
  assert.equal(recruit(s,'drummer','cathedral').ok,false);
});

test('a battle with drums is deterministic and survives a save in mid-beat',async()=>{
  const make=()=>{
    const s=newGame(733,'normal'),x=s.lords[0].x+6,y=s.lords[0].y+6;
    for(let i=0;i<8;i++){spawnUnit(s,'swordsman',0,x+i*.6,y);spawnUnit(s,'halberdier',1,x+i*.6,y+5);}
    spawnUnit(s,'drummer',0,x+2,y-2);spawnUnit(s,'drummer',1,x+2,y+7);
    for(let i=0;i<20*6;i++)tick(s);
    return s;
  };
  const a=make(),b=make();
  assert.equal(checksum(a),checksum(b));
  assert.ok([...a.units.values()].some(u=>u.drumming));
  const {state:c}=await importSave(await saveFile(a));
  for(let i=0;i<20*20;i++){tick(a);tick(b);tick(c);}
  assert.equal(a.simErrors,undefined);
  assert.equal(checksum(a),checksum(b));assert.equal(checksum(a),checksum(c));
});

test('both mallets reach their skins on the beat',async()=>{
  const {raw}=await sourceUnit('drummer');
  const at=(g,[x,y,w,h])=>{const uv=g.attributes.uv,p=g.attributes.position,out=[];
    for(let i=0;i<uv.count;i++){const u=uv.getX(i)*2048,v=uv.getY(i)*2048;if(u>=x&&u<=x+w&&v>=y&&v<=y+h)out.push([p.getX(i),p.getY(i),p.getZ(i)]);}return out;};
  const half=(list,i)=>list.slice(i*list.length/2,(i+1)*list.length/2),sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((n,v,k)=>n+v*b[k],0);
  const mean=l=>[0,1,2].map(k=>l.reduce((n,p)=>n+p[k],0)/l.length);
  const gap=(g,left)=>{ // clearance between a mallet's felt and the plane of its skin; right hand first in the file
    const skins=at(g,[1250,570,420,420]),other=mean(half(skins,left?0:1)),mine=mean(half(skins,left?1:0));
    const n=sub(mine,other),l=Math.hypot(...n);return Math.min(...half(at(g,[550,1820,200,120]),left?1:0).map(p=>dot(sub(p,mine),n)/l));
  };
  for(const [frame,left] of [['work0',0],['work4',0],['work2',1],['work6',1]]){
    assert.ok(Math.abs(gap(raw[frame],left))<.004,frame+' '+gap(raw[frame],left));
    assert.ok(gap(raw[frame],1-left)>.05,frame+' lifts the other hand');
  }
  const n=raw.idle.attributes.position.count;assert.equal(Object.keys(raw).length,17);
  for(const g of Object.values(raw))assert.equal(g.attributes.position.count,n);
});
