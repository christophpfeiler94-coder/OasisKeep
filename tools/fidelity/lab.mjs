// Opens the game on the real graphics card, headless, with the simulation standing still. Shared by shots.mjs and bench.mjs.
import { chromium } from 'playwright-core';
import { existsSync, readFileSync } from 'node:fs';
import { hostGame } from '../serve.mjs';
export async function openLab({width=1600,height=1000,dpr=1,api='webgpu',mode='high',profile='High',store={},vsync=true,quiet=false,ultra={}}={}){
  const executablePath=process.env.CHROME||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium','/opt/pw-browsers/chromium'].find(p=>existsSync(p));
  const game=process.env.SITE?{url:process.env.SITE,close(){}}:await hostGame({port:0});     // SITE=http://… looks at a built or live site
  const b=await chromium.launch({executablePath,headless:true,args:['--enable-gpu','--ignore-gpu-blocklist',process.platform==='darwin'?'--use-angle=metal':'--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--enable-dawn-features=allow_unsafe_apis','--enable-webgpu-developer-features','--disable-background-timer-throttling','--disable-renderer-backgrounding','--mute-audio',...(vsync?[]:['--disable-gpu-vsync','--disable-frame-rate-limit'])]});
  const ctx=await b.newContext({viewport:{width,height},deviceScaleFactor:dpr}),page=await ctx.newPage(),problems=[];
  page.setDefaultTimeout(180000);
  page.on('pageerror',e=>{problems.push(e.message);console.error('page error:',e.message.slice(0,600));});
  page.on('console',m=>{if(['error','warning'].includes(m.type())&&!/ReadPixels|willReadFrequently/.test(m.text())){problems.push(m.text());if(!quiet)console.log(m.type()+':',m.text().slice(0,700));}});
  await page.addInitScript(o=>{
    for(const [k,v] of Object.entries({'oasiskeep.gpu':o.api,'oasiskeep.fidelity':o.mode,...o.store}))localStorage.setItem(k,v);
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);
  },{api,mode,store});
  // CUT=peasant,archer:2 breaks off the first 2 downloads of those files (all of them without a number)
  if(process.env.CUT){
    const [names,times]=process.env.CUT.split(':'),seen=new Map();
    await page.route(u=>names.split(',').some(n=>new RegExp('/'+n+'\\.(js|glb|ktx2|bin)$').test(u.pathname)),r=>{
      const u=r.request().url(),n=(seen.get(u)||0)+1;seen.set(u,n);return n>(+times||Infinity)?r.continue():r.abort('connectionreset');
    });
  }
  await page.goto(game.url+'/',{waitUntil:'load'});
  await page.waitForFunction(()=>window.__game?.app?.R);
  await page.evaluate(async ([profile,mode,ultra])=>{
    const {app}=__game,R=app.R;await R.ready;document.getElementById('gate')?.remove();app.welcomed=true;
    if(profile){R.setProfile(profile);R.setResolution('native');}
    const c=R._dbg.renderer.domElement;
    app.menu.hide?.();document.body.append(c);Object.assign(c.style,{position:'fixed',inset:'0',width:'100%',height:'100%',zIndex:99999});
    if(mode==='ultra'){const why=await R.setFidelity('ultra',{scale:'native',...ultra});if(why)console.error('Ultra: '+why);}
  },[profile,mode,ultra]);
  await page.addScriptTag({type:'module',content:readFileSync(new URL('./scenes.js',import.meta.url),'utf8')});
  await page.waitForFunction(()=>window.lab&&lab.assets.modelsReady());
  return {page,problems,url:game.url,async close(){await b.close();await game.close();}};
}
