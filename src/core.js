import { isRoad, crossed } from './paving.js';
import { FILL, isMoat, moated } from './moats.js';
import { houseId, houseOf, regimentOf } from './civilizations.js';
import { recordWound, rankOf } from './tactics.js';
import { atan2, hypot, sq } from './dmath.js';
import { declined } from './config.js';
// Foundation: state creation, map generation, placement, pathfinding, shared helpers.
import { MAP_W, MAP_H, TERRAIN, PLAYER, ENEMY, BUILDINGS, UNITS, RENEW, START_RES, STORES, LORD_COLORS, WEAPONS, GATES, setPlayer, TREB_MOUNTS, RESEARCH, ARK_KEEP, DERVISH, TORCH_DUCK } from './defs.js';
import { genMapInto, battleMap, mapDef, evenSeats } from './maps.js';
import { raiseDunes, duneBody, duneCost } from './dunes.js';
import { installChart } from './cartography.js';

export function rand(state) { // seeded, deterministic
  let t = (state.seed += 0x6D2B79F5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// ---------- seats: several human players in one battle (net.js) ----------
// state.humans lists the owners played by people (absent offline: then it is PLAYER alone). Stores, people and the rest of a
// player's household (PURSE) sit on the state itself for the player whose turn it is, and in state.purse[owner] for the
// others. Every screen keeps its own player's household in place and swaps the others in with asHuman(), so shared code must
// ask isHuman(), never PLAYER, when the answer changes the battle. PLAYER alone is fine for messages.
const PURSE = ['res', 'pop', 'eco', 'campfire', 'joy', 'caravans', 'month'];
export const humansOf = (state) => state.humans || [PLAYER];
export const isHuman = (state, o) => (state.humans ? state.humans.includes(o) : o === PLAYER);
export const joyOf = (state, o) => (o === PLAYER ? state.joy : state.purse && state.purse[o] && state.purse[o].joy) || 0;
export const purseOf = (state, o) => (o === PLAYER ? state : state.purse[o]);
const swapTo = (state, o) => {
  const out = {}, inn = state.purse[o]; for (const k of PURSE) { out[k] = state[k]; state[k] = inn[k]; }
  state.purse[PLAYER] = out; delete state.purse[o]; setPlayer(o); state.quiet = o !== state.me;
};
// this screen's player takes his seat (after the battle has been set up)
export function takeSeat(state) { if (state.me !== PLAYER) swapTo(state, state.me); state.quiet = false; }
export function asHuman(state, o, fn) {
  if (o === PLAYER || !state.purse || !state.purse[o]) return fn();
  const was = PLAYER; swapTo(state, o);
  try { return fn(); } finally { swapTo(state, was); }
}
export const idx = (x, y) => y * MAP_W + x;
// storage: how much the player's stockpiles / granaries hold in total, and how much is in them
// storage room: buildings of the type x their capacity, raised by the university's storage studies (RESEARCH[k].store)
const STORE_RESEARCH = Object.fromEntries(Object.entries(RESEARCH).filter(([, r]) => r.store).map(([k, r]) => [r.store, k]));
export function storeCap(state, type, owner = PLAYER) {
  let n = 0; for (const b of state.buildings.values()) if (b.type === type && b.owner === owner) n += (b.cells || 1) * (1 + .25 * ((b.stage || 1) - 1));
  const rk = STORE_RESEARCH[type], up = rk ? 1 + RESEARCH[rk].per * rlvl(state, owner, rk) : 1;
  return Math.round(n * (STORES[type] ? STORES[type].cap : 0) * up);
}
// what one of these buildings holds when it is full
export function capOf(state, b) {
  const rk = STORE_RESEARCH[b.type];
  return STORES[b.type].cap * (b.cells || 1) * (1 + .25 * ((b.stage || 1) - 1)) * (rk ? 1 + RESEARCH[rk].per * rlvl(state, b.owner, rk) : 1);
}
// weapons live in the armouries only
export function storeUsed(state, type) {
  let n = 0; for (const r of STORES[type].goods) n += Math.max(0, Math.floor(state.res[r] || 0));
  return n;
}
// stable per-tile noise (render jitter for trees and rocks; the sim uses it to find a palm's trunk)
export const tileHash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// where the palm on tile (x, y) actually stands (matches render.js rebuildFlora)
export const trunkAt = (x, y) => [x + 0.35 + tileHash(y + 91, x + 17) * 0.3, y + 0.35 + tileHash(x, y) * 0.3];
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;

// opts.map: map id (maps.js) · opts.lords: lords on the map, the player included (2..4) · opts.teams: team per owner
// (default: the player alone against every rival, the rivals allied to each other)
// opts.humans: owners played by people in an online battle · opts.me: the one at this screen
export function createGame(seed = 1234, opts = {}) {
  if (opts.humans) setPlayer(opts.humans[0]); else setPlayer(0);
  const M = battleMap(opts,seed), n = Math.max(2, Math.min(M.slots.length, opts.lords || 2));
  const state = {
    seed, time: 0, month: 0, over: null,          // over: null | 'win' | 'lose'
    mapId: M.id, mapName: M.d?.name,
    map: { w: MAP_W, h: MAP_H, terrain: new Uint8Array(MAP_W * MAP_H), trees: new Uint8Array(MAP_W * MAP_H), ore: new Uint8Array(MAP_W * MAP_H), occ: new Int32Array(MAP_W * MAP_H) },
    mapVersion: 1,   // bump when terrain changes (renderer redraws ground/palms)
    navVersion: 1,   // bump when walkability changes (units may re-path)
    res: { ...START_RES },
    pop: { popularity: 60, idle: 6, max: 8, tax: 0, rations: 2 }, // tax -2..3, rations 0..3 (0 none,1 half,2 full,3 double)
    buildings: new Map(), units: new Map(), nextId: 1,
    messages: [],   // {t, text, kind:'info'|'warn'|'bad'|'good'}
    events: [],     // transient, drained by renderer each frame
    lords: M.slots.slice(0, n).map(([x, y], o) => ({ owner: o, x, y, house:houseId(opts.houses?.[o]) })),
    team: opts.teams ? opts.teams.slice(0, n) : Array.from({ length: n }, (_, o) => (o ? 1 : 0)),
    keepId: [],     // building id of each owner's keep
    eco: {}, mil: {}, // private scratch space for economy.js / military.js
  };
  if(M.d)installChart(M.d,state.map);
  else genMapInto(state, state.mapId, n, opts.veins !== false);
  if (opts.even && M.id !== 'workshop') { evenSeats(state.map, M.slots.slice(0, n), mapDef(M.id).roads); for (let i = 0; i < state.map.terrain.length; i++) if (state.map.terrain[i] !== TERRAIN.PALM) state.map.trees[i] = 0; } // battles from state.roster 16 on
  if (opts.dunes !== false) settleDunes(state); // off only for recordings from before the dunes had rules (replay.js)
  for (const L of state.lords) state.keepId[L.owner] = placeBuilding(state, 'keep', L.x, L.y, L.owner, { free: true }).id;
  if (opts.humans) { state.humans = opts.humans.slice(); state.me = opts.me; state.quiet = false; state.fires = []; state.purse = {}; for (const o of state.humans) if (o !== PLAYER) state.purse[o] = { res: { ...state.res }, pop: { ...state.pop }, eco: {}, joy: 0, month: 0 }; }
  for (const o of humansOf(state)) asHuman(state, o, () => {
  const pk = state.buildings.get(state.keepId[PLAYER]), P = state.lords[PLAYER];
  // campfire in front of the player's keep: idle people gather here, newcomers walk to it, workers set out from it
  state.campfire = { x: pk.x + Math.floor(pk.w / 2), y: pk.y + pk.h + 2 }; if (state.fires) state.fires.push(state.campfire);
  // the store and granary stand clear of the 7x7 plot the Ark Citadel needs around the keep (x-2..x+4)
  placeBuilding(state, 'stockpile', P.x + 6, P.y, PLAYER, { free: true });
  placeBuilding(state, 'granary', P.x + 6, P.y + 3, PLAYER, { free: true });
  });
  state.messages.length = 0; state.events.length = 0;
  return state;
}
// The wind lays the dunes round what is already there (dunes.js). Once per battle; a save from before them gets them here too.
export function settleDunes(state) {
  const gate = (l) => [l.x + 1, l.y + 5];
  raiseDunes(state, (a, b) => findPath(state, ...gate(a), ...gate(b), { owner: -1 }), mapDef(state.mapId).roads);
}
// ---------- lords and sides ----------
export const lordCount = (state) => state.lords.length;
// online every player sees himself in blue: he and whoever would be blue trade colours
const hue = (state, o) => (!state || !state.humans || !state.me ? o : o === state.me ? 0 : o === 0 ? state.me : o);
export const lordColor = (state, o) => (o = hue(state, o), (state && state.colors && state.colors[o]) || LORD_COLORS[o] || '#c23a2e');
export const opponent = (state, a, b) => a !== b && state.team[a] !== state.team[b];
export const foe = (state, a, b) => opponent(state,a,b) && !(state.cease?.[a]?.[b] > state.time);
export const ally = (state, a, b) => a === b || state.team[a] === state.team[b];
export const lordAt = (state, o) => state.lords[o];
// lords still standing (their keep is up) hostile to `o`
export function foesOf(state, o) { const out = []; for (const L of state.lords) if (foe(state, o, L.owner) && state.buildings.has(state.keepId[L.owner])) out.push(L.owner); return out; }
export const alive = (state, o) => state.buildings.has(state.keepId[o]);

export function setTerrain(state, x, y, t) { state.map.terrain[idx(x, y)] = t; if (t !== TERRAIN.PALM) state.map.trees[idx(x, y)] = 0; state.mapVersion++; state.navVersion++; }
export function pushMsg(state, text, kind = 'info', who = null) { if (state.quiet) return; // another player's household
  state.messages.push(who ? { t: state.time, text, kind, who } : { t: state.time, text, kind }); // who: a rival lord's own words ({ name, owner })
  if (state.messages.length > 60) state.messages.shift(); }
const MINE = { month: 1, advise: 1, caravan: 1, story: 1, research: 1, letter: 1 }; // news for one player only
export function emit(state, ev) {
  // Campaign goals are simulation state. Count them even if a crowded
  // battle fills the renderer's per-frame queue or a replay skips frames.
  const ms=state.mission;
  if(ms && ev.owner!==0 && state.team[ev.owner]!==state.team[0]){
    if(ev.type==='destroyed' && ev.btype!=='wall' && ev.btype!=='keep' && ev.btype!=='pitch')ms.razed++;
    if(ev.type==='death' && ev.kind!=='peasant')ms.kills++;
  }
  if(state.quiet && MINE[ev.type])return;
  if(state.events.length<400)state.events.push(ev);
}
export function canAfford(state, cost) { for (const k in cost) if ((state.res[k] || 0) < cost[k]) return false; return true; }
export function pay(state, cost) { if (!canAfford(state, cost)) return false; for (const k in cost) state.res[k] -= cost[k]; return true; }

// ---------- buildings ----------
// towers and gatehouses can be dropped straight into an existing wall line: the wall tiles under them are replaced
const ownWall = (state, id, owner) => { const b = state.buildings.get(id); return b && b.type === 'wall' && (owner < 0 || b.owner === owner); };
// the footprint row a building's front faces at rotation r: 0 = +y (south), 1 = +x, 2 = -y, 3 = -x (model +Z turned by r*90 deg)
export function frontTiles(def, x, y, r) {
  const out = [];
  if (r === 0 || r === 2) { const ty = r === 0 ? y + def.h - 1 : y; for (let tx = x; tx < x + def.w; tx++) out.push([tx, ty]); }
  else { const tx = r === 1 ? x + def.w - 1 : x; for (let ty = y; ty < y + def.h; ty++) out.push([tx, ty]); }
  return out;
}
// shore buildings (fishing hut): the front row stands out over the water, the rest on land. Returns the best rotation or -1.
function shoreRot(state, def, x, y) {
  const { terrain } = state.map; let best = -1, bestN = 0;
  for (let r = 0; r < 4; r++) {
    const front = frontTiles(def, x, y, r), fk = new Set(front.map(([a, b]) => a + ',' + b)); let wet = 0, ok = true;
    for (let ty = y; ty < y + def.h && ok; ty++) for (let tx = x; tx < x + def.w; tx++) {
      const w = terrain[idx(tx, ty)] === TERRAIN.WATER;
      if (fk.has(tx + ',' + ty)) { if (w) wet++; } else if (w) { ok = false; break; }
    }
    if (ok && wet > bestN) { bestN = wet; best = r; }
  }
  return best;
}
// the tower a mounted piece (tower trebuchet) would go on, if (x, y) is a tile of one of `owner`'s towers
export function mountTower(state, x, y, owner) {
  const b = buildingAt(state, x, y);
  return b && TREB_MOUNTS[b.type] && (owner < 0 || b.owner === owner) ? b : null;
}
const IN_ROCK = { onRock: 'Must stand on stone', onOre: 'Must stand on an iron ore deposit', onMarble: 'Must stand on a marble deposit: Dune Prospectors dig them out of the dunes' };
// why a lord cannot raise this building anywhere at all (one is enough, or another must stand first), or ''
export function barred(state, type, owner = PLAYER) {
  const def = BUILDINGS[type];
  if (def.unique) for (const b of state.buildings.values()) if (b.type === type && b.owner === owner) return `Only one ${def.label} per city`;
  if (def.needsBuilding && owner >= 0 && ![...state.buildings.values()].some((b) => b.owner === owner && (b.type === def.needsBuilding || def.needsBuilding === 'observatory' && b.type === 'ulughbeg' && b.works === 1 && state.roster >= 7))) return `Build ${/^[aeiou]/i.test(BUILDINGS[def.needsBuilding].label) ? 'an' : 'a'} ${BUILDINGS[def.needsBuilding].label} first`;
  if (def.monument) for (const b of state.buildings.values()) if (b.owner === owner && BUILDINGS[b.type] && BUILDINGS[b.type].monument) return `You already have a monument (${BUILDINGS[b.type].label}): only one per lord`;
  return '';
}
export function canPlace(state, type, x, y, owner = PLAYER) {
  const def = BUILDINGS[type]; if (!def) return { ok: false, reason: 'Unknown building' };
  if(def.house && owner>=0 && houseOf(state,owner).site!==type)
    return {ok:false,reason:'This monument belongs to another dynasty'};
  if (def.needs === 'onTower') { // mounted on top of an own tower: any tile of the tower will do
    if (owner === PLAYER && declined('buildings', type)) return { ok: false, reason: 'Switched off in the wiki' };
    if (owner === PLAYER && state.allow && !state.allow.has(type)) return { ok: false, reason: 'Not yet available in this battle' };
    const t = mountTower(state, x, y, owner < 0 ? -1 : owner);
    if (!t) return { ok: false, reason: 'Only a round bastion can carry a trebuchet' };
    if (t.treb) return { ok: false, reason: 'This bastion already has a trebuchet' };
    if (owner === PLAYER && !canAfford(state, def.cost)) return { ok: false, reason: 'Not enough resources' };
    return { ok: true, tower: t.id };
  }
  if (def.needs === 'onCanal') { // a bridge: laid over one of your canals, which keeps carrying its water underneath
    if (owner === PLAYER && declined('buildings', type)) return { ok: false, reason: 'Switched off in the wiki' };
    if (owner === PLAYER && state.allow && !state.allow.has(type)) return { ok: false, reason: 'Not yet available in this battle' };
    const c = buildingAt(state, x, y);
    if (!c || c.type !== 'canal' || (owner >= 0 && c.owner !== owner)) return { ok: false, reason: 'Lay it over one of your canals' };
    if (c.bridge) return { ok: false, reason: 'This canal already has a bridge' };
    if (owner === PLAYER && !canAfford(state, def.cost)) return { ok: false, reason: 'Not enough resources' };
    return { ok: true, canal: c.id };
  }
  if (owner === PLAYER && declined('buildings', type)) return { ok: false, reason: 'Switched off in the wiki' };
  if (owner === PLAYER && state.allow && !state.allow.has(type)) return { ok: false, reason: 'Not yet available in this battle' };
  const bar = barred(state, type, owner); if (bar) return { ok: false, reason: bar };
  if (state.tunnels?.length) for (const t of state.tunnels) if (t.open) for (const [a, b] of [[t.x, t.y], [t.tx, t.ty]]) if (Math.floor(a) >= x && Math.floor(a) < x + def.w && Math.floor(b) >= y && Math.floor(b) < y + def.h) return { ok: false, reason: 'The mouth of a tunnel gapes here' };
  const { terrain, occ } = state.map;
  let nearRock = false, nearPalm = false, nearWater = false;
  for (let ty = y; ty < y + def.h; ty++) for (let tx = x; tx < x + def.w; tx++) {
    if (!inBounds(tx, ty)) return { ok: false, reason: 'Out of bounds' };
    const i = idx(tx, ty), t = terrain[i];
    if (occ[i] && !(def.overWall && ownWall(state, occ[i], owner)) && !crossed(state.buildings.get(occ[i]), type, owner)) return { ok: false, reason: 'Occupied' };
    if (t === TERRAIN.WATER && def.needs !== 'shore') return { ok: false, reason: 'Cannot build on water' };
    if (IN_ROCK[def.needs]) {
      if (t !== TERRAIN.ROCK) return { ok: false, reason: IN_ROCK[def.needs] };
      if (def.needs === 'onMarble' && !state.map.marble?.[i]) return { ok: false, reason: IN_ROCK.onMarble };
      if (def.needs === 'onRock' && state.map.marble?.[i]) return { ok: false, reason: 'This is marble: a Marble Quarry goes here' };
      if (def.needs === 'onOre' && !(state.map.ore && state.map.ore[i])) return { ok: false, reason: 'Must stand on an iron ore deposit' };
      if (def.needs === 'onRock' && state.roster >= 11 && state.map.ore?.[i]) return { ok: false, reason: 'This is iron ore: an Iron Mine goes here' };
    }
    else if (t === TERRAIN.ROCK) return { ok: false, reason: 'Cannot build on rock' };
    else if (duneBody(state.map, i)) return { ok: false, reason: 'Cannot build on a dune' };
    if (def.needs === 'fertile' && t !== TERRAIN.FERTILE) return { ok: false, reason: 'Needs fertile oasis soil' };
    if (def.needs === 'canal' && t === TERRAIN.PALM) return { ok: false, reason: 'Palms in the way' };
    for (const cf of state.fires || [state.campfire]) if (cf && Math.abs(tx - cf.x) <= 1 && Math.abs(ty - cf.y) <= 1) return { ok: false, reason: 'Keep the campfire clear' };
  }
  if (def.needs === 'stockpileChain' && owner >= 0) { // the first one goes anywhere, every further one against an existing one
    let own = 0, touch = false;
    for (const b of state.buildings.values()) {
      if (b.type !== type || b.owner !== owner) continue; own++;
      const gapX = Math.max(b.x - (x + def.w), x - (b.x + b.w)), gapY = Math.max(b.y - (y + def.h), y - (b.y + b.h));
      if ((gapX === 0 && gapY < 0) || (gapY === 0 && gapX < 0)) touch = true; // shares an edge
    }
    if (own && !touch) return { ok: false, reason: 'Build it against your existing stockpile' };
  }
  if (def.needs === 'wallSide') { // stairs: against one of your walls, towers or gatehouses
    let ok = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nb = inBounds(x + dx, y + dy) && occ[idx(x + dx, y + dy)] && state.buildings.get(occ[idx(x + dx, y + dy)]); if (nb && (RAMPART[nb.type] || GATES[nb.type]) && (owner < 0 || nb.owner === owner)) ok = true; }
    if (!ok) return { ok: false, reason: 'Stairs must stand against a wall or tower' };
  }
  let rot;
  if (def.needs === 'shore') { rot = shoreRot(state, def, x, y); if (rot < 0) return { ok: false, reason: 'The jetty must reach out over the water' }; }
  if (IN_ROCK[def.needs]) { // the workers still need one free tile next to it to reach the face
    let open = false;
    for (let ty = y - 1; ty <= y + def.h && !open; ty++) for (let tx = x - 1; tx <= x + def.w; tx++) {
      if (tx >= x && tx < x + def.w && ty >= y && ty < y + def.h) continue;
      if (inBounds(tx, ty) && !occ[idx(tx, ty)] && terrain[idx(tx, ty)] !== TERRAIN.ROCK && terrain[idx(tx, ty)] !== TERRAIN.WATER) { open = true; break; }
    }
    if (!open) return { ok: false, reason: 'Workers need a free tile next to it' };
  }
  if (def.needs === 'nearRock' || def.needs === 'nearPalm' || def.needs === 'nearWater') {
    const r = def.needs === 'nearPalm' ? 6 : 1;
    for (let ty = y - r; ty < y + def.h + r; ty++) for (let tx = x - r; tx < x + def.w + r; tx++) {
      if (!inBounds(tx, ty)) continue;
      if (terrain[idx(tx, ty)] === TERRAIN.ROCK) nearRock = true;
      if (terrain[idx(tx, ty)] === TERRAIN.PALM) nearPalm = true;
      if (terrain[idx(tx, ty)] === TERRAIN.WATER) nearWater = true;
    }
    if (def.needs === 'nearRock' && !nearRock) return { ok: false, reason: 'Must be next to rock' };
    if (def.needs === 'nearPalm' && !nearPalm) return { ok: false, reason: 'No palms nearby' };
    if (def.needs === 'nearWater' && !nearWater) return { ok: false, reason: 'Must be next to water' };
  }
  if (owner === PLAYER && !canAfford(state, def.cost)) return { ok: false, reason: 'Not enough resources' };
  return rot === undefined ? { ok: true } : { ok: true, rot };
}

// Steps rise toward the wall. In a corner, where there is more than one, stairs side by side go the same way, so that they make one flight.
const RISES = [[1, 0], [0, -1], [-1, 0], [0, 1]]; // by rot
const risesTo = (state, x, y, r) => { const nb = buildingAt(state, x + RISES[r][0], y + RISES[r][1]); return !!nb && !!(RAMPART[nb.type] || GATES[nb.type]); };
const besideStairs = (state, x, y, r, owner) => [-1, 1].map(s => buildingAt(state, x + RISES[r][1] * s, y + RISES[r][0] * s)).filter(nb => nb && nb.type === 'stairs' && nb.owner === owner);
function stairRot(state, x, y, owner, rot) {
  const ways = [0, 1, 2, 3].filter(r => risesTo(state, x, y, r));
  const joins = ways.find(r => besideStairs(state, x, y, r, owner).some(nb => nb.rot === r)); if (joins !== undefined) return joins;
  for (const r of ways) for (const nb of besideStairs(state, x, y, r, owner)) // one that stands alone in the corner turns to the new one
    if (risesTo(state, nb.x, nb.y, r) && !besideStairs(state, nb.x, nb.y, nb.rot, owner).some(o => o.rot === nb.rot)) { nb.rot = r; return r; }
  return ways.length ? ways[0] : rot;
}
// opts.free: skip cost. Returns the building object or null.
export function placeBuilding(state, type, x, y, owner = PLAYER, opts = {}) {
  const def = BUILDINGS[type];
  const chk = canPlace(state, type, x, y, opts.free ? -1 : owner);
  if (!chk.ok) return null;
  if (chk.tower) { // mounted piece: the tower carries it
    const t = state.buildings.get(chk.tower); if (!opts.free && owner === PLAYER) pay(state, def.cost);
    t.treb = { cd: 2, aim: 0, fired: -9 };
    emit(state, { type: 'build', id: t.id, x: t.x + t.w / 2, y: t.y + t.h / 2, mount: type });
    return t;
  }
  if (chk.canal) { // the bridge rides on the canal tile (one building per tile): the canal carries the flag
    const c = state.buildings.get(chk.canal); if (!opts.free && owner === PLAYER) pay(state, def.cost);
    c.bridge = 1; state.navVersion++; state.irrVersion = (state.irrVersion || 0) + 1;
    emit(state, { type: 'build', id: c.id, x: c.x + 0.5, y: c.y + 0.5, mount: type });
    return c;
  }
  const under = crossed(buildingAt(state, x, y), type, -1); // an aqueduct over a street, or a street beneath an aqueduct
  if (under && under.owner !== owner) return null;
  if (!opts.free && owner === PLAYER) pay(state, def.cost);
  if (under?.type === 'aqueduct') {
    under.paved = 1; state.navVersion++;
    emit(state, { type: 'build', id: under.id, x: x + .5, y: y + .5 });
    return under;
  }
  if (under) state.buildings.delete(under.id); // its paving stays, as part of the aqueduct
  if (def.overWall) for (let ty = y; ty < y + def.h; ty++) for (let tx = x; tx < x + def.w; tx++) {
    const wid = state.map.occ[idx(tx, ty)]; if (!wid) continue;
    const w = state.buildings.get(wid); removeBuilding(state, wid);
    if (w && w.owner === PLAYER && !opts.free) for (const r in BUILDINGS.wall.cost) state.res[r] += BUILDINGS.wall.cost[r]; // wall stone goes back
  }
  let rot = chk.rot !== undefined ? chk.rot : (opts.rot | 0) & 3; // shore buildings turn to face the water
  if (def.needs === 'wallSide') rot = stairRot(state, x, y, owner, rot);
  const b = { id: state.nextId++, type, x, y, w: def.w, h: def.h, hp: def.hp, maxHp: def.hp, owner, worker: null, rot };
  if(def.house){
    state.lords[owner].site=b.id;
    b.works=0;b.raisedAt=state.time;
  }
  if (state.time>.2 && def.w>=2 && def.h>=2 && type!=='reservoir') b.raisedAt=state.time;
  if (under) b.paved = 1;
  if (type === 'canal') b.dug = opts.dug ?? 0; // a staked-out trench until slaves dig it (irrigation.js)
  for (let ty = y; ty < y + def.h; ty++) for (let tx = x; tx < x + def.w; tx++) {
    const i = idx(tx, ty); state.map.occ[i] = b.id;
    if (state.map.terrain[i] === TERRAIN.PALM) { state.map.terrain[i] = TERRAIN.SAND; state.map.trees[i] = 0; state.mapVersion++; }
  }
  state.buildings.set(b.id, b); state.navVersion++;
  if (!def.passable) evictUnits(state, b);
  emit(state, { type: 'build', id: b.id, x: x + def.w / 2, y: y + def.h / 2 });
  return b;
}
// the centre of the nearest open tile (no building, not water or rock) around (x, y), or around building b's footprint
export function freeTileNear(state, x, y, b = null) {
  const x0 = b ? b.x : Math.floor(x), y0 = b ? b.y : Math.floor(y), w = b ? b.w : 1, h = b ? b.h : 1;
  let best = null, bd = Infinity;
  for (let r = 1; r <= 6 && !best; r++) for (let ty = y0 - r; ty < y0 + h + r; ty++) for (let tx = x0 - r; tx < x0 + w + r; tx++) {
    if (!inBounds(tx, ty) || state.map.occ[idx(tx, ty)]) continue;
    const t = state.map.terrain[idx(tx, ty)]; if (t === TERRAIN.WATER || t === TERRAIN.ROCK) continue;
    const d = sq(tx + 0.5 - x) + sq(ty + 0.5 - y); if (d < bd) { bd = d; best = [tx + 0.5, ty + 0.5]; }
  }
  return best;
}
// take a bridge off its canal (demolished): anyone on it steps off onto the bank
export function removeBridge(state, c) {
  if (!c || !c.bridge) return; c.bridge = 0; c.bridgeHp = undefined; state.navVersion++; state.irrVersion = (state.irrVersion || 0) + 1;
  if (c.dug >= 1) evictUnits(state, c);
}
// anyone standing where a solid building goes up steps out to the nearest free open tile (else they would be walled in
// inside its footprint, unable to path anywhere)
export function evictUnits(state, b, owner = null) {
  const inside = (u) => u.x >= b.x && u.x < b.x + b.w && u.y >= b.y && u.y < b.y + b.h;
  for (const u of state.units.values()) {
    if (!inside(u) || u.tw || (owner !== null && u.owner !== owner)) continue; // up in a tower: not standing on the ground
    const best = freeTileNear(state, u.x, u.y, b); if (!best) continue;
    u.x = best[0]; u.y = best[1]; u.path = null; u.pathI = 0;
    if (u.hx !== undefined && u.hx >= b.x && u.hx < b.x + b.w && u.hy >= b.y && u.hy < b.y + b.h) { u.hx = u.x; u.hy = u.y; }
  }
}
// goods the player would lose if stockpile b went: what no longer fits the stockpiles that stay (Stronghold)
export function stockpileLoss(state, b) {
  if (!b || b.type !== 'stockpile' || b.owner !== PLAYER) return 0;
  return Math.max(0, storeUsed(state, 'stockpile') - (storeCap(state, 'stockpile') - Math.round(capOf(state, b))));
}
export function removeBuilding(state, id, destroyed = false) {
  const b = state.buildings.get(id); if (!b) return;
  if (b.type === 'stockpile' && b.owner !== PLAYER && isHuman(state, b.owner)) return asHuman(state, b.owner, () => removeBuilding(state, id, destroyed)); // it costs him goods
  const lose = stockpileLoss(state, b);
  for (let ty = b.y; ty < b.y + b.h; ty++) for (let tx = b.x; tx < b.x + b.w; tx++) state.map.occ[idx(tx, ty)] = 0;
  state.buildings.delete(id); state.navVersion++;
  if(state.lords[b.owner]?.site===id)delete state.lords[b.owner].site;
  if (b.type === 'wall' || DOOR[b.type] || b.type === 'watchtower') {
    // When the parapet gives way, defenders land in the breach and lose
    // their cover immediately. Dismantling it in peacetime is safe.
    for (const u of state.units.values()) {
      if (u.tw !== id && u.wl !== id) continue;
      u.tw = 0; u.wl = 0; u.path = null; u.pk = 0;
      if (destroyed) damageUnit(state, u, b.type === 'wall' ? 16 : 34);
    }
  }
  if (lose > 0) { // the stockpile's share of the goods goes with it, taken evenly from every kind it holds
    const used = storeUsed(state, 'stockpile'), target = Math.max(0, used - lose), keep = target / used, rows = [];
    for (const r of STORES.stockpile.goods) { const n = Math.floor(state.res[r] || 0); rows.push({ r, n, k: Math.floor(n * keep), f: (n * keep) % 1 }); }
    let short = target - rows.reduce((a, x) => a + x.k, 0); // rounding down left a few too many lost: give them back
    for (const x of rows.sort((a, b) => b.f - a.f)) { if (short <= 0) break; if (x.k < x.n) { x.k++; short--; } }
    let gone = 0; for (const x of rows) { gone += x.n - x.k; state.res[x.r] = x.k + ((state.res[x.r] || 0) - x.n); }
    pushMsg(state, `A stockpile was ${destroyed ? 'destroyed' : 'torn down'}: ${gone} goods that no longer fit were lost.`, 'bad');
  }
  if (b.paved) { // the aqueduct falls, the street beneath it stays
    const def = BUILDINGS.road, r = { id: state.nextId++, type: 'road', x: b.x, y: b.y, w: 1, h: 1, hp: def.hp, maxHp: def.hp, owner: b.owner, worker: null, rot: 0, road: b.road, lane: b.lane };
    state.map.occ[idx(b.x, b.y)] = r.id; state.buildings.set(r.id, r);
  }
  emit(state, { type: destroyed ? 'destroyed' : 'demolish', id, btype: b.type, owner: b.owner, x: b.x + b.w / 2, y: b.y + b.h / 2 });
}
// observatory research level of a lord (research.js; 0 = not researched)
export const rlvl = (state, owner, key) => (state.research && state.research[owner] && state.research[owner][key]) || 0;
// How much faster people and hand wagons go on this lord's linked paving than on sand (university: Masonry). The route
// search below and the walk itself (economy.js) both ask here, so nobody plans with one speed and walks with another.
export const roadPace = (state, owner) => 1.35 * (1 + RESEARCH.roads.per * rlvl(state, owner, 'roads'));
export function damageBuilding(state, id, amount) {
  const b = state.buildings.get(id); if (!b) return true;
  if (isMoat(state, b)) return false; // no weapon closes a canal
  amount*=state.mod?.damage??1;
  amount *= 1 - RESEARCH.masonry.per * rlvl(state, b.owner, 'masonry'); // masonry: tougher stone
  if (b.ark) amount *= ARK_KEEP.taken; // the Ark citadel on its mound
  if (b.bridge && b.dug >= 1 && moated(state)) { // the blows land on the bridge, the water under it stays
    b.bridgeHp = (b.bridgeHp ?? BUILDINGS.bridge.hp) - amount; b.lastHit = state.time;
    if (b.bridgeHp > 0) return false;
    removeBridge(state, b); emit(state, { type: 'destroyed', id: b.id, btype: 'bridge', owner: b.owner, x: b.x + .5, y: b.y + .5 }); return true;
  }
  b.hp -= amount; b.lastHit = state.time;
  if (b.hp <= 0) { removeBuilding(state, id, true); return true; }
  return false;
}
export function buildingAt(state, x, y) { if (!inBounds(x, y)) return null; const id = state.map.occ[idx(x, y)]; return id ? state.buildings.get(id) : null; }
export function buildingsOf(state, owner, type) { const out = []; for (const b of state.buildings.values()) if (b.owner === owner && (!type || b.type === type)) out.push(b); return out; }

// ---------- units ----------
export function spawnUnit(state, kind, owner, x, y, extra = {}) {
  const def = UNITS[kind];
  const regiment=regimentOf(state,owner,kind);
  const health=Math.round((def.hp+(regiment?.bonusHealth||0))*(state.mod?.health?.[kind]??1));
  const u = { id: state.nextId++, kind, owner, x, y, hp: health, maxHp: health, path: null, pathI: 0, dir: 0, anim: 'idle', carrying: null, ...extra };
  if(regiment)u.regiment=state.lords[owner].house;
  state.units.set(u.id, u); return u;
}
export function removeUnit(state, id) { state.units.delete(id); }
// returns true if the unit died (it is removed from state.units)
export function damageUnit(state, u, amount, source = null) {
  if (!state.units.has(u.id)) return true;
  if (u.ward && u.ward > state.time) amount *= 1 - DERVISH.ward; // steadied by a dervish's whirl
  if (u.lt) amount *= TORCH_DUCK; else if (u.earth) amount *= FILL.duck;
  if (!(state.roster >= 4)) amount *= 1 - rankOf(u) * 0.045; // since then experience is a point of armour (warfare.js)
  recordWound(state, u, amount);
  u.hp -= amount; u.lastHit = state.time;
  if (u.hp <= 0) { if (UNITS[u.kind].renewed) (state.mil.renewals ||= []).push({ owner: u.owner, kind: u.kind, at: state.time + RENEW.delay, until: state.time + RENEW.delay + RENEW.wait });
    state.units.delete(u.id); emit(state, { type: 'death', id: u.id, kind: u.kind, owner: u.owner, x: u.x, y: u.y, dir: u.dir, hitDir: source && Number.isFinite(source.x) ? atan2(source.y - u.y, source.x - u.x) : u.dir, tower: u.tw, mounted: !!UNITS[u.kind].mounted }); return true; }
  return false;
}
// Advance a unit along u.path (array of [x,y] world points). Returns true when arrived / no path.
export function moveAlong(u, dt, speed) {
  if (!u.path || u.pathI >= u.path.length) { u.path = null; return true; }
  let left = speed * dt;
  while (left > 0 && u.pathI < u.path.length) {
    const [tx, ty] = u.path[u.pathI], dx = tx - u.x, dy = ty - u.y, d = hypot(dx, dy);
    if (d > 1e-4) u.dir = atan2(dy, dx);
    if (d <= left) { u.x = tx; u.y = ty; u.pathI++; left -= d; } else { u.x += dx / d * left; u.y += dy / d * left; left = 0; }
  }
  u.anim = 'walk';
  if (u.pathI >= u.path.length) { u.path = null; return true; }
  return false;
}

// ---------- pathfinding ----------
// cost of entering tile for `owner`; 0 = blocked. breach: other owners' blocking buildings become passable at high cost.
// Wall-walks (Stronghold style): own walls are the HIGH level, reached only through a LINK (stairs, a gatehouse, which
// also leads through the wall at ground level, or a tower). Towers and bastions have a door: soldiers walk straight in
// from the ground and climb out onto the walls (DOOR: a link only climbers may use). Soldiers "climb"; peasants never do.
export const HIGH = { wall: 1 }, DOOR = { tower: 1, bastion: 1 }, LINK = { stairs: 1, gatehouse: 1, greatgate: 1, watchtower: 1, tower: 1, bastion: 1 };
const RAMPART = { wall: 1, tower: 1, bastion: 1 }; // what stairs may lean against
export function tileLevel(state, x, y, owner) { // 0 ground, 1 link (both), 2 high
  if (!inBounds(x, y)) return 0;
  const id = state.map.occ[idx(x, y)]; if (!id) return 0;
  const b = state.buildings.get(id); if (!b) return 0;
  if (b.owner !== owner) {
    if (!foe(state,owner,b.owner)) return GATES[b.type] && ally(state,owner,b.owner) ? 1 : 0;
    if (b.ladder?.owner === owner || (b.dock?.owner === owner && state.units.has(b.dock.id))) return 1;
    return state.mil.assault?.get(id) & (1 << owner) ? 2 : 0;
  }
  return HIGH[b.type] ? 2 : LINK[b.type] ? 1 : 0;
}
// may a climbing unit step from tile a to tile b? (never straight from the ground onto a wall or back down)
export function canClimb(state, ax, ay, bx, by, owner) {
  const la = tileLevel(state, ax, ay, owner), lb = tileLevel(state, bx, by, owner);
  return !((la === 0 && lb === 2) || (la === 2 && lb === 0));
}
export function tileCost(state, x, y, owner, breach = false, climb = false) {
  if (!inBounds(x, y)) return 0;
  const i = idx(x, y), t = state.map.terrain[i];
  if (t === TERRAIN.WATER || t === TERRAIN.ROCK) return 0;
  const id = state.map.occ[i];
  if (id) {
    const b = state.buildings.get(id), p = BUILDINGS[b.type].passable;
    if (b.type === 'canal' && isMoat(state, b)) return breach && foe(state, owner, b.owner) ? FILL.cost : 0; // nobody crosses it, allies neither; an army's slaves can fill it in
    if (b.owner === owner && (HIGH[b.type] || DOOR[b.type])) return climb ? 1 : 0;
    if (b.owner !== owner && !foe(state,owner,b.owner)) {
      if (p === 'all' || (GATES[b.type] && ally(state,owner,b.owner))) return 1;
      return 0;
    }
    if (b.ladder?.owner === owner || (state.mil.assault?.get(id) & (1 << owner))) return climb ? 1.65 : breach ? 25 : 0;
    if (b.dock && b.dock.owner === owner && state.units.has(b.dock.id)) return climb ? 1.5 : breach ? 25 : 0; // a docked siege tower: its foot soldiers climb over (no riders, no engines)
    if (b.type === 'canal' && b.dug >= 1 && !b.bridge) return b.owner !== owner && breach ? 25 : 0; // a dug canal is water: round it, over a bridge, or (an attacker) fill it in
    if (p === 'all') return 1;
    if (b.owner === owner) return p === 'owner' ? 1 : 0;
    return breach ? 25 : 0;
  }
  return t === TERRAIN.PALM ? 1.3 : 1;
}
export const isWalkable = (state, x, y, owner = PLAYER) => tileCost(state, Math.floor(x), Math.floor(y), owner) > 0;

// A* on the tile grid (8-dir, no corner cutting).
// opts: owner (default PLAYER); breach (see tileCost); building: goal = any walkable tile touching that building's footprint;
//       adjacent: goal = any tile within 1 of (tx,ty). Without those, goal = tile (tx,ty) itself.
//       gait: who walks (dunes.js GAITS, default 0 = on foot): climbing a dune costs him the time it takes.
// Returns array of [x+0.5, y+0.5] points excluding the start tile ([] if already there), or null if unreachable.
const _g = new Float32Array(MAP_W * MAP_H), _from = new Int32Array(MAP_W * MAP_H), _stamp = new Uint32Array(MAP_W * MAP_H), _closed = new Uint32Array(MAP_W * MAP_H);
let _run = 0;
// A reusable binary heap per execution thread. Keep f in double precision
// and break ties exactly as in the original solver so recordings still agree.
let scores=new Float64Array(1024), cells=new Uint32Array(1024), used=0;
function push(f,i){
  if(used===scores.length){
    const s=new Float64Array(used*2), c=new Uint32Array(used*2);
    s.set(scores); c.set(cells); scores=s; cells=c;
  }
  let k=used++;
  while(k>0){
    const p=(k-1)>>1;
    if(scores[p]<=f)break;
    scores[k]=scores[p]; cells[k]=cells[p]; k=p;
  }
  scores[k]=f; cells[k]=i;
}
function pop(){
  const first=cells[0], f=scores[--used], i=cells[used];
  let p=0;
  while(p*2+1<used){
    let k=p*2+1;
    if(k+1<used && scores[k+1]<scores[k])k++;
    if(scores[k]>=f)break;
    scores[p]=scores[k]; cells[p]=cells[k]; p=k;
  }
  scores[p]=f; cells[p]=i;
  return first;
}
export function findPath(state, sx, sy, tx, ty, opts = {}) {
  const owner = opts.owner ?? PLAYER, breach = !!opts.breach, b = opts.building, climb = !!opts.climb, dune = state.map.dune, gait = opts.gait || 0;
  sx = Math.floor(sx); sy = Math.floor(sy); tx = Math.floor(tx); ty = Math.floor(ty);
  if (!inBounds(sx, sy) || !inBounds(tx, ty)) return null;
  let x0 = tx, y0 = ty, x1 = tx, y1 = ty;
  if (b) { x0 = b.x - 1; y0 = b.y - 1; x1 = b.x + b.w; y1 = b.y + b.h; } else if (opts.adjacent) { x0--; y0--; x1++; y1++; }
  const isGoal = (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    if (b) return !(x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    return true;
  };
  const roads = opts.porter && state.roadOwners?.[owner], sand = opts.cart ? 1.6 : 1; // a goods wagon keeps to the paving
  const lower = roads ? 1 / roadPace(state, owner) : 1;
  const hx = (x, y) => { const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1); return lower * (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)); };
  if(++_run>0xffffffff){ _stamp.fill(0); _closed.fill(0); _run=1; }
  used=0;
  const si = idx(sx, sy); _g[si] = 0; _from[si] = -1; _stamp[si] = _run; push(hx(sx, sy), si);
  while (used) {
    const ci = pop(); if (_closed[ci] === _run) continue; _closed[ci] = _run;
    const cx = ci % MAP_W, cy = (ci / MAP_W) | 0;
    if (isGoal(cx, cy)) { const out = []; let i = ci; while (i !== si && i !== -1) { out.push([i % MAP_W + 0.5, ((i / MAP_W) | 0) + 0.5]); i = _from[i]; } return out.reverse(); }
    const pavement = roads && state.buildings.get(state.map.occ[ci]);
    const travelCost = isRoad(pavement) && pavement.road && pavement.owner === owner ? lower : sand;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy, c = tileCost(state, nx, ny, owner, breach, climb); if (!c) continue;
      // along a 45-degree wall: its tiles join corner to corner, so the wall-walk steps diagonally over the open corners
      const walk45 = climb && dx && dy && tileLevel(state, cx, cy, owner) === 2 && tileLevel(state, nx, ny, owner) === 2;
      if (!walk45 && dx && dy && (!tileCost(state, cx + dx, cy, owner, breach, climb) || !tileCost(state, cx, cy + dy, owner, breach, climb))) continue;
      if (climb && !walk45 && (!canClimb(state, cx, cy, nx, ny, owner) || (dx && dy && (!canClimb(state, cx, cy, cx + dx, cy, owner) || !canClimb(state, cx, cy, cx, cy + dy, owner))))) continue;
      const ni = idx(nx, ny); if (_closed[ni] === _run) continue;
      const run = dx && dy ? 1.414 : 1, g = _g[ci] + c * travelCost * run * (dune ? duneCost(dune, ci, ni, run, gait) : 1);
      if (_stamp[ni] !== _run || g < _g[ni]) { _g[ni] = g; _from[ni] = ci; _stamp[ni] = _run; push(g + hx(nx, ny), ni); }
    }
  }
  return null;
}
