// Assault engineering, ammunition and wall defence. Simulation costs and time
// are charged to the owner, including a remote household in a lockstep game.
import { UNITS, GATES, TOWERS, PLAYER } from './defs.js';
import { damageBuilding, damageUnit, emit, evictUnits, buildingAt, foe, isHuman, purseOf, pushMsg } from './core.js';
import { atan2, hypot, sq } from './dmath.js';

export const SAPPER = {
  attack: { label: 'Fight' },
  ladder: { label: 'Ladder', wood: 6, seconds: 5, life: 45 },
  tunnel: { label: 'Undermine', wood: 12, seconds: 18 },
};
export const SUPPLY = { catapult: 8, trebuchet: 6, mounted: 10 };
export const RAMPART = b => !!b && (b.type === 'wall' || b.type === 'palisade' || !!GATES[b.type] || !!TOWERS[b.type]);
export const breachStage = b => b.hp > .65 * b.maxHp ? 0 : b.hp > .32 * b.maxHp ? 1 : 2;
const error = reason => ({ ok: false, reason });
const stock = (state, owner) => isHuman(state, owner) ? purseOf(state, owner)?.res : state.ais?.[owner]?.res;
function spend(state, owner, cost) {
  const res = stock(state, owner);
  if (!res || Object.keys(cost).some(k => !(res[k] >= cost[k]))) return false;
  for (const k in cost) res[k] -= cost[k];
  return true;
}
const rectDist = (x, y, b) => hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
const center = b => [b.x + b.w * .5, b.y + b.h * .5];

export function setSapper(state, ids, mode) {
  if (typeof mode !== 'string' || !Object.hasOwn(SAPPER, mode)) return error('Unknown engineer order.');
  let count = 0;
  for (const id of ids) {
    const u = state.units.get(id);
    if (!u || u.owner !== PLAYER || u.kind !== 'engineer' || u.sj) continue;
    u.sapper = mode; count++;
  }
  return count ? { ok: true, count } : error('Select an available engineer.');
}

// Called only when the engineer has reached the foot of the fortification.
// The active job belongs to this wall section. Multiple engineers can share
// it, up to three workers. Walking away does not refund the timber.
export function sap(state, u, b, dt) {
  const mode = u.sapper;
  if (!SAPPER[mode]?.wood || !RAMPART(b) || !foe(state, b.owner, u.owner)) return false;
  if (mode === 'ladder' && b.type !== 'wall' && b.type !== 'palisade') {
    if (u.owner === PLAYER) pushMsg(state, 'Use a ladder on a wall or palisade. Undermine towers or gates.', 'warn');
    return 'done';
  }
  if (b.ladder && mode === 'ladder') return 'done';
  let job = b.sap;
  if (job && (job.mode !== mode || job.owner !== u.owner)) return 'done';
  const [x, y] = center(b);
  if (!job) {
    if (!spend(state, u.owner, { wood: SAPPER[mode].wood })) {
      if (u.owner === PLAYER) pushMsg(state, 'The engineers need more wood.', 'warn');
      return 'done';
    }
    const edgeX = Math.max(b.x, Math.min(b.x + b.w, u.x)), edgeY = Math.max(b.y, Math.min(b.y + b.h, u.y));
    job = b.sap = { owner: u.owner, mode, started: state.time, work: 0, dx: edgeX - x, dy: edgeY - y };
    (state.mil.sites ||= new Set()).add(b.id);
    emit(state, { type: 'sapping', x, y, id: b.id, mode, owner: u.owner });
    if (b.owner === PLAYER) pushMsg(state, mode === 'tunnel' ? 'Sappers are digging under your defences!' : 'Enemy engineers are raising a ladder!', 'bad');
  }
  u.anim = 'work'; u.path = null; u.pk = 0; u.dir = atan2(y - u.y, x - u.x);
  u.didT = state.time;
  if (job.last !== state.time) { job.hands = 0; job.last = state.time; }
  if (++job.hands <= 3) job.work += dt * (job.hands === 1 ? 1 : .6);
  if (job.work + 1e-8 < SAPPER[mode].seconds) return 'working';
  delete b.sap;
  if (mode === 'ladder') {
    b.ladder = { owner: u.owner, expires: state.time + SAPPER.ladder.life, dx: job.dx, dy: job.dy };
    emit(state, { type: 'ladder', x, y, id: b.id, owner: u.owner });
    state.navVersion++;
    if (u.owner === PLAYER) pushMsg(state, 'Ladder raised. Send foot soldiers across within 45 seconds.', 'good');
  } else {
    // Removing support opens a wall. Thick towers may take a second mine.
    const amount = b.type === 'wall' || b.type === 'palisade' ? 2 * b.maxHp : .72 * b.maxHp;
    damageBuilding(state, b.id, amount);
    emit(state, { type: 'mine', x, y, id: b.id, owner: u.owner });
  }
  return 'done';
}

// Recompute captured parapets only when the walkable map changes. Foot
// soldiers can enter at a ladder or docked siege tower, then turn along that
// run of wall. They cannot walk up or down the far end of an unbroken wall.
function assaultRoutes(state) {
  const mil = state.mil;
  if (mil.assaultVersion === state.navVersion) return;
  mil.assaultVersion = state.navVersion;
  if (!mil.docks?.length && !mil.sites?.size && !mil.assault?.size) return;
  const prev = mil.assault, access = mil.assault = new Map(), queue = [];
  for (const b of state.buildings.values()) {
    if (b.ladder) queue.push([b, b.ladder.owner]);
    if (b.dock && state.units.has(b.dock.id)) queue.push([b, b.dock.owner]);
  }
  for (let i = 0; i < queue.length; i++) {
    const [b, owner] = queue[i], bit = 1 << owner, mask = access.get(b.id) || 0;
    if ((mask & bit) || !foe(state, b.owner, owner)) continue;
    access.set(b.id, mask | bit);
    if (b.type !== 'wall') continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const n = buildingAt(state, b.x + dx, b.y + dy);
      if (n?.type === 'wall' && n.owner === b.owner && !(access.get(n.id) & bit)) queue.push([n, owner]);
    }
  }
  if (prev?.size) for (const u of state.units.values()) {
    const b = buildingAt(state, Math.floor(u.x), Math.floor(u.y));
    if (!b || !(prev.get(b.id) & (1 << u.owner)) || (access.get(b.id) & (1 << u.owner))) continue;
    evictUnits(state, b, u.owner);
    if (u.wl === b.id) u.wl = 0;
  }
}

// A fixed stock of stones travels with the crew. Idle empty engines can
// collect a stone every six seconds by a depot. Distant crews can request
// a full cart, at a cost that is checked and charged at dispatch.
export function ammunition(o) {
  const cap = SUPPLY[o.kind] || (o.treb ? SUPPLY.mounted : 0);
  return { cap, left: o.ammo ?? cap };
}
function depotDistance(state, o) {
  let nearest = 150;
  for (const b of state.buildings.values()) {
    if (b.owner !== o.owner || !['keep', 'siegeworks', 'quarry', 'stockpile'].includes(b.type)) continue;
    nearest = Math.min(nearest, rectDist(o.x, o.y, b));
  }
  return nearest;
}
export function supply(state, o, owner = PLAYER) {
  if (!o || o.owner !== owner) return error('Select your engine.');
  const { cap, left } = ammunition(o);
  if (!cap || left >= cap || o.delivery) return error('Already supplied or awaiting delivery.');
  const distance = depotDistance(state, o);
  if (distance === 150) return error('A keep, siege workshop, quarry or stockpile is needed.');
  const cost = Math.ceil((cap - left) / 2);
  if (!spend(state, owner, { stone: cost })) return error('The supply cart needs ' + cost + ' stone.');
  o.delivery = state.time + Math.min(32, 3 + distance * .25);
  emit(state, { type: 'resupply', id: o.id, owner, x: o.x, y: o.y });
  return { ok: true };
}
export function supplySelected(state, ids) {
  let count = 0, result;
  for (const id of ids) {
    const o = state.units.get(id) || state.buildings.get(id);
    if (!o || !ammunition(o).cap) continue;
    result = supply(state, o);
    if (result.ok) count++;
  }
  return count ? { ok: true, count } : result || error('Select a catapult or trebuchet.');
}
export function tendEngine(state, o) {
  const { left, cap } = ammunition(o);
  if (!cap) return;
  if (o.delivery) {
    if (state.time >= o.delivery) {
      o.ammo = cap; o.delivery = 0;
      emit(state, { type: 'deliver', x: o.x, y: o.y, owner: o.owner, res: 'stone' });
    }
  } else if (left < cap && state.time >= (o.collectAt || 0)) {
    const d = depotDistance(state, o);
    if (d <= 5 && state.time - (o.lastLaunch ?? -10) >= 5) o.ammo = left + 1;
    else if (!isHuman(state, o.owner) && left < 2) supply(state, o, o.owner);
    o.collectAt = state.time + (d <= 5 ? 6 : 2);
  }
}
export function consumeRound(state, o) {
  const { left } = ammunition(o);
  if (left <= 0) return false;
  o.ammo = left - 1; o.lastLaunch = state.time; o.collectAt = state.time + 6;
  if (left === 1 && o.owner === PLAYER) pushMsg(state, 'Out of ammunition. Request stone or return to a depot.', 'warn');
  return true;
}

export const DEFENCES = {
  oil: { label: 'Pour oil', cd: 34, cost: { wood: 2, gold: 8 } },
  volley: { label: 'Volley', cd: 22, cost: { wood: 1 } },
};
export const defensiveSite = b => !!b && (RAMPART(b) || b.type === 'keep') && b.type !== 'palisade';

function archersAt(state, b) {
  const out = [];
  for (const u of state.units.values()) {
    if (u.owner === b.owner && (u.kind === 'archer' || u.kind === 'crossbowman') && !u.routUntil && (u.wl || u.tw) &&
        rectDist(u.x, u.y, b) <= 3.5 && (u.volleyReady || 0) <= state.time) out.push(u);
  }
  return out;
}
export function defensiveOrder(state, b, action, owner = PLAYER) {
  if (!defensiveSite(b) || b.owner !== owner || !Object.hasOwn(DEFENCES, action)) return error('Select your fortification.');
  const cfg = DEFENCES[action], key = action + 'Ready';
  if (state.time < (b[key] || 0)) return error('The defenders are rearming.');
  const [x, y] = center(b);
  const enemies = [];
  for (const u of state.units.values()) {
    if (u.kind === 'peasant' || !foe(state, owner, u.owner)) continue;
    const d = rectDist(u.x, u.y, b);
    if (d <= (action === 'oil' ? 1.65 : 12)) enemies.push(u);
  }
  if (action === 'oil') {
    const guards = [...state.units.values()].some(u => u.owner === owner && !u.routUntil && u.kind !== 'peasant' &&
      !UNITS[u.kind].siege && rectDist(u.x, u.y, b) <= 2 && (u.wl || u.tw || GATES[b.type]));
    if (!guards) return error('Station defenders here or on an adjoining wall.');
    if (!enemies.length && !b.sap && !b.ladder) return error('No attackers at the base of this wall.');
    if (!spend(state, owner, cfg.cost)) return error('Oil needs 2 wood and 8 gold.');
    let best = -1, tx = x, ty = y;
    for (const t of enemies) {
      let score = t.kind === 'engineer' ? 3 : 0;
      for (const v of enemies) if (sq(v.x - t.x) + sq(v.y - t.y) <= 2.25) score++;
      if (score > best) { tx = t.x; ty = t.y; best = score; }
    }
    delete b.sap;
    if (b.ladder) { delete b.ladder; state.navVersion++; }
    (state.mil.oil ||= []).push({ owner, x: tx, y: ty, end: state.time + 3.2, pulse: state.time });
    emit(state, { type: 'oil', owner, x: tx, y: ty, from: [x, y] });
  } else {
    const archers = archersAt(state, b);
    if (archers.length < 2) return error('Post at least two ready archers on nearby ramparts.');
    const shots = [];
    for (const u of archers) {
      let target, score = 0;
      for (const v of enemies) {
        const d = sq(v.x - u.x) + sq(v.y - u.y);
        if (d > 100) continue;
        const priority = (v.kind === 'engineer' ? 2 : 1) / (1 + d);
        if (priority > score) { target = v; score = priority; }
      }
      if (target) shots.push([u, target]);
    }
    if (shots.length < 2) return error('No target in range of two archers.');
    if (!spend(state, owner, cfg.cost)) return error('A volley needs 1 wood.');
    for (const [u, target] of shots) {
      u.volleyReady = state.time + cfg.cd;
      u.volley = { id: target.id, due: state.time + .45 };
    }
  }
  b[key] = state.time + cfg.cd;
  return { ok: true };
}

export function stepSiege(state) {
  const mil = state.mil;
  if (mil.sites) for (const id of mil.sites) {
    const b = state.buildings.get(id);
    if (b?.ladder && b.ladder.expires <= state.time) { delete b.ladder; state.navVersion++; }
    if (b?.sap && state.time - b.sap.last > 12) delete b.sap;
    if (!b?.ladder && !b?.sap) mil.sites.delete(id);
  }
  assaultRoutes(state);
  if (mil.oil?.length) for (let i = mil.oil.length - 1; i >= 0; i--) {
    const p = mil.oil[i];
    if (state.time >= p.end) { mil.oil.splice(i, 1); continue; }
    if (p.pulse > state.time) continue;
    p.pulse += .4;
    for (const v of state.units.values()) {
      if (!foe(state, p.owner, v.owner) || sq(p.x - v.x) + sq(p.y - v.y) > 2.25) continue;
      damageUnit(state, v, UNITS[v.kind].siege ? 18 : 10, p);
    }
  }
}
