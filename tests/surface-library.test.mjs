import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { finishes,layers,surfacePixels,inlayPixels } from '../src/surface-library.js';
import { chart } from '../tools/faience.mjs';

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
      const strip=Buffer.alloc(16*n*n);
      for(let y=0;y<n;y++){
        const start=4*((y+(id>>1)*n)*info.width+(id%2)*4*n);
        data.copy(strip,y*16*n,start,start+16*n);
      }
      const one=surfacePixels(n*4,n,strip);
      assert.ok(Buffer.from(one.bytes).equals(bytes.subarray(offset,offset+4*n*n)));
    }
  }
});
test('incomplete and mis-sized surface panels are rejected',()=>{
  assert.throws(()=>surfacePixels(512,128,new Uint8Array(10)),/dimensions/);
  assert.throws(()=>surfacePixels(16,16,new Uint8Array(1024)),/dimensions/);
  assert.throws(()=>inlayPixels(2048,512,new Uint8Array(512)),/dimensions/);
});

test('grout, silk and metal inlay match the orientation of the coloured charts at both resolutions',async()=>{
  for(const [suffix,side] of [['-small',512],['',2048]]){
    const sheet=await readFile(new URL('../assets/materials/faience-surface'+suffix+'.webp',import.meta.url));
    const {info,data}=await sharp(sheet).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const packed=inlayPixels(info.width,info.height,data);
    assert.equal(packed.length,4*side*side);
    for(const [name,rect] of Object.entries(chart)){
      const [x0,y0,w,h]=rect.map(z=>z*side/4096);
      let n=0,rough=0,metal=0,tilt=0;
      for(let y=y0+1;y<y0+h-1;y++)for(let x=x0+1;x<x0+w-1;x++){
        const i=((side-y-1)*side+x)*4;
        rough+=packed[i+3];metal+=packed[i+2];
        tilt+=Math.abs(packed[i]-128)+Math.abs(packed[i+1]-128);
        n++;
      }
      assert.ok(tilt/n>1,name+' tilt '+tilt/n);
      if(name==='rug'||name==='banner'){
        assert.ok(rough/n>170);assert.ok(metal/n<1);
      }
      if(name==='door'||name==='gate')assert.ok(metal/n>5,name+' gold '+metal/n);
      if(name==='dome')assert.ok(rough/n<135);
    }
  }
});

test('mapped inlay and team colours keep distinct IDs when the surface library grows',async()=>{
  const {finish,panel}=await import('../tools/meshcraft.mjs');
  const ids=Object.keys(finishes).map(key=>finish(0xffffff,key).id);
  const inlay=panel(chart.rug).id;
  assert.equal(inlay,16);
  assert.deepEqual(ids.slice(0,16),Array.from({length:16},(_,i)=>i));
  assert.equal(new Set([...ids,inlay]).size,ids.length+1);
  assert.ok(ids.every((id,i)=>id<32&&(id>=inlay?id-1:id)===i));
  assert.throws(()=>finish(0,'invalid'));
  assert.throws(()=>finish(0,32));
});
