import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
export function browser({webgpu=false}={}){
  const executablePath=process.env.CHROME||['/usr/bin/chromium','/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p=>existsSync(p));
  if(!executablePath)throw Error('Set CHROME to your Chrome or Chromium executable.');
  return chromium.launch({executablePath,headless:true,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-timer-throttling',
      ...(webgpu?['--enable-unsafe-webgpu']:[])]});
}
export async function testPage(ctx,url,{fast=true,tabs=false,preload=false,viewport={width:1100,height:780},search=''}={}){
  const page=await ctx.newPage(),errors=[];
  page.setDefaultTimeout(20000);
  await page.setViewportSize(viewport);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
  page.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,320));});
  page.on('request',req=>{
    if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==url)errors.push('External resource '+req.url());
  });
  // Keep the real menus and renderer. The room tests don't need to decode
  // meshes twice. In a visual test, pass fast:false for all the game assets.
  if(fast)await page.route('**/src/render.js',async route=>{
    const response=await route.fetch();
    const text=await response.text();
    await route.fulfill({response,body:text.replace('loadModels(undefined, () => buildingModelsIn(), renderer, allUnitsIn).then','Promise.resolve(false).then')});
  });
  // The loading screen would fetch every file of the game first (src/loading.js). Tests bring what they look at.
  if(!preload)await page.route('**/assets/manifest.json',route=>route.fulfill({status:404,body:''}));
  if(tabs)await page.route(url+'/',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replace('<meta name="oasis-rooms" content="local">','')});
  });
  await page.addInitScript(()=>{
    localStorage.setItem('oasiskeep.gpu','webgl');
    localStorage.setItem('oasiskeep.shadows','off');
    localStorage.setItem('oasiskeep.resmode','native');
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);
  });
  // Software WebGL can still be compiling the first shaders at the load event.
  await page.goto(url+'/'+search,{timeout:90000});
  await page.waitForFunction(()=>window.__game?.app?.R,null,{timeout:90000});
  await page.evaluate(async()=>{
    window.app=__game.app;
    await app.R.ready;
    document.getElementById('gate')?.remove();
    app.welcomed=true;
    app.menu.show('menu');
  });
  return {page,errors};
}
