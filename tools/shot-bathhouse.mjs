// Photograph bathhouses and how water reaches them, in the real renderer: SHOTS=dir node tools/shot-bathhouse.mjs [1 2 3] (levels; needs Chrome).
// VIEWS=front,back,left,right,top,close,tank,all picks the angles. IN=front|back|left|right,u (u -1 or 1) says where the aqueduct arrives; TIME=177 is night; DRY=1 cuts the oasis off.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const levels=(process.argv.length>2?process.argv.slice(2):['1']).map(Number),views=(process.env.VIEWS||'front,back,tank').split(',');
const V={front:[60,51,4.2,.45,.55],back:[60,51,4.2,Math.PI+.45,.6],left:[60,51,4.2,-1.1,.5],right:[60,51,4.2,1.3,.5],top:[60,51,4.6,.3,1.15],close:[60,51.4,2.6,.3,.5],tank:[71,51,5.6,.7,.62],show:[60,50.8,4.9,-.55,.5],all:[63,51,11,.5,.75],door:[60,51.6,2.0,.05,.25]};
const [wall,u]=(process.env.IN||'back,-1').split(','),W={front:[0,1],back:[0,-1],left:[-1,0],right:[1,0]}[wall];
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:+process.env.W||1000,height:+process.env.H||750}});
  page.setDefaultTimeout(240000);
  await page.evaluate(async levels=>{window.assets=await import('./src/render-assets.js');assets.wantModel('bathhouse');for(const n of levels)if(n>1)try{assets.wantModel('crown-bathhouse'+n);}catch{}},levels);
  await page.waitForFunction(()=>assets.modelsReady()&&assets.getModel('bathhouse')?.lods);
  await page.evaluate(async({W,u,time,dry})=>{
    const {app}=window,s=app.state,R=app.R,{TERRAIN,MAP_W}=await import('./src/defs.js'),core=await import('./src/core.js'),{updateWater}=await import('./src/water.js');
    app.start();s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;s.fires=[];s.time=time;
    for(const l of s.lords)l.x=40,l.y=90;
    const put=(type,x,y,stage=1)=>{const b=core.placeBuilding(s,type,x,y,0,{free:true});if(!b)throw Error(`No place for ${type} at ${x}, ${y}`);b.raisedAt=null;b.works=1;b.stage=stage;return b;};
    window.level=n=>{
      s.buildings.clear();s.map.occ.fill(0);
      put('bathhouse',59,50,n);const side=u>0?1:0;
      for(let i=0;i<6;i++){const x=W[0]?(W[0]>0?61+i:58-i):59+side,y=W[1]?(W[1]>0?52+i:49-i):50+side;if(i===5){if(!dry)s.map.terrain[y*MAP_W+x]=TERRAIN.WATER;}else put('aqueduct',x,y);}
      put('bathhouse',72,50,n);const tank=put('reservoir',70,50,1);tank.stored=80;tank.oasis=true;
      for(let i=0;i<3;i++)updateWater(s,.1);s.navVersion++;s.mapVersion++;
      return [...s.buildings.values()].filter(b=>b.type==='bathhouse').map(b=>b.running);
    };
    R.setProfile('High');R.setResolution('native');R.setShadows('on');R.setDetail('max');
    const c=R._dbg.renderer.domElement;document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});
    window.shot=([x,z,dist,yaw,pitch],dt=0)=>{Object.assign(R.cam,{x,y:z,dist,yaw,pitch});R.frame(s,dt,dt,.016);};
  },{W,u:+u,time:+process.env.TIME||30,dry:!!process.env.DRY});
  for(const n of levels){
    console.log('level',n,'running',await page.evaluate(n=>level(n),n));
    for(let i=0;i<(n>1?24:5);i++){await page.evaluate(a=>shot(a,.05),V.front);await page.waitForTimeout(300);}
    for(const v of views){
      for(let i=0;i<3;i++){await page.evaluate(a=>shot(a,.001),V[v]);await page.waitForTimeout(150);}
      await page.screenshot({path:`${process.env.SHOTS||'.'}/${process.env.PREFIX||'bath'}${n}-${v}.png`});
    }
  }
  if(errors.length){console.log('errors',errors.slice(0,5));process.exitCode=1;}
}finally{await b.close();await game.close();}
