// Photograph aqueducts over streets in the real renderer: SHOTS=dir node tools/shot-aqueduct.mjs [1 2 3] (levels of Masonry; needs Chrome).
// VIEWS=wide,one,low,two,along picks the angles.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const levels=(process.argv.length>2?process.argv.slice(2):['1']).map(Number),views=(process.env.VIEWS||'wide,one,low,two,along').split(',');
const V={wide:[60,53.5,13,.5,.7],one:[54.5,50.5,3.6,.5,.5],low:[54.5,50.5,2.6,.25,.1],two:[59,50.5,4.2,.4,.45],along:[66,53,5,.6,.5]};
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1100,height:700}});
  page.setDefaultTimeout(240000);
  await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');});
  await page.evaluate(()=>assets.wantUnit('swordsman'));
  await page.waitForFunction(()=>assets.modelsReady()&&assets.getUnitModel('swordsman'));
  await page.evaluate(async()=>{
    const {app}=window,s=app.state,R=app.R,{TERRAIN}=await import('./src/defs.js'),core=await import('./src/core.js'),{updateWater}=await import('./src/water.js');
    app.start();s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;s.fires=[];s.time=326;
    const put=(type,x,y)=>{const b=core.placeBuilding(s,type,x,y,0,{free:true});if(!b)throw Error(`No place for ${type} at ${x}, ${y}`);b.raisedAt=null;return b;};
    put('stockpile',54,56);put('stockpile',58,56);put('well',50,50);
    for(let y=45;y<56;y++)for(const x of [54,58,59])put('road',x,y);
    for(let x=51;x<67;x++)put('aqueduct',x,50);
    for(let y=51;y<58;y++)put('aqueduct',66,y);
    for(let y=52;y<57;y++)put('road',66,y);for(let x=60;x<66;x++)put('road',x,53);
    updateWater(s,1);s.navVersion++;s.mapVersion++;
    for(const [x,y,dir] of [[54.5,50.4,Math.PI/2],[54.3,52,-Math.PI/2],[58.5,50.6,Math.PI/2],[66.5,54.2,Math.PI/2]]){const u=core.spawnUnit(s,'swordsman',0,x,y);if(u)u.dir=dir;}
    R.setProfile('High');R.setResolution('native');R.setShadows('on');R.setDetail('max');
    const c=R._dbg.renderer.domElement;document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});
    window.shot=([x,z,dist,yaw,pitch],dt=0)=>{Object.assign(R.cam,{x,y:z,dist,yaw,pitch});R.frame(s,dt,dt,.016);};
    window.study=n=>{((s.research??={})[0]??={}).roads=n;};
  });
  for(const n of levels){
    await page.evaluate(n=>study(n-1),n);
    for(let i=0;i<12;i++){await page.evaluate(a=>shot(a,.05),V.one);await page.waitForTimeout(300);}
    for(const v of views){
      for(let i=0;i<4;i++){await page.evaluate(a=>shot(a,.001),V[v]);await page.waitForTimeout(200);}
      await page.screenshot({path:`${process.env.SHOTS||'.'}/aqueduct${n}-${v}.png`});
    }
  }
  if(errors.length){console.log('errors',errors.slice(0,5));process.exitCode=1;}
}finally{await b.close();await game.close();}
