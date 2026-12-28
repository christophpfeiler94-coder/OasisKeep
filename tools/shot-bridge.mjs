// Photograph the bridges of all three levels in the real renderer: SHOTS=dir node tools/shot-bridge.mjs [1 2 3] (needs Chrome).
// VIEWS=near,side,wide,long,double,along picks the angles; NIGHT=1 lights the lamps; RIVAL=1 gives them to another lord; PEOPLE=1 sends walkers over; GROW=1.5 stops the masons after so many seconds.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const levels=process.argv.slice(2).map(Number),views=(process.env.VIEWS||'near,side,wide').split(','),grow=+process.env.GROW||0;
const V={near:[62.5,50.5,3.2,.5,.55],side:[62.5,50.5,3.0,Math.PI/2,.16],wide:[64,51,11,.5,.8],long:[62.5,56,4.6,.45,.5],double:[62.5,45,4.4,.5,.6],along:[62.5,50.5,3.2,.05,.42]};
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1000,height:650}});
  page.setDefaultTimeout(240000);
  page.on('console',e=>{if(e.type()==='warning'||e.type()==='error')console.log(e.type(),e.text().slice(0,200));});
  await page.evaluate(async t=>{window.assets=await import('./src/render-assets.js');for(const n of t)if(n>1)for(const k of ['1x1','2x1','1x2'])assets.wantModel(`bridge${n}-${k}`);},levels);
  await page.waitForFunction(t=>assets.modelsReady()&&t.every(n=>n<2||['1x1','2x1','1x2'].every(k=>assets.getModel(`bridge${n}-${k}`))),levels);
  await page.evaluate(async([people,rival])=>{
    const {app}=window,s=app.state,R=app.R;const {TERRAIN,MAP_W}=await import('./src/defs.js'),PLAYER=rival?1:0;
    const core=await import('./src/core.js');app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;s.fires=[];s.time=30;
    const put=(type,x,y,o={})=>Object.assign(core.placeBuilding(s,type,x,y,PLAYER,{free:true})||{},{raisedAt:null,works:1},o);
    for(let y=38;y<62;y++)s.map.terrain[y*MAP_W+58]=TERRAIN.SAND;
    for(let y=36;y<62;y++)s.map.terrain[y*MAP_W+62]=TERRAIN.FERTILE,s.map.terrain[y*MAP_W+63]=TERRAIN.FERTILE;
    const dig=(x,y)=>{const id=s.nextId++;const c={id,type:'canal',x,y,w:1,h:1,owner:PLAYER,hp:120,maxHp:120,dug:1,wet:1};s.buildings.set(id,c);s.map.occ[y*MAP_W+x]=id;return c;};
    const at={};for(let y=38;y<62;y++){at[y]=dig(62,y);if(y>53)at[y+100]=dig(63,y);}
    at[50].bridge=1;at[44].bridge=at[45].bridge=1;at[56].bridge=at[156].bridge=1;
    for(const [y,a,z] of [[50,55,62],[50,63,70],[56,55,62],[56,64,70],[44,57,62],[45,57,62],[44,63,68],[45,63,68]])for(let x=a;x<z;x++)put('road',x,y,{road:1});
    if(people)for(let i=0;i<6;i++){const u=core.spawnUnit?.(s,'peasant',PLAYER,61.6+i*.38,50.35+.1*(i%3));if(u)Object.assign(u,{hold:true});}
    s.navVersion++;s.mapVersion++;s.irrVersion=(s.irrVersion||0)+1;
    R.setProfile('High');R.setResolution('native');R.setShadows('on');
    const c=R._dbg.renderer.domElement;document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});
    window.shot=([x,z,dist,yaw,pitch],dt=0)=>{Object.assign(R.cam,{x:x-.2*Math.sin(yaw),y:z-.2*Math.cos(yaw),dist,yaw,pitch});R.frame(s,dt,dt,.016);};
    window.study=n=>{((s.research??={})[PLAYER]??={}).roads=n;};
  },[!!process.env.PEOPLE,!!process.env.RIVAL]);
  if(process.env.NIGHT)await page.evaluate(()=>{app.state.time=300;});
  for(const n of levels){
    await page.evaluate(n=>study(n-1),n);
    for(let i=0;i<4;i++){await page.evaluate(a=>shot(a,.05),V.near);await page.waitForTimeout(250);}
    if(grow&&n>1)await page.evaluate(([a,t])=>{for(let i=0;i<t/.05;i++)shot(a,.05);},[V.near,grow]);else await page.evaluate(a=>{for(let i=0;i<6;i++)shot(a,1);},V.near);
    for(const v of views){for(let i=0;i<4;i++){await page.evaluate(a=>shot(a,.001),V[v]);await page.waitForTimeout(200);}
      await page.screenshot({path:`${process.env.SHOTS||'.'}/${process.env.PREFIX||''}bridge${n}-${v}.png`});}
  }
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
