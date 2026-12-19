// Run two identical siege battles in Chromium. Only one of these may prefetch
// in the background. Every tick and the complete final saves must agree.
import assert from 'node:assert/strict';
import { hostGame } from './serve.mjs';
import { browser } from './browser.mjs';
const game=await hostGame({port:0}), b=await browser();
const steps=Math.max(1200,(Number(process.argv[2])||240)*20);
try{
  const page=await b.newPage();
  const issues=[];
  page.on('pageerror',e=>issues.push(e.message));
  page.on('console',e=>{if(e.type()==='error')issues.push(e.text().slice(0,200));});
  await page.route('**/simulation.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Siege test</title>'}));
  await page.goto(game.url+'/simulation.html');
  const results=await page.evaluate(async steps=>{
    const {createPlanner}=await import('./src/planner.js');
    const {newGame}=await import('./src/game.js');
    const {tick,checksum}=await import('./src/battle.js');
    const {encode}=await import('./src/save.js');
    const {setTerrain,idx}=await import('./src/core.js');
    const {TERRAIN}=await import('./src/defs.js');
    const {grantCompany,orderMove,orderAttack}=await import('./src/military.js');
    function battle(){
      const s=newGame(323,'hard');
      for(let y=53;y<94;y++)if(!s.map.occ[idx(62,y)])setTerrain(s,62,y,TERRAIN.ROCK);
      grantCompany(s,s.lords[0],{swordsman:25,archer:12,horsearcher:9});
      grantCompany(s,s.lords[1],{spearman:12,archer:8});
      s.ai.home=[...s.units.values()].filter(u=>u.owner===1&&!u.garr&&u.kind!=='peasant').map(u=>u.id);
      s.ai.massingAt=12;s.ai.status='massing';
      tick(s);
      return s;
    }
    const a=battle(), b=battle(), planner=createPlanner();
    const ready=async()=>{
      const start=performance.now();
      while(planner.stats().busy){
        if(performance.now()-start>5000)throw Error('No reply from planning worker');
        await new Promise(resolve=>setTimeout(resolve,2));
      }
      if(planner.stats().disabled)throw Error('Planning worker disabled');
    };
    planner.frame(b);await ready();
    function orders(s,i){
      if(i===367||i===763)setTerrain(s,62,75,i===367?TERRAIN.SAND:TERRAIN.ROCK);
      if(i%360!==0)return;
      const ids=[...s.units.values()].filter(u=>u.owner===0&&u.kind!=='peasant').map(u=>u.id);
      if(i>=1180)orderAttack(s,ids,s.keepId[1]);
      else orderMove(s,ids,(i/360)%2===0?90:41,77);
    }
    let frames=0;
    for(let i=0;i<steps&&!a.over;i++){
      orders(a,i);orders(b,i);
      tick(a);tick(b);
      planner.frame(b);
      // Mix early delivery with artificially late replies and terrain edits.
      if(i<20||i%360<12||i%19===0)await ready();
      frames++;
      if(checksum(a)!==checksum(b))throw Error('Diverged on tick '+i);
      if(a.simErrors||b.simErrors)throw Error('Simulation errors '+JSON.stringify([a.simErrors,b.simErrors]));
      a.events.length=b.events.length=0;
    }
    await ready();
    const left=JSON.stringify(encode(a)),right=JSON.stringify(encode(b));
    if(left!==right){
      let i=0;while(left[i]===right[i])i++;
      throw Error('Saves differ at byte '+i+' '+left.slice(i-90,i+90)+' vs '+right.slice(i-90,i+90));
    }
    const result={frames,checksum:checksum(a),saveLength:left.length,...planner.stats()};
    planner.stop();
    return result;
  },steps);
  console.log(results);
  assert.deepEqual(issues,[]);
  assert.ok(results.routes>0 && results.regions>0 && results.attacks>0);
  assert.ok(results.frames>=1200);
}finally{
  await b.close();await game.close();
}
