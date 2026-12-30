// Does the picture stand still when something new appears? node tools/fidelity/hitch.mjs
// Plays a large city with the real frame loop and the running simulation: switch the mode on, pan, zoom, new kinds of units, a battle with
// a burning house. MODES=high,ultra (High plays the same without a switch), SIZE=1200x760, LONG=33 lists frames longer than that,
// each with the script's share of it and what was new. OUT=file.json. WAITS=1 lists what stood in for or was left out while its shader was made. The size is small on purpose: what counts here is the
// longest frame, not the average one (bench.mjs).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { openLab } from './lab.mjs';
const E=process.env,[width,height]=(E.SIZE||'1200x760').split('x').map(Number),long=+E.LONG||33,out=E.OUT||'artifacts/fidelity/hitch.json',all=[];
for(const mode of (E.MODES||'high,ultra').split(',')){
  const lab=await openLab({width,height,mode:'high',quiet:true});
  try{
    const cdp=E.CPU&&await lab.page.context().newCDPSession(lab.page);if(cdp){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:500});await cdp.send('Profiler.start');}
    const r=await lab.page.evaluate(async([mode,part])=>{
      const L=window.lab,R=L.R,r3=R._dbg.renderer,dev=r3.backend.device,q=dev.queue,{tick:advance}=await import('/src/battle.js'),{STEP}=await import('/src/journal.js');
      let now={},frames=[],phase='';
      const add=(k,v=1)=>{now[k]=(now[k]||0)+v;};
      const wrap=(o,name,key,size)=>{const f=o[name];o[name]=function(...a){const t=performance.now(),x=f.apply(this,a);add(key);add(key+'Ms',performance.now()-t);if(size)add(key+'KB',size(a)/1024);return x;};};
      wrap(dev,'createRenderPipeline','pipe');wrap(dev,'createRenderPipelineAsync','pipeAsync');wrap(dev,'createShaderModule','shader');wrap(dev,'createBuffer','buffer',a=>a[0].size);
      wrap(dev,'createTexture','texture');wrap(q,'writeTexture','write',a=>(a[2].bytesPerRow||0)*Math.ceil(a[3].height/(/^(bc|astc|etc)/.test(a[0].texture.format)?4:1))*(a[3].depthOrArrayLayers||1));wrap(q,'copyExternalImageToTexture','image',a=>a[2].width*a[2].height*4||0);
      for(const n of ['copyExternalImageToTexture'])q[n]=(f=>function(...a){const z=a[2],t=performance.now(),x=f.apply(this,a),d=performance.now()-t;if(d>8)(now.what||=[]).push('IMAGE '+z.width+'x'+z.height+' '+(a[0].source.src||a[0].source.constructor.name).split('/').slice(-1)[0]+' '+d.toFixed(0));return x;})(q[n]);
      const nodes=r3._nodes;let depth=0;
      for(const k of ['getForRender'])if(nodes[k]){const f=nodes[k];nodes[k]=function(o,...a){const had=nodes.get(o).nodeBuilderState!==undefined;if(had)return f.call(this,o,...a);const t=performance.now(),x=f.call(this,o,...a);const d=performance.now()-t;add('build');add('buildMs',d);if(d>2)(now.what||=[]).push((o.material.userData?.ultraOf?'ultra ':'')+(o.material.name||o.material.type)+'/'+(o.object.name||o.object.type)+' '+d.toFixed(0));return x;};}
      const s=()=>L.app.state;let was='',acc=0,last=0,mix=0,stop=false,move=()=>{};const t00=performance.now();
      const tick=t=>{
        if(stop)return;requestAnimationFrame(tick);
        const gap=last?t-last:0;last=t;if(gap&&frames.length)frames.at(-1).gap=gap;
        const a=performance.now(),real=Math.min(.1,gap/1000);now={};acc+=real;
        for(let n=0;acc>=STEP&&n<6;n++){advance(s());acc-=STEP;}if(acc>STEP*2)acc=0;
        const sim=performance.now()-a;
        if(s().events.length){R.handleEvents(s());s().events.length=0;}
        move(real);R.frame(s(),real,real,acc);
        const mode=[R.lowQuality?'LOW':'',R.pixelRatio.toFixed(2),R._dbg.post?.active,r3.shadowMap.enabled?'':'noshadow'].join(' ');if(mode!==was){if(was)(now.what||=[]).unshift('CHANGE '+was+' > '+mode);was=mode;}
        const f={phase,held:!!document.querySelector('canvas[aria-hidden]'),at:a-t00,sim,js:performance.now()-a,wait:R._dbg.pacer?.waiting||0,gone:R._dbg.pacer?.missing||0,...now};frames.push(f);
        q.onSubmittedWorkDone().then(()=>{f.gpu=performance.now()-a;});
      };
      const hold=ms=>new Promise(d=>setTimeout(d,ms));
      L.view('city');await L.settle(4,false);Object.assign(s(),{over:null});
      requestAnimationFrame(tick);
      (await import('/src/render-assets.js')).arrivals.calm=true;             // as once the player is in (main.js)
      phase='before';await hold(1500);
      phase='switch';const ts=performance.now();if(mode==='ultra')await R.setFidelity('ultra',{scale:'native'});const took=performance.now()-ts;await hold(9000);
      const cam=R.cam;let t=0;
      const waits={};if(R._dbg.pacer)R._dbg.pacer.watch=(o,m,c,pass,f,l)=>{const src=r3._currentSourceMaterial||m,t=r3.getRenderTarget(),k=[phase,c===R._dbg.camera?'main':src===m?'mirror '+t?.width:'shadow',src.name||src.type,o.type,'card '+(f>3?'busy':'free'),l>0?'time left':'no time'].join(' ');waits[k]=(waits[k]||0)+1;};
      phase='pan';move=d=>{t+=d;cam.x=63+Math.sin(t*1.1)*17;cam.y=63+Math.sin(t*.7)*15;cam.dist=24;};await hold(5500);
      phase='zoom';t=0;move=d=>{t+=d;cam.x=62;cam.y=66;cam.dist=8+18*Math.abs(Math.cos(t*.9));cam.yaw=.6+t*.12;};await hold(4500);
      phase='units';move=()=>{};Object.assign(cam,{x:63,y:67,dist:13,yaw:.6});
      for(const [i,k] of L.troops.entries()){L.man(s(),k,59+i%5*1.4,65+(i/5|0)*1.3,1.4,{anim:i%2?'walk':'idle'});await hold(330);}
      await hold(1500);
      phase='battle';cam.dist=17;
      for(let i=0;i<30;i++){const k=['swordsman','spearman','halberdier','archer','immortal','camelknight'][i%6];L.man(s(),k,56+i%10*1.2,67+(i/10|0),1.5,{anim:'attack',cd:.2});L.man(s(),k,56+i%10*1.2,70.4+(i/10|0),-1.5,{anim:'attack',cd:.3},1);}
      const realm=await import('/src/realm.js');let n=0;for(const b of s().buildings.values())if(Math.hypot(b.x-63,b.y-67)<9&&b.type!=='road'&&n<3){n++;realm.ignite(s(),b);}
      await hold(8000);stop=true;await hold(300);frames.pop();
      return {waits,frames,took,fid:R.fidelity};
    },[mode]);
    if(cdp){
      // Script time by function, only from stretches where the script ran for more than 25 ms without a pause.
      const {profile:P}=await cdp.send('Profiler.stop'),by=new Map(P.nodes.map(n=>[n.id,n])),up=new Map();for(const n of P.nodes)for(const c of n.children||[])up.set(c,n.id);
      const own=new Map(),all=new Map(),name=n=>n.callFrame.functionName+' '+n.callFrame.url.split('/').slice(-1)[0]+':'+n.callFrame.lineNumber;
      let run=[],len=0;const flush=()=>{if(len>25000)for(const [id,d] of run){const seen=new Set();own.set(name(by.get(id)),(own.get(name(by.get(id)))||0)+d);for(let k=id;k;k=up.get(k)){const w=name(by.get(k));if(!seen.has(w)){seen.add(w);all.set(w,(all.get(w)||0)+d);}}}run=[];len=0;};
      P.samples.forEach((id,i)=>{const d=P.timeDeltas[i+1]||0;if(/^\((idle|program)\)/.test(by.get(id).callFrame.functionName)&&d>200){flush();return;}run.push([id,d]);len+=d;});flush();
      const top=(m,n)=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>'    '+(v/1000).toFixed(0).padStart(6)+' ms '+k).join('\n');
      console.log('own time\n'+top(own,28)+'\nwith what it calls\n'+top(all,70));
    }
    const held=r.frames.filter(x=>x.held);if(held.length)console.log(`held picture ${((held.at(-1).at-held[0].at)/1000).toFixed(2)} s, ${held.length} frames; long frames behind it are marked =`);
    const names=['switch','pan','zoom','units','battle'];
    console.log(`\n${mode.toUpperCase()} (${r.fid}) switch call ${r.took.toFixed(0)} ms`);
    for(const p of names){
      const f=r.frames.filter(x=>x.phase===p&&x.gap&&!x.held),g=f.map(x=>x.gap).sort((a,b)=>a-b),sum=k=>f.reduce((n,x)=>n+(x[k]||0),0);
      console.log(p.padEnd(8),`frames ${g.length} median ${g[g.length>>1]?.toFixed(0)} longest ${g.slice(-4).reverse().map(x=>x.toFixed(0)).join(' ')} ms | over 33: ${g.filter(x=>x>34).length} over 50: ${g.filter(x=>x>51).length} over 100: ${g.filter(x=>x>100).length} | waiting ${Math.max(0,...f.map(x=>x.wait||0))}, ${f.filter(x=>x.wait).length} frames, not drawn ${Math.max(0,...f.map(x=>x.gone||0))}, ${f.filter(x=>x.gone).length} frames | pipelines ${sum('pipe')}+${sum('pipeAsync')} beside (${sum('pipeMs').toFixed(0)} ms) builds ${sum('build')} (${sum('buildMs').toFixed(0)} ms) textures ${sum('texture')} written ${((sum('writeKB')+sum('imageKB'))/1024).toFixed(1)} MB`);
    }
    const f1=x=>x?.toFixed?.(0)??'-';
    for(const x of r.frames.filter(x=>x.gap>long+1&&x.phase!=='before').sort((a,b)=>b.gap-a.gap).slice(0,+E.TOP||14))
      console.log(` ${x.held?'=':' '}${x.phase} +${(x.at/1000).toFixed(1)}s ${f1(x.gap)} ms | script ${f1(x.js)} (sim ${f1(x.sim)}) card ${f1(x.gpu)} | build ${x.build||0}/${f1(x.buildMs)} wait ${x.wait||0} pipe ${x.pipe||0}+${x.pipeAsync||0}/${f1(x.pipeMs)} shader ${x.shader||0}/${f1(x.shaderMs)} tex ${x.texture||0} write ${f1(x.writeKB)}KB/${f1(x.writeMs)} image ${f1(x.imageKB)}KB buffer ${x.buffer||0}/${f1(x.bufferKB)}KB ${(x.what||[]).slice(0,4).join(', ')}`);
    if(E.WAITS)console.log('waited\n'+Object.entries(r.waits).sort((a,b)=>b[1]-a[1]).slice(0,30).map(([k,v])=>'  '+v+' '+k).join('\n'));
    if(lab.problems.length)console.log('problems:',[...new Set(lab.problems)].slice(0,4).join(' // ').slice(0,600));
    all.push({mode,...r});
  }finally{await lab.close();}
}
mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify({size:width+'x'+height,all}));
