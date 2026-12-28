// Irrigation: canals that slaves dig, water that flows through them, and the desert turning green around them.
//
// A canal is a 1x1 building (BUILDINGS.canal, dragged out like a wall) that starts as a staked-out trench: b.dug runs
// 0..1 while slaves dig it (military.js slaveWork). A dug canal carries water when a chain of dug canals (4-neighbours)
// reaches an oasis or river tile: b.wet. Every month the sand within GREEN_R tiles of a watered canal may turn into
// fertile soil (you can then plant date groves and wheat there), and farms that touch a watered canal grow faster.
import { MAP_W, MAP_H, TERRAIN, BUILDINGS } from './defs.js';
import { idx, inBounds, emit, pushMsg, rand, removeBuilding, removeBridge } from './core.js';
import { isMoat, moated } from './moats.js';
import { duneBody } from './dunes.js';

export const IRR = {
  digTime: 12,        // seconds for one slave to dig one canal tile (two slaves: half)
  maxDiggers: 2,      // slaves per canal tile
  greenR: 4,          // tiles either side of a watered canal that turn green (was 2; Chris: +2 each side)
  greenP: [0.3, 0.22, 0.15, 0.1], // chance per month for a sand tile at distance 1..4 to turn fertile
  farmBoost: 1.4,     // irrigated farms work this much faster
};
export const FARMS = new Set(['datefarm', 'wheatfarm', 'teafarm', 'goatfarm']);

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const canalAt = (state, x, y) => { if (!inBounds(x, y)) return null; const id = state.map.occ[idx(x, y)], b = id && state.buildings.get(id); return b && b.type === 'canal' ? b : null; };
const waterAt = (state, x, y) => inBounds(x, y) && state.map.terrain[idx(x, y)] === TERRAIN.WATER;

// the canal tiles, the water flowing through them and which farms they irrigate (cheap: runs every second)
export function updateIrrigation(state) {
  const canals = []; for (const b of state.buildings.values()) if (b.type === 'canal') canals.push(b);
  const wet = new Set(), q = [];
  for (const b of canals) if (b.dug >= 1 && N4.some(([dx, dy]) => waterAt(state, b.x + dx, b.y + dy))) { wet.add(b.id); q.push(b); }
  while (q.length) {
    const b = q.pop();
    for (const [dx, dy] of N4) { const n = canalAt(state, b.x + dx, b.y + dy); if (n && n.owner === b.owner && n.dug >= 1 && !wet.has(n.id)) { wet.add(n.id); q.push(n); } }
  }
  let changed = false, firstWater = false;
  for (const b of canals) {
    const w = wet.has(b.id);
    if (!!b.wet !== w) { changed = true; if (w && !state.irr?.watered) firstWater = true; b.wet = w; }
  }
  if (changed) state.irrVersion = (state.irrVersion || 0) + 1;
  if (firstWater) { (state.irr || (state.irr = {})).watered = true; pushMsg(state, 'Water flows through your canal! Over the coming months the sand along it will turn green.', 'good'); }
  // farms that touch a watered canal (any tile in the ring around their footprint)
  for (const b of state.buildings.values()) {
    if (!FARMS.has(b.type)) continue;
    b.irrigated = irrigatedAt(state, b);
  }
}
export function irrigatedAt(state, b) {
  if (!FARMS.has(b.type)) return false;
  for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) {
    const c = canalAt(state, x, y);
    if (c?.wet && c.owner === b.owner) return true;
  }
  return false;
}

// once a month: sand near watered canals turns into fertile soil, a few tiles at a time
export function greenDesert(state) {
  const { terrain, occ } = state.map; let n = 0;
  for (const b of state.buildings.values()) {
    if (b.type !== 'canal' || !b.wet) continue;
    for (let dy = -IRR.greenR; dy <= IRR.greenR; dy++) for (let dx = -IRR.greenR; dx <= IRR.greenR; dx++) {
      const x = b.x + dx, y = b.y + dy; if (!inBounds(x, y)) continue;
      const i = idx(x, y); if (terrain[i] !== TERRAIN.SAND || duneBody(state.map, i)) continue; // water does not climb a dune
      const o = occ[i] && state.buildings.get(occ[i]); if (o && o.type !== 'canal' && !BUILDINGS[o.type].passable) continue; // not under houses
      const d = Math.max(Math.abs(dx), Math.abs(dy)); if (rand(state) < (IRR.greenP[d - 1] || 0)) { terrain[i] = TERRAIN.FERTILE; n++; }
    }
  }
  if (n) { state.mapVersion++; (state.irr || (state.irr = {})).greened = (state.irr.greened || 0) + n; emit(state, { type: 'greened', n }); }
  return n;
}

// for the canal's info panel: digging progress and whether water reaches it
export function canalStatus(b) {
  if (b.fill > 0 || b.refill) return `Being filled in: ${Math.floor((b.fill || 0) * 100)}%. Only slaves can do it`;
  if (b.dug < 1) return `Being dug: ${Math.floor(b.dug * 100)}% — slaves dig it out`;
  return b.wet ? 'Water flows — the sand around it turns green' : 'Dry — connect it to an oasis or river with more canal';
}

// its lord wants a building gone. A canal that has been dug out does not vanish: it is marked, and his slaves fill it in
// (military.js refillWork). Asked again, he leaves it open. A bridge on it comes off first.
export function razeBuilding(state, id) {
  const b = state.buildings.get(id);
  if (b?.type !== 'canal' || !(b.dug >= 1) || !moated(state)) { removeBuilding(state, id); return; }
  if (b.bridge) { removeBridge(state, b); return; }
  b.refill = b.refill ? 0 : 1; state.irrVersion = (state.irrVersion || 0) + 1;
}
export const FILL_HINT = 'Marked. Slaves posted nearby will fill it in';
export const fillsIn = (state, b) => isMoat(state, b); // demolishing it is work for slaves (UI)
