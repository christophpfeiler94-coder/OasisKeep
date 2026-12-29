// What each part of the picture costs on this graphics card: node tools/fidelity/dials.mjs [view ...]. SIZE, MODE as in bench.mjs, ONLY=ao,contact
// Every setting is measured between two runs of the untouched picture, so that a machine growing hot does not count against it.
import { openLab } from './lab.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const E=process.env,[width,height]=(E.SIZE||'2560x1440').split('x').map(Number),mode=E.MODE||'ultra',views=process.argv.slice(2);if(!views.length)views.push('slice','battle');
const lab=await openLab({width,height,mode,profile:E.PROFILE||'High',vsync:false,quiet:true}),rows=[];
await lab.page.evaluate(async mode=>{
  const R=lab.R,D=R._dbg,q=D.renderer.backend.device.queue,s=()=>lab.app.state,post=D.post,look=mode==='ultra'?(await import('/src/ultra/look.js')).ultraLook:null;
  const set=(change)=>{const l=look({sun:()=>D.sun,effects:R.ultraOptions?.effects||'high'});change(l);post.setLook(l);};
  const contact=(f)=>[()=>set(l=>{const c=l.contact;l.contact=(d,k)=>{const n=c(d,k);f(n);return n;};}),()=>set(()=>{})];
  const gtao=(k,v)=>{let was;return [()=>{const g=post.gtao;if(k==='samples'){was=g.samples.value;g.samples.value=v;}else Object.defineProperty(g,'resolutionScale',{configurable:true,get:()=>v,set(){}});},
    ()=>{const g=post.gtao;if(k==='samples')g.samples.value=was;else {delete g.resolutionScale;g.resolutionScale=.5;}}];};
  let ao,frame;
  window.dials={
    storeSamples:[()=>{post.thrift.samples=false;post.release();},()=>{post.thrift.samples=true;post.release();}],deepDepth:[()=>{post.thrift.depth=false;post.release();},()=>{post.thrift.depth=true;post.release();}],
    ao:[()=>{ao=R.ao;R.setAO('Off');},()=>R.setAO(ao)],ao5:gtao('samples',5),ao40:gtao('scale',.4),
    ...(look?{contact:[()=>set(l=>{l.contact=null;}),()=>set(()=>{})],contact35:contact(n=>{n.resolutionScale=.35;}),contactQ2:contact(n=>{n.quality.value=.2;}),
      glow:[()=>set(l=>{l.glow=null;}),()=>set(()=>{})]}:{}),
    shadows:[()=>R.setShadows('off'),()=>R.setShadows('on')],
    ...(D.cascades?{shadowsHeld:[()=>{const c=D.cascades;c.frame=()=>{for(const l of c.lights)l.shadow.needsUpdate=false;};},()=>{delete D.cascades.frame;}],}:{}),
    plants:[()=>{const c=D.scene.getObjectByName('Ultra ground cover');if(c)c.visible=false;},()=>{const c=D.scene.getObjectByName('Ultra ground cover');if(c)c.visible=true;}],
    noMSAA:[()=>R.setEffects('Off','Off'),()=>R.setEffects('MSAA','Off')],taau:[()=>R.setEffects('TAAU','Off'),()=>R.setEffects('MSAA','Off')],
    pixels85:[()=>{D.renderer.setPixelRatio(.85);},()=>{D.renderer.setPixelRatio(1);}],
  };
  window.time=async(n=24)=>{
    const a=[];for(let i=0;i<8+n;i++){const t=performance.now();s().events.length=0;R.frame(s(),1/60,1/60);await q.onSubmittedWorkDone();if(i>=8)a.push(performance.now()-t);if(i%8===7)await new Promise(requestAnimationFrame);}
    return a.sort((x,y)=>x-y)[n>>1];};
  window.wait=async sec=>{for(const end=performance.now()+sec*1000;performance.now()<end;){await new Promise(requestAnimationFrame);s().events.length=0;R.frame(s(),0,1/60);}};
},mode);
for(const v of views){
  await lab.page.evaluate(async v=>{lab.view(v);await wait(9);},v);
  const names=(E.ONLY?.split(','))||await lab.page.evaluate(()=>Object.keys(dials));
  for(const name of names){
    const r=await lab.page.evaluate(async name=>{
      const d=dials[name];if(!d)return null;
      try{const a=await time();d[0]();await wait(1.6);const b=await time();d[1]();await wait(1.6);const c=await time();return [a,b,c];}catch(e){return e.message;}},name);
    if(!Array.isArray(r)){console.log(v,name,r);continue;}
    const saves=(r[0]+r[2])/2-r[1];rows.push({mode,view:v,name,ms:r,saves});console.log(`${v.padEnd(10)}${name.padEnd(13)} untouched ${r[0].toFixed(1)} / ${r[2].toFixed(1)}  with ${r[1].toFixed(1)}  saves ${saves.toFixed(1)} ms`);
  }
}
mkdirSync('artifacts/fidelity',{recursive:true});writeFileSync(E.OUT||`artifacts/fidelity/dials-${mode}.json`,JSON.stringify(rows,null,1));
await lab.close();
