// Frame times of the staged scenes on the real graphics card: node tools/fidelity/bench.mjs [view ...]
// SIZE=2560x1440, MODES=high,ultra, SECONDS=3 per view, OUT=file.json. Modes run one after another so that they never share the card.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { openLab } from './lab.mjs';
const E=process.env,[width,height]=(E.SIZE||'2560x1440').split('x').map(Number),seconds=+E.SECONDS||3,out=E.OUT||'artifacts/fidelity/bench.json';
const views=process.argv.slice(2);if(!views.length)views.push('slice','sliceclose','city','cityclose','castle','battle','grove');
const rows=[];
for(const mode of (E.MODES||'high,ultra').split(',')){
  const t0=Date.now(),lab=await openLab({width,height,mode,profile:E.PROFILE||'High',vsync:false,api:E.API||'webgpu'}),load=Date.now()-t0;
  try{
    for(const v of views){
      const r=await lab.page.evaluate(async([v,seconds,first])=>{
        const L=window.lab,R=L.R,s=L.app.state;
        const long=[];let last=performance.now();
        L.view(v);
        // the first look at a scene counts the hitches of shader compiling and streaming; measuring starts after it
        for(const end=last+(first?9000:3500);performance.now()<end;){await new Promise(requestAnimationFrame);const n=performance.now();long.push(n-last);last=n;L.app.state.events.length=0;R.frame(L.app.state,0,1/60);}
        R.setShadows('on');for(let i=0;i<30;i++){await new Promise(requestAnimationFrame);R.frame(L.app.state,0,1/60);}
        const dt=[],cpu=[],gpu=[];let calls=0,tris=0,asked=false;const r3=R._dbg.renderer,be=r3.backend;last=performance.now();
        for(const end=last+seconds*1000;performance.now()<end;){
          await new Promise(requestAnimationFrame);const n=performance.now();dt.push(n-last);last=n;L.app.state.events.length=0;const ask=!asked&&dt.length%4===0;if(ask)be.trackTimestamp=true;R.frame(L.app.state,1/60,1/60);
          if(ask){asked=true;const wait=r3.resolveTimestampsAsync('render');be.trackTimestamp=false;wait.then(x=>{if(x>0&&x<1e4)gpu.push(x);},()=>{}).finally(()=>asked=false);}
          cpu.push(performance.now()-n);calls=R.stats.calls;tris=R.stats.tris;
        }
        const q=(a,p)=>a.length?a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*p))]:null,avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
        const m=R._dbg.renderer.info.memory;
        be.trackTimestamp=false;return {lowQ:R.lowQuality,ratio:R.pixelRatio,frames:dt.length,ms:avg(dt),p99:q(dt,.99),cpu:avg(cpu),gpu:avg(gpu),gpu99:q(gpu,.99),calls,tris,hitch:Math.max(...long),hitches:long.filter(x=>x>50).length,textures:m.textures,geometries:m.geometries,bytes:m.total??null};
      },[v,seconds,v===views[0]]);
      const row={mode,view:v,...r,fps:1000/r.ms,low1:1000/r.p99,load};rows.push(row);
      const f=x=>x==null?'-':x.toFixed(1);
      console.log(`${mode.padEnd(6)}${v.padEnd(12)} fps ${f(row.fps)} low ${f(row.low1)} | gpu ${f(r.gpu)} cpu ${f(r.cpu)} ms | ${r.calls} calls ${(r.tris/1e6).toFixed(2)}M tris | mem ${r.bytes?(r.bytes/1e6).toFixed(0)+'MB':'-'} tex ${r.textures} | worst hitch ${f(r.hitch)} (${r.hitches})`);
    }
  }finally{await lab.close();}
}
mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify({size:width+'x'+height,rows},null,1));
