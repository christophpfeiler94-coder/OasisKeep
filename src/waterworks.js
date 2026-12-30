// Which way the water of the aqueducts runs, and how each of them takes it up and hands it on. Nothing here changes the rules (water.js):
// it reads the same neighbours and says what a hydraulic engineer would have built there.
//   wheel  a water wheel lifts from the oasis or an own canal, one for every stretch that lies along the water
//   lift   a chain of pots lifts from a well, or out of a cistern that feeds the line
//   inlet  the channel runs over the rim of a cistern and pours into it
//   gate   the channel meets the wall of the keep
//   bath   the channel goes in over the wall of a bathhouse, once for each bathhouse (bathFeeds)
//   tap    a fed line that ends in the open pours into a basin for the neighbourhood
// Where a street runs beneath (b.paved) no pier may stand in it, so `over` says what carries the channel there:
//   arch   one wide arch from pier to pier over a single lane, two over a street of two lanes with a pier between them
//   crown  four legs at the corners of the tile and two ribs that cross above the way: along a street, at bends, over wide ones
import { MAP_W, MAP_H, TERRAIN } from './defs.js';
import { CONDUITS } from './water.js';
import { pipes, streamed } from './running-water.js';

export const SIDES = [[1, 0], [0, -1], [-1, 0], [0, 1]]; // turned by a quarter each, as render-civic.js counts them
const inside = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
const joins = o => CONDUITS.has(o.type) || o.type === 'keep';

function* rim(b) {
  for (let x = b.x; x < b.x + b.w; x++) { yield [x, b.y - 1]; yield [x, b.y + b.h]; }
  for (let y = b.y; y < b.y + b.h; y++) { yield [b.x - 1, y]; yield [b.x + b.w, y]; }
}

// Where the water goes into each bathhouse: one place, however much of a line runs along it. An aqueduct comes before a cistern, one that
// carries water before a dry one, and one that meets the wall head on before one that passes by.
// id of the bathhouse -> { o: the aqueduct or cistern, side: from it toward the bath, x, y: the bath's tile there, flowing }
export function bathFeeds(state) {
  const { occ } = state.map, feeds = new Map(), wet = o => streamed(state) ? !!o.running : o.pressure > 0;
  for (const b of state.buildings.values()) if (b.type === 'bathhouse') {
    let best = null, most = -1;
    for (const [x, y] of rim(b)) {
      const o = inside(x, y) ? state.buildings.get(occ[y * MAP_W + x]) : null; if (!pipes(o) || o.owner !== b.owner) continue;
      const side = SIDES.findIndex(([dx, dy]) => x + dx >= b.x && x + dx < b.x + b.w && y + dy >= b.y && y + dy < b.y + b.h), [dx, dy] = SIDES[side];
      const behind = inside(x - dx, y - dy) && state.buildings.get(occ[(y - dy) * MAP_W + x - dx]), head = o.type === 'aqueduct' && behind && behind.owner === b.owner && joins(behind);
      const score = (wet(o) ? 4 : 0) + (o.type === 'aqueduct' ? 2 : 0) + (head ? 1 : 0);
      if (score > most) { most = score; best = { b, o, side, x: x + dx, y: y + dy, flowing: wet(o) }; }
    }
    if (best) feeds.set(b.id, best);
  }
  return feeds;
}

// id of every aqueduct -> { links: [{ side, kind, flow }], flowing }. flow: 1 away from this pier, -1 toward it, 0 still.
export function layWater(state) {
  const { occ, terrain } = state.map, at = (x, y) => inside(x, y) ? state.buildings.get(occ[y * MAP_W + x]) : null;
  const plan = new Map(), nets = new Map();
  // 2 where water can be drawn, 1 where a dug canal waits for it, 0 where neither is
  const water = (x, y, owner) => {
    if (!inside(x, y)) return 0;
    const o = at(x, y);
    if (o) return o.type === 'canal' && o.owner === owner && o.dug >= 1 && !o.bridge ? o.wet ? 2 : 1 : 0;
    return terrain[y * MAP_W + x] === TERRAIN.WATER ? 2 : 0;
  };
  const mine = (b, x, y) => { const o = at(x, y); return o && o !== b && o.owner === b.owner && joins(o) ? o : null; };

  for (const b of state.buildings.values()) if (b.type === 'aqueduct') {
    const links = [], shores = [];
    SIDES.forEach(([dx, dy], side) => {
      const o = mine(b, b.x + dx, b.y + dy);
      if (o) links.push({ side, o, kind: o.type === 'aqueduct' ? 'span' : o.type === 'keep' ? 'gate' : o.type === 'well' ? 'lift' : 'inlet', flow: 0 });
      else { const wet = water(b.x + dx, b.y + dy, b.owner); if (wet) shores.push({ side, wet }); }
    });
    plan.set(b.id, { b, links, shores, flowing: b.pressure > 0 });
  }
  for (const { b, o, side, flowing } of bathFeeds(state).values()) plan.get(o.id)?.links.push({ side, o: b, kind: 'bath', flow: flowing ? 1 : 0 });
  // One wheel for each stretch along the water: where the line meets it head on, else at its end.
  const seen = new Set();
  for (const first of plan.values()) {
    if (!first.shores.length || seen.has(first)) continue;
    const run = [first]; seen.add(first); let best = null, most = -1;
    for (const p of run) {
      for (const { o, kind } of p.links) { const n = kind === 'span' && plan.get(o.id); if (n && n.shores.length && !seen.has(n)) { seen.add(n); run.push(n); } }
      for (const { side, wet } of p.shores) {
        const score = wet * 8 + (p.links.some(l => l.side === (side + 2) % 4) ? 4 : 0) + (p.links.length < 2 ? 2 : 0);
        if (score > most) { most = score; best = [p, side, wet]; }
      }
    }
    const [p, side, wet] = best; p.links.push({ side, kind: 'wheel', flow: wet > 1 ? -1 : 0 }); p.drawn = wet > 1;
  }
  // How many buildings the water has passed on its way, along each network of joined ones.
  for (const { b: start } of plan.values()) {
    if (nets.has(start.id)) continue;
    const net = [start], far = new Map(); nets.set(start.id, far);
    const near = b => { const out = new Set(); for (const [x, y] of rim(b)) { const o = mine(b, x, y); if (o) out.add(o); } return out; };
    for (const b of net) for (const o of near(b)) if (!nets.has(o.id)) { nets.set(o.id, far); net.push(o); }
    const touches = b => { for (const [x, y] of rim(b)) if (water(x, y, b.owner) > 1) return true; return false; };
    let springs = net.filter(b => b.type === 'well' || plan.get(b.id)?.drawn || b.type === 'reservoir' && touches(b));
    if (!springs.length) springs = net.filter(b => b.type === 'keep');
    if (!springs.length) springs = net.filter(b => b.stored > 0);
    for (const b of springs) far.set(b.id, 0);
    for (const b of springs) for (const o of near(b)) if (!far.has(o.id)) { far.set(o.id, far.get(b.id) + 1); springs.push(o); }
  }
  for (const p of plan.values()) {
    const far = nets.get(p.b.id), own = far.get(p.b.id);
    for (const l of p.links) if (l.o) {
      const other = far.get(l.o.id);
      if (l.kind === 'lift') { l.flow = -1; continue; }
      if (own === undefined || other === undefined) continue;
      l.flow = Math.sign(other - own);
      if (l.kind === 'inlet') { if (l.flow < 0) l.kind = 'lift'; else l.flow = 1; }   // between two feeds a cistern takes from both
    }
    if (p.links.length === 1 && own !== undefined && !p.b.paved) p.links.push({ side: (p.links[0].side + 2) % 4, kind: 'tap', flow: p.flowing ? 1 : 0 });
  }
  for (const p of plan.values()) p.over = p.b.paved ? { kind: 'crown' } : null;
  // Across a street of one or two lanes the piers on both sides carry the channel.
  for (const p of plan.values()) if (!p.b.paved) for (const side of [0, 3]) {
    const lanes = []; let q = next(plan, p, side);
    while (q?.b.paved && lanes.length < 3 && q.links.length === 2 && next(plan, q, side)) { lanes.push(q); q = next(plan, q, side); }
    if (lanes.length && lanes.length < 3 && !q.b.paved) lanes.forEach((l, i) => { l.over = { kind: 'arch', side, lanes: lanes.length, first: !i }; });
  }
  return plan;
}
// The aqueduct that goes on from this one toward a side.
const next = (plan, p, side) => { const l = p.links.find(l => l.side === side && l.kind === 'span'); return l && plan.get(l.o.id); };
// The way the water takes across the middle of a pier: a side, or -1 where streams meet or none runs.
export function course({ links, flowing }) {
  if (!flowing) return -1;
  const out = links.filter(l => l.flow > 0), come = links.filter(l => l.flow < 0);
  return out.length === 1 ? out[0].side : come.length === 1 ? (come[0].side + 2) % 4 : -1;
}
