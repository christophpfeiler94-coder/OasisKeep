// The people against the fire (state.roster 12). When one of a lord's buildings burns, the idle at the campfire and the workers
// nearby drop what they are doing, run to the well that brings them to the fire soonest, fill a bucket, run on and throw it, and
// go back for more until the fire is out. Then the workers return to their work with whatever they had in their arms.
// Nobody goes where enemy soldiers stand. Part of economy.js, which owns the peasants: u.st is 'douse' on this errand, u.step the
// part of it he is at, u.fire and u.well where he runs, u.at the tile he throws or draws from, u.pail 1 for an empty bucket in
// his hand and 2 for a full one, u.duty what he left.
import { hypot } from './dmath.js';
import { MAP_W, PLAYER } from './defs.js';
import { emit, idx, inBounds, isHuman, spawnUnit, tileCost } from './core.js';
import { components } from './planning.js';
import { FIRE, bucketed, gap, quench } from './realm.js';
import { campSafe, enemyNear, face, keepDoor, leave, setSt, spawnPoint, travel } from './economy.js';

const midX = b => b.x + b.w / 2, midY = b => b.y + b.h / 2;
const off = (x, y, b) => hypot(midX(b) - x, midY(b) - y);
// what a worker can be called away from; not from behind his wagon, nor from the camels
const FREE = new Set(['start', 'work', 'bring', 'haul', 'heap']);

// Which tiles of the map hang together for the people of one lord, drawn once a tick at most. It answers whether there is a way
// at all; looking for the way itself goes over the whole map when there is none, for every fire and every well.
const joined = new WeakMap();
function regions(state, own) {
  let r = joined.get(state);
  if (!r || r.time !== state.time || r.nav !== state.navVersion) joined.set(state, r = { time: state.time, nav: state.navVersion, of: [] });
  return r.of[own] ||= components(state, own, false);
}
// can people walk from the tile (x, y) to a tile that touches b?
function leads(state, own, x, y, b) {
  const map = regions(state, own), here = map[idx(x, y)];
  for (let j = b.y - 1; j <= b.y + b.h; j++) for (let i = b.x - 1; i <= b.x + b.w; i++) {
    if (i >= b.x && i < b.x + b.w && j >= b.y && j < b.y + b.h) continue;
    if (inBounds(i, j) && map[idx(i, j)] === here) return here > 0;
  }
  return false;
}

// The wells from which people can walk to b, the nearest few. Asked again when something was built or lost.
function wellsFor(state, own, b) {
  const f = b.fire;
  if (f.nav !== state.navVersion || !f.wells) {
    const near = [];
    for (const w of state.buildings.values()) if (w.type === 'well' && w.owner === own && gap(w, b) <= FIRE.reach) near.push(w);
    near.sort((p, q) => gap(p, b) - gap(q, b) || p.id - q.id);
    f.nav = state.navVersion; f.wells = [];
    for (const w of near.slice(0, 4)) {
      const from = standBy(state, own, w, midX(b), midY(b));
      if (from && leads(state, own, from[0], from[1], b)) f.wells.push(w.id);
    }
  }
  return f.wells;
}
// the well with the shortest way from where he is to the fire
function pickWell(state, own, x, y, b) {
  let best = 0, least = Infinity;
  for (const id of wellsFor(state, own, b)) {
    const w = state.buildings.get(id); if (!w) continue;
    const d = off(x, y, w) + off(midX(w), midY(w), b);
    if (d < least) { least = d; best = id; }
  }
  return best;
}
// A free tile beside b, near (x, y) and not where a neighbour already stands: so they surround the fire and the well.
function standBy(state, own, b, x, y, others = []) {
  let best = null, least = Infinity;
  for (let j = b.y - 1; j <= b.y + b.h; j++) for (let i = b.x - 1; i <= b.x + b.w; i++) {
    const beside = i >= b.x && i < b.x + b.w, facing = j >= b.y && j < b.y + b.h;
    if (beside && facing || !tileCost(state, i, j, own)) continue;
    let d = hypot(i + .5 - x, j + .5 - y) + (beside || facing ? 0 : .8);
    for (const o of others) if (o.at && o.at[0] === i && o.at[1] === j) d += 2.5;
    if (d < least) { least = d; best = [i, j]; }
  }
  return best;
}
const crewOf = (state, own, id) => { const out = []; for (const u of state.units.values()) if (u.st === 'douse' && u.owner === own && u.fire === id) out.push(u); return out; };
// how many are wanted at this fire: no more than there are buckets still to throw
const wanted = b => Math.min(FIRE.crew, Math.ceil(b.fire.left / FIRE.bucket));
const open = (state, own, b) => b.owner === own && b.fire && wellsFor(state, own, b).length > 0 && !enemyNear(state, midX(b), midY(b), FIRE.danger + Math.max(b.w, b.h) / 2);

function go(u, step) { u.step = step; u.t = 0; u.path = null; u.pathI = 0; u.arrived = false; u.fails = 0; u.at = null; }
function send(u, b) { setSt(u, 'douse'); u.fire = b.id; u.well = 0; u.pail = 0; u.wait = 0; go(u, 'well'); }

// Twice a second while anything burns: find people for the fires of one lord (the one economy.js is busy with).
export function muster(state, own) {
  if (!bucketed(state) || !state.burning) return;
  const human = isHuman(state, own), ai = human ? null : state.ais?.[own], town = human ? state.eco : ai;
  if (!town || town.bellAt > state.time) return;
  town.bellAt = state.time + .5;
  const fires = []; for (const b of state.buildings.values()) if (b.owner === own && b.fire && open(state, own, b)) fires.push({ b, crew: crewOf(state, own, b.id).length });
  fires.sort((p, q) => p.crew - q.crew || p.b.id - q.b.id);
  for (const { b, crew } of fires) for (let n = wanted(b) - crew; n > 0; n--) if (!call(state, own, b, ai)) break;
}
// One more for this fire: whoever is nearest. The idle go before those who have work, but the man whose own workplace burns is first.
function call(state, own, b, ai) {
  let best = null, least = Infinity;
  for (const u of state.units.values()) {
    if (u.kind !== 'peasant' || u.owner !== own || u.cart || u.fleeing) continue;
    const job = u.st !== 'home' && state.buildings.get(u.job);
    if (u.st !== 'home' && !(job && job.worker === u.id && job.type !== 'camelyard' && FREE.has(u.st))) continue;
    let d = off(u.x, u.y, b); if (d > FIRE.call) continue;
    d += job === b ? -FIRE.call : job ? 5 : 0;
    if (d < least && !enemyNear(state, u.x, u.y, FIRE.danger)) { least = d; best = u; }
  }
  const fire = ai ? null : state.campfire, idle = ai ? ai.idle >= 1 : state.pop.idle - state.eco.homing.size >= 1 && campSafe(state);
  if (idle) {
    const at = ai || !fire ? keepDoor(state) : [fire.x + .5, fire.y + .5];
    if (at && off(at[0], at[1], b) < Math.min(least, FIRE.far)) {
      const [x, y] = ai || !fire ? at : spawnPoint(state, b);
      const u = spawnUnit(state, 'peasant', own, x, y, { job: 0, st: 'home', t: 0, load: 0, wait: 0, arrived: false, tgt: 0, fails: 0 });
      if (ai) ai.idle--; else state.eco.homing.add(u.id); // still one of the idle; lost to the town if he is killed (economy.js staffing)
      send(u, b); return true;
    }
  }
  if (!best) return false;
  if (best.st !== 'home') { best.duty = { st: best.st, carrying: best.carrying || null, load: best.load || 0 }; best.carrying = null; best.load = 0; }
  send(best, b); return true;
}

// Back to what he was doing, or home. What he was making waits on his bench; only the time spent on the piece in hand is lost.
export function standDown(u) {
  const d = u.duty;
  delete u.duty; delete u.fire; delete u.well; delete u.step; delete u.at; u.pail = 0; u.wait = 0;
  if (!d) { setSt(u, 'home'); return; }
  u.carrying = d.carrying; u.load = d.load;
  setSt(u, d.st !== 'work' ? d.st : d.load > 0 ? 'bring' : 'start'); // a maker has his material on the bench: he goes back in to it
}
// The fire he ran for is out or gone: on to another that needs him, the bucket still in his hand.
function another(state, own, u) {
  let best = null, least = FIRE.call;
  if (state.burning) for (const b of state.buildings.values()) {
    if (b.owner !== own || !b.fire) continue;
    const d = off(u.x, u.y, b);
    if (d < least && open(state, own, b) && crewOf(state, own, b.id).length < wanted(b)) { least = d; best = b; }
  }
  if (!best) { standDown(u); return; }
  u.fire = best.id; u.well = 0; go(u, u.pail === 2 ? 'fire' : 'well');
}
// Run to a place beside b. True once he is there and faces it.
function reach(state, own, u, b, dt) {
  if (!u.at && !u.fails) {
    const others = []; for (const o of state.units.values()) if (o !== u && o.st === 'douse' && o.owner === own) others.push(o);
    u.at = standBy(state, own, b, u.x, u.y, others);
  }
  const r = u.at ? travel(state, u, dt, u.at[0], u.at[1]) : travel(state, u, dt, b.x, b.y, { building: b });
  if (r === -1) { u.at = null; u.wait = u.fails > 1 ? u.wait : 0; } // that tile is shut in: any side of the building will do
  if (r !== 1) return false;
  face(u, b); return true;
}
export function stepBucket(state, own, u, dt) {
  const b = state.buildings.get(u.fire);
  // the last bucket is thrown to the end, though the fire is out by then
  if (!b?.fire && u.step !== 'throw') { another(state, own, u); return; }
  if (!leave(u, dt)) return;
  if (!u.duty && (u.dangerT = (u.dangerT || 0) - dt) <= 0) { // a worker's fear is seen to in economy.js
    u.dangerT = .5; if (enemyNear(state, u.x, u.y, FIRE.danger)) { standDown(u); return; }
  }
  if (u.fails > 2) { standDown(u); return; }
  switch (u.step) {
    case 'well': {
      let w = state.buildings.get(u.well);
      if (!w) { u.well = pickWell(state, own, u.x, u.y, b); w = state.buildings.get(u.well); go(u, 'well'); if (!w) { standDown(u); return; } }
      if (reach(state, own, u, w, dt)) {
        u.step = 'fill'; u.t = 0;
        emit(state, { type: 'scoop', id: w.id, x: midX(w), y: midY(w), dir: u.dir });
      }
      return;
    }
    case 'fill':
      u.anim = 'fill'; u.t += dt;
      if (u.t >= FIRE.fill) { u.pail = 2; go(u, 'fire'); }
      return;
    case 'fire':
      if (reach(state, own, u, b, dt)) { u.step = 'throw'; u.t = 0; }
      return;
    default:
      u.anim = 'throw'; u.t += dt;
      if (u.pail === 2 && u.t >= FIRE.swing) {
        u.pail = 1;
        if (b) { emit(state, { type: 'splash', id: b.id, x: u.x, y: u.y, dir: u.dir }); quench(state, b); }
      }
      if (u.t >= FIRE.swing + .45) { u.well = 0; if (b?.fire) go(u, 'well'); else another(state, own, u); }
  }
}
