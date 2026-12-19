import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { meadowNormals } from '../tools/grass.mjs';
import { meadow } from '../src/meadow.js';
import { MAP_W as W,MAP_H as H,TERRAIN } from '../src/defs.js';
import { PerspectiveCamera } from 'three';

test('close grass is losslessly packed from the complete ref_grass.jpg tile',async()=>{
  const read=path=>readFile(new URL('../'+path,import.meta.url));
  const tile=await read('tools/sources/clover/ref_grass.jpg');
  const metadata=JSON.parse(await read('assets/materials/grass.json'));
  assert.equal(metadata.source,'ref_grass.jpg');assert.equal(metadata.lossless,true);
  assert.equal(createHash('sha256').update(tile).digest('hex'),metadata.sha256);
  const a=await sharp(tile).raw().toBuffer(),b=await sharp(await read('assets/materials/grass.webp')).raw().toBuffer();
  assert.equal(a.length,512*512*3);assert.ok(a.equals(b));
  // Seam gradients should be comparable to the ones inside the photograph.
  const n=metadata.size;
  for(const axis of [0,1]){
    let edges=0,all=0;
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<3;k++){
      const left=(i+n-1)%n;
      const diff=Math.abs(b[(axis?i*n+j:j*n+i)*3+k]-b[(axis?left*n+j:j*n+left)*3+k]);
      all+=diff;if(!i)edges+=diff;
    }
    assert.ok(edges*n/all<1.12);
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
