// Photograph the gates in the wall at all three levels of Masonry: SHOTS=dir node tools/shot-gate.mjs [1 2 3] (needs Chrome).
// STAGE=2 raises the great gate to a level of its own (PLAINWALL=1 leaves the study out).
// VIEWS=far,wide,high,front,back,side,top,great,greatback,greatside,turned picks the angles; RIVAL=1 gives it to another lord; PEOPLE=1 sends people through; BROKEN=1 damages it; GROW=1.5 stops the masons after so many seconds.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const levels=process.argv.slice(2).map(Number),views=(process.env.VIEWS||'front,great').split(','),grow=+process.env.GROW||0,stage=+process.env.STAGE||1;
const want=['wall','gatehouse','greatgate',...stage>1?['crown-greatgate'+stage]:[],...process.env.PLAINWALL?[]:levels.filter(n=>n>1).flatMap(n=>['wall'+n,'gatehouse'+n,'greatgate'+n])];
const V={far:[64,53,16,.5,.75],high:[60.5,48.5,7.5,.4,.45],wide:[64,51,11,.4,.7],front:[60.5,49.2,5.6,.4,.3],back:[60.5,51.8,5.6,Math.PI+.4,.3],side:[60.5,50.2,4.6,1.15,.4],top:[60.5,50.3,4.6,.3,1.1],great:[66.5,49.2,6.8,.4,.42],greatback:[66.5,51.8,6.8,Math.PI+.4,.42],greatside:[66.5,50,6.8,1.1,.5],turned:[71.6,54.5,5,1.9,.5]};
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1000,height:650}});
  page.setDefaultTimeout(240000);
  page.on('console',e=>{if(e.type()==="error")console.log(e.type(),e.text().slice(0,200));});
  await page.evaluate(async want=>{window.assets=await import('./src/render-assets.js');for(const n of want)assets.wantModel(n);},want);
  await page.waitForFunction(want=>assets.modelsReady()&&want.every(n=>assets.getModel(n)),want);
  await page.evaluate(async([people,rival,broken,stage])=>{
    const {app}=window,s=app.state,R=app.R;const {TERRAIN,MAP_W}=await import('./src/defs.js'),PLAYER=rival?1:0;
    const core=await import('./src/core.js');app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;s.fires=[];s.time=30;
    const put=(type,x,y,o={})=>Object.assign(core.placeBuilding(s,type,x,y,PLAYER,{free:true})||{},{raisedAt:null,works:1},o);
    const line=(x0,y0,x1,y1)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));for(let i=0;i<=n;i++)put('wall',x0+Math.round((x1-x0)*i/n),y0+Math.round((y1-y0)*i/n));};
    put('gatehouse',60,50);line(55,50,59,50);line(61,50,64,50);put('greatgate',65,49);line(68,50,72,50);line(72,51,72,53);put('gatehouse',72,54);line(72,55,72,58);
    if(stage>1)for(const b of s.buildings.values())if(b.type==='greatgate')b.stage=stage;
    if(broken){let k=0;for(const b of s.buildings.values())if(b.type!=='wall'||k++%3===1)b.hp=b.maxHp*(k%2?.55:.2);}
    if(people)for(let i=0;i<9;i++)core.spawnUnit?.(s,'archer',PLAYER,60.5+(i%2?6:0),48.5+i*.5);
    s.navVersion++;s.mapVersion++;s.irrVersion=(s.irrVersion||0)+1;
    R.setProfile('High');R.setResolution('native');R.setShadows('on');
    const c=R._dbg.renderer.domElement;document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});
    window.shot=([x,z,dist,yaw,pitch],dt=0)=>{Object.assign(R.cam,{x:x-.2*Math.sin(yaw),y:z-.2*Math.cos(yaw),dist,yaw,pitch});R.frame(s,dt,dt,.016);};
    window.study=n=>{((s.research??={})[PLAYER]??={}).roads=n;};
  },[!!process.env.PEOPLE,!!process.env.RIVAL,!!process.env.BROKEN,stage]);
  for(const n of levels){
    await page.evaluate(n=>study(n-1),process.env.PLAINWALL?1:n);
    for(let i=0;i<4;i++){await page.evaluate(a=>shot(a,.05),V.wide);await page.waitForTimeout(250);}
    if(grow&&n>1)await page.evaluate(([a,t])=>{for(let i=0;i<8;i++)shot(a,t/8);},[V.wide,grow]);else await page.evaluate(a=>{for(let i=0;i<6;i++)shot(a,1);},V.wide);
    for(const v of views){for(let i=0;i<4;i++){await page.evaluate(a=>shot(a,.001),V[v]);await page.waitForTimeout(200);}
      await page.screenshot({path:`${process.env.SHOTS||'.'}/${process.env.PREFIX||''}gate${n}-${v}.png`});}
  }
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
