import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assetList } from '../tools/asset-list.mjs';
import { hostGame } from '../tools/serve.mjs';
import { byBrowser, isUltra } from '../src/asset-shelf.js';
import { filled, fileShare } from '../src/loading.js';

test('the local server lists every file the loading screen fetches, and serves each under that name',async t=>{
  const game=await hostGame({port:0});t.after(()=>game.close());
  const {exact,files}=await (await fetch(game.url+'/assets/manifest.json')).json();
  assert.equal(exact,false);
  const names=files.map(f=>f[0]);
  assert.equal(new Set(names).size,names.length);
  for(const name of ['models/keep.glb','models/grove.bin','models/instruments.js','units/peasant.ktx2','ultra/units/peasant.ktx2','video/hero-intro.webm'])assert.ok(names.includes(name),name);
  for(const name of ['models/keep.js','models/ramlak.glb','terrain/terrain.js'])assert.ok(!names.includes(name),name);
  for(const [name,size] of files.filter((_,i)=>i%40===0)){
    const r=await fetch(game.url+'/assets/'+name,{method:'HEAD'});
    assert.equal(r.status,200,name);assert.ok(Math.abs(+r.headers.get('Content-Length')-size)<4,name);
  }
});
test('checksums follow the content',async()=>{
  const at=fileURLToPath(new URL('../assets/units/',import.meta.url));assert.ok(existsSync(at));
  const {exact,files}=await assetList(at,true);
  assert.ok(exact&&files.every(([,size,sum])=>size>0&&/^[0-9a-f]{16}$/.test(sum)));
  assert.equal(new Set(files.map(f=>f[2])).size,files.length);
});
test('High leaves out what only Ultra draws, but not the masks it shares',()=>{
  assert.ok(isUltra('ultra/units/archer.ktx2')&&isUltra('ultra/stones/colour.ktx2'));
  assert.ok(!isUltra('ultra/units/archer-mask.ktx2')&&!isUltra('units/archer.ktx2'));
  assert.ok(byBrowser('ui/title.webp')&&byBrowser('models/arcade.js')&&!byBrowser('materials/sand.webp'));
});
test('the bar ends full, and leaves the setting up its room',()=>{
  assert.equal(fileShare(0,400),0);assert.equal(filled(1,1,fileShare(400,400)),1);assert.equal(filled(1,1,0),1);
  assert.ok(filled(1,0,fileShare(400,400))<.95&&filled(0,0,.9)===0);
});
