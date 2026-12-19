import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, RESEARCH, UNITS } from '../src/defs.js';
import { SLAVE } from '../assets/models/slave.js';
import troops from '../assets/icons/army.js';
import buildings from '../assets/icons/buildings.js';
import research from '../assets/icons/research.js';
import { INFRASTRUCTURE, STUDIES } from '../assets/icons/civic.js';
import { scaleFor } from '../src/ui-scale.js';

test('spade is a separate connected piece and digging poses have no stretched edges',()=>{
  const read=(s,T)=>new T(Uint8Array.from(Buffer.from(s,'base64')).buffer);
  const triangles=read(SLAVE.i,Uint16Array),n=Buffer.from(SLAVE.c,'base64').length/3;
  const near=Array.from({length:n},()=>new Set()), seams=new Map();
  for(let i=0;i<triangles.length;i+=3)for(let k=0;k<3;k++){
    const u=triangles[i+k],v=triangles[i+(k+1)%3];
    assert.ok(u<n && v<n && u!==v);
    near[u].add(v);near[v].add(u);
    const edge=Math.min(u,v)*n+Math.max(u,v);
    seams.set(edge,(seams.get(edge)||0)+(u>v?1:-1));
  }
  assert.ok([...seams.values()].every(balance=>balance===0),'all seams are closed and consistently wound');
  const done=new Set(),sizes=[];
  for(let i=0;i<n;i++)if(!done.has(i)){
    const q=[i];done.add(i);
    for(const a of q) for (const b of near[a])if(!done.has(b)){q.push(b);done.add(b);}
    sizes.push(q.length);
  }
  assert.equal(sizes.length,2);
  assert.ok(Math.min(...sizes)>300);
  for(const [name,frame] of Object.entries(SLAVE.frames)){
    const p=read(frame,Int16Array);
    assert.equal(p.length,3*n);
    for(let i=0;i<n;i++)for(const j of near[i])if(i<j){
      const size=Math.hypot(...[0,1,2].map(d=>p[3*i+d]-p[3*j+d]));
      assert.ok(size<.105*SLAVE.q,name);
    }
  }
});
test('all troop, infrastructure and technology buttons have distinct ready-to-display artwork',()=>{
  assert.equal(new Set(Object.values(troops)).size,Object.keys(UNITS).length);
  for(const k in UNITS){
    assert.ok(troops[k]?.startsWith('data:image/webp;base64,'),k);
    const data=Buffer.from(troops[k].split(',')[1],'base64');
    assert.equal(data.subarray(8,16).toString(),'WEBPVP8X',k);
    assert.ok(data.readUIntLE(24,3)+1>=240 && data.readUIntLE(27,3)+1>=320,k);
    assert.ok(data[20]&16,k+' has transparency');
  }
  for(const k in BUILDINGS)assert.ok(buildings[k]||INFRASTRUCTURE[k]||k==='trebuchet',k);
  for(const k in RESEARCH)assert.ok(research[k]||STUDIES[k],k);
});
test('interface scaling is independent of render resolution and bounded on small windows',()=>{
  assert.equal(scaleFor(3840,2160),2);
  assert.equal(scaleFor(1152,784),1);
  assert.equal(scaleFor(3840,2160,125),1.25);
  assert.ok(scaleFor(920,675,200)<1.1);
  assert.ok(scaleFor(360,650)>=.74);
});
