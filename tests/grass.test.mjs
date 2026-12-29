import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { meadowNormals } from '../tools/grass.mjs';
import { meadow } from '../src/meadow.js';
import { TERRAIN_LAYERS } from '../src/render-quality.js';
import { MAP_W as W,MAP_H as H,TERRAIN } from '../src/defs.js';
import { PerspectiveCamera } from 'three';

test('every kind of ground is a photographed CC0 surface that repeats without a seam',async()=>{
  const read=path=>readFile(new URL('../'+path,import.meta.url)),plan=JSON.parse(await read('tools/scans/ground.json')),known=JSON.parse(await read('tools/scans/ground-sources.json'));
  assert.deepEqual(Object.keys(plan).sort(),[...TERRAIN_LAYERS].sort());
  for(const f of Object.values(known)){assert.match(f.sha256,/^[0-9a-f]{64}$/);assert.match(f.url,/^https:\/\/(dl\.polyhaven\.org|ambientcg\.com)\//);}
  for(const [name,{scan,size}] of Object.entries(plan)){
    const info=JSON.parse(await read(`assets/materials/${name}.json`)),id=scan.split(':')[1];
    assert.equal(info.license,'CC0');assert.ok(info.credit.endsWith(id));assert.ok(Object.keys(known).some(k=>k.startsWith(id+'/')),name);
    const full=await sharp(await read(`assets/materials/${name}.webp`)).metadata();assert.deepEqual([full.width,full.height],[size,size]);
    const slope=await sharp(await read(`assets/materials/${name}-surface.webp`)).metadata();assert.deepEqual([slope.width,slope.channels],[512,4]);
    const {data:b,info:{width:n}}=await sharp(await read(`assets/materials/${name}-small.webp`)).raw().toBuffer({resolveWithObject:true});
    for(const axis of [0,1]){
      let edges=0,all=0;
      for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<3;k++){
        const left=(i+n-1)%n,diff=Math.abs(b[(axis?i*n+j:j*n+i)*3+k]-b[(axis?left*n+j:j*n+left)*3+k]);
        all+=diff;if(!i)edges+=diff;
      }
      assert.ok(edges*n/all<1.6,`${name} shows a seam (${(edges*n/all).toFixed(2)})`);
    }
  }
});
test('clover slope, roughness and cavity data wrap with the blades',()=>{
  const src=Buffer.alloc(64*3,80);
  const flat=meadowNormals(src,8);
  assert.deepEqual([...flat.subarray(0,4)],[128,128,215,249]);
  src.set([71,153,23],7*3);
  const patch=meadowNormals(src,8);
  assert.ok(patch[0]>128&&patch[6*4]<128);
  assert.ok(patch[7*4+2]<215);assert.ok(patch[3]<249);
});
test('flower clusters stay off roads and water and cull outside the camera footprint',()=>{
  class Batch{
    begin(){this.points=[];}
    next(){return this.points.length;}
    put(i,x,y,z){this.points.push([x,z]);}
    end(){}
  }
  const plants=meadow(null,Batch,{}),camera=new PerspectiveCamera(36,1.5,.1,175);
  const map={terrain:new Uint8Array(W*H).fill(TERRAIN.FERTILE),occ:new Int32Array(W*H)};
  for(let i=0;i<map.terrain.length;i++){
    if(i%3===0)map.terrain[i]=TERRAIN.WATER;
    if(i%5===0)map.occ[i]=4;
  }
  plants.paint({map});
  function view(h,show){
    camera.position.set(45,h,57);camera.lookAt(45,0,57);camera.updateMatrixWorld();
    plants.frame(camera,1,show);
    return plants.groups.flatMap(g=>g.points);
  }
  const visible=view(6,true);
  assert.ok(visible.length>1&&visible.length<45);
  for(const [x,z] of visible){
    const i=Math.floor(z)*W+Math.floor(x);
    assert.ok(!map.occ[i]&&map.terrain[i]===TERRAIN.FERTILE);
  }
  assert.equal(view(35,true).length,0);
  assert.equal(view(6,false).length,0);
  assert.deepEqual(view(6,true),visible);
});
