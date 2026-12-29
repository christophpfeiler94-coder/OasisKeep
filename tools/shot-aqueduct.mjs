// Photograph aqueducts over streets in the real renderer: SHOTS=dir node tools/shot-aqueduct.mjs [1 2 3] (levels of Masonry; needs Chrome).
// VIEWS=wide,one,low,two,along,works,tank,noria,tap,well,gate picks the angles.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const levels=(process.argv.length>2?process.argv.slice(2):['1']).map(Number),views=(process.env.VIEWS||'wide,one,low,two,along').split(',');
const V={wide:[60,53.5,13,.5,.7],one:[54.5,50.5,3.6,.5,.5],low:[56.8,50,6.2,.3,.2],two:[59,50.5,4.2,.4,.45],along:[66,53,5,.6,.5],works:[52,62,10,.5,.6],tank:[54,62,5.5,.5,.45],noria:[47,62,4.5,.6,.35],tap:[66.5,57.5,4,.5,.4],well:[51,50.5,3.4,.5,.4],gate:[59,62.5,5,-.3,.5]};
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1100,height:700}});
  page.setDefaultTimeout(240000);
  await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');});
  await page.evaluate(()=>{for(const k of ['swordsman','spearman'])assets.wantUnit(k);for(const k of ['crown-reservoir2','crown-reservoir3','reservoir2','reservoir3'])try{assets.wantModel(k);}catch{}});
  await page.waitForFunction(()=>assets.modelsReady()&&['swordsman','spearman'].every(assets.getUnitModel));
  await page.evaluate(async STAGE=>{
    const {app}=window,s=app.state,R=app.R,{TERRAIN,MAP_W}=await import('./src/defs.js'),core=await import('./src/core.js'),{updateWater}=await import('./src/water.js');
    app.start();s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;s.fires=[];s.time=326;
    for(const l of s.lords)l.x=56,l.y=56; // no ruins in the picture
    const put=(type,x,y)=>{const b=core.placeBuilding(s,type,x,y,0,{free:true});if(!b)throw Error(`No place for ${type} at ${x}, ${y}`);b.raisedAt=null;return b;};
    put('stockpile',54,56);put('stockpile',58,56);put('well',50,50);
    for(let y=45;y<56;y++)for(const x of [54,58,59])put('road',x,y);
    for(let x=51;x<67;x++)put('aqueduct',x,50);
    for(let y=51;y<58;y++)put('aqueduct',66,y);
    for(let y=52;y<57;y++)put('road',66,y);for(let x=60;x<66;x++)put('road',x,53);
    for(let y=58;y<67;y++)s.map.terrain[y*MAP_W+45]=TERRAIN.WATER;for(let x=46;x<53;x++)put('aqueduct',x,62);const tank=put('reservoir',53,61);tank.stored=80;tank.stage=STAGE;for(let x=55;x<60;x++)put('aqueduct',x,62);put('keep',60,61);
    updateWater(s,1);s.navVersion++;s.mapVersion++;
    for(const [x,y,dir,k='swordsman'] of [[54.5,50.4,Math.PI/2],[54.3,52,-Math.PI/2],[58.5,50.6,Math.PI/2],[66.5,54.2,Math.PI/2],[59.5,50.5,Math.PI/2,'spearman'],[52,50.5,0,'spearman']]){const u=core.spawnUnit(s,k,0,x,y);if(u)u.dir=dir;}
    R.setProfile('High');R.setResolution('native');R.setShadows('on');R.setDetail('max');
    const c=R._dbg.renderer.domElement;document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});
    window.shot=([x,z,dist,yaw,pitch],dt=0)=>{Object.assign(R.cam,{x,y:z,dist,yaw,pitch});R.frame(s,dt,dt,.016);};
    window.study=n=>{((s.research??={})[0]??={}).roads=n;};
  },levels[0]);
  await page.evaluate(a=>{for(let i=0;i<3;i++)shot(a,.05);},V.wide);await page.waitForTimeout(15000); // soldiers and the crown of the cistern arrive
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
