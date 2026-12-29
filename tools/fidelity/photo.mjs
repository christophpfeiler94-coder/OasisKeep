// Develops photographs of the staged scenes (src/darkroom.js) beside the same view of the game: node tools/fidelity/photo.mjs [view ...]
// SHOTS=dir, SIZE=1920x1080, SAMPLES=n (all when left out), LAYER=2048, API=webgpu|webgl, MODE=high|ultra, PROFILE=High, LENS='{"focus":"Centre"}',
// EYE='{"x":60,"y":66,"h":2,"yaw":0,"pitch":0.1,"fov":45}' for a camera of its own.
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { openLab } from './lab.mjs';
const E=process.env,[width,height]=(E.SIZE||'1920x1080').split('x').map(Number),out=E.SHOTS||'artifacts/photo';
const views=process.argv.slice(2);if(!views.length)views.push('slice','slicesunset','slicenight');
mkdirSync(out,{recursive:true});
const lab=await openLab({width,height,api:E.API||'webgpu',mode:E.MODE||'high',profile:E.PROFILE||'High'});
lab.page.setDefaultTimeout(0);
try{
  for(const v of views){
    const game=await lab.page.evaluate(async([v,wait,eye,optics])=>{
      lab.view(v);await lab.settle(wait,false);
      const flat=new Set(['wall','palisade','canal','road','aqueduct','reservoir']),end=performance.now()+90000;   // no grey boxes in the comparison
      while(performance.now()<end&&[...lab.R._dbg.bRecs.values()].some(r=>!r.real&&!flat.has(r.b.type)))await lab.settle(.5,false);
      lab.app.state.time=30;await lab.settle(.5);
      const {orbitEye}=await import('/src/flight.js'),film=(await import('/src/optics.js')).optics;lab.R.setEye({...orbitEye(lab.R.cam),...eye,optics:{...film,...optics}});await lab.settle(1);
      const still=lab.R.capture('screen');still.catch(()=>{});let blob=null;still.then(x=>blob=x);
      while(!blob)await lab.settle(.1);
      return new Promise(go=>{const f=new FileReader();f.onload=()=>go(f.result);f.readAsDataURL(blob);});
    },[v,+E.WAIT||8,JSON.parse(E.EYE||'{}'),JSON.parse(E.LENS||'{}')]);
    writeFileSync(`${out}/${v}-game.png`,Buffer.from(game.split(',')[1],'base64'));
    const r=await lab.page.evaluate(async([size,layer,most])=>{
      const job={layer},t0=performance.now();let first=0,n=0;
      const blob=await lab.R.develop(lab.app.state,size,job,done=>{first||=performance.now()-t0;n=done;if(done>=most)job.stop=true;});
      const ms=performance.now()-t0;
      return {n,first,ms,png:await new Promise(go=>{const f=new FileReader();f.onload=()=>go(f.result);f.readAsDataURL(blob);})};
    },[[width,height],+E.LAYER||2048,+E.SAMPLES||1e9]);
    writeFileSync(`${out}/${v}-photo.png`,Buffer.from(r.png.split(',')[1],'base64'));
    await sharp({create:{width:width*2+12,height,channels:3,background:'#fff'}}).composite([{input:`${out}/${v}-game.png`,left:0,top:0},{input:`${out}/${v}-photo.png`,left:width+12,top:0}])
      .jpeg({quality:88}).toFile(`${out}/${v}-pair.jpg`);
    console.log(v,`${r.n} samples, first after ${(r.first/1000).toFixed(1)} s, all ${(r.ms/1000).toFixed(1)} s, ${((r.ms-r.first)/Math.max(1,r.n-1)).toFixed(0)} ms each`);
    await lab.page.evaluate(()=>lab.R.setEye(null));
  }
  if(lab.problems.length)console.log('problems',[...new Set(lab.problems)].slice(0,8).map(x=>x.slice(0,500)));
}finally{await lab.close();}
