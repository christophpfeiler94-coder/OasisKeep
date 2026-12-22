// A slow, unsupported or crashed worker must never delay an order, change
// the number of paths permitted per tick, or put callbacks into a saved game.
// Only consume exact answers. The main thread always has the same solver.
import { findPath } from './core.js';
import { gaitOf } from './dunes.js';
import { routeKey, navRevision, navSnapshot, rankAttack, intelligence, chooseScout } from './planning.js';

const sessions=new WeakMap();
const query=(owner,x,y,tx,ty,opts)=>({owner,sx:Math.floor(x),sy:Math.floor(y),tx:Math.floor(tx),
  ty:Math.floor(ty),id:opts.building?.id||0,climb:!!opts.climb,adjacent:!!opts.adjacent,breach:!!opts.breach,gait:opts.gait||0});
const valid=(s,c)=>c && c.revision===navRevision(s);

export function anticipate(s,x,y,tx,ty,opts){
  const c=sessions.get(s);
  if(!c||c.queue.size>=36)return;
  const q=query(opts.owner,x,y,tx,ty,opts), key=routeKey(q);
  if(!c.queue.has(key)&&!(c.paths.has(key)&&valid(s,c)))c.queue.set(key,q);
}

export function plannedPath(s,x,y,tx,ty,opts){
  const c=sessions.get(s);
  if(c && !opts.porter && opts.owner!==undefined){
    const key=routeKey(query(opts.owner,x,y,tx,ty,opts));
    c.queue.delete(key);
    if(c.paths.has(key)&&valid(s,c)){
      const answer=c.paths.get(key);
      c.paths.delete(key);
      c.counts.routes++;
      return answer;
    }
    c.counts.syncRoutes++;
  }
  return findPath(s,x,y,tx,ty,opts);
}

export function preparedComponents(s,owner,climb){
  const c=sessions.get(s);
  if(!c)return;
  const key=owner+(climb?0:4);
  c.interest.set(key,s.time);
  if(!c.maps.has(key)||!valid(s,c)){c.counts.syncRegions++;return;}
  c.counts.regions++;
  return c.maps.get(key);
}

export function plannedAttack(s,ai){
  const c=sessions.get(s), inputs=intelligence(s,ai);
  const known=c?.plans.get(ai.owner);
  if(known&&known.key===JSON.stringify(inputs)){
    c.counts.attacks++;
    return {...known.plan};
  }
  if(c)c.counts.syncAttacks++;
  return rankAttack(inputs);
}

function forecast(s,c){
  const plans=[];
  if(s.mission)return plans;
  for(const ai of s.ais||[]){
    if(!ai||ai.dead||ai.raid)continue;
    if(ai.status==='massing' && ai.massingAt-s.time<3){
      const inputs=intelligence(s,ai);
      if(c.plans.get(ai.owner)?.key!==JSON.stringify(inputs))plans.push({owner:ai.owner,inputs});
    }else if(!ai.patrol&&!ai.hold&&ai.home.length>=3&&ai.status!=='massing'&&
        (ai.nextPatrol??67+ai.owner*7)-s.time<2){
      const scout=chooseScout(s,ai);
      if(!scout)continue;
      const {u,target}=scout, building=s.buildings.get(s.keepId[target]);
      if(building)anticipate(s,u.x,u.y,0,0,{owner:u.owner,building,breach:true,gait:s.map.dune?gaitOf(u.kind):0});
    }
  }
  return plans;
}

export function createPlanner(start=()=>new Worker(new URL('./planning-worker.js',import.meta.url),{type:'module'})){
  let state, cache, worker, generation=0, busy=false, disabled=false;
  const counts={batches:0,routes:0,regions:0,attacks:0,syncRoutes:0,syncRegions:0,syncAttacks:0,discarded:0};
  function stop(){
    if(state)sessions.delete(state);
    state=cache=null;
    worker?.terminate(); worker=null; busy=false;
  }
  function disable(){
    disabled=true;
    stop();
  }
  function accept({data}){
    busy=false;
    if(!cache||data.generation!==generation||!valid(state,cache)){counts.discarded++;return;}
    for(const [key,path] of data.paths){
      cache.queue.delete(key);
      cache.paths.set(key,path);
      if(cache.paths.size>96)cache.paths.delete(cache.paths.keys().next().value);
    }
    for(const [key,map] of data.maps)cache.maps.set(key,map);
    for(const [owner,key,plan] of data.commands)cache.plans.set(owner,{key,plan});
  }
  function run(s){
    if(s!==state){
      if(state)stop();
      state=s;
      cache={paths:new Map(),queue:new Map(),maps:new Map(),interest:new Map([[s.me||0,s.time]]),
        plans:new Map(),forecastAt:0,counts};
      sessions.set(s,cache);
    }
    if(busy)return;
    const c=cache, rev=navRevision(s);
    if(rev!==c.revision){
      c.paths.clear();c.maps.clear();c.revision=rev;
      c.sent=false; generation++;
    }
    const regions=[];
    for(const [key,time] of c.interest){
      if(s.time-time>30)c.interest.delete(key);
      else if(!c.maps.has(key)&&s.mil.compNav?.[key]!==s.navVersion)regions.push({owner:key%4,climb:key<4});
    }
    const plans=s.time>=c.forecastAt?forecast(s,c):[];
    if(s.time>=c.forecastAt)c.forecastAt=s.time+.25;
    if(!regions.length&&!plans.length&&!c.queue.size)return;
    const routes=[];
    for(const [key,q] of c.queue){
      c.queue.delete(key);
      if(!c.paths.has(key))routes.push(q);
      if(routes.length>=12)break;
    }
    if(!worker){
      worker=start();
      worker.onerror=worker.onmessageerror=disable;
      worker.onmessage=accept;
    }
    const world=c.sent?undefined:navSnapshot(s);
    worker.postMessage({generation,world,routes,regions,plans});
    busy=true; c.sent=true; counts.batches++;
  }
  return {frame(s){
    if(disabled)return;
    if(!s||s.over){if(state)stop();return;}
    try {run(s);} catch {disable();}
  },stop,stats:()=>({...counts,busy,disabled})};
}
