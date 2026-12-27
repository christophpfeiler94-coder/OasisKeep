import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.mjs';
import { rigPlans, wheelRadius } from '../src/engines.js';
import { wagonTrack, wagonWheel } from '../src/wagon.js';
import { wheelEffects } from '../src/wheels.js';
import { makeTracks, TRACK_RES as N, TRACK_SCALE } from '../src/tracks.js';
import { wheelSound, voiceLimit } from '../src/foley.js';
import { MAP_W, TERRAIN } from '../src/defs.js';
import { createRecipes } from '../src/vfx-recipes.js';
import { createParticles } from '../src/particles.js';

const scale=1.3,close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
function scene(){
  const s=arena(),cam={x:65,y:65,dist:5},marks=[],dust=[],heard=[];
  const wheels=wheelEffects(cam,scale,{rut:(...p)=>marks.push(p)},{wheel:(...p)=>dust.push(p)});
  const sound={wheel:(src,heavy)=>heard.push({...src,heavy})};
  return {s,cam,marks,dust,heard,roll:wheels.roll,flush:()=>wheels.flush(sound)};
}

test('ruts and hub sounds follow distance at all frame rates, with the correct gauge for each vehicle',()=>{
  const q=scene();
  for(const kind of ['wagon','ram','catapult','siegetower','trebuchet@packed']){
    const cart=kind==='wagon';
    const back=cart?0:rigPlans[kind].axles[0]*scale;
    const width=scale*(cart?wagonTrack:rigPlans[kind].track);
    const interval=Math.PI*scale*(cart?2*wagonWheel:wheelRadius);
    for(const hz of [6,12,24,30,60,120]){
      q.marks.length=q.heard.length=q.dust.length=0;
      const r={dir:Math.PI/2};
      for(let j=1;j<=6*hz;j++){
        q.roll(q.s,r,kind,1/hz,64,0,61+j/hz,3);
        q.flush();
      }
      assert.equal(q.marks.length,80,`${kind} at ${hz} fps`);
      assert.equal(q.heard.length,1+Math.floor((6-.055)/interval));
      for(const src of q.heard){
        assert.equal(src.heavy,!cart);
        close(src.y,scale*(cart?wagonWheel:wheelRadius));
      }
      const zs=q.marks.map(([x,z])=>{close(Math.abs(x-64),width);return z;}).sort((a,b)=>a-b);
      zs.forEach((z,i)=>close(z,61+back+.15*(1+(i>>1))));
    }
  }
});

test('only the nearest cart and machine sound in a column, with no repeat on a pause or after zooming out',()=>{
  const q=scene(),drive=(kind,x,load)=>q.roll(q.s,{dir:0},kind,.16,x,0,65,load);
  drive('wagon',70,1);drive('wagon',66,3);drive('wagon',68,0);
  drive('ram',65);drive('catapult',69);q.flush();
  assert.equal(q.heard.length,2);
  close(q.heard[0].x,65+rigPlans.ram.axles[0]*scale-.105);
  assert.equal(q.heard[1].load,3);close(q.heard[1].x,66-.105);
  const n=q.marks.length;
  drive('trebuchet',65);
  q.roll(q.s,{dir:0},'wagon',0,65,0,65);
  q.flush();q.cam.dist=40;drive('siegetower',65);q.flush();
  assert.equal(q.heard.length,2);assert.equal(q.marks.length,n);
});

test('a knock just before a paving stone sounds on sand even if a slow frame ends on the stone',()=>{
  const q=scene();
  q.s.map.terrain[65*MAP_W+64]=TERRAIN.SAND;
  q.s.map.terrain[65*MAP_W+65]=TERRAIN.ROCK;
  for(const count of [1,3,7,30]){
    const r={dir:0};
    for(let i=1;i<=count;i++){
      q.roll(q.s,r,'wagon',.2/count,64.9+.2*i/count,0,65.5);
      q.flush();
    }
  }
  assert.equal(q.heard.length,4);
  for(const hit of q.heard){close(hit.x,64.955);assert.equal(hit.ground,'sand');}
});

test('engineers plant alternating boots at their own animation phase with one audible lead',()=>{
  const {s,cam}=scene(),gait=1.1;
  for(const hz of [6,24,60,120]){
    const prints=[],heard=[];
    const wheels=wheelEffects(cam,scale,{contact:(_,x,z,dir,foot,kind)=>prints.push({x,z,foot,kind})},{});
    const audio={footstep:(_,x,y,z,mount,strength)=>heard.push({x,y,z,mount,strength})};
    for(let i=1;i<=2*hz;i++){
      const step=2/hz,advance=step*i;
      for(let j=0;j<4;j++){
        const base={x:65+j*.25,y:.07,z:63+advance*gait};
        wheels.crewStep(s,base,Math.PI/2,advance%1+j*.29,step*gait,gait,j===0?audio:null);
      }
    }
    assert.equal(prints.length,32);
    for(let j=0;j<4;j++){
      const marks=prints.filter(p=>p.x===65+j*.25);
      assert.equal(marks.length,8);
      marks.forEach(({z,foot,kind},i)=>{
        const beat=1+i+Math.floor(j*.58);
        assert.equal(kind,'boot');assert.equal(foot,beat&1);
        close(z,63+(beat*.5-j*.29)*gait);
      });
    }
    assert.equal(heard.length,8);
    heard.forEach(({x,y,z,mount,strength},i)=>{
      close(x,65);close(y,.07);close(z,63+(i+1)*gait*.5);
      assert.ok(!mount&&strength>0&&strength<1);
    });
    const base={x:65,y:0,z:65};
    wheels.crewStep(s,base,0,0,0,gait,audio);
    wheels.crewStep(s,base,0,0,1.4,gait,audio);
    assert.equal(prints.length,35);assert.equal(heard.length,9);
    prints.slice(-3).forEach(({x},i)=>close(x,65-i*.5*gait));
  }
});

test('one wheel rolls on the road while its partner digs into soft sand',()=>{
  const {s,cam}=scene(),t=makeTracks(),pixels=new Uint8Array(N*N*4);
  const i=65*MAP_W+65;
  s.map.terrain[i]=TERRAIN.ROCK;s.map.terrain[i-MAP_W]=TERRAIN.SAND;
  t.update(pixels,s,cam,.1,false);
  const wheels=wheelEffects(cam,scale,t,{wheel(){}});
  wheels.roll(s,{dir:0},'wagon',.15,65.5,0,65);
  assert.equal(t.size,1);
  t.update(pixels,s,cam,.3,false);
  const depth=y=>pixels[(Math.floor((y-t.top)*TRACK_SCALE)*N+Math.floor((65.5-t.left)*TRACK_SCALE))*4+2];
  assert.ok(depth(65-wagonTrack*scale)>150);
  assert.equal(depth(65+wagonTrack*scale),0);
  for(const heavy of [false,true]){
    const hard=wheelSound(heavy,'stone'),soft=wheelSound(heavy,'sand');
    assert.notEqual(hard,soft);
    assert.equal(wheelSound(heavy,'snow'),soft);
    assert.equal(voiceLimit(hard),12);assert.equal(voiceLimit(soft),12);
  }
});

test('dirt is thrown outwards behind each rim, with no dust over paving or in reduced motion',()=>{
  const p=createParticles(()=>.4),fx=createRecipes(p);
  fx.eye.dist=5;
  const turn=ground=>{for(const side of [-1,1])fx.wheel(ground,0,side*.4,1,0,side,true);};
  turn('stone');turn('wood');fx.eye.calm=true;turn('sand');assert.equal(p.count,0);
  fx.eye.calm=false;turn('sand');assert.equal(p.count,2);
  p.move(.12);p.write(0,5,5,0,-.7,-.7,30);
  for(let i=0;i<2;i++){
    assert.ok(p.out.place[i*4]<0);
    assert.ok(Math.abs(p.out.place[i*4+2])>.4);
  }
  p.clear();p.setTier('off');turn('mud');turn('snow');assert.equal(p.count,0);
});
