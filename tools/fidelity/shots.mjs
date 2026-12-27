// Pictures of the staged scenes, one per graphics mode, from the same camera: node tools/fidelity/shots.mjs [view ...]
// SHOTS=dir, MODES=high,ultra, SIZE=1600x1000, DPR=1, API=webgpu|webgl, PROFILE=High, WAIT=seconds. A building's name is a view as well.
import { mkdirSync } from 'node:fs';
import { openLab } from './lab.mjs';
const E=process.env,[width,height]=(E.SIZE||'1600x1000').split('x').map(Number),out=E.SHOTS||'artifacts/fidelity',wait=+E.WAIT||3.5;
const views=process.argv.slice(2);if(!views.length)views.push('slice','sliceclose','shore','grove','footmen','castle','battle');
mkdirSync(out,{recursive:true});
await Promise.all((E.MODES||'high,ultra').split(',').map(async mode=>{
  const lab=await openLab({width,height,dpr:+E.DPR||1,api:E.API||'webgpu',mode,profile:E.PROFILE||'High'});
  try{
    let first=true;
    for(const v of views){
      const t=Date.now();
      await lab.page.evaluate(async([v,s])=>{window.lab.view(v);await window.lab.settle(s,false);window.lab.app.state.time=30;await window.lab.settle(.5);},[v,first?wait+5:wait]);first=false;
      const row=await lab.page.evaluate(()=>{const R=__game.app.R;return {calls:R.stats.calls,tris:R.stats.tris,backend:R.backend,post:R._dbg.post.active,size:R._dbg.renderer.domElement.width+'x'+R._dbg.renderer.domElement.height};});
      await lab.page.screenshot({path:`${out}/${v}-${mode}.png`});
      console.log(mode,v,JSON.stringify(row),Date.now()-t+'ms');
    }
  }finally{await lab.close();}
}));
