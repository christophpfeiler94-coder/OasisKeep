import { validOrder } from './commands.js';
import { appendOrder, dropOrders } from './waypoints.js';
import { logOrder, readOnly } from './journal.js';
import * as diplomacy from './diplomacy.js';
import * as town from './town.js';
import * as yards from './yards.js';
import { layMarble, openFacing, digPlan } from './marble.js';
import { openBeasts, bestDigger } from './beasts.js';
import { openCries } from './cries.js';
import { layRelics, exchange, exchangeInfo } from './relics.js';
import { openMoats } from './moats.js';
import { openPosts } from './towers.js';
import { openTrenches } from './trenches.js';
import { openStreams } from './running-water.js';
import { razeBuilding } from './irrigation.js';
import { openKeeps } from './keep-plot.js';
// Orders: everything a player can do to the battle. The UI calls these instead of the simulation.
// Against the computer an order takes effect at once. In an online battle (link is set by net.js) it is sent as a short list
// [name, ...values] to everyone, and all computers carry it out at the same moment through runOrder().
import * as core from './core.js';
import { useRules } from './balance.js';
import * as siege from './siege.js';
import * as mil from './military.js';
import * as eco from './economy.js';
import * as res from './research.js';
import * as realm from './realm.js';
import * as craft from './woodcraft.js';
import { BUILDINGS, UNITS, PLAYER, RESEARCH as RES } from './defs.js';

let link = null; // (order) => void while an online battle runs
export const setLink = (f) => { link = f; batch = null; };

// ---------- carrying an order out: runs on every computer, with PLAYER = whoever gave it. He can only touch what is his ----------
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const mine = (s, l) => { let id = 0; const out = []; for (const d of Array.isArray(l) ? l : []) { id += d | 0; const u = s.units.get(id); if (u && u.owner === PLAYER) out.push(id); } return out; }; // ids travel as differences
const house = (s, id) => { const b = s.buildings.get(id); return b && b.owner === PLAYER ? b : null; };
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const RUN = {
  place(s, type, tiles, rot) {
    if (!has(BUILDINGS, type) || type === 'keep' || type === 'ark' || !Array.isArray(tiles)) return null;
    let n = 0, why = ''; for (let i = 0; i + 1 < tiles.length && i < 800; i += 2) { const x = tiles[i] | 0, y = tiles[i + 1] | 0, c = core.canPlace(s, type, x, y, PLAYER); if (c.ok && core.placeBuilding(s, type, x, y, PLAYER, { rot: rot | 0 })) n++; else why = c.reason || why; }
    return n ? null : { ok: false, reason: why || 'Cannot build there' };
  },
  raze(s, id) { const b = house(s, id); if (b && b.type !== 'keep') razeBuilding(s, id); },
  unbridge(s, id) { const b = house(s, id); if (b) core.removeBridge(s, b); },
  move(s, l, x, y, o) { const p = o && typeof o === 'object' ? o : {}, q = {}; if (has(mil.FORMATIONS, p.formation)) q.formation = p.formation; if (Number.isFinite(p.face)) q.face = p.face; if (Number.isFinite(p.width)) q.width = Math.min(180, p.width); if(p.single)q.single=true; mil.orderMove(s, mine(s, l), num(x), num(y), q); },
  amove(s, l, x, y) { mil.orderAttackMove(s, mine(s, l), num(x), num(y)); },
  queue(s, l, cmd) { return appendOrder(s,mine(s,l),cmd); },
  unqueue(s,l) { dropOrders(s,mine(s,l)); },
  attack(s, l, id) { const t = s.units.get(id) || s.buildings.get(id); if (t && core.foe(s, PLAYER, t.owner)) mil.orderAttack(s, mine(s, l), id); },
  board(s, l, id) { const e = s.units.get(id); return e && e.owner === PLAYER ? mil.orderBoard(s, mine(s, l), id) : null; },
  sap(s, l, mode) { return siege.setSapper(s, mine(s, l), mode); },
  defend(s, id, action) { return siege.defensiveOrder(s, house(s, id), action); },
  supply(s, ids) { if (Array.isArray(ids)) return siege.supplySelected(s, ids.slice(0, 2048)); },
  follow(s, l, id) { return mil.orderFollow(s, mine(s, l), id); },
  cry(s, l, k) { return mil.battleCry(s, mine(s, l), k); },
  cries(s) { openCries(s); }, // the same for one from before the battle commands
  moats(s) { openMoats(s); }, // the same for one from before only slaves could fill in a canal; a mission begins with it (main.js)
  relics(s) { if (!s.relics) layRelics(s); }, // the same for one from before the artifacts; a mission begins with it (main.js)
  posts(s) { openPosts(s); }, // the same for one from before the three towers differed; a mission begins with it (main.js)
  trenches(s) { openTrenches(s); }, // the same for one from before slanting pitch trenches closed their gaps; a mission begins with it (main.js)
  streams(s) { openStreams(s); }, // the same for one from before fine homes, baths and gardens wanted running water
  exchange(s, i) { return exchange(s, i, PLAYER); },
  horn(s, l) { return mil.soundHorn(s, mine(s, l)); },
  stop(s, l) { mil.stopUnits(s, mine(s, l)); },
  stance(s, l, k) { if (has(mil.STANCES, k)) mil.setStance(s, mine(s, l), k); },
  form(s, l, k) { if (has(mil.FORMATIONS, k)) mil.setFormation(s, mine(s, l), k); },
  disband(s, l) { mil.disband(s, mine(s, l)); },
  unload(s, l) { for (const id of mine(s, l)) mil.unloadHowdah(s, id); },
  pack(s, l, on) { mil.orderPack(s, mine(s, l), !!on); },
  rally(s, id, x, y) { mil.setRally(s, id, x == null ? null : num(x), num(y)); },
  aim(s, id, t) { const b = house(s, id); if (!b) return null; const q = t && typeof t === 'object' ? (t.unit ? { unit: t.unit | 0 } : t.b ? { b: t.b | 0 } : { x: num(t.x), y: num(t.y) }) : null; return mil.setTrebTarget(s, b, q); },
  treb(s, id) { const b = house(s, id); return b ? mil.mountTrebuchet(s, b, PLAYER) : null; },
  recruit(s, kind, src, id) { return has(UNITS, kind) ? mil.recruit(s, kind, src, id | 0) : null; },
  envoy(s, to, kind) { return diplomacy.sendEnvoy(s,to,kind); },
  reply(s, id, yes) { return diplomacy.respond(s,id,yes); },
  answer(s, yes) { return s.humans?null:realm.answer(s,yes); },
  levy(s, group, n) { return town.setLevy(s, group, n); },
  make(s, id, k) { return eco.setProduct(s, house(s, id), k); },
  develop(s, id) { return town.develop(s, house(s, id)); },
  join(s, ids) { return Array.isArray(ids) ? yards.join(s, ids.slice(0, yards.JOIN.most)) : null; },
  split(s, id) { return yards.split(s, house(s, id), (x, y) => core.placeBuilding(s, 'stockpile', x, y, PLAYER, { free: true })); },
  merchant(s, turn) { return town.merchantDeal(s, turn); },
  keeps(s) { openKeeps(s); }, // the same for one from before the second keep had a plot of its own
  fletchers(s) { res.openFletchers(s); }, // the same for one from before the fletcher made the upgrades for bowmen
  spears(s) { res.openSpears(s); }, // the same for one from before the spearmaker made upgrades
  buckets(s) { realm.openBuckets(s); }, // the same for one from before the people fought fires with buckets
  marble(s) { layMarble(s); }, // the same for one from before there was marble: newGame has hidden some at the start, but that battle knew none until now
  beasts(s) { openBeasts(s); }, // the same for one from before the Animal Trainer
  retire(s) { mil.retireBeasts(s); }, // the Ramlak and its spice are switched off, and this battle had some
  facing(s) { openFacing(s); }, // the same for one from before the third level asked for marble
  burrow(s, l, x, y) { return mil.burrow(s, mine(s, l), num(x), num(y)); },
  dig(s, l, x, y) { return mil.orderDig(s, mine(s, l), num(x), num(y)); },
  crawl(s, l, id, end) { return mil.crawl(s, mine(s, l), id | 0, end | 0); },
  lead(s, id, on) { return craft.lead(s, id, on); }, stride(s, id, x, y, dir) { craft.stride(s, id, x, y, dir); }, through(s, id, x, y) { craft.through(s, id, x, y); },
  hew(s, id, i, clean) { return craft.hew(s, id, i, clean); }, hone(s, k) { return craft.hone(s, k); }, lift(s, id, on) { return craft.lift(s, id, on); },
  dunes(s) { core.settleDunes(s); }, // only in a journal: a save from before the dunes was opened here (save.js)
  tax(s, n) { eco.setTax(s, n); }, rations(s, n) { eco.setRations(s, n); },
  trade(s, r, n) { return eco.trade(s, r, n); },
  study(s, id, k) { const b = house(s, id); return b && has(RES, k) ? res.startResearch(s, b, k, PLAYER) : null; },
  unstudy(s, id) { const b = house(s, id); if (b) res.cancelResearch(s, b); },
  ark(s) { return res.upgradeKeep(s, PLAYER); },
  repair(s, id) { const b = house(s, id); return b ? realm.repair(s, b) : null; },
  repairAll(s) { realm.repairAll(s); },
  proclaim(s) { return realm.proclaim(s, PLAYER); },
  pitch(s, id) { const b = house(s, id); if (b) realm.lightPitch(s, b); },
  caravan(s, r, n, to) { return has(realm.ROUTES, to) ? realm.sendCaravan(s, String(r), num(n), to) : null; },
};
// who: the player's seat. Returns what the order answered ({ ok: false, reason }), or null
export function runOrder(state, who, o) {
  if (!validOrder(o) || !has(RUN,o[0]) || !core.isHuman(state,who)) return {ok:false,reason:'Invalid order.'};
  if(!core.alive(state,who))return null;
  useRules(state.roster); logOrder(state,who,o); // a recording watched in between may have left its own numbers
  try { return core.asHuman(state, who, () => RUN[o[0]](state, ...o.slice(1))) || null; } catch (e) { console.error('order', o, e); return null; }
}

// ---------- what the UI calls ----------
const r2 = (v) => link ? Math.round(v * 100) / 100 : v;
const pack = (ids) => { const a = [...ids]; let p = 0; return a.map((id) => { const d = id - p; p = id; return d; }); };
const OK = { ok: true };
const go = (s,order,guess,direct) => {
  if(readOnly(s))return {ok:false,reason:'Watching a replay.',sent:0,cannot:[],ids:[]};
  if(!link){useRules(s.roster);logOrder(s,PLAYER,order);return direct();}
  flush();link(order);return guess;
};
let batch = null; // walls come tile by tile: one order for the whole drag
const flush = () => { if (!batch) return; const b = batch; batch = null; if (link) link(['place', b.type, b.tiles, b.rot]); };
export function placeBuilding(s, type, x, y, owner, opts = {}) {
  if(readOnly(s))return null;
  if (!link){
    const b=core.placeBuilding(s,type,x,y,owner,opts);
    if(b)logOrder(s,owner,['place',type,[x,y],opts.rot|0]);
    return b;
  }
  if (batch && (batch.type !== type || batch.tiles.length > 400)) flush();
  if (!batch) { batch = { type, tiles: [], rot: opts.rot | 0 }; queueMicrotask(flush); }
  batch.tiles.push(x, y); return OK;
}
export const removeBuilding = (s, id) => go(s,['raze', id], OK, () => razeBuilding(s, id));
export const removeBridge = (s, b) => go(s,['unbridge', b.id], OK, () => core.removeBridge(s, b));
export const orderMove = (s, ids, x, y, o) => go(s,['move', pack(ids), r2(x), r2(y), ...(o ? [{ ...o, face: o.face == null ? undefined : r2(o.face), width: o.width == null ? undefined : r2(o.width) }] : [])], undefined, () => mil.orderMove(s, ids, x, y, o));
export const orderAttackMove = (s, ids, x, y) => go(s,['amove', pack(ids), r2(x), r2(y)], undefined, () => mil.orderAttackMove(s, ids, x, y));
export function queueOrder(s,ids,cmd) {
  const order=['queue',pack(ids),cmd];
  if(!validOrder(order))return {ok:false,sent:0,cannot:[],reason:'Invalid waypoint.'};
  return go(s,order,{ok:true,sent:ids.length,cannot:[]},()=>appendOrder(s,ids,cmd));
}
export const cancelQueue = (s, ids) => go(s,['unqueue',pack(ids)],undefined,()=>dropOrders(s,ids));
export const orderAttack = (s, ids, t) => go(s,['attack', pack(ids), t], { sent: ids.length, cannot: [] }, () => mil.orderAttack(s, ids, t));
export const orderBoard = (s, ids, t) => go(s,['board', pack(ids), t], OK, () => mil.orderBoard(s, ids, t));
export const orderBurrow = (s, ids, x, y) => { if (link) { const i = bestDigger(s, ids, x, y); if (!i.worm) return i; } return go(s,['burrow', pack(ids), r2(x), r2(y)], OK, () => mil.burrow(s, ids, x, y)); };
export const orderDig = (s, ids, x, y) => { if (link) { const p = digPlan(s, PLAYER, x, y); if (!p.ok) return p; } return go(s,['dig', pack(ids), r2(x), r2(y)], OK, () => mil.orderDig(s, ids, x, y)); };
export const orderCrawl = (s, ids, id, end) => go(s,['crawl', pack(ids), id, end], OK, () => mil.crawl(s, ids, id, end));
export const orderFollow = (s, ids, t) => go(s,['follow', pack(ids), t], OK, () => mil.orderFollow(s, ids, t));
export const setSapper = (s, ids, mode) => go(s,['sap', pack(ids), mode], OK, () => siege.setSapper(s, ids, mode));
export const defend = (s, id, action) => go(s,['defend', id, action], OK, () => siege.defensiveOrder(s, house(s, id), action));
export const leadCutter = (s, id, on) => go(s,['lead', id, on ? 3 : 0], OK, () => craft.lead(s, id, on ? 3 : 0)); // 1: from before he carried the wood himself, 2: before treasure palms could hold heartwood
const r3 = (v) => Math.round(v * 1000) / 1000;
export const strideTo = (s, id, x, y, dir) => { const o = ['stride', id, r3(x), r3(y), r3(dir)]; return go(s,o, OK, () => craft.stride(s, ...o.slice(1))); };
export const stepThrough = (s, id, x, y) => { const o = ['through', id, r3(x), r3(y)]; return go(s,o, OK, () => craft.through(s, ...o.slice(1))); };
export const hewPalm = (s, id, i, clean) => go(s,['hew', id, i, clean ? 1 : 0], OK, () => craft.hew(s, id, i, clean ? 1 : 0));
export const liftWood = (s, id, on) => go(s,['lift', id, on ? 1 : 0], OK, () => craft.lift(s, id, on ? 1 : 0));
export const honeSkill = (s, k) => go(s,['hone', k], OK, () => craft.hone(s, k));
export const supply = (s, ids) => go(s,['supply', ids], OK, () => siege.supplySelected(s, ids));
export const battleCry = (s, ids, k) => go(s,['cry', pack(ids), k], OK, () => mil.battleCry(s, ids, k));
export const soundHorn = (s, ids) => go(s,['horn', pack(ids)], OK, () => mil.soundHorn(s, ids));
export const stopUnits = (s, ids) => go(s,['stop', pack(ids)], undefined, () => mil.stopUnits(s, ids));
export const setStance = (s, ids, k) => go(s,['stance', pack(ids), k], undefined, () => mil.setStance(s, ids, k));
export const setFormation = (s, ids, k) => go(s,['form', pack(ids), k], undefined, () => mil.setFormation(s, ids, k));
export const disband = (s, ids) => { const us = ids.map((id) => s.units.get(id)).filter(Boolean), eng = us.filter((u) => UNITS[u.kind].siege); return go(s,['disband', pack(ids)], { n: us.length - eng.length, crew: eng.reduce((a, u) => a + (u.crew || 0), 0) }, () => mil.disband(s, ids)); };
export const unloadHowdahs = (s, ids) => { let n = 0; for (const id of ids) n += mil.howdahRiders(s, id); return go(s,['unload', pack(ids)], n, () => { for (const id of ids) mil.unloadHowdah(s, id); return n; }); };
export const orderPack = (s, ids, on) => go(s,['pack', pack(ids), on ? 1 : 0], ids.length, () => mil.orderPack(s, ids, on));
export const setRally = (s, id, x, y) => go(s,x == null ? ['rally', id, null] : ['rally', id, r2(x), r2(y)], true, () => mil.setRally(s, id, x, y));
export const setTrebTarget = (s, b, t) => go(s,['aim', b.id, t], OK, () => mil.setTrebTarget(s, b, t));
export const mountTrebuchet = (s, b, o) => go(s,['treb', b.id], OK, () => mil.mountTrebuchet(s, b, o));
export const recruit = (s, kind, src, id) => go(s,['recruit', kind, src || 0, id || 0], OK, () => mil.recruit(s, kind, src, id));
export const sendEnvoy = (s, to, kind) => go(s,['envoy',to,kind],OK,()=>diplomacy.sendEnvoy(s,to,kind));
export const respond = (s, id, yes) => go(s,['reply',id,yes],OK,()=>diplomacy.respond(s,id,yes));
export const answer = (s,yes) => go(s,['answer',yes],OK,()=>realm.answer(s,yes));
export const setProduct = (s, b, k) => go(s, ['make', b.id, k], OK, () => eco.setProduct(s, b, k));
export const setLevy = (s, group, n) => go(s,['levy', group, n], OK, () => town.setLevy(s, group, n));
export const develop = (s, id) => go(s,['develop', id], OK, () => town.develop(s, house(s, id)));
// several buildings: one order for each that can be paid for now, so replays and online battles need nothing new
export function developAll(s, ids) {
  const plan = town.developmentPlan(s, ids); let n = 0, reason = plan.wait.length ? 'Not enough resources.' : 'None of them can be upgraded right now.';
  for (const id of plan.go) { const r = develop(s, id); if (r?.ok) n++; else reason = r?.reason || reason; }
  return n ? { ok: true, n } : { ok: false, n, reason };
}
export const joinStores = (s, ids) => { const i = yards.joinInfo(s, ids); return i.ok ? go(s,['join', i.list.map(b => b.id)], OK, () => RUN.join(s, ids)) : i; };
export const splitStore = (s, id) => go(s,['split', id], OK, () => RUN.split(s, id));
export const acceptMerchant = (s, turn) => go(s,['merchant', turn], OK, () => town.merchantDeal(s, turn));
export const exchangeRelic = (s, i) => { if (link) { const r = exchangeInfo(s, i); if (!r.ok) return r; } return go(s,['exchange', i], OK, () => exchange(s, i, PLAYER)); };
export const setTax = (s, n) => go(s,['tax', n], undefined, () => eco.setTax(s, n));
export const setRations = (s, n) => go(s,['rations', n], undefined, () => eco.setRations(s, n));
export const trade = (s, r, n) => go(s,['trade', r, n], OK, () => eco.trade(s, r, n));
export const startResearch = (s, b, k, o) => { if (link) { const i = res.researchInfo(s, b, k, o); if (!i.ok) return { ok: false, reason: i.reason }; } return go(s,['study', b.id, k], OK, () => res.startResearch(s, b, k, o)); };
export const cancelResearch = (s, b) => go(s,['unstudy', b.id], true, () => res.cancelResearch(s, b));
export const upgradeKeep = (s, o) => { if (link) { const i = res.arkInfo(s, o); if (!i.ok) return i; } return go(s,['ark'], OK, () => res.upgradeKeep(s, o)); };
export const repair = (s, b) => go(s,['repair', b.id], OK, () => realm.repair(s, b));
export const repairAll = (s) => go(s,['repairAll'], { n: link ? realm.damaged(s).length : 0, left: 0 }, () => realm.repairAll(s));
export const proclaim = (s) => { if (link) { const i = realm.wonderInfo(s); if (!i.ok) return i; } return go(s,['proclaim'], OK, () => realm.proclaim(s)); };
export const lightPitch = (s, b) => go(s,['pitch', b.id], true, () => realm.lightPitch(s, b));
export const sendCaravan = (s, r, n, to) => go(s,['caravan', r, n, to], OK, () => realm.sendCaravan(s, r, n, to));
