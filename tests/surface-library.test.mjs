import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { finishes,layers,surfacePixels } from '../src/surface-library.js';

test('packed material layers decode at both distances with independent luminance and normal channels',async()=>{
  assert.equal(new Set(Object.values(finishes)).size,layers);
  for(const [suffix,side] of [['-small',128],['',512]]){
    const sheet=await readFile(new URL('../assets/materials/workshop'+suffix+'.webp',import.meta.url));
    const {info,data}=await sharp(sheet).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const {bytes,n}=surfacePixels(info.width,info.height,data);
    assert.equal(n,side);assert.equal(bytes.length,n*n*layers*4);
    for(const [material,id] of Object.entries(finishes)){
      const means=[0,0,0,0],variation=[0,0,0,0];
      const offset=4*n*n*id;
      for(let j=offset;j<offset+4*n*n;j++){
        means[j%4]+=bytes[j];variation[j%4]+=bytes[j]**2;
      }
      for(let c=0;c<4;c++){
        const mean=means[c]/(n*n),std=Math.sqrt(Math.max(0,variation[c]/(n*n)-mean*mean));
        if(c===1||c===2)assert.ok(Math.abs(mean-127.5)<14,material+' normal '+mean);
        if(!c)assert.ok(std>3&&mean>61&&mean<200,material+' tint '+mean);
        if(c===3)assert.ok(mean>28&&mean<254,material+' roughness '+mean);
      }
      const one=surfacePixels(n*4,n,data.subarray(offset*4,(offset+4*n*n)*4));
      assert.ok(Buffer.from(one.bytes).equals(bytes.subarray(offset,offset+4*n*n)));
    }
  }
});
test('incomplete and mis-sized surface panels are rejected',()=>{
  assert.throws(()=>surfacePixels(512,128,new Uint8Array(10)),/dimensions/);
  assert.throws(()=>surfacePixels(16,16,new Uint8Array(1024)),/dimensions/);
});
