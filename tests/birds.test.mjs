// The birds in the air: an even path, a heading that follows it, wings that never jump, and models that carry every pose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { flock, pair, flyAt } from '../src/birds.js';

const each=f=>{flock.forEach((_,i)=>f('dove',i));pair.forEach((_,i)=>f('eagle',i));};
const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));

test('birds fly on without a jump, beak first, and lean into the turn',()=>{
  const speed={dove:[1.5,6],eagle:[1,3.6]};
  each((kind,i)=>{
    let last=null;
    for(let t=0;t<240;t+=1/30){
      const p={...flyAt({},{},kind,i,t)};
      for(const k in p)assert.ok(Number.isFinite(p[k]),k);
      if(last){
        const dx=p.dx-last.dx,dz=p.dz-last.dz,v=Math.hypot(dx,dz)*30;
        assert.ok(v>speed[kind][0]&&v<speed[kind][1],`${kind} ${i} at ${v.toFixed(2)}`);
        assert.ok(turn(Math.atan2(dz,dx),p.dir)<.06,'beak first');
        assert.ok(turn(p.dir,last.dir)<.12&&Math.abs(p.roll-last.roll)<.05);
      }
      assert.ok(Math.abs(p.roll)<1&&Math.abs(p.climb)<.45);
      assert.ok(p.roll>-.15,'they circle one way and lean inwards');
      assert.ok(kind==='dove'?p.y>4.4&&p.y<6.3:p.y>7.6&&p.y<9.9,kind+' '+p.y);
      last=p;
    }
  });
});

test('doves of one flock keep apart',()=>{
  for(let t=0;t<120;t+=.1){
    const all=flock.map((_,i)=>({...flyAt({},{},'dove',i,t)}));
    for(let i=0;i<all.length;i++)for(let j=0;j<i;j++)
      assert.ok(Math.hypot(all[i].dx-all[j].dx,all[i].y-all[j].y,all[i].dz-all[j].dz)>.3,`${i} and ${j} at ${t.toFixed(1)}`);
  }
});

test('wings run from pose to pose, doves beat them often and eagles seldom',()=>{
  const beating={dove:0,eagle:0},seen={dove:0,eagle:0};
  each((kind,i)=>{
    let last=null;
    for(let t=0;t<120;t+=.004){
      const k={};flyAt({},k,kind,i,t);seen[kind]++;
      assert.ok(k.mix>=0&&k.mix<=1);
      if(/flap/.test(k.from+k.to))beating[kind]++;
      // how much of each pose is in the picture may change only a little from one moment to the next
      const now={[k.from]:1-k.mix};now[k.to]=(now[k.to]||0)+k.mix;
      if(last)for(const n of new Set([...Object.keys(now),...Object.keys(last)]))assert.ok(Math.abs((now[n]||0)-(last[n]||0))<.2,`${kind} ${n} at ${t.toFixed(3)}`);
      last=now;
    }
  });
  assert.ok(beating.dove/seen.dove>.45&&beating.dove/seen.dove<.8);
  assert.ok(beating.eagle/seen.eagle<.25&&beating.eagle>0);
});
