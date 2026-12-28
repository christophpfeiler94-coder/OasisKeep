import { chooseScout, SUPPLIES } from './planning.js';
import { gaitOf } from './dunes.js';
import { plannedPath as findPath, plannedAttack } from './planner.js';
// Information about enemy armies comes from the ground. Keep coordinates are
// public, but a building report is a snapshot, not a live reference.
import { PLAYER, TOWERS, GATES, UNITS } from './defs.js';
import { balanced } from './balance.js';
import { tileCost, foesOf, foe, pushMsg, alive } from './core.js';
import { hypot, sq } from './dmath.js';
import { orderMove, lordMil } from './military.js';

const fort = type => type==='wall' || GATES[type] || TOWERS[type];
const distance = (a,b) => hypot(a.x-b.x,a.y-b.y);
const noReport = { troops: [], sites: [], walls: 0 };
export function report(ai, owner) {
  return ai.intel?.[owner] || noReport;
}

// What a soldier is worth in a battle line: how long he lasts and how hard he hits.
export const worth=kind=>{
  const d=UNITS[kind];
  return d.siege||!d.dmg||d.dig?0:Math.sqrt(d.hp*d.dmg/d.cd);
};
export const TOWN=26;                       // tiles round a keep that count as its town
// A scout on one side of a town sees about two thirds of its garrison, an army inside it sees everybody. The best look is
// remembered and fades by half in two and a half minutes (observe runs every two seconds).
function garrison(s,ai,o,troops,old) {
  const L=s.lords[o];
  let seen=0, inside=false;
  for (const u of troops) if (distance(u,L)<TOWN) seen+=worth(u.kind);
  for (const u of s.units.values()) if (u.owner===ai.owner && u.wave && distance(u,L)<14) { inside=true; break; }
  return inside?seen*1.15:Math.max(seen*1.5,(old||0)*.991);
}

export function observe(s, ai) {
  const K=s.lords[ai.owner], eyes=[{x:K.x+1.5,y:K.y+1.5,r:26}];
  for (const u of s.units.values()) if (u.owner===ai.owner && u.kind!=='peasant' && !u.garr && (u.wave || u.scouting || distance(u,K)>14)) {
    eyes.push({x:u.x,y:u.y,r:u.scouting?17:11});
  }
  const visible=(x,y)=>eyes.some(e=>sq(x-e.x)+sq(y-e.y)<=sq(e.r));
  const memory=ai.intel ||= [];
  const targets=foesOf(s,ai.owner);
  for (const o of targets) {
    const old=report(ai,o);
    const troops=new Map(), sites=new Map();
    for (const u of old.troops) if (s.time-u.t<112 && !visible(u.x,u.y)) troops.set(u.id,u);
    for (const b of old.sites) if (s.time-b.t<255 && !visible(b.x,b.y)) sites.set(b.id,b);
    for (const u of s.units.values()) {
      if (u.owner!==o || u.kind==='peasant' || !visible(u.x,u.y)) continue;
      troops.set(u.id,{id:u.id,owner:o,x:u.x,y:u.y,kind:u.kind,t:s.time});
    }
    let fresh=0;
    for (const b of s.buildings.values()) {
      if (b.owner!==o || !(fort(b.type) || SUPPLIES[b.type])) continue;
      const x=b.x+b.w/2,y=b.y+b.h/2;
      if (!visible(x,y)) continue;
      sites.set(b.id,{id:b.id,type:b.type,x,y,hp:b.hp,max:b.maxHp,t:s.time});
      fresh++;
    }
    let walls=0;
    for (const b of sites.values()) if (b.type==='wall') walls++;
    memory[o]={troops:[...troops.values()], sites:[...sites.values()],walls, seen:fresh?s.time:old.seen};
    if (balanced(s)) memory[o].might=garrison(s,ai,o,memory[o].troops,old.might);
  }
}

// Route towards a point outside the garrison. Do not send a spy through
// hostile masonry, even when the path to the keep requires a breach.
function lookout(s,u,target) {
  const keep=s.buildings.get(s.keepId[target]);
  if (!keep) return;
  const path=findPath(s,u.x,u.y,0,0,{owner:u.owner,building:keep,breach:true,gait:s.map.dune?gaitOf(u.kind):0});
  if (!path) return;
  let i=0;
  while (i<path.length && tileCost(s,Math.floor(path[i][0]),Math.floor(path[i][1]),u.owner)) i++;
  const x=keep.x+keep.w/2, y=keep.y+keep.h/2;
  let n=Math.max(0, i-6);
  while (n && hypot(path[n][0]-x,path[n][1]-y)<9) n--;
  return path[n];
}

export function patrol(s,ai,name) {
  const order=ai.patrol, base=lordMil(s,ai.owner)?.spawn;
  if (!base) return;
  if (order) {
    const u=s.units.get(order.id);
    if (!u) { ai.patrol=null; return; }
    const arrived=distance(u,order)<1.9;
    if (arrived && !order.alerted && !order.returning) {
      order.alerted=true;
      if (order.target===PLAYER) pushMsg(s,name+' has a scout outside your town.','warn');
    }
    if (!order.returning && (arrived || ai.raid || u.hp<.72*u.maxHp || !alive(s,order.target) ||
        !foe(s,ai.owner,order.target) || s.time>=order.due || u.routUntil)) {
      order.returning=true; order.due=s.time+115;
      orderMove(s,[u.id],base.x,base.y);
    } else if (order.returning && (distance(u,base)<6 || s.time>=order.due)) {
      u.scouting=false; u.stance='def'; ai.patrol=null;
      if (!ai.home.includes(u.id)) ai.home.push(u.id);
    }
    return;
  }
  if (s.time<(ai.nextPatrol ?? 67+ai.owner*7) || ai.raid || ai.status==='massing' || ai.hold || ai.home.length<3) return;
  const scout=chooseScout(s,ai);
  if(!scout)return;
  const {u,target}=scout;
  const point=lookout(s,u,target);
  ai.nextPatrol=s.time+30;
  if (!point) return;
  ai.nextPatrol=s.time+(ai.policy===3?72:104);
  ai.scouts=(ai.scouts||0)+1;
  ai.home=ai.home.filter(id=>id!==u.id);
  ai.patrol={id:u.id,target,x:point[0],y:point[1],due:s.time+105};
  u.scouting=true; u.stance='hold';
  orderMove(s,[u.id],point[0],point[1]);
}

// Choose one vulnerable stretch of wall or an exposed supply chain. A stale
// report can lead to a bad decision, and the army must adapt on arrival.
export const planAttack=plannedAttack;
