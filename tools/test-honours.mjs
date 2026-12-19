import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const host=await hostGame({port:0}),b=await browser();
const ctx=await b.newContext({acceptDownloads:true});
try{
  const {page,errors}=await testPage(ctx,host.url,{viewport:{width:1366,height:1000}});
  const shot=async name=>{
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'});
  };
  const button=selector=>page.locator(selector);
  const flag=id=>button(`[data-flag="${id}"]`);
  await button('#mm-campaign').click();
  await button('#showRecord').click();
  assert.ok(await flag('palm').isDisabled());
  assert.equal(await button('.record-chapter tbody tr').count(),15);
  await page.keyboard.press('Escape');
  await button('#marchBtn').click();
  // Drive the real end-of-mission UI at a time that rounds up to 1:00.
  await page.evaluate(()=>{
    app.state.time=59.6;app.state.mission.stars=3;
    app.menu.missionEnd('win');
  });
  assert.equal(await button('.won-standard').count(),2);
  assert.match(await button('#endStats').textContent(),/1:00/);
  await shot('honours-won');
  await button('#endCamp').click();
  await button('#showRecord').click();
  await flag('lotus').click();
  assert.equal(await flag('lotus').getAttribute('aria-pressed'),'true');
  await shot('honours-first');
  const get=page.waitForEvent('download');
  await button('#recordExport').click();
  const download=await get;
  const file=await readFile(await download.path()),src=JSON.parse(file);
  assert.equal(src.standard,'lotus');
  assert.deepEqual(src.chapters['blue-banner'].m1,{t:60,stars:3});
  const select=buffer=>button('#recordFile').setInputFiles({name:'scores.json',mimeType:'application/json',buffer});
  await select(Buffer.from('{"version":3}'));
  await button('#recordNote').filter({hasText:'Choose an Oasis Keep'}).waitFor();
  await select(Buffer.alloc(16385));
  await button('#recordNote').filter({hasText:'too large'}).waitFor();
  await page.evaluate(async()=>{
    const api=await import('./src/campaign.js');
    api.resetProgress();api.markDone('m1',43,1);
  });
  await select(file);
  await button('#recordNote').filter({hasText:'Improved scores 1'}).waitFor();
  assert.equal(await flag('lotus').getAttribute('aria-pressed'),'true');
  await button('.record-chapter summary').first().click();
  assert.match(await button('.record-chapter tr').nth(1).textContent(),/0:43\s*★★★/);
  await page.reload();await page.waitForFunction(()=>window.__game?.app?.R);
  await page.evaluate(async()=>{
    window.app=__game.app;await app.R.ready;document.getElementById('gate')?.remove();
    app.welcomed=true;app.menu.show('menu');
  });
  await button('#mm-campaign').click();await button('#showRecord').click();
  assert.equal(await flag('lotus').getAttribute('aria-pressed'),'true');
  await button('#recordBack').click();
  await button('#marchBtn').click();
  const flight=await page.evaluate(async()=>{
    const campaign=await import('./src/campaign.js');
    const draw=()=>{
      app.R.frame(app.state,.032,.032,.01);
      return app.R._dbg.banners.meshes.map(g=>g.children[1].material.map.image.dataset.standard);
    };
    const first=draw();
    campaign.chooseStandard(null);const ordinary=draw();
    campaign.chooseStandard('palm');const other=draw();
    // Multiplayer must continue to show only the selected dynasty.
    app.state.humans=[0,1];const online=draw();delete app.state.humans;
    return {first,ordinary,other,online};
  });
  assert.deepEqual(flight,{first:['lotus'],ordinary:[],other:['palm'],online:[]});
  await page.evaluate(async()=>{
    const api=await import('./src/campaign.js');
    for(const c of api.CAMPAIGNS)for(const m of c.missions)api.markDone(m.id,100,3);
    app.menu.show('menu');
  });
  await button('#mm-campaign').click();await button('#showRecord').click();
  await flag('solar').click();
  assert.equal(await button('.record-flags [disabled]').count(),0);
  await shot('honours-all');
  async function checkChart(battles){
    const report=await page.evaluate(()=>{
      const box=document.querySelector('#campMap').getBoundingClientRect();
      const nodes=Array.from(document.querySelectorAll('#campMap .node'));
      const hits=[];
      for(const node of nodes){
        const disc=node.querySelector('.disc').getBoundingClientRect();
        const el=document.elementFromPoint(disc.left+disc.width/2,disc.top+disc.height/2);
        if(el?.closest('.node')!==node)hits.push(node.dataset.m+' is obscured');
        for(const label of node.querySelectorAll('.cap')){
          const a=label.getBoundingClientRect();
          if(a.left<box.left||a.right>box.right)hits.push(label.textContent+' is clipped');
          for(const other of nodes)if(other!==node)for(const part of other.querySelectorAll('.disc,.cap')){
            const b=part.getBoundingClientRect();
            if(a.bottom>b.top&&a.top<b.bottom&&a.left<b.right&&a.right>b.left)hits.push(label.textContent+' overlaps '+other.dataset.m);
          }
        }
      }
      return {hits,stars:document.querySelectorAll('.node .gem').length,n:nodes.length};
    });
    assert.deepEqual(report,{hits:[],n:battles,stars:3*battles});
  }
  await checkChart(7);
  await button('#recordBack').click();
  await button('.campsw [data-c=persia]').click();
  await checkChart(8);
  await button('[data-m=p5]').focus();await page.keyboard.press('Enter');
  assert.equal(await button('#brief h2').textContent(),'The Sands of Carrhae');
  await shot('honours-persia');
  await button('#showRecord').click();
  for(const [width,height] of [[390,844],[320,568],[780,420]]){
    await page.setViewportSize({width,height});
    await button('#recordBack').scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(()=>['#brief','.camp-wrap','.record'].every(id=>{
      const el=document.querySelector(id);return el.scrollWidth<=el.clientWidth+1;
    })));
    if(width===390)await shot('honours-phone');
    if(width===390||width===320){
      await button('.camp-map').scrollIntoViewIfNeeded();
      await checkChart(8);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Round trip, best time, stars, six standards, keep cloth and mobile layouts passed.',flight);
}finally{
  await ctx.close();await b.close();await host.close();
}
