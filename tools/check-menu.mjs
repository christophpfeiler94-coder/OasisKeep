// The build menu must hold still. Fills it with 1 to 14 buildings at several
// window sizes and counts how often its width or page arrows change afterwards.
//   node tools/check-menu.mjs            Chrome
//   ENGINE=webkit node tools/check-menu.mjs   Safari's engine (webkit2gtk-driver, under xvfb-run)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { resolve, extname } from 'node:path';
const root=resolve(import.meta.dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.html':'text/html'};
// The real page and styles, without the game itself.
const server=createServer(async(q,r)=>{
  try{
    const path=new URL(q.url,'http://x').pathname,file=resolve(root,'.'+(path==='/'?'/index.html':path));
    if(!file.startsWith(root+'/'))throw 0;
    let body=await readFile(file);
    if(path==='/')body=body.toString().replace(/<script[\s\S]*?<\/script>/g,'');
    r.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream'}).end(body);
  }catch{r.writeHead(404).end();}
}).listen(0,'127.0.0.1');
await new Promise(f=>server.once('listening',f));
const url=`http://127.0.0.1:${server.address().port}/`;
async function measure(){
  const $=x=>document.getElementById(x),frame=()=>new Promise(requestAnimationFrame);
  for(const e of document.querySelectorAll('#gate,#menu,#boot'))e.remove();
  document.body.className='';
  for(let e=$('build');e&&e!==document.body;e=e.parentElement){e.classList.remove('hidden');e.hidden=false;if(getComputedStyle(e).display==='none')e.style.display='flex';}
  const {interfaceScale}=await import('./src/ui-scale.js');interfaceScale();
  $('tabs').innerHTML='<button class="shield"><span>Monuments</span></button>'.repeat(7)+'<span class="g"></span><button class="shield demo"><span>Demolish</span></button>';
  const out=[];
  for(let n=1;n<=14;n++){
    $('items').innerHTML='<button class="item"><img alt=""><span>Spearmaker</span><span class="cs"><span class="cost">20</span><span class="cost">30</span></span></button>'.repeat(n);
    for(let i=0;i<4;i++)await frame();
    const strip=$('items'),more=$('nextItems');let moves=0,last='';
    for(let i=0;i<14;i++){await frame();const now=$('build').offsetWidth+'/'+more.className;if(last&&now!==last)moves++;last=now;}
    const arrows=!more.classList.contains('hidden');let reach=true;
    if(arrows){for(let i=0;i<14&&!more.disabled;i++){more.click();await frame();await frame();}reach=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2;}
    out.push({n,moves,arrows,reach,spill:arrows?0:strip.scrollWidth-strip.clientWidth,wide:$('build').offsetWidth,window:innerWidth});
  }
  return out;
}
const sizes=[[1728,992],[1440,900],[1280,720],[1100,780],[1000,700],[820,600]],all=[];
if(process.env.ENGINE==='webkit'){
  const port=4567,driver=spawn('WebKitWebDriver',['--port='+port],{stdio:'inherit'});
  const call=async(path,body,method='POST')=>{const a=await fetch(`http://127.0.0.1:${port}/session${path}`,{method,...(method==='POST'?{body:JSON.stringify(body||{})}:{})}),j=await a.json();if(j.value?.error)throw Error(j.value.message||j.value.error);return j.value;};
  await new Promise(f=>setTimeout(f,1500));let id;
  try{
    const s=await call('',{capabilities:{alwaysMatch:{'webkitgtk:browserOptions':{binary:process.env.MINIBROWSER||'/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser',args:['--automation']}}}});
    id='/'+s.sessionId;console.log(s.capabilities.browserName,s.capabilities.browserVersion);
    await call(id+'/timeouts',{script:120000});
    for(const [width,height] of sizes){
      await call(id+'/window/rect',{width,height});await call(id+'/url',{url});
      const rows=await call(id+'/execute/async',{script:`const done=arguments[arguments.length-1];(${measure})().then(done,e=>done(String(e&&e.stack||e)));`,args:[]});
      if(!Array.isArray(rows))throw Error(rows);all.push(...rows);
    }
  }finally{if(id)await call(id,null,'DELETE').catch(()=>{});driver.kill();}
}else{
  const {browser}=await import('./browser.mjs'),b=await browser();
  try{const page=await b.newPage();for(const [width,height] of sizes){await page.setViewportSize({width,height});await page.goto(url);all.push(...await page.evaluate(measure));}}finally{await b.close();}
}
server.close();server.closeAllConnections();
const bad=all.filter(r=>r.moves||r.spill>1||!r.reach||!r.wide);
for(const r of bad.slice(0,30))console.log(JSON.stringify(r));
console.log(`${all.length} menus, ${all.filter(r=>r.arrows).length} with arrows, ${bad.length} faulty`);
process.exitCode=bad.length?1:0;
