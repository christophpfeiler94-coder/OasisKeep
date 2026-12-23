import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { civicLayers,civicPbr,readPack } from '../src/civic-materials.js';
import { readSheet } from '../src/material-sheets.js';

const file=name=>readFile(new URL('../'+name,import.meta.url));
test('every shared building material has its colour, relief and preview layer',async()=>{
  const names=Object.keys(JSON.parse(await file('tools/civic/layers.json')));
  assert.equal(names.length,civicLayers);
  const spec=JSON.parse(await file('tools/civic/layers.json'));
  assert.deepEqual(names.filter(n=>spec[n][2]==='pbr'),names.slice(-civicPbr));
  for(const [name,size,layers] of [['colour',1024,civicLayers],['normal',512,civicLayers+civicPbr]]){ // a roughness sheet for each of the full sets follows the normals
    const b=await file('assets/materials/civic-'+name+'.bin'),pack=readPack(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
    assert.equal(pack.layers,layers);assert.equal(pack.size,size);assert.equal(pack.files.length,layers);
    for(const f of pack.files){
      const head=new DataView(f);
      assert.equal(head.getUint32(0,false),0xAB4B5458);                              // each is a whole KTX2 file
      assert.deepEqual([head.getUint32(20,true),head.getUint32(24,true)],[size,size]);
    }
  }
  const {width,height}=await sharp(await file('assets/materials/civic-small.webp')).metadata();
  assert.deepEqual([width,height],[6*128,Math.ceil(civicLayers/6)*128]);
});
test('a material sheet may end in a part-filled row',()=>{
  const ctx={drawImage(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(4*w*h)})},canvas={getContext:()=>ctx};
  assert.equal(readSheet({width:12,height:4},canvas,{n:2,count:11,columns:6,planar:false}).length,4*4*11);
  assert.throws(()=>readSheet({width:12,height:2},canvas,{n:2,count:11,columns:6,planar:false}));
});
