// Exercise the shipping character bakes through the in-game pose pool and
// the actual photo camera. SHOTS is optional and never affects the saves.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { hostGame } from './serve.mjs';
import { browser,testPage } from './browser.mjs';
const game=await hostGame({port:0}),b=await browser(),ctx=await b.newContext();
const shots=process.env.SHOTS,issues=[];
ctx.on('console',e=>{
  if(e.type()==='error'||e.type()==='warning'&&/THREE|shader|missing|failed/i.test(e.text()))
    issues.push(e.text().slice(0,320));
});
try{
  const {page,errors}=await testPage(ctx,game.url,{fast:false,
    viewport:shots?{width:1280,height:720}:{width:640,height:360}});
  await page.evaluate(async()=>{window.assets=await import('./src/render-assets.js');});
  await page.waitForFunction(()=>assets.modelsReady()&&['engineer','hakim','dervish','horsearcher','camelknight'].every(k=>assets.LOD_STATS[k]),
    null,{timeout:180000});
  const setup=await page.evaluate(async()=>{
    const {app,assets}=window,{state:s,R}=app;
    const {placeBuilding,spawnUnit}=await import('./src/core.js');
    const {TERRAIN,MAP_W,UNITS}=await import('./src/defs.js');
    const {compatible}=await import('./src/render-poses.js');
    const {crown}=await import('./src/sockets.js');
    const {gripTarget,pushGrip}=await import('./src/siege-crew.js');
    let worst=0,poses=0;
    for(const kind of ['engineer','hakim','dervish','horsearcher','camelknight']){
      const m=assets.getUnitModel(kind);
      if(!m.mat[1].userData.team||m.mat[0].userData.team)throw Error('Missing team dye on '+kind);
      for(const [name,geo] of Object.entries(m.frames)){
        if(!compatible(m.frames.idle,geo)||!compatible(m.lo.idle,m.lo[name]))throw Error('Incompatible '+name);
        const {at,tilt}=crown(geo,m.frames.idle);
        if(!(at.y>.31&&at.y<(m.mount?1.2:.76)&&Math.abs(tilt.length()-1)<.00001))throw Error('Lost crown '+kind+'/'+name);
        poses++;
      }
      if(kind==='dervish'){
        if(m.attack.length!==12||m.attackT!==1.2)throw Error('Missing whirl');
        m.attack.forEach((key,i)=>{
          const g=m.frames[key];
          if(Math.abs(g.userData.turn-i*Math.PI/6)>1e-8)throw Error('Wrong audit angle');
        });
      }
      for(const keys of kind==='engineer'?[m.sets.winch,m.sets.push]:[]){
        const winding=keys===m.sets.winch;
        for(let i=0;i<keys.length;i++){
          const a=m.frames[keys[i]].userData.hands,b=m.frames[keys[(i+1)%keys.length]].userData.hands;
          for(let t=0;t<1;t+=.125)for(let hand=0;hand<a.length;hand++){
            const target=winding?gripTarget((i+t)/keys.length):
              [pushGrip.forward,pushGrip.height,(hand?-1:1)*pushGrip.span];
            const delta=a[hand].map((x,k)=>x*(1-t)+b[hand][k]*t-target[k]);
            worst=Math.max(worst,Math.hypot(...delta));
          }
        }
      }
    }
    app.start();
    s.units.clear();s.buildings.clear();s.map.occ.fill(0);
    s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;
    s.navVersion++;s.mapVersion++;s.time=30;
    // Keep procedural dunes away from the test actors.
    Object.assign(s.lords[0],{x:60,y:50});
    for(let i=0;i<12;i++)placeBuilding(s,'wall',64,51+i,0,{free:true});
    placeBuilding(s,'watchtower',64,49,0,{free:true});
    placeBuilding(s,'keep',60,49,0,{free:true});
    for(const [x,y] of [[56,53],[60,53],[63,62],[62,52]]){
      const i=y*MAP_W+x;s.map.terrain[i]=TERRAIN.PALM;s.map.trees[i]=27;
    }
    const ram=spawnUnit(s,'ram',0,59,58,{crew:4});
    const cat=spawnUnit(s,'catapult',0,58.4,55.75,{crew:2,anim:'attack'});
    const others=[];
    for(const side of [0,1]){
      const x=54+1.23*side;
      others.push(spawnUnit(s,'hakim',side,x,58,{dir:1.75,anim:'attack'}),
        spawnUnit(s,'engineer',side,x+.59,58,{dir:1.5,anim:side?'attack':'work'}));
    }
    const dancer=spawnUnit(s,'dervish',0,57,60,{dir:Math.PI/2,anim:'attack'});
    R.setProfile('Medium');R.setResolution('native');R.setAO('Off');R.setShadows('on');
    const canvas=R._dbg.renderer.domElement;
    document.body.replaceChildren(canvas);
    Object.assign(canvas.style,{position:'fixed',inset:'0'});
    await assets.finishBuildings(new Map([...s.buildings].map(([id,b])=>[id,{b}])));
    const tracks=new Map();
    for(const kind of ['engineer','hakim','dervish','horsearcher','camelknight']){
      for(const [name,g] of Object.entries(assets.getUnitModel(kind).frames))tracks.set(g.attributes.position,kind+'/'+name);
    }
    window.drawCrewFrame=(scene,i)=>{
      const u=i/8;
      ram.anim=scene==='push'?'walk':'idle';ram.x=59+(ram.anim==='walk'?.9*u:0);
      cat.lastLaunch=s.time-1.08-u*1.6;
      for(const o of others)o.cd=UNITS[o.kind].cd*(1-u);
      dancer.cd=UNITS.dervish.cd-(i+.5)*.1;
      const [x,y,h,d,yaw,pitch]=scene==='whirl'?[57,60,.58,2.1,0,.165]:scene==='cast'?[54.89,58,.42,2.52,0,.108]:
        scene==='winch'?[58.34,56.28,.45,1.97,.94,.22]:[ram.x-.37,58,.49,2.34,-.94,.18];
      R.setEye({x:x+d*Math.sin(yaw),y:y+d*Math.cos(yaw),h:h+d*Math.tan(pitch),yaw,pitch,fov:36});
      s.time+=.08;R.frame(s,.08,.08);
      const blends=[];
      if(scene==='brace')R._dbg.scene.traverseVisible(mesh=>{
        if(mesh.isInstancedMesh&&mesh.count&&tracks.get(mesh.geometry.attributes.position)==='engineer/brace')
          blends.push(['engineer/brace']);
      });
      for(const batch of R._dbg.poses.active){
        const {position,_pose,_nextPosition}=batch.geom.attributes;
        for(let k=0;k<batch.n;k++)if(_pose.getX(k)>0&&_pose.getX(k)<1){
          const from=tracks.get(position);
          if(scene==='whirl'&&from?.startsWith('dervish/attack')){
            const m=batch.M,angle=Math.atan2(m[16*k+2],m[16*k]);
            const expected=dancer.dir-(i+.5)*Math.PI/6;
            if(Math.abs(Math.cos(expected-angle)-1)>.0001)throw Error('Whirl direction '+angle+' expected '+expected);
          }
          blends.push([from,tracks.get(_nextPosition)]);
        }
      }
      return blends;
    };
    return {poses,worst};
  });
  assert.equal(setup.poses,63+21+20+19);
  // A linearly interpolated hand cuts inside the crank by at most the
  // sagitta of one twelfth of a turn, plus the endpoint fitting error.
  assert.ok(setup.worst<.003,JSON.stringify(setup));
  console.log('Pose compatibility and maximum hand error in tiles',setup);
  if(shots)await mkdir(shots,{recursive:true});
  for(const scene of ['brace','push','winch','cast','whirl']){
    const keys=new Set();
    for(let i=0;i<(scene==='brace'?1:scene==='whirl'?12:8);i++){
      const rows=await page.evaluate(([scene,i])=>window.drawCrewFrame(scene,i),[scene,i]);
      for(const pair of rows)for(const name of pair)if(name)keys.add(name);
      if(shots)await page.screenshot({path:shots+'/'+scene+'-'+i+'.png'});
    }
    const prefix=scene==='whirl'?'dervish/attack':scene==='cast'?'hakim/attack':'engineer/'+scene;
    const seen=[...keys].filter(k=>k.startsWith(prefix));
    assert.equal(seen.length,{brace:1,push:8,winch:12,cast:6,whirl:12}[scene],scene+' frames '+seen);
    console.log(scene,seen.length);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(issues,[]);
}finally{
  await b.close();await game.close();
}
