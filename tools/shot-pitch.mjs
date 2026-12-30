// Photograph pitch trenches in every way they can lie, in the real renderer: SHOTS=dir node tools/shot-pitch.mjs (needs Chrome).
// VIEWS=all,runs,slant,field,top picks the angles; LIT=1 sets them alight; TOWN=1 puts a slanting wall beside one and soldiers in it; PREFIX=before- names the pictures.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const views=(process.env.VIEWS||'all,runs,slant,field').split(',');
const V={all:[62,55,19,.35,.85],runs:[58,51,8,.35,.8],slant:[58.5,58,8,.35,.8],field:[67.5,53.5,8,.35,.8],top:[62,55,19,0,1.45]};
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1100,height:700}});
  page.setDefaultTimeout(240000);
  page.on('console',e=>{if(e.type()==='warning'||e.type()==='error')console.log(e.type(),e.text().slice(0,300));});
  await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');assets.wantModel('pitch');});
  await page.waitForFunction(()=>assets.modelsReady()&&assets.getModel('pitch'));
  await page.evaluate(async([lit,town])=>{
    const {app}=window,s=app.state,R=app.R;const {TERRAIN}=await import('./src/defs.js');
    const core=await import('./src/core.js'),realm=await import('./src/realm.js');app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;s.fires=[];s.time=30;
    const put=(x,y)=>Object.assign(core.placeBuilding(s,'pitch',x,y,0,{free:true})||{},{raisedAt:null,works:1});
    const row=(x0,y0,x1,y1)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));for(let i=0;i<=n;i++)put(x0+Math.round((x1-x0)*i/n),y0+Math.round((y1-y0)*i/n));};
    row(55,49,61,49);row(61,50,61,53);row(57,50,57,52);put(55,52);       // a run with a corner and a branch, one alone
    row(55,56,59,60);row(60,60,63,60);row(61,56,63,58);row(63,56,62,57); // a slanting run that goes on straight, two that cross
    row(66,49,70,49);row(66,50,70,50);                                   // two rows side by side
    for(let y=53;y<56;y++)row(66,y,69,y);row(70,56,72,58);               // a broad field, and a slanting run from its corner
    if(town){
      for(let i=0;i<4;i++)core.placeBuilding(s,'wall',56+i,56+i,0,{free:true});
      for(let i=0;i<5;i++)core.spawnUnit(s,'swordsman',0,[55.5,56,56.5,57.02,58.4][i],[56.5,57,57.5,57.98,59.4][i]);
    }
    if(lit)for(const b of s.buildings.values())realm.lightPitch(s,b);
    s.time+=lit?3:0;s.navVersion++;s.mapVersion++;
    R.setProfile('High');R.setResolution('native');R.setShadows('on');
    const c=R._dbg.renderer.domElement;document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});
    window.shot=([x,z,dist,yaw,pitch],dt=0)=>{Object.assign(R.cam,{x:x-.2*Math.sin(yaw),y:z-.2*Math.cos(yaw),dist,yaw,pitch});R.frame(s,dt,dt,.016);};
  },[!!process.env.LIT,!!process.env.TOWN]);
  for(let i=0;i<6;i++){await page.evaluate(a=>shot(a,.05),V.all);await page.waitForTimeout(250);}
  for(const v of views){
    for(let i=0;i<3;i++){await page.evaluate(a=>shot(a,.01),V[v]);await page.waitForTimeout(100);}
    await page.screenshot({path:`${process.env.SHOTS||'.'}/${process.env.PREFIX||''}pitch-${v}.png`});
  }
  console.log(await page.evaluate(()=>app.R.stats.tris),'triangles');
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
