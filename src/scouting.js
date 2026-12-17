// Information about enemy armies comes from the ground. Keep coordinates are
// public, but a building report is a snapshot, not a live reference.
import { UNITS, PLAYER, TOWERS, GATES } from './defs.js';
import { findPath, tileCost, foesOf, foe, pushMsg, alive } from './core.js';
import { hypot, sq } from './dmath.js';
import { orderMove, lordMil } from './military.js';

const SUPPLIES = { well: 14, reservoir: 13, aqueduct: 6, granary: 11, stockpile: 9, wheatfarm: 8,
  datefarm: 8, goatfarm: 8, mill: 7, bakery: 8, woodcutter: 6, market: 8, armoury: 10, blacksmith: 10, siegeworks: 11 };
const fort = type => type==='wall' || GATES[type] || TOWERS[type];
const distance = (a,b) => hypot(a.x-b.x,a.y-b.y);
const noReport = { troops: [], sites: [], walls: 0 };
export function report(ai, owner) {
  return ai.intel?.[owner] || noReport;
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
  }
}

// Route towards a point outside the garrison. Do not send a spy through
// hostile masonry, even when the path to the keep requires a breach.
function lookout(s,u,target) {
  const keep=s.buildings.get(s.keepId[target]);
  if (!keep) return;
  const path=findPath(s,u.x,u.y,0,0,{owner:u.owner,building:keep,breach:true});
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
  const choices=foesOf(s,ai.owner);
  if (!choices.length) return;
  const target=choices.includes(ai.focus)?ai.focus:choices[(ai.scouts||0)%choices.length];
  const u=ai.home.map(id=>s.units.get(id)).filter(v=>v && !v.routUntil && !v.board && v.hp>.75*v.maxHp &&
    ['horsearcher','spearman','camelknight','archer'].includes(v.kind)).sort((a,b)=>UNITS[b.kind].speed-UNITS[a.kind].speed || a.id-b.id)[0];
  if (!u) return;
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
export function planAttack(s,ai) {
  const known=report(ai,ai.target), home=s.lords[ai.owner], keep=s.lords[ai.target];
  let weak=null, prize=null, weakest=Infinity, richest=0;
  let bows=0, riders=0;
  for (const u of known.troops) {
    if (UNITS[u.kind].ranged) bows++;
    if (UNITS[u.kind].mounted) riders++;
  }
  for (const b of known.sites) {
    let guards=0;
    for (const u of known.troops) if (distance(u,b)<9) guards+=UNITS[u.kind].ranged?2:1;
    for (const t of known.sites) if (TOWERS[t.type] && distance(t,b)<8) guards+=2;
    const detour=Math.max(0,distance(b,home)+distance(b,keep)-distance(home,keep));
    if (b.type==='wall' || GATES[b.type]) {
      const cost=.018*b.hp + 1.8*guards + .6*detour + (GATES[b.type]?-2:0);
      if (cost<weakest) { weakest=cost; weak=b; }
    } else if (SUPPLIES[b.type]) {
      const profit=SUPPLIES[b.type]-guards*1.6-.28*detour+(1-b.hp/b.max)*3;
      if (profit>richest) { richest=profit; prize=b; }
    }
  }
  const raid=prize && (ai.policy===3 && ai.attacks%3!==2 || ai.policy===2 && !ai.attacks ||
    ai.retreats && ai.attacks%2 && richest>6);
  const breach=!raid && weak && (known.walls>=5 || weak.hp<.65*weak.max);
  const formation=raid?'wedge':riders>bows && riders>=3?'pike':bows>=3?'shield':breach?'deep':'line';
  return {strategy:raid?'raid':breach?'breach':'advance', objective:raid?prize.id:breach?weak.id:0, formation};
}
