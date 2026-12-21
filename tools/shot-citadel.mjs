// Screenshots of the Ark Citadel (tools/citadel/) in the real renderer, next to the Meshy watchtower, bastion, walls
// and great gatehouse, with a lord's banner and the campfire. SHOTS=dir node tools/shot-citadel.mjs (needs Chrome).
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
ctx.on('console',e=>{if(e.type()==='error'||e.type()==='warning')console.log('console:',e.text().slice(0,300));});
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1280,height:800}});
  page.setDefaultTimeout(240000);
  await page.evaluate(async()=>{
    window.assets=await import('./src/render-assets.js');
    for(const k of ['arkkeep','watchtower','bastion','greatgate','wall','tower'])assets.wantModel(k);
  });
  await page.waitForFunction(()=>assets.modelsReady()&&['arkkeep','watchtower','bastion','greatgate'].every(k=>assets.getModel(k)));
  const info=await page.evaluate(async()=>{
    const {app}=window,s=app.state,R=app.R;
    const {placeBuilding}=await import('./src/core.js');
    const {TERRAIN,MAP_W}=await import('./src/defs.js');
    app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);
    s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;
    s.navVersion++;s.mapVersion++;s.time=0;
    s.lords[0].house='samanid'; s.lords[0].x=60; s.lords[0].y=50; s.keepId[0]=0; const k=placeBuilding(s,'keep',60,50,0,{free:true}); k.ark=true; s.keepId[0]=k.id; s.campfire={x:61,y:55}; s.fires=[s.campfire];
    placeBuilding(s,'watchtower',52,52,0,{free:true});
    placeBuilding(s,'bastion',51,46,0,{free:true});
    for(let x=66;x<72;x++)placeBuilding(s,'wall',x,54,0,{free:true});
    placeBuilding(s,'greatgate',72,53,0,{free:true});
    s.time=30;
    R.setProfile('High');R.setResolution('native');R.setShadows('on');
    const canvas=R._dbg.renderer.domElement;
    document.body.replaceChildren(canvas);
    Object.assign(canvas.style,{position:'fixed',inset:'0'});
    window.shot=(x,z,d,yaw,pitch)=>{Object.assign(R.cam,{x,y:z,dist:d,yaw,pitch});R.frame(s,.04,.05);R.frame(s,.04,.05);return R.stats.tris;};
    const m=assets.getModel('arkkeep');
    return {height:m.height,platform:m.platform,walk:m.walk,extent:m.extent,tris:m.geo.index.count/3};
  });
  console.log('citadel model',info);
  for(const [n,args] of Object.entries({close:[61.5,52.5,11,.5,.45],court:[61.5,51.3,5,0.3,.85],wide:[61.5,52,20,-.4,.6]})){
    await page.evaluate(a=>window.shot(...a),args); await page.waitForTimeout(1500);
    await page.evaluate(a=>window.shot(...a),args);
    await page.screenshot({path:(process.env.SHOTS||'.')+'/citadel-'+n+'.png'});
  }
  console.log('errors',errors);
}finally{await b.close();await game.close();}
