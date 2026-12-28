// Joining stockpiles: neighbours that fill a rectangle become one large yard with one store, one health bar and one wall round it.
// The yard is a stockpile like any other, only with a larger plot and b.cells, the number of single stockpiles in it: it holds that many
// times as much, and it can be taken apart again. From state.roster 7 on.
import { BUILDINGS, PLAYER, MAP_W } from './defs.js';
import { emit } from './core.js';
import { YARDS, putIn } from './stores.js';

export const JOIN = { most: 16, types: { stockpile: 1 } };
export const cellsOf = b => b?.cells || 1;
const no = reason => ({ ok: false, reason });
const stage = b => b.stage || 1;

// The rectangle these stores fill, or null when it has gaps or steps.
function plot(list) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, area = 0;
  for (const b of list) {
    x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); area += b.w * b.h;
  }
  return (x1 - x0) * (y1 - y0) === area ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

// May these buildings become one? { ok, reason, list, plot, cells }
export function joinInfo(state, ids, owner = PLAYER) {
  if (!(state.roster >= 7)) return no('Not known in this battle.');
  const list = [...new Set(ids)].map(id => state.buildings.get(id)).filter(b => b && b.owner === owner && JOIN.types[b.type]);
  if (list.length < 2) return no('Select two or more of your stockpiles.');
  const cells = list.reduce((n, b) => n + cellsOf(b), 0), at = plot(list), out = { ok: false, list, plot: at, cells };
  if (list.some(b => b.type !== list[0].type)) out.reason = 'Only stockpiles can be joined.';
  else if (list.some(b => b.fire)) out.reason = 'Put out the fire first.';
  else if (list.some(b => b.development)) out.reason = 'Wait until the building work is done.';
  else if (list.some(b => stage(b) !== stage(list[0]))) out.reason = 'They must be equally developed: bring them to the same level first.';
  else if (!at) out.reason = 'They must stand side by side and fill a rectangle.';
  else if (cells > JOIN.most) out.reason = `A yard has room for ${JOIN.most} stockpiles at most.`;
  else out.ok = true;
  return out;
}

export function join(state, ids, owner = PLAYER) {
  const info = joinInfo(state, ids, owner); if (!info.ok) return info;
  const list = info.list.sort((a, b) => a.id - b.id), [yard, ...rest] = list;
  const sum = f => list.reduce((n, b) => n + f(b), 0), hp = sum(b => b.hp), maxHp = sum(b => b.maxHp);
  for (const b of rest) {
    for (const good in b.goods) putIn(yard, good, b.goods[good]);
    state.buildings.delete(b.id); state.developing?.delete(b.id);
    for (const u of state.units.values()) { // whoever was on the way to it goes to the yard instead
      if (u.tgt === b.id) { u.tgt = yard.id; u.path = null; u.arrived = false; }
      if (u.ob === b.id) { u.ob = yard.id; u.path = null; }
    }
  }
  Object.assign(yard, info.plot, { cells: info.cells, hp, maxHp });
  if (rest.some(b => b.mend) && !yard.mend) yard.mend = rest.find(b => b.mend).mend;
  claim(state, yard);
  emit(state, { type: 'build', owner, id: yard.id, x: yard.x + yard.w / 2, y: yard.y + yard.h / 2 });
  return { ok: true, id: yard.id };
}

// One yard back into single stockpiles, the goods and the damage shared out evenly. place(x, y) makes a building there.
export function split(state, b, place, owner = PLAYER) {
  if (!b || b.owner !== owner || !JOIN.types[b.type] || cellsOf(b) < 2) return no('This stockpile stands alone.');
  if (b.fire) return no('Put out the fire first.');
  if (b.development) return no('Wait until the building work is done.');
  const def = BUILDINGS[b.type], n = b.cells, spots = [], goods = b.goods || {}, hp = b.hp / n, maxHp = b.maxHp / n;
  for (let y = b.y; y < b.y + b.h; y += def.h) for (let x = b.x; x < b.x + b.w; x += def.w) spots.push([x, y]);
  for (let ty = b.y; ty < b.y + b.h; ty++) for (let tx = b.x; tx < b.x + b.w; tx++) state.map.occ[ty * MAP_W + tx] = 0;
  const ids = [b.id];
  delete b.cells; b.goods = {}; Object.assign(b, { x: spots[0][0], y: spots[0][1], w: def.w, h: def.h, hp, maxHp });
  claim(state, b);
  for (const [x, y] of spots.slice(1)) {
    const c = place(x, y); if (!c) continue;
    Object.assign(c, { hp, maxHp, raisedAt: b.raisedAt, goods: {} }); if (b.stage) c.stage = b.stage; if (b.road) c.road = b.road;
    ids.push(c.id);
  }
  for (const good in goods) for (const id of ids) putIn(state.buildings.get(id), good, goods[good] / ids.length);
  for (const u of state.units.values()) if (u.tgt === b.id) { u.path = null; u.arrived = false; u.tgt = 0; } // to whichever is nearest now
  state.navVersion++;
  emit(state, { type: 'build', owner, id: b.id, x: b.x + 1, y: b.y + 1 });
  return { ok: true, ids };
}

function claim(state, b) {
  for (let ty = b.y; ty < b.y + b.h; ty++) for (let tx = b.x; tx < b.x + b.w; tx++) state.map.occ[ty * MAP_W + tx] = b.id;
  state.navVersion++;
}

// The largest rectangle this stockpile can form with its neighbours: the ids, or null. It grows side by side, trying every order.
// all: also with those that can't join yet (another level, a fire, building work), to say what is in the way (joinInfo).
export function neighbours(state, b, owner = PLAYER, all = false) {
  if (!b || b.owner !== owner || !JOIN.types[b.type]) return null;
  const mine = [...state.buildings.values()].filter(c => c.owner === owner && c.type === b.type && (all || stage(c) === stage(b) && !c.fire && !c.development));
  if (mine.length < 2) return null;
  let best = null, most = 0;
  const xs = [...new Set(mine.flatMap(c => [c.x, c.x + c.w]))].sort((p, q) => p - q), ys = [...new Set(mine.flatMap(c => [c.y, c.y + c.h]))].sort((p, q) => p - q);
  const def = BUILDINGS[b.type], one = def.w * def.h;
  for (const x0 of xs) if (x0 <= b.x) for (const y0 of ys) if (y0 <= b.y) for (const x1 of xs) if (x1 >= b.x + b.w) for (const y1 of ys) if (y1 >= b.y + b.h) {
    const area = (x1 - x0) * (y1 - y0); if (area <= most || area / one > JOIN.most) continue;
    let got = 0; const ids = [];
    for (const c of mine) if (c.x >= x0 && c.y >= y0 && c.x + c.w <= x1 && c.y + c.h <= y1) { got += c.w * c.h; ids.push(c.id); }
    if (got === area && ids.length > 1) { best = ids; most = area; }
  }
  return best;
}
export const canJoin = type => !!JOIN.types[type] && !!YARDS[type];
