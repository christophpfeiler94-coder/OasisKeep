// These kernels run unchanged on the simulation thread and in a module worker.
// A job never rolls dice, edits the battle, or has access to a player's purse.
import { UNITS, MAP_W, MAP_H, TOWERS, GATES } from './defs.js';
import { tileCost, canClimb, tileLevel, foesOf, findPath } from './core.js';
import { hypot } from './dmath.js';

const walk=(s,x,y,owner,climb)=>tileCost(s,x,y,owner,false,climb)>0;
export function components(state,owner,climb,comp=new Int16Array(MAP_W*MAP_H)){
  comp.fill(0);
  let c = 0; const stack = [];
  function visit(i, x, y, nx, ny) {
    if (comp[i] || !walk(state, nx, ny, owner, climb) || (climb && !canClimb(state, x, y, nx, ny, owner))) return;
    comp[i] = c; stack.push(i);
  }
  for (let s = 0; s < comp.length; s++) {
    if (comp[s] || !walk(state, s % MAP_W, (s / MAP_W) | 0, owner, climb)) continue;
    c++; comp[s] = c; stack.push(s);
    while (stack.length) {
      const i = stack.pop(), x = i % MAP_W, y = (i / MAP_W) | 0;
      if (x > 0) visit(i - 1, x, y, x - 1, y);
      if (x < MAP_W - 1) visit(i + 1, x, y, x + 1, y);
      if (y > 0) visit(i - MAP_W, x, y, x, y - 1);
      if (y < MAP_H - 1) visit(i + MAP_W, x, y, x, y + 1);
      // The A* solver permits a 45-degree step along joined wall walks.
      if (climb && state.map.occ[i] && tileLevel(state, x, y, owner) === 2) {
        for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
          if (tileLevel(state, x + dx, y + dy, owner) === 2) visit(i + dx + dy * MAP_W, x, y, x + dx, y + dy);
        }
      }
    }
  }
  return comp;
}

export function chooseScout(s,ai){
  const choices=foesOf(s,ai.owner);
  if (!choices.length) return;
  const target=choices.includes(ai.focus)?ai.focus:ai.prey&&(ai.scouts||0)%2&&choices.includes(ai.prey.o)?ai.prey.o:choices[(ai.scouts||0)%choices.length];
  const u=ai.home.map(id=>s.units.get(id)).filter(v=>v && !v.routUntil && !v.board && v.hp>.75*v.maxHp &&
    ['horsearcher','spearman','camelknight','archer'].includes(v.kind)).sort((a,b)=>UNITS[b.kind].speed-UNITS[a.kind].speed || a.id-b.id)[0];
  if (!u) return;
  return {u,target};
}

export const SUPPLIES = { well: 14, reservoir: 13, aqueduct: 6, granary: 11, stockpile: 9, wheatfarm: 8,
  datefarm: 8, goatfarm: 8, camelyard: 8, excavator: 9, mill: 7, bakery: 8, woodcutter: 6, market: 8, armoury: 10, tannery: 9, blacksmith: 10, siegeworks: 11 };
const distance = (a,b) => hypot(a.x-b.x,a.y-b.y);

// Leave report times out. Refreshing a sighting without a change of position,
// force, or damage has no effect on a commander's choice.
export function intelligence(s,ai){
  const known=ai.intel?.[ai.target],home=s.lords[ai.owner],keep=s.lords[ai.target];
  return {policy:ai.policy,attacks:ai.attacks,retreats:ai.retreats||0,
    home:{x:home.x,y:home.y},keep:{x:keep.x,y:keep.y},
    troops:known?.troops.map(({kind,x,y})=>({kind,x,y}))||[],
    sites:known?.sites.map(({id,type,x,y,hp,max})=>({id,type,x,y,hp,max}))||[],walls:known?.walls||0};
}
export function rankAttack(ai){
  const {home,keep}=ai, known=ai;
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

// Keys use the exact integer tiles passed into A*, including approach side,
// legal access and whether destroying a blocking building is allowed.
export function routeKey(q){
  return [q.owner,q.sx,q.sy,q.tx,q.ty,q.id,+q.climb,+q.adjacent,+q.breach,q.gait||0].join('/');
}
export function navRevision(s){
  // Catch a truce expiring between diplomacy ticks, and a dock whose crew
  // has just died but which the siege cleanup pass hasn't removed yet.
  let cease=0;
  if(s.cease)for(let a=0;a<s.team.length;a++)for(let b=0;b<s.team.length;b++){
    if(s.cease[a]?.[b]>s.time)cease|=1<<(a*4+b);
  }
  const docks=s.mil.docks?.map(id=>s.units.has(id)?id:0);
  return [s.navVersion,s.mapVersion,s.mil.assaultVersion,s.team,cease,docks].join('/');
}
export function navSnapshot(s){
  const buildings=new Map(), units=new Set();
  for(const b of s.buildings.values()){
    const {id,x,y,w,h,type,owner,dug,bridge,ladder,dock}=b;
    buildings.set(id,{id,x,y,w,h,type,owner,dug,bridge,ladder:ladder&&{owner:ladder.owner},
      dock:dock&&{owner:dock.owner,id:dock.id}});
    if(dock && s.units.has(dock.id))units.add(dock.id);
  }
  // Structured clone copies these on postMessage. Never transfer live map buffers.
  return {map:{terrain:s.map.terrain,occ:s.map.occ,dune:s.map.dune},team:s.team,cease:s.cease,time:s.time,roster:s.roster,moats:s.moats,
    buildings,units,mil:{assault:s.mil.assault}};
}
export function solveBatch(world,{generation,routes,regions,plans}){
  const paths=[];
  for(const q of routes){
    const building=q.id?world.buildings.get(q.id):undefined;
    if(q.id&&!building)continue;
    const solve=breach=>findPath(world,q.sx,q.sy,q.tx,q.ty,{owner:q.owner,climb:q.climb,
      adjacent:q.adjacent,building,breach,gait:q.gait});
    const result=solve(q.breach);
    paths.push([routeKey(q),result]);
    if(building && !result && !q.breach)paths.push([routeKey({...q,breach:true}),solve(true)]);
  }
  const maps=regions.map(({owner,climb})=>[owner+(climb?0:4),components(world,owner,climb)]);
  const commands=plans.map(({owner,inputs})=>[owner,JSON.stringify(inputs),rankAttack(inputs)]);
  return {generation,paths,maps,commands};
}
