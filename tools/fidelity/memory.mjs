// Does the game give back what it no longer shows? Goes round the same scenes several times and lists what is new each time:
// node tools/fidelity/memory.mjs [seconds a scene]. After the first round nothing should be. API=webgl for a machine without a graphics card.
import { openLab } from './lab.mjs';
const lab=await openLab({width:640,height:360,api:process.env.API||'webgpu',mode:process.env.MODE||'high',profile:'High',vsync:false,quiet:true});const p=lab.page;
await p.evaluate(()=>{const M=lab.R._dbg.renderer.info,c=M.createTexture;window.T=new Map();const d=M.destroyTexture;M.createTexture=function(t){T.set(t,(T.get(t)||0)+1);return c.apply(this,arguments);};M.destroyTexture=function(t){T.delete(t);return d.apply(this,arguments);};});
const secs=+process.argv[2]||8;
for(let round=0;round<3;round++)for(const v of ['slice','battle','city','grove']){
 const r=await p.evaluate(async([v,secs])=>{lab.view(v);const t=performance.now();while(performance.now()-t<secs*1000){await new Promise(r=>setTimeout(r,20));lab.R.frame(lab.app.state,1/60,1/60);}
  const m=lab.R._dbg.renderer.info.memory;const by={};for(const x of T.keys()){const w=x.image?.width||0,h=x.image?.height||0,k=(x.name||x.constructor.name)+' '+w+'x'+h+'x'+(x.image?.depth||1)+' f'+x.format;by[k]=(by[k]||0)+1;}
  const was=window.was||{};const news=Object.entries(by).filter(([k,n])=>n>(was[k]||0)).map(([k,n])=>k+' +'+(n-(was[k]||0)));window.was=by;
  return [v,'tex',m.textures,'geo',m.geometries,Math.round((m.total||0)/1048576)+'MB','news '+news.length,news.slice(0,30).join('; ')].join(' ');},[v,secs]);
 console.log(round,r);
}
await lab.close();
