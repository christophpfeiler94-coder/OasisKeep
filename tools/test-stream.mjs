// Real model downloads, transcoding, UV repair, LOD workers and instancing.
// The animation clock stays stopped so server measurements don't include the
// speed of Chromium's software rasterizer. --full also decodes every building.
import assert from 'node:assert/strict';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const game=await hostGame({port:0}), b=await browser();
const ctx=await b.newContext(), warnings=[];
const wrapped=process.argv.includes('--wrapped'), full=process.argv.includes('--full');
try{
  if(wrapped)await ctx.route(game.url+'/',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replace('<meta name="oasis-binary-models" content="1">','')});
  });
  await ctx.addInitScript(()=>performance.setResourceTimingBufferSize(2048));
  ctx.on('console',e=>{if(e.type()==='warning'&&/failed|unavailable|missing/i.test(e.text()))warnings.push(e.text().slice(0,200));});
  const {page,errors}=await testPage(ctx,game.url,{fast:false});
  await page.evaluate(async()=>{window.A=await import('./src/render-assets.js');});
  const stats=()=>page.evaluate(()=>{
    const assets=performance.getEntriesByType('resource').filter(a=>a.name.includes('/assets/models/'));
    return {elapsedMs:Math.round(performance.now()),requests:assets.length,
      bytes:assets.reduce((n,v)=>n+v.encodedBodySize,0),native:assets.filter(v=>v.name.endsWith('.glb')).length,
      buildings:A.modelStats().ready.length,units:A.modelStats().units.length};
  });
  const wait=fn=>page.waitForFunction(fn,null,{timeout:180000});
  await wait(()=>A.modelsReady()&&A.getModel('keep')?.lods&&A.LOD_STATS.dervish&&A.LOD_STATS.catapult);
  const start=await stats();
  console.log(wrapped?'Static':'Native',start);
  assert.equal(start.buildings,6);
  assert.ok(wrapped?start.native===0:start.native>30);
  assert.ok(start.bytes<(wrapped?71e6:54e6));
  await page.evaluate(()=>{
    app.setMode({kind:'build',type:'university'});
    for(let i=0;i<20;i++)app.R.wantModel('university');
    app.R.wantModel('arkkeep');
    app.R.wantModel('mausoleum');
  });
  await wait(()=>A.getModel('university')?.lods&&A.getModel('arkkeep')&&A.getModel('mausoleum'));
  const selected=await stats();
  assert.equal(selected.requests-start.requests,3);
  assert.equal(selected.buildings,9);
  console.log('Selected buildings',selected);
  if(full){
    await page.evaluate(()=>A.preloadBuildings());
    await wait(()=>{
      const stats=A.modelStats();
      return !stats.loading.length&&!stats.pending.length&&stats.ready.every(type=>{
        const m=A.getModel(type);
        return !m.geo.attributes.uv||m.geo.index.count<=24000||m.lods;
      });
    });
    const final=await stats();
    assert.equal(final.buildings,46);
    console.log('Complete set and one dynastic landmark',final);
    const roof=await page.evaluate(async()=>{
      const [deck,walls,stand,rings,globe]=A.getModel('observatory').parts;
      const [cloth]=A.getModel('chaikhana').parts;
      await deck.ready;
      const preview=deck.resolution();
      await A.finishBuildings(new Map([[0,{b:{type:'observatory'}}],[1,{b:{type:'ulughbeg'}}]]));
      const [other]=A.getModel('ulughbeg').parts;
      return {survey:deck.survey,preview,full:deck.resolution(),shared:deck.refine()===other.refine(),
        replaced:stand.replaced,moving:[rings.motion,globe.motion],
        wallLayers:walls.lods.length,clothLayers:cloth.lods.length};
    });
    assert.deepEqual(roof,{survey:{fan:51,overhang:4},preview:1024,full:4096,shared:true,
      replaced:[2868,1031,276,1190,924],moving:['sidereal','sidereal'],wallLayers:3,clothLayers:3});
    console.log('Fitted roofs',roof);
  }
  assert.deepEqual(await page.evaluate(()=>A.modelStats().failed),[]);
  assert.deepEqual(warnings,[]);
  assert.deepEqual(errors,[]);
}finally{
  await b.close();await game.close();
}
