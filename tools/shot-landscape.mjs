// Photograph the land in the real renderer: SHOTS=dir node tools/shot-landscape.mjs (needs Chrome).
// VIEWS=map:view,... picks the pictures; a map is an id of maps.js or frontier@seed; a view is a name below. Without
// VIEWS: every map from far, normal and near, then the fixed spots. PREFIX names the files, PROFILE the quality,
// SIZE=1000x640 the window, COST=1 also measures whole frames (calls, triangles, milliseconds), AT=x,y looks at one spot.
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const E=process.env,[width,height]=(E.SIZE||'1000x640').split('x').map(Number);
// view: [spot, distance, pitch, yaw, light]. A spot is found on the map itself (see spots below), so a view fits every map.
const V={
  whole:['middle',84,1.3,0,'Daylight'],far:['middle',58,.86,.6,'Daylight'],normal:['oasis',26,.9,.6,'Daylight'],near:['oasis',11,.62,.6,'Daylight'],
  edge:['edge',13,.72,.6,'Daylight'],edgefar:['edge',32,.9,.6,'Daylight'],shore:['shore',9,.62,.6,'Daylight'],shorelow:['shore',12,.45,2.4,'Sunset'],
  rock:['rock',12,.62,.6,'Daylight'],rockfar:['rock',30,.9,.6,'Daylight'],cliff:['cliff',19,.62,.6,'Daylight'],ore:['ore',9,.62,.6,'Daylight'],orenear:['ore',5.5,.5,.6,'Daylight'],orelow:['ore',7,.42,2.6,'Sunset'],orefar:['ore',28,.9,.6,'Daylight'],
  road:['road',13,.75,.6,'Daylight'],wadi:['wadi',15,.75,.6,'Daylight'],open:['open',14,.7,.6,'Daylight'],openfar:['open',44,.9,.6,'Daylight'],
  grove:['grove',12,.6,.6,'Daylight'],ruin:['ruin',10,.6,.6,'Daylight'],border:['border',24,.6,-2.2,'Daylight'],borderlow:['border',14,.4,-2.2,'Sunset'],
  sunset:['oasis',24,.55,.6,'Sunset'],horizon:['open',16,.24,.6,'Daylight'],town:['keep',22,.8,.6,'Daylight'],townnear:['keep',10,.6,.6,'Daylight'],village:['keep',26,.85,.6,'Daylight','houses'],lane:['keep',11,.6,.6,'Daylight','houses'],night:['oasis',22,.8,.6,'Moonlight'],
};
const maps=['twin-oases','four-wells','dry-river','canyon','salt-lake','highland-pass','frontier@7','frontier@21','frontier@1234'];
const spots=['twin-oases:edge','twin-oases:edgefar','salt-lake:shore','dry-river:shore','salt-lake:shorelow','twin-oases:rock','canyon:cliff','highland-pass:rockfar','twin-oases:ore','twin-oases:orefar',
  'four-wells:road','twin-oases:wadi','twin-oases:open','twin-oases:openfar','dry-river:grove','twin-oases:ruin','twin-oases:border','salt-lake:borderlow','twin-oases:sunset','twin-oases:horizon','twin-oases:town','twin-oases:townnear'];
const views=E.VIEWS?E.VIEWS.split(','):[...maps.flatMap(m=>['whole','far','normal','near'].map(v=>m+':'+v)),...spots].sort((a,b)=>maps.indexOf(a.split(':')[0])-maps.indexOf(b.split(':')[0]));
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,viewport:{width,height}});
  page.setDefaultTimeout(420000);
  page.on('console',e=>{if(e.type()==='warning'&&!/ReadPixels/.test(e.text()))console.log('warn:',e.text().slice(0,300));});
  await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');});
  await page.waitForFunction(()=>assets.modelsReady());
  await page.evaluate(async([profile])=>{
    const {app}=window,R=app.R,{TERRAIN:T,MAP_W:W,MAP_H:H}=await import('./src/defs.js'),{mapDef}=await import('./src/maps.js'),{tileColor}=await import('./src/atlas.js');
    window.core=await import('./src/core.js');app.start();
    R.setProfile(profile);R.setResolution('native');R.setShadows(profile==='Low'?'off':'on');
    const c=R._dbg.renderer.domElement;document.body.append(c);Object.assign(c.style,{position:'fixed',inset:'0',zIndex:99999});
    window.shot=(x,z,d,pitch,yaw,light)=>{R.lightOverride(light);Object.assign(R.cam,{x,y:z,dist:d,yaw,pitch});
      for(let i=0;i<2;i++)R.frame(app.state,.04,.05);const {tris,calls}=R.stats;return {tris,calls};};
    const gl=R._dbg.renderer.getContext(),px=new Uint8Array(4),sum={calls:0,tris:0};
    for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=gl[k].bind(gl),at=k.startsWith('drawE')?1:2,many=k.endsWith('d')?(at===1?4:3):0;
      gl[k]=(...a)=>{if(a[0]===gl.TRIANGLES){sum.calls++;sum.tris+=a[at]/3*(many?a[many]:1);}return f(...a);};}
    // the scene is drawn once per animation frame, so wait for the next one before each measurement
    window.cost=async()=>{const ms=[];for(let i=0;i<5;i++){await new Promise(requestAnimationFrame);sum.calls=sum.tris=0;const t=performance.now();R.frame(app.state,.04,.05);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);ms.push(performance.now()-t);}
      ms.sort((a,b)=>a-b);return {calls:sum.calls,tris:Math.round(sum.tris),ms:Math.round(ms[2])};};
    window.minimap=()=>{const c=document.createElement('canvas');c.width=W*4;c.height=H*4;const g=c.getContext('2d'),m=app.state.map;
      for(let i=0;i<W*H;i++){g.fillStyle=tileColor(m,i);g.fillRect(i%W*4,(i/W|0)*4,4,4);}return c.toDataURL().split(',')[1];};
    window.spot=name=>{
      const s=app.state,m=s.map,t=m.terrain,at=(x,y)=>x<0||y<0||x>=W||y>=H?-1:t[y*W+x],keep=s.lords[0];
      if(name==='middle')return [64,64];
      if(name==='keep')return [keep.x+2,keep.y+4];
      if(name==='border')return [W-5,44];
      if(name==='ruin'){const r=R.scenery.ruinSites[0];if(r)return [r.x,r.y];}
      if(name==='road'||name==='wadi'){const d=mapDef(s.mapId),r=(d[name+'s']||[])[0];if(r){const f=.45,u=.55;return [0,1].map(k=>u*u*r[0][k]+2*u*f*r[1][k]+f*f*r[2][k]);}}
      const share=(x,y,r,f)=>{let n=0,a=0;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){a++;if(f(at(x+i,y+j),(y+j)*W+x+i))n++;}return n/a;};
      const S=(x,y)=>share(x,y,4,(k,i)=>k===T.SAND&&!(m.dune?.h[i]>8)),dune=(x,y)=>share(x,y,5,(k,i)=>m.dune?.h[i]>8);
      const score={
        oasis:(x,y)=>share(x,y,6,k=>k===T.FERTILE)+share(x,y,5,k=>k===T.WATER)*1.3+share(x,y,6,k=>k===T.PALM),
        edge:(x,y)=>at(x,y)===T.FERTILE?1-Math.abs(share(x,y,4,k=>k===T.FERTILE)-.5)-Math.abs(S(x,y)-.45)-dune(x,y):-1,
        shore:(x,y)=>at(x,y)===T.WATER?1-Math.abs(share(x,y,4,k=>k===T.WATER)-.5)-share(x,y,4,k=>k===T.PALM):-1,
        rock:(x,y)=>at(x,y)===T.ROCK?share(x,y,3,k=>k===T.ROCK)-share(x,y,5,k=>k===T.WATER)-dune(x,y):-1,
        cliff:(x,y)=>at(x,y)===T.ROCK?share(x,y,8,k=>k===T.ROCK):-1,
        ore:(x,y)=>m.ore[y*W+x]?1+share(x,y,4,(k,i)=>m.ore[i])-dune(x,y):-1,
        grove:(x,y)=>share(x,y,4,k=>k===T.PALM)-share(x,y,4,k=>k===T.WATER),
        open:(x,y)=>share(x,y,8,(k,i)=>k===T.SAND&&!(m.dune?.h[i]>8)),
      }[name]||(()=>0);
      let best=[64,64],n=-9;
      for(let y=9;y<H-9;y++)for(let x=9;x<W-9;x++){if(s.lords.some(l=>Math.hypot(l.x-x,l.y-y)<13))continue;const k=score(x,y)-Math.hypot(x-64,y-64)*.0008;if(k>n){n=k;best=[x+.5,y+.5];}}
      return best;};
  },[E.PROFILE||'High']);
  const {writeFileSync,mkdirSync}=await import('node:fs'),out=E.SHOTS||'.';mkdirSync(out,{recursive:true});
  let map='';
  for(const v of views){
    const [id,name]=v.split(':'),[where,d,pitch,yaw,light,extra]=V[name],file=`${out}/${E.PREFIX||''}${v.replace(/[:@]/g,'-')}`;
    if(id!==map){map=id;const [m,seed]=id.split('@');
      await page.evaluate(([m,seed])=>{app.setSkirmish({map:m},seed);app.start();app.R.frame(app.state,.04,.05);},[m,+seed||+E.SEED||1234]);await page.waitForTimeout(900);
      if(!E.VIEWS||E.MINIMAP)writeFileSync(`${out}/${E.PREFIX||''}${id.replace('@','-')}-minimap.png`,Buffer.from(await page.evaluate(()=>minimap()),'base64'));}
    const at=E.AT?E.AT.split(',').map(Number):await page.evaluate(n=>spot(n),where);
    if(extra==='houses')await page.evaluate(()=>{const s=app.state,l=s.lords[0];if(s.shotHouses)return;s.shotHouses=1; // a young town: homes, trades and a farm, each on the first free plot
      for(const [k,dx,dy] of [['hovel',-6,3],['hovel',-6,6],['hovel',-3,9],['hovel',5,9],['market',7,4],['woodcutter',10,8],['quarry',-10,-2],['wheatfarm',11,-6],['bakery',2,11],['barracks',-11,9],['chapel',-2,-6]])
        for(let r=0,done=false;r<6&&!done;r++)for(let j=-r;j<=r&&!done;j++)for(let i=-r;i<=r&&!done;i++){const x=l.x+dx+i,y=l.y+dy+j;if(core.canPlace(s,k,x,y,0).ok??core.canPlace(s,k,x,y,0)===true){const b=core.placeBuilding(s,k,x,y,0,{free:true});if(b){b.raisedAt=null;b.works=1;done=true;}}}});
    const a=[...at,d,pitch,yaw,light];
    await page.evaluate(a=>shot(...a),a);await page.waitForTimeout(700);
    const row=await page.evaluate(a=>shot(...a),a);
    if(E.COST)Object.assign(row,await page.evaluate(()=>cost()));
    console.log(v,at.map(n=>+n.toFixed(1)).join(','),JSON.stringify(row));
    await page.screenshot({path:file+'.png'});
  }
  if(errors.length)console.log('errors',errors.slice(0,5));
}finally{await b.close();await game.close();}
