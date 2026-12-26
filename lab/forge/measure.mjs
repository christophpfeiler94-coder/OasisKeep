// Times the light study in the installed Chrome with its real graphics card, and saves pictures: node lab/forge/measure.mjs [folder]
import {chromium} from 'playwright-core';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),out=process.argv[2]||path.join(here,'pictures'),kinds={'.html':'text/html','.js':'text/javascript','.json':'application/json','.jpg':'image/jpeg'};fs.mkdirSync(out,{recursive:true});
const server=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(here,u==='/'?'index.html':u);if(!f.startsWith(here+path.sep)||!fs.existsSync(f)||!kinds[path.extname(f)]){r.writeHead(404);return r.end();}r.setHeader('content-type',kinds[path.extname(f)]);fs.createReadStream(f).pipe(r);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({channel:process.env.CHROME?undefined:'chrome',executablePath:process.env.CHROME,headless:true,args:['--enable-unsafe-webgpu','--enable-gpu']});
try{
  const page=await browser.newPage({viewport:{width:1920,height:1250},deviceScaleFactor:1});page.setDefaultTimeout(180000);page.on('console',e=>{if(e.type()==='error')console.log('page:',e.text().slice(0,500));});page.on('pageerror',e=>console.log('page:',e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.measure&&document.getElementById('wait').hidden);
  const card=await page.evaluate(async()=>{const i=(await navigator.gpu.requestAdapter()).info;return [i.vendor,i.architecture,i.description].join(' ');});console.log('graphics:',card);
  for(const [w,h] of [[1280,720],[1920,1080]]){const r=await page.evaluate(async([w,h])=>{lab.resize(w,h);const r=await lab.speed(40);return r;},[w,h]);console.log(JSON.stringify(r));}
  const views=await page.evaluate(()=>VIEWS.length);
  for(let i=0;i<views;i++){const t=Date.now();await page.evaluate(i=>{setMode('photo');go(i);lab.spp=0;},i);await page.waitForFunction(()=>lab.spp>=lab.full,null,{timeout:480000});await page.waitForTimeout(400);
    await page.locator('#stage').screenshot({path:path.join(out,'photo-'+(i+1)+'.png')});console.log('photo',i+1,((Date.now()-t)/1000).toFixed(1)+' s');}
  await page.evaluate(()=>{setMode('live');go(0);});await page.waitForTimeout(6000);await page.locator('#stage').screenshot({path:path.join(out,'live.png')});
  console.log('errors:',await page.evaluate(()=>lab.errors.length));
}finally{await browser.close();server.close();}
