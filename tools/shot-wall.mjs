// Photograph the town wall of all three levels in the real renderer: SHOTS=dir node tools/shot-wall.mjs [1 2 3] (needs Chrome).
// VIEWS=wide,near,corner,broad,slant,top picks the angles; RIVAL=1 gives it to another lord; PEOPLE=1 puts archers on it; BROKEN=1 breaches it; GROW=1.5 stops the masons after so many seconds.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const levels=process.argv.slice(2).map(Number),views=(process.env.VIEWS||'wide,near').split(','),grow=+process.env.GROW||0;
const V={wide:[62,52.5,12,.4,.75],near:[66.5,50.5,3.4,.35,.5],corner:[69,51,3.4,.75,.6],broad:[57,53.5,4.6,.5,.65],slant:[62,57.5,4.4,.3,.6],top:[67,50.5,3.2,.2,1.2]};
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1000,height:650}});
  page.setDefaultTimeout(240000);
  page.on('console',e=>{if(e.type()==='warning'||e.type()==='error')console.log(e.type(),e.text().slice(0,200));});
  await page.evaluate(async t=>{window.assets=await import('./src/render-assets.js');for(const n of t)if(n>1)for(const k of ['wall','stairs'])assets.wantModel(k+n);},levels);
  await page.waitForFunction(t=>assets.modelsReady()&&t.every(n=>n<2||['wall','stairs'].every(k=>assets.getModel(k+n))),levels);
  await page.evaluate(async([people,rival,broken])=>{
    const {app}=window,s=app.state,R=app.R;const {TERRAIN,MAP_W}=await import('./src/defs.js'),PLAYER=rival?1:0;
    const core=await import('./src/core.js');app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;s.fires=[];s.time=30;
    const put=(type,x,y,o={})=>Object.assign(core.placeBuilding(s,type,x,y,PLAYER,{free:true})||{},{raisedAt:null,works:1},o);
    const line=(x0,y0,x1,y1)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));for(let i=0;i<=n;i++)put('wall',x0+Math.round((x1-x0)*i/n),y0+Math.round((y1-y0)*i/n));};
    put('tower',55,49);put('gatehouse',62,50);line(57,50,61,50);line(63,50,69,50);line(69,51,69,56);line(65,46,65,49);  // a run with a tower and a gate, a corner, a T
    line(54,52,58,52);line(54,53,58,53);line(54,54,58,54);line(60,56,63,59);put('stairs',67,51,{rot:1});put('stairs',59,53,{rot:2}); // a broad wall, a slanting one, stairs onto both
    if(broken){let k=0;for(const b of s.buildings.values())if(b.type==='wall'&&k++%3===1)b.hp=b.maxHp*(k%2?.55:.2);}
    if(people)for(let i=0;i<9;i++)core.spawnUnit?.(s,'archer',PLAYER,63.5+i*.7,50.5);
    s.navVersion++;s.mapVersion++;s.irrVersion=(s.irrVersion||0)+1;
    R.setProfile('High');R.setResolution('native');R.setShadows('on');
    const c=R._dbg.renderer.domElement;document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});
    window.shot=([x,z,dist,yaw,pitch],dt=0)=>{Object.assign(R.cam,{x:x-.2*Math.sin(yaw),y:z-.2*Math.cos(yaw),dist,yaw,pitch});R.frame(s,dt,dt,.016);};
    window.study=n=>{((s.research??={})[PLAYER]??={}).roads=n;};
  },[!!process.env.PEOPLE,!!process.env.RIVAL,!!process.env.BROKEN]);
  for(const n of levels){
    await page.evaluate(n=>study(n-1),n);
    for(let i=0;i<4;i++){await page.evaluate(a=>shot(a,.05),V.wide);await page.waitForTimeout(250);}
    if(grow&&n>1)await page.evaluate(([a,t])=>{for(let i=0;i<8;i++)shot(a,t/8);},[V.wide,grow]);else await page.evaluate(a=>{for(let i=0;i<6;i++)shot(a,1);},V.wide);
    for(const v of views){for(let i=0;i<4;i++){await page.evaluate(a=>shot(a,.001),V[v]);await page.waitForTimeout(200);}
      await page.screenshot({path:`${process.env.SHOTS||'.'}/${process.env.PREFIX||''}wall${n}-${v}.png`});}
  }
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
