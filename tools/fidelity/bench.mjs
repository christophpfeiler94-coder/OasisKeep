// Frame times of the staged scenes on the real graphics card: node tools/fidelity/bench.mjs [view ...]
// SIZE=2560x1440, MODES=high,ultra, FRAMES=60 per view, OUT=file.json. Every frame is drawn, then the card is waited for, so a
// frame's time is the whole work of processor and card without the screen's rhythm. Modes run one after another, never together.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { openLab } from './lab.mjs';
const E=process.env,[width,height]=(E.SIZE||'2560x1440').split('x').map(Number),frames=+E.FRAMES||60,out=E.OUT||'artifacts/fidelity/bench.json';
const views=process.argv.slice(2);if(!views.length)views.push('slice','sliceclose','city','cityclose','castle','battle','grove');
const rows=[];
for(const mode of (E.MODES||'high,ultra').split(',')){
  const t0=Date.now(),lab=await openLab({width,height,mode,profile:E.PROFILE||'High',vsync:false,quiet:true,ultra:JSON.parse(E.ULTRA||'{}')}),load=Date.now()-t0;
  try{
    for(const v of views){
      const r=await lab.page.evaluate(async([v,frames,first,parts])=>{
        const L=window.lab,R=L.R,s=L.app.state,r3=R._dbg.renderer,q=r3.backend.device.queue;
        const once=async d=>{const a=performance.now();s.events.length=0;R.frame(s,d,1/60);const c=performance.now();await q.onSubmittedWorkDone();return [performance.now()-a,c-a];};
        const hitch=[];L.view(v);
        for(const end=performance.now()+(first?5000:2200);performance.now()<end;){hitch.push((await once(0))[0]);if(hitch.length%4===0)await new Promise(requestAnimationFrame);}
        const run=async n=>{const a=[];for(let i=0;i<n;i++){a.push(await once(1/60));if(i%8===7)await new Promise(requestAnimationFrame);}return a;};
        const at=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*p))],avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
        const a=await run(frames),ms=a.map(x=>x[0]),row={ms:avg(ms),p50:at(ms,.5),p99:at(ms,.99),cpu:avg(a.map(x=>x[1])),calls:R.stats.calls,tris:R.stats.tris,hitch:Math.max(...hitch),hitches:hitch.filter(x=>x>50).length,textures:r3.info.memory.textures,geometries:r3.info.memory.geometries,bytes:r3.info.memory.total||0};
        if(parts){
          const mid=async()=>{await run(6);return at((await run(16)).map(x=>x[0]),.5);},cover=R._dbg.scene.getObjectByName('Ultra ground cover');row.parts={};
          if(cover){cover.visible=false;row.parts.plants=row.p50-await mid();cover.visible=true;}
          const ao=R.ao;R.setAO('Off');row.parts.ao=row.p50-await mid();R.setAO(ao);
          R.setShadows('off');row.parts.shadows=row.p50-await mid();R.setShadows('on');
          R.setGrade(false);row.parts.finish=row.p50-await mid();R.setGrade(true);await run(4);
        }
        return row;
      },[v,frames,v===views[0],!!E.PARTS]);
      const row={mode,view:v,...r,fps:1000/r.ms,low1:1000/r.p99,load};rows.push(row);
      const f=x=>x==null?'-':x.toFixed(1);
      console.log(`${mode.padEnd(6)}${v.padEnd(11)} fps ${f(row.fps)} low ${f(row.low1)} | frame ${f(r.p50)} cpu ${f(r.cpu)} ms | ${r.calls} calls ${(r.tris/1e6).toFixed(2)}M tris | ${(r.bytes/1e6).toFixed(0)}MB ${r.textures} tex | worst first ${f(r.hitch)} (${r.hitches}) ${r.parts?Object.entries(r.parts).map(([k,x])=>k+' '+f(x)).join(' '):''}`);
    }
  }finally{await lab.close();}
}
mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify({size:width+'x'+height,rows},null,1));
