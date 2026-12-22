// Photograph the fishing hut on a real shore, with the fisherman at work: SHOTS=dir node tools/shot-hut.mjs (needs Chrome).
// VIEWS picks the angles, PREFIX names the files, BOB=1 takes two pictures of the boat a few seconds apart,
// MODEL=file.js serves another export in place of assets/models/fishinghut.js (before/after pictures), OWNER=1 flies the enemy's colours.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
import { readFile } from 'node:fs/promises';
const views=(process.env.VIEWS??'front,back,left,right,wide,close,boat,top').split(',').filter(Boolean);
// yaw, pitch, distance, dx, dz from the middle of the plot
const V={front:[.35,.5,5.2,0,.2],back:[Math.PI+.5,.55,5.2,0,0],left:[-1.2,.45,5.2,0,.1],right:[1.35,.45,5.2,0,.1],wide:[.7,.8,13,0,0],game:[.7,.8,22,0,0],
  top:[.15,1.25,5.2,0,.2],close:[.3,.42,3,0,.35],jetty:[-.7,.4,2.6,-.2,.6],boat:[.75,.62,2,.45,.62],low:[.5,.16,3,.2,.6],bow:[1.7,.3,2,.45,.6],shop:[-.5,.4,2.6,-.1,0],yard:[2.4,.5,3,.3,-.3],stern:[-.5,.5,2,.45,.62],inside:[.75,1.1,1.6,.45,.62]};
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  if(process.env.MODEL)await ctx.route('**/assets/models/fishinghut.js*',async r=>r.fulfill({contentType:'text/javascript',body:await readFile(process.env.MODEL,'utf8')}));
  if(process.env.SPEC)await ctx.route('**/src/render-assets.js*',async r=>{const a=await r.fetch();await r.fulfill({response:a,body:(await a.text()).replace(/^  fishinghut: \{.*$/m,process.env.SPEC)});});
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1000,height:750}});
  page.setDefaultTimeout(240000);
  page.on('console',e=>{if(e.type()==='warning')console.log('warn:',e.text().slice(0,200));});
  await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');assets.wantModel('fishinghut');});
  await page.waitForFunction(()=>assets.modelsReady()&&assets.getModel('fishinghut'));
  const info=await page.evaluate(async ([man,own])=>{
    const {app}=window,s=app.state,R=app.R;const {TERRAIN,MAP_W,MAP_H}=await import('./src/defs.js');
    const core=await import('./src/core.js'),{WORK_SPOTS}=await import('./src/economy.js');app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;
    for(let y=51;y<74;y++)for(let x=40;x<82;x++)s.map.terrain[y*MAP_W+x]=TERRAIN.WATER;
    s.navVersion++;s.mapVersion++;s.time=30;s.fires=[];
    const b=core.placeBuilding(s,'fishinghut',60,50,+own,{free:true});b.raisedAt=null;b.works=1;
    if(man){const w=WORK_SPOTS.fishinghut,u=core.spawnUnit(s,'peasant',0,61+w.x,51+w.y);Object.assign(u,{job:b.id,inside:b.id,st:'work',anim:'work',floorH:w.h,dir:w.dir,x:61+w.x,y:51+w.y});b.worker=u.id;}
    R.setProfile('High');R.setResolution('native');R.setShadows('on');
    const c=R._dbg.renderer.domElement;document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});
    window.shot=(x,z,d,yaw,pitch,dt=.04)=>{Object.assign(R.cam,{x,y:z,dist:d,yaw,pitch});R.frame(s,dt,.05);R.frame(s,dt,.05);};
    const m=assets.getModel('fishinghut');
    return {rot:b.rot,tris:m.geo.index.count/3,height:m.height,parts:m.parts.map(p=>[p.node,p.geo.index.count/3,p.pivot.toArray()])};
  },[process.env.MAN!=='0',process.env.OWNER||0]);
  console.log(JSON.stringify(info));
  const take=async(v,name,dt)=>{const [yaw,pitch,d,dx,dz]=V[v],a=[61+dx,51+dz,d,yaw,pitch,dt];
    await page.evaluate(a=>shot(...a),a);await page.waitForTimeout(700);await page.evaluate(a=>shot(...a),a);
    await page.screenshot({path:`${process.env.SHOTS||'.'}/${process.env.PREFIX||''}${name}.png`});};
  for(const v of views)await take(v,v);
  if(process.env.BOB){ // hold the camera still and let time run
    const v=process.env.BOBVIEW||'bow',[yaw,pitch,d,dx,dz]=V[v],a=[61+dx,51+dz,d,yaw,pitch,.5];
    for(let k=0;k<3;k++)await page.evaluate(a=>shot(...a),a);
    for(let i=0;i<+process.env.BOB;i++){
      await page.evaluate(a=>shot(...a),a);
      console.log('boat',await page.evaluate(()=>{let q;const g=assets.getModel('fishinghut').parts[0].geo;app.R._dbg.scene.traverse(o=>{if(o.isMesh&&o.geometry===g)q=[...o.quaternion.toArray(),o.position.y].map(n=>+n.toFixed(4));});return q;}));
      await page.screenshot({path:`${process.env.SHOTS||'.'}/${process.env.PREFIX||''}bob${i}.png`});}
  }
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
