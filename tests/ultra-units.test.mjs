import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { WIDE, weightSheet, living } from '../src/ultra/motion.js';
import { surfaceKind, ultraUnits } from '../src/ultra/units.js';
const dir=new URL('../assets/ultra/units/',import.meta.url),file=n=>readFileSync(new URL(n,dir));
const files=readdirSync(dir),moving=files.filter(f=>f.endsWith('-motion.bin'));

test('every figure with its own surface has weights for its motion, and they stay small',()=>{
  for(const f of files.filter(f=>f.endsWith('.ktx2')&&!f.endsWith('-mask.ktx2')))assert.ok(moving.includes(f.replace('.ktx2','-motion.bin')),f);
  assert.ok(files.filter(f=>f.endsWith('.bin')).reduce((a,f)=>a+statSync(new URL(f,dir)).size,0)<2e6);
});
test('the weights are used somewhere, and most of a figure keeps still',()=>{
  for(const f of moving){
    const b=file(f);assert.equal(b.length%4,0,f);
    let cloth=0,still=0;for(let i=0;i<b.length;i+=4){if(b[i]!==128)cloth++;if(b[i]===128&&!b[i+1]&&!b[i+2])still++;}
    assert.ok(cloth>0,f+' has nothing that moves');assert.ok(still>b.length/4*.1,f+' has nothing that keeps still');
  }
});
test('corners behind the measured ones, such as a tool in the hand, stand still',()=>{
  const t=weightSheet(new Uint8Array([1,2,3,4]),WIDE+5),d=t.image.data;
  assert.deepEqual([t.image.width,t.image.height],[WIDE,2]);
  assert.deepEqual([...d.slice(0,8)],[1,2,3,4,128,0,0,0]);assert.deepEqual([...d.slice(-4)],[128,0,0,0]);
});
test('the slave with the torch wears the surface of the same man',()=>{
  assert.equal(surfaceKind('slave@torch'),'slave');assert.equal(surfaceKind('slave'),'slave');
});
test('the motion can be built for man and beast',()=>{
  const t=weightSheet(new Uint8Array(4),1);for(const k of ['swordsman','warelephant','camelknight'])assert.ok(living(k,t).isNode);
});
test('maps that arrive after Ultra was left are thrown away again',async()=>{
  const real=globalThis.fetch;globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});
  try{
    let made=0,gone=0;const loadTexture=async()=>{made++;return {dispose(){gone++;}};};
    const position={count:2,getX:()=>0,getY:()=>0,getZ:()=>0};
    const u=ultraUnits({scene:{},Inst:class{},model:()=>({frames:{idle:{attributes:{position}}}}),loadTexture,poses:{}});
    assert.equal(u.pick('archer','idle',0,false),null);u.dispose();
    await new Promise(r=>setTimeout(r,20));assert.equal(made,2);assert.equal(gone,2);
  }finally{globalThis.fetch=real;}
});
