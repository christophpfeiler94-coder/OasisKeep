// Real model downloads, transcoding, UV repair, LOD workers and instancing.
// The animation clock stays stopped so server measurements don't include the
// speed of Chromium's software rasterizer. --full also decodes every building.
import assert from 'node:assert/strict';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const game=await hostGame({port:0}), b=await browser();
const ctx=await b.newContext(), warnings=[],fallback=[];
const wrapped=process.argv.includes('--wrapped'), full=process.argv.includes('--full');
try{
  if(wrapped)await ctx.route(game.url+'/',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replace('<meta name="oasis-binary-models" content="1">','')});
  });
  if(wrapped)await ctx.route(/\/assets\/models\/(grove|workshop|madrasa|engines|forge)\.bin$/,route=>route.fulfill({
    contentType:'application/octet-stream',body:'incomplete'
  }));
  if(wrapped)await ctx.route('**/assets/materials/joinery-surface.webp',route=>route.fulfill({
    contentType:'image/webp',body:'truncated relief'
  }));
  await ctx.addInitScript(()=>performance.setResourceTimingBufferSize(2048));
  ctx.on('console',e=>{
    if(e.type()!=='warning')return;
    if(/^Using the original (trees|workshop props|madrasa|siege engines|equipment)\b/.test(e.text()))fallback.push(e.text());
    else if(/failed|unavailable|missing/i.test(e.text()))warnings.push(e.text().slice(0,200));
  });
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
  const nativeBodies=await page.evaluate(()=>performance.getEntriesByType('resource')
    .filter(e=>e.name.endsWith('.glb')).map(e=>e.name.split('/').pop()));
  if(wrapped)assert.equal(start.native,0);
  else for(const file of ['keep','peasant','archer'])assert.ok(nativeBodies.includes(file+'.glb'),file);
  assert.ok(start.bytes<(wrapped?71e6:54e6));
  const treeStatus=()=>page.evaluate(()=>{
    const tree=A.getProp('palm');
    return tree?.grove?[tree.resolution(),tree.relief(),!!A.getProp('acacia'),!!A.getProp('datepalm')]:
      [!!tree?.geo,!!tree?.mid,!!tree?.lo];
  });
  assert.deepEqual(await treeStatus(),wrapped?[true,true,true]:[1024,512,true,true]);
  assert.equal(fallback.length,wrapped?4:0);
  const equipment=await page.evaluate(async()=>{
    const {finishId,finishes}=await import('./src/surface-library.js');
    const {gearTag,forgeMeshes}=await import('./src/forge.js');
    const {compatible}=await import('./src/render-poses.js');
    const forged=forgeMeshes();
    const gaps=[];
    for(const [kind,action] of [['halberdier','attack'],['engineer','work']]){
      const model=A.getUnitModel(kind);
      for(const key of model[action])gaps.push(model.frames[key].userData.handleGap);
    }
    const items=['archer','spearman','swordsman','engineer','halberdier','dervish','horsearcher','camelknight'];
    const armed=[];
    for(const id of items){
      const m=A.getUnitModel(id),g=m.frames.idle,w=g.attributes._wcol;
      for(let i=0;i<w.count;i++)if(Math.floor(w.getW(i))===gearTag+finishId(finishes.steel)){
        armed.push(id);break;
      }
      for(const key of [...m.walk,...m.attack])if(!compatible(g,m.frames[key]))throw Error('Pose mismatch '+id+' '+key);
    }
    const worker=A.getUnitModel('peasant');
    const tasks=Object.keys(worker.sets).filter(key=>key.includes('@'));
    return {assets:Object.keys(forged||{}).length,armed:armed.length,tasks:tasks.length,
      contacts:gaps.length,maxGap:Math.max(...gaps)};
  });
  assert.equal(equipment.assets,wrapped?0:22);
  assert.equal(equipment.armed,wrapped?0:8);
  assert.equal(equipment.tasks,12);
  assert.equal(equipment.contacts,18);
  assert.ok(equipment.maxGap<.0005,'grip gap '+equipment.maxGap);
  console.log('Fitted equipment',equipment);
  const siege=await page.evaluate(async()=>{
    const {pushGrip,gripTarget}=await import('./src/siege-crew.js');
    const {rigPlans}=await import('./src/engines.js');
    const names=Object.keys(rigPlans),engineer=A.getUnitModel('engineer');
    const {sets,frames}=engineer;
    let error=0,gap=0;
    for(const key of ['brace',...sets.push,...sets.winch]){
      const g=frames[key],p=g.attributes.position;
      const push=key==='brace'||key.startsWith('push');
      if(g.userData.hands?.length!==(push?2:1))throw Error('Missing contact '+key);
      g.computeBoundingBox();
      for(const [i,[x,y,z]] of g.userData.hands.entries()){
        const [X,Y,Z]=push?[pushGrip.forward,pushGrip.height,(i?-1:1)*pushGrip.span]:gripTarget(+key.slice(5)/sets.winch.length);
        error=Math.max(error,Math.hypot(X-x,Y-y,Z-z));
        let near=Infinity;
        for(let j=0;j<p.count;j++)if(g.attributes._wcol.getW(j)<.5){
          const d=Math.hypot(p.getX(j)-X,p.getY(j)-g.boundingBox.min.y-Y,p.getZ(j)-Z);
          near=Math.min(near,d);
        }
        gap=Math.max(gap,near);
      }
    }
    const kit=A.getUnitModel('catapult').gear?.set;
    return {poses:[sets.push.length,sets.winch.length],error,gap,
      models:names.filter(k=>!!A.getUnitModel(k)?.gear).length,
      fallback:names.filter(k=>!A.getUnitModel(k)?.gear&&!!A.getUnitModel(k)?.frames?.idle).length,
      shared:!!kit&&names.every(k=>A.getUnitModel(k).gear?.set===kit)&&A.getProp('trebuchet')?.gear?.set===kit};
  });
  assert.deepEqual(siege.poses,[8,12]);
  assert.ok(siege.error<.0005&&siege.gap<.012,JSON.stringify(siege));
  assert.equal(siege.shared,!wrapped);assert.equal(siege.models,wrapped?0:5);
  assert.equal(siege.fallback,wrapped?5:0);
  console.log('Siege engines and fitted hand contacts',siege);
  const swatches=await page.evaluate(async broken=>{
    const {loadJoinery,joineryResolution}=await import('./src/render-joinery.js');
    const before=joineryResolution();
    const m=A.getUnitModel('ram');
    if(!broken&&(!m.gear.joinery||!m.mat.every(v=>v.userData.joinery)))throw Error('Incorrect siege material');
    if(broken)await loadJoinery(true);
    return [before,joineryResolution()];
  },wrapped);
  assert.deepEqual(swatches,[256,256]);
  const carried=await page.evaluate(async()=>{
    const {crown}=await import('./src/sockets.js');
    const porter=A.getUnitModel('peasant');
    const errors=porter.sets.carry.map(key=>{
      const g=porter.frames[key],top=crown(g,porter.frames.idle).at;
      if(!g.boundingBox)g.computeBoundingBox();
      return Math.abs(g.boundingBox.max.y-top.y);
    });
    const {RESOURCES}=await import('./src/defs.js');
    return [errors.length,Math.max(...errors),RESOURCES.every(key=>!!A.getCarry(key)?.geo),
      !!A.getCarry('bread')?.geo.attributes._finish,!!A.getProp('bzpot')?.mid];
  });
  assert.equal(carried[0],8);
  assert.ok(carried[1]<.002);
  assert.deepEqual(carried.slice(2,4),[true,!wrapped]);
  if(!wrapped)assert.ok(carried[4]);
  console.log('Eight porter poses, largest crown offset in map tiles',carried[1]);
  await page.evaluate(()=>{
    app.setMode({kind:'build',type:'university'});
    for(let i=0;i<20;i++)app.R.wantModel('university');
    app.R.wantModel('arkkeep');
    app.R.wantModel('mausoleum');
  });
  await wait(()=>A.getModel('university')?.lods&&A.getModel('arkkeep')&&A.getModel('mausoleum'));
  const selected=await stats();
  assert.equal(selected.requests-start.requests,4); // three buildings, and the marble the porter was asked to carry
  assert.equal(selected.buildings,9);
  console.log('Selected buildings',selected);
  if(wrapped&&!full){
    // Older static caches can contain the base model and none of the new
    // mesh. Keep its surveyed replacement roof in that case as well.
    await ctx.route('**/assets/models/arcade.js',route=>route.fulfill({
      contentType:'text/javascript',body:'throw Error("Simulated absent arcade");'
    }));
    await page.evaluate(()=>A.wantModel('observatory'));
    await wait(()=>A.getModel('observatory')?.lods);
    const restored=await page.evaluate(async()=>{
      const [deck,walls,stand]=A.getModel('observatory').parts;
      await deck.ready;
      return {survey:deck.survey,replaced:stand.replaced,layers:walls.lods.length,resolution:deck.resolution()};
    });
    assert.deepEqual(restored,{survey:{fan:51,overhang:4},replaced:[2868,1031,276,1190,924],layers:3,resolution:1024});
    console.log('Recovered original tower',restored);
    await page.evaluate(()=>A.wantModel('madrasa'));
    await wait(()=>A.getModel('madrasa')?.lods);
    assert.deepEqual(await page.evaluate(()=>{
      const m=A.getModel('madrasa');
      return [!!m.geo.attributes._finish,!!m.mat[0].map];
    }),[false,true]);
    assert.equal(fallback.filter(m=>m.startsWith('Using the original madrasa ')).length,1);
    console.log('Recovered the original school when its replacement was incomplete');
  }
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
    assert.equal(final.buildings,166); // 84 of them crowns, 12 bridges, 8 for the finer walls, their stairs and gates
    console.log('Complete set and one dynastic landmark',final);
    const farm=await page.evaluate(()=>{
      const m=A.getModel('goatfarm');
      return [!!m.geo.attributes._tile,m.parts.map(p=>p.node+' '+p.motion),m.lods.length];
    });
    assert.deepEqual(farm,[true,['pool drink'],3]);
    const roof=await page.evaluate(async()=>{
      const tower=A.getModel('observatory');
      const [deck,stand,rings,globe]=tower.parts;
      const tea=A.getModel('chaikhana');
      await deck.ready;
      const sizes=()=>[deck.resolution(),deck.facadeResolution(),deck.reliefResolution()];
      const preview=sizes();
      await A.finishBuildings(new Map([[0,{b:{type:'observatory'}}],[1,{b:{type:'ulughbeg'}}]]));
      const [other]=A.getModel('ulughbeg').parts;
      const downloads=performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname);
      return {preview,full:sizes(),shared:deck.mat[0].colorNode===other.mat[0].colorNode,
        moving:[rings.motion,globe.motion],wallLayers:tower.lods.length,teaHouse:[tea.lods.length,!!tea.geo.attributes._tile,tea.parts.length],
        furniture:stand.node,legacy:downloads.some(v=>/models\/observatory\.(glb|js)$/.test(v)),
        roofs:downloads.filter(v=>v.endsWith('/materials/observatory.webp')).length};
    });
    assert.deepEqual(roof,{preview:[1024,1024,512],full:[4096,4096,2048],shared:true,
      moving:['sidereal','sidereal'],wallLayers:3,teaHouse:[3,true,2],furniture:'furniture',legacy:false,roofs:1});
    console.log('Fitted roofs',roof);
    if(!wrapped){
      assert.deepEqual(await treeStatus(),[4096,2048,true,true]);
      const siegeDetail=await page.evaluate(async()=>{
        const {loadJoinery,joineryResolution}=await import('./src/render-joinery.js');
        await Promise.all([loadJoinery(),loadJoinery(true)]);
        const m=A.getUnitModel('ram');
        const downloads=performance.getEntriesByType('resource').filter(e=>/\/joinery(-surface)?\.webp$/.test(e.name));
        return [joineryResolution(),m.resolution(),m.relief(),m.art(),downloads.length];
      });
      assert.deepEqual(siegeDetail,[1024,1024,1024,4096,2]);
      console.log('Siege materials',siegeDetail);
      const requests=await page.evaluate(async()=>{
        await Promise.all(['palm','acacia','shrub','datepalm'].map(key=>A.getProp(key).refine()));
        return performance.getEntriesByType('resource').filter(e=>e.name.endsWith('/grove.webp')).length;
      });
      assert.equal(requests,1);
      console.log('Tree textures',await treeStatus());
    }
  }
  assert.deepEqual(await page.evaluate(()=>A.modelStats().failed),[]);
  assert.deepEqual(warnings,[]);
  assert.deepEqual(errors,[]);
}finally{
  await b.close();await game.close();
}
