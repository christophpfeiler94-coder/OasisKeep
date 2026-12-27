import test from 'node:test';
import assert from 'node:assert/strict';
import { createSteady, steadyRange, TARGET } from '../src/steady.js';

// A screen of 60 Hz: a frame is shown at the first refresh after it is ready, now and then at the one after that.
function play({seconds,range,cost,ratio=range.start,rule=createSteady()}){
  let t=0,due=0;const seen=[];
  while(t<seconds){
    const need=Math.max(TARGET,cost(ratio,t));due+=need;
    const dt=Math.max(1,Math.round(due/TARGET))*TARGET;due-=dt;t+=dt;
    const next=rule.frame(dt,ratio,range);
    if(next!==null&&next!==ratio){ratio=next;seen.push([+t.toFixed(1),ratio]);}
  }
  return {ratio,seen};
}
const retina=steadyRange(1470,840,2),plain=steadyRange(1920,1080,1);
const card=(fixed,perMegapixel,w=1470,h=840)=>r=>(fixed+perMegapixel*w*h*r*r/1e6)/1000;

test('the range follows the screen: never above it, and no lower than one pixel a point on a dense one',()=>{
  assert.deepEqual([retina.lo,retina.hi],[1,2]);
  assert.ok(retina.start>1.3&&retina.start<1.6);
  assert.equal(plain.hi,1);assert.equal(plain.start,1);assert.equal(plain.lo,.85);
});
test('with room to spare the picture reaches the full density of the screen within some seconds and stays there',()=>{
  const {ratio,seen}=play({seconds:30,range:retina,cost:card(4,1.5)});
  assert.equal(ratio,2);assert.ok(seen.at(-1)[0]<20,JSON.stringify(seen));
});
test('a card that is too slow settles where its frames are on time, and does not keep changing',()=>{
  const cost=card(6,5.5),{ratio,seen}=play({seconds:120,range:retina,cost});
  assert.ok(cost(ratio)<TARGET*1.02,`${ratio}`);assert.ok(ratio>=1.125,`${ratio}`);
  assert.ok(seen.filter(([t])=>t>20).length<=6,JSON.stringify(seen));
});
test('a laptop that gets warm is relieved, and gets its sharpness back once it has cooled',()=>{
  const cool=card(5,2.4),warm=card(8,5.5),rule=createSteady();
  const a=play({seconds:30,range:retina,cost:cool,rule});assert.ok(a.ratio>=1.875,`${a.ratio}`);
  const b=play({seconds:30,range:retina,cost:warm,rule,ratio:a.ratio});assert.ok(b.ratio<1.4,`${b.ratio}`);
  assert.ok(b.seen.length<8,JSON.stringify(b.seen));
  const c=play({seconds:400,range:retina,cost:cool,rule,ratio:b.ratio});assert.ok(c.ratio>=1.875,`${c.ratio}`);
});
test('when the pixels are not what holds the game up, the picture stays sharp',()=>{
  const {ratio,seen}=play({seconds:60,range:retina,cost:()=>.030,ratio:2});
  assert.equal(ratio,2);assert.ok(seen.length<=6,JSON.stringify(seen));
});
test('a screen that only shows every second refresh when a frame is late does not hide that fewer pixels help',()=>{
  const cost=card(6,5.5),rule=createSteady();let ratio=2;
  for(let t=0;t<30;){const dt=Math.ceil(cost(ratio)*60-1e-6)/60,next=rule.frame(dt,ratio,retina);t+=dt;if(next!==null)ratio=next;}
  assert.ok(cost(ratio)<=TARGET,`${ratio}`);
});
test('single hitches change nothing',()=>{
  const rule=createSteady();
  for(let i=0;i<1200;i++){const next=rule.frame(i%90===0?.14:TARGET,2,retina);assert.ok(next===null,`${i} ${next}`);}
});
test('a time measured on the card keeps it from being pushed to its limit',()=>{
  const rule=createSteady();
  for(let i=0;i<900;i++){if(i%4===0)rule.timed(13.5);assert.equal(rule.frame(TARGET,1.5,retina),null);}
});
