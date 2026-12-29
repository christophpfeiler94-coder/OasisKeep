// Marble lies hidden under the dunes. A Dune Excavator sends out Dune Prospectors: each surveys the sand cell by cell round the post
// he is given, and when he comes upon a deposit he digs until the rock lies bare. From then on it is ground like any other outcrop,
// for whoever builds a Marble Quarry on it first.
//
// layMarble() hides the deposits once, when a battle is made or when a save from before them is opened (save.js). It reads the map, the
// dunes, the keeps and the seed, and draws nothing from it, so every player's machine finds the same places and a battle in which
// nobody digs runs as it did before there was marble. state.marble:
//   sites  [{ x, y, dug, seen, open }], the 3x3 tiles from (x, y) on. dug: 0..1 · seen: a bit for each lord who knows of it
//   seen   per lord a Uint8Array: which cells of CELL x CELL tiles his men have surveyed
// state.map.marble marks the tiles of the deposits that lie open (absent until the first one does).
import { MAP_W as W, MAP_H as H, TERRAIN, UNITS, BUILDINGS, PLAYER } from './defs.js';
import { idx, evictUnits, isHuman } from './core.js';
import { declined } from './config.js';
import { duneBody, duneTables } from './dunes.js';
import { RELIC, buried, comeUpon, learned, unearth } from './relics.js';

export const DIG = {
  size: 3,          // a deposit is size x size tiles
  each: 2, more: 2, // deposits near every lord, and further ones anywhere
  ring: 8,          // a lord's own lie at most this much further out than the nearest one could
  apart: 10,        // tiles between two deposits
  cell: 4,          // side of a surveyed cell
  survey: 9,        // seconds a man takes for one cell
  time: 60,         // seconds one man takes to lay a deposit bare
  crew: 3,          // men who can dig at one deposit
  reach: 40,        // tiles from his post he searches by himself
  men: 3,           // prospectors a Dune Excavator has room for
};
const S = DIG.size, C = DIG.cell, CW = Math.ceil(W / C), CH = Math.ceil(H / C);
export const marbled = (state) => !!state.marble;

// ---------- what it is for: the third level ----------
// Since state.roster 15 nothing rises from the second level to the third without marble, and no keep becomes the Ark Citadel. Recordings
// from before play on without; a save from before learns it when it is opened (openFacing, save.js). Missions without a Dune Excavator
// don't ask for it, nor do the rival lords of a campaign, whose towns are measured on the old prices. Other rivals buy theirs (steward.js).
export const NO_MARBLE = 'Not enough marble. Find it with a Dune Excavator or buy it at a market.';
export const faced = (state) => state.roster >= 15 || !!state.facing;
export const openFacing = (state) => { state.facing = true; };
export const asksMarble = (state, owner = PLAYER) => faced(state) && !declined('buildings', 'excavator') && !declined('buildings', 'marblequarry')
  && (isHuman(state, owner) ? !state.allow || state.allow.has('excavator') && state.allow.has('marblequarry') : !state.mission);
export const lacksMarble = (res, cost) => (cost.marble || 0) > (res.marble || 0);
export function arkCost(state, owner = PLAYER) {
  const cost = { ...BUILDINGS.ark.cost }; if (!asksMarble(state, owner)) delete cost.marble;
  return cost;
}

// the land that hangs together with the lords' own: nobody could walk to a dune behind the rocks
export function reachable(state) {
  const { map } = state, land = new Uint8Array(W * H), queue = [idx(state.lords[0].x, state.lords[0].y)]; land[queue[0]] = 1;
  const enter = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = idx(x, y), t = map.terrain[i]; if (!land[i] && t !== TERRAIN.ROCK && t !== TERRAIN.WATER) { land[i] = 1; queue.push(i); } };
  for (let k = 0; k < queue.length; k++) { const x = queue[k] % W, y = Math.floor(queue[k] / W); enter(x + 1, y); enter(x - 1, y); enter(x, y + 1); enter(x, y - 1); }
  return land;
}
// (n, k) => a number below n that depends on nothing but the dunes and the seed; salt sets one use of it apart from another
export const dice = (state, salt = 0) => (n, k) => {
  let h = state.map.dune.key ^ state.seed ^ Math.imul(k + 1 + salt, 0x9e3779b1); h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) % n;
};
export function layMarble(state) {
  const { map } = state, sites = [];
  state.marble = { sites, seen: {} };
  if (!map.dune) return sites;
  const land = reachable(state), roll = dice(state);
  // Deep sand all over, and open ground all round, so that no way is ever closed by what comes to light.
  const fits = (x, y) => {
    for (let b = y - 1; b <= y + S; b++) for (let a = x - 1; a <= x + S; a++) {
      const i = idx(a, b), t = map.terrain[i], core = a >= x && a < x + S && b >= y && b < y + S;
      if (t === TERRAIN.ROCK || t === TERRAIN.WATER || core && (t !== TERRAIN.SAND || map.occ[i] || !duneBody(map, i))) return false;
    }
    return true;
  };
  const spots = [];
  for (let y = 4; y < H - 4 - S; y++) for (let x = 4; x < W - 4 - S; x++) if (land[idx(x, y)] && fits(x, y)) spots.push([x, y]);
  const free = ([x, y]) => sites.every((s) => Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) >= DIG.apart);
  const hide = (list, k) => { if (list.length) { const [x, y] = list[roll(list.length, k)]; sites.push({ x, y, dug: 0, seen: 0, open: false }); } };
  let k = 0;
  for (let n = 0; n < DIG.each; n++) for (const l of state.lords) {
    const far = ([x, y]) => Math.sqrt((x - l.x) * (x - l.x) + (y - l.y) * (y - l.y)), list = spots.filter(free);
    let least = Infinity; for (const s of list) least = Math.min(least, far(s));
    hide(list.filter((s) => far(s) <= least + DIG.ring), k++);
  }
  for (let n = 0; n < DIG.more; n++) hide(spots.filter(free), k++);
  return sites;
}

// ---------- the prospector's day (military.js calls it while he holds his post) ----------
const seenBy = (state, o) => (state.marble.seen[o] ||= new Uint8Array(CW * CH));
// the deepest sand of a cell is where he surveys it; null: no dune here
function cellSpot(map, c) {
  const x0 = c % CW * C, y0 = Math.floor(c / CW) * C; let best = -1, top = 0;
  for (let y = y0; y < Math.min(H, y0 + C); y++) for (let x = x0; x < Math.min(W, x0 + C); x++) {
    const i = idx(x, y); if (duneBody(map, i) && !map.occ[i] && map.dune.h[i] > top) { top = map.dune.h[i]; best = i; }
  }
  return best < 0 ? null : [best % W + .5, Math.floor(best / W) + .5];
}
const away = (ax, ay, bx, by) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
function choose(state, u) {
  const { sites } = state.marble, bit = 1 << u.owner, crew = new Map(), relics = new Map(), taken = new Set();
  for (const o of state.units.values()) if (o !== u && o.owner === u.owner && UNITS[o.kind].prospect) { if (o.ps) crew.set(o.ps, (crew.get(o.ps) || 0) + 1); if (o.pr) relics.set(o.pr, (relics.get(o.pr) || 0) + 1); if (o.pc) taken.add(o.pc); }
  let best = 0, bd = DIG.reach;
  if (learned(state, u.owner)) state.relics.sites.forEach((s, i) => { const d = away(u.hx, u.hy, s.x + .5, s.y + .5); if (buried(s) && s.seen & bit && (relics.get(i + 1) || 0) < RELIC.crew && d <= bd) { bd = d; best = i + 1; } });
  if (best) { u.pr = best; return true; } // an artifact comes before everything else
  sites.forEach((s, i) => { const d = away(u.hx, u.hy, s.x + S / 2, s.y + S / 2); if (!s.open && s.seen & bit && (crew.get(i + 1) || 0) < DIG.crew && d <= bd) { bd = d; best = i + 1; } });
  if (best) { u.ps = best; return true; }
  const seen = seenBy(state, u.owner), r = Math.ceil(DIG.reach / C), cx = Math.floor(u.hx / C), cy = Math.floor(u.hy / C);
  bd = Infinity;
  for (let y = Math.max(0, cy - r); y <= Math.min(CH - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(CW - 1, cx + r); x++) {
    const c = y * CW + x; if (seen[c] || taken.has(c + 1)) continue;
    const mx = (x + .5) * C, my = (y + .5) * C, post = away(u.hx, u.hy, mx, my); if (post > DIG.reach) continue;
    const d = away(u.x, u.y, mx, my) + post; if (d >= bd) continue;
    if (!cellSpot(state.map, c)) { seen[c] = 1; continue; }
    bd = d; best = c + 1;
  }
  u.pc = best; return !!best;
}
// What he does for the next dt seconds: null (nothing left to do near his post), { x, y, go: true } while he has to walk there, or
// { x, y, found | open } while he works. `found`: he has just come upon a deposit; `open`: it has just been laid bare. An artifact
// (relics.js) gives { relic: its number, found | open }, and `mine` when it belongs to his lord from then on.
export function prospect(state, u, dt) {
  if (!marbled(state)) return null;
  const { sites } = state.marble; let s = u.ps ? sites[u.ps - 1] : null;
  if (s && s.open) { u.ps = 0; s = null; }
  let r = u.pr ? state.relics.sites[u.pr - 1] : null;
  if (r && !buried(r)) { u.pr = 0; r = null; }
  if (!s && !r && !u.pc) {
    u.pw = (u.pw || 0) - dt; if (u.pw > 0) return null; u.pw = 1.5;
    if (!choose(state, u)) { const first = !u.pn; u.pn = 1; return first ? { idle: true } : null; }
    u.pn = 0; u.pt = 0; s = u.ps ? sites[u.ps - 1] : null; r = u.pr ? state.relics.sites[u.pr - 1] : null;
  }
  if (r) { // they stand round it, so that none of them stands on it
    const a = u.id % RELIC.crew, x = r.x + .5 + [-.62, .62, 0][a], y = r.y + .5 + [-.3, -.3, -.7][a];
    if (away(u.x, u.y, x, y) > .5) return { x, y, go: true, key: 9200000 + u.pr * 4 + a };
    r.dug = Math.min(1, r.dug + dt / RELIC.time); if (r.dug < 1) return { x, y };
    const i = u.pr - 1; u.pr = 0; return { x: r.x + .5, y: r.y + .5, relic: i + 1, open: true, mine: unearth(state, u.owner, i) };
  }
  if (s) {
    const a = u.id % DIG.crew, x = s.x + [1.5, .6, 2.4][a], y = s.y + [1.5, 2.2, .8][a];
    if (away(u.x, u.y, x, y) > .6) return { x, y, go: true, key: 9000000 + u.ps * 4 + a };
    s.dug = Math.min(1, s.dug + dt / DIG.time);
    if (s.dug >= 1) { expose(state, s); return { x: s.x + S / 2, y: s.y + S / 2, open: true }; }
    return { x, y };
  }
  const at = cellSpot(state.map, u.pc - 1), seen = seenBy(state, u.owner);
  if (!at || seen[u.pc - 1]) { seen[u.pc - 1] = 1; u.pc = 0; u.pw = 0; return { x: u.x, y: u.y }; }
  if (away(u.x, u.y, at[0], at[1]) > .6) return { x: at[0], y: at[1], go: true, key: 9100000 + u.pc };
  u.pt = (u.pt || 0) + dt;
  if (u.pt < DIG.survey) return { x: at[0], y: at[1] };
  const c = u.pc - 1, cx = c % CW * C, cy = Math.floor(c / CW) * C; let found = false;
  seen[c] = 1; u.pc = 0; u.pt = 0; u.pw = 0;
  sites.forEach((q, i) => {
    if (q.open || q.x >= cx + C || q.x + S <= cx || q.y >= cy + C || q.y + S <= cy) return;
    if (!(q.seen & 1 << u.owner)) found = true;
    q.seen |= 1 << u.owner; u.ps = i + 1;
  });
  const had = state.relics?.held[u.owner], relic = comeUpon(state, u.owner, cx, cy, C); if (relic) u.pr = relic;
  if (state.relics && had !== state.relics.held[u.owner]) return { x: at[0], y: at[1], found, relic: state.relics.sites.findIndex((q) => q.gone && q.kind === state.relics.held[u.owner]) + 1, open: true, mine: true };
  return relic ? { x: at[0], y: at[1], found, relic } : { x: at[0], y: at[1], found };
}
// he cannot get there: that cell or deposit is left alone
export function giveUp(state, u) {
  if (u.pr) { state.relics.sites[u.pr - 1].seen &= ~(1 << u.owner); u.pr = 0; } else if (u.ps) { state.marble.sites[u.ps - 1].seen &= ~(1 << u.owner); u.ps = 0; } else if (u.pc) seenBy(state, u.owner)[u.pc - 1] = 1;
  u.pc = 0; u.pw = 1;
}
// What there is to dig where a player points: { ok, site | relic | cell, x, y, tiles } or { ok: false, reason, tiles }. x, y: the post his men
// take there. The UI asks it while the player aims; it says nothing of a deposit his men have not come upon.
export function digPlan(state, owner, x, y) {
  const NO = (reason, tiles = []) => ({ ok: false, reason, tiles });
  if (!marbled(state)) return NO('There is no marble in this land');
  x = Math.floor(x); y = Math.floor(y); if (!(x >= 0 && y >= 0 && x < W && y < H)) return NO('Choose a dune');
  const block = (x0, y0, n, keep) => { const out = []; for (let b = y0; b < Math.min(H, y0 + n); b++) for (let a = x0; a < Math.min(W, x0 + n); a++) if (!keep || keep(idx(a, b))) out.push([a, b]); return out; };
  const { sites } = state.marble, at = sites.findIndex((s) => (s.open || s.seen & 1 << owner) && x >= s.x && x < s.x + S && y >= s.y && y < s.y + S), s = sites[at];
  if (s) return s.open ? NO('This marble lies bare already: build a Marble Quarry on it') : { ok: true, site: at + 1, x: s.x + 1.5, y: s.y + S + .5, tiles: block(s.x, s.y, S) };
  const r = learned(state, owner) ? state.relics.sites.findIndex((q) => !q.gone && q.seen & 1 << owner && Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) <= 1) : -1, q = state.relics?.sites[r];
  if (q) return q.open ? NO('This artifact is dug out already: select a Dune Excavator to take it', [[q.x, q.y]]) : { ok: true, relic: r + 1, x: q.x + .5, y: q.y + 1.5, tiles: [[q.x, q.y]] };
  const cell = Math.floor(y / C) * CW + Math.floor(x / C), spot = cellSpot(state.map, cell);
  if (!spot) return NO('There is no dune here to dig in');
  const tiles = block(cell % CW * C, Math.floor(cell / CW) * C, C, (i) => duneBody(state.map, i) && !state.map.occ[i]);
  return seenBy(state, owner)[cell] ? NO('Your men have searched this sand already', tiles) : { ok: true, cell: cell + 1, x: spot[0], y: spot[1], tiles };
}
// the middle of every patch round (x, y) that his men have searched
export function searched(state, owner, x, y, r = 5) {
  const out = []; if (!marbled(state)) return out;
  const seen = seenBy(state, owner), cx = Math.floor(x / C), cy = Math.floor(y / C);
  for (let b = Math.max(0, cy - r); b <= Math.min(CH - 1, cy + r); b++) for (let a = Math.max(0, cx - r); a <= Math.min(CW - 1, cx + r); a++) if (seen[b * CW + a] && cellSpot(state.map, b * CW + a)) out.push([(a + .5) * C, (b + .5) * C]);
  return out;
}
// Men sent to dig at a plan (military.js orderDig), the nearest first: he takes the very spot, up to DIG.crew of them a deposit, the
// others the nearest sand round it that nobody has searched. After that each goes on by himself round his new post.
export function sendDiggers(state, men, plan) {
  const owner = men[0].owner, seen = seenBy(state, owner), going = new Set(men), taken = new Set(); let crew = 0;
  for (const o of state.units.values()) if (!going.has(o) && o.owner === owner && UNITS[o.kind].prospect) { if (plan.site && o.ps === plan.site || plan.relic && o.pr === plan.relic) crew++; if (o.pc) taken.add(o.pc); }
  const next = () => {
    let best = 0, bd = DIG.reach;
    for (let c = 0; c < CW * CH; c++) {
      if (seen[c] || taken.has(c + 1)) continue;
      const d = away((c % CW + .5) * C, (Math.floor(c / CW) + .5) * C, plan.x, plan.y); if (d < bd && cellSpot(state.map, c)) { bd = d; best = c + 1; }
    }
    return best;
  };
  men.map((u) => [away(u.x, u.y, plan.x, plan.y), u]).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).forEach(([, u], i) => {
    dropWork(u); u.hx = plan.x; u.hy = plan.y;
    if (plan.site && crew < DIG.crew) { crew++; u.ps = plan.site; return; }
    if (plan.relic && crew < RELIC.crew) { crew++; u.pr = plan.relic; return; }
    u.pc = plan.cell && !i ? plan.cell : next(); if (u.pc) taken.add(u.pc);
  });
}
// A lord who has learned to look for artifacts has sand searched before that searched again.
export function searchAnew(state, owner) { if (marbled(state)) delete state.marble.seen[owner]; }
// new orders: what he had in hand is left where it is
export function dropWork(u) { u.pc = 0; u.ps = 0; if (u.pr) u.pr = 0; u.pt = 0; u.pn = 0; u.pw = 0; }

// The sand is gone and white rock stands in its place; the dunes round it are measured again.
export function expose(state, s) {
  const { map } = state; map.marble ||= new Uint8Array(W * H); s.open = true; s.dug = 1;
  for (let y = s.y; y < s.y + S; y++) for (let x = s.x; x < s.x + S; x++) {
    const i = idx(x, y); if (map.occ[i]) continue;
    map.terrain[i] = TERRAIN.ROCK; map.trees[i] = 0; map.marble[i] = 1;
  }
  if (map.dune) map.dune = duneTables(map, map.dune);
  state.mapVersion++; state.navVersion++;
  evictUnits(state, { x: s.x, y: s.y, w: S, h: S });
}
export const prospectorsOf = (state, owner) => { let n = 0; for (const u of state.units.values()) if (u.owner === owner && UNITS[u.kind].prospect && u.hp > 0) n++; return n; };
// for a loaded save
export function validMarble(state) {
  const m = state.marble, t = state.map.marble, tile = (v) => Number.isInteger(v) && v >= 0;
  if (t !== undefined && !(t instanceof Uint8Array && t.length === W * H)) return false;
  return m === undefined || !!m && Array.isArray(m.sites) && m.sites.length <= 64 && m.sites.every((s) => s && tile(s.x) && tile(s.y) && s.x + S <= W && s.y + S <= H && s.dug >= 0 && s.dug <= 1 && tile(s.seen)) &&
    !!m.seen && Object.values(m.seen).every((a) => a instanceof Uint8Array && a.length === CW * CH);
}
