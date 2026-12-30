// One pressure field per owner. The field stores delivered head as a percent.
// Adjacent hydraulic structures share capacity. Disconnected reservoirs draw
// down their own finite reserves, never the water elsewhere in the town.
import { isRoad } from './paving.js';
import { BUILDINGS, MAP_W, MAP_H, MONTH_SECONDS, PLAYER, TERRAIN } from './defs.js';
import { idx, inBounds, isHuman, purseOf, rlvl, tileCost } from './core.js';
import { HOME, homeLevel, isHome } from './homes.js';
import { STREAM, pipes, streamed, WANTS_STREAM } from './running-water.js';

export const WATER = { well: 20, intake: 30, keep: 8, capacity: 100, discharge: 30, loss: 3 };
export const CONDUITS = new Set(['well', 'aqueduct', 'reservoir']);
export const WATER_NEED = {
  bathhouse: 4, garden: 2, chaikhana: 1, stables: 3, bakery: 1, mill: 1,
  wheatfarm: 4, datefarm: 3, teafarm: 4, goatfarm: 3, blacksmith: 1,
};
export const DEPOTS = new Set(['stockpile', 'granary', 'armoury', 'market', 'bazaar', 'keep']);
export const tankCapacity = b => WATER.capacity * (1 + .25 * ((b.stage || 1) - 1));
const N = MAP_W * MAP_H;
const clamp = x => Math.max(0, Math.min(1, x));

function around(b, visit) {
  for (let x = b.x; x < b.x + b.w; x++) {
    if (b.y > 0) visit(idx(x, b.y - 1));
    if (b.y + b.h < MAP_H) visit(idx(x, b.y + b.h));
  }
  for (let y = b.y; y < b.y + b.h; y++) {
    if (b.x > 0) visit(idx(b.x - 1, y));
    if (b.x + b.w < MAP_W) visit(idx(b.x + b.w, y));
  }
}

function roads(state, buildings, owner) {
  const seen = new Set(), queue = [], occ = state.map.occ;
  function link(i) {
    const b = state.buildings.get(occ[i]);
    if (b?.owner !== owner || seen.has(b.id)) return;
    if (!isRoad(b) && !b.bridge && b.type !== 'gatehouse' && b.type !== 'greatgate') return;
    seen.add(b.id); queue.push(b); b.lane = lane;
  }
  let lane = 0, i = 0; // one number for each network of joined paving
  for (const d of buildings) if (DEPOTS.has(d.type)) around(d, tile => {
    lane++; link(tile);
    for (; i < queue.length; i++) around(queue[i], link);
  });
  if (seen.size) state.roadOwners[owner] = true;
  for (const b of buildings) {
    b.road = seen.has(b.id);
    if (!b.road && !isRoad(b)) around(b, i => { if (seen.has(occ[i])) b.road = true; });
  }
}

// Does one unbroken stretch of paving touch both buildings?
export function pavedBetween(state, a, b) {
  const lanes = new Set(), occ = state.map.occ;
  const lane = i => { const r = state.buildings.get(occ[i]); return isRoad(r) && r.road && r.owner === a.owner ? r.lane : 0; };
  around(a, i => { const n = lane(i); if (n) lanes.add(n); });
  let joined = false;
  if (lanes.size) around(b, i => { if (lanes.has(lane(i))) joined = true; });
  return joined;
}
// Where the goods wagon stands: on the paving beside the building, up against its wall, in front if it can be.
export function wagonBay(state, b) {
  const occ = state.map.occ, cx = b.x + b.w / 2, front = b.y + b.h; let best = null, bd = 1e9;
  around(b, i => {
    const r = state.buildings.get(occ[i]); if (!isRoad(r) || !r.road || r.owner !== b.owner) return;
    const d = Math.abs(r.x + .5 - cx) + 2 * Math.abs(r.y - front);
    if (d < bd) { bd = d; best = r; }
  });
  if (!best) return null;
  const side = best.x < b.x ? 1 : best.x >= b.x + b.w ? -1 : 0, up = side ? 0 : best.y < b.y ? 1 : -1;
  return { x: best.x + .5 + side * .2, y: best.y + .5 + up * .2, tile: [best.x, best.y], dir: side ? Math.PI / 2 : 0 };
}
// Where a workplace without paving heaps its goods for the camels: on open ground against its wall, in front if it can be.
export function heapPlace(state, b) {
  const cx = b.x + b.w / 2, front = b.y + b.h; let best = -1, bd = 1e9;
  around(b, i => {
    const x = i % MAP_W, y = (i / MAP_W) | 0; if (state.map.occ[i] || !tileCost(state, x, y, b.owner)) return;
    const d = Math.abs(x + .5 - cx) + 2 * Math.abs(y - front);
    if (d < bd) { bd = d; best = i; }
  });
  if (best < 0) return null;
  const x = best % MAP_W, y = (best / MAP_W) | 0, side = x < b.x ? 1 : x >= b.x + b.w ? -1 : 0;
  return { x: x + .5, y: y + .5, tile: [x, y], dir: side ? Math.PI / 2 : 0, side: side || 0, up: side ? 0 : y < b.y ? 1 : -1 };
}

function district(state, buildings, owner, dt, imported, exported) {
  const list = buildings.filter(b => CONDUITS.has(b.type) || b.type === 'keep');
  const network = new Map(), groups = [], occ = state.map.occ;
  const bonus = 1 + .12 * rlvl(state, owner, 'hydraulics');
  for (const first of list) {
    if (network.has(first.id)) continue;
    const g = { id: groups.length, capacity: 0, need: 0, flow: 0, tanks: [], nodes: [first], live: false };
    groups.push(g); network.set(first.id, g);
    for (let i = 0; i < g.nodes.length; i++) {
      const b = g.nodes[i];
      b.head = 0;
      if (b.type === 'keep') { g.capacity += WATER.keep + imported; b.head = 74; }
      if (b.type === 'well') { g.capacity += WATER.well * bonus; b.head = 100; }
      if (b.type === 'reservoir') { b.stored ??= 0; g.tanks.push(b); }
      around(b, tile => {
        const n = state.buildings.get(occ[tile]);
        if (b.type !== 'keep' && (state.map.terrain[tile] === TERRAIN.WATER ||
            (n?.owner === owner && n.type === 'canal' && n.wet))) {
          b.head = 100;
          if (!g.intake) { g.capacity += WATER.intake * bonus; g.intake = true; }
        }
        if (!n || n.owner !== owner || network.has(n.id) || !CONDUITS.has(n.type) && n.type !== 'keep') return;
        network.set(n.id, g); g.nodes.push(n);
      });
    }
  }

  // Running water: from an oasis, or what a cistern still holds of it (running-water.js).
  const runs = streamed(state), stream = runs ? new Uint8Array(N) : null, streams = stream && new Int32Array(N);
  if (runs) for (const g of groups) {
    for (const b of g.tanks) b.oasis = b.stored > 0 && (g.intake || !!b.oasis);
    g.running = !!g.intake || g.tanks.some(b => b.oasis);
  }
  const field = new Uint8Array(N), area = new Int32Array(N);
  const city = isHuman(state, owner) ? purseOf(state, owner) : state.ais?.[owner];
  const population = (city?.pop?.idle ?? city?.idle ?? 0) + (city?.eco?.workers ?? city?.workers ?? 0);
  let beds = 0;
  for (const b of buildings) beds += housing(b);
  const report = { field, imported, exported, supply: 0, stored: 0, reserves: 0, demand: 0, served: 0, coverage: 1, domestic: 1, districts: 0, wells: 0 };
  for (const g of groups) {
    // Divert only the pledged well output. Incoming water arrives in the
    // receiving keep district and cannot be relayed as another export.
    const wells = g.nodes.filter(b => b.type === 'well').length;
    const diverted = Math.min(exported,wells*WATER.well*bonus);
    g.capacity-=diverted; exported-=diverted;
    g.live = g.capacity > 0;
    for (const b of g.nodes) if (b.type === 'well') report.wells++;
    const pumps = g.nodes.filter(b => b.head);
    for (const tank of g.tanks) {
      // The unpressurised supply flows into a tank by gravity. Only a
      // connected feed or stored water can provide a fresh pressure head.
      if (g.live || tank.stored > 0) { tank.head = 100; pumps.push(tank); }
    }
    const loss = Math.max(1, WATER.loss - rlvl(state, owner, 'hydraulics'));
    for (let i = 0; i < pumps.length; i++) {
      const b = pumps[i];
      around(b, tile => {
        const n = state.buildings.get(occ[tile]);
        if (!n || network.get(n.id) !== g || n.head >= b.head - loss) return;
        n.head = b.head - loss; pumps.push(n);
      });
    }
    for (const b of g.nodes) {
      if (!b.head) continue;
      const r = b.type === 'well' ? 8 : b.type === 'keep' ? 4 : b.type === 'aqueduct' ? 4 : 9;
      for (let y = Math.max(0, b.y - r); y < Math.min(MAP_H, b.y + b.h + r); y++) {
        for (let x = Math.max(0, b.x - r); x < Math.min(MAP_W, b.x + b.w + r); x++) {
          const dx = Math.max(0, b.x - x, x - b.x - b.w + 1), dy = Math.max(0, b.y - y, y - b.y - b.h + 1);
          const d = Math.sqrt(dx * dx + dy * dy); if (d > r) continue;
          const i = idx(x, y), p = Math.round(b.head * (1 - .63 * d / r));
          if (g.running && pipes(b) && p > stream[i]) { stream[i] = p; streams[i] = g.id + 1; }
          if (p <= field[i]) continue;
          field[i] = p; area[i] = g.id + 1;
        }
      }
    }
  }
  // Each consumer taps its strongest supply, then competes with the rest of
  // that district. A severed aqueduct cannot borrow capacity from a dry tile.
  let drinking = 0, drank = 0;
  const taps = [];
  for (const b of buildings) {
    const demand = housing(b) ? housing(b) * population / Math.max(1, beds) :
      (WATER_NEED[b.type] || 0) * (b.irrigated ? .25 : 1);
    let at = idx(b.x, b.y);
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      const i = idx(x, y); if (field[i] > field[at]) at = i;
    }
    const g = CONDUITS.has(b.type) ? network.get(b.id) : groups[area[at] - 1];
    if (g) g.need += demand;
    taps.push({ b, g, demand, head: CONDUITS.has(b.type) ? b.head : field[at] });
    report.demand += demand;
  }
  for (const g of groups) {
    let extra = (g.capacity - g.need) * dt / MONTH_SECONDS;
    for (const b of g.tanks) {
      const change = Math.max(-b.stored, -WATER.discharge * dt / MONTH_SECONDS,
        Math.min(extra, tankCapacity(b) - b.stored, 40 * dt / MONTH_SECONDS));
      b.stored = Math.min(tankCapacity(b), Math.max(0, b.stored + change));
      extra -= change;
      if (change < 0 && dt) g.capacity -= change * MONTH_SECONDS / dt;
      report.stored += b.stored; report.reserves += tankCapacity(b);
    }
    g.flow = g.need > 0 ? clamp(g.capacity / g.need) : g.live || g.tanks.some(b => b.stored) ? 1 : 0;
    report.supply += g.capacity;
    if (g.capacity > 0) report.districts++;
  }
  for (let i = 0; i < N; i++) if (area[i]) field[i] = Math.round(field[i] * groups[area[i] - 1].flow);
  if (runs) {
    for (let i = 0; i < N; i++) if (streams[i]) stream[i] = Math.round(stream[i] * groups[streams[i] - 1].flow);
    report.stream = stream;
  }
  for (const { b, demand, head, g } of taps) {
    b.pressure = Math.round(head * (g?.flow || 0));
    const service = Math.min(1, head / 45) * (g?.flow || 0);
    report.served += service * demand;
    if (housing(b)) { drinking += demand; drank += service * demand; }
    if (runs && (housing(b) || WANTS_STREAM.has(b.type) || CONDUITS.has(b.type))) b.running = CONDUITS.has(b.type) ? !!g?.running && b.pressure > 0 : reached(state, b, stream, network);
  }
  report.coverage = report.demand ? clamp(report.served / report.demand) : 1;
  report.domestic = drinking ? clamp(drank / drinking) : 1;
  return report;
}

function reached(state, b, stream, network) {
  if (b.type === 'bathhouse') { // the water has to come in: a channel or a cistern against the wall
    let joined = false;
    around(b, tile => { const o = state.buildings.get(state.map.occ[tile]), g = o?.owner === b.owner && pipes(o) && network.get(o.id); if (g?.running && o.head * g.flow >= STREAM.bath) joined = true; });
    return joined;
  }
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (stream[idx(x, y)] >= STREAM.least) return true;
  return false;
}
/** Would a building of this kind have running water here? For the hint while it is placed. */
export function streamAt(state, type, x, y, w, h, owner = PLAYER) {
  const stream = state.water?.[owner]?.stream; if (!stream) return false;
  let found = false;
  if (type === 'bathhouse') around({ x, y, w, h }, tile => { const o = state.buildings.get(state.map.occ[tile]); if (o?.owner === owner && pipes(o) && o.running) found = true; });
  else for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (inBounds(i, j) && stream[idx(i, j)] >= STREAM.least) found = true;
  return found;
}

export function updateWater(state, dt = 1) {
  state.water ||= [];
  if (state.waterRoads !== state.navVersion || !state.roadOwners) { state.waterRoads = -1; state.roadOwners = []; }
  const byOwner = state.lords.map(() => []);
  for (const b of state.buildings.values()) byOwner[b.owner].push(b);
  const imported = byOwner.map(()=>0), exported = byOwner.map(()=>0);
  for (const p of state.pacts || []) if (p.kind === 'water' && p.end > state.time) {
    const source = state.water[p.to], capacity = byOwner[p.to].filter(b=>b.type==='well').length*WATER.well;
    if (!source || !capacity) continue;
    const spare = source.supply + (source.exported||0) - (source.imported||0) - source.demand;
    const delivery = Math.min(10, Math.max(0, Math.min(spare,capacity)-exported[p.to]));
    imported[p.from]+=delivery; exported[p.to]+=delivery;
  }
  for (const lord of state.lords) {
    const owner = lord.owner, local = byOwner[owner];
    if (state.waterRoads !== state.navVersion) roads(state, local, owner);
    state.water[owner] = district(state, local, owner, dt, imported[owner], exported[owner]);
  }
  state.waterRoads = state.navVersion;
}
export function housing(b) {
  return (BUILDINGS[b.type]?.housing || 0) + (isHome(b) ? HOME.beds * (homeLevel(b) - 1) : 0);
}
export const waterFor = (state, owner = PLAYER) => state.water?.[owner];
export const pressureAt = (state, owner, x, y) => inBounds(x, y) ? waterFor(state, owner)?.field[idx(x, y)] || 0 : 0;
export function roadNear(state, x, y, w, h, owner = PLAYER) {
  let access = false;
  around({ x, y, w, h }, tile => {
    const b = state.buildings.get(state.map.occ[tile]);
    if (b?.owner === owner && b.road && (isRoad(b) || b.bridge || b.type === 'gatehouse' || b.type === 'greatgate')) access = true;
  });
  return access;
}
