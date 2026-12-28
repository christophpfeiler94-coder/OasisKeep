// Those who help the player while he fells palms by hand (woodcraft.js). At first he carries every log to the stockpile himself. Then
// two of his people come: woodcutters with a hut nearby, or idle men from the campfire. They fell beside him and carry. Last come two
// camels, which take over all the carrying. When he goes back up, whoever is about brings in what still lies there and goes home.
// u.aid: this man helps (what he is about is in u.st). c.train: the camels, moved like the pack camels of the animal trainer.
import { atan2, hypot } from './dmath.js';
import { PLAYER, TERRAIN, MAP_W } from './defs.js';
import { setTerrain, spawnUnit, storeCap, storeUsed, trunkAt, rand, emit } from './core.js';
import { ECO, campSafe, enemyNear, haul, leave, setSt, spawnPoint, stepStraight, travel } from './economy.js';
import { loadTimes, openPalm } from './woodtools.js';
import { crewHaul, crewPace, dropPart, heapNear, layDown, learnFrom, regrowth, storeNear, takeUp } from './woodcraft.js';

// What he has for help, one after the other. cost: wood he brought in. opens: how much he must have cut in all.
export const HELP = [
  { label: 'On your own', icon: 'alone', hand: 'You carry every log yourself' },
  { label: 'Crew members', icon: 'crew', cost: 60, opens: 60, hand: 'Two of your people fell palms beside you and carry' },
  { label: 'Pack camels', icon: 'camel', cost: 200, opens: 300, hand: 'Two camels bring in all the wood' },
];
export const CREW = { men: 2, near: 14, load: 12, work: 16, camels: 2, pack: 40, danger: 7 };

const leaderOf = (state) => { for (const u of state.units.values()) if (u.led && u.owner === PLAYER) return u; return null; };
const helpers = (state) => { const out = []; for (const u of state.units.values()) if (u.aid && u.owner === PLAYER) out.push(u); return out; };

/** Every second while the player is down there: are all his helpers with him? */
export function callCrew(state, c, lead, dt) {
  c.call = (c.call || 0) - dt; if (c.call > 0) return; c.call = 1;
  if (c.help > 1 && !c.train) {
    c.train = [];
    for (let n = 0; n < CREW.camels; n++) { const p = spawnPoint(state, null); if (p) c.train.push({ camel: 1, owner: PLAYER, n, x: p[0], y: p[1], dir: 0, st: 'come', t: -n * 2, load: 0, carrying: null, heap: 0, anim: 'idle', fails: 0 }); }
    if (c.train.length < CREW.camels) c.train = null;
  }
  if (enemyNear(state, lead.x, lead.y, CREW.danger)) return;
  for (let n = helpers(state).length; n < CREW.men; n++) if (!callOne(state, lead)) return;
}
function callOne(state, lead) {
  let best = null, bd = 1e9;
  for (const u of state.units.values()) {
    if (u.owner !== PLAYER || u.kind !== 'peasant' || u === lead || u.aid || u.led || u.fleeing || u.cart || u.inside || u.entering) continue;
    const b = state.buildings.get(u.job); if (b?.type !== 'woodcutter' || b.worker !== u.id || u.st !== 'start' && u.st !== 'work' && u.st !== 'haul') continue;
    const d = hypot(u.x - lead.x, u.y - lead.y); if (d < bd) { bd = d; best = u; }
  }
  if (bd > CREW.near && state.pop.idle - state.eco.homing.size >= 1 && campSafe(state)) {
    const p = spawnPoint(state, null);
    if (p) { const u = spawnUnit(state, 'peasant', PLAYER, p[0], p[1], { job: 0, st: 'aid', t: 0, load: 0, wait: 0, arrived: false, tgt: 0, fails: 0, aid: 1 }); state.eco.homing.add(u.id); return true; } // he stays one of the idle, as those do who fight a fire
  }
  if (!best) return false;
  best.aid = 1; best.tree = -1; setSt(best, 'aid'); return true;
}
/** The player goes back up: his man brings in what is left, unless the camels do. */
export function leaveCrew(state, c, u) { dropPart(state, c, u); u.aid = 1; setSt(u, 'aid'); }

function dismiss(state, u) { // back to his hut, or to the campfire
  delete u.aid; u.heap = 0; u.tree = -1; u.wait = 0;
  const b = state.buildings.get(u.job); setSt(u, b?.worker === u.id ? 'start' : 'home');
}
// At a full stockpile they would wait for room, and he for his wood: as with what he brings himself, it counts and is not stored.
function spill(state, c, u, next) {
  if (storeUsed(state, 'stockpile') < storeCap(state, 'stockpile') - 0.5) return false;
  const at = storeNear(state, u.x, u.y, u.owner); if (!at || at.d > 1.2) return false;
  learnFrom(state, u.owner, u.load); c.lost = (c.lost || 0) + u.load; u.load = 0; u.carrying = null; delete u.mine; u.wait = 0; setSt(u, next); return true;
}
const heapOf = (c, id) => c.heaps.find((h) => h.id === id);
function pickHeap(state, c, who, x, y) {
  const taken = new Set(); for (const o of helpers(state)) if (o !== who && o.heap) taken.add(o.heap); for (const m of c.train || []) if (m !== who && m.heap) taken.add(m.heap);
  let best = null, bd = 1e9;
  for (const h of c.heaps) { if (taken.has(h.id) || (h.shut || 0) > state.time) continue; const d = hypot(h.x - x, h.y - y) - Math.min(h.n, CREW.pack) * 0.1; if (d < bd) { bd = d; best = h; } }
  return best;
}
function pickPalm(state, c, u, lead) { // near the player, but neither the palm he is at nor another helper's
  const { terrain, trees } = state.map, taken = new Set(helpers(state).filter((o) => o !== u).map((o) => o.tree)); if (c.part) taken.add(c.part.i);
  let best = -1, bd = 1e9;
  for (let y = Math.max(0, Math.floor(lead.y - CREW.work)); y <= lead.y + CREW.work; y++) for (let x = Math.max(0, Math.floor(lead.x - CREW.work)); x <= lead.x + CREW.work && x < MAP_W; x++) {
    const i = y * MAP_W + x; if (terrain[i] !== TERRAIN.PALM || !(trees[i] > 0) || taken.has(i) || c.gold === i + 1 || u.bad?.includes(i)) continue;
    const [px, py] = trunkAt(x, y), away = hypot(px - lead.x, py - lead.y); if (away < 1.1 || away > CREW.work) continue; // the player needs room to swing
    const d = away + hypot(px - u.x, py - u.y) * 0.3; if (d < bd) { bd = d; best = i; }
  }
  return best;
}
/** One of the helpers, every tick (economy.js). */
export function stepAid(state, u, dt) {
  const c = state.craft?.[u.owner], b = state.buildings.get(u.job);
  if (!c?.haul || u.job && b?.worker !== u.id) { if (u.job) { delete u.aid; return; } dismiss(state, u); return; } // his hut is lost: economy.js sends him home
  u.dangerT = (u.dangerT || 0) - dt; if (u.dangerT <= 0) { u.dangerT = 0.5; if (enemyNear(state, u.x, u.y, CREW.danger)) { dismiss(state, u); return; } }
  u.t += dt;
  switch (u.st) {
    case 'aidfetch': {
      const h = heapOf(c, u.heap); if (!h) { u.heap = 0; setSt(u, 'aid'); return; }
      const r = travel(state, u, dt, Math.floor(h.x), Math.floor(h.y)); if (r === -1) { h.shut = state.time + 20; u.heap = 0; setSt(u, 'aid'); }
      if (r !== 1 || !stepStraight(u, dt, h.x + (u.x < h.x ? -0.2 : 0.2), h.y)) return;
      u.dir = atan2(h.y - u.y, h.x - u.x); u.load = takeUp(c, h, Math.min(h.n, crewHaul(state, u.owner, CREW.load))); u.carrying = 'wood'; u.mine = 1; u.heap = 0; setSt(u, 'aidhaul'); return;
    }
    case 'aidhaul': if (!spill(state, c, u, 'aid')) haul(state, u, dt, 'stockpile', 'aid', null); return;
    case 'aidwalk': {
      if (state.map.terrain[u.tree] !== TERRAIN.PALM) { u.tree = -1; setSt(u, 'aid'); return; }
      const tx = u.tree % MAP_W, ty = (u.tree / MAP_W) | 0, r = travel(state, u, dt, tx, ty, { adjacent: true });
      if (r === -1) { (u.bad ||= []).push(u.tree); if (u.bad.length > 6) u.bad.shift(); u.wait = 0.2; u.tree = -1; setSt(u, 'aid'); return; }
      if (r !== 1) return;
      const [px, py] = trunkAt(tx, ty), dx = u.x - px, dy = u.y - py, d = hypot(dx, dy) || 1;
      if (d > 0.36 && !stepStraight(u, dt, px + dx / d * 0.34, py + dy / d * 0.34)) return;
      u.dir = atan2(py - u.y, px - u.x); u.bad = null; setSt(u, 'aidwork'); return;
    }
    case 'aidwork': {
      const { terrain, trees } = state.map, i = u.tree; if (terrain[i] !== TERRAIN.PALM) { u.tree = -1; setSt(u, 'aid'); return; }
      u.anim = 'work'; if (u.t < ECO.woodcutter.time / crewPace(state, u.owner)) return;
      u.t = 0; trees[i] = Math.max(0, trees[i] - ECO.woodcutter.treeCost); u.cut = (u.cut || 0) + ECO.woodcutter.amount;
      if (trees[i] > 0) return;
      setTerrain(state, i % MAP_W, (i / MAP_W) | 0, TERRAIN.SAND); (state.palms ||= []).push([i, state.time + ECO.palmRegrow / regrowth(state, u.owner) * (0.85 + rand(state) * 0.3)]);
      const [x, y] = trunkAt(i % MAP_W, (i / MAP_W) | 0); emit(state, { type: 'timber', x, y, owner: u.owner }); openPalm(state, u.owner, i);
      layDown(state, c, x + (u.x - x) * 0.4, y + (u.y - y) * 0.4, u.cut); u.cut = 0; u.tree = -1; setSt(u, 'aid'); return;
    }
    default: { // 'aid': what is there to do?
      if (!leave(u, dt)) return;
      if (u.load > 0) { setSt(u, 'aidhaul'); return; }
      if (u.cut > 0) { layDown(state, c, u.x, u.y, u.cut); u.cut = 0; }
      const lead = leaderOf(state), camels = !!c.train?.length;
      if (!lead && (camels || !c.heaps.length)) { dismiss(state, u); return; }
      const h = camels ? null : pickHeap(state, c, u, u.x, u.y); if (h) { u.heap = h.id; setSt(u, 'aidfetch'); return; }
      if (!lead) { if (c.heaps.every((q) => (q.shut || 0) > state.time)) dismiss(state, u); return; }
      u.tree = pickPalm(state, c, u, lead); if (u.tree >= 0) { setSt(u, 'aidwalk'); return; }
      u.anim = 'idle'; if (hypot(u.x - lead.x, u.y - lead.y) > 4) { if (travel(state, u, dt, Math.floor(lead.x), Math.floor(lead.y), { adjacent: true }) !== 0) u.wait = 1; } else { u.path = null; u.wait = 0.6; }
    }
  }
}

/** The camels of one player, every tick (economy.js). They come when they are earned and stay until the battle is over. */
export function stepTrain(state, c, dt) {
  for (const m of c.train) if (m.wait > 0) { m.wait -= dt; m.anim = 'idle'; } else stepCamel(state, c, m, dt);
}
function stepCamel(state, c, m, dt) {
  m.t += dt; if (m.t < 0) return;
  const h = m.heap ? heapOf(c, m.heap) : null, pack = CREW.pack * loadTimes(c);
  switch (m.st) {
    case 'go': {
      if (!h) { m.heap = 0; setSt(m, 'come'); return; }
      const r = travel(state, m, dt, Math.floor(h.x), Math.floor(h.y), { adjacent: true }); if (r === -1) { h.shut = state.time + 20; m.heap = 0; setSt(m, 'come'); }
      if (r === 1) { m.dir = atan2(h.y - m.y, h.x - m.x) + Math.PI / 2; setSt(m, 'load'); } return; // its flank to the heap, where the pannier is
    }
    case 'load':
      m.anim = 'idle'; if (m.t < 1.6) return; m.heap = 0; if (!h) { setSt(m, 'come'); return; }
      m.load += takeUp(c, h, Math.min(h.n, pack - m.load)); m.carrying = 'wood'; m.mine = 1; m.full = Math.max(1, Math.min(3, Math.round(m.load / pack * 3)));
      { const more = m.load < pack * 0.6 && heapNear(c, m.x, m.y, 5); if (more && !(more.shut > state.time)) { m.heap = more.id; setSt(m, 'go'); return; } }
      setSt(m, 'haul'); return;
    case 'haul': if (!spill(state, c, m, 'come')) haul(state, m, dt, 'stockpile', 'come', null); return;
    default: { // 'come': to the next heap, or to where he works
      const next = pickHeap(state, c, m, m.x, m.y); if (next) { m.heap = next.id; setSt(m, 'go'); return; }
      const lead = leaderOf(state); m.anim = 'idle'; if (!lead) { m.path = null; return; }
      if (hypot(m.x - lead.x, m.y - lead.y) < 3 + m.n) { m.path = null; m.arrived = false; m.wait = 0.5; return; }
      if (travel(state, m, dt, Math.floor(lead.x), Math.floor(lead.y), { adjacent: true }) === 1) { m.arrived = false; m.path = null; }
    }
  }
}
