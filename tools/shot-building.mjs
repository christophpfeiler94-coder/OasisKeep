// Photograph buildings in the real renderer: SHOTS=dir node tools/shot-building.mjs stables barracks ... (needs Chrome).
// VIEWS=front,back,wide,left picks the angles; PREFIX names the files; NEIGHBOURS=1 stands others beside it.
// TIME=177 shoots by night (30, the default, is day). STOCK='{"wood":120,"dates":50}' fills the stores; GROW=1 ripens the fields, GROW=mix shows every stage.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const types=process.argv.slice(2),views=(process.env.VIEWS||'front,back').split(',');
const V={front:[.3,.5,1],back:[Math.PI+.5,.55,1],left:[-1.2,.5,1],right:[1.5,.5,1],wide:[.75,.8,2.2],far:[.3,.85,4.2],top:[.3,1.2,1.1],close:[.3,.4,.6],court:[.12,.85,.75],stalls:[.05,.62,.5]};
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1000,height:750}});
  page.setDefaultTimeout(240000);
  page.on('console',e=>{if(e.type()==='warning')console.log('warn:',e.text().slice(0,200));});
  await page.evaluate(async t=>{window.assets=await import('./src/render-assets.js');for(const k of t)assets.wantModel(k);},types);
  const kind=t=>t.replace(/[23]$/,''); // the finer levels: hovel2, armoury3, keep2
  await page.waitForFunction(t=>assets.modelsReady()&&t.every(k=>assets.getModel(k)),types);
  if(types.includes('goatfarm'))await page.waitForFunction(()=>['nanny','billy'].every(k=>{assets.wantUnit(k);return assets.getUnitModel(k);}));
  await page.evaluate(async time=>{
    const {app}=window,s=app.state,R=app.R;const {TERRAIN}=await import('./src/defs.js');
    window.core=await import('./src/core.js');window.defs=await import('./src/defs.js');window.green=TERRAIN.FERTILE;app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;
    s.navVersion++;s.mapVersion++;s.time=time;s.fires=[];
    R.setProfile('High');R.setResolution('native');R.setShadows('on');
    const c=R._dbg.renderer.domElement;document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});
    window.shot=(x,z,d,yaw,pitch)=>{Object.assign(R.cam,{x,y:z,dist:d,yaw,pitch});R.frame(s,.04,.05);R.frame(s,.04,.05);};
  },+process.env.TIME||30);
  for(const t of types){
    const at=await page.evaluate(async([t,near,stock,grow,type])=>{const s=app.state;s.buildings.clear();s.map.occ.fill(0);s.navVersion++;s.mapVersion++;
      if(grow)for(let y=48;y<57;y++)for(let x=58;x<67;x++)s.map.terrain[y*defs.MAP_W+x]=green;
      if(defs.BUILDINGS[t]?.needs==='nearPalm')s.map.terrain[44*defs.MAP_W+58]=defs.TERRAIN.PALM; // the woodcutter wants a palm in reach
      const b=core.placeBuilding(s,type,60,50,0,{free:true});if(t!==type)b.stage=+t.at(-1);if(t==='keep2')b.w=b.h=5;b.raisedAt=null;b.works=1;if(stock)Object.assign(s.res,JSON.parse(stock));if(grow)(await import('./src/economy.js')).farmFields(b).forEach((f,i,a)=>{f.g=grow==='mix'?i/(a.length-1):+grow;});
      if(near){core.placeBuilding(s,'barracks',55,50,0,{free:true});core.placeBuilding(s,'market',64,50,0,{free:true});core.placeBuilding(s,'watchtower',57,46,0,{free:true});core.placeBuilding(s,'hovel',61,46,0,{free:true});}
      const m=assets.getModel(t);
      return {x:60+b.w/2,z:50+b.h/2,w:b.w,tris:m.geo?.index?.count/3,height:m.height};},[t,!!process.env.NEIGHBOURS,process.env.STOCK||'',process.env.GROW||'',kind(t)]);
    console.log(t,at);
    for(const v of views){const [yaw,pitch,k]=V[v],a=[at.x-(+process.env.UP||.55)*Math.sin(yaw),at.z-(+process.env.UP||.55)*(Math.cos(yaw)),(at.w*1.5+2.2)*k,yaw,pitch];
      await page.evaluate(a=>shot(...a),a);await page.waitForTimeout(900);await page.evaluate(a=>shot(...a),a);
      await page.screenshot({path:`${process.env.SHOTS||'.'}/${process.env.PREFIX||''}${t}-${v}.png`});}
  }
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
