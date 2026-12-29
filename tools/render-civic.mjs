// Photograph the building menu's pictures in the game itself: node tools/render-civic.mjs [name ...] (needs Chrome).
// Each building is put up on an empty map and drawn by the game's own renderer, in its full detail and in the game's
// daylight. A second pass draws only what the building brought with it; its alpha cuts the picture out of the desert.
// Run it again for every building whose model or materials change. OUT=dir writes somewhere else.
import { mkdir, writeFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
import sharp from 'sharp';

// yaw and pitch of the camera, then: ground [x0,y0,x1,y1] keeps that patch of land in the picture, in tiles from the plot;
// flat: nothing but that patch, for what is dug into it; herd: with the animals
const plot=n=>({ground:[0,0,n,n]});
const views={
  wall:[.75,.42],palisade:[.75,.42],stairs:[.75,.5],tower:[.5,.42],watchtower:[.5,.4],bastion:[.5,.45],
  gatehouse:[.55,.36],greatgate:[.5,.42],
  pitch:[.7,.62,{ground:[-1.1,-.8,2.1,1.8],flat:true}],killingpit:[.7,.62,{ground:[-.35,-.35,1.35,1.35]}],
  barracks:[.42,.56],mercpost:[.5,.5],stables:[.5,.58],siegeworks:[.5,.58],
  stockpile:[.42,.62],woodcutter:[.5,.52],quarry:[.5,.52],ironmine:[.5,.5],excavator:[.5,.5],marblequarry:[.5,.52],camelyard:[.4,.6],
  datefarm:[.6,.62,plot(4)],wheatfarm:[.6,.62,plot(4)],teafarm:[.6,.62,plot(4)],goatfarm:[.52,.56,{herd:true}],
  fishinghut:[.6,.5,{ground:[-.1,-.1,2.1,2.25]}],
  granary:[.4,.52],mill:[.5,.42],bakery:[.5,.5],
  well:[.5,.45],canal:[.7,.72,{ground:[-1.6,-1.1,1.4,1.9],flat:true}],bridge:[.75,.5,{ground:[-.4,-.3,1.4,1.3]}],
  aqueduct:[.75,.42],reservoir:[.5,.5],
  hovel:[.5,.52],hovel2:[.5,.5],hovel3:[.5,.45],road:[.7,.66],market:[.5,.5],
  chapel:[.5,.45],cathedral:[.46,.5],chaikhana:[.52,.47],bathhouse:[.5,.5],garden:[.5,.62],
  dungeon:[.5,.5],university:[.4,.56],observatory:[.49,.72],
  armoury:[.44,.56],fletcher:[.5,.5,{ground:[0,0,2,2.45]}],spearmaker:[.5,.52],blacksmith:[.5,.5],tannery:[.46,.6],
  shahizinda:[.5,.55],bazaar:[.48,.46],kalyan:[.5,.42],madrasa:[.33,.58],
  ulughbeg:[.5,.69],sultanhan:[.37,.52],mausoleum:[.47,.38],
  keep:[.42,.5],keep2:[.42,.5],arkkeep:[.4,.62],
  armoury2:[.44,.56],armoury3:[.44,.56],barracks2:[.42,.56],barracks3:[.42,.56],
  university2:[.4,.56],university3:[.4,.56],observatory2:[.49,.72],observatory3:[.49,.72],
  mill2:[.5,.42],mill3:[.5,.42],bakery2:[.5,.5],bakery3:[.5,.5],wheatfarm2:[.6,.62,plot(4)],wheatfarm3:[.6,.62,plot(4)],
};
const types=process.argv.length>2?process.argv.slice(2):Object.keys(views);
for(const type of types)assert.ok(Object.hasOwn(views,type),type);
const destination=resolve(process.env.OUT||fileURLToPath(new URL('../assets/icons/architecture/',import.meta.url)));
await mkdir(destination,{recursive:true});
const SIDE=1024,host=await hostGame({port:0}),b=await browser();
try{
  const {page,errors}=await testPage(await b.newContext(),host.url,{fast:false,viewport:{width:SIDE,height:SIDE}});
  page.setDefaultTimeout(300000);
  await page.evaluate(async types=>{
    window.assets=await import('./src/render-assets.js');
    for(const k of [...types,'wall','bastion'])assets.wantModel(k);
  },types);
  await page.waitForFunction(types=>assets.modelsReady()&&types.every(k=>!/\d$/.test(k)||assets.getModel(k)),types);
  await page.evaluate(async types=>{ // the full sheets, not their previews
    const sheets=[['scan-library','scanDetail'],['civic-materials','civicDetail'],['fort-stone','fortDetail']];
    await Promise.all(sheets.map(async([file,name])=>(await import(`./src/${file}.js`))[name]()));
    const {SETS}=await import('./src/ark-marble.js');
    if(types.some(k=>/^ark|[23]$/.test(k)))await Promise.all([SETS.honey.detail(),SETS.ark.detail()]);
    if(types.includes('goatfarm'))while(!['nanny','billy'].every(k=>{assets.wantUnit(k);return assets.getUnitModel(k);}))await new Promise(r=>setTimeout(r,200));
  },types);
  await page.evaluate(async side=>{
    const T=await import('three'),{BUILDINGS,TERRAIN,MAP_W}=await import('./src/defs.js');
    const core=await import('./src/core.js'),{updateIrrigation}=await import('./src/irrigation.js');
    const {keepStores}=await import('./src/stores.js'),{farmFields}=await import('./src/economy.js');
    const {app}=window,s=app.state,R=app.R,{scene,renderer,camera}=R._dbg,X=60,Y=50;
    app.start();s.units.clear();s.fires=[];s.time=326; // the sun stands high, over the photographer's left shoulder
    
s.map.trees.fill(0);delete s.map.rise;delete s.map.dune;
    R.setProfile('High');R.setResolution('native');R.setShadows('on');R.setDetail('max');
    document.body.replaceChildren(renderer.domElement);
    Object.assign(renderer.domElement.style,{position:'fixed',inset:'0',width:side+'px',height:side+'px'});
    R.resize();
    const sheet=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffffff}));
    const target=new T.RenderTarget(side,side,{samples:4});
    const solid=m=>m.isMesh||m.isPoints||m.isLine||m.isSprite;
    const meshes=x=>!x?[]:x.meshes?x.meshes:x.mesh?[x.mesh]:Object.values(x).flatMap(meshes);
    // builders' dust, wild plants and goods strewn about, street lamps and passers-by: in the game, but not in the picture
    const litter=()=>{const all=[];scene.traverse(m=>{if(m.name==='Ultra ground cover')m.traverse(k=>all.push(k));});return all;}; // stones and twigs on the sand
    const passing=herd=>new Set([...scene.children.filter(m=>m.name==='Effects'),...litter(),...meshes(R._dbg.flora),
      ...['lamp','glass','halo'].flatMap(k=>meshes(R._dbg.atmosphere[k])),...herd?[]:[...R._dbg.life.meshes,...[...R._dbg.poses.active].flatMap(meshes)]]);
    const drawn=()=>{ // the desert is laid out anew whenever the map changes, so meshes are told apart by shape as well
      const all=new Map(),shapes=new Set();
      scene.traverseVisible(m=>{if(solid(m)){all.set(m,m.isInstancedMesh?m.count:1);if(!m.isInstancedMesh)shapes.add(m.geometry.attributes.position?.count);}});
      return {all,shapes};
    };
    const frame=(n=1)=>{while(n--)R.frame(s,.04,.05);};
    const blind=(n=1)=>{const {post}=R._dbg,draw=post.draw;post.draw=()=>{};try{frame(n);}finally{post.draw=draw;}}; // everything but the drawing
    const land=(x0,y0,x1,y1,t)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)s.map.terrain[y*MAP_W+x]=t;};
    const put=(type,x=X,y=Y)=>{
      const b=core.placeBuilding(s,type,x,y,0,{free:true});
      if(!b)throw Error('No place for '+type);
      b.raisedAt=null;b.works=1;b.dug=1;return b;
    };
    const row=(type,from,to)=>{for(let x=from;x<=to;x++)put(type,X+x);};
    const lake=()=>{land(X-9,Y-5,X-5,Y+8,TERRAIN.WATER);row('canal',-5,5);};
    const around={ // what stands there already and stays out of the picture
      stairs:()=>put('wall',X,Y-1),bridge:lake,
    };
    let before;
    const gained=herd=>{
      const out=passing(herd);
      return new Set([...drawn().all].filter(([m,n])=>!out.has(m)&&(before.all.has(m)?n>before.all.get(m):m.isInstancedMesh||!before.shapes.has(m.geometry.attributes.position?.count))).map(([m])=>m));
    };
    const stage={
      wall:()=>row('wall',-1,2),palisade:()=>row('palisade',-1,1),road:()=>row('road',-1,1),
      aqueduct:()=>row('aqueduct',-1,1),pitch:()=>row('pitch',-1,1),
      gatehouse:()=>{row('wall',-1,1);put('gatehouse');},
      canal:()=>{land(X-9,Y-5,X-5,Y+8,TERRAIN.WATER);row('canal',-5,0);for(let y=1;y<5;y++)put('canal',X,Y+y);},
    };
    const clear=()=>{
      s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(TERRAIN.SAND);s.map.ore.fill(0);delete s.map.marble;s.navVersion++;s.mapVersion++;
    };
    window.raise=async type=>{ // puts the building up and finds out what the scene gained by it
      const model=type==='arkkeep'?'keep':type.replace(/\d$/,''),d=BUILDINGS[model],level=+type.match(/\d$/)?.[0]||1;
      const w=level>1&&model==='keep'?5:d.w;
      clear();
      if(d.needs==='fertile')land(X,Y,X+4,Y+4,TERRAIN.FERTILE);
      if(d.needs==='onRock'||d.needs==='onOre'){land(X,Y,X+d.w,Y+d.h,TERRAIN.ROCK);for(let y=0;y<d.h;y++)for(let x=0;x<d.w;x++)s.map.ore[(Y+y)*MAP_W+X+x]=1;}
      if(d.needs==='onMarble'){s.map.marble=new Uint8Array(s.map.terrain.length);for(let y=0;y<d.h;y++)for(let x=0;x<d.w;x++){const i=(Y+y)*MAP_W+X+x;s.map.terrain[i]=TERRAIN.ROCK;s.map.marble[i]=1;}}
      if(d.needs==='shore')land(X-9,Y+d.h-1,X+12,Y+12,TERRAIN.WATER);
      if(d.needs==='nearPalm')land(X-5,Y,X-4,Y+1,TERRAIN.PALM);
      Object.assign(R.cam,{x:X+w/2,y:Y+w/2,dist:w*2+4,yaw:.5,pitch:.5});
      around[type]?.();updateIrrigation(s);blind(4);before=drawn();
      if(stage[type])stage[type]();
      else{
        const b=put(model);
        if(level>1)b.stage=level;
        if(model==='reservoir')b.stored=80;
        if(w!==d.w){b.w=b.h=w;}
        if(type==='arkkeep')b.ark=true;
        if(d.fields)for(const f of farmFields(b))f.g=.95;
        Object.assign(s.res,{wood:80,stone:60,iron:30,wheat:30,flour:20,tea:20,leather:30,bread:60,dates:40,cheese:40,fish:30});
        keepStores(s);
      }
      updateIrrigation(s);s.navVersion++;s.mapVersion++;
      const models=[...s.buildings.values()].map(b=>b.id);
      for(let i=0;i<600;i++){ // the model itself, then its baked shade, which comes with the lighter levels where it has them
        blind();
        const recs=models.map(id=>R._dbg.bRecs.get(id)).filter(r=>r?.mesh);
        if(recs.every(r=>r.real&&(assets.getModel(r.mk)?.lods||i>60)))break;
        await new Promise(r=>setTimeout(r,100));
      }
      await new Promise(r=>setTimeout(r,600));blind(3);
      window.kinds=[...s.buildings.values()].map(b=>[b.type,R._dbg.bRecs.get(b.id)?.mk,R._dbg.bRecs.get(b.id)?.real]);
      return {kinds:JSON.stringify(kinds.at(-1)),w,h:R._dbg.bRecs.size&&(assets.getModel(kinds.at(-1)[1])?.height||1)};
    };
    window.photograph=async({x,z,dist,yaw,pitch},{ground,flat,herd},sketch)=>{ // a sketch only finds the outline
      Object.assign(R.cam,{x,y:z,dist,yaw,pitch});
      blind(2); // the levels of detail settle
      let picture='';const keep=gained(herd);
      if(!sketch){
        const hidden=[...passing(herd)].map(m=>[m,m.layers.mask]);
        for(const [m] of hidden)m.layers.mask=0;
        frame(2);picture=renderer.domElement.toDataURL('image/png').split(',')[1];
        for(const [m,mask] of hidden)m.layers.mask=mask;
      }
      if(flat)keep.clear();
      const back=[],was=scene.background,node=scene.backgroundNode,fog=scene.fog;
      scene.traverse(m=>{if(solid(m)&&!keep.has(m)&&m.visible){back.push([m,m.layers.mask]);m.layers.mask=0;}});
      const leaves=new Set([...keep].flatMap(m=>m.material).filter(m=>m.blending===T.CustomBlending&&m.blendSrcAlpha===T.ZeroFactor));
      for(const m of leaves){m.blendSrcAlpha=T.OneFactor;m.blendDstAlpha=T.OneMinusSrcAlphaFactor;} // foliage leaves the canvas's alpha alone; here it has to write it
      if(ground){
        const [x0,y0,x1,y1]=ground;
        sheet.position.set(X+(x0+x1)/2,.015,Y+(y0+y1)/2);sheet.scale.set(x1-x0,1,y1-y0);scene.add(sheet);
      }
      scene.background=null;scene.backgroundNode=null;
      const color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),old=renderer.getRenderTarget();
      renderer.setClearColor(0,0);renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
      const px=await renderer.readRenderTargetPixelsAsync(target,0,0,side,side);
      renderer.setRenderTarget(old);renderer.setClearColor(color,alpha);
      scene.background=was;scene.backgroundNode=node;scene.fog=fog;scene.remove(sheet);
      for(const [m,mask] of back)m.layers.mask=mask;
      for(const m of leaves){m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;}
      let text='';const a=new Uint8Array(side*side); // WebGL reads from the bottom up
      for(let y=0;y<side;y++)for(let x=0;x<side;x++)a[y*side+x]=px[((side-1-y)*side+x)*4+3];
      for(let i=0;i<a.length;i+=8192)text+=String.fromCharCode(...a.subarray(i,i+8192));
      return {picture,mask:btoa(text)};
    };
  },SIDE);
  const box=mask=>{
    let x0=SIDE,y0=SIDE,x1=-1,y1=-1;
    for(let y=0;y<SIDE;y++)for(let x=0;x<SIDE;x++)if(mask[y*SIDE+x]>100){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    return [x0,y0,x1+1,y1+1];
  };
  for(const type of types){
    const [yaw,pitch,extra={}]=views[type],at=await page.evaluate(t=>raise(t),type),c=at.w/2;
    const ahead=at.h/2/Math.tan(pitch); // the camera looks at the ground: aim behind the building, so that its middle is in the middle
    const view={x:60+c-ahead*Math.sin(yaw),z:50+c-ahead*Math.cos(yaw),dist:at.w*3+at.h*2.5+4,yaw,pitch};let shot,mask,edge;
    for(let i=0;i<6;i++){ // step up to the building until it fills the picture
      shot=await page.evaluate(([v,g])=>photograph(v,g,true),[view,extra]);mask=Buffer.from(shot.mask,'base64');edge=box(mask);
      const [x0,y0,x1,y1]=edge,size=Math.max(x1-x0,y1-y0)/SIDE;
      assert.ok(size>0,type+' is not in the picture');
      const cx=((x0+x1)/2/SIDE-.5),cy=((y0+y1)/2/SIDE-.5),span=2*view.dist*Math.tan(18*Math.PI/180);
      if(process.env.DEBUG)console.log(type,JSON.stringify(at),edge.join(),view.dist);
      if(size>.8&&size<.97&&x0>2&&y0>2&&x1<SIDE-2&&y1<SIDE-2)break;
      const right=cx*span,up=-cy*span/Math.sin(pitch);
      view.x+=right*Math.cos(yaw)-up*Math.sin(yaw);view.z+=-right*Math.sin(yaw)-up*Math.cos(yaw);
      view.dist*=size/.88;
    }
    shot=await page.evaluate(([v,g])=>photograph(v,g),[view,extra]);mask=Buffer.from(shot.mask,'base64');edge=box(mask);
    const [x0,y0,x1,y1]=edge,side=Math.ceil(Math.max(x1-x0,y1-y0)*1.036),pad=SIDE/2;
    const left=pad+Math.round((x0+x1-side)/2),top=pad+Math.round((y0+y1-side)/2);
    if(process.env.DEBUG)await writeFile(`${destination}/${type}-raw.png`,Buffer.from(shot.picture,'base64'));
    const cut=await sharp(Buffer.from(shot.picture,'base64')).ensureAlpha().raw().toBuffer();
    for(let i=0;i<mask.length;i++)cut[i*4+3]=mask[i];
    // a little brighter than in the game, to read at 68 pixels on the dark menu
    const wide=await sharp(cut,{raw:{width:SIDE,height:SIDE,channels:4}}).extend({top:pad,bottom:pad,left:pad,right:pad,background:{r:0,g:0,b:0,alpha:0}}).raw().toBuffer();
    const img=await sharp(wide,{raw:{width:2*SIDE,height:2*SIDE,channels:4}}).extract({left,top,width:side,height:side}).resize(256,256).modulate({brightness:1.15}).webp({quality:92,alphaQuality:100,smartSubsample:true}).toBuffer();
    const alpha=await sharp(img).extractChannel('alpha').raw().toBuffer();
    if(!process.env.DEBUG)assert.ok(alpha.filter(v=>v>128).length>7000&&!alpha[0]&&!alpha.at(-1),type);
    await writeFile(`${destination}/${type}.webp`,img);
    console.log(type,img.length,at.kinds);
  }
  assert.deepEqual(errors,[]);
}finally{
  await b.close();await host.close();
}
