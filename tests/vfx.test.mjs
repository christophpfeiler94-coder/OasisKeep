import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createParticles, KINDS, TIERS, CAPACITY, TRAILS, FLAT } from '../src/particles.js';
import { createRecipes, GROUND } from '../src/vfx-recipes.js';
import { EFFECTS, SILENT, showEvent, armourOf, wallOf } from '../src/effects.js';
import { paintSprites, FRAME, CELL, COLS, ROWS } from '../src/vfx-atlas.js';
import { UNITS } from '../src/defs.js';

const seeded=(s=7)=>()=>((s=(s*16807)%2147483647)-1)/2147483646;
const pool=tier=>{const P=createParticles(seeded());P.setTier(tier||'high');const fx=createRecipes(P);Object.assign(fx.eye,{x:0,y:0,dist:20});return {P,fx};};
const look=P=>P.write(0,10,10,0,-.7,-.7,40);

test('each quality tier has a hard ceiling, and off shows nothing',()=>{
  for(const name in TIERS){
    const {P,fx}=pool(name);
    for(let i=0;i<60;i++){fx.collapse(0,0,2,4,4);fx.naphthaBurst(1,0,1);fx.boulderImpact(0,0,0,1.6,'sand',1,0);for(let k=0;k<40;k++)fx.streak(0,1,0,1,0,0);P.move(1/30);assert.ok(P.count<=TIERS[name].cap,name);const n=look(P);assert.ok(n<=TIERS[name].cap+TIERS[name].trails);}
    if(name==='off')assert.equal(P.count,0);else assert.ok(P.count>0);
  }
  assert.equal(CAPACITY,TIERS.high.cap);assert.equal(TRAILS,TIERS.high.trails);
});
test('mood gives way to what tells of the battle when the pool runs full',()=>{
  const {P,fx}=pool('low');
  for(let i=0;i<4000;i++)fx.smoke(0,1,0);
  assert.ok(P.count<=Math.ceil(TIERS.low.cap*.55));
  const before=P.count;for(let i=0;i<20;i++)fx.boulderImpact(0,0,0,1,'sand');
  assert.ok(P.count>before,'an impact still finds room');
});
test('the pool is steady: nothing leaks, everything ends, drawing uses the same arrays',()=>{
  const {P,fx}=pool(),{place,colour}=P.out;
  for(let i=0;i<30;i++)fx.collapse(0,0,1,2,2);
  for(let i=0;i<60*60;i++)P.move(1/30);
  assert.equal(P.count,0);assert.equal(look(P),0);
  assert.equal(P.out.place,place);assert.equal(P.out.colour,colour);
  fx.boulderImpact(0,0,0,1.5,'sand',1,0);P.move(1/30);const n=look(P);
  for(const a of [P.out.place,P.out.colour,P.out.shape,P.out.lean])for(let i=0;i<n*4;i++)assert.ok(Number.isFinite(a[i]));
});
test('marks on the ground are drawn first, then from the far end to the near one',()=>{
  const {P,fx}=pool();fx.scorch(0,0,2);fx.naphthaBurst(0,0,0,1.5);fx.dust(3,0,-4,8);P.move(.02);
  const n=look(P),{place,shape}=P.out;let standing=false,last=1e9;
  for(let i=0;i<n;i++){
    if(shape[i*4+3]===FLAT){assert.ok(!standing,'a mark after something standing');continue;}
    standing=true;const d=-(place[i*4+1]-10)*.7-(place[i*4+2]-10)*.7;assert.ok(d<=last+1,`${d} after ${last}`);last=d;
  }
  assert.ok(standing);
});
test('time standing still moves nothing; smoke goes down the wind, faster when it blows harder',()=>{
  const drift=k=>{const {P}=pool();P.setWind(.21*k,-.135*k);P.spawn(KINDS.smoke,0,1,0,0,.5,0,9,.2,1,.5,[1,1,1]);look(P);const y=P.out.place[1];P.move(0);look(P);assert.equal(P.out.place[1],y);
    for(let i=0;i<60;i++)P.move(1/30);look(P);return [P.out.place[0],P.out.place[2]];};
  const [x,z]=drift(1),[X]=drift(2.5);
  assert.ok(x>.15&&z<-.08);assert.ok(X>x*2);
});
test('dust stands on the dunes and chips come to rest on them',()=>{
  const {P,fx}=pool();P.setGround((x,z)=>1+.2*x);fx.debris(0,1.3,0,10,1,[.6,.6,.5]);
  for(let i=0;i<22;i++){P.move(1/30);const n=look(P);for(let q=0;q<n;q++)assert.ok(P.out.place[q*4+1]>=1+.2*P.out.place[q*4]-.12);}
});
test('every event the simulation emits has its effect or a reason for having none',async()=>{
  const dir=new URL('../src/',import.meta.url),types=new Set();
  for(const f of await readdir(dir)){
    if(!f.endsWith('.js')||f==='engines.js'||f==='effects.js')continue;
    const text=await readFile(new URL(f,dir),'utf8');
    for(const m of text.matchAll(/(?:\bemit\([\w.]+, ?|events\.push\()\{ ?type: ?([^,}]+)/g))for(const q of m[1].matchAll(/'(\w+)'/g))types.add(q[1]);
  }
  for(const t of ['block','parry'])types.add(t);
  assert.ok(types.size>35);
  for(const t of types)assert.ok(EFFECTS[t]||SILENT[t],'no effect for '+t);
  for(const t in EFFECTS)assert.ok(types.has(t),'no such event: '+t);
});
test('each effect shows something when its event comes',()=>{
  const u={id:1,kind:'swordsman',x:1,y:1,dir:0,owner:0,anim:'attack'},rider={...u,id:2,kind:'camelknight'},b={id:9,type:'bakery',x:0,y:0,w:2,h:2};
  for(const type in EFFECTS){
    const {P,fx}=pool();
    const c={fx,state:{units:new Map([[1,u],[2,rider]]),buildings:new Map([[9,b]])},unit:i=>c.state.units.get(i),building:i=>c.state.buildings.get(i),at:()=>b,ground:()=>0,height:()=>0,foot:()=>0,surface:()=>'sand',top:()=>1.3,colour:()=>0x8a5a2b,burning:()=>true};
    const id=['pack'].includes(type)?1:9;
    assert.ok(showEvent(c,{type,id,x:1,y:1,at:[1,1],from:[0,1],r:4,res:'wood',btype:'bakery',kind:'camelknight',owner:0,target:type==='hit'?1:0,stroke:0}));
    assert.ok(P.count>0,type+' shows nothing');
  }
  assert.equal(showEvent({},{type:'arrow'}),false);
});
test('blows sound the material they meet',()=>{
  assert.equal(armourOf('swordsman',.1),'shield');assert.equal(armourOf('swordsman',.9),'mail');assert.equal(armourOf('archer'),'cloth');
  assert.equal(armourOf('warelephant'),'hide');assert.equal(armourOf('ram'),'wood');for(const k in UNITS)assert.ok(armourOf(k));
  assert.equal(wallOf('wall'),'stone');assert.equal(wallOf('palisade'),'wood');assert.equal(wallOf('gatehouse'),'wood');
  const spent=what=>{const {P,fx}=pool();for(let i=0;i<20;i++)fx.strike(what,0,1,0,1,0);return P.count;};
  for(const w of ['steel','mail','shield','cloth','hide','stone','wood'])assert.ok(spent(w)>0,w);
});
test('ground and weight decide how much dust a step raises',()=>{
  const count=(g,heavy)=>{const {P,fx}=pool();for(let i=0;i<120;i++)fx.footfall(g,0,0,0,heavy,heavy===1?3:1.5);return P.count;};
  assert.ok(count('sand',1)>count('grass',1)*1.3);assert.ok(count('sand',2)>count('sand',1));assert.ok(count('sand',1)>count('sand',0)*2);
  assert.ok(count('stone',0)<count('sand',0));for(const g in GROUND)count(g,1);
  const {P,fx}=pool();fx.footfall('water',0,0,0,1,3);P.move(.02);look(P);assert.ok([...P.out.shape].some((v,i)=>i%4===2&&v===FRAME.ripple));
});
test('a storm leaves the buildings clean',()=>{
  const {P,fx}=pool();fx.eye.open=x=>x<0;for(let i=0;i<30;i++)fx.storm();P.move(.001);const n=look(P);assert.ok(n>20);
  for(let i=0;i<n;i++)assert.ok(P.out.place[i*4]<.1);
});
test('reduced motion leaves out the pressure waves',()=>{
  const waves=calm=>{const {P,fx}=pool();fx.eye.calm=calm;fx.beat(0,0,0,0);fx.boulderImpact(0,0,0,1,'sand');P.move(.01);const n=look(P);let w=0;for(let i=0;i<n;i++)if(P.out.shape[i*4+2]===FRAME.wave)w++;return w;};
  assert.equal(waves(true),0);assert.equal(waves(false),2);
});
test('the sprites are painted with clear edges, the same every time',()=>{
  const a=paintSprites(32),b=paintSprites(32);assert.deepEqual(a.data,b.data);assert.equal(a.width,32*COLS);assert.equal(a.height,32*ROWS);assert.equal(CELL%32,0);
  for(let f=0;f<COLS*ROWS;f++){
    const x0=f%COLS*32,y0=(f/COLS|0)*32;let sum=0;
    for(let j=0;j<32;j++)for(let i=0;i<32;i++){const v=a.data[((y0+j)*a.width+x0+i)*4+3];sum+=v;if(!i||!j||i===31||j===31)assert.equal(v,0);}
    assert.ok(sum>2500,'sprite '+f+' is empty');
  }
});
