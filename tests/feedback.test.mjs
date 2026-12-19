import test from 'node:test';
import assert from 'node:assert/strict';
import { impactRig,pursuit,hitStop,pulse,setFeedback } from '../src/feedback.js';

test('contact holds for one short beat and catches up without altering orders, strike times or archery',()=>{
  const u=Object.freeze({anim:'attack',didT:4,cd:.89}),def={cd:.89};
  assert.equal(hitStop(u,def,4.027,.89-.027),.89);
  assert.equal(hitStop(u,{...def,ranged:true},4.027,.89-.027),.89-.027);
  assert.equal(hitStop(u,def,4.2,.69),.69);
  let prev=1;
  for(let i=0;i<50;i++){
    const t=i*.005,cd=hitStop(u,def,4+t,.89-t);
    assert.ok(cd<=prev+1e-10&&cd>=.89-t-1e-9);prev=cd;
  }
});
test('impact response is distance limited, dissipates and clears on photo or pause',()=>{
  const r=impactRig(),cam={x:49,y:20,dist:5};
  r.event('impact',80,0,cam);assert.deepEqual(r.frame(.01,false,'Strong'),{x:0,y:0});
  r.event('charge',50,21,cam);assert.ok(Math.abs(r.frame(.01,false,'Gentle').x)>0);
  assert.deepEqual(r.frame(1,false,'Strong'),{x:0,y:0});
  r.event('impact',49,20,cam);assert.deepEqual(r.frame(.01,true,'Strong'),{x:0,y:0});
  r.event('impact',49,20,cam);assert.deepEqual(r.frame(.01,false,'Off'),{x:0,y:0});
});
test('haptics are opt in, bounded and degrade gracefully without a motor',()=>{
  const pulses=[],device={vibrate:n=>{pulses.push(n);return true;}};
  try{
    assert.equal(pulse(.66,device),false);
    setFeedback({vibrate:true});assert.equal(pulse(1,{}),false);
    assert.ok(pulse(.66,device));assert.deepEqual(pulses,[51]);
  }finally{setFeedback({vibrate:false});}
});
test('tracking leads a moving formation, tolerates casualties and releases if nobody remains',()=>{
  const q=pursuit(),c={x:14,y:10,dist:8};
  const s={units:new Map([[3,{x:10,y:15}],[7,{x:10,y:17}]])};
  q.toggle();
  for(let i=0;i<60;i++){
    for(const u of s.units.values())u.x+=.035;
    q.update(c,s,[3,7],1/30);
  }
  assert.ok(c.x>12.1&&c.x<12.8&&Math.abs(c.y-16)<.001);
  s.units.delete(3);q.update(c,s,[3,7],.01,false);
  assert.equal(c.y,17);
  s.units.clear();q.update(c,s,[3,7],.01);assert.ok(!q.active);
});
test('smooth zoom keeps the pointed tile under the cursor and clamps at both limits',()=>{
  const q=pursuit(),c={x:14,y:22,dist:8},point={x:18,y:20};
  q.zoom(c,-1,point);
  for(let i=0;i<60;i++){
    q.update(c,null,null,1/60);
    assert.ok(Math.abs((point.x-c.x)/c.dist-.5)<.00001);
    assert.ok(Math.abs((point.y-c.y)/c.dist+.25)<.00001);
  }
  assert.ok(!q.moving&&c.dist<8);
  for(let i=0;i<12;i++)q.zoom(c,4,point);
  q.update(c,null,null,1/60,false);assert.equal(c.dist,80);
  for(let i=0;i<12;i++)q.zoom(c,-4,point);
  q.update(c,null,null,1/60,false);assert.equal(c.dist,3);
});
