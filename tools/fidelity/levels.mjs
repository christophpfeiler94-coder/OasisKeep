// Buildings with and without their levels to the pixel (AFAR in render-quality.js): triangles of every model and a pair of pictures.
// node tools/fidelity/levels.mjs [view ...]; SIZE, MODE, PROFILE as in bench.mjs, API=webgl without a graphics card, OUT=folder
import { openLab } from './lab.mjs';
import { mkdirSync } from 'node:fs';
const E=process.env,[width,height]=(E.SIZE||'2560x1440').split('x').map(Number),out=E.OUT||'artifacts/fidelity/levels',views=process.argv.slice(2);if(!views.length)views.push('castle','cityclose');
mkdirSync(out,{recursive:true});
const lab=await openLab({width,height,api:E.API||'webgpu',mode:E.MODE||'ultra',profile:E.PROFILE||'High',quiet:true});
for(const v of views){
  console.log('== '+v);
  console.log(await lab.page.evaluate(async([v,seconds])=>{
    const R=lab.R,D=R._dbg,A=lab.assets,s=()=>lab.app.state;lab.view(v);
    window.draw=async sec=>{for(const end=performance.now()+sec*1000;performance.now()<end;){await new Promise(requestAnimationFrame);s().events.length=0;R.frame(s(),0,1/60);}};
    await draw(seconds);const n=g=>g?Math.round(g.index.count/3):0,o={};
    for(const r of D.bRecs.values()){const m=A.getModel(r.mk);if(m)o[r.mk]=`${r.mk.padEnd(14)} ${n(m.geo)} | High ${(m.lods||[]).map(n).join(' ')} | to the pixel ${(m.afar||[]).map(n).join(' ')} | shown ${n(r.mesh?.geometry)}`;}
    return Object.values(o).join('\n');},[v,+E.WAIT||12]));
  for(const kind of ['without','with']){
    const t=await lab.page.evaluate(async kind=>{
      const D=lab.R._dbg;for(const r of D.bRecs.values()){const m=lab.assets.getModel(r.mk);if(!m)continue;m.kept||=m.afar;m.afar=kind==='with'?m.kept:null;r.lodSource=null;}
      await draw(1.5);let most=0;for(let i=0;i<4;i++){await draw(.02);most=Math.max(most,lab.R.stats.tris);}return most;},kind);
    await lab.page.screenshot({path:`${out}/${v}-${kind}.png`});console.log(kind+' '+(t/1e6).toFixed(2)+'M triangles');
  }
}
await lab.close();
