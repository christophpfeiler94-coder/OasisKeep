// The loading screen against the finished web build: node tools/test-loading.mjs [dist] [folder for pictures]
// --slow: a slow line in a browser that keeps nothing; the player goes in early.
// First visit over a line of limited speed with a download that breaks off, then a second visit, then one after a file has changed.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { browser } from './browser.mjs';
import { isUltra, byBrowser } from '../src/asset-shelf.js';

const slow=process.argv.includes('--slow'),args=process.argv.slice(2).filter(a=>a!=='--slow');
const dist=resolve(args[0]??'dist'),shots=args[1];
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.webm':'video/webm','.webp':'image/webp',
  '.png':'image/png','.svg':'image/svg+xml','.mp3':'audio/mpeg','.glb':'model/gltf-binary'};
const CHANGED='assets/models/well.glb',BROKEN='assets/models/keep2.glb',MISSING='assets/models/bridge3-3x2.glb';
let sent=0,shelved=0,asked=[],pace=slow?4e6:120e6,changed=false,broke=0;                       // bytes a second
const server=createServer(async(req,res)=>{
  try{
    const name=decodeURIComponent(req.url.split('?')[0]).slice(1)||'index.html';
    let body=await readFile(join(dist,name)).catch(()=>null);asked.push(name);
    if(!body||name===MISSING){res.writeHead(404);return res.end();}
    if(changed&&name===CHANGED)body=Buffer.concat([body,Buffer.alloc(4)]);
    if(changed&&name==='assets/manifest.json'){
      const list=JSON.parse(body),f=list.files.find(f=>'assets/'+f[0]===CHANGED),now=Buffer.concat([await readFile(join(dist,CHANGED)),Buffer.alloc(4)]);
      f[1]=now.length;f[2]=createHash('sha256').update(now).digest('hex').slice(0,16);body=Buffer.from(JSON.stringify(list));
    }
    const etag='"'+createHash('sha1').update(body).digest('hex')+'"',head={ETag:etag,'Cache-Control':'public, max-age=0, must-revalidate','Content-Type':types[extname(name)]||'application/octet-stream'};
    if(req.headers['if-none-match']===etag){res.writeHead(304,head);return res.end();}
    res.writeHead(200,{...head,'Content-Length':body.length});
    if(name===BROKEN&&!broke++){res.write(body.subarray(0,1e5));return setTimeout(()=>res.destroy(),50);}
    for(let i=0;i<body.length;i+=262144){
      const part=body.subarray(i,i+262144);sent+=part.length;if(name.startsWith('assets/')&&!byBrowser(name.slice(7)))shelved+=part.length;res.write(part);
      if(name.startsWith('assets/'))await new Promise(go=>setTimeout(go,part.length/pace*6000));
    }
    res.end();
  }catch{res.destroy();}
});
await new Promise(go=>server.listen(0,'127.0.0.1',go));
const url='http://127.0.0.1:'+server.address().port+'/',b=await browser(),ctx=await b.newContext({viewport:{width:1280,height:760}});
const errors=[];
await ctx.addInitScript(()=>{for(const [k,v] of [['gpu','webgl'],['shadows','off'],['resmode','native']])localStorage.setItem('oasiskeep.'+k,v);
  const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);}); // the town itself takes a processor seconds a frame
const look=page=>page.evaluate(()=>({percent:+document.getElementById('gateBar').ariaValueNow,text:document.getElementById('gateText').textContent,
  loading:document.getElementById('gate').classList.contains('loading')}));
async function visit(name){
  sent=shelved=0;asked=[];const page=await ctx.newPage(),t=Date.now(),seen=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'commit'});await page.waitForSelector('#gateBar');
  for(let shot=0;;){
    const now=await look(page);seen.push(now);if(!now.loading)break;
    if(shots&&!shot&&now.percent>35){shot=1;await page.screenshot({path:join(shots,name+'-loading.png')});}
    if(name==='first'&&seen.length===4)await page.mouse.click(300,300);     // too early: nothing may happen
    assert.ok(Date.now()-t<170000,'still loading: '+now.text);
    await page.waitForTimeout(400);
  }
  const s={visit:name,seconds:(Date.now()-t)/1000,megabytes:Math.round(sent/1e6),shelved:Math.round(shelved/1e6),requests:asked.length};console.log(s,seen.filter((_,i)=>i%Math.ceil(seen.length/8)===0).map(x=>x.text).join(' | '));
  for(let i=1;i<seen.length;i++)assert.ok(seen[i].percent>=seen[i-1].percent,'the bar never goes back');
  if(shots)await page.screenshot({path:join(shots,name+'-ready.png')});
  return {page,seen,...s};
}
async function early(){
  await ctx.addInitScript(()=>{Object.defineProperty(window,'caches',{value:undefined});});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'commit'});
  await page.waitForSelector('#gateSkip:not([hidden])',{timeout:60000});
  console.log((await look(page)).text);if(shots)await page.screenshot({path:join(shots,'early.png')});
  await page.click('#gateSkip');await page.waitForFunction(()=>!document.getElementById('gate').classList.contains('loading'),null,{timeout:90000});
  await page.waitForFunction(()=>window.__game,null,{timeout:90000});
  await page.mouse.click(300,300);
  await page.waitForFunction(()=>!document.getElementById('gate')&&!document.getElementById('menu').classList.contains('hidden'),null,{timeout:60000});
  assert.deepEqual(errors,[]);console.log('Going in early passed');
}
try{
  if(slow)await early();else{
  const one=await visit('first');
  const list=JSON.parse(await readFile(join(dist,'assets/manifest.json'))).files.filter(f=>!isUltra(f[0]));
  const total=list.reduce((n,f)=>n+f[1],0)/1e6;
  assert.ok(one.megabytes>total*.97&&one.megabytes<total*1.12,'each file once: '+one.megabytes+' of '+total);
  assert.equal(broke,2,'the broken download was asked for again');
  assert.deepEqual(asked.filter(n=>isUltra(n.slice(7))),[],'nothing of Ultra in High');
  await one.page.mouse.click(300,300);
  await one.page.waitForFunction(()=>!document.getElementById('gate')&&!document.getElementById('menu').classList.contains('hidden'),null,{timeout:60000});
  if(shots)await one.page.screenshot({path:join(shots,'menu.png')});
  asked=[];
  assert.ok(await one.page.evaluate(async()=>{const A=await import('/src/render-assets.js');__game.app.R.wantModel('chapel');for(let i=0;i<300&&!A.getModel('chapel');i++)await new Promise(r=>setTimeout(r,100));return !!A.getModel('chapel');}));
  assert.ok(!asked.includes('assets/models/chapel.glb'),'a building placed later comes from the shelf');
  await one.page.close();
  const two=await visit('second');assert.ok(two.shelved<1,'the second visit fetches no model or picture again');await two.page.close();
  changed=true;
  const three=await visit('update');assert.ok(asked.includes(CHANGED)&&!asked.includes('assets/models/keep.glb'));
  const kept=await three.page.evaluate(async()=>(await (await caches.open('oasiskeep.assets')).keys()).filter(q=>q.url.includes('/well.glb')).length);
  assert.equal(kept,1,'the old version made room');
  await three.page.evaluate(()=>localStorage.setItem('oasiskeep.fidelity','ultra'));await three.page.close();
  const four=await visit('ultra');assert.ok(four.shelved>100&&four.shelved<140,'Ultra brings its own files along');
  assert.deepEqual(errors,[]);
  console.log('Loading screen passed');
  }
}finally{await b.close();server.closeAllConnections();server.close();}
