// Contact sheets of the effects: the real simulation and real game events, the real renderer, ten moments per effect.
// SHOTS=dir node tools/shot-vfx.mjs [effect ...]      no names: all of them.  LIST=1 prints the names.
// FRAMES=10 COLS=5 CELL=360 PROFILE=High SKY=Moonlight (default: each effect's own)   PERF=1 measures a battle and a siege.
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';

// Each effect: at = [x, y, distance, yaw, pitch] of the camera, pre = seconds before the first picture, gap = seconds between
// pictures, set = the scene (runs in the page: k = the kit below), sky = the light. tick(k, i) runs before picture i.
const EFFECTS={
  melee:{at:[60,60,6.5,.3,.62],pre:.82,gap:.034,set:k=>{for(let i=0;i<5;i++){k.hard(k.unit(i%2?'halberdier':'swordsman',0,59.3,58.4+i*.8));k.hard(k.unit(['swordsman','spearman','immortal','archer','swordsman'][i],1,60.6,58.4+i*.8));}}},
  arrows:{at:[60,60,9,0,.6],pre:1.2,gap:.13,set:k=>{for(let i=0;i<10;i++)k.unit('archer',0,56.6+(i>4?-.7:0),58+(i%5)*.9);for(let i=0;i<6;i++)k.hard(k.unit(i%2?'spearman':'swordsman',1,62.4,57.6+i*.9)).stance='hold';}},
  arrowswall:{at:[60.6,60,8,.5,.6],pre:.1,gap:.16,set:k=>{for(let y=57;y<63;y++)k.build('wall',62,y,1);k.settle();for(let i=0;i<9;i++)k.emit({type:'arrow',from:[56,57.4+i*.6],to:[62.5,57.4+i*.6],owner:0,flight:.45+.07*(i*5%9),due:k.s.time+.45+.07*(i*5%9)});}},
  charge:{at:[59.6,60,9,.2,.55],pre:1.75,gap:.16,set:k=>{const us=[];for(let i=0;i<8;i++)us.push(k.unit(i%3?'camelknight':'horsearcher',0,51.5-(i>3?1.4:0),58+(i%4)*1.2));for(let i=0;i<6;i++)k.hard(k.unit('swordsman',1,61.4,57.8+i*.9)).stance='hold';k.settle();k.mil.orderMove(k.s,us.map(u=>u.id),66,60);}},
  warcry:{at:[60,60,9,.3,.6],pre:.05,gap:.3,set:k=>{const us=[];for(let i=0;i<14;i++)us.push(k.unit('swordsman',0,55.5-(i>6?.9:0),57.4+(i%7)*.85));for(let i=0;i<12;i++)k.unit('spearman',1,61.6+(i>5?.9:0),57.6+(i%6)*.9);k.settle();k.mil.battleCry(k.s,us.map(u=>u.id),'charge');}},
  shieldwall:{at:[60,60,9,.3,.6],pre:.05,gap:.35,set:k=>{const us=[],e=[];for(let i=0;i<14;i++)us.push(k.unit('swordsman',0,58.5-(i>6?.9:0),57.4+(i%7)*.85));for(let i=0;i<8;i++)e.push(k.unit('camelknight',1,66+(i>3?1.4:0),57.6+(i%4)*1.4));k.settle();k.mil.battleCry(k.s,us.map(u=>u.id),'hold');k.mil.battleCry(k.s,e.map(u=>u.id),'charge');}},
  volley:{at:[60,60,11,.3,.6],pre:.05,gap:.3,set:k=>{const us=[];for(let i=0;i<14;i++)us.push(k.unit('archer',0,55.5-(i>6?.9:0),57.4+(i%7)*.85));for(let i=0;i<12;i++)k.unit('swordsman',1,62+(i>5?.9:0),57.6+(i%6)*.9).stance='hold';k.settle();k.mil.battleCry(k.s,us.map(u=>u.id),'volley');}},
  gallopgrass:{at:[59.4,60,9,.2,.55],pre:1.6,gap:.16,ground:1,set:k=>{const us=[];for(let i=0;i<8;i++)us.push(k.unit('horsearcher',0,51.5-(i>3?1.4:0),58+(i%4)*1.2));k.settle();k.mil.orderMove(k.s,us.map(u=>u.id),68,60);}},
  elephant:{at:[58.5,60,7,.2,.5],pre:1.6,gap:.2,set:k=>{const u=k.unit('warelephant',0,54.4,60);for(let i=0;i<5;i++)k.unit('spearman',1,60+(i%2)*.7,59+i*.5);k.settle();k.mil.orderMove(k.s,[u.id],66,60);}},
  march:{at:[60,60,9,.2,.6],pre:1.4,gap:.2,set:k=>{const us=[];for(let i=0;i<24;i++)us.push(k.unit('swordsman',0,54-(i>>2)*.8,58.6+(i%4)*.8));k.settle();k.mil.orderMove(k.s,us.map(u=>u.id),68,60);}},
  convoy:{at:[59,60.5,7.8,-.52,.72],sky:'Sunset',pre:.45,gap:.42,set:k=>{
    for(let x=53;x<58;x++)for(let y=58;y<62;y++)k.build('road',x,y,0);
    const ram=k.unit('ram',0,56.9,61,{crew:4}),cat=k.unit('catapult',0,57.8,58.8,{crew:2});
    k.settle();k.mil.orderMove(k.s,[ram.id,cat.id],72,60.3);
  }},
  drum:{at:[60,60,7,.1,.7],pre:.6,gap:.1,set:k=>{const d=k.unit('drummer',0,60,60);for(let i=0;i<6;i++){k.hard(k.unit('swordsman',0,61.8,57.8+i*.8));k.hard(k.unit('spearman',1,63.1,57.8+i*.8));}k.R.setSelection(new Set([d.id]),0);}},
  heal:{at:[60,60,5.5,.1,.6],pre:0,gap:.14,set:k=>{const d=k.unit('dervish',0,60,60);k.unit('hakim',0,58.6,60.5);for(let i=0;i<5;i++){const u=k.unit('swordsman',0,60+1.4*Math.cos(i*1.25),60+1.4*Math.sin(i*1.25));u.hp*=.4;}}},
  feedback:{at:[60,60,7,.1,.7],pre:.2,gap:.09,set:k=>{const a=k.unit('swordsman',0,58,60),b=k.unit('spearman',0,60,60),c=k.unit('archer',0,62,60);for(let i=0;i<4;i++)k.unit('spearman',0,57+i*2,58.4);k.step();
    k.emit({type:'promoted',id:a.id,x:a.x,y:a.y});k.emit({type:'horn',x:b.x,y:b.y,owner:0});k.emit({type:'deliver',res:'stone',x:62.8,y:60.5});k.emit({type:'deliver',res:'gold',x:62.8,y:61.5});k.R.marker?.(59,62,0);k.R.marker?.(61,62,1);}},
  death:{at:[60,60,5,.1,.6],pre:.05,gap:.14,set:k=>{const u=k.unit('swordsman',1,59,60),v=k.unit('spearman',1,60.5,60.3),w=k.unit('horsearcher',1,62,59.7);k.step();for(const t of [u,v,w])k.core.damageUnit(k.s,t,1e4,{x:t.x-1,y:t.y});}},
  boulder:{at:[60.5,60,9,.4,.55],pre:0,gap:.12,set:k=>{k.unit('swordsman',1,59.2,60.6);k.settle();const s=k.s;k.emit({type:'boulder',from:[50,60],to:[60,60],owner:0,flight:1.2,due:s.time+1.2+k.delay});k.emit({type:'boulder',from:[50,62],to:[63,58.6],owner:0,flight:1.45,due:s.time+1.45+k.delay});},skip:1.02},
  boulderwall:{at:[61.5,60,9,-.6,.55],pre:0,gap:.12,set:k=>{for(let y=57;y<63;y++)k.build('wall',62,y,1);k.build('tower',62,63,1);k.settle();const w=k.wall(62,60);k.emit({type:'boulder',from:[50,60],to:[62.5,60.5],owner:0,flight:1.2,due:k.s.time+1.2+k.delay});},skip:1.02,tick:(k,i)=>{if(i===2)k.core.damageBuilding(k.s,k.wall(62,60).id,1e5);}},
  siegeshot:{at:[56,60,12,.3,.5],pre:.5,gap:.22,set:k=>{const c=k.unit('catapult',0,52.5,61,{crew:2}),t=k.unit('trebuchet',0,51,58.4,{crew:3,packed:false});for(let i=0;i<8;i++)k.hard(k.unit('spearman',1,61+(i%2)*.7,58.6+i*.45)).stance='hold';k.settle();const v=[...k.s.units.values()].find(u=>u.owner===1);k.mil.orderAttack(k.s,[c.id,t.id],v.id);}},
  ram:{at:[60.8,60.5,7,-.4,.55],pre:1.2,gap:.22,set:k=>{for(const y of [57,58,59,62,63])k.build('wall',62,y,1);const g=k.build('gatehouse',62,60,1)||k.build('wall',62,60,1);const r=k.unit('ram',0,60.3,61,{crew:4});k.settle();k.attackBuilding([r],g);}},
  tower:{at:[61,61,12,.5,.55],pre:.05,gap:.16,set:k=>{const t=k.build('tower',60,60,1);k.build('wall',59,60,1);k.build('wall',62,60,1);k.settle();k.step();k.core.damageBuilding(k.s,t.id,1e6);}},
  collapse:{at:[61,61,11,.5,.6],pre:.05,gap:.16,set:k=>{const t=k.build('bakery',60,60,1);k.settle();k.step();k.core.damageBuilding(k.s,t.id,1e6);}},
  mine:{at:[60.5,60.5,9,.6,.55],pre:.05,gap:.14,set:k=>{for(let y=57;y<64;y++)k.build('wall',60,y,1);k.settle();k.step();const w=k.wall(60,60);k.core.damageBuilding(k.s,w.id,1e6);k.emit({type:'mine',x:60.5,y:60.5,id:w.id,owner:0});}},
  naphtha:{at:[61,60.5,9,.3,.55],pre:0,gap:.14,skip:1.0,set:k=>{const h=k.build('hovel',61,60,1);k.settle();k.s.research=k.s.research||[];(k.s.research[0]||={}).naphtha=1;k.emit({type:'boulder',from:[50,60],to:[60,60.4],owner:0,flight:1.2,due:k.s.time+1.2+k.delay});},tick:(k,i)=>{if(i===1)k.realm.naphthaHit(k.s,0,[...k.s.buildings.values()][0]);}},
  pitch:{at:[60,60.5,9,.2,.6],pre:.05,gap:.3,set:k=>{let f;for(let x=56;x<64;x++){const q=k.build('pitch',x,60,0);f??=q;}for(let i=0;i<5;i++)k.hard(k.unit('swordsman',1,57+i*1.4,60.4));k.settle();k.realm.lightPitch(k.s,f);}},
  pitchnight:{at:[60,60.5,9,.2,.6],pre:.05,gap:.3,sky:'Moonlight',set:k=>EFFECTS.pitch.set(k)},
  housefire:{at:[61,59,13,.4,.55],pre:0,gap:.7,set:k=>{const b=k.build('hovel',60,60,0);k.build('bakery',63,60,0);k.settle();k.step();k.realm.ignite(k.s,b);b.hp=1e5;b.maxHp=1e5;}},
  brigade:{at:[60.15,61.1,4.6,-.46,.44],sky:'Sunset',pre:.6,gap:.09,set:k=>{
    const b=k.build('hovel',60,60,0);
    k.thrower=k.unit('peasant',0,59.5,61,{anim:'throw',dir:0,st:'douse',step:'throw',pail:2,t:.31,fire:b.id});
    k.settle();k.realm.ignite(k.s,b);
  },tick:(k,i)=>{
    const u=k.thrower;u.t=.31+.09*i;
    if(i===1){u.pail=1;k.emit({type:'splash',id:u.fire,x:u.x,y:u.y,dir:u.dir});}
  }},
  firenight:{at:[61,59,13,.4,.55],pre:2,gap:.5,sky:'Moonlight',set:k=>EFFECTS.housefire.set(k)},
  burnout:{at:[61,60,12,.4,.55],pre:1.5,gap:.35,set:k=>{EFFECTS.housefire.set(k);const b=[...k.s.buildings.values()][0];b.fire.left=3;}},
  firelow:{at:[61,61,10,.4,.55],pre:2,gap:.3,profile:'Low',set:k=>EFFECTS.housefire.set(k)},
  oil:{at:[60.5,60.5,7,.9,.6],pre:.05,gap:.3,set:k=>{for(let y=57;y<64;y++)k.build('wall',60,y,0);k.unit('swordsman',0,60.5,60.5,{});for(let i=0;i<4;i++)k.hard(k.unit('spearman',1,61.6,59.4+i*.7)).stance='hold';k.settle();(k.s.mil.oil||=[]).push({owner:0,x:61.8,y:60.5,end:k.s.time+3.2,pulse:k.s.time});k.emit({type:'oil',owner:0,x:61.8,y:60.5,from:[60.5,60.5]});}},
  smoke:{at:[62,61.5,12,.3,.6],pre:6,gap:.5,set:k=>{k.build('bakery',59,60,1);k.build('blacksmith',62,60,1);k.build('bathhouse',65,60,1);}},
  smokenight:{at:[62,61.5,12,.3,.6],pre:6,gap:.5,sky:'Moonlight',set:k=>EFFECTS.smoke.set(k)},
  works:{at:[62.5,61.5,12,.3,.6],pre:5,gap:.35,set:k=>{k.build('quarry',59,60,1);k.build('mill',63,60,1);k.build('ironmine',66,60,1);}},
  build:{at:[61,61,10,.4,.6],pre:.02,gap:.14,set:k=>{k.settle();k.step();k.build('hovel',60,60,0,true);for(let x=58;x<64;x++)k.build('wall',x,63,0,true);}},
  complete:{at:[61,61,10,.4,.6],pre:.1,gap:.16,set:k=>{const b=k.build('bakery',60,60,0);k.settle();k.step();b.stage=2;k.emit({type:'developed',id:b.id,owner:0,x:61,y:61});k.emit({type:'repair',x:61,y:61,owner:0});}},
  ark:{at:[60,60,24,.5,.6],pre:.1,gap:.2,set:k=>{const b=k.build('keep',58,58,0);k.settle();k.step();if(b){b.ark=true;k.s.navVersion++;k.emit({type:'upgrade',id:b.id,what:'ark',owner:0});}}},
  demolish:{at:[61,61,10,.4,.6],pre:.05,gap:.14,set:k=>{const b=k.build('bakery',60,60,0);k.settle();k.step();k.core.removeBuilding(k.s,b.id,false);}},
  caravan:{at:[61,61,9,.4,.6],pre:.05,gap:.14,set:k=>{const b=k.build('market',60,60,0);k.settle();k.step();k.emit({type:'caravan',owner:0,x:61.5,y:61.5,gold:6});}},
  storm:{at:[60,60,20,.4,.75],pre:4,gap:.4,set:k=>{k.build('hovel',60,60,1);for(let i=0;i<8;i++)k.unit('spearman',0,57+i*.8,63);k.s.storm=k.s.time+1e3;}},
  rain:{at:[60,60,14,.4,.6],pre:4,gap:.3,set:k=>{k.build('hovel',60,60,1);for(let i=0;i<8;i++)k.unit('spearman',0,57+i*.8,63);k.s.rainUntil=k.s.time+20;}},
  water:{at:[60,60,9,.3,.6],pre:.6,gap:.18,lake:true,set:k=>{const us=[];for(let i=0;i<4;i++)us.push(k.unit('archer',0,54.4,59+i*.6));k.settle();k.emit({type:'boulder',from:[50,60],to:[60,60],owner:0,flight:1,due:k.s.time+1});for(let i=0;i<8;i++)k.emit({type:'arrow',from:[54,60],to:[61+i*.3,61.5],owner:0,flight:.6+.1*i,due:0});}},
  battle:{at:[60,60,17,.35,.82],pre:2.5,gap:.35,set:k=>k.army(100)},
  battlenight:{at:[60,60,17,.35,.82],pre:2.5,gap:.35,sky:'Moonlight',set:k=>{k.army(100);k.realm.ignite(k.s,k.build('hovel',63,55,0));}},
};
if(process.env.LIST){console.log(Object.keys(EFFECTS).join(' '));process.exit();}
const names=process.argv.slice(2).length?process.argv.slice(2):Object.keys(EFFECTS).filter(n=>!process.env.PERF);
const out=process.env.SHOTS||'.',cell=+process.env.CELL||360,high=Math.round(cell*.7),frames=+process.env.FRAMES||10,cols=+process.env.COLS||5;
await mkdir(out,{recursive:true});
const game=await hostGame({port:0}),b=await browser({webgpu:!!process.env.WEBGPU}),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:cell,height:high}});
  page.setDefaultTimeout(300000);
  page.on('console',e=>{if(e.type()==='warning'&&!/swiftshader|GPU stall/i.test(e.text()))console.log('warn:',e.text().slice(0,300));});
  await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');});
  await page.waitForFunction(()=>{const g=k=>(assets.wantUnit(k),assets.getUnitModel(k));
    return assets.modelsReady()&&['swordsman','archer','spearman','immortal','drummer','halberdier','warelephant','catapult','trebuchet','ram','dervish','hakim','camelknight','horsearcher'].map(g).every(Boolean)&&assets.LOD_STATS.engineer;});
  await page.evaluate(async()=>{
    const {app}=window,s=app.state,R=app.R,{TERRAIN,MAP_W,MAP_H}=await import('./src/defs.js');
    const [core,mil,siege,realm,engines]=await Promise.all(['core','military','siege','realm','engines'].map(n=>import('./src/'+n+'.js')));
    app.start();
    R.setResolution('native');R.setAO('Off');
    const canvas=R._dbg.renderer.domElement;document.body.replaceChildren(canvas);Object.assign(canvas.style,{position:'fixed',inset:'0'});
    const post=R._dbg.post,draw=post.draw;let blind=false;post.draw=(...a)=>{if(!blind)draw(...a);};
    const STEP=.05;let acc=0;
    const events=()=>{if(s.events.length){R.handleEvents(s);s.events.length=0;}};
    const k={s,R,core,mil,siege,realm,delay:engines.launchDelay??.3,
      unit:(kind,o,x,y,e={})=>{const u=core.spawnUnit(s,kind,o,x,y,{dir:o?Math.PI:0,...e});u.hx=x;u.hy=y;return u;},
      hard:u=>{u.hp=u.maxHp=1e6;return u;},
      build:(type,x,y,o,fresh)=>{const v=core.placeBuilding(s,type,x,y,o,{free:true,force:true});const q=v?.building||v;if(!q?.id&&v?.id===undefined){const id=s.map.occ[y*MAP_W+x];const at=id&&s.buildings.get(id);if(!at)console.warn('no '+type+' '+JSON.stringify(v));else{if(!fresh)at.raisedAt=-1e3;return at;}return null;}
        if(!fresh){q.raisedAt=-1e3;s.events.length=0;}return q;},
      wall:(x,y)=>s.buildings.get(s.map.occ[y*MAP_W+x]),
      attackBuilding:(us,q)=>{mil.orderAttack(s,us.map(u=>u.id),q.id);},
      settle:()=>{mil.stepMilitary(s,STEP);s.time+=STEP;events();},
      emit:e=>core.emit(s,e),
      step:()=>{R.frame(s,1/30,1/30,0);},
      army:n=>{const a=[],q=[];for(let i=0;i<n;i++){const kind=i<20?'archer':i<36?'camelknight':i<56?'spearman':i<90?'swordsman':'immortal',row=i<20?6:i<36?-2:i<56?1:i<90?3:0;
          a.push(core.spawnUnit(s,kind,0,55-row*.8-(i%2)*.7,51+(i*.37%1)*18,{dir:0}));q.push(core.spawnUnit(s,kind,1,65+row*.8+(i%2)*.7,51+(i*.37%1)*18,{dir:Math.PI}));}
        for(const u of [...a,...q]){u.hp*=3;u.maxHp*=3;}
        k.settle();mil.orderAttackMove(s,a.map(u=>u.id),63,60);for(const u of q){u.stance='aggr';}k.a=a;k.q=q;},
    };
    window.kit=k;window.STEP=STEP;
    window.run=secs=>{for(let left=secs;left>1e-6;){const d=Math.min(1/30,left);left-=d;acc+=d;
      while(acc>=STEP-1e-9){acc-=STEP;mil.stepMilitary(s,STEP);siege.stepSiege(s);if(s.burning||[...s.buildings.values()].some(q=>q.type==='pitch'))try{realm.stepRealm(s,STEP);}catch(e){}s.time+=STEP;}
      events();blind=left>1e-6||window.dry;R.frame(s,d,d,acc);blind=false;}};
    window.look=()=>{R.frame(s,0,0,acc);};
    const {setLighting}=await import('./src/fxprefs.js');
    window.stage=(name,src,o)=>{
      acc=0;s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(o.ground||TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;
      if(o.lake)for(let y=54;y<68;y++)for(let x=57;x<68;x++)s.map.terrain[y*MAP_W+x]=TERRAIN.WATER;
      s.mil.projectiles=[];s.mil.shots=[];s.mil.oil=[];s.mil.sites?.clear?.();s.research=[];s.fires=[];s.burning=0;s.storm=0;s.rainUntil=0;s.snowUntil=0;s.campfire=null;s.over=null;s.time=30;s.events.length=0;s.keepId=s.keepId.map(()=>0);
      Object.assign(s.lords[0],{x:60,y:50});s.navVersion++;s.mapVersion++;
      R.setProfile(o.profile);R.setResolution('native');R.setAO('Off');R.setShadows('on');setLighting(o.sky);
      R.reset?.(s);s.navVersion++;s.mapVersion++;R._dbg.vfx.clear();R._dbg.fallen.length=0;R._dbg.siegeView.clear();R.setSelection(new Set(),0);
      const [x,y,dist,yaw,pitch]=o.at;Object.assign(R.cam,{x,y,dist,yaw,pitch});window.dry=true;run(.1);
      src(k);if(o.skip)run(o.skip);if(o.pre)run(o.pre);window.dry=false;
    };
    window.info=()=>`${(s.time-30).toFixed(2)}s  ${R._dbg.vfx.count} particles`;
  });
  const code='({'+Object.entries(EFFECTS).map(([n,e])=>`${n}:{set:${e.set},tick:${e.tick||null}}`).join(',')+'})';
  await page.evaluate(c=>{window.EFFECTS=(0,eval)(c);},code);
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  if(process.env.PERF){
    // CPU time of the frame (everything but the drawing), draw calls and particles, over a battle of 200 and a siege.
    for(const n of ['battle','siege'])console.log(n,JSON.stringify(await page.evaluate(async([n,at])=>{
      const k=kit,{R,s}=k;
      stage(n,n==='battle'?k=>k.army(100):k=>{k.army(100);for(let y=52;y<69;y++)k.build('wall',61,y,1);for(let i=0;i<4;i++){const b=k.build('hovel',64,52+i*4,1);k.realm.ignite(s,b);b.hp=b.maxHp=1e6;}
        window.shell=setInterval(()=>0,1e9);},{at,profile:'High',sky:'Daylight'});
      const calls=[],parts=[],fx=[];let all=0,shots=0;const vfx=R._dbg.vfx,step=vfx.step;let cost=0;
      vfx.step=(...a)=>{const t=performance.now();step(...a);cost+=performance.now()-t;};
      window.dry=true;const t0=performance.now();
      for(let i=0;i<240;i++){if(n==='siege'&&i%12===0){shots++;s.events.push({type:'boulder',from:[50,60],to:[61.5,53+shots%14],owner:0,flight:1,due:s.time+1});}
        run(1/30);parts.push(vfx.count);}
      all=performance.now()-t0;window.dry=false;
      const back=R._dbg.renderer.backend,draw=back.draw;let drawn=0;back.draw=function(...a){drawn++;return draw.apply(this,a);};
      const draws=[];for(let i=0;i<4;i++){run(1/30);const t=performance.now();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));drawn=0;look();draws.push(performance.now()-t);calls.push(drawn);}
      back.draw=draw;
      return {frameMs:+(all/240).toFixed(2),vfxMs:+(cost/240).toFixed(3),particles:[Math.round(parts.reduce((a,b)=>a+b)/240),Math.max(...parts)],calls:Math.max(...calls)};
    },[n,[60,60,17,.35,.82]])));
  }
  const until=Date.now()+1000*(process.env.LIMIT||560);
  for(const n of process.env.PERF?[]:names){
    const e=EFFECTS[n],t0=Date.now();if(!e){console.log('unknown',n);continue;}
    if(t0>until){console.log('out of time before',n);break;}
    try{
      const o={at:e.at,pre:e.pre,skip:e.skip,profile:process.env.PROFILE||e.profile||'High',sky:process.env.SKY||e.sky||'Daylight',ground:e.ground,lake:e.lake};
      await page.evaluate(([n,o])=>stage(n,EFFECTS[n].set,o),[n,o]);
      if(/fire|pitch|burn|naph|oil|night|brigade/.test(n)){await page.evaluate(()=>app.R._dbg.plumes.load?.());}
      if(n==='brigade')await page.evaluate(()=>assets.finishBuildings(app.R._dbg.bRecs));
      const parts=[];
      for(let i=0;i<frames;i++){
        const label=await page.evaluate(([n,i,gap])=>{EFFECTS[n].tick?.(kit,i);if(i)run(gap);look();return info();},[n,i,e.gap]);
        await settle();
        const left=(i%cols)*cell,top=Math.floor(i/cols)*high;
        parts.push({input:await page.screenshot({type:'jpeg',quality:92}),left,top},
          {input:Buffer.from(`<svg width="${cell}" height="16"><text x="4" y="12" font-size="11" fill="#fff" stroke="#000" stroke-width=".4">${n} ${label}</text></svg>`),left,top});
      }
      const file=`${out}/${process.env.PREFIX||''}${n}.jpg`;
      await sharp({create:{width:cell*cols,height:high*Math.ceil(frames/cols),channels:3,background:'#222'}}).composite(parts).jpeg({quality:86}).toFile(file);
      console.log(file,((Date.now()-t0)/1000).toFixed(1)+'s');
    }catch(x){console.log('FAILED',n,String(x).slice(0,500));}
  }
  if(errors.length)console.log('errors',[...new Set(errors)].slice(0,6));
}finally{await b.close();await game.close();}
