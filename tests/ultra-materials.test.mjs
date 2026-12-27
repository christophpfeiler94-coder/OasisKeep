import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { read } from 'ktx-parse';
import { LAYERS, civicClass, ultraMaterials } from '../src/ultra/materials.js';
import { civicNames } from '../src/civic-names.js';
const dir=new URL('../assets/ultra/materials/',import.meta.url);

test('every scan is there, alike in size, with all its mipmaps, and has its source on record',()=>{
  const sources=readFileSync(new URL('SOURCES.md',dir),'utf8');
  for(const n of LAYERS){
    const k=read(readFileSync(new URL(n+'.ktx2',dir)));
    assert.deepEqual([k.pixelWidth,k.pixelHeight,k.levels.length],[1024,1024,11],n);
    assert.match(sources,new RegExp('`'+n+'\\.ktx2` \\| \\[.+\\]\\(https://(polyhaven\\.com/a/|ambientcg\\.com/)'));
  }
  const files=readdirSync(dir).filter(f=>f.endsWith('.ktx2'));
  assert.equal(files.length,LAYERS.length);
  assert.ok(files.reduce((a,f)=>a+statSync(new URL(f,dir)).size,0)<30e6);
});
test('stone, plaster and wood are told apart; tile, metal, cloth and water are left alone',()=>{
  for(const [n,k] of Object.entries({masonry:'stone',limestone:'stone',stucco:'plaster',clay:'plaster',boards:'wood',oldwood:'wood'}))assert.equal(civicClass(n).kind,k);
  for(const n of ['turquoise','lapis','dome_tile','mosaic','gold','brass','iron','banner','carpet','kilim','awning','water','glass','fish','hot_iron','foliage'])assert.equal(civicClass(n),null,n);
  const known=civicNames.filter(civicClass);assert.ok(known.length>25);
});
test('files that never come, or come after Ultra was left, change nothing',async()=>{
  const warn=console.warn;console.warn=()=>{};
  const lost=ultraMaterials({loadTexture:()=>Promise.reject(Error('gone'))});await lost.ready;assert.equal(lost.loaded,false);lost.dispose();
  console.warn=warn;
  let freed=0;const t=()=>({format:1,type:1,mipmaps:[{width:4,height:4,data:new Uint8Array(16)}],dispose(){freed++;}});
  const late=ultraMaterials({loadTexture:async()=>t()});late.dispose();await late.ready;
  assert.equal(late.loaded,false);assert.equal(freed,LAYERS.length);
  const kept=ultraMaterials({loadTexture:async()=>t()});await kept.ready;assert.equal(kept.loaded,true);kept.dispose();assert.equal(kept.loaded,false);
});
