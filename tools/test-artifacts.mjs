// Artifacts in the real page: prospectors dig one out, its card comes up and goes by itself, and the Dune Excavator offers the choice.
// SHOTS=dir saves pictures, SCENE=1 with the real models behind them (slow). Needs Chrome: CHROME=path node tools/test-artifacts.mjs
import assert from 'node:assert/strict';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const E=process.env,host=await hostGame({port:0}),b=await browser();
try{
  const {page,errors}=await testPage(await b.newContext({deviceScaleFactor:+E.DPR||1}),host.url,{fast:!E.SCENE,viewport:{width:1440,height:900}});
  page.setDefaultTimeout(420000);
  if(E.SCENE){await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');});await page.waitForFunction(()=>assets.modelsReady());}
  const shot=async name=>{if(E.SHOTS)await page.screenshot({path:`${E.SHOTS}/${name}.png`});};
  const names=await page.evaluate(async()=>{
    const core=await import('./src/core.js'),{step}=await import('./src/game.js'),{RELICS}=await import('./src/relics.js'),{orderDig}=await import('./src/military.js');
    document.getElementById('start').classList.add('hidden');app.menu.hide();app.start();app.menu.hide();app.setSpeed(0);
    const s=app.state,l=s.lords[0];(s.research||={})[0]={...s.research?.[0],lore:1};s.marble.sites.length=0;
    let home=null;for(let r=5;r<30&&!home;r++)for(let y=l.y-r;y<=l.y+r&&!home;y++)for(let x=l.x-r;x<=l.x+r&&!home;x++)if(core.canPlace(s,'excavator',x,y,0).ok)home=core.placeBuilding(s,'excavator',x,y,0,{free:true});
    home.raisedAt=null;home.works=1;
    window.home=home.id;
    // sends a man there and lets time pass until it is his lord's or lies bare; every event goes to the interface as in main.js
    window.dig=n=>{
      const q=s.relics.sites[n],u=core.spawnUnit(s,'prospector',0,q.x+.5,q.y+2.5);orderDig(s,[u.id],q.x,q.y);
      for(let t=0;t<120&&!q.open;t+=.1){step(s,.1);app.ui.handleEvents(s.events);if(!q.open)s.events.length=0;}
      Object.assign(app.R.cam,{x:q.x+.5,y:q.y+.5,dist:13,yaw:.6,pitch:.8});
    };
    window.draw=(n=1)=>{app.R.handleEvents(app.state);app.state.events.length=0;for(let i=0;i<n;i++){app.ui.update();app.R.frame(app.state,.05,.05);}};
    return s.relics.sites.map(q=>RELICS[q.kind].label);
  });
  const card=page.locator('#relicFound'),choice=page.locator('#panel .relics button');
  const find=async(n,name)=>{
    // the clock in the page: how long the card is on the screen, whatever the pictures cost
    await page.evaluate(n=>{
      const c=document.getElementById('relicFound');window.stood=0;let from=0;
      new MutationObserver((_,o)=>{const on=!c.classList.contains('hidden');if(on&&!from)from=performance.now();if(!on&&from){stood=performance.now()-from;o.disconnect();}}).observe(c,{attributes:true});
      dig(n);
    },n);
    assert.match(await card.textContent(),new RegExp(names[n]));
    assert.equal(await page.evaluate(()=>!!document.elementFromPoint(innerWidth/2,innerHeight/2).closest('#relicFound')),false,'the card lets clicks through');
    await page.waitForTimeout(450);await shot(name);
    await page.waitForFunction(()=>stood>0);
    const ms=await page.evaluate(()=>stood);assert.ok(ms>2500&&ms<(E.SCENE?20000:4500),'stood '+ms);
    assert.ok(await card.isHidden());console.log(name,names[n],Math.round(ms)+' ms');
  };
  await find(0,'found-first');
  await page.evaluate(()=>{app.select(null,home);draw();});
  assert.equal(await choice.count(),1);assert.equal(await choice.first().getAttribute('aria-pressed'),'true');
  await page.evaluate(()=>app.select(null,0));
  await find(1,'found-second');
  if(E.SCENE)await page.evaluate(()=>draw(3));
  await page.evaluate(()=>{const h=app.state.buildings.get(home);Object.assign(app.R.cam,{x:h.x+1.5,y:h.y+1.5,dist:15});app.select(null,home);draw(3);});
  assert.equal(await choice.count(),2);await shot('choice');
  const held=()=>page.evaluate(()=>app.state.relics.held[0]),before=await held(),order=await choice.evaluateAll(l=>l.map(b=>b.dataset.relic));
  await page.locator('#panel .relics button[aria-pressed=false]').click();await page.evaluate(()=>draw());
  assert.notEqual(await held(),before);
  assert.deepEqual(await choice.evaluateAll(l=>l.map(b=>b.dataset.relic)),order,'each keeps its place');
  assert.equal(await page.locator('#panel .relics button[aria-pressed=true]').getAttribute('data-relic'),await held());
  assert.match(await page.locator('#panel .relics .wait').textContent(),/again in 4:00|again in 3:5/);await shot('chosen');
  const now=await held();await page.locator('#panel .relics button[aria-pressed=false]').click();assert.equal(await held(),now,'not twice in a row');
  assert.ok(await card.isHidden(),'no card for an exchange');
  assert.deepEqual(errors,[]);console.log('Artifacts ok');
}finally{await b.close();await host.close();}
