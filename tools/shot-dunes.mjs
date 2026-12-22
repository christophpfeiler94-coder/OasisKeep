// Photograph the dunes in the real renderer, and count what they cost: SHOTS=dir node tools/shot-dunes.mjs (needs Chrome).
// VIEWS=near,normal,far,low picks the pictures (map:view picks another map), PREFIX names the files, SEED the battle,
// SIZE=1280x800 the window, PROFILE=High the quality. AT=x,y looks at one spot, else the thickest dunes away from the keeps.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const E=process.env,views=(E.VIEWS||'near,normal,far,low,crest').split(',');
const [width,height]=(E.SIZE||'1280x800').split('x').map(Number);
// [distance, pitch, yaw, light, extra]
const V={near:[8,.5,.6,'Daylight'],normal:[30,.93,.6,'Daylight'],mid:[17,.7,.6,'Daylight'],far:[60,.8,.6,'Daylight'],
  low:[26,.62,.6,'Sunset'],crest:[13,.32,1.5,'Sunset'],back:[17,.6,3.7,'Daylight'],night:[24,.8,.6,'Moonlight'],
  men:[11,.55,.6,'Daylight','men'],wall:[13,.6,.6,'Daylight','town'],top:[34,1.45,0,'Daylight'],storm:[22,.6,.6,'Daylight','storm'],
  overview:[80,1.35,0,'Daylight','middle'],macro:[4,.42,.6,'Daylight'],noon:[22,.8,-1.2,'Daylight']};
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width,height}});
  page.setDefaultTimeout(420000);
  page.on('console',e=>{if(e.type()==='warning'&&!/ReadPixels/.test(e.text()))console.log('warn:',e.text().slice(0,300));});
  await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');});
  await page.waitForFunction(()=>assets.modelsReady());
  await page.evaluate(async([profile])=>{
    const {app}=window,R=app.R;window.core=await import('./src/core.js');app.start();
    R.setProfile(profile);R.setResolution('native');R.setShadows('on');
    const c=R._dbg.renderer.domElement;document.body.append(c);Object.assign(c.style,{position:'fixed',inset:'0',zIndex:99999});
    window.shot=(x,z,d,yaw,pitch,light)=>{R.lightOverride(light);Object.assign(R.cam,{x,y:z,dist:d,yaw,pitch});
      for(let i=0;i<2;i++)R.frame(app.state,.04,.05);const {tris,calls,renderMs,syncMs}=R.stats;return {tris,calls,renderMs:Math.round(renderMs),syncMs:Math.round(syncMs)};};
    // whole frame, every pass: draw calls, triangles, and milliseconds until the pixels are there (median of 5)
    const gl=R._dbg.renderer.getContext(),px=new Uint8Array(4),sum={calls:0,tris:0};
    for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=gl[k].bind(gl),at=k.startsWith('drawE')?1:2,many=k.endsWith('d')?(at===1?4:3):0;
      gl[k]=(...a)=>{if(a[0]===gl.TRIANGLES){sum.calls++;sum.tris+=a[at]/3*(many?a[many]:1);}return f(...a);};}
    window.cost=()=>{const ms=[];for(let i=0;i<9;i++){sum.calls=sum.tris=0;const t=performance.now();R.frame(app.state,.04,.05);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);ms.push(performance.now()-t);}
      ms.sort((a,b)=>a-b);return {calls:sum.calls,tris:Math.round(sum.tris),ms:Math.round(ms[4])};};
    // the spot with the most dune sites round it, well away from every keep
    window.spot=()=>{const s=app.state,D=R.scenery.duneSites;let best=[64,64],n=-1;
      for(const d of D){if(s.lords.some(l=>Math.hypot(l.x-d.x,l.y-d.y)<18)||d.x<14||d.y<14||d.x>114||d.y>114)continue;
        let k=0;for(const e of D)k+=(e.w||1)*Math.max(0,1-Math.hypot(e.x-d.x,e.y-d.y)/13);if(k>n){n=k;best=[d.x,d.y];}}
      return best;};
  },[E.PROFILE||'High']);
  let map='';
  for(const v of views){
    const [id,name]=v.includes(':')?v.split(':'):['twin-oases',v],[d,pitch,yaw,light,extra]=V[name];
    if(id!==map){map=id;await page.evaluate(([m,seed])=>{app.setSkirmish({map:m},seed);app.start();app.R.frame(app.state,.04,.05);},[id,+E.SEED||1234]);await page.waitForTimeout(1500);}
    const at=E.AT?E.AT.split(',').map(Number):extra==='middle'?[64,64]:await page.evaluate(()=>spot());
    await page.evaluate(([extra,[x,y]])=>{const s=app.state;s.storm=extra==='storm'?s.time+60:0;
      if(extra==='men'&&!s.shotMen){s.shotMen=1;
        ['archer','spearman','swordsman','horsearcher','camelknight','archer','spearman','catapult'].forEach((k,i)=>{const u=core.spawnUnit(s,k,0,x-2.6+(i%4)*1.7,y-1.3+(i>>2)*2.4);u.dir=.5;});}
      if(extra==='town')for(const [dx,dy] of [[-6,5],[-3,6],[4,6],[7,3],[7,-1]])core.placeBuilding(s,'hovel',Math.round(x+dx),Math.round(y+dy),0,{free:true});
    },[extra||'',at]);
    const a=[...at,d,yaw,pitch,light];
    await page.evaluate(a=>shot(...a),a);await page.waitForTimeout(1300);
    const row=await page.evaluate(a=>shot(...a),a);
    if(E.COST)Object.assign(row,await page.evaluate(()=>cost()));
    console.log(v,at.map(n=>+n.toFixed(1)).join(','),JSON.stringify(row));
    await page.screenshot({path:`${E.SHOTS||'.'}/${E.PREFIX||''}${v.replace(':','-')}.png`});
  }
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
