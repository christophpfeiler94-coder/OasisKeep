import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dropTop } from '../tools/ultra/halve-units.mjs';
registerHooks({resolve:(name,context,next)=>next(name==='three'?'three/webgpu':name,context)});
const T=await import('three/webgpu'),{clothSpan,unitSurface,dress,UNIT_KINDS}=await import('../src/figure-surface.js');
const size=n=>statSync(new URL('../assets/'+n,import.meta.url)).size;

const square=(side,width,tag)=>{const g=new T.PlaneGeometry(side,side),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*width,uv.getY(i)*width);
  if(tag!==undefined)g.setAttribute('_wcol',new T.BufferAttribute(new Float32Array(16).fill(tag),4));return g;};
test('the span of the cloth follows the size of the body on its paint, and not what he carries',()=>{
  assert.ok(Math.abs(clothSpan(square(.5,.5))-2.82)<1e-3);assert.ok(Math.abs(clothSpan(square(.5,.25))-5.64)<1e-3);
  assert.equal(clothSpan(square(.5,.5,1)),0);
});
test('the figures dressed in High have their maps, and these stay small',()=>{
  for(const k of UNIT_KINDS){assert.ok(size(`units/${k}.ktx2`)>3e5,k);assert.ok(size(`units/${k}.ktx2`)<1.45e6,k);assert.ok(size(`ultra/units/${k}-mask.ktx2`)>1e5,k);}
  assert.ok(size('materials/cloth-surface.webp')<9e5);
});
test('both sides are dressed, a second set of frames shares the suit, and the maps are put in when they arrive',async()=>{
  const map=new T.DataTexture(new Uint8Array(4),1,1),mat=[0,1].map(()=>new T.MeshLambertNodeMaterial({map}));mat[1].userData.team=true;
  const um={mat,frames:{idle:square(.5,.5)}},asked=[],load=async u=>{asked.push(u);return new T.DataTexture(new Uint8Array(4),1,1);};
  const warn=console.warn;console.warn=()=>{};                // no fetch of the threads here
  try{
    const a=dress('slave',um,load),b=dress('slave@torch',um,load);
    assert.equal(a.length,2);assert.ok(a.every(m=>m.isMeshStandardNodeMaterial));assert.deepEqual(a,b);assert.equal(asked.length,2);
    await new Promise(r=>setTimeout(r,20));
  }finally{console.warn=warn;}
  assert.equal(dress('ram',um,load)[0],mat[0]);
});
test('a beast is covered without cloth',()=>{assert.ok(unitSurface(new T.MeshLambertNodeMaterial(),null,null,false,0).isMeshStandardNodeMaterial);});
test('a halved map is the same map without its largest copy',()=>{
  const at=n=>readFileSync(new URL('../assets/'+n,import.meta.url)),big=at('ultra/units/dervish.ktx2'),small=at('units/dervish.ktx2'),level=(b,i)=>{const o=80+i*24,[p,n]=[0,8].map(k=>Number(b.readBigUInt64LE(o+k)));return b.subarray(p,p+n);};
  assert.ok(dropTop(big).equals(small));assert.deepEqual([small.readUInt32LE(20),small.readUInt32LE(40)],[1024,big.readUInt32LE(40)-1]);
  for(let i=0;i<small.readUInt32LE(40);i++)assert.ok(level(small,i).equals(level(big,i+1)));
});
