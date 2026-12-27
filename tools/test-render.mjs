// Render a real grove, crop, canal and tower with the normal loader. A
// shader exception can otherwise be logged by Three without failing a frame.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
const issues=[];
ctx.on('console',e=>{
  if(e.type()==='error'||e.type()==='warning'&&/THREE|shader|missing|failed/i.test(e.text()))
    issues.push(e.text().slice(0,320));
});
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:768,height:480}});
  page.setDefaultTimeout(180000);
  await page.evaluate(async()=>{
    window.assets=await import('./src/render-assets.js');
    for(const k of ['datefarm','observatory'])assets.wantModel(k);
  });
  await page.waitForFunction(()=>assets.modelsReady()&&assets.getModel('datefarm')&&assets.getModel('observatory')?.lods);
  const fields=await page.evaluate(async()=>{
    const {app}=window,s=app.state,R=app.R;
    const {placeBuilding}=await import('./src/core.js');
    const {farmFields}=await import('./src/economy.js');
    const {TERRAIN,MAP_W}=await import('./src/defs.js');
    app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);
    s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;
    s.navVersion++;s.mapVersion++;s.time=0;
    for(let y=53;y<62;y++)for(let x=54;x<71;x++)
      s.map.terrain[y*MAP_W+x]=x>=62?TERRAIN.WATER:TERRAIN.FERTILE;
    const index=58*MAP_W+61;
    s.map.terrain[index]=TERRAIN.PALM;s.map.trees[index]=27;
    for(let x=59;x<=61;x++){
      const c=placeBuilding(s,'canal',x,56,0,{free:true});
      c.dug=1;c.wet=true;
    }
    const plot=placeBuilding(s,'datefarm',54,55,0,{free:true});
    plot.stage=2;const fields=farmFields(plot);
    fields.forEach((f,i)=>f.g=[0,.24,.63,1][i%4]);
    placeBuilding(s,'observatory',57,48,0,{free:true});s.time=30;
    R.setProfile('Medium');R.setResolution('native');R.setAO('Off');R.setShadows('on');
    const canvas=R._dbg.renderer.domElement;
    document.body.replaceChildren(canvas);
    Object.assign(canvas.style,{position:'fixed',inset:'0'});
    window.shot=(x,z,d)=>{
      Object.assign(R.cam,{x,y:z,dist:d,yaw:0,pitch:.6});
      R.frame(s,.04,.05);
      const dbg=R._dbg,plant=dbg.flora.palm;
      // Soft leaf edges must not leave holes in the canvas: the page's own
      // colour would shine through them as a pale rim.
      const copy=new OffscreenCanvas(canvas.width,canvas.height).getContext('2d');
      copy.drawImage(canvas,0,0);
      const px=copy.getImageData(0,0,canvas.width,canvas.height).data;
      let holes=0;
      for(let i=3;i<px.length;i+=4)if(px[i]<255)holes++;
      return {holes,counts:plant.groups.map(group=>group.n),size:assets.getProp('palm').resolution(),
        planters:dbg.civic.greenery?.count,triangles:R.stats.tris};
    };
    return fields.length;
  });
  assert.equal(fields,12);
  async function shot(key,x,z,d){
    const row=await page.evaluate(args=>window.shot(...args),[x,z,d]);
    console.log(key,row);
    assert.ok(row.triangles>100);
    assert.equal(row.holes,0,key+' lets the page show through');
    if(process.env.SHOTS){
      await mkdir(process.env.SHOTS,{recursive:true});
      await page.screenshot({path:process.env.SHOTS+'/grove-'+key+'.png'});
    }
    return row;
  }
  const near=await shot('near',61.45,58.4,3);
  assert.ok(near.counts[0]>0);assert.ok(near.planters>=2);
  await page.waitForFunction(()=>assets.getProp('palm').resolution()===4096);
  assert.ok((await shot('mid',61.45,58.4,8)).counts[1]>0);
  assert.ok((await shot('far',61.45,58.4,34)).counts[2]>0);
  await shot('crop',56.5,57.8,4);
  await shot('canal',60.6,56.35,4);
  await page.evaluate(()=>app.R.setProfile('Low'));
  assert.equal((await shot('low',61.45,58.4,3)).counts[0],0);
  // The short arrow lands and its slot is filled by a stone already heard.
  // A new arrow reuses the stone's old slot. Its first pass is inaudible.
  const passes=await page.evaluate(()=>{
    const {R,state:s,audio}=app,attempts=[];
    R.setSound({...audio,flyby(state,x,h,z){
      attempts.push(z);
      return z===59||z===60&&attempts.filter(v=>v===60).length>1;
    }});
    const shoot=(type,z,flight)=>{
      s.events.length=0;
      s.events.push({type,owner:0,from:[60,z],to:[63,z],flight,due:s.time+flight});
      R.handleEvents(s);
    };
    const step=()=>{s.time+=.04;R.frame(s,.04,.04);};
    shoot('arrow',58,.065);
    shoot('boulder',59,.6);
    step();step();
    shoot('arrow',60,.6);
    step();step();step();
    R.setSound(audio);
    return attempts;
  });
  assert.deepEqual(passes,[58,59,60,60]);
  // The slot for the final hiss follows the renderer clock. Pause midway,
  // complete one throw and reset the same scene during the second.
  const fire=await page.evaluate(async()=>{
    const {R,state:s,audio}=app,{plumes,post}=R._dbg,draw=post.draw,hits=[];
    await plumes.load();
    const b=[...s.buildings.values()].find(b=>b.type==='datefarm');
    const z=b.y+b.h/2;
    R.setProfile('Medium');
    Object.assign(R.cam,{x:b.x+.5,y:z,dist:5});
    R.setSound({...audio,quench(x,y,h){hits.push([x,y,h]);}});
    const frame=dt=>R.frame(s,dt,.04);
    const cast=()=>{
      s.events.length=0;
      s.events.push({type:'splash',id:b.id,x:b.x-.5,y:z,dir:0});
      R.handleEvents(s);
    };
    try{
      post.draw=()=>{};
      b.fire={left:8};frame(.05);
      const ablaze=plumes.active.has(b.id);
      cast();frame(.15);frame(0);frame(0);frame(.15);
      const before=hits.length;
      frame(.03);cast();frame(.1);
      b.fire=null;R.reset(s);frame(.25);
      return {ablaze,before,hits,clear:!plumes.active.has(b.id),x:b.x,z};
    }finally{post.draw=draw;R.setSound(audio);}
  });
  assert.ok(fire.ablaze && fire.clear);
  assert.equal(fire.before,0);assert.equal(fire.hits.length,1);
  assert.ok(Math.abs(fire.hits[0][0]-fire.x-.12)<1e-6&&fire.hits[0][1]===fire.z&&fire.hits[0][2]>.5);
  assert.deepEqual(errors,[]);assert.deepEqual(issues,[]);
}finally{
  await b.close();await game.close();
}
