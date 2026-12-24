import test from 'node:test';
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { opening, holeByte, TRENCH, PIT } from '../src/render-ground.js';
import { CLOTH } from '../src/cloth-regions.js';

await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
async function points(name){
  const model=(await import(`../assets/models/${name}.js`)).default,out=[],p=[];
  const doc=await io.readBinary(typeof model==='string'?new Uint8Array(Buffer.from(model.replace(/^data:[^,]*,/,''),'base64')):new Uint8Array(model));
  for(const node of doc.getRoot().listNodes()){
    const m=node.getWorldMatrix();
    for(const prim of node.getMesh()?.listPrimitives()||[]){
      const a=prim.getAttribute('POSITION');
      for(let i=0;i<a.getCount();i++){a.getElement(i,p);out.push([0,1,2].map(k=>m[k]*p[0]+m[4+k]*p[1]+m[8+k]*p[2]+m[12+k]));}
    }
  }
  return out;
}
const range=(P,k)=>[Math.min(...P.map(p=>p[k])),Math.max(...P.map(p=>p[k]))];

test('the trench opens the ground, runs on into its neighbours and closes at its ends',()=>{
  const alone=()=>false,east=(x,y)=>x===1&&y===0;
  assert.ok(opening('pitch',alone,.5,.5)>0);
  assert.ok(opening('pitch',alone,.99,.5)<0);assert.ok(opening('pitch',east,.99,.5)>0);assert.ok(opening('pitch',east,.01,.5)<0);
  assert.ok(opening('pitch',east,.9,.5-TRENCH-.02)<0);
  assert.ok(holeByte(.01)>127&&holeByte(-.01)<128);
});

test('the killing pit opens the ground inside its rim only, however ragged the edge',()=>{
  for(const ragged of [0,1]){
    assert.ok(opening('killingpit',()=>false,.5,.5,ragged)>0);
    for(const [x,y] of [[.02,.5],[.5,.98],[.5-PIT,.5-PIT]])assert.ok(opening('killingpit',()=>false,x,y,ragged)<0);
  }
});

test('trench and pit reach below the ground and hardly above it',async()=>{
  for(const name of ['pitch','killingpit']){
    const [low,high]=range(await points(name),1);
    assert.ok(low<-.1,`${name} goes down to ${low}`);assert.ok(high<.2,`${name} stands ${high} high`);
  }
});

test('no stone smoke is left above the bakery oven',async()=>{
  const P=(await points('bakery')).filter(([x,,z])=>Math.hypot(x-.3035,z+.2195)<.09);
  assert.ok(P.length);assert.ok(range(P,1)[1]<.8,`${range(P,1)[1]}`);
});

test('the banner of the minaret moves, the wall behind it does not',async()=>{
  const [r]=CLOTH.kalyan,P=await points('kalyan');
  const inside=P.filter(p=>p.every((v,k)=>v>=r.box[k]-1e-4&&v<=r.box[k+3]+1e-4));
  assert.ok(inside.length>=100&&inside.length<=700,`${inside.length} points`);
});
