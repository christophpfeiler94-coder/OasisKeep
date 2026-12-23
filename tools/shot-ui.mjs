// Photograph every screen of the interface in the real page: SHOTS=dir node tools/shot-ui.mjs (needs Chrome).
// STYLE=court|tilework|enamel picks the interface style, SIZE=1440x900 the window, ONLY=dock,combat,... some of the shots (run two or three at once to save time),
// DPR=2 the pixel density, SCENE=1 loads the real models behind the interface (slow; without it the land stays bare).
import { mkdirSync } from 'node:fs';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const E=process.env,[width,height]=(E.SIZE||'1440x900').split('x').map(Number),out=E.SHOTS||'.',only=E.ONLY?.split(',');
mkdirSync(out,{recursive:true});
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext({deviceScaleFactor:+E.DPR||1});
if(E.STYLE)await ctx.addInitScript(s=>localStorage.setItem('oasiskeep.uistyle',s),E.STYLE);
const missing=[],battle=['dock','dock-castle','panel','realm','recruit','combat','notices','map','pause'];
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:!E.SCENE,viewport:{width,height}});
  page.setDefaultTimeout(420000);
  page.on('response',r=>{if(r.status()>=400)missing.push(r.status()+' '+r.url());});
  if(E.SCENE){await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');});await page.waitForFunction(()=>assets.modelsReady());}
  const go=(fn,...a)=>page.evaluate(fn,...a);
  const shot=async(name,fn)=>{
    if(only&&!only.includes(name))return;
    if(fn)await go(fn);
    await go(()=>{if(app.started&&!document.body.classList.contains('in-menu')){app.ui.update();app.R.frame(app.state,.04,.05);app.map?.draw?.(true);}});
    await page.waitForTimeout(700);
    await page.screenshot({path:`${out}/${name}.png`});console.log(name);
  };
  await shot('menu');
  for(const id of ['campaign','skirmish','options'])await shot(id,`(()=>{app.menu.show('menu');document.getElementById('mm-${id}').click();})()`);
  await shot('options-graphics',()=>{document.getElementById('start').classList.add('hidden');app.menu.show('opts','menu');document.querySelector('#optTabs [data-t=gfx]').click();});
  await shot('online',()=>app.menu.show('mp','menu'));
  await shot('load',()=>app.menu.show('saves','menu'));
  await shot('help',()=>{app.menu.hide?.();app.menu.show('menu');document.getElementById('mm-help').click();});
  if(!only||only.some(n=>battle.includes(n)))await go(async()=>{
    window.core=await import('./src/core.js');window.defs=await import('./src/defs.js');
    document.getElementById('start').classList.add('hidden');app.menu.hide();app.start();app.menu.hide();
    const s=app.state,l=s.lords[0];Object.assign(s.res,{wood:640,stone:420,wheat:60,flour:32,bread:110,dates:86,gold:1250,bows:12,spears:9,swords:7,armour:8,iron:24,leather:14,cheese:30,fish:22,tea:16,salt:12,crossbows:6});
    window.put=(k,dx,dy)=>{for(let r=0;r<9;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const x=l.x+dx+i,y=l.y+dy+j,c=core.canPlace(s,k,x,y,0);if(c===true||c?.ok){const b=core.placeBuilding(s,k,x,y,0,{free:true});if(b){b.raisedAt=null;b.works=1;return b.id;}}}};
    window.made=Object.fromEntries([['barracks',-9,7],['market',8,4],['hovel',-6,3],['hovel',5,9],['woodcutter',10,8],['armoury',2,11],['granary',4,-6]].map(([k,x,y])=>[k,put(k,x,y)]));
    Object.assign(app.R.cam,{x:l.x+2,y:l.y+4,dist:26,yaw:.6,pitch:.9});app.setSpeed(0);
  });
  await shot('dock',()=>{app.select(null,0);});
  await shot('dock-castle',()=>{document.querySelector('#tabs .shield').click();document.querySelectorAll('#items .item')[1]?.dispatchEvent(new MouseEvent('mouseenter'));});
  await shot('panel',()=>{document.querySelectorAll('#items .item')[1]?.dispatchEvent(new MouseEvent('mouseleave'));app.select(null,made.market);});
  await shot('realm',()=>{app.select(null,0);document.getElementById('moodBtn').click();});
  await shot('recruit',()=>app.select(null,made.barracks));
  await shot('combat',()=>{const s=app.state,l=s.lords[0],ids=[];['archer','archer','spearman','spearman','swordsman','swordsman','halberdier','crossbowman','camelknight','drummer'].forEach((k,i)=>{const u=core.spawnUnit(s,k,0,l.x+4+i%5,l.y+7+(i/5|0));if(u)ids.push(u.id);});app.select(ids,0);});
  await shot('notices',()=>{app.select(null,0);const m=(text,kind)=>app.state.messages.push({text,kind,t:app.state.time});m('A caravan has reached the market.','good');m('Food is running low.','warn');m('The granary is under attack!','bad');app.ui.banner?.('The rival lord marches');app.ui.toast('Not enough stone');});
  await shot('map',()=>document.getElementById('mapExpand').click());
  await shot('pause',()=>{document.getElementById('mapExpand').click();app.menu.show('pause');});
  if(errors.length)console.log('errors',errors.slice(0,6));
  if(missing.length)console.log('missing',[...new Set(missing)].slice(0,12));
}finally{await b.close();await game.close();}
