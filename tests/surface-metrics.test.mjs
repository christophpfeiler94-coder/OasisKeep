import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { surfaceMetrics } from '../tools/surface-metrics.mjs';

function triangle(uv=[0,0,1,0,0,1]){
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

test('texel density follows world scale, rectangular maps and mirrored charts',()=>{
  const g=triangle([0,0,0,1,1,0]);
  const m=surfaceMetrics(g,1024,256);
  assert.equal(m.median,512);
  assert.equal(m.mapped,100);
  assert.equal(m.stretched,0);
  assert.equal(m.reversed,0);
  g.rotateX(.71).rotateZ(.285).scale(2,2,2);
  assert.equal(surfaceMetrics(g,1024,256).median,256);
  g.setIndex([1,0,2]);
  assert.equal(surfaceMetrics(g,1024,256).reversed,100);
});

test('directional stretching, collapsed charts and painted areas stay distinct',()=>{
  const g=triangle([0,0,1,0,1,.05]);
  const m=surfaceMetrics(g,2048);
  assert.equal(m.stretched,100);
  assert.equal(m.flat,0);
  assert.equal(m.sparse,100);
  g.attributes.uv.setY(2,0);
  const c=surfaceMetrics(g,2048);
  assert.equal(c.flat,100);
  assert.equal(c.stretched,0);
  g.setAttribute('_wcol',new Float32BufferAttribute(new Float32Array(12).fill(1),4));
  assert.equal(surfaceMetrics(g,2048).mapped,0);
});

test('larger faces contribute more than small faces regardless of tessellation',()=>{
  const g=triangle();
  g.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,1,0,-3,0,0],3));
  g.setAttribute('uv',new Float32BufferAttribute([0,0,1,0,0,1,0,0],2));
  g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
  const m=surfaceMetrics(g,512);
  assert.equal(m.flat,75);
  assert.equal(m.low,0);
  assert.equal(m.high,512);
  assert.equal(m.invalid,0);
});

test('audit rejects out-of-range indices and non-finite draw data',()=>{
  for(const name of ['position','uv','normal']){
    const g=triangle();
    g.attributes[name].setX(1,NaN);
    assert.ok(surfaceMetrics(g,512).invalid>0,name);
  }
  const g=triangle().setIndex([0,1,3]);
  assert.ok(surfaceMetrics(g,512).invalid>0);
});

import { MeshoptSimplifier } from 'meshoptimizer';
import { PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { textureSeams, simplifyIndex } from '../src/lod-index.js';

test('UV discontinuities protect all duplicates without freezing hard normals',()=>{
  const flags=textureSeams([0,0,2,2,0],[0,0,0,0,1,1,1,1,.1,.56]);
  assert.deepEqual([...flags],[2,2,0,0,2]);
});

test('simplified triangles remain in their own islands on a strip of unwelded boards',async()=>{
  await MeshoptSimplifier.ready;
  const boards=[];
  for(let i=0;i<20;i++){
    const g=new PlaneGeometry(.125,1,2,5).translate(i*.125,0,0);
    const uv=g.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*.04+(i%2?.72:.1),uv.getY(k)*.32);
    boards.push(g);
  }
  const whole=mergeGeometries(boards);
  const simplified=simplifyIndex(MeshoptSimplifier,whole,.11,.015,18);
  assert.ok(simplified&&simplified.length<whole.index.count*.5);
  whole.setIndex(Array.from(simplified));
  assert.equal(surfaceMetrics(whole,2048).stretched,0);
  assert.equal(surfaceMetrics(whole,2048).flat,0);
});
