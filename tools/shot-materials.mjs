// The pilot of the material library, photographed in the game: SHOTS=dir node tools/shot-materials.mjs [name ...] (needs Chrome).
// Same place, camera, sun and settings each run, so pictures from two checkouts can be laid side by side.
// VIEWS=game,near,close picks the distances; HOUR=dusk|night moves the sun; WEATHER=rain|snow; TEAM=1 shows an enemy's; PROFILE=Low|Medium;
// PREFIX names the files. BENCH=1 lays all pieces side by side instead and prints what a frame of them costs.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const PILOT={tower:'tower',wall:'wall',home:'hovel',bakery:'bakery',crates:'crates',well:'well',mausoleum:'mausoleum'};
const names=process.argv.slice(2),types=(names.length?names:Object.keys(PILOT)).map(n=>[n,PILOT[n]||n]),views=(process.env.VIEWS||'game,near,close').split(',');
const V={game:[.75,.85,2.4],near:[.45,.55,1],back:[Math.PI+.6,.6,1],close:[.35,.38,.42]};
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1000,height:750}});
  page.setDefaultTimeout(300000);
  page.on('console',e=>{if(e.type()==='warning')console.log('warn:',e.text().slice(0,300));});
  const models=types.map(t=>t[1]).filter(t=>t!=='crates');
  await page.evaluate(async t=>{window.assets=await import('./src/render-assets.js');for(const k of t)assets.wantModel(k);},models);
  await page.waitForFunction(t=>assets.modelsReady()&&t.every(k=>assets.getModel(k)),models);
  await page.evaluate(async()=>{ // the full sheets, where this checkout has them
    const wait=async(file,name)=>{try{const m=await import('./src/'+file);await m[name]();}catch{}};
    await Promise.all([wait('scan-library.js','scanDetail'),wait('civic-materials.js','civicDetail'),wait('fort-stone.js','fortDetail')]);
  });
  await page.evaluate(async ([hour,weather,profile])=>{
    const {app}=window,s=app.state,R=app.R;const {TERRAIN}=await import('./src/defs.js');
    window.core=await import('./src/core.js');app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;
    s.navVersion++;s.mapVersion++;s.time={dusk:200,night:300}[hour]||30;s.fires=[];
    if(weather==='snow')s.snowStart=s.time-30;if(weather)s[weather+'Until']=s.time+600;
    R.setProfile(profile);R.setResolution('native');R.setShadows('on');
    const c=R._dbg.renderer.domElement;document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});
    window.shot=(x,z,d,yaw,pitch)=>{Object.assign(R.cam,{x,y:z,dist:d,yaw,pitch});for(let i=weather?60:2;i--;)R.frame(s,weather?.4:.04,.05);};
  },[process.env.HOUR||'',process.env.WEATHER||'',process.env.PROFILE||'High']);
  if(process.env.BENCH){
    const row=await page.evaluate(async list=>{
      const s=app.state,R=app.R,info=R._dbg.renderer.info;let x=44;
      for(const [,t] of list){const b=core.placeBuilding(s,t==='crates'?'market':t,x,50,0,{free:true});b.raisedAt=null;b.works=1;x+=b.w+1;}
      const draw=()=>shot((44+x)/2-3,48,16,.5,.7),gl=R._dbg.renderer.backend.gl;draw();await new Promise(r=>setTimeout(r,9000));
      for(let i=0;i<4;i++)draw();
      const px=new Uint8Array(4),times=[];
      for(let i=0;i<24;i++){const t=performance.now();R.frame(s,.04,.05);if(gl){gl.finish();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);}times.push(performance.now()-t);await new Promise(r=>setTimeout(r));}
      times.sort((a,b)=>a-b);info.reset();R.frame(s,.04,.05);
      const stats=R.stats||{},mem=info.memory;
      return {medianMs:+times[12].toFixed(1),drawCalls:stats.calls??info.render.drawCalls,triangles:stats.tris??info.render.triangles,textures:mem.textures,textureMB:+((mem.texturesSize||0)/1048576).toFixed(1),programs:mem.programs};
    },types);
    console.log('bench',JSON.stringify(row));
  }else for(const [name,type] of types){
    const at=await page.evaluate(([type,team])=>{const s=app.state;s.buildings.clear();s.map.occ.fill(0);s.navVersion++;s.mapVersion++;
      const put=(t,x,y)=>{const b=core.placeBuilding(s,t,x,y,team,{free:true});b.raisedAt=null;b.works=1;return b;};
      if(type==='wall'){for(let i=0;i<5;i++)put('wall',58+i,50);return {x:60.5,z:50.5,w:1.6};}
      if(type==='crates'){put('market',60,50);return {x:61,z:51.8,w:1};}
      const b=put(type,60,50);return {x:60+b.w/2,z:50+b.h/2,w:b.w};},[type,+process.env.TEAM||0]);
    for(const v of views){const [yaw,pitch,k]=V[v],a=[at.x-.5*Math.sin(yaw),at.z-.5*Math.cos(yaw),(at.w*1.5+2.2)*k,yaw,pitch];
      await page.evaluate(a=>shot(...a),a);await page.waitForTimeout(v===views[0]?6000:900);await page.evaluate(a=>shot(...a),a);
      await page.screenshot({path:`${process.env.SHOTS||'.'}/${process.env.PREFIX||''}${name}-${v}.png`});}
    console.log('shot',name);
  }
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
