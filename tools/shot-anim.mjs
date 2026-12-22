// Contact sheets of soldiers in motion: the real simulation steps and the real renderer draws, one sheet per unit and scene.
// SHOTS=dir node tools/shot-anim.mjs walk:archer,spearman attack:swordsman fight:swordsman+spearman ...  (needs Chrome)
// scenes: idle walk stop turn attack hit die fight climb group line.  FRAMES=12 COLS=6 CELL=230 VIEWS=side,front PREFIX=
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const jobs=process.argv.slice(2).flatMap(a=>{const [scene,kinds]=a.split(':');return kinds.split(',').map(k=>[scene,k]);});
const out=process.env.SHOTS||'.',cell=+process.env.CELL||230,frames=+process.env.FRAMES||12,cols=+process.env.COLS||12;
const views=(process.env.VIEWS||'side,front').split(',');
await mkdir(out,{recursive:true});
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:cell,height:cell}});
  page.setDefaultTimeout(300000);
  await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');});
  await page.waitForFunction(()=>assets.modelsReady()&&assets.getUnitModel('warelephant')&&assets.getUnitModel('halberdier')&&assets.getUnitModel('siegetower')&&assets.getUnitModel('dervish')&&assets.getUnitModel('camelknight')&&assets.getUnitModel('horsearcher')&&[assets.wantUnit('immortal'),assets.wantUnit('drummer')]&&assets.getUnitModel('immortal')&&assets.getUnitModel('drummer')&&assets.LOD_STATS.engineer);
  await page.evaluate(async cell=>{
    const {app}=window,s=app.state,R=app.R,{TERRAIN,UNITS,MAP_W}=await import('./src/defs.js');
    const core=await import('./src/core.js'),mil=await import('./src/military.js');
    app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;
    s.navVersion++;s.mapVersion++;s.fires=[];
    Object.assign(s.lords[0],{x:60,y:50}); // keeps procedural dunes away from the actors
    R.setProfile('Medium');R.setResolution('native');R.setAO('Off');R.setShadows('on');
    const canvas=R._dbg.renderer.domElement;document.body.replaceChildren(canvas);
    Object.assign(canvas.style,{position:'fixed',inset:'0'});
    let acc=0;
    const STEP=.05;
    // One display frame: soldiers only, with nobody's economy or lord interfering.
    const step=dt=>{
      acc+=dt;
      while(acc>=STEP-1e-9){acc-=STEP;mil.stepMilitary(s,STEP);s.time+=STEP;}
      if(s.events.length){R.handleEvents(s);s.events.length=0;}
      return acc;
    };
    window.sheet=(scene,kind,{frames,cols,views})=>{
      s.units.clear();s.mil.projectiles=[];s.buildings.clear();s.map.occ.fill(0);s.mapVersion++;s.navVersion++;R._dbg.fallen.length=0;
      const [a,b]=kind.split('+'),def=UNITS[a],spawn=(k,o,x,y,e)=>core.spawnUnit(s,k,o,x,y,{dir:o?Math.PI:0,...e});
      const extra=def.siege?{crew:({ram:4,siegetower:4,catapult:2,trebuchet:3})[a]}:a==='warelephant'?{}:{};
      const hard=u=>{u.hp=u.maxHp=1e6;return u;};
      let u,t,pre=1.2,gap=1/20,event=null;
      const big=def.siege||def.big?2:def.mounted?1.4:1;
      const list=[];
      if(scene==='walk'||scene==='stop'||scene==='turn'||scene==='group'||scene==='line'){
        u=hard(spawn(a,0,52,52,extra));list.push(u);
        if(scene==='group')for(let i=1;i<12;i++)list.push(hard(spawn(a,0,52-(i%4)*.8,52+(i>>2)*.8,extra)));
        mil.stepMilitary(s,STEP);
        for(const x of list){x.scanT=1e9;}
        const goal=scene==='stop'?52+def.speed*1.25:66;
        mil.orderMove(s,list.map(x=>x.id),goal,52);
        gap=scene==='stop'?1/16:scene==='turn'?1/14:(def.siege?1.1:def.mounted?1.7:1.12)/def.speed/frames;
        if(scene==='stop')event=Math.max(.5,1.25-gap*4);
        if(scene==='turn')event=0;
      }else if(scene==='idle'){
        u=hard(spawn(a,0,52,52,extra));gap=.33;
      }else if(scene==='attack'||scene==='fight'){
        const far=def.ranged?def.siege?8:4.5:1.0;
        u=hard(spawn(a,0,52,52,extra));
        t=hard(spawn(b||'swordsman',1,52+(b?1.05:far),52));
        mil.stepMilitary(s,STEP);
        if(!b){t.scanT=1e9;t.stance='hold';}
        mil.orderAttack(s,[u.id],t.id);if(b)mil.orderAttack(s,[t.id],u.id);
        pre=b?2:def.cd*1.5+.6;gap=def.cd/frames*(b?1.3:1);
        if(!b){t.dmg=0;}
      }else if(scene==='hit'){
        u=hard(spawn(a,0,52,52,extra));u.scanT=1e9;u.stance='hold';
        t=hard(spawn(b||'swordsman',1,53,52));mil.stepMilitary(s,STEP);mil.orderAttack(s,[t.id],u.id);
        event=()=>s.time-(u.reactionAt??-9)<.06;gap=1/24;
      }else if(scene==='die'){
        u=spawn(a,0,52,52,extra);t=hard(spawn(b||'swordsman',1,53,52));mil.stepMilitary(s,STEP);
        mil.orderAttack(s,[t.id],u.id);mil.orderAttack(s,[u.id],t.id);
        event=()=>!s.units.has(u.id);gap=1/12;
      }
      const dt=1/30,at={x:52,y:52};
      const run=secs=>{for(let left=secs;left>1e-6;){const d=Math.min(dt,left);left-=d;const f=step(d);R.frame(s,d,d,f);}};
      R.setEye({x:52,y:56,h:1.5,yaw:0,pitch:.25,fov:30});
      if(typeof event==='function'){for(let i=0;i<400&&!event();i++){step(dt);R.frame(s,dt,dt,acc);}}
      else run(event??pre);
      if(scene==='turn')mil.orderMove(s,[u.id],52+def.speed*0,58);
      window.advance=i=>{
        if(i)run(gap);
        const live=s.units.get(u.id);if(live){at.x=u.x;at.y=u.y;}
        const k=R._dbg.shown?.(u.id);
        return `${i} t${(s.time+acc).toFixed(2)} ${live?u.anim:'dead'} cd${(u.cd||0).toFixed(2)}${k||''}`;
      };
      window.look=view=>{
        const yaw={side:0,front:Math.PI/2,back:-Math.PI/2,far:.6,left:Math.PI,quarter:.8}[view],pitch={far:.75}[view]??.14;
        const d=(view==='far'?9:2.15)*big*(t&&!def.siege?1.18:1)*(scene==='group'?2.4:1),h=(def.siege?.5:def.big?.75:.47)*(big>1?1.25:1);
        const cx=at.x+(b?.5:0)-(scene==='group'?1.2:0),cz=at.y+(scene==='group'?.8:0);
        R.setEye({x:cx+d*Math.sin(yaw)*Math.cos(pitch),y:cz+d*Math.cos(yaw)*Math.cos(pitch),h:h+d*Math.sin(pitch),yaw,pitch,fov:36});
        R.frame(s,0,0,acc);
      };
    };
  },cell);
  const until=Date.now()+1000*(process.env.LIMIT||480);
  for(const [scene,kind] of jobs){
    const t0=Date.now();
    if(t0>until){console.log('out of time before',scene,kind);break;}
    try{
      await page.evaluate(([scene,kind,o])=>sheet(scene,kind,o),[scene,kind,{frames,cols,views}]);
      const parts=[],height=Math.ceil(frames/cols)*views.length*cell;
      for(let i=0;i<frames;i++){
        const label=await page.evaluate(i=>advance(i),i);
        for(let v=0;v<views.length;v++){
          await page.evaluate(v=>{look(v);return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));},views[v]==='front'&&/attack|fight|hit|die/.test(scene)?'left':views[v]); // the enemy stands in front
          const left=(i%cols)*cell,top=(Math.floor(i/cols)*views.length+v)*cell;
          parts.push({input:await page.screenshot({type:'jpeg',quality:92}),left,top});
          if(!v)parts.push({input:Buffer.from(`<svg width="${cell}" height="18"><text x="4" y="13" font-size="12" fill="#fff" stroke="#000" stroke-width=".4">${label}</text></svg>`),left,top});
        }
      }
      const file=`${out}/${process.env.PREFIX||''}${scene}-${kind}.jpg`;
      await sharp({create:{width:cell*cols,height,channels:3,background:'#222'}}).composite(parts).jpeg({quality:88}).toFile(file);
      console.log(file,((Date.now()-t0)/1000).toFixed(1)+'s');
    }catch(e){console.log('FAILED',scene,kind,String(e).slice(0,400));}
  }
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
