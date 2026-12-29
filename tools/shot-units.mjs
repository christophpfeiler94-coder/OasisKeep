// Photograph soldiers in the real renderer: SHOTS=dir node tools/shot-units.mjs immortal swordsman halberdier spearman
// The first kind is the star. VIEWS=close,line,normal,both,attack,march,back,wall,ranks,ranksnear,ranksback,ranksfight,houses,panel picks the scenes; PREFIX names the files. DPR=3 CLIP=x,y,width,height photographs a detail, CAM=x,y,distance,yaw,pitch looks from elsewhere. PACKED=1 loads the trebuchet on its wagon. LEARN=armour:3,blades:2 shows what both armies have learned.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const kinds=process.argv.slice(2),views=(process.env.VIEWS||'close,line,normal,both,attack,march,back,wall,panel').split(',');
const [star,...others]=kinds,game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext({deviceScaleFactor:+process.env.DPR||1});
const name=v=>`${process.env.SHOTS||'.'}/${process.env.PREFIX||''}${star}-${v}.png`;
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width:1280,height:800}});
  page.setDefaultTimeout(400000);
  page.on('console',e=>{if(e.type()==='warning')console.log('warn:',e.text().slice(0,200));});
  await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');});
  await page.waitForFunction(k=>assets.modelsReady()&&k.every(x=>{assets.wantUnit(x);return assets.getUnitModel(x);}),kinds);
  await page.evaluate(()=>assets.finishBuildings(new Map(),false)); // the second wave is drawn once all of it is in
  await page.evaluate(async([PACK,LEARN])=>{
    const {app}=window,s=app.state,R=app.R;const {TERRAIN}=await import('./src/defs.js');
    window.core=await import('./src/core.js');app.start();window.packed=PACK;for(const [k,v] of LEARN)for(const o of [0,1])((s.research||={})[o]||={})[k]=v;
    s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;s.units.clear();s.navVersion++;s.mapVersion++;s.time=30;s.fires=[];
    R.setProfile('High');R.setResolution('native');R.setShadows('on');
    window.put=(kind,own,x,y,dir,o={})=>{const u=core.spawnUnit(s,kind,own,x,y);Object.assign(u,{dir,ord:0,hx:x,hy:y},packed?{packed:true}:{},o);return u;};
    window.shot=(x,z,d,yaw,pitch)=>{Object.assign(R.cam,{x,y:z,dist:d,yaw,pitch});R.frame(s,.0001,0);R.frame(s,.0001,0);};
  },[!!process.env.PACKED,(process.env.LEARN||'').split(',').filter(Boolean).map(q=>q.split(':')).map(([k,v])=>[k,+v])]);
  await page.evaluate(async()=>{await (await import('./src/insignia.js')).loadInsignia();});
  // ULTRA=1: the surfaces of Ultra Fidelity on the figures, where no graphics card can run the mode itself
  if(process.env.ULTRA)await page.evaluate(async kinds=>{
    const {unitSurface,clothSpan,dress}=await import('./src/figure-surface.js'),T=await import('three'),at=n=>new URL('./assets/ultra/units/'+n+'.ktx2',location.href).href;
    for(const k of kinds){
      const um=assets.getUnitModel(k),maps=await Promise.all([k,k+'-mask'].map(n=>assets.loadCompressed(at(n))));for(const t of maps){t.colorSpace=T.NoColorSpace;t.anisotropy=8;t.needsUpdate=true;}
      const high=dress(k,um),own=um.mat.map(m=>unitSurface(m,...maps,false,clothSpan(um.frames.idle))),geo=new Set(Object.values(um.frames));
      app.R._dbg.scene.traverse(o=>{if(geo.has(o.geometry)&&o.material){o.material=own[o.material===high[1]?1:0];}})
    }
  },kinds);
  const canvas=()=>page.evaluate(()=>{const c=app.R._dbg.renderer.domElement;window.stage||=[...document.body.children];document.body.replaceChildren(c);Object.assign(c.style,{position:'fixed',inset:'0'});});
  const scenes={ // [setup, camera x y dist yaw pitch]; the sim is not running, poses are set by hand
    close:[(k,o)=>{put(k,0,59.5,60,1.35);put(k,1,60.5,60,1.75);},[60,59.55,2.7,0,.3]],
    side:[(k,o)=>{[.2,1,1.8,2.6,3.6].forEach((d,i)=>put(k,i%2,58.4+i*.8,60,d));},[60,59.7,3.6,0,.35]],
    line:[(k,o)=>{[k,...o,k].forEach((q,i,a)=>put(q,0,60+(i-(a.length-1)/2)*.95,60,1.5));},[60,59.7,5.2,0,.42]],
    normal:[(k,o)=>{[k,...o].forEach((q,j)=>{for(let i=0;i<8;i++)put(q,i<4?0:1,54.5+j*3.6+(i%2)*.85,57+(i>>1)*1.1+(i>3?2.2:0),i<4?1.5:-1.5);});},[60,60.3,18,0,.9]],
    both:[(k,o)=>{for(let i=0;i<5;i++){put(k,0,58+i*1,59,1.2+.15*i);put(k,1,58+i*1,61,1.2+.15*i);}},[60,60,8,.2,.6]],
    attack:[(k,o)=>{[0,.3,.65,.95,1.2].map(v=>k==='crossbowman'?v*2.4:v).forEach((cd,i)=>{put(k,0,57.6+i*1.15,60,.15,{anim:'attack',cd});put(k,1,57.6+i*1.15,61.6,2.9,{anim:'attack',cd});});},[60,60.6,7.2,.15,.45]],
    march:[(k,o)=>{for(let i=0;i<8;i++)put(k,i>>2,58.2+(i%4)*1.15,59.4+(i>>2)*1.6,.9,{anim:'walk'});},[60,60,7,.35,.5]],
    back:[(k,o)=>{[k,k,...o].forEach((q,i,a)=>put(q,i===1?1:0,60+(i-(a.length-1)/2)*.95,60,-1.5));},[60,59.7,5.4,0,.5]],
    wall:[(k,o)=>{for(let i=0;i<9;i++)put(k,0,57.6+i*.6,60.6,1.57,{form:'shield',cohesion:true});for(let i=0;i<9;i++)put(o[0]||k,1,57.6+i*.6,62.6,-1.57,{form:'shield',cohesion:true});},[60,60.9,7.4,.5,.5]],
    // marks of experience: recruit, seasoned, veteran, royal guard, and a rival's royal guard. ranksback and ranksnear look closer; houses and housesnear show the dynasties' troops
    ranks:[k=>{[0,50,130,280,280].forEach((xp,i)=>put(k,i>3?1:0,58.2+i*.9,60,1.35,{xp}));},[60,59.8,4.6,0,.32]],
    ranksnear:[k=>{[50,130,280].forEach((xp,i)=>put(k,0,59.35+i*.65,60,1.1,{xp}));},[60,59.95,2.1,0,.3]],
    ranksback:[k=>{[50,130,280].forEach((xp,i)=>put(k,0,59.35+i*.65,60,-1.2,{xp}));},[60,59.95,2.1,0,.42]],
    ranksfight:[k=>{[50,130,280,280].forEach((xp,i)=>put(k,i>2?1:0,58.6+i*.95,60,.4,{xp,anim:i%2?'walk':'attack',cd:.5+.2*i}));},[60,59.9,4,0,.4]],
    houses:[()=>{[['swordsman','samanid'],['archer','timurid'],['horsearcher','seljuk']].forEach(([q,regiment],i)=>[0,130].forEach((xp,j)=>put(q,0,57.9+i*1.45+j*.7,60,1.2,{regiment,xp})));},[60,59.8,5,0,.32]],
    housesnear:[()=>{[['swordsman','samanid',1.9],['swordsman','samanid',-1.2],['archer','timurid',.9],['archer','timurid',-1.5]].forEach(([q,regiment,face],i)=>put(q,0,59.25+i*.5,60,face,{regiment}));},[60,60,1.55,0,.3]],
    drum:[(k,o)=>{app.state.time=30.4;const d=put(k,0,60,60.6,1.4,{anim:'work',drumming:true});put(k,1,63.4,60.9,1.75,{anim:'work',drumming:true});
      for(let i=0;i<6;i++)put(o[0]||'swordsman',0,57+i*1.15,62.4,1.5,{anim:'attack',cd:.2*i});for(let i=0;i<5;i++)put(o[1]||'spearman',0,55.4+i*1.6,57.6,1.4);app.R.setSelection(new Set([d.id]),0);},[60,60.4,13,.1,.75]],
    howdah:[k=>{const s=app.state;[1.35,-.5].forEach((d,i)=>{const u=put(k,i,59.2+i*1.7,60,d,{howdah:3});(s.mil.howdah||={})[u.id]={owner:i,x:u.x,y:u.y,riders:[{hp:9,cd:.5},{hp:9,cd:.9,shotAt:s.time,aim:d},{hp:9,cd:.7}]};});},[60,58.3,5.6,0,.45]],
    dig:[k=>{for(let i=0;i<8;i++){put(k,i>>2,57.9+(i%4)*1.35,59.3+(i>>2)*1.5,1.1,{anim:'work'});}},[60,60.1,7,0,.45]], // eight men, each at his own moment of the spadeful
    torch:[k=>{for(let i=0;i<4;i++)put(k,i%2,58.4+i*1.05,60,[1.2,.4,1.9,-1.2][i],{anim:i?'walk':'attack',cd:.6,lt:1});},[60,59.9,4,0,.4]], // slaves sent to burn a house
    beat:[(k,o)=>{for(let i=0;i<5;i++)put(k,i%2,57.8+i*1.1,60,[1.5,1.2,1.9,-1.2,.6][i],{anim:'work',drumming:true});},[60,59.7,5.4,0,.42]],
  };
  for(const v of views){
    if(v==='panel'){
      await page.evaluate(()=>{const s=app.state;if(window.stage)document.body.replaceChildren(...stage);s.units.clear();
        const keep=s.buildings.get(s.keepId[0]);keep.ark=true;Object.assign(s.res,{gold:900,spears:12,bows:9,swords:8,iron:20});s.pop.idle=9;let br=null;
        for(let r=3;r<14&&!br;r++)for(let y=keep.y-r;y<=keep.y+r&&!br;y++)for(let x=keep.x-r;x<=keep.x+r;x++)if(core.canPlace(s,'barracks',x,y,0,{free:true}).ok){br=core.placeBuilding(s,'barracks',x,y,0,{free:true});break;}
        document.getElementById('gate')?.remove();app.menu.close?.();app.menu.hide?.();document.querySelectorAll('#menu,.overlay').forEach(e=>e.classList.add('hidden'));app.select(null,br.id);window.brk=br;shot(br.x,br.y,20,0,.9);});
      await page.waitForTimeout(400);await page.evaluate(k=>{const n=[...document.querySelectorAll('#recruit .niche')].find(e=>e.textContent.includes(k));n?.dispatchEvent(new MouseEvent('mouseenter'));n?.onmouseenter?.();},star[0].toUpperCase()+star.slice(1));
      await page.waitForTimeout(300);await page.screenshot({path:name(v)});continue;
    }
    await canvas();const [set,look]=scenes[v],cam=process.env.CAM?process.env.CAM.split(',').map(Number):look;
    await page.evaluate(([src,k,o])=>{app.state.units.clear();(0,eval)('('+src+')')(k,o);},[set.toString(),star,others]);
    await page.evaluate(a=>shot(...a),cam);await page.waitForTimeout(process.env.LEARN?9000:1200);await page.evaluate(a=>shot(...a),cam);
    await page.screenshot({path:name(v),...(process.env.CLIP?{clip:Object.fromEntries(process.env.CLIP.split(',').map((n,i)=>[['x','y','width','height'][i],+n]))}:{})});console.log(v);
  }
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
