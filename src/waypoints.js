// One job per selection, so a group gets a fresh set of formation slots
// when it sets off. A soldier can be in several overlapping selections.
import { MAP_W, MAP_H, PLAYER, SIEGE_SHOT, UNITS } from './defs.js';
import { alive, foe } from './core.js';
import { validWaypoint } from './commands.js';

export const MAX_WAYPOINTS=12;
const MAX_GROUPS=128, REGROUP=2.5;
const ready=(u,owner)=>u&&u.owner===owner&&u.kind!=='peasant'&&u.hp>0&&!u.board&&!u.routUntil;
const targetOf=(s,id)=>s.units.get(id)||s.buildings.get(id);
function hostile(s,owner,id) {
  const t=targetOf(s,id);
  return t&&t.hp>0&&foe(s,owner,t.owner);
}
const fail=reason=>({ok:false,reason,sent:0,cannot:[]});

export function appendOrder(s,ids,cmd,owner=PLAYER) {
  if(!validWaypoint(cmd))return fail('Invalid waypoint.');
  const attack=cmd[0]==='attack';
  if(attack&&!hostile(s,owner,cmd[1]))return fail('Choose an enemy target.');
  const troop=attack&&s.units.has(cmd[1]);
  const group=[],cannot=[],picked=new Set(ids);
  if(picked.size>2048)return fail('Select a smaller group.');
  for(const id of picked) {
    const u=s.units.get(id);
    if(!ready(u,owner))continue;
    if(troop&&!UNITS[u.kind].dmg&&!SIEGE_SHOT[u.kind])cannot.push(u.kind);
    else group.push(id);
  }
  if(!group.length)return cannot.length?{ok:false,sent:0,cannot}:fail('No troops available to march.');
  const jobs=s.mil.pendingOrders??=[],depth=new Map();
  let groups=0;
  for(const job of jobs)if(job.owner===owner) {
    if(++groups>=MAX_GROUPS)return fail('Too many queued orders. Clear a route first.');
    for(const id of job.ids)depth.set(id,1+(depth.get(id)||0));
  }
  if(group.some(id=>depth.get(id)>=MAX_WAYPOINTS))return fail(`A soldier can queue up to ${MAX_WAYPOINTS} orders.`);
  const order=cmd.slice();
  if(!attack) {
    order[1]=Math.min(MAP_W-.01,Math.max(0,cmd[1]));
    order[2]=Math.min(MAP_H-.01,Math.max(0,cmd[2]));
    if(cmd[3]){
      order[3]={...cmd[3]};
      if(cmd[3].width!=null)order[3].width=Math.min(180,cmd[3].width);
    }
  }
  jobs.push({owner,ids:group,cmd:order});
  return {ok:true,sent:group.length,cannot};
}

export function dropOrders(s,ids) {
  const jobs=s.mil?.pendingOrders;
  if(!jobs?.length)return;
  const remove=new Set(ids);
  for(const job of jobs) {
    const keep=job.ids.filter(id=>!remove.has(id));
    if(keep.length!==job.ids.length){job.ids=keep;delete job.readyAt;}
  }
  s.mil.pendingOrders=jobs.filter(job=>job.ids.length);
}

export function advanceOrders(s,dispatch) {
  const jobs=s.mil.pendingOrders;
  if(!jobs?.length)return;
  const reserved=new Set();
  let keep=0;
  for(const job of jobs) {
    const {owner,ids,cmd}=job;
    if(!alive(s,owner)||cmd[0]==='attack'&&!hostile(s,owner,cmd[1]))continue;
    let active=0,arrived=0,blocked=false,fighting=false;
    for(const id of ids) {
      const u=s.units.get(id);
      if(!ready(u,owner))continue;
      ids[active++]=id;
      if(reserved.has(id))blocked=true;
      reserved.add(id);
      if(!u.ord)arrived++;
      else if(u.ord!==1||u.amove&&u.tu)fighting=true;
    }
    if(!active)continue;
    ids.length=active;
    // Let stragglers catch up. Never time out an attack or overtake
    // a previous order, even if only one member shares the earlier route.
    if(blocked||fighting||arrived*2<=active)delete job.readyAt;
    else if(arrived<active)job.readyAt??=s.time+REGROUP;
    if(!blocked&&(arrived===active||job.readyAt!=null&&s.time>=job.readyAt))dispatch(s,ids,cmd);
    else jobs[keep++]=job;
  }
  jobs.length=keep;
}

export function validQueue(s) {
  const jobs=s.mil?.pendingOrders;
  if(jobs===undefined)return true;
  if(!Array.isArray(jobs)||jobs.length>MAX_GROUPS*s.lords.length)return false;
  const depth=new Map(),groups=s.lords.map(()=>0);
  for(const job of jobs){
    if(!job||!validWaypoint(job.cmd)||!Number.isInteger(job.owner)||!s.lords[job.owner]||
      ++groups[job.owner]>MAX_GROUPS||!Array.isArray(job.ids)||!job.ids.length||job.ids.length>2048||
      new Set(job.ids).size!==job.ids.length||job.readyAt!==undefined&&!Number.isFinite(job.readyAt))return false;
    for(const id of job.ids){
      if(!Number.isInteger(id)||id<=0||depth.get(id)>=MAX_WAYPOINTS)return false;
      depth.set(id,1+(depth.get(id)||0));
    }
  }
  return true;
}
