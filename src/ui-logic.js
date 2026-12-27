import { HOUSES } from './civilizations.js';
// Pure (DOM-free) helpers for the UI. Render agent. Safe to import from node tests.
import { BUILDINGS, UNITS, PLAYER, TERRAIN, MAP_W, MAP_H } from './defs.js';
import { canPlace, mountTower } from './core.js';
import { declined } from './config.js';

export const TAX_LABELS = { '-2': 'Generous bribe', '-1': 'Small bribe', 0: 'No taxes', 1: 'Low taxes', 2: 'Average taxes', 3: 'Heavy taxes' };
export const RATION_LABELS = ['No rations', 'Half rations', 'Full rations', 'Double rations'];
export const SPEEDS = [0, 1, 2, 4];

// Build menu model, Stronghold Crusader style: round category shields along the bottom of the panel (Castle, Industry, Food,
// Town, Weapons, Monuments); Castle, Food and Town open sub-groups: walls, towers, gatehouses, traps and military; farms,
// granary and bakers, water; homes and trade, faith and leisure, order and learning.
// [{id, label, icon, items:[type,...], groups?:[{id, label, icon, items}]}]; for a castle category `items` holds every group's
// buildings. Buildings not listed here fall into a category by their `cat`, so a new building always shows up somewhere.
export const SH_MENU = [
  { id: 'castle', label: 'Castle', icon: 'bastion', groups: [
    { id: 'walls', label: 'Walls', icon: 'wall', items: ['wall', 'palisade', 'stairs'] },
    { id: 'towers', label: 'Towers', icon: 'tower', items: ['tower', 'watchtower', 'bastion'] }, // the trebuchet is a bastion upgrade (its panel)
    { id: 'gates', label: 'Gatehouses', icon: 'greatgate', items: ['gatehouse', 'greatgate'] },
    { id: 'traps', label: 'Traps', icon: 'pitch', items: ['pitch', 'killingpit'] },
    { id: 'army', label: 'Military', icon: 'barracks', items: ['barracks', 'mercpost', 'stables', 'siegeworks'] },
  ] },
  { id: 'industry', label: 'Industry', icon: 'woodcutter', items: ['stockpile', 'woodcutter', 'quarry', 'ironmine', 'excavator', 'marblequarry', 'camelyard'] },
  { id: 'food', label: 'Food', icon: 'wheatfarm', groups: [
    { id: 'farms', label: 'Farms', icon: 'wheatfarm', items: ['datefarm', 'wheatfarm', 'teafarm', 'goatfarm', 'fishinghut'] },
    { id: 'foodproc', label: 'Granary and Bakers', icon: 'mill', items: ['granary', 'mill', 'bakery'] },
    { id: 'water', label: 'Waterworks', icon: 'canal', items: ['well', 'canal', 'bridge', 'aqueduct', 'reservoir'] }, // wells, irrigation for the farms, bridges over it
  ] },
  { id: 'town', label: 'Town', icon: 'hovel', groups: [
    { id: 'homes', label: 'Homes and Trade', icon: 'hovel', items: ['hovel', 'road', 'market'] },
    { id: 'faith', label: 'Faith and Leisure', icon: 'chapel', items: ['chapel', 'cathedral', 'chaikhana', 'bathhouse', 'garden'] },
    { id: 'order', label: 'Order and Learning', icon: 'university', items: ['dungeon', 'university', 'observatory'] },
  ] },
  { id: 'weapons', label: 'Weapons', icon: 'armoury', items: ['armoury', 'fletcher', 'spearmaker', 'blacksmith', 'tannery'] },
  { id: 'monuments', label: 'Monuments', icon: 'kalyan', items: ['shahizinda', 'bazaar', 'kalyan', 'madrasa'] },
];
const CAT_HOME = { castle: ['castle', 'walls'], industry: ['industry'], food: ['food', 'farms'], town: ['town', 'homes'], military: ['castle', 'army'], monument: ['monuments'] };
export function buildMenu(defs = BUILDINGS) {
  const ok = (t) => defs[t] && defs[t].buildable !== false && !declined('buildings', t), seen = new Set();
  const menu = SH_MENU.map((c) => c.groups
    ? { ...c, groups: c.groups.map((g) => ({ ...g, items: g.items.filter((t) => ok(t) && !seen.has(t) && seen.add(t)) })) }
    : { ...c, items: c.items.filter((t) => ok(t) && !seen.has(t) && seen.add(t)) });
  for (const t in defs) { // anything the table above does not list yet
    if (seen.has(t) || !ok(t)) continue;
    const [cid, gid] = CAT_HOME[defs[t].cat] || ['town'], c = menu.find((x) => x.id === cid);
    (gid && c.groups ? c.groups.find((g) => g.id === gid) : c).items.push(t); seen.add(t);
  }
  for (const c of menu) if (c.groups) { c.groups = c.groups.filter((g) => g.items.length); c.items = c.groups.flatMap((g) => g.items); }
  return menu.filter((c) => c.items.length);
}
// which category (and castle group) holds a building type
export function menuPlace(menu, type) {
  for (const c of menu) { if (!c.items.includes(type)) continue; const g = c.groups && c.groups.find((x) => x.items.includes(type)); return [c.id, g ? g.id : null]; }
  return null;
}

export const costEntries = (cost) => Object.keys(cost || {}).map((k) => [k, cost[k]]);
export function affordable(res, cost) { for (const k in cost) if ((res[k] || 0) < cost[k]) return false; return true; }
export function missing(res, cost) { const out = []; for (const k in cost) if ((res[k] || 0) < cost[k]) out.push(`${cost[k] - (res[k] || 0)} ${k}`); return out; }
export function costText(cost) { const e = costEntries(cost); return e.length ? e.map(([k, v]) => `${v} ${k}`).join(', ') : 'Free'; }

export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0; sec = Math.ceil(sec);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
// economy keeps state.pop.workers fresh; fall back to counting peasant units
export function countWorkers(state) { if (Number.isFinite(state.pop.workers)) return state.pop.workers; let n = 0; for (const u of state.units.values()) if (u.owner === PLAYER && u.kind === 'peasant') n++; return n; }
export function countSoldiers(state) { let n = 0; for (const u of state.units.values()) if (u.owner === PLAYER && u.kind !== 'peasant') n++; return n; }
export function mood(popularity) { return popularity >= 65 ? 'happy' : popularity >= 50 ? 'ok' : popularity >= 30 ? 'unhappy' : 'angry'; }
export const isSoldier = (u) => u.owner === PLAYER && u.kind !== 'peasant';
export const canDemolish = (b) => !!b && b.owner === PLAYER && b.type !== 'keep';

// top-left tile of a footprint centred on a ground point
export function footprintOrigin(def, gx, gy) { return { x: Math.floor(gx - def.w / 2 + 0.5), y: Math.floor(gy - def.h / 2 + 0.5) }; }

// Tiles of a wall drag: straight run along the dominant axis, then the remaining leg (L-shape). No duplicates.
// A drag at 27-63 degrees runs at 45 degrees instead (the tiles join corner to corner), then straight for the rest.
export function wallLineTiles(x0, y0, x1, y1, orthogonal = false) {
  const out = [], sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0), ax = Math.abs(x1 - x0), ay = Math.abs(y1 - y0);
  if (!orthogonal && ax && ay && Math.min(ax, ay) >= Math.max(ax, ay) * 0.5) {
    const n = Math.min(ax, ay); let x = x0, y = y0;
    for (let k = 0; k <= n; k++) { out.push({ x, y }); if (k < n) { x += sx; y += sy; } }
    while (x !== x1) { x += sx; out.push({ x, y }); }
    while (y !== y1) { y += sy; out.push({ x, y }); }
    return out;
  }
  if (ax >= ay) {
    for (let x = x0; ; x += sx) { out.push({ x, y: y0 }); if (x === x1) break; }
    for (let y = y0 + sy; sy && y !== y1 + sy; y += sy) out.push({ x: x1, y });
  } else {
    for (let y = y0; ; y += sy) { out.push({ x: x0, y }); if (y === y1) break; }
    for (let x = x0 + sx; sx && x !== x1 + sx; x += sx) out.push({ x, y: y1 });
  }
  return out;
}

// Per-tile validity of one footprint tile ignoring cost (for ghost colouring).
export function tileOk(state, def, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return false;
  const i = ty * MAP_W + tx, t = state.map.terrain[i];
  if (state.map.occ[i] || (t === TERRAIN.WATER && def.needs !== 'shore')) return false;
  if (def.needs === 'onOre') return t === TERRAIN.ROCK && !!(state.map.ore && state.map.ore[i]);
  if (def.needs === 'onMarble') return t === TERRAIN.ROCK && !!state.map.marble?.[i];
  if ((t === TERRAIN.ROCK) !== (def.needs === 'onRock')) return false;
  if (def.needs === 'onRock' && state.map.marble?.[i]) return false;
  if (def.needs === 'onRock' && state.roster >= 11 && state.map.ore?.[i]) return false;
  if (def.needs === 'fertile' && t !== TERRAIN.FERTILE) return false;
  return true;
}

// Ghost for a single (non-drag) building at top-left (x,y): {type,x,y,ok,reason,tiles}
export function planSingle(state, type, x, y) {
  const def = BUILDINGS[type], tiles = [];
  if (def.needs === 'onTower') { // a tower trebuchet snaps onto the tower under the cursor
    let t = null; for (let ty = y; ty < y + def.h && !t; ty++) for (let tx = x; tx < x + def.w && !t; tx++) t = mountTower(state, tx, ty, PLAYER);
    if (t) { x = t.x; y = t.y; }
  }
  const chk = canPlace(state, type, x, y, PLAYER);
  for (let ty = y; ty < y + def.h; ty++) for (let tx = x; tx < x + def.w; tx++) tiles.push({ x: tx, y: ty, ok: chk.ok || (def.needs !== 'onTower' && tileOk(state, def, tx, ty) && chk.reason !== 'Not enough resources' && !/next to|nearby/.test(chk.reason || '')) });
  return { type, x, y, ok: chk.ok, reason: chk.reason || '', drag: false, tiles, autoRot: chk.rot };
}

// Plan a drag of 1x1 pieces: marks each tile ok while it is placeable AND the running budget allows it.
export function planDrag(state, type, tiles) {
  const def = BUILDINGS[type], budget = { ...state.res }; let n = 0, reason = '';
  const out = tiles.map((t) => {
    let chk = canPlace(state, type, t.x, t.y, -1);
    if (chk.ok && !affordable(budget, def.cost)) chk = { ok: false, reason: 'Not enough resources' };
    if (chk.ok) { for (const k in def.cost) budget[k] -= def.cost[k]; n++; } else if (!reason) reason = chk.reason;
    return { x: t.x, y: t.y, ok: chk.ok };
  });
  const total = {}; for (const k in def.cost) total[k] = def.cost[k] * n;
  return { type, drag: true, ok: n > 0, count: n, reason, total, tiles: out, x: tiles[0].x, y: tiles[0].y };
}

export function unitSummary(units) { // [{kind,label,count,hp,maxHp}]
  const m = new Map();
  for (const u of units) { let e = m.get(u.kind); if (!e) m.set(u.kind, e = { kind: u.kind, label: HOUSES[u.regiment]?.troop || (UNITS[u.kind] || {}).label || u.kind, count: 0, hp: 0, maxHp: 0 }); e.count++; e.hp += Math.max(0, u.hp); e.maxHp += u.maxHp; }
  return [...m.values()];
}
export function requirementText(def) {
  const out = [];
  if (def.needs === 'fertile') out.push('Must be built on green oasis soil');
  if (def.needs === 'canal') out.push('Drag it out from an oasis or river; slaves from the mercenary post dig it. Once dug, nobody walks across it');
  if (def.needs === 'onCanal') out.push('Lay it over one of your canals so your people can cross');
  if (def.needs === 'onRock') out.push('Must be built on a stone outcrop');
  if (def.needs === 'onOre') out.push('Must be built on an iron ore deposit (the dark, rust-red rocks that stand apart from the pale stone)');
  if (def.needs === 'onMarble') out.push('Must be built on a marble deposit. Prospectors from the Dune Excavator find them under the dunes and dig them free');
  if (def.needs === 'nearRock') out.push('Must touch a rock outcrop');
  if (def.needs === 'nearWater') out.push('Must touch water');
  if (def.needs === 'shore') out.push('Front (jetty) over the water, back on land');
  if (def.needs === 'nearPalm') out.push('Needs palms within 6 tiles');
  if (def.needsBuilding) out.push(`Needs ${/^[aeiou]/i.test(BUILDINGS[def.needsBuilding].label) ? 'an' : 'a'} ${BUILDINGS[def.needsBuilding].label}`);
  if (def.workers) out.push('Needs 1 worker');
  if (def.housing) out.push(`Houses ${def.housing}`);
  if (def.drag) out.push('Drag to draw a line');
  return out;
}
