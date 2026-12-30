import { isRoad } from './paving.js';
import { FILL, isMoat, moated } from './moats.js';
import { freePlaces, highRange, paceOf, posted } from './towers.js';
import { launchDelay } from './engines.js';
import { advanceOrders, dropOrders } from './waypoints.js';
import { components } from './planning.js';
import { gaitOf, duneSpeed, acrossDune, onCrest, DUNE } from './dunes.js';
import { plannedPath as findPath, anticipate, preparedComponents } from './planner.js';
import { readySite } from './civilizations.js';
import { sap, stepSiege, tendEngine, consumeRound } from './siege.js';
import { advanceRun, bearingOffset, breakCheck, canCharge, gainExperience, guard, moveSpeed, rankOf, readLine, shockLine, stepReadiness, strikePower } from './tactics.js';
import { beginAttack } from './combat.js';
import { CRIES, charging, drilled, giveCry, holding, rivalCries } from './cries.js';
import { atan2, cos, hypot, sin, sq } from './dmath.js';
import { declined } from './config.js';
// Military: soldiers of both owners, combat, sieges, enemy castle + wave AI.
// Pure sim module (node-safe, deterministic). Private data lives in state.mil and in extra fields on non-peasant units.
import { IRR } from './irrigation.js';
import { MAP_W, MAP_H, TERRAIN, PLAYER, ENEMY, BUILDINGS, UNITS, dmgVs, FORT_DMG, KEEP_DMG, GATE_DMG, TRAMPLE, TREBUCHET, TOWER_DAMAGE_TAKEN, TOWERS, GARRISON, HEAL, DERVISH, DRUM, COMBAT, RENEW, SIEGE_SHOT, TREB_MOUNTS, GATES, WALL_RANGE_BONUS, WALL_DAMAGE_TAKEN, MERC_COST, SIEGE_COST, SIEGE_CREW, TREB_CREW, RESEARCH, MONUMENTS, FIRE_ARROW } from './defs.js';
import { modern, strike, fortArrow, through, stoneThrough, scorch, winged, reloadOf, batter } from './warfare.js';
import { RELICS, RELIC, relicPower } from './relics.js';
import { prospect, giveUp, dropWork, prospectorsOf, digPlan, sendDiggers, DIG } from './marble.js';
import { harvest, giveUpCell, dropCell, wormsOf, elephantHome, trained, orderBurrow, orderCrawl, stepTunnels, closeTunnels, SPICE } from './beasts.js';
import { rand, idx, inBounds, buildingsOf, pushMsg, emit, evictUnits, canAfford, pay, placeBuilding, damageBuilding, removeBuilding, buildingAt, spawnUnit, removeUnit, damageUnit, tileCost, tileLevel, canClimb, foe, ally, rlvl, isHuman, joyOf, asHuman, humansOf } from './core.js';
import { lordName } from './enemy-ai.js';
import { ignite, naphthaHit, FIRE, FLAMMABLE, TORCH, canBurn, FEAR, DESERT, storming, singe } from './realm.js';

// ---------- tuning ----------
const HOLD = 0, MOVE = 1, ATKU = 2, ATKB = 3;        // u.ord
const SCAN_EVERY = 0.4;          // seconds between target scans per unit (offset by id)
const PATH_BUDGET = 6;           // max A* runs per stepMilitary call
const AGGRO_HOLD = 12, LEASH_HOLD = 16;   // idle defenders answer raiders around the town, then walk back   // idle melee: chase radius / max target distance from home
const AGGRO_GARR = 5, LEASH_GARR = 9;    // enemy garrison spearmen
const AGGRO_SIEGE = 4.5;         // melee units on a building-attack order
const WORKER_AGGRO = 5;
const SEP_R = 0.55;              // soft separation radius between soldiers
const BIG_R = 0.62, BIG_M = 8;    // a war elephant's own radius in the crowd, and how much heavier than a man it is
const WAVE_MAX_ALIVE = 150;
const STAGE_DIST = 15;           // armies gather this far from the player keep before charging
const STAGE_TIMEOUT = 55;        // ...or charge this long after they set out
const KEEP_FIRE = { range: 6, dmg: 9, cd: 1.2 };  // every keep has a small built-in garrison of bowmen
const ARK_FIRE = { range: 9, dmg: 11, cd: 0.7 };  // the Ark citadel: a bigger garrison on a higher mound
// Enemy armies are no longer spawned on a timer: the rival lord (enemy-ai.js) builds an economy, recruits soldiers
// with enemySpawn() and sends them with marchArmy() once the army is big enough.

// ---------- per-step scratch (rebuilt every step, never stored in state) ----------
const NB = Math.ceil(Math.max(MAP_W, MAP_H) / 4); // coarse buckets of 4x4 tiles covering the whole map (margins included)
const MAX_LORDS = 4;
const G = { sold: [], peas: [], list: [], drums: [], head: new Int32Array(MAP_W * MAP_H), next: [], sep: [], foes: [] };
for (let o = 0; o < MAX_LORDS; o++) { G.sold.push([]); G.peas.push([]); for (let i = 0; i < NB * NB; i++) { G.sold[o].push([]); G.peas[o].push([]); } }

const dist = (ax, ay, bx, by) => hypot(ax - bx, ay - by);
function rectDist(x, y, b) { const dx = Math.max(b.x - x, 0, x - (b.x + b.w)), dy = Math.max(b.y - y, 0, y - (b.y + b.h)); return hypot(dx, dy); }
const walk = (state, x, y, owner, climb = true) => tileCost(state, x, y, owner, false, climb) > 0;
// soldiers use stairs and wall-walks; siege engines stay on the ground
const climbs = (u) => !UNITS[u.kind].siege && !UNITS[u.kind].mounted; // riders stay on the ground: no stairs, towers or walls on horseback
// may unit u move from tile (ax,ay) into tile (bx,by)?
// how he takes a dune (dunes.js GAITS); always 0 on a map without them, so old recordings share routes as they did
const gait = (state, u) => (state.map.dune ? gaitOf(u.kind) : 0);
const sandPace = (state, u, dx, dy) => roadStep(state, u) * (state.map.dune && !u.tw && !u.wl ? duneSpeed(state.map, u.x, u.y, dx, dy, gaitOf(u.kind)) : 1);
// Soldiers march faster on their own lord's royal roads (university). Plain paving gives them nothing, as it always was.
function roadStep(state, u) {
  const swift = 1 + relicPower(state, u.owner, 'march'), n = rlvl(state, u.owner, 'roads'); if (!n) return swift; // the horn (relics.js)
  const b = state.buildings.get(state.map.occ[idx(Math.floor(u.x), Math.floor(u.y))]);
  return isRoad(b) && b.owner === u.owner ? (1 + RESEARCH.roads.march * n) * swift : swift;
}
const passStep = (state, u, ax, ay, bx, by) => { const c = climbs(u); return walk(state, bx, by, u.owner, c) && (!c || canClimb(state, ax, ay, bx, by, u.owner)); };

export function ensureMilReady(state) { return ensureMil(state); }
function ensureMil(state) {
  const m = state.mil;
  if (m.ready) return m;
  m.ready = true;
  m.wave = { number: 0 };            // attacks launched so far
  m.waves = [];            // gathering waves
  m.waveSeq = 0;
  m.budget = PATH_BUDGET;
  m.routes = new Map(); m.routeNav = -1;
  m.comp = []; m.compNav = []; m.keepCd = []; m.lord = m.lord || [];
  for (let o = 0; o < MAX_LORDS; o++) { m.comp.push(new Int16Array(MAP_W * MAP_H)); m.compNav.push(-1); m.keepCd.push(0); }
  for (const L of state.lords) if (L.owner && !m.lord[L.owner]) m.lord[L.owner] = { spawn: { x: L.x + 1.5, y: L.y + 8.5 }, gate: null, musterN: 0 };
  m.spawn = m.lord[1] ? m.lord[1].spawn : { x: 0, y: 0 };
  return m;
}
// muster field, gate and road of a rival (or allied) lord
export function lordMil(state, owner) { const m = ensureMil(state); return m.lord[owner] || null; }

function initUnit(state, u) {
  u.ord = HOLD; u.hx = u.x; u.hy = u.y; u.dx = u.x; u.dy = u.y;
  u.tu = 0; u.ou = 0; u.ob = 0; u.blk = 0; u.alt = 0;
  u.cd = (u.id % 7) / 14; u.scanT = (u.id % 8) * 0.05; u.repT = 0; u.dirT = 0; u.direct = false;
  u.tw = 0; u.wl = 0; u.wave = 0; u.garr = false; u.role = '';
  u.ign = 0; u.ignT = 0; u.pk = 0; u.arr = false; u.stuckT = 0; u.ramT = 0; u.pgx = 0; u.pgy = 0;
  if (UNITS[u.kind] && UNITS[u.kind].pack && u.packed === undefined) { u.packed = true; u.packT = 0; } // engines leave the workshop packed
  refreshTower(state, u);
}
function refreshTower(state, u) {
  const b = buildingAt(state, Math.floor(u.x), Math.floor(u.y));
  u.tw = b && GARRISON[b.type] && b.owner === u.owner ? b.id : 0;
  u.wl = b && b.type === 'wall' && climbs(u) &&
    (b.owner === u.owner || (state.mil.assault?.get(b.id) & (1 << u.owner))) ? b.id : 0;
}
const onTower = (state, u) => u.tw && state.buildings.has(u.tw);
const onWall = (state, u) => u.wl && state.buildings.has(u.wl);
const onHigh = (state, u) => onTower(state, u) || onWall(state, u);
function clearOrders(u) { u.escort = 0; u.volley = null; u.marchSpeed = 0; u.board = 0; u.amove = false; u.kin = 0; u.tu = 0; u.ou = 0; u.ob = 0; u.blk = 0; u.alt = 0; u.pk = 0; u.path = null; u.arr = false; u.stuckT = 0; u.repT = 0; u.dirT = 0; if (u.chargeUntil) u.chargeUntil = 0; if (u.holdUntil) u.holdUntil = 0; if (u.pc || u.ps || u.pn) dropWork(u); if (u.tn) u.tn = 0; if (u.hc || u.hw) dropCell(u); }
function holdHere(u) { clearOrders(u); u.ord = HOLD; u.hx = u.x; u.hy = u.y; }

// ---------- connectivity (per owner, lazily per navVersion) ----------
function getComp(state, owner, climb = true) {
  const m = state.mil, key = owner + (climb ? 0 : MAX_LORDS);
  const comp = m.comp[key] ||= new Int16Array(MAP_W * MAP_H);
  if (m.compNav[key] === state.navVersion) return comp;
  m.compNav[key] = state.navVersion;
  const ready=preparedComponents(state,owner,climb);
  if(ready){comp.set(ready); return comp;}
  return components(state,owner,climb,comp);
}
// component of a tile, or of a 4-neighbour if the tile itself is blocked (unit standing in a freshly built wall etc.)
function compNear(comp, x, y) {
  if (!inBounds(x, y)) return 0;
  const i = idx(x, y); if (comp[i]) return comp[i];
  if (x > 0 && comp[i - 1]) return comp[i - 1];
  if (x < MAP_W - 1 && comp[i + 1]) return comp[i + 1];
  if (y > 0 && comp[i - MAP_W]) return comp[i - MAP_W];
  if (y < MAP_H - 1 && comp[i + MAP_W]) return comp[i + MAP_W];
  return 0;
}
function canReachTile(state, owner, ux, uy, tx, ty, adjacent, climb = true) {
  const comp = getComp(state, owner, climb), c = compNear(comp, Math.floor(ux), Math.floor(uy));
  if (!c) return false;
  tx = Math.floor(tx); ty = Math.floor(ty);
  if (!adjacent) return inBounds(tx, ty) && comp[idx(tx, ty)] === c;
  for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) if (inBounds(x, y) && comp[idx(x, y)] === c) return true;
  return false;
}
function canReachBuilding(state, owner, ux, uy, b) {
  const comp = getComp(state, owner), c = compNear(comp, Math.floor(ux), Math.floor(uy));
  if (!c) return false;
  for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) continue;
    if (inBounds(x, y) && comp[idx(x, y)] === c) return true;
  }
  return false;
}

// ---------- spatial grids ----------
function buildGrid(state) {
  for (let o = 0; o < MAX_LORDS; o++) for (let i = 0; i < NB * NB; i++) { G.sold[o][i].length = 0; G.peas[o][i].length = 0; }
  G.list.length = 0;
  for (let o = 0; o < MAX_LORDS; o++) { G.foes[o] = []; for (const L of state.lords) if (foe(state, o, L.owner)) G.foes[o].push(L.owner); }
  for (const u of state.units.values()) {
    if (!(u.x === u.x) || !(u.y === u.y)) continue;
    const bi = Math.min(NB - 1, Math.max(0, u.x >> 2)) + Math.min(NB - 1, Math.max(0, u.y >> 2)) * NB;
    if (u.kind === 'peasant') { G.peas[u.owner][bi].push(u); continue; }
    if (u.ord === undefined) initUnit(state, u);
    G.sold[u.owner][bi].push(u); G.list.push(u);
  }
}
// nearest enemy of `u` within R. soldiers: search soldiers (true) or peasants (false). Returns unit or null.
function nearestEnemy(state, u, R, soldiers, melee, leash) {
  const bx0 = Math.max(0, (u.x - R) >> 2), bx1 = Math.min(NB - 1, (u.x + R) >> 2), by0 = Math.max(0, (u.y - R) >> 2), by1 = Math.min(NB - 1, (u.y + R) >> 2);
  let best = null, bd = R * R;
  for (const fo of G.foes[u.owner]) for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) {
    const l = (soldiers ? G.sold : G.peas)[fo][bx + by * NB];
    for (let k = 0; k < l.length; k++) {
      const t = l[k]; if (t.hp <= 0) continue;
      const dx = t.x - u.x, dy = t.y - u.y, d2 = dx * dx + dy * dy;
      if (d2 >= bd) continue;
      if (t.id === u.ign && state.time < u.ignT) continue;
      if (leash && dist(t.x, t.y, u.hx, u.hy) > leash) continue;
      if (melee && soldiers && onHigh(state, t) && !onHigh(state, u)) continue; // a blade on the ground can't reach the wall-walk or a tower top
      if (melee && d2 > 1.69 && !canReachTile(state, u.owner, u.x, u.y, t.x, t.y, true, climbs(u))) continue; // must be able to walk next to it
      best = t; bd = d2;
    }
  }
  return best;
}

// ---------- movement ----------
// Straight step toward (gx,gy); refuses to enter blocked tiles (slides along an axis if it can). Returns false if stuck.
function stepToward(state, u, gx, gy, step) {
  const dx = gx - u.x, dy = gy - u.y, d = hypot(dx, dy);
  if (d < 1e-4) return true;
  const s = Math.min(step * sandPace(state, u, dx, dy), d), nx = u.x + dx / d * s, ny = u.y + dy / d * s;
  const cx = Math.floor(u.x), cy = Math.floor(u.y), tx = Math.floor(nx), ty = Math.floor(ny);
  u.dir = atan2(dy, dx); u.anim = 'walk';
  const free = !walk(state, cx, cy, u.owner, climbs(u)); // standing inside something: allowed to walk out
  if ((tx === cx && ty === cy) || free) { u.x = nx; u.y = ny; return true; }
  const okT = passStep(state, u, cx, cy, tx, ty);
  if (okT && (tx === cx || ty === cy || (passStep(state, u, cx, cy, tx, cy) && passStep(state, u, cx, cy, cx, ty)))) { u.x = nx; u.y = ny; return true; }
  if (tx !== cx && Math.abs(dy) > 0.05 && Math.floor(ny) === cy) { u.y = ny; return true; }
  if (ty !== cy && Math.abs(dx) > 0.05 && Math.floor(nx) === cx) { u.x = nx; return true; }
  if (tx !== cx && passStep(state, u, cx, cy, tx, cy) && Math.abs(dx) > 0.05) { u.x = nx; return true; }
  if (ty !== cy && passStep(state, u, cx, cy, cx, ty) && Math.abs(dy) > 0.05) { u.y = ny; return true; }
  u.anim = 'idle';
  return false;
}
function lineClear(state, u, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, d = hypot(dx, dy);
  if (d > 12) return false;
  const n = Math.ceil(d / 0.4);
  let px = Math.floor(x0), py = Math.floor(y0);
  for (let i = 1; i <= n; i++) {
    const tx = Math.floor(x0 + dx * i / n), ty = Math.floor(y0 + dy * i / n);
    if (tx === px && ty === py) continue;
    if (!passStep(state, u, px, py, tx, ty)) return false;
    if (tx !== px && ty !== py && (!passStep(state, u, px, py, tx, py) || !passStep(state, u, px, py, px, ty))) return false;
    px = tx; py = ty;
  }
  return true;
}
// follow u.path with per-waypoint walkability validation. 0 moving, 1 arrived, -1 blocked (path dropped)
function follow(state, u, dt, speed) {
  if (!u.path || u.pathI >= u.path.length) { u.path = null; return 1; }
  const to = u.path[u.pathI]; let left = speed * dt * sandPace(state, u, to[0] - u.x, to[1] - u.y);
  while (left > 0 && u.pathI < u.path.length) {
    const p = u.path[u.pathI];
    if (!walk(state, Math.floor(p[0]), Math.floor(p[1]), u.owner, climbs(u))) { u.path = null; return -1; }
    const dx = p[0] - u.x, dy = p[1] - u.y, d = hypot(dx, dy);
    if (d > 1e-4) u.dir = atan2(dy, dx);
    if (d <= left) { u.x = p[0]; u.y = p[1]; u.pathI++; left -= d; } else { u.x += dx / d * left; u.y += dy / d * left; left = 0; }
  }
  u.anim = 'walk';
  if (u.pathI >= u.path.length) { u.path = null; return 1; }
  return 0;
}
function setPath(u, path) {
  // start at the closest of the first few points (path may have been computed for a neighbour)
  let bi = 0, bd = 1e9;
  for (let i = 0; i < Math.min(4, path.length); i++) { const d = dist(u.x, u.y, path[i][0], path[i][1]); if (d < bd - 0.01) { bd = d; bi = i; } }
  u.path = path; u.pathI = bi;
}
// Walk to a point (possibly moving target). 0 = under way, 1 = there, -1 = unreachable.
// the walkable tile at the foot of the keep nearest to the unit (where he goes in)
function keepFoot(state, u, b) {
  let best = null, bd = 1e9;
  for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) continue;
    if (!inBounds(x, y) || !walk(state, x, y, u.owner, false) || !canReachTile(state, u.owner, u.x, u.y, x + 0.5, y + 0.5, false, climbs(u))) continue;
    const d = sq(x + 0.5 - u.x) + sq(y + 0.5 - u.y); if (d < bd) { bd = d; best = [x + 0.5, y + 0.5]; }
  }
  return best;
}
function goTo(state, mil, u, dt, gx, gy, key, adjacent, speed) {
  if (u.pk !== key) { u.pk = key; u.path = null; u.dirT = 0; u.direct = false; }
  const d = dist(u.x, u.y, gx, gy);
  if (d < 0.12) return 1;
  if (state.time >= u.dirT) {
    u.dirT = state.time + 0.5;
    u.direct = lineClear(state, u, u.x, u.y, gx, gy) && (d < 2 || !acrossDune(state.map, u.x, u.y, gx, gy)); // over a dune: let the pathfinder weigh the way round
    if (u.direct) u.path = null;
  }
  if (!u.path) {
    if (u.direct) { if (stepToward(state, u, gx, gy, speed * dt)) return 0; u.direct = false; }
    if (!canReachTile(state, u.owner, u.x, u.y, gx, gy, adjacent, climbs(u))) return -1;
    if (mil.budget <= 0 || state.time < u.repT) {
      if (state.time + .2 >= u.repT) anticipate(state,u.x,u.y,gx,gy,{owner:u.owner,adjacent,climb:climbs(u),gait:gait(state,u)});
      return 0;
    }
    mil.budget--; u.repT = state.time + 0.6 + (u.id % 5) * 0.05;
    const p = findPath(state, u.x, u.y, gx, gy, { owner: u.owner, adjacent, climb: climbs(u), gait: gait(state, u) });
    if (!p || !p.length) return -1;
    u.path = p; u.pathI = 0; u.pgx = gx; u.pgy = gy;
  }
  const r = follow(state, u, dt, speed);
  if (r === 1) u.dirT = 0;
  else if (r === 0 && state.time >= u.repT && Math.abs(gx - u.pgx) + Math.abs(gy - u.pgy) > 2) u.path = null;
  return 0;
}

// Shared routes to a building: one A* per (owner, target, 3x3-tile start cell) per navVersion.
// Returns {path, blk} (blk = id of first hostile building in the way when no open path exists), {fail:true}, or null (budget spent, retry).
// beside a canal the men of one cell may stand on different banks: there every tile has a route of its own
function bankKey(state, u) {
  const tx = Math.floor(u.x), ty = Math.floor(u.y), x0 = tx - tx % 3, y0 = ty - ty % 3;
  for (let y = y0; y < y0 + 3; y++) for (let x = x0; x < x0 + 3; x++) if (isMoat(state, buildingAt(state, x, y))) return 1 + tx - x0 + (ty - y0) * 3;
  return 0;
}
function getRoute(state, mil, u, b) {
  if (mil.routeNav !== state.navVersion) { mil.routes.clear(); mil.routeNav = state.navVersion; }
  let key = ((u.owner * 100000 + b.id) * 4 + gait(state, u)) * 4096 + (climbs(u) ? 2048 : 0) + ((u.x / 3) | 0) + ((u.y / 3) | 0) * 43; // 43 x 43 cells of 3 tiles on the 128-tile map; climbers and engines route differently
  if (moated(state)) key += bankKey(state, u) * 2 ** 42;
  let r = mil.routes.get(key); if (r) return r;
  if (mil.budget <= 0) {
    anticipate(state,u.x,u.y,0,0,{owner:u.owner,building:b,climb:climbs(u),gait:gait(state,u)});
    return null;
  }
  mil.budget--;
  r = computeRoute(state, u.owner, u.x, u.y, b, climbs(u), gait(state, u));
  mil.routes.set(key, r);
  return r;
}
function computeRoute(state, owner, x, y, b, climb = false, gait = 0) {
  let path = canReachBuilding(state, owner, x, y, b) ? findPath(state, x, y, 0, 0, { owner, building: b, climb, gait }) : null;
  if (path) return { path, blk: 0 };
  const bp = findPath(state, x, y, 0, 0, { owner, building: b, breach: true, climb, gait });
  if (!bp) return { fail: true };
  for (let i = 0; i < bp.length; i++) {
    const tx = Math.floor(bp[i][0]), ty = Math.floor(bp[i][1]);
    if (!walk(state, tx, ty, owner, climb)) { const bb = buildingAt(state, tx, ty); return bb ? { path: bp.slice(0, i), blk: bb.id } : { fail: true }; }
  }
  return { path: bp, blk: 0 };
}

// ---------- combat ----------
// observatory research: attacker's arrows / blades, target's armour (keep bowmen: owner passed in, u = null)
function researchMult(state, u, t, owner) {
  const o = u ? u.owner : owner, ad = u ? UNITS[u.kind] : null; let m = 1;
  if (o !== undefined && (!ad || !ad.siege)) m *= 1 + (!ad || ad.ranged ? RESEARCH.arrows.per * rlvl(state, o, 'arrows') : RESEARCH.blades.per * rlvl(state, o, 'blades'));
  if (isHuman(state, o) && joyOf(state, o)) m *= 1 + FEAR.dmg * joyOf(state, o); // gardens and dungeons
  if (!UNITS[t.kind].siege) m *= 1 - RESEARCH.armour.per * rlvl(state, t.owner, 'armour');
  return m;
}
function hitUnit(state, u, t, dmg, owner) {
  const mult = (onTower(state, t) ? TOWER_DAMAGE_TAKEN * (1 - .08 * ((state.buildings.get(t.tw).stage || 1) - 1)) : onWall(state, t) ? WALL_DAMAGE_TAKEN : 1) * (modern(state) ? through(state, u && u.kind, t) : dmgVs(u ? u.kind : 'keep', t.kind) * researchMult(state, u, t, owner));
  if (t.scanT !== undefined && !t.tu) t.scanT = Math.min(t.scanT, 0.1);
  const hp = t.hp;
  const killed = damageUnit(state, t, dmg * mult * scorch(state, u, t) * winged(state, u, t), u);
  if (!killed) singe(state, u, t);
  if (u && t.kind !== 'peasant' && hp > 0 && foe(state, t.owner, u.owner)) {
    gainExperience(state, u, Math.min(hp, hp - t.hp) * 0.46 + (killed ? 12 : 0));
    if (killed) u.kills = (u.kills || 0) + 1;
  }
}
// Arrows against units land on simulation time. Store plain data for saves and
// lockstep, so a shot survives its archer and never transfers to another unit.
function looseArrow(state, from, target, owner, kind, damage, source = 0, seat = -1, shock = 0) {
  const flight = Math.max(0.18, dist(from[0], from[1], target.x, target.y) / 16);
  const due = state.time + flight;
  (state.mil.projectiles ||= []).push({ due, target: target.id, kind, owner, damage, source, from, ...(shock ? { shock } : null) });
  emit(state, { type: 'arrow', from, to: [target.x, target.y], target: target.id, owner, source, seat, flight, due });
}

function landProjectiles(state, mil) {
  if (!mil.projectiles?.length) return;
  let keep = 0;
  for (const shot of mil.projectiles) {
    if (shot.due > state.time + 1e-8) { mil.projectiles[keep++] = shot; continue; }
    if (shot.building) {
      const b = state.buildings.get(shot.building);
      if (b && foe(state, shot.owner, b.owner)) strikeBuilding(state, b, shot.damage, shot.owner, UNITS[shot.kind]);
      continue;
    }
    const t = state.units.get(shot.target);
    if (t && foe(state, shot.owner, t.owner)) {
      const shooter = state.units.get(shot.source);
      const attacker = shooter?.kind === shot.kind ? shooter : shot.kind ? { kind: shot.kind, owner: shot.owner, x: shot.from?.[0], y: shot.from?.[1] } : null;
      const before = t.guardUntil;
      const damage = shot.from ? guard(state, t, ...shot.from, true, shot.damage) : shot.damage;
      // A successful guard already reports the contact. Unblocked arrows
      // land here, even if the archer is gone or this shot came from a save.
      if (before === t.guardUntil) emit(state, { type: 'hit', target: t.id, kind: t.kind, arrow: true,
        x: t.x, y: t.y, dx: t.x - (shot.from?.[0] ?? t.x), dy: t.y - (shot.from?.[1] ?? t.y) });
      if (shot.shock) t.morale = Math.max(0, (t.morale ?? 85) - shot.shock);
      hitUnit(state, attacker, t, damage, shot.owner);
    }
  }
  mil.projectiles.length = keep;
}

// the war elephant's blow (and its tusks and feet) also catches enemy foot soldiers round the one it struck
const trampled = (state, u, o) => o.hp > 0 && !o.tw && foe(state, u.owner, o.owner) && !UNITS[o.kind].siege && !UNITS[o.kind].big && o.kind !== 'peasant';
function trampleSplash(state, u, t, dmg) {
  const R2 = TRAMPLE.radius * TRAMPLE.radius;
  for (const o of G.list) {
    if (o === t || o === u || !trampled(state, u, o)) continue;
    if (sq(o.x - t.x) + sq(o.y - t.y) <= R2) hitUnit(state, u, o, dmg);
  }
}
// walking through a formation: every enemy foot soldier under its feet is trampled (each at most every walkCd seconds)
function trampleWalk(state, dt) {
  const R2 = TRAMPLE.walkR * TRAMPLE.walkR;
  for (const u of G.list) {
    if (u.hp <= 0 || u.routUntil || !UNITS[u.kind].trample || u.anim !== 'walk') continue;
    u.tcd = (u.tcd || 0) - dt; if (u.tcd > 0) continue;
    let hit = false;
    for (const o of G.list) {
      if (o === u || !trampled(state, u, o)) continue;
      if (sq(o.x - u.x) + sq(o.y - u.y) <= R2) { hitUnit(state, u, o, TRAMPLE.walk); hit = true; }
    }
    if (hit) { u.tcd = TRAMPLE.walkCd; emit(state, { type: 'hit', x: u.x, y: u.y }); }
  }
}
export function unitRange(state, u, def) {
  let r=unitRange0(state,u,def);
  if(u.form==='pike' && u.cohesion && def.brace)r+=.32;
  if(def.brace)r+=RESEARCH.shafts.per*rlvl(state,u.owner,'shafts');
  if(u.kind==='archer'){
    if(u.regiment==='timurid' && u.aimTime>=1)r+=.75;
    if(readySite(state,u.owner,'ulughbeg'))r+=.5;
  }
  if(def.ranged && !def.siege && !u.tw && !u.wl && onCrest(state.map,u.x,u.y))r+=DUNE.range; // high ground
  return def.ranged && !def.siege && storming(state) ? Math.max(2,r*DESERT.stormRange) : r;
}
function unitRange0(state, u, def) { return def.range + (def.ranged && !def.siege && onHigh(state, u) && monumentOf(state, u.owner, 'kalyan') ? MONUMENTS.kalyan.highRange : 0) + (def.ranged && !def.siege ? RESEARCH.astronomy.per * rlvl(state, u.owner, 'astronomy') : 0) + (def.ranged && !def.siege ? (onTower(state, u) ? highRange(state, state.buildings.get(u.tw)) : onWall(state, u) ? WALL_RANGE_BONUS : 0) : 0); }

// ---------- the war drum ----------
// G.drums is rebuilt every tick from the drummers themselves (u.drumming), so the effect needs no mark on the soldiers and stops
// the moment a drummer falls, moves or is routed. Archers and spearmen on walls and towers hear it, riders too; engines, the
// archers in a howdah and the keep's own bowmen shoot as always.
export function drummed(state, u) {
  for (const d of G.drums) if (d.drumming && d.hp > 0 && state.units.has(d.id) && state.team[d.owner] === state.team[u.owner] && sq(d.x - u.x) + sq(d.y - u.y) <= DRUM.range * DRUM.range) return true;
  return false;
}
export const drumPower = (state, u) => (G.drums.length && drummed(state, u) ? 1 + DRUM.power : 1);
const blow = (state, u, def) => (modern(state) ? strike(state, u, drumPower(state, u)) : def.dmg);
const fighter = (t) => { const d = UNITS[t.kind]; return t.hp > 0 && !d.healer && !d.drum && !d.siege && !d.dig && !d.engineer && !d.prospect && !d.worm; };
// a few times a second (scan): is anyone in earshot fighting, or a troop on the march?
function heed(state, u) {
  const R = DRUM.range, bx0 = Math.max(0, (u.x - R) >> 2), bx1 = Math.min(NB - 1, (u.x + R) >> 2), by0 = Math.max(0, (u.y - R) >> 2), by1 = Math.min(NB - 1, (u.y + R) >> 2);
  let marching = 0;
  for (const L of state.lords) if (state.team[L.owner] === state.team[u.owner]) for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (const t of G.sold[L.owner][bx + by * NB]) {
    if (!fighter(t) || sq(t.x - u.x) + sq(t.y - u.y) > R * R) continue;
    if (t.anim === 'attack' || state.time - (t.lastHit ?? -99) < 3 || t.anim === 'walk' && ++marching >= DRUM.troop) { u.call = state.time + DRUM.linger; return; }
  }
}
// told to attack, he stays with the men who do it: a few paces behind the nearest comrade. On an attack-move he halts to drum
// as soon as they are fighting. Returns true when the tick is spent
function accompany(state, mil, u, def, dt) {
  if (u.ord === MOVE) return !!u.amove && (u.call || 0) > state.time && !u.kin;
  if (u.ord !== ATKB && u.ord !== ATKU) return false;
  const human = isHuman(state, u.owner);
  if (human && !(u.ord === ATKB ? state.buildings.has(u.ob) : state.units.has(u.ou))) { holdHere(u); return true; }
  let lead = state.units.get(u.lead);
  if (!lead || lead.hp <= 0 || state.time >= (u.leadT || 0)) {
    u.leadT = state.time + 2; lead = null; let bd = 16 * 16;
    for (let by = Math.max(0, (u.y >> 2) - 4); by <= Math.min(NB - 1, (u.y >> 2) + 4); by++) for (let bx = Math.max(0, (u.x >> 2) - 4); bx <= Math.min(NB - 1, (u.x >> 2) + 4); bx++) for (const t of G.sold[u.owner][bx + by * NB]) {
      if (!fighter(t) || t.garr) continue; const d2 = sq(t.x - u.x) + sq(t.y - u.y); if (d2 < bd) { bd = d2; lead = t; }
    }
    u.lead = lead ? lead.id : 0;
  }
  if (!lead) { if (human || !u.wave) holdHere(u); return true; }
  if (dist(u.x, u.y, lead.x, lead.y) > 2.8) goTo(state, mil, u, dt, lead.x, lead.y, 5000000 + lead.id, true, moveSpeed(u, def));
  else { u.path = null; u.pk = 0; if (lead.anim === 'attack') u.dir = lead.dir; }
  return true;
}
function beatDrum(state, u, dt) {
  u.drumming = u.anim === 'idle' && (u.call || 0) > state.time;
  if (!u.drumming) return;
  u.anim = 'work';
  const n = Math.floor((state.time + dt) / DRUM.beat + 1e-6);
  if (n !== Math.floor(state.time / DRUM.beat + 1e-6)) emit(state, { type: 'drum', x: u.x, y: u.y, owner: u.owner, stroke: n % 4 });
}

function scan(state, mil, u, def) {
  refreshTower(state, u);
  if (def.drum) { heed(state, u); u.tu = 0; return; }
  if (!def.dmg) { u.tu = 0; return; }
  if (u.lt || u.earth) { u.tu = 0; return; } // a slave on his way with a torch runs past everyone
  if (u.ord === ATKU) { if (state.units.has(u.ou) && foe(state,u.owner,state.units.get(u.ou).owner)) { u.tu = u.ou; return; } }
  if (u.ord === MOVE && (isHuman(state, u.owner) || u.scouting || u.withdrawUntil>state.time) && !u.amove && !charging(state, u) && !holding(state, u)) { u.tu = 0; return; } // player move orders are obeyed without distraction (attack-move fights its way)
  const tw = onTower(state, u);
  let R, leash = 0, melee = !def.ranged;
  if (charging(state, u)) R = CRIES.charge.seek;
  else if (holding(state, u)) R = unitRange(state, u, def) + CRIES.hold.step;
  else if (def.ranged) R = unitRange(state, u, def) + (u.ord === ATKB && !tw ? 4 : 0);
  else if (tw) R = def.range;
  else if (u.ord === ATKB || u.ord === MOVE) R = AGGRO_SIEGE;
  else if (u.garr) { R = AGGRO_GARR; leash = LEASH_GARR; }
  else if (u.stance === 'hold' || u.form === 'pike' || u.form === 'shield') { R = unitRange(state, u, def) + 0.05; leash = R + 0.3; }      // only what walks into reach
  else if (u.stance === 'aggr') { R = AGGRO_HOLD * 1.4; leash = LEASH_HOLD * 1.6; }
  else { R = AGGRO_HOLD; leash = LEASH_HOLD; }
  const cur = u.tu ? state.units.get(u.tu) : null;
  let cand = nearestEnemy(state, u, R, true, melee, leash);
  if (!cand) cand =  /* workers are fair game for raiders of either side */ nearestEnemy(state, u, Math.min(R, def.ranged ? R : WORKER_AGGRO), false, melee, leash);
  if (cur && cur.hp > 0 && foe(state,u.owner,cur.owner) && cand && cand !== cur && cur.kind !== 'peasant') {
    const dc = dist(u.x, u.y, cur.x, cur.y), dn = dist(u.x, u.y, cand.x, cand.y);
    if (dc <= R && dn > dc - 1 && !(melee && onTower(state, cur))) cand = cur; // stick with the current target unless clearly closer
  }
  u.tu = cand ? cand.id : 0;
}

// how a blow lands (COMBAT): from where it comes relative to the target's facing, a rider's charge, braced pikes, shields
function battleMult(state, u, def, t) {
  const td = UNITS[t.kind], mounted = canCharge(u), rush = !mounted && !def.mounted && charging(state, u) && (u.run || 0) >= CRIES.charge.run;
  u.run = 0; if (u.chargeUntil) u.chargeUntil = 0;
  let k = modern(state) ? 1 : strikePower(u) * (def.siege ? 1 : drumPower(state, u)); // modern: already in the blow (warfare.js strike)
  if (def.ranged || td.siege || onHigh(state, t) || onTower(state, u)) return k;
  const off = bearingOffset(t, u.x, u.y);
  if (off > COMBAT.rearA) k *= COMBAT.rear;
  else if (off > COMBAT.flankA) k *= COMBAT.flank;
  if (mounted || rush) {
    const spiked = td.brace && rlvl(state, t.owner, 'buttspikes'); // a planted spear holds against the flank too
    const wall = holding(state, t) && off < COMBAT.flankA;
    const braced = wall || td.brace && t.ord === HOLD && !t.routUntil && (t.run || 0) < 0.3 && off < (spiked ? COMBAT.rearA : COMBAT.flankA);
    if (braced) {
      if (wall) { // shields and planted feet take the run out of him, and he runs onto their blades
        u.morale = Math.max(0, (u.morale ?? 85) - CRIES.hold.shock);
        hitUnit(state, t, u, blow(state, t, td) * COMBAT.brace);
        emit(state, { type: 'brace', x: u.x, y: u.y, owner: t.owner, dir: t.dir });
        shove(state, u, t, true);
        return guard(state, t, u.x, u.y, false, k * .5);
      }
      if (rush) { emit(state, { type: 'brace', x: u.x, y: u.y, owner: t.owner, dir: t.dir }); return guard(state, t, u.x, u.y, false, k); } // spears at rest only take the run out of a man on foot
      const row = t.form === 'pike' && t.cohesion;
      hitUnit(state, t, u, blow(state, t, td) * COMBAT.brace * (row ? 1.4 : 1) * (spiked ? 1 + RESEARCH.buttspikes.per : 1));
      emit(state, { type: 'brace', x: u.x, y: u.y, owner: t.owner, dir: t.dir });
      return k * (row ? 0.46 : 0.8);
    }
    k *= rush ? CRIES.charge.blow : COMBAT.charge * (u.form === 'wedge' && u.cohesion ? 1.2 : 1);
    u.fatigue = Math.min(100, (u.fatigue || 0) + (rush ? CRIES.charge.tire : 12));
    t.morale = Math.max(0, (t.morale ?? 85) - (rush ? CRIES.charge.shock : 12));
    emit(state, { type: 'charge', x: t.x, y: t.y, owner: u.owner, dir: u.dir, target: t.id, foot: rush });
    if (rush || drilled(state)) shove(state, t, u, false);
  }
  return guard(state, t, u.x, u.y, false, k);
}
// A charge that goes home drives a man back a step and spoils his next blow; one that breaks on a held line does so to the runner.
function shove(state, t, from, runner) {
  const d = UNITS[t.kind], S = CRIES.charge;
  if (d.siege || d.big || onHigh(state, t) || !runner && holding(state, t)) return;
  const daze = runner ? CRIES.hold.daze : S.stagger; t.cd = Math.min(d.cd + daze, Math.max(0, t.cd || 0) + daze); t.staggerAt = state.time; t.volley = null;
  const a = atan2(t.y - from.y, t.x - from.x), x = t.x + cos(a) * S.push, y = t.y + sin(a) * S.push;
  const cx = Math.floor(t.x), cy = Math.floor(t.y), tx = Math.floor(x), ty = Math.floor(y);
  if (tx === cx && ty === cy || (tx === cx || ty === cy) && passStep(state, t, cx, cy, tx, ty)) { t.x = x; t.y = y; }
}
// returns true if the unit spent its tick on the target
function engageUnit(state, mil, u, def, t, dt) {
  const d = dist(u.x, u.y, t.x, t.y), R = unitRange(state, u, def);
  // A long pike cannot pass through a wall or reach up to the battlements.
  const level = !!onHigh(state, t) === !!onHigh(state, u);
  if (d <= R && (def.ranged || (level && lineClear(state, u, u.x, u.y, t.x, t.y)))) {
    if (def.pack && !setUp(state, u, def)) { u.path = null; u.pk = 0; if (d > 1e-4) u.dir = atan2(t.y - u.y, t.x - u.x); return true; } // in reach: set up first
    u.path = null; u.pk = 0; beginAttack(u, t.id, canCharge(u) || charging(state, u) && (u.run || 0) >= CRIES.charge.run);
    if (d > 1e-4) u.dir = atan2(t.y - u.y, t.x - u.x);
    if (u.cd <= 0) {
      u.cd = paceOf(state, u, def); u.swingSide = -(u.swingSide || 1);
      const before = t.guardUntil;
      const k = battleMult(state, u, def, t), dmg = blow(state, u, def) * k;
      if (u.hp <= 0) return true; // broke on braced pikes
      u.didT = state.time;
      if (def.ranged) looseArrow(state, [u.x, u.y], t, u.owner, u.kind, dmg, u.id);
      else {
        if (before === t.guardUntil) emit(state, { type: 'hit', x: t.x, y: t.y, target: t.id,
          kind: t.kind, dx: t.x - u.x, dy: t.y - u.y });
        hitUnit(state, u, t, dmg);
      }
      if (def.trample) trampleSplash(state, u, t, (modern(state) ? strike(state, u, drumPower(state, u)) : def.dmg) * TRAMPLE.splash);
    }
    return true;
  }
  if (holding(state, u) && dist(t.x, t.y, ...u.holdAt) > R + CRIES.hold.step) return true; // his place is in the line
  const ordered = u.ord === ATKU && u.ou === t.id;
  if (def.ranged) {
    if (!ordered && (u.ord !== ATKB || onTower(state, u))) { u.tu = 0; return false; } // holding archers never chase
  } else {
    if (onHigh(state, t)) { if (ordered) holdHere(u); u.tu = 0; return false; }
    if (!ordered && onTower(state, u)) { u.tu = 0; return false; }
    if (!ordered && u.ord === HOLD && !charging(state, u) && (u.stance === 'hold' || u.form === 'pike' || u.form === 'shield')) { u.tu = 0; return false; }
    const leash = u.garr ? LEASH_GARR : u.stance === 'hold' ? 0.8 : u.stance === 'aggr' ? LEASH_HOLD * 1.6 : LEASH_HOLD;
    if (!ordered && u.ord === HOLD && !charging(state, u) && dist(t.x, t.y, u.hx, u.hy) > leash + 1) { u.tu = 0; return false; }
  }
  const r = goTo(state, mil, u, dt, t.x, t.y, 1000000 + t.id, true, moveSpeed(u, def));
  if (r === -1) {
    u.ign = t.id; u.ignT = state.time + 3; u.tu = 0; u.pk = 0;
    if (ordered) holdHere(u);
    return false;
  }
  return true;
}

function nearestBuilding(state, u, maxD, pred) {
  let best = null, bd = maxD;
  for (const b of state.buildings.values()) {
    if (!foe(state, u.owner, b.owner) || !pred(b)) continue;
    const d = rectDist(u.x, u.y, b); if (d < bd) { bd = d; best = b; }
  }
  return best;
}
const isFort = b => b.type === 'wall' || b.type === 'palisade' || GATES[b.type] || TOWERS[b.type];
const isDockable = (b) => b.type === 'wall' || b.type === 'palisade';

// ---------- slaves: digging irrigation canals (irrigation.js) ----------
// An idle slave looks for the nearest unfinished canal of his lord within DIG_R of his post (canals next to water or to
// finished canal first, so the channel grows out from the source), walks onto it and digs. Two slaves per tile at most.
const DIG_R = 22;
function slaveWork(state, mil, u, def, dt) {
  let b = u.dg ? state.buildings.get(u.dg) : null;
  if (!b || b.type !== 'canal' || b.dug >= 1 || b.owner !== u.owner) {
    u.dg = 0; b = null; u.dgT = (u.dgT || 0) - dt; if (u.dgT > 0) return false; u.dgT = 1;
    const busy = new Map(); for (const o of state.units.values()) if (o.dg && o !== u) busy.set(o.dg, (busy.get(o.dg) || 0) + 1);
    let best = null, bs = 1e9;
    for (const c of state.buildings.values()) {
      if (c.type !== 'canal' || c.owner !== u.owner || c.dug >= 1 || (busy.get(c.id) || 0) >= IRR.maxDiggers) continue;
      const dh = dist(u.hx, u.hy, c.x + 0.5, c.y + 0.5); if (dh > DIG_R) continue;
      let front = false; // next to water or to a finished stretch of canal
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = c.x + dx, y = c.y + dy; if (!inBounds(x, y)) continue;
        if (state.map.terrain[idx(x, y)] === TERRAIN.WATER) front = true;
        const n = state.buildings.get(state.map.occ[idx(x, y)]); if (n && n.type === 'canal' && n.dug >= 1) front = true;
      }
      const sc = dist(u.x, u.y, c.x + 0.5, c.y + 0.5) + (front ? 0 : 8) - c.dug * 4;
      if (sc < bs) { bs = sc; best = c; }
    }
    if (!best) return false;
    u.dg = best.id; b = best; u.pk = 0; u.path = null;
  }
  const tx = b.x + 0.5, ty = b.y + 0.5;
  if (dist(u.x, u.y, tx, ty) > 0.55) {
    const r = goTo(state, mil, u, dt, tx, ty, 5000000 + b.id, false, moveSpeed(u, def));
    if (r === -1) { u.dg = 0; u.dgT = 3; }
    return true;
  }
  u.anim = 'work'; u.dir = (u.dir || 0) + sin(state.time * 3 + u.id) * 0.004;
  b.dug = Math.min(1, b.dug + dt / IRR.digTime);
  if (b.dug >= 1) { u.dg = 0; u.dgT = 0; state.irrVersion = (state.irrVersion || 0) + 1; state.navVersion++; if (!b.bridge) evictUnits(state, b); emit(state, { type: 'dug', id: b.id, x: tx, y: ty }); } // dug: water now, nobody walks across it
  else if (((b.dug * 20) | 0) !== ((b.dug - dt / IRR.digTime) * 20 | 0)) state.irrVersion = (state.irrVersion || 0) + 1; // trench deepens on screen
  return true;
}

// ---------- filling canals in again (moats.js) ----------
// One slave's share of the work this tick. Returns true when the canal is gone.
function throwEarth(state, u, b, dt) {
  const cx = b.x + 0.5, cy = b.y + 0.5;
  u.path = null; u.anim = 'work'; u.dir = atan2(cy - u.y, cx - u.x); u.didT = state.time;
  if (b.fillAt !== state.time) { b.fillAt = state.time; b.fillN = 0; }
  if (++b.fillN > FILL.most) return false;
  const was = b.fill || 0; b.fill = was + dt / FILL.time;
  if (b.fill < 1) { if ((b.fill * 10 | 0) !== (was * 10 | 0)) state.irrVersion = (state.irrVersion || 0) + 1; return false; }
  removeBuilding(state, b.id); state.irrVersion = (state.irrVersion || 0) + 1;
  if (b.owner === PLAYER && u.owner !== PLAYER && !(state.mil.filledT > state.time)) { state.mil.filledT = state.time + 15; pushMsg(state, 'Enemy slaves have filled in part of your canal: they can cross there now!', 'bad'); }
  return true;
}
// Slaves sent against a rival's canal. When a tile is full they go on straight across, until they are over it.
function fillIn(state, u, b, dt) {
  u.stuckT = 0; u.arr = true;
  if (!throwEarth(state, u, b, dt)) return true;
  const n = u.over && buildingAt(state, b.x + u.over[0], b.y + u.over[1]);
  const next = isMoat(state, n) && foe(state, u.owner, n.owner) ? n.id : 0;
  if (next) for (const o of state.units.values()) if (o.owner === u.owner && o.ord === ATKB && o.ob === b.id && o.over) { o.ob = next; o.pk = 0; o.path = null; o.arr = false; }
  return true;
}
// the way across a canal at tile b for somebody coming from (x, y): over its narrow side
function acrossMoat(state, b, x, y) {
  const wide = (dx, dy) => { let n = 1; for (const k of [1, -1]) for (let i = 1; i < 12 && isMoat(state, buildingAt(state, b.x + dx * i * k, b.y + dy * i * k)); i++) n++; return n; };
  const dx = b.x + 0.5 - x, dy = b.y + 0.5 - y, wx = wide(1, 0), wy = wide(0, 1);
  return (wx === wy ? Math.abs(dx) >= Math.abs(dy) : wx < wy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
}
// Everyone else stops a little way from the water. An engine that throws looks for something on the far side.
function waitAtBank(state, u, def, ob, b, d) {
  if (ob === b) { // the bridge he was breaking down is gone
    const next = !isHuman(state, u.owner) ? chooseObjective(state, u) : 0;
    if (next && next !== ob.id) { u.ob = next; u.blk = 0; u.alt = 0; u.pk = 0; u.path = null; u.arr = false; } else holdHere(u);
    return true;
  }
  if (SIEGE_SHOT[u.kind] && !u.alt && state.time >= (u.ramT || 0)) {
    u.ramT = state.time + 1;
    const f = nearestBuilding(state, u, unitRange(state, u, def) - 0.5, (o) => o.type !== 'canal' && o.type !== 'road' && o.type !== 'aqueduct' && !BUILDINGS[o.type].trap && o.type !== 'pitch');
    if (f) { u.alt = f.id; u.pk = 0; u.arr = false; return true; }
  }
  if (d > 1 + (u.id % 4) * 0.5) return false;
  u.path = null; u.pk = 0; u.stuckT = 0;
  if (u.owner === PLAYER && !(state.mil.bankT > state.time)) { state.mil.bankT = state.time + 30; pushMsg(state, 'Your men stand before a canal. Send slaves to fill it in, or find a bridge.', 'warn'); }
  return true;
}
// A canal its own lord has marked: his idle slaves fill it in from the bank.
function refillWork(state, mil, u, def, dt) {
  if (!moated(state)) return false;
  let b = u.rf ? state.buildings.get(u.rf) : null;
  if (!b || !b.refill || b.owner !== u.owner || !isMoat(state, b)) {
    u.rf = 0; b = null; u.rfT = (u.rfT || 0) - dt; if (u.rfT > 0) return false; u.rfT = 1;
    const busy = new Map(); for (const o of state.units.values()) if (o.rf && o !== u) busy.set(o.rf, (busy.get(o.rf) || 0) + 1);
    let bd = 1e9;
    for (const c of state.buildings.values()) {
      if (c.type !== 'canal' || !c.refill || c.owner !== u.owner || !isMoat(state, c) || (busy.get(c.id) || 0) >= FILL.most) continue;
      if (dist(u.hx, u.hy, c.x + 0.5, c.y + 0.5) > DIG_R || !canReachTile(state, u.owner, u.x, u.y, c.x, c.y, true, climbs(u))) continue;
      const d = dist(u.x, u.y, c.x + 0.5, c.y + 0.5); if (d < bd) { bd = d; b = c; }
    }
    if (!b) return false;
    u.rf = b.id; u.pk = 0; u.path = null;
  }
  if (rectDist(u.x, u.y, b) <= FILL.reach) { if (throwEarth(state, u, b, dt)) { u.rf = 0; u.rfT = 0; } return true; }
  if (goTo(state, mil, u, dt, b.x + 0.5, b.y + 0.5, 6000000 + b.id, true, moveSpeed(u, def)) === -1) { u.rf = 0; u.rfT = 3; }
  return true;
}
// the canal that bars a lord's army from another lord's keep, or null
export function moatBetween(state, owner, target) {
  const lm = lordMil(state, owner), keep = state.buildings.get(state.keepId[target]); if (!moated(state) || !lm || !keep) return null;
  const b = state.buildings.get(computeRoute(state, owner, lm.spawn.x, lm.spawn.y, keep).blk); return isMoat(state, b) ? b : null;
}
// the canal in front of which an army in the field is waiting, and one of the men who wait
export function stoppedByMoat(state, owner) {
  for (const u of state.units.values()) if (u.owner === owner && u.wave && u.ord === ATKB && u.blk && !UNITS[u.kind].dig) { const b = state.buildings.get(u.blk); if (isMoat(state, b)) return { b, u }; }
  return null;
}
// slaves who follow the army and fill that canal in
export function sendFillers(state, ids, { b, u: lead }) {
  for (const id of ids) { const u = state.units.get(id); if (!u) continue; clearOrders(u); u.wave = lead.wave; u.tko = lead.tko; u.garr = false; u.role = ''; u.ord = ATKB; u.ob = b.id; }
}

// ---------- prospectors: marble under the dunes (marble.js) ----------
function relicNews(state, u, job) {
  const { kind } = state.relics.sites[job.relic - 1], R = RELICS[kind];
  if (u.owner === PLAYER) pushMsg(state, !job.open ? 'Something old glints in the sand. A Dune Prospector starts to dig it out.' : job.mine ? `Your men have found the ${R.label}! ${R.desc}`
    : `Your men have dug out the ${R.label}. You use another one already: choose between them at a Dune Excavator.`, 'good');
  emit(state, { type: 'relic', x: job.x, y: job.y, owner: u.owner, kind, open: !!job.open });
}
function prospectorWork(state, mil, u, def, dt) {
  const job = prospect(state, u, dt), mine = u.owner === PLAYER; if (!job) return false;
  if (job.idle) { if (mine) pushMsg(state, 'A Dune Prospector has searched every dune near his post. Send him to other dunes.', 'info'); return false; }
  if (job.go) { if (goTo(state, mil, u, dt, job.x, job.y, job.key, false, moveSpeed(u, def)) === -1) giveUp(state, u); return true; }
  u.path = null; u.pk = 0; u.anim = 'work';
  if (job.relic) relicNews(state, u, job);
  if (job.found) { if (mine) pushMsg(state, 'Marble! A Dune Prospector has come upon a deposit under the sand and starts to dig.', 'good'); emit(state, { type: 'marble', x: job.x, y: job.y, owner: u.owner }); }
  if (job.open && !job.relic) { if (mine) pushMsg(state, 'A marble deposit lies bare. Build a Marble Quarry on it.', 'good'); emit(state, { type: 'marble', x: job.x, y: job.y, owner: u.owner, open: true }); }
  return true;
}

// The player has pointed at a dune: those of his prospectors who can walk there dig in that very place. One who stood his ground takes
// up the default stance, or he would not go.
export function orderDig(state, ids, x, y) {
  ensureMil(state);
  const all = militaryUnits(state, ids).filter((u) => UNITS[u.kind].prospect && u.hp > 0); if (!all.length) return { ok: false, reason: 'Only Dune Prospectors dig for marble' };
  const plan = digPlan(state, all[0].owner, x, y); if (!plan.ok) return { ok: false, reason: plan.reason };
  const men = all.filter((u) => canReachTile(state, u.owner, u.x, u.y, plan.x, plan.y, false, climbs(u))); if (!men.length) return { ok: false, reason: 'They cannot get there' };
  dropOrders(state, men.map((u) => u.id));
  for (const u of men) { holdHere(u); if (u.stance === 'hold') u.stance = 'def'; }
  sendDiggers(state, men, plan);
  return { ok: true, n: men.length, x: plan.x, y: plan.y };
}

// ---------- the Ramlak: spice and tunnels (beasts.js) ----------
function wormWork(state, mil, u, def, dt) {
  const job = harvest(state, u, dt); if (!job) return false;
  if (job.full) { if (u.owner === PLAYER) pushMsg(state, job.full === 'store' ? 'Your Ramlak carries spice but finds no granary.' : 'The granary is full: a Ramlak waits beside it with its spice.', 'warn'); return false; }
  if (job.go) { if (goTo(state, mil, u, dt, job.x, job.y, job.key, !!job.near, moveSpeed(u, def)) === -1) giveUpCell(state, u); return true; }
  u.path = null; u.pk = 0;
  if (job.store) { emit(state, { type: 'deliver', res: 'spice', x: u.x, y: u.y }); return true; }
  u.anim = 'work';
  if (job.found) emit(state, { type: 'spice', x: job.x, y: job.y, owner: u.owner, n: job.found });
  return true;
}
// Where the Ramlak is switched off (config.js), a save that has some lets them go: their keepers come home, and what they and
// the spice in store were worth is paid back. Men in a tunnel climb out where they were going.
export function retireBeasts(state) {
  ensureMil(state);
  for (const owner of humansOf(state)) asHuman(state, owner, () => {
    let gold = Math.round((state.res.spice || 0) / 5 * SPICE.worth), n = 0; state.res.spice = 0;
    n += closeTunnels(state, owner, holdHere);
    for (const u of [...state.units.values()]) if (u.owner === owner && u.kind === 'sandworm') { removeUnit(state, u.id); n++; }
    state.pop.idle += n; gold += n * UNITS.sandworm.cost.gold; state.res.gold += gold;
    if (gold) pushMsg(state, `Ramlaks and spice are out of the game for now. You got ${gold} gold back for yours.`, 'info');
  });
}
export const burrow = (state, ids, x, y) => { ensureMil(state); dropOrders(state, ids); return orderBurrow(state, ids, x, y, holdHere); };
export const crawl = (state, ids, id, end) => { ensureMil(state); return orderCrawl(state, ids, id, end, (s, l, x, y) => orderMove(s, l, x, y)); };

// ---------- siege towers ----------
// A siege tower that reaches an enemy wall docks there: while it stands, the wall section is open ground for its owner
// (core.js tileCost), so his troops climb over and into the castle. It undocks when it moves off or is destroyed.
function dock(state, mil, u, w) {
  if (w.dock && w.dock.id !== u.id && state.units.has(w.dock.id)) { holdHere(u); return; }
  if (u.dockW !== w.id) { u.dockW = w.id; u.dockAt = state.time + (UNITS[u.kind].dockT || 0); } // the crew chocks the wheels and lowers the bridge: time to shoot at it
  u.path = null; u.anim = 'idle'; u.dir = atan2(w.y + 0.5 - u.y, w.x + 0.5 - u.x);
  if (state.time < u.dockAt) return;
  u.dockW = 0;
  w.dock = { owner: u.owner, id: u.id }; u.docked = w.id; holdHere(u);
  u.dir = atan2(w.y + 0.5 - u.y, w.x + 0.5 - u.x);
  (mil.docks || (mil.docks = [])).push(u.id); state.navVersion++;
  for (const o of state.units.values()) if (o.owner === u.owner && o.ord === ATKB && o.kind !== 'peasant') { o.pk = 0; o.blk = 0; o.arr = false; } // re-route over the wall
  if (w.owner === PLAYER) pushMsg(state, `A siege tower has reached your walls — ${lordName(state, u.owner)}'s men are climbing over!`, 'bad');
  else if (u.owner === PLAYER) pushMsg(state, 'The siege tower is docked: your troops can climb over that wall.', 'good');
  emit(state, { type: 'dock', id: u.id, x: w.x + 0.5, y: w.y + 0.5 });
}
function stepDocks(state, mil) {
  if (!mil.docks || !mil.docks.length) return;
  for (let i = mil.docks.length - 1; i >= 0; i--) {
    const id = mil.docks[i], u = state.units.get(id), w = u ? state.buildings.get(u.docked) : null;
    if (u && w && u.ord === HOLD && rectDist(u.x, u.y, w) < 1.7) continue;
    for (const b of state.buildings.values()) if (b.dock && b.dock.id === id) delete b.dock;
    if (u) u.docked = 0;
    mil.docks.splice(i, 1); state.navVersion++;
  }
}

// ---------- tower trebuchets ----------
// A trebuchet on a tower (b.treb) lobs a boulder every few seconds at the best target 4..13 tiles out: siege engines
// first, else the thickest knot of enemy soldiers. The stone lands after its flight and hurts everyone around the spot.
function towerTrebuchets(state, mil, dt) {
  const T = TREBUCHET;
  for (const b of state.buildings.values()) {
    if (!b.treb) continue; // bastions (upgrade) and the towers of a warlord's fort
    tendEngine(state, b);
    if (b.ammo === 0) continue;
    const tr = b.treb; tr.cd -= dt; if (tr.cd > 0) continue;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = T.range;
    // a target the lord chose (right-click with the bastion selected): a soldier, a building or a spot on the ground
    const aim = trebTarget(state, b);
    if (aim) {
      const d = hypot(aim.x - cx, aim.y - cy), fl = Math.max(0.6, d / 7) + launchDelay;
      const tx = aim.x + (rand(state) - 0.5) * 0.8, ty = aim.y + (rand(state) - 0.5) * 0.8;
      consumeRound(state, b); tr.cd = reloadOf(state, b.owner, T.cd); tr.aim = atan2(ty - cy, tx - cx); tr.fired = state.time;
      (mil.shots || (mil.shots = [])).push({ x: tx, y: ty, t: state.time + fl, owner: b.owner, bid: aim.bid || 0 });
      emit(state, { type: 'boulder', from: [cx, cy], to: [tx, ty], owner: b.owner, treb: b.id, flight:fl-launchDelay, due:state.time+fl });
      continue;
    }
    const bx0 = Math.max(0, (cx - R) >> 2), bx1 = Math.min(NB - 1, (cx + R) >> 2), by0 = Math.max(0, (cy - R) >> 2), by1 = Math.min(NB - 1, (cy + R) >> 2);
    const cand = [];
    for (const fo of G.foes[b.owner]) for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (const t of G.sold[fo][bx + by * NB]) {
      if (t.hp <= 0) continue; const d = hypot(t.x - cx, t.y - cy); if (d >= T.min && d <= R) cand.push(t);
    }
    if (!cand.length) { tr.cd = 0.5; continue; }
    let best = null, bs = -1;
    for (let i = 0; i < cand.length && i < 80; i++) {
      const t = cand[i]; let sc = UNITS[t.kind].siege ? 4 : 0;
      for (let j = 0; j < cand.length && j < 80; j++) { const o = cand[j]; if (Math.abs(o.x - t.x) < T.splash && Math.abs(o.y - t.y) < T.splash) sc += 1; }
      if (sc > bs) { bs = sc; best = t; }
    }
    // lead a walking target a little, and miss by up to half a tile
    const d = hypot(best.x - cx, best.y - cy), fl = Math.max(0.6, d / 7) + launchDelay;
    const tx = best.x + (rand(state) - 0.5), ty = best.y + (rand(state) - 0.5);
    consumeRound(state, b); tr.cd = reloadOf(state, b.owner, T.cd); tr.aim = atan2(ty - cy, tx - cx); tr.fired = state.time;
    (mil.shots || (mil.shots = [])).push({ x: tx, y: ty, t: state.time + fl, owner: b.owner });
    emit(state, { type: 'boulder', from: [cx, cy], to: [tx, ty], owner: b.owner, treb: b.id, flight:fl-launchDelay, due:state.time+fl });
  }
  if (!mil.shots || !mil.shots.length) return;
  for (let i = mil.shots.length - 1; i >= 0; i--) {
    const sh = mil.shots[i]; if (state.time < sh.t) continue;
    mil.shots.splice(i, 1);
    for (const u of [...state.units.values()]) {
      if (u.kind === 'peasant' || !foe(state, sh.owner, u.owner)) continue;
      const SP = sh.splash || T.splash, d = hypot(u.x - sh.x, u.y - sh.y); if (d > SP) continue;
      damageUnit(state, u, (sh.dmg || (modern(state) ? T.stone : T.dmg)) * (1 - 0.5 * d / SP) * (modern(state) ? stoneThrough(state, u) : UNITS[u.kind].siege ? T.vsSiege : 1));
    }
    // The flying stone already carries its own impact at the facade.
    if (sh.bid) { const tb = state.buildings.get(sh.bid); if (tb && foe(state, sh.owner, tb.owner)) { damageBuilding(state, tb.id, T.bdmg * batter(state, sh.owner)); naphthaHit(state, sh.owner, state.buildings.get(sh.bid)); } }
  }
}
// where a tower trebuchet's chosen target is now ({ x, y, bid }), or null: none set, gone, or out of its reach (then it
// picks its own targets until the chosen one comes back into range; a target that is gone is forgotten)
function trebTarget(state, b) {
  const t = b.treb && b.treb.target; if (!t) return null;
  const T = TREBUCHET, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  let x = t.x, y = t.y, bid = 0;
  if (t.unit) { const u = state.units.get(t.unit); if (!u || u.hp <= 0) { b.treb.target = null; return null; } x = u.x; y = u.y; }
  else if (t.b) { const tb = state.buildings.get(t.b); if (!tb) { b.treb.target = null; return null; } x = tb.x + tb.w / 2; y = tb.y + tb.h / 2; bid = tb.id; }
  const d = hypot(x - cx, y - cy); if (d < T.min || d > T.range) return null;
  return { x, y, bid };
}
// the lord tells a tower trebuchet what to shoot: { unit: id } | { b: id } | { x, y } | null (back to choosing itself)
export function setTrebTarget(state, b, target) {
  if (!b || !b.treb) return { ok: false, reason: 'No trebuchet on this tower' };
  if (!target) { b.treb.target = null; return { ok: true }; }
  const T = TREBUCHET, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  let x = target.x, y = target.y;
  if (target.unit) { const u = state.units.get(target.unit); if (!u) return { ok: false }; x = u.x; y = u.y; }
  if (target.b) { const tb = state.buildings.get(target.b); if (!tb) return { ok: false }; x = tb.x + tb.w / 2; y = tb.y + tb.h / 2; }
  const d = hypot(x - cx, y - cy);
  if (d < T.min) return { ok: false, reason: `Too close: the trebuchet throws ${T.min}–${T.range} tiles` };
  b.treb.target = { ...target }; b.treb.cd = Math.min(b.treb.cd, 1.5);
  return { ok: true, far: d > T.range };
}

// ---------- slaves with torches (realm.js TORCH) ----------
const RUNNER = { ...UNITS.slave, speed: UNITS.slave.speed * 1.4 };
// the nearest thing that burns around him which no other slave of his lord is already running for
function torchNext(state, u, R) {
  const taken = new Set(); for (const o of state.units.values()) if (o !== u && o.lt && o.owner === u.owner) taken.add(o.ob);
  const ok = (b) => canBurn(state, b) && canReachBuilding(state, u.owner, u.x, u.y, b);
  return nearestBuilding(state, u, R, (b) => !taken.has(b.id) && ok(b)) || nearestBuilding(state, u, R, ok);
}
// true while he is busy with it; u.lt: torch in hand (drawn by render.js), u.tch: seconds spent lighting this building
function torchRun(state, u, def, dt) {
  const b = state.buildings.get(u.ob);
  if (b ? !FLAMMABLE.has(b.type) : !u.lt) { u.lt = 0; return false; } // stone: he hacks at it like anyone else
  if (!canBurn(state, b)) { // alight, soaked or gone: on to the next one
    const n = torchNext(state, u, TORCH.next); u.tch = 0;
    if (n) { u.ob = n.id; u.lt = 1; u.blk = 0; u.alt = 0; u.pk = 0; u.path = null; u.arr = false; return true; }
    u.lt = 0; if (isHuman(state, u.owner)) { holdHere(u); return true; }
    const k = chooseObjective(state, u); if (k && k !== u.ob) { u.ob = k; u.blk = 0; u.alt = 0; u.pk = 0; u.path = null; u.arr = false; } else holdHere(u);
    return true;
  }
  u.lt = 1;
  const d = rectDist(u.x, u.y, b); if (d > def.range - 0.1) { u.tch = 0; return false; } // still running (engageBuilding)
  u.path = null; u.anim = 'attack'; u.stuckT = 0; u.arr = true; // he holds the torch to the wall
  u.dir = atan2(Math.min(Math.max(u.y, b.y), b.y + b.h) - u.y, Math.min(Math.max(u.x, b.x), b.x + b.w) - u.x);
  u.tch = (u.tch || 0) + dt;
  if (u.tch >= TORCH.time) { u.tch = 0; u.didT = state.time; b.lastHit = state.time; ignite(state, b, u.owner); }
  return true;
}

function chooseObjective(state, u) {
  const objective=state.buildings.get(u.objective);
  if (objective && foe(state,u.owner,objective.owner)) return objective.id;
  u.objective=0;
  let keep = u.tko !== undefined && foe(state,u.owner,u.tko) ? state.buildings.get(state.keepId[u.tko]) : null;
  if (!keep) { let bd = 1e9; for (const o of G.foes[u.owner]) { const k = state.buildings.get(state.keepId[o]); if (k) { const d = rectDist(u.x, u.y, k); if (d < bd) { bd = d; keep = k; } } } } // his target fell: the nearest foe
  if (UNITS[u.kind].torch) { const b = torchNext(state, u, 30); if (b) return b.id; }
  if (u.role === 'raid') {
    const b = nearestBuilding(state, u, 16, b => b.type!=='road' && b.type!=='aqueduct' && !(b.type==='canal' && moated(state)) && !isFort(b) && b.type !== 'keep' && !BUILDINGS[b.type].trap && b.type !== 'pitch' && canReachBuilding(state, u.owner, u.x, u.y, b));
    if (b) return b.id;
  }
  return keep ? keep.id : 0;
}

function strikeBuilding(state, target, damage, owner, def) {
  if (damageBuilding(state, target.id, damage)) return;
  if (def.siege && def.ranged) naphthaHit(state, owner, target);
  else if (!def.siege && !def.big && FLAMMABLE.has(target.type) && rand(state) < (def === UNITS.archer && rlvl(state, owner, 'firearrows') ? FIRE_ARROW.torch : FIRE.torch)) ignite(state, target, owner);
}

function engageBuilding(state, mil, u, def, dt) {
  const ob = state.buildings.get(u.ob);
  if (!ob || !foe(state,u.owner,ob.owner)) {
    const next = !isHuman(state, u.owner) ? chooseObjective(state, u) : 0;
    if (!next) { holdHere(u); return; }
    u.ob = next; u.blk = 0; u.alt = 0; u.pk = 0; u.path = null; u.arr = false;
    return;
  }
  if (u.alt && (!state.buildings.has(u.alt) || !foe(state,u.owner,state.buildings.get(u.alt).owner))) { u.alt = 0; u.pk = 0; u.arr = false; }
  if (u.blk && (!state.buildings.has(u.blk) || !foe(state,u.owner,state.buildings.get(u.blk).owner))) { u.blk = 0; u.pk = 0; u.arr = false; }
  // the walls changed (a gate fell, a tower docked) while he was hacking at something in the way: take the open way in
  if ((u.blk || u.alt) && u.navAt !== state.navVersion && state.time >= (u.navT || 0)) {
    u.navT = state.time + 0.8 + (u.id % 5) * 0.1;
    const r = getRoute(state, mil, u, ob);
    if (r) { u.navAt = state.navVersion; if (!r.fail && !r.blk) { u.blk = 0; u.alt = 0; u.pk = 0; u.arr = false; u.path = null; u.ramT = state.time + 1; } }
  }
  // a rival's rams go for fortifications first, his war elephants for the gates, but only while there is no open way to the
  // goal; your own engines attack what you point them at (and whatever stands in the way)
  if ((def.siege || def.gateRam) && !isHuman(state, u.owner) && !u.alt && state.time >= (u.ramT || 0)) {
    u.ramT = state.time + 1;
    const way = getRoute(state, mil, u, ob), open = way && !way.fail && !way.blk;
    const cur = u.blk ? state.buildings.get(u.blk) : null;
    if (way && !open && !(cur && (def.gateRam ? GATES[cur.type] : isFort(cur)))) {
      const f = nearestBuilding(state, u, 8, b => (def.dock ? isDockable(b) : def.gateRam ? GATES[b.type] : isFort(b)) && canReachBuilding(state, u.owner, u.x, u.y, b));
      if (f) { u.alt = f.id; u.pk = 0; u.arr = false; }
    }
  }
  const goal = (u.alt && state.buildings.get(u.alt)) || ob;
  let target = goal === ob ? ((u.blk && state.buildings.get(u.blk)) || ob) : goal;
  if (target !== ob && def.ranged && isMoat(state, target) && rectDist(u.x, u.y, ob) <= unitRange(state, u, def) - 0.5) target = ob; // he shoots across the water
  const d = rectDist(u.x, u.y, target), moat = isMoat(state, target);
  u.earth = moat && def.dig ? 1 : 0;
  if (moat && (def.dig ? d <= FILL.reach && fillIn(state, u, target, dt) : waitAtBank(state, u, def, ob, target, d))) return;
  const reach = def.ranged ? unitRange(state, u, def) - 0.5 : def.range - 0.3;
  if (d <= reach && def.dock) { // siege tower: dock against a wall; anything else, look for a wall section close by
    if (isDockable(target)) dock(state, mil, u, target);
    else { const w = nearestBuilding(state, u, 7, (b) => isDockable(b) && !b.dock && canReachBuilding(state, u.owner, u.x, u.y, b)); if (w && w.id !== u.alt) { u.alt = w.id; u.pk = 0; u.arr = false; } else holdHere(u); }
    return;
  }
  if (d <= reach && def.engineer && !u.sj && u.sapper) {
    if (!isHuman(state, u.owner) && u.sapper === 'ladder' && !isDockable(target)) u.sapper = 'tunnel';
    const status = sap(state, u, target, dt);
    if (status === 'done') {
      holdHere(u);
      if (u.wave && !isHuman(state, u.owner)) {
        u.sapper = 'attack'; u.ob = chooseObjective(state, u);
        if (u.ob) u.ord = ATKB;
      }
    }
    if (status) return;
  }
  if (d <= reach && def.pack && !setUp(state, u, def)) { u.path = null; u.stuckT = 0; u.arr = true; return; } // in reach: set up first
  if (d <= reach) {
    if (SIEGE_SHOT[u.kind] && u.ammo === 0) { u.anim = 'idle'; return; }
    u.path = null; beginAttack(u, -target.id, false); u.stuckT = 0; u.arr = true;
    const cx = Math.min(Math.max(u.x, target.x), target.x + target.w), cy = Math.min(Math.max(u.y, target.y), target.y + target.h);
    if (d > 1e-4) u.dir = atan2(cy - u.y, cx - u.x);
    if (u.cd <= 0) {
      if (SIEGE_SHOT[u.kind] && !consumeRound(state, u)) return;
      u.cd = def.siege ? reloadOf(state, u.owner, def.cd) : paceOf(state, u, def);
      const torch = u.kind === 'archer' && FLAMMABLE.has(target.type) && rlvl(state, u.owner, 'firearrows'); // burning arrows are of use against a palisade
      const hurt = strikePower(u) * (def.siege ? batter(state, u.owner) : drumPower(state, u)) * def.bdmg * (target.type === 'keep' ? KEEP_DMG[u.kind] ?? 1 : GATES[target.type] && GATE_DMG[u.kind] !== undefined ? GATE_DMG[u.kind] : isFort(target) && FORT_DMG[u.kind] !== undefined && !torch ? FORT_DMG[u.kind] : 1);
      if (hurt > 0) {
        u.didT = state.time;
        if (def.ranged) {
          const to = [target.x + target.w / 2, target.y + target.h / 2], distance = dist(u.x, u.y, ...to);
          const flight = def.siege ? Math.max(0.6, distance / 7) : Math.max(0.18, distance / 16);
          const due = state.time + flight + (def.siege ? launchDelay : 0);
          (mil.projectiles ||= []).push({ due, building: target.id, damage: hurt, owner: u.owner, kind: u.kind });
          emit(state, { type: def.siege ? 'boulder' : 'arrow', source: u.id, from: [u.x, u.y], to, owner: u.owner, flight, due });
        } else {
          emit(state, { type: 'hit', x: cx, y: cy, dx: cx - u.x, dy: cy - u.y,
            btype: target.type, attacker: u.kind });
          strikeBuilding(state, target, hurt, u.owner, def);
        }
      } // didT: he is getting somewhere (enemy-ai.js checkRetreat)
    }
    return;
  }
  if (def.ranged && onTower(state, u) && !isHuman(state, u.owner)) return;
  const key = 2000000 + goal.id;
  if (u.pk !== key) {
    if (state.time < u.repT) {
      if (state.time+.2>=u.repT) anticipate(state,u.x,u.y,0,0,{owner:u.owner,building:goal,climb:climbs(u)});
      return;
    }
    const r = getRoute(state, mil, u, goal);
    if (!r) return;
    if (r.fail) { u.repT = state.time + 2; if (goal !== ob) u.alt = 0; return; }
    if (goal !== ob && r.blk) { u.alt = 0; u.ramT = state.time + 3; return; } // chosen side target is walled off: forget it
    u.pk = key; u.arr = false; u.stuckT = 0;
    if (goal === ob) u.blk = r.blk;
    setPath(u, r.path);
    if (!r.path.length) { u.path = null; u.arr = true; }
    return;
  }
  if (!u.arr) {
    const r = follow(state, u, dt, moveSpeed(u, def));
    if (r === -1) { u.pk = 0; u.repT = state.time + 0.2; }
    else if (r === 1) u.arr = true;
    return;
  }
  // arrived at the end of the route but not in reach (crowded): shuffle closer, or pick something else nearby to hit
  const cx = Math.min(Math.max(u.x, target.x), target.x + target.w), cy = Math.min(Math.max(u.y, target.y), target.y + target.h);
  stepToward(state, u, cx, cy, moveSpeed(u, def) * dt);
  u.stuckT += dt;
  if (u.stuckT > 1.2 && !def.ranged) {
    const other = nearestBuilding(state, u, reach + 1.2, b => b !== target && (BUILDINGS[b.type].passable !== 'all'));
    if (other && goal === ob) { u.alt = other.id; u.pk = 0; u.arr = false; u.stuckT = 0; u.ramT = state.time + 1; return; }
  }
  if (u.stuckT > 4) { u.pk = 0; u.alt = 0; u.arr = false; u.stuckT = 0; }
}

// ---------- packing (Age of Empires trebuchet): packed on its wagon it travels but cannot throw; set up it throws but
// cannot move. Switching takes def.pack seconds either way and happens by itself: an order to move packs it up, a target
// in reach sets it up. u.packed: true on the wagon; u.packT > 0 while the crew is at work, toward u.packTo.
function startPack(state, u, def, packed) {
  const T = def.pack * (u.greased ? 1 - RESEARCH.axles.per : 1);
  if (u.packT > 0) { if (u.packTo === packed) return; u.packT = Math.max(0, T - u.packT); u.packTo = packed; return; } // turn round halfway: undo what's done
  if (!!u.packed === packed) return;
  u.packT = T; u.packTo = packed; emit(state, { type: 'pack', id: u.id, packed });
}
function setUp(state, u, def) { if (!u.packed && !(u.packT > 0)) return true; startPack(state, u, def, false); return false; }
export function orderPack(state, unitIds, packed) {
  let n = 0; for (const id of unitIds) { const u = state.units.get(id), def = u && UNITS[u.kind]; if (!def || !def.pack) continue;
    if (packed) { u.tu = 0; if (u.ord === ATKB || u.ord === ATKU) holdHere(u); } else { u.path = null; holdHere(u); }
    startPack(state, u, def, packed); n++; }
  return n;
}
function stepUnit(state, mil, u, dt) {
  const def = UNITS[u.kind];
  if (def.siege && !u.greased && rlvl(state, u.owner, 'axles')) u.greased = 1;
  if (def.pack && u.packT > 0) { // the crew is (un)packing: nothing else happens
    if (!u.packTo && u.ord === MOVE) startPack(state, u, def, true); // told to move while setting up: put back what was unpacked so far and go
    u.anim = 'idle'; u.packT -= dt; if (u.cd > 0) u.cd -= dt;
    if (u.packT <= 0) { u.packT = 0; u.packed = u.packTo; u.cd = Math.max(u.cd, u.packed ? 0 : 1.5); }
    return;
  }
  if (def.pack) { // an engine that is set up and wants to go somewhere packs up first
    if (u.escort) keepUp(state, u, dt);
    const ox = u.x, oy = u.y; stepUnit0(state, mil, u, dt, def);
    if (!u.packed && (u.x !== ox || u.y !== oy)) { u.x = ox; u.y = oy; u.anim = 'idle'; startPack(state, u, def, true); }
    return;
  }
  if (u.escort) keepUp(state, u, dt);
  stepUnit0(state, mil, u, dt, def);
  if (def.drum) beatDrum(state, u, dt);
}
// a catapult or trebuchet ordered to attack soldiers: it rolls into range, sets up and lobs stones that hurt everyone
// around the spot where they land (SIEGE_SHOT). A target that walks a little out of reach is waited for, not chased.
function bombard(state, mil, u, def, dt) {
  const t = state.units.get(u.ou), S = SIEGE_SHOT[u.kind]; if (!t || t.hp <= 0) { holdHere(u); return; }
  const d = dist(u.x, u.y, t.x, t.y), R = def.range, up = !def.pack || (!u.packed && !(u.packT > 0));
  if (d > R && !(up && def.pack && d <= R + 3)) {
    if (goTo(state, mil, u, dt, t.x, t.y, 1000000 + t.id, true, moveSpeed(u, def)) === -1) holdHere(u);
    return;
  }
  u.path = null; u.pk = 0; if (d > 1e-4) u.dir = atan2(t.y - u.y, t.x - u.x);
  if (def.pack && !setUp(state, u, def)) return;
  if (d > R || d < S.min || u.ammo === 0) return; // too far or too close for now
  u.anim = 'attack'; if (u.cd > 0) return;
  if (!consumeRound(state, u)) return;
  u.cd = reloadOf(state, u.owner, def.cd); u.didT = state.time;
  const fl = Math.max(0.6, d / 7) + launchDelay, tx = t.x + (rand(state) - 0.5) * S.miss, ty = t.y + (rand(state) - 0.5) * S.miss;
  (mil.shots || (mil.shots = [])).push({ x: tx, y: ty, t: state.time + fl, owner: u.owner, dmg: modern(state) ? strike(state, u) : S.dmg * (rlvl(state, u.owner, 'naphtha') ? 1.4 : 1), splash: S.splash });
  emit(state, { type: 'boulder', source:u.id, from: [u.x, u.y], to: [tx, ty], owner: u.owner, flight:fl-launchDelay, due:state.time+fl });
}
// horse archers keep their distance: between two arrows they ride away from any blade that comes close (not when told to
// hold ground, never further than SKIRMISH.leash tiles from their post, and only until the horse is winded)
const SKIRMISH = { near: 3, leash: 14, wind: 5, rest: 0.35 }; // wind: seconds of retreat before the horse is blown; rest: seconds of it regained per second
function skirmish(state, u, def, dt) {
  if (u.wind === undefined) u.wind = SKIRMISH.wind;
  if (u.blown && u.wind >= SKIRMISH.wind * 0.6) u.blown = false;
  if (u.blown || !u.sk) u.wind = Math.min(SKIRMISH.wind, u.wind + SKIRMISH.rest * dt);
  if (u.blown || !(u.cd > 0.3) || (u.ord === MOVE && !u.amove && isHuman(state, u.owner))) return false;
  if ((u.skT = (u.skT || 0) - dt) <= 0) {
    u.skT = 0.25; u.sk = null; let bd = SKIRMISH.near, best = null;
    const bx0 = Math.max(0, (u.x - bd) >> 2), bx1 = Math.min(NB - 1, (u.x + bd) >> 2), by0 = Math.max(0, (u.y - bd) >> 2), by1 = Math.min(NB - 1, (u.y + bd) >> 2);
    for (const fo of G.foes[u.owner]) for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (const t of G.sold[fo][bx + by * NB]) {
      const td = UNITS[t.kind]; if (t.hp <= 0 || td.ranged || !td.dmg || onHigh(state, t)) continue;
      const d = dist(u.x, u.y, t.x, t.y); if (d < bd) { bd = d; best = t; }
    }
    if (best && !(u.ord === HOLD && dist(u.x, u.y, u.hx, u.hy) > SKIRMISH.leash)) { const d = bd || 1; u.sk = [u.x + (u.x - best.x) / d * 5, u.y + (u.y - best.y) / d * 5]; }
  }
  if (!u.sk) return false;
  u.path = null; u.pk = 0;
  u.wind -= dt; if (u.wind <= 0) { u.blown = true; u.sk = null; }
  return u.sk ? stepToward(state, u, u.sk[0], u.sk[1], moveSpeed(u, def) * dt) : false;
}
function stepUnit0(state, mil, u, dt, def) {
  u.anim = 'idle';
  if (u.cd > 0) u.cd -= dt;
  if (u.volley) {
    const target = state.units.get(u.volley.id);
    if (target && foe(state, target.owner, u.owner) && dist(u.x, u.y, target.x, target.y) <= unitRange(state, u, def) + 1) {
      u.anim = 'attack'; u.dir = atan2(target.y - u.y, target.x - u.x);
      u.cd = Math.max(0, u.volley.due - state.time);
      if (state.time + 1e-8 >= u.volley.due) {
        looseArrow(state, [u.x, u.y], target, u.owner, u.kind, (u.volley.k || 1.55) * (modern(state) ? strike(state, u, drumPower(state, u)) : def.dmg * strikePower(u) * drumPower(state, u)), u.id, -1, u.volley.k ? CRIES.volley.shock : 0);
        if (u.volley.lead) emit(state, { type: 'salvo', x: u.x, y: u.y, owner: u.owner });
        u.didT = state.time; u.cd = paceOf(state, u, def); u.volley = null;
      }
      return;
    }
    u.volley = null;
  }
  if (u.lt && u.ord !== ATKB) { u.lt = 0; u.tch = 0; }
  if (u.earth && u.ord !== ATKB) u.earth = 0;
  if (u.ord === ATKU && SIEGE_SHOT[u.kind]) { bombard(state, mil, u, def, dt); return; } // a catapult or trebuchet told to shoot at troops
  u.scanT -= dt;
  if (u.scanT <= 0) { u.scanT += SCAN_EVERY; if (u.scanT < 0) u.scanT = SCAN_EVERY; scan(state, mil, u, def); }
  if (holding(state, u) && !u.tu) return; // feet planted, whatever he was told before
  if (def.drum && accompany(state, mil, u, def, dt)) return;
  if (def.skirmish && u.stance !== 'hold' && u.ord !== ATKB && skirmish(state, u, def, dt)) return;
  if (u.tu) {
    const t = state.units.get(u.tu);
    if (!t) { u.tu = 0; u.scanT = Math.min(u.scanT, 0.05); if (u.pk >= 1000000 && u.pk < 2000000) { u.pk = 0; u.path = null; } }
    else if (engageUnit(state, mil, u, def, t, dt)) return;
  }
  switch (u.ord) {
    case ATKB: if (!(def.torch && torchRun(state, u, def, dt))) engageBuilding(state, mil, u, u.lt ? RUNNER : def, dt); return;
    case ATKU:
      if (!state.units.has(u.ou)) holdHere(u);
      else u.tu = u.ou;
      return;
    case MOVE: {
      const kb = u.kin ? state.buildings.get(u.kin) : null;
      if (kb && kb.owner === u.owner) { // manning the keep: walk to its foot, then up the inner stair onto the roof terrace slot
        if (buildingAt(state, Math.floor(u.x), Math.floor(u.y)) !== kb) {
          if (!u.kx) { const f = keepFoot(state, u, kb); if (!f) { u.kin = 0; holdHere(u); return; } u.kx = f[0]; u.ky = f[1]; }
          const r = goTo(state, mil, u, dt, u.kx, u.ky, 4000000 + kb.id, false, moveSpeed(u, def));
          if (r === -1) { u.kin = 0; holdHere(u); return; }
          if (r !== 1) return;
        }
        u.x = u.dx; u.y = u.dy; u.kin = 0; u.kx = 0; u.ord = HOLD; u.hx = u.dx; u.hy = u.dy; u.pk = 0; u.path = null; refreshTower(state, u);
        return;
      }
      const r = goTo(state, mil, u, dt, u.dx, u.dy, 3000000 + idx(Math.floor(u.dx), Math.floor(u.dy)), false, moveSpeed(u, def));
      if (r === 1) { u.ord = HOLD; u.hx = u.dx; u.hy = u.dy; u.pk = 0; u.path = null; refreshTower(state, u); }
      else if (r === -1) holdHere(u);
      return;
    }
    default: // HOLD: drift back to the post, then face the way the formation looks
      if (def.dig && !u.tu && (slaveWork(state, mil, u, def, dt) || refillWork(state, mil, u, def, dt))) return; // slaves dig canals near their post
      if (def.prospect && !u.escort && u.stance !== 'hold' && prospectorWork(state, mil, u, def, dt)) return; // prospectors search the dunes round their post
      if (def.worm && !u.escort && u.stance !== 'hold' && wormWork(state, mil, u, def, dt)) return; // a Ramlak digs spice round its post
      if (def.engineer && u.sj && !u.tu && engineerWork(state, mil, u, def, dt)) return; // engineers building an engine at the workshop
      if (u.face != null && !u.tu && dist(u.x, u.y, u.hx, u.hy) <= 0.3) u.dir = u.face;
      if (u.escort) { // keep his place: at the leader's pace when near, as fast as he can when he has fallen behind
        const d = dist(u.x, u.y, u.hx, u.hy), v = moveSpeed(u, def);
        if (d > (u.es.v ? 0.12 : 0.3)) goTo(state, mil, u, dt, u.hx, u.hy, 8000000 + u.escort, false, u.es.v && d < 1.5 ? Math.min(v, u.es.v * (0.7 + 0.8 * d)) : v);
        return;
      }
      if (dist(u.x, u.y, u.hx, u.hy) > 0.3 && !onTower(state, u)) {
        const r = goTo(state, mil, u, dt, u.hx, u.hy, 4000000 + idx(Math.floor(u.hx), Math.floor(u.hy)), false, moveSpeed(u, def));
        if (r === -1) { u.hx = u.x; u.hy = u.y; u.pk = 0; }
      }
  }
}

// ---------- following (Follow, then right-click a friend) ----------
// A follower stands guard over a post that travels with his leader: he marches along behind, fights what threatens him as
// his stance allows, and comes back to his place. u.escort: the leader; u.es: { side, back } his place behind him, { face }
// the way they are going, { ax, ay } where that was last measured, { x, y, v } the leader's last step and pace.
const TURN = 0.7;                  // tiles the leader walks before his followers take up the new direction
export function orderFollow(state, unitIds, leadId) {
  ensureMil(state);
  const lead = state.units.get(leadId);
  if (!lead || lead.hp <= 0) return { ok: false, reason: 'Choose a unit to follow.' };
  let units = militaryUnits(state, unitIds).filter((u) => u.id !== lead.id && u.hp > 0 && !u.routUntil);
  if (units.some((u) => foe(state, u.owner, lead.owner))) return { ok: false, reason: 'They can only follow a friend.' };
  // never in a ring: if he is himself on the heels of one of these, he takes the lead now. An ally keeps his own orders
  const group = new Set(units.map((u) => u.id));
  for (let t = lead, seen = new Set(); t && !seen.has(t.id); t = state.units.get(t.escort)) {
    seen.add(t.id); if (!group.has(t.id)) continue;
    if (lead.owner === t.owner) holdHere(lead); else units = units.filter((u) => u !== t);
    break;
  }
  if (!units.length) return { ok: false, reason: 'A unit cannot follow itself.' };
  dropOrders(state, units.map((u) => u.id));
  const room = (u) => (UNITS[u.kind].siege || UNITS[u.kind].big ? 1.7 : UNITS[u.kind].mounted ? 1.2 : 0.8);
  const gap = Math.max(...units.map(room)), files = units.length < 3 ? units.length : Math.min(8, Math.max(3, Math.ceil(Math.sqrt(units.length * 1.5))));
  let back = 0.45 + (room(lead) + gap) / 2; // behind him, and behind those who follow him already
  for (const o of state.units.values()) if (o.escort === lead.id && !group.has(o.id)) back = Math.max(back, o.es.back + gap);
  const face = lead.dir ?? 0, rx = -sin(face), ry = cos(face);
  units.sort((a, b) => (UNITS[a.kind].ranged || UNITS[a.kind].siege || UNITS[a.kind].healer ? 1 : 0) - (UNITS[b.kind].ranged || UNITS[b.kind].siege || UNITS[b.kind].healer ? 1 : 0) || a.id - b.id);
  for (let r = 0; r * files < units.length; r++) { // from left to right as they stand, so nobody has to cross over
    const row = units.slice(r * files, (r + 1) * files).sort((a, b) => (a.x - b.x) * rx + (a.y - b.y) * ry || a.id - b.id);
    row.forEach((u, i) => {
      clearOrders(u); u.ord = HOLD; u.hx = u.x; u.hy = u.y; u.repT = state.time + (i % 10) * 0.01; u.escort = lead.id;
      u.es = { side: (i - (row.length - 1) / 2) * gap, back: back + r * gap, face, ax: lead.x, ay: lead.y, x: lead.x, y: lead.y, v: 0 };
    });
  }
  return { ok: true, sent: units.length };
}
// where his place is now. The leader fell, left the map or changed sides: he holds where he stands
function keepUp(state, u, dt) {
  const t = state.units.get(u.escort), e = u.es;
  if (!e || !t || t.hp <= 0 || foe(state, u.owner, t.owner)) { holdHere(u); return; }
  const step = dist(t.x, t.y, e.x, e.y); e.x = t.x; e.y = t.y;
  e.v += ((step < 1 ? step / dt : 0) - e.v) * Math.min(1, dt * 6); if (e.v < 0.02) e.v = 0;
  if (dist(t.x, t.y, e.ax, e.ay) > TURN) { e.face = atan2(t.y - e.ay, t.x - e.ax); e.ax = t.x; e.ay = t.y; }
  const c = cos(e.face), s = sin(e.face), ok = (x, y) => inBounds(Math.floor(x), Math.floor(y)) && canReachTile(state, u.owner, u.x, u.y, x, y, false, climbs(u));
  const x = t.x - c * e.back - s * e.side, y = t.y - s * e.back + c * e.side;
  if (ok(x, y)) { u.hx = x; u.hy = y; }
  else if (dist(u.x, u.y, t.x, t.y) > 1.5 && ok(t.x, t.y)) { u.hx = t.x; u.hy = t.y; } // no room beside him (a bridge, a gate): in his steps
  else { u.hx = u.x; u.hy = u.y; }
  u.face = e.v ? null : t.dir ?? null;
}

const SIEGE_M = 40;                // a siege engine in the crowd: nobody shoves it along
const mass = (u) => (UNITS[u.kind].siege ? SIEGE_M : UNITS[u.kind].big ? BIG_M : 1);
const planted = (u) => (UNITS[u.kind].pack && (!u.packed || u.packT > 0)) || !!u.docked;
function separate(state, dt) {
  const head = G.head, list = G.list, next = G.next;
  head.fill(-1); next.length = list.length;
  for (let i = 0; i < list.length; i++) {
    const u = list[i];
    if (u.hp <= 0 || (u.tw && u.ord === HOLD)) { next[i] = -2; continue; }
    const ti = idx(Math.min(MAP_W - 1, Math.max(0, Math.floor(u.x))), Math.min(MAP_H - 1, Math.max(0, Math.floor(u.y))));
    next[i] = head[ti]; head[ti] = i;
  }
  const k = Math.min(1, dt * 5);
  for (let i = 0; i < list.length; i++) {
    if (next[i] === -2 || planted(list[i])) continue; // an engine that is set up stands where it is: people walk round it
    const u = list[i], tx = Math.floor(u.x), ty = Math.floor(u.y), ub = UNITS[u.kind].big;
    let px = 0, py = 0;
    for (let y = Math.max(0, ty - 1); y <= Math.min(MAP_H - 1, ty + 1); y++) for (let x = Math.max(0, tx - 1); x <= Math.min(MAP_W - 1, tx + 1); x++) {
      for (let j = head[idx(x, y)]; j >= 0; j = next[j]) {
        if (j === i) continue;
        const o = list[j]; let dx = u.x - o.x, dy = u.y - o.y; const d2 = dx * dx + dy * dy;
        const ob = UNITS[o.kind].big, R = ub || ob ? (ub ? BIG_R : SEP_R / 2) + (ob ? BIG_R : SEP_R / 2) : SEP_R;
        if (d2 >= R * R) continue;
        // heavy beasts shoulder men aside and are barely moved themselves; a siege engine is heavier still
        const mu = mass(u), mo = mass(o), w = 2 * mo / (mu + mo);
        let d = Math.sqrt(d2);
        if (d < 1e-3) { const a = ((u.id * 2654435761) >>> 0) / 4294967296 * 6.283 + (u.id > o.id ? 0 : 3.1416); dx = cos(a); dy = sin(a); d = 1; px += dx * R * w; py += dy * R * w; continue; }
        const f = (R - d) / d * w; px += dx * f; py += dy * f;
      }
    }
    if (!px && !py) continue;
    let mx = px * k, my = py * k; const m = hypot(mx, my), cap = 2.0 * dt;
    if (m > cap) { mx *= cap / m; my *= cap / m; }
    const nx = u.x + mx, ny = u.y + my, ntx = Math.floor(nx), nty = Math.floor(ny);
    if (ntx === tx && nty === ty) { u.x = nx; u.y = ny; }
    else if (passStep(state, u, tx, ty, ntx, nty) && (ntx === tx || nty === ty || (passStep(state, u, tx, ty, ntx, ty) && passStep(state, u, tx, ty, tx, nty)))) {
      const b = buildingAt(state, ntx, nty);
      if (!(b && GARRISON[b.type])) { u.x = nx; u.y = ny; } // don't get shoved onto towers
    }
  }
}

export function keepRange(state,k) {
  return (k.ark ? ARK_FIRE : KEEP_FIRE).range + RESEARCH.astronomy.per * rlvl(state,k.owner,'astronomy') + 1.5;
}
function keepFire(state, mil, dt) {
  for (const L of state.lords) {
    const o = L.owner;
    mil.keepCd[o] -= dt; if (mil.keepCd[o] > 0) continue;
    const k = state.buildings.get(state.keepId[o]); if (!k) continue;
    const F = k.ark ? ARK_FIRE : KEEP_FIRE; // the Ark citadel: a bigger garrison on a higher mound
    const cx = k.x + k.w / 2, cy = k.y + k.h / 2, R = keepRange(state,k);
    let best = null, bd = R * R;
    const bx0 = Math.max(0, (cx - R) >> 2), bx1 = Math.min(NB - 1, (cx + R) >> 2), by0 = Math.max(0, (cy - R) >> 2), by1 = Math.min(NB - 1, (cy + R) >> 2);
    for (const fo of G.foes[o]) for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (const t of G.sold[fo][bx + by * NB]) {
      if (t.hp <= 0) continue; const d2 = sq(t.x - cx) + sq(t.y - cy); if (d2 < bd) { bd = d2; best = t; }
    }
    if (!best) { mil.keepCd[o] = 0.25; continue; }
    mil.keepCd[o] = F.cd;
    looseArrow(state, [cx, cy], best, o, null, modern(state) ? fortArrow(state, o, F.dmg) : F.dmg);
  }
}

// ---------- the war elephant's howdah ----------
// Up to HOWDAH.max archers climb into a war elephant's howdah (right-click the elephant with archers selected). Aboard
// they leave the map: the elephant carries them (mil.howdah[elephant id] = { owner, x, y, riders: [{ hp, cd }] }), and
// each shoots from up there with its own reload, HOWDAH.range tiles further than on foot, and can't be hit. They climb
// down when told to (unloadHowdah) or when the elephant falls. u.howdah = how many ride (for the renderer and the UI).
export const HOWDAH = { max: 3, range: 1, kinds: { archer: 1 }, reach: 1.6 };
const howdahOf = (mil, id) => (mil.howdah || (mil.howdah = {}))[id];
export function howdahRiders(state, id) { const m = ensureMil(state), h = howdahOf(m, id); return h ? h.riders.length : 0; }
export function orderBoard(state, unitIds, elId) {
  const mil = ensureMil(state), el = state.units.get(elId);
  if (!el || el.kind !== 'warelephant' || el.hp <= 0) return { ok: false, reason: 'Archers can only climb onto a war elephant' };
  const archers = militaryUnits(state, unitIds).filter((u) => HOWDAH.kinds[u.kind] && u.owner === el.owner);
  if (!archers.length) return { ok: false, reason: 'Only archers ride in the howdah' };
  let free = HOWDAH.max - howdahRiders(state, el.id);
  for (const o of state.units.values()) if (o.board === el.id && !archers.includes(o)) free--;
  if (free <= 0) return { ok: false, reason: `The howdah is full (${HOWDAH.max} archers)` };
  archers.sort((a, b) => hypot(a.x - el.x, a.y - el.y) - hypot(b.x - el.x, b.y - el.y));
  const go = archers.slice(0, free);
  for (const u of go) { orderMove(state, [u.id], el.x, el.y); u.board = el.id; u.boardT = state.time; }
  return { ok: true, n: go.length, left: archers.length - go.length, ids: go.map((u) => u.id) };
}
export function unloadHowdah(state, elId) {
  const mil = ensureMil(state), h = howdahOf(mil, elId); if (!h || !h.riders.length) return 0;
  const el = state.units.get(elId), x = el ? el.x : h.x, y = el ? el.y : h.y, n = h.riders.length;
  h.riders.forEach((r, i) => {
    const a = (i / n) * Math.PI * 2 + 0.4, e = spawnUnit(state, 'archer', h.owner, x + cos(a) * 0.9, y + sin(a) * 0.9);
    initUnit(state, e); e.hp = Math.max(1, Math.min(e.maxHp || UNITS.archer.hp, r.hp));
    if (h.wave) { e.wave = h.wave; e.tko = h.tko; } // a rival's riders fight on with the army they marched with
  });
  h.riders = []; delete mil.howdah[elId]; if (el) el.howdah = 0;
  return n;
}
function stepHowdahs(state, mil, dt) {
  // archers on their way up: board once they reach the elephant (re-aimed at it while it moves)
  for (const u of G.list) {
    if (!u.board || u.hp <= 0) continue;
    const el = state.units.get(u.board);
    if (!el || el.hp <= 0 || howdahRiders(state, el.id) >= HOWDAH.max) { u.board = 0; continue; }
    if (hypot(el.x - u.x, el.y - u.y) <= HOWDAH.reach) {
      const h = howdahOf(mil, el.id) || (mil.howdah[el.id] = { owner: el.owner, x: el.x, y: el.y, riders: [] });
      h.riders.push({ hp: u.hp, cd: 0.5 + h.riders.length * 0.3 }); el.howdah = h.riders.length;
      removeUnit(state, u.id); emit(state, { type: 'board', id: el.id, x: el.x, y: el.y, owner: el.owner });
      continue;
    }
    if (state.time - (u.boardT || 0) > 0.6) { const id = u.board; orderMove(state, [u.id], el.x, el.y); u.board = id; u.boardT = state.time; }
  }
  if (!mil.howdah) return;
  for (const id in mil.howdah) {
    const h = mil.howdah[id], el = state.units.get(+id);
    if (!el || el.hp <= 0) { unloadHowdah(state, +id); continue; } // the elephant fell: its archers jump down
    h.x = el.x; h.y = el.y; el.howdah = h.riders.length; h.wave = el.wave || 0; h.tko = el.tko;
    const def = UNITS.archer, R = def.range + HOWDAH.range + RESEARCH.astronomy.per * rlvl(state, h.owner, 'astronomy');
    for (const r of h.riders) {
      r.cd -= dt; if (r.cd > 0) continue;
      let best = null, bd = R * R;
      const bx0 = Math.max(0, (el.x - R) >> 2), bx1 = Math.min(NB - 1, (el.x + R) >> 2), by0 = Math.max(0, (el.y - R) >> 2), by1 = Math.min(NB - 1, (el.y + R) >> 2);
      for (const fo of G.foes[h.owner]) for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (const t of G.sold[fo][bx + by * NB]) {
        if (t.hp <= 0) continue; const d2 = sq(t.x - el.x) + sq(t.y - el.y); if (d2 < bd) { bd = d2; best = t; }
      }
      if (!best) { r.cd = 0.3; continue; }
      r.cd = def.cd; r.aim = atan2(best.y - el.y, best.x - el.x); r.shotAt = state.time;
      looseArrow(state, [el.x, el.y], best, h.owner, 'archer', modern(state) ? strike(state, { kind: 'archer', owner: h.owner }) : def.dmg, el.id, h.riders.indexOf(r));
    }
  }
}

// ---------- monuments in war ----------
const monumentOf = (state, o, type) => { for (const b of state.buildings.values()) if (b.owner === o && b.type === type) return b; return null; };
// the Kalyan Minaret's watch: bowmen at the top shoot at the nearest enemy within reach
function minaretWatch(state, mil, dt) {
  const M = MONUMENTS.kalyan; mil.minCd = mil.minCd || {};
  for (const b of state.buildings.values()) {
    if (b.type !== 'kalyan' || b.hp <= 0) continue;
    const o = b.owner; mil.minCd[o] = (mil.minCd[o] || 0) - dt; if (mil.minCd[o] > 0) continue;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = M.range + RESEARCH.astronomy.per * rlvl(state, o, 'astronomy');
    let best = null, bd = R * R;
    const bx0 = Math.max(0, (cx - R) >> 2), bx1 = Math.min(NB - 1, (cx + R) >> 2), by0 = Math.max(0, (cy - R) >> 2), by1 = Math.min(NB - 1, (cy + R) >> 2);
    for (const fo of G.foes[o]) for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (const t of G.sold[fo][bx + by * NB]) {
      if (t.hp <= 0) continue; const d2 = sq(t.x - cx) + sq(t.y - cy); if (d2 < bd) { bd = d2; best = t; }
    }
    if (!best) { mil.minCd[o] = 0.25; continue; }
    mil.minCd[o] = M.cd;
    looseArrow(state, [cx, cy], best, o, null, modern(state) ? fortArrow(state, o, M.dmg) : M.dmg);
  }
}
// Shah-i-Zinda: a blessed army heals its wounds once out of the fight (no blow taken for MONUMENTS.shahizinda.calm s)
function shrineBlessing(state, dt) {
  const M = MONUMENTS.shahizinda, blessed = {};
  for (const b of state.buildings.values()) if (b.type === 'shahizinda') blessed[b.owner] = true;
  for (const u of G.list) {
    if (!blessed[u.owner] || u.hp <= 0 || UNITS[u.kind].siege || u.hp >= u.maxHp) continue;
    if (state.time - (u.lastHit ?? -99) < M.calm) continue;
    u.hp = Math.min(u.maxHp, u.hp + u.maxHp * M.regen * dt);
    if ((u.blessT = (u.blessT || 0) - dt) <= 0) { u.blessT = 1.6 + (u.id % 7) * 0.12; emit(state, { type: 'heal', at: [u.x, u.y], owner: u.owner, blessed: true }); } // a faint glow while the wounds close
  }
}

// ---------- enemy castle + waves ----------
export function initMilitary(state) {
  state.mil = state.mil || {};
  ensureMil(state);
  for (const L of state.lords) if (!isHuman(state, L.owner)) buildFort(state, L);
}
// A rival's starting castle: a walled ring with four towers, a gatehouse facing the middle of the map, a barracks
// inside and a garrison sized by his difficulty.
function buildFort(state, L) {
  const mil = ensureMil(state), o = L.owner, K = L, x0 = K.x - 5, x1 = K.x + 7, y0 = K.y - 4, y1 = K.y + 7;
  const put = (type, x, y) => placeBuilding(state, type, x, y, o, { free: true });
  const towers = [[x0, y0], [x1 - 1, y0], [x0, y1 - 1], [x1 - 1, y1 - 1]].map(([x, y]) => put('tower', x, y));
  // gate on the side that faces the centre of the map
  const dx = MAP_W / 2 - (K.x + 1), dy = MAP_H / 2 - (K.y + 1);
  const side = Math.abs(dx) > Math.abs(dy) * 1.15 ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n');
  const gx = side === 'e' ? x1 : side === 'w' ? x0 : K.x + 1, gy = side === 's' ? y1 : side === 'n' ? y0 : K.y + 1;
  const ox = side === 'e' ? 1 : side === 'w' ? -1 : 0, oy = side === 's' ? 1 : side === 'n' ? -1 : 0;
  put('gatehouse', gx, gy);
  for (let x = x0; x <= x1; x++) { put('wall', x, y0); put('wall', x, y1); }   // occupied tiles (towers, gate) are skipped by canPlace
  for (let y = y0; y <= y1; y++) { put('wall', x0, y); put('wall', x1, y); }
  put('barracks', side === 'e' ? K.x - 4 : K.x + 4, side === 'n' ? K.y + 2 : K.y - 2);
  const spawn = { x: gx + 0.5 + ox * 3, y: gy + 0.5 + oy * 3 };
  // a corridor out of the gate that the lord keeps free of buildings
  const road = ox ? [Math.min(gx, gx + ox * 9), gy - 3, Math.max(gx, gx + ox * 9) + 1, gy + 4] : [gx - 3, Math.min(gy, gy + oy * 9), gx + 4, Math.max(gy, gy + oy * 9) + 1];
  mil.lord[o] = { gate: { x: gx, y: gy, side, road }, spawn, musterN: 0, out: [ox, oy] };
  if (o === 1) { mil.gate = mil.lord[o].gate; mil.spawn = spawn; }
  const garr = (kind, x, y) => { const u = spawnUnit(state, kind, o, x, y); initUnit(state, u); u.garr = true; return u; };
  const ai = state.ais && state.ais[o], gs = (ai && ai.garrison) || { easy: 0.5, normal: 1, hard: 1.5 }[state.diff] || 1;
  if (gs > 1) for (const t of towers.slice(0, 2)) if (t) t.treb = { cd: 3, aim: 0, fired: -9 }; // a warlord's fort has trebuchets
  towers.forEach((t, i) => {
    if (!t) return;
    if (gs >= 0.5) garr('archer', t.x + 0.5, t.y + 0.5);
    if (i >= 2 && gs >= 1) garr('archer', t.x + 1.5, t.y + 0.5);
    if (gs > 1) garr('archer', t.x + 1.5, t.y + 1.5);
  });
  // spearmen stand just inside the gate
  for (let i = 0; i < Math.round(6 * gs); i++) {
    const a = (i % 3) * 2 - 2, b = 2 + ((i / 3) | 0);
    const x = ox ? gx - ox * b : gx + a, y = oy ? gy - oy * b : gy + a;
    garr('spearman', x + 0.5, y + 0.5);
  }
}

// The rival lord sends its army: route to a staging point in front of the player keep, gather there, then charge.
export function marchArmy(state, ids, n, owner = ENEMY, target = PLAYER, plan = null) {
  const mil = ensureMil(state), lm = mil.lord[owner]; if (target === PLAYER) mil.wave.number = n;
  const objective=state.buildings.get(plan?.objective);
  const keep = objective || state.buildings.get(state.keepId[target]);
  const wave = { id: ++mil.waveSeq, n, owner, target, q: [], spawnT: 0, t0: state.time, members: [], path: null, sx: lm.spawn.x, sy: lm.spawn.y, slot: 0 };
  if (keep) {
    const r = computeRoute(state, owner, lm.spawn.x, lm.spawn.y, keep);
    if (r.path && r.path.length) {
      const kx = keep.x + keep.w / 2, ky = keep.y + keep.h / 2;
      let si = Math.max(0, r.path.length - (r.blk ? 4 : 1));
      while (si > 0 && dist(r.path[si][0], r.path[si][1], kx, ky) < STAGE_DIST) si--;
      wave.path = r.path.slice(0, si + 1); wave.sx = r.path[si][0]; wave.sy = r.path[si][1];
    }
  }
  let k = 0;
  for (const id of ids) {
    const u = state.units.get(id); if (!u || wave.members.length >= WAVE_MAX_ALIVE) continue;
    clearOrders(u); u.wave = wave.id; u.garr = false; u.tko = target;
    u.withdrawUntil=0; u.objective=objective?.id || 0;
    u.role=(plan?.strategy==='raid' || (!plan && u.kind==='spearman' && k%3===2))?'raid':'';
    if (plan) u.form=plan.formation;
    const s = plan ? [wave.sx,wave.sy] : stageSlot(state, wave, wave.slot++);
    u.ord = MOVE; u.dx = s[0]; u.dy = s[1];
    u.pk = 3000000 + idx(Math.floor(u.dx), Math.floor(u.dy)); u.dirT = state.time + 0.5 + (k % 10) * 0.1;
    wave.members.push(u.id); k++;
  }
  if (plan && wave.members.length) {
    const squad=wave.members.map(id=>state.units.get(id));
    moveInFormation(state,squad,wave.sx,wave.sy,plan.formation,
      keep ? atan2(keep.y+keep.h/2-wave.sy,keep.x+keep.w/2-wave.sx) : undefined,0);
  }
  mil.waves.push(wave);
  if (target === PLAYER) pushMsg(state, `${lordName(state, owner)} attacks: ${wave.members.length} soldiers march on your ${objective ? BUILDINGS[objective.type].label.toLowerCase() : 'keep'}!`, 'bad');
  else if (ally(state, PLAYER, target)) pushMsg(state, `${lordName(state, owner)} marches ${wave.members.length} soldiers on ${lordName(state, target)}, your ally.`, 'warn');
  else if (owner !== PLAYER && ally(state, PLAYER, owner)) pushMsg(state, `${lordName(state, owner)} sends ${wave.members.length} soldiers against ${lordName(state, target)}.`, 'good');
  return wave;
}
// a newly recruited enemy soldier walks out of its building to a post in the muster field outside the gate
export function enemySpawn(state, kind, b) {
  const mil = ensureMil(state), owner = b.owner, lm = mil.lord[owner];
  let spot = null;
  for (let r = 1; r <= 4 && !spot; r++) for (let y = b.y - r; y < b.y + b.h + r && !spot; y++) for (let x = b.x - r; x < b.x + b.w + r; x++) {
    if (x > b.x - r && x < b.x + b.w + r - 1 && y > b.y - r && y < b.y + b.h + r - 1) continue;
    if (inBounds(x, y) && !state.map.occ[idx(x, y)] && walk(state, x, y, owner, !UNITS[kind].siege)) { spot = [x + 0.5, y + 0.5]; break; }
  }
  if (!spot) spot = [lm.spawn.x, lm.spawn.y];
  const u = spawnUnit(state, kind, owner, spot[0], spot[1]);
  initUnit(state, u);
  const p = musterSlot(state, lm, (lm.musterN = (lm.musterN || 0) + 1), owner);
  u.ord = MOVE; u.dx = p[0]; u.dy = p[1]; u.pk = 3000000 + idx(Math.floor(u.dx), Math.floor(u.dy));
  return u;
}
function musterSlot(state, lm, n, owner) { // cycle through the free tiles around the spot in front of the gate
  const cx = Math.floor(lm.spawn.x), cy = Math.floor(lm.spawn.y), comp = getComp(state, owner), c = compNear(comp, cx, cy), free = [];
  for (let r = 0; r <= 5 && free.length < 60; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = cx + dx, y = cy + dy;
    if (!inBounds(x, y) || comp[idx(x, y)] !== c || state.map.occ[idx(x, y)]) continue;
    free.push([x + 0.5 + (rand(state) - 0.5) * 0.3, y + 0.5 + (rand(state) - 0.5) * 0.3]);
  }
  return free.length ? free[n % free.length] : [lm.spawn.x, lm.spawn.y];
}
// distinct walkable gathering tiles around the staging point
function stageSlot(state, wave, k) {
  const cx = Math.floor(wave.sx), cy = Math.floor(wave.sy), comp = getComp(state, wave.owner), c = compNear(comp, cx, cy);
  let seen = 0;
  for (let r = 0; r <= 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = cx + dx, y = cy + dy;
    if (!inBounds(x, y) || comp[idx(x, y)] !== c || state.map.occ[idx(x, y)]) continue;
    if (seen++ === k) return [x + 0.5, y + 0.5];
  }
  return [wave.sx, wave.sy];
}
function launchWave(state, mil, wave) {
  for (const id of wave.members) {
    const u = state.units.get(id); if (!u || u.wave!==wave.id || !foe(state,u.owner,wave.target)) continue;
    clearOrders(u); u.ord = ATKB; u.tko = wave.target; u.ob = chooseObjective(state, u); u.repT = state.time + (u.id % 6) * 0.05;
  }
}
function stepWaves(state, mil, dt) {
  for (let i = mil.waves.length - 1; i >= 0; i--) {
    const wave = mil.waves[i], lm = mil.lord[wave.owner];
    if (!state.buildings.has(state.keepId[wave.owner])) { mil.waves.splice(i, 1); continue; }
    if (wave.q.length) {
      wave.spawnT -= dt;
      if (wave.spawnT <= 0) {
        wave.spawnT = 0.35;
        const kind = wave.q.shift();
        const u = spawnUnit(state, kind, wave.owner, lm.spawn.x + (rand(state) - 0.5) * 0.8, lm.spawn.y + (rand(state) - 0.5) * 0.8);
        initUnit(state, u); u.wave = wave.id; u.tko = wave.target;
        if (kind === 'spearman' && wave.members.length % 3 === 2) u.role = 'raid';
        const s = stageSlot(state, wave, wave.slot++);
        u.ord = MOVE; u.dx = s[0]; u.dy = s[1];
        u.pk = 3000000 + idx(Math.floor(u.dx), Math.floor(u.dy)); u.dirT = state.time + 0.5;
        if (wave.path && wave.path.length) { u.path = wave.path; u.pathI = 0; u.pgx = u.dx; u.pgy = u.dy; }
        wave.members.push(u.id);
      }
      continue;
    }
    let all = true, hit = false, alive = 0;
    for (const id of wave.members) {
      const u = state.units.get(id); if (!u) continue;
      alive++;
      if (dist(u.x, u.y, wave.sx, wave.sy) > 7) all = false;
      if (u.lastHit !== undefined && state.time - u.lastHit < 0.5) hit = true;
    }
    if (all || hit || !alive || state.time - wave.t0 > STAGE_TIMEOUT) { launchWave(state, mil, wave); mil.waves.splice(i, 1); }
  }
}

// A broken line retreats for a few seconds. Route through the same terrain
// checks as a move order, then establish a new post. A fresh rally prevents
// an immediate second rout. The original opponent gets no kill for a surrender.
function rout(state, mil, u, dt) {
  const reaction = breakCheck(state, u);
  if (reaction === 'surrender') {
    state.units.delete(u.id);
    u.hp = 0;
    emit(state, { type: 'surrender', id: u.id, kind: u.kind, x: u.x, y: u.y, dir: u.dir, owner: u.owner });
    return true;
  }
  if (reaction === 'rout') {
    holdHere(u);
    u.routUntil = state.time + 5.5 - 0.5 * rankOf(u);
    u.run = 0; u.strikeTarget = 0; u.face = null;
    u.fallback = keepFoot(state, u, state.buildings.get(state.keepId[u.owner]) || { ...state.lords[u.owner], w: 3, h: 3 });
    emit(state, { type: 'rout', id: u.id, x: u.x, y: u.y, owner: u.owner });
  }
  if (!u.routUntil) return false;
  u.anim = 'idle';
  if (state.time >= u.routUntil) {
    u.routUntil = 0; u.ralliedUntil = state.time + 10;
    u.morale = 48 + 5 * rankOf(u); u.fallback = null;
    holdHere(u); refreshTower(state, u);
    if (u.wave && !isHuman(state, u.owner)) {
      u.ob = chooseObjective(state, u);
      if (u.ob) u.ord = ATKB;
    }
  } else if (u.fallback) {
    const r = goTo(state, mil, u, dt, ...u.fallback, -u.id, false, UNITS[u.kind].speed * 1.16);
    if (r !== 0) u.fallback = null;
  }
  return true;
}

export function stepMilitary(state, dt) {
  const mil = ensureMil(state);
  mil.budget = PATH_BUDGET;
  landProjectiles(state, mil);
  advanceOrders(state,issueWaypoint);
  buildGrid(state);
  shockLine(state, G.sold, NB);
  mil.lineTick = ((mil.lineTick || 0) + 1) % 4;
  stepWaves(state, mil, dt);
  keepFire(state, mil, dt);
  minaretWatch(state, mil, dt);
  stepHowdahs(state, mil, dt);
  stepTunnels(state, dt, holdHere);
  towerTrebuchets(state, mil, dt);
  stepDocks(state, mil);
  stepSiege(state);
  stepSiegeJobs(state, mil, dt);
  stepRenewals(state, mil);
  springTraps(state);
  const list = G.list;
  rivalCries(state, mil, list, cryTools(state));
  G.drums.length = 0; for (const u of list) if (u.drumming) G.drums.push(u);
  for (let i = 0; i < list.length; i++) {
    const u = list[i]; if (!(u.hp > 0 && state.units.has(u.id))) continue;
    if (SIEGE_SHOT[u.kind]) tendEngine(state, u);
    if (!UNITS[u.kind].siege && (u.pressure == null || u.id % 4 === mil.lineTick)) readLine(state, u, G.sold, NB);
    if (G.drums.length && !u.inspired && drummed(state, u)) u.inspired = true;
    stepReadiness(state, u, dt);
    if (u.rushing || u.chargeUntil) u.rushing = charging(state, u);
    if (rout(state, mil, u, dt)) { u.drumming = false; continue; }
    const x0 = u.x, y0 = u.y; stepUnit(state, mil, u, dt);
    if (u.strikeTarget && u.anim !== 'attack') u.strikeTarget = 0;
    // ground covered at a run since the last blow (a charge needs a run-up); standing about lets it fade
    advanceRun(u, u.x - x0, u.y - y0, dt);
  }
  heal(state, dt);
  shrineBlessing(state, dt);
  trampleWalk(state, dt);
  separate(state, dt);
}

// the hakim: every pulse he tends the most wounded friendly soldiers within reach (not engines); while at it he plays his
// cast (anim 'attack', the frame picked from u.cd like a swing)
const medicine = (state, o) => 1 + RESEARCH.medicine.per * rlvl(state, o, 'medicine'); // university: Canon of Medicine
function heal(state, dt) {
  if (state.relics) for (const u of G.list) { // the cup (relics.js)
    const k = relicPower(state, u.owner, 'mend'), def = UNITS[u.kind];
    if (k && u.hp > 0 && u.hp < def.hp && !def.siege && state.time - (u.lastHit ?? -99) >= RELIC.calm) u.hp = Math.min(def.hp, u.hp + def.hp * k * dt);
  }
  for (const u of G.list) {
    const def = UNITS[u.kind]; if (!def.healer || u.hp <= 0 || u.routUntil) continue;
    u.hcd = (u.hcd || 0) - dt;
    if (u.healT !== undefined && state.time - u.healT < def.cd && u.anim === 'idle') { u.anim = 'attack'; u.cd = def.cd - (state.time - u.healT); }
    if (u.hcd > 0) continue;
    if (def.whirl) { // the dervish: when anyone around him is hurt he whirls, healing them all a little and steadying everyone in reach
      const R = DERVISH.range * DERVISH.range, near = [];
      let hurtN = 0;
      for (const t of G.list) {
        if (t.hp <= 0 || state.team[t.owner] !== state.team[u.owner]) continue;
        const td = UNITS[t.kind]; if (td.siege || sq(t.x - u.x) + sq(t.y - u.y) > R) continue;
        near.push(t); if (t !== u && t.hp < td.hp) hurtN++;
      }
      if (!hurtN) { u.hcd = 0.4; continue; }
      for (const t of near) {
        t.ward = state.time + DERVISH.wardT;
        const td = UNITS[t.kind]; if (t.hp < td.hp) { t.hp = Math.min(td.hp, t.hp + DERVISH.amount * medicine(state, u.owner)); emit(state, { type: 'heal', at: [t.x, t.y], owner: u.owner }); }
      }
      emit(state, { type: 'whirl', x: u.x, y: u.y, r: DERVISH.range, owner: u.owner });
      u.hcd = def.cd; u.healT = state.time; u.anim = 'attack'; u.cd = def.cd; continue;
    }
    const hurt = [], R2 = HEAL.range * HEAL.range;
    for (const t of G.list) {
      if (t === u || t.hp <= 0 || state.team[t.owner] !== state.team[u.owner]) continue;
      const td = UNITS[t.kind]; if (td.siege || t.hp >= td.hp) continue;
      const d2 = sq(t.x - u.x) + sq(t.y - u.y); if (d2 <= R2) hurt.push([t.hp / td.hp, t]);
    }
    if (!hurt.length) { u.hcd = 0.4; continue; }
    hurt.sort((a, b) => a[0] - b[0]);
    hurt.slice(0, HEAL.targets).forEach(([, t], k) => { t.hp = Math.min(UNITS[t.kind].hp, t.hp + HEAL.amount * medicine(state, u.owner)); emit(state, { type: 'heal', at: [t.x, t.y], from: k ? null : [u.x, u.y], owner: u.owner }); });
    u.hcd = def.cd; u.healT = state.time; u.anim = 'attack'; u.cd = def.cd;
    const t0 = hurt[0][1]; if (hypot(t0.x - u.x, t0.y - u.y) > 1e-3) u.dir = atan2(t0.y - u.y, t0.x - u.x);
  }
}

// killing pits: hidden until an enemy soldier steps in, then spent
function springTraps(state) {
  let pits = null;
  for (const b of state.buildings.values()) if (BUILDINGS[b.type].trap) (pits || (pits = [])).push(b);
  if (!pits) return;
  for (const u of state.units.values()) {
    if (u.kind === 'peasant' || u.hp <= 0) continue;
    const tx = Math.floor(u.x), ty = Math.floor(u.y);
    for (const b of pits) {
      if (!foe(state, b.owner, u.owner) || tx !== b.x || ty !== b.y || !state.buildings.has(b.id)) continue;
      damageUnit(state, u, BUILDINGS[b.type].trap); removeBuilding(state, b.id, true);
    }
  }
}

// ---------- player API ----------
// A ruleset can grant the same mixed company to every lord. Reserve the
// whole formation before the first tick so no two soldiers share a tile.
export function grantCompany(state,lord,army){
  const owner=lord.owner,queue=[];
  for(const [kind,count] of Object.entries(army))for(let i=0;i<count;i++)queue.push(kind);
  const reserved=new Set();
  for(const u of state.units.values())reserved.add(idx(Math.floor(u.x),Math.floor(u.y)));
  const muster=state.mil.lord?.[owner]?.spawn;
  const cx=Math.floor(muster?.x??lord.x+1),cy=Math.floor(muster?.y??lord.y+5);
  let count=0;
  for(let r=0;r<=15&&count<queue.length;r++){
    for(let y=cy-r;y<=cy+r&&count<queue.length;y++)for(let x=cx-r;x<=cx+r&&count<queue.length;x++){
      if(Math.max(Math.abs(x-cx),Math.abs(y-cy))!==r||!inBounds(x,y))continue;
      const i=idx(x,y);
      if(reserved.has(i)||state.map.occ[i]||!walk(state,x,y,owner,false))continue;
      const u=spawnUnit(state,queue[count++],owner,x+.5,y+.5);
      initUnit(state,u);reserved.add(i);
    }
  }
  return count;
}
// campaign: a mission starts with troops already mustered. n soldiers of a kind on free tiles around (cx, cy).
export function grantSoldiers(state, kind, n, cx, cy) {
  ensureMil(state); const out = [];
  for (let r = 0; r <= 8 && out.length < n; r++) for (let y = cy - r; y <= cy + r && out.length < n; y++) for (let x = cx - r; x <= cx + r && out.length < n; x++) {
    if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
    if (!inBounds(x, y) || state.map.occ[idx(x, y)] || !walk(state, x, y, PLAYER)) continue;
    if (out.some((u) => Math.floor(u.x) === x && Math.floor(u.y) === y)) continue;
    const u = spawnUnit(state, kind, PLAYER, x + 0.5, y + 0.5); initUnit(state, u); out.push(u);
  }
  return out;
}
// ---------- engineers: siege crews ----------
// every siege engine needs SIEGE_CREW engineers (a bastion trebuchet TREB_CREW); they climb aboard when it is built and
// leave the map with it. Free engineers are the owner's engineer units on the map.
export function engineersOf(state, owner) { const out = []; for (const u of state.units.values()) if (u.owner === owner && u.kind === 'engineer' && u.hp > 0 && !u.sj) out.push(u); return out; }

// building an engine: its crew walks over to the siege workshop and hammers there (the engineer's work loop) for
// SIEGE_BUILD_T seconds once all of them have arrived; then they climb aboard and it rolls out. A crewman who falls is
// replaced by the next free engineer; a workshop that is torn down refunds the engine.
export const SIEGE_BUILD_T = 7;
const siegeJobs = (mil) => mil.siegeJobs || (mil.siegeJobs = []);
// Since state.roster 9 the workshop's own street side counts, where its lane opens: there the crew gathers and the engine rolls out.
const gateSide = (state, ws) => (state.roster >= 9 ? (ws.rot || 0) & 3 : 0);
function crewSpot(ws, i, n, side = 0) { const a = Math.PI / 2 * (1 - side) + (i - (n - 1) / 2) * 0.6; return [ws.x + ws.w / 2 + cos(a) * (ws.w / 2 + 0.6), ws.y + ws.h / 2 + sin(a) * (ws.h / 2 + 0.6)]; }
export function siegeBuilds(state, wsId) { const m = state.mil; return ((m && m.siegeJobs) || []).filter((j) => !wsId || j.ws === wsId); }
function engineerWork(state, mil, u, def, dt) {
  const j = siegeJobs(mil).find((q) => q.id === u.sj), ws = j && state.buildings.get(j.ws);
  if (!ws) { u.sj = 0; u.sjAt = false; return false; }
  const i = Math.max(0, j.crew.indexOf(u.id)), [tx, ty] = crewSpot(ws, i, j.need, gateSide(state, ws));
  if (!u.sjAt && dist(u.x, u.y, tx, ty) > 0.45) { const r = goTo(state, mil, u, dt, tx, ty, 6000000 + j.id * 8 + i, false, moveSpeed(u, def)); if (r === -1) u.sjAt = true; return true; }
  u.sjAt = true; u.anim = 'work'; u.path = null; u.dir = atan2(ws.y + ws.h / 2 - u.y, ws.x + ws.w / 2 - u.x);
  return true;
}
function stepSiegeJobs(state, mil, dt) {
  const jobs = siegeJobs(mil);
  for (let k = jobs.length - 1; k >= 0; k--) {
    const j = jobs[k], ws = state.buildings.get(j.ws);
    if (!ws) { for (const id of j.crew) { const e = state.units.get(id); if (e) { e.sj = 0; e.sjAt = false; } } asHuman(state, j.owner, () => { for (const r in j.cost) state.res[r] = (state.res[r] || 0) + j.cost[r]; }); jobs.splice(k, 1); continue; }
    j.crew = j.crew.filter((id) => { const e = state.units.get(id); return e && e.hp > 0; });
    if (j.crew.length < j.need) { const free = engineersOf(state, j.owner).sort((a, b) => dist(a.x, a.y, ws.x, ws.y) - dist(b.x, b.y, ws.x, ws.y)); while (j.crew.length < j.need && free.length) { const e = free.shift(); e.sj = j.id; e.sjAt = false; j.crew.push(e.id); } }
    if (j.crew.length < j.need || !j.crew.every((id) => state.units.get(id).sjAt)) continue;
    j.t += dt; if (j.t < SIEGE_BUILD_T) continue;
    const spot = freeSpotNear(state, ws, j.owner, state.roster >= 9); if (!spot) continue; // no room to roll out yet
    for (const id of j.crew) removeUnit(state, id);
    const u = spawnUnit(state, j.kind, j.owner, spot[0] + 0.5, spot[1] + 0.5); u.crew = j.need; initUnit(state, u);
    toRally(state, ws, u);
    if (j.owner === PLAYER) pushMsg(state, `Your engineers have built a ${UNITS[j.kind].label.toLowerCase()}.`, 'good');
    jobs.splice(k, 1);
  }
}
// The tiles before the mouth of the siege workshop's lane, which lies on the left of its front as one looks at it from the street.
const LANE_MOUTH = [[-1, 2], [0, 2], [-1, 3], [0, 3]];
// free tile next to a building (nearest ring first, skipping tiles already holding a soldier); lane: before the mouth of its lane if one is free
function freeSpotNear(state, br, owner, lane = false) {
  const taken = new Set();
  for (const u of state.units.values()) if (u.kind !== 'peasant' && !(lane && u.sj)) taken.add(idx(Math.min(MAP_W - 1, Math.max(0, Math.floor(u.hx ?? u.x))), Math.min(MAP_H - 1, Math.max(0, Math.floor(u.hy ?? u.y)))));
  let fallback = null;
  if (lane) {
    const c = [1, 0, -1, 0][(br.rot || 0) & 3], n = [0, 1, 0, -1][(br.rot || 0) & 3];
    for (const [i, k] of LANE_MOUTH) { const x = Math.floor(br.x + br.w / 2 + i * c + k * n), y = Math.floor(br.y + br.h / 2 - i * n + k * c); if (inBounds(x, y) && !state.map.occ[idx(x, y)] && walk(state, x, y, owner) && !taken.has(idx(x, y))) return [x, y]; }
  }
  for (let r = 1; r <= 5; r++) for (let y = br.y - r; y < br.y + br.h + r; y++) for (let x = br.x - r; x < br.x + br.w + r; x++) {
    if (x > br.x - r && x < br.x + br.w + r - 1 && y > br.y - r && y < br.y + br.h + r - 1) continue; // ring only
    if (!inBounds(x, y) || state.map.occ[idx(x, y)] || !walk(state, x, y, owner)) continue;
    if (!fallback) fallback = [x, y];
    if (!taken.has(idx(x, y))) return [x, y];
  }
  return fallback;
}
// the n engineers nearest (x, y) board: removed from the map. False (and nobody boards) when there are too few.
export function takeEngineers(state, owner, n, x, y) {
  const list = engineersOf(state, owner); if (list.length < n) return false;
  list.sort((a, b) => hypot(a.x - x, a.y - y) - hypot(b.x - x, b.y - y));
  for (let i = 0; i < n; i++) removeUnit(state, list[i].id);
  return true;
}
// a siege engine is broken up: its crew climbs down and stands around it again
export function disbandSiege(state, id) {
  const u = state.units.get(id); if (!u || !UNITS[u.kind].siege) return 0;
  const n = u.crew || 0; removeUnit(state, id);
  for (let i = 0; i < n; i++) { const a = (i / Math.max(1, n)) * Math.PI * 2, e = spawnUnit(state, 'engineer', u.owner, u.x + cos(a) * 0.6, u.y + sin(a) * 0.6); initUnit(state, e); }
  return n;
}
// buy the trebuchet upgrade for a bastion: two engineers climb up to work it
// send soldiers home as peasants, break up siege engines (their crews stay)
export function disband(state, ids) {
  let n = 0, crew = 0; for (const id of ids) { const u = state.units.get(id); if (u && !UNITS[u.kind].siege) { removeUnit(state, id); state.pop.idle++; n++; } else if (u) crew += disbandSiege(state, id); }
  return { n, crew };
}
export function mountTrebuchet(state, b, owner = PLAYER) {
  if (engineersOf(state, owner).length < TREB_CREW) return { ok: false, reason: `Needs ${TREB_CREW} engineers to work it — train them at the siege workshop` };
  if (!placeBuilding(state, 'trebuchet', b.x, b.y, owner)) return { ok: false, reason: 'Cannot build the trebuchet' };
  takeEngineers(state, owner, TREB_CREW, b.x + b.w / 2, b.y + b.h / 2);
  return { ok: true };
}
const RECRUITABLE = { prospector: 1, sandworm: 1, archer: 1, crossbowman: 1, spearman: 1, swordsman: 1, halberdier: 1, immortal: 1, drummer: 1, hakim: 1, dervish: 1, slave: 1, horsearcher: 1, camelknight: 1, warelephant: 1 };
// source: false/'barracks' (weapons + gold), true/'merc' (mercenary post, gold only), 'siege' (siege workshop: rams, catapults)
// fromId: the building the player recruited at (units appear there, not at the first one of its type);
// if that building has a rally point the new unit walks to it.
// A flag set on the keep, the Ark Citadel, a tower or a wall sends the newcomers up inside while there is a free place and a way
// in; riders, engines and whoever finds it full gather at its foot.
export function rallyDoor(state, b) {
  if (!b.rally || !(state.roster >= 5)) return null;
  const d = buildingAt(state, Math.floor(b.rally[0]), Math.floor(b.rally[1]));
  return d && d.owner === b.owner && (GARRISON[d.type] || d.type === 'wall') ? d : null;
}
function roomIn(state, d) {
  if (d.type === 'wall') return true; // they spread along the wall-walk
  if (posted(state)) return freePlaces(state, d).length > 0;
  const busy = new Set();
  for (const o of state.units.values()) {
    if (o.owner !== d.owner || o.kind === 'peasant' || o.hp <= 0) continue;
    const x = Math.floor(o.ord === MOVE ? o.dx : o.hx ?? o.x), y = Math.floor(o.ord === MOVE ? o.dy : o.hy ?? o.y);
    if (x >= d.x && y >= d.y && x < d.x + d.w && y < d.y + d.h) busy.add(idx(x, y));
  }
  return busy.size < d.w * d.h;
}
function toRally(state, b, u) {
  if (!b.rally) return;
  const d = climbs(u) && rallyDoor(state, b);
  if (d && roomIn(state, d)) {
    const x = d.x + d.w / 2, y = d.y + d.h / 2;
    if (d.type === 'keep' || findPath(state, u.x, u.y, x, y, { owner: u.owner, climb: true, adjacent: false })) { orderMove(state, [u.id], x, y, { single: true }); return; }
  }
  const p = rallySpot(state, b, u);
  orderMove(state, [u.id], p[0], p[1], { single: true }); if (u.ord === MOVE) { u.dx = p[0]; u.dy = p[1]; } // its own place by the flag, not the tile centre
}
// Where a new unit waits at its building's rally flag (Warcraft III style): the flag is the centre of a gathering, not one
// spot for everyone. Each newcomer takes the nearest free place on rings around the flag (none another of your soldiers
// stands on or is walking to), so they fall in beside each other instead of shoving for the same tile.
export function rallySpot(state, b, u) {
  const [rx, ry] = b.rally, sp = UNITS[u.kind].siege || UNITS[u.kind].big ? 1.35 : 0.72, taken = [];
  for (const o of state.units.values()) {
    if (o === u || o.owner !== u.owner || o.kind === 'peasant' || o.hp <= 0) continue;
    const ox = o.ord === MOVE ? o.dx : o.x, oy = o.ord === MOVE ? o.dy : o.y; if (ox == null) continue;
    if (Math.abs(ox - rx) < 8 && Math.abs(oy - ry) < 8) taken.push([ox, oy, UNITS[o.kind].siege || UNITS[o.kind].big ? 1.35 : 0.72]);
  }
  for (let k = 0; k < 9; k++) {
    const n = k ? Math.round(6.3 * k) : 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.5, x = rx + cos(a) * sp * k, y = ry + sin(a) * sp * k;
      if (x < 0.5 || y < 0.5 || x > MAP_W - 0.5 || y > MAP_H - 0.5) continue;
      if (!tileCost(state, Math.floor(x), Math.floor(y), u.owner)) continue;
      if (taken.some(([tx, ty, ts]) => hypot(tx - x, ty - y) < (ts + sp) * 0.5 * 0.95)) continue;
      return [x, y];
    }
  }
  return [rx, ry];
}
// "The ten thousand": every fallen Immortal leaves an open place (core.damageUnit queues it, in the order they fell). Once it is
// due the lord's barracks fills it like any other recruitment, only cheaper; a lord who cannot is asked again every second.
function stepRenewals(state, mil) {
  const q = mil.renewals; if (!q?.length) return;
  const back = {}; let keep = 0;
  for (const r of q) {
    if (r.at > state.time) { q[keep++] = r; continue; }
    if (renew(state, mil, r)) { back[r.owner] = (back[r.owner] || 0) + 1; continue; }
    r.at = state.time + 1;
    if (r.at <= r.until) q[keep++] = r;
  }
  q.length = keep;
  if (back[PLAYER]) pushMsg(state, back[PLAYER] > 1 ? `${back[PLAYER]} Immortals take the places of the fallen.` : 'An Immortal takes the place of the fallen.', 'good');
}
function renew(state, mil, r) {
  if (isHuman(state, r.owner)) return asHuman(state, r.owner, () => recruit(state, r.kind, false, 0, RENEW.cost).ok);
  const ai = state.ais?.[r.owner]; if (!ai || ai.dead || !ai.home || (ai.idle || 0) < 1) return false;
  for (const k in RENEW.cost) if ((ai.res[k] || 0) < RENEW.cost[k]) return false;
  let br = null; for (const b of state.buildings.values()) if (b.owner === r.owner && b.type === 'barracks') { br = b; break; }
  if (!br) return false;
  for (const k in RENEW.cost) ai.res[k] -= RENEW.cost[k];
  ai.idle--; ai.home.push(enemySpawn(state, r.kind, br).id);
  return true;
}
export function openPlaces(state, owner) { let n = 0; for (const r of state.mil.renewals || []) if (r.owner === owner) n++; return n; }
// price: a renewal's reduced cost (stepRenewals), never set by an order
export function recruit(state, kind, source = false, fromId = 0, price = null) {
  ensureMil(state);
  const siege = source === 'siege', merc = source === true || source === 'merc', stab = source === 'stables', cath = source === 'cathedral', dig = source === 'excavator', yard = source === 'camelyard';
  if (siege ? !SIEGE_COST[kind] : !RECRUITABLE[kind]) return { ok: false, reason: 'Cannot recruit that' };
  if (kind === 'sandworm' && !trained(state)) return { ok: false, reason: 'Not known in this battle' };
  const beast = kind === 'sandworm' || kind === 'warelephant' && elephantHome(state) === 'camelyard';
  if (beast !== yard) return { ok: false, reason: yard ? 'The Animal Trainer trains only beasts' : 'Trained at the Animal Trainer' };
  if (!beast && !!UNITS[kind].stables !== stab) return { ok: false, reason: stab ? 'The stables train only riders' : 'Riders are trained at the Royal Stables' };
  if (!siege && !merc && !!UNITS[kind].cathedral !== cath) return { ok: false, reason: cath ? 'The cathedral trains only healers' : 'Healers are trained at the cathedral' };
  if (!!UNITS[kind].prospect !== dig) return { ok: false, reason: dig ? 'The Dune Excavator trains only prospectors' : 'Prospectors are trained at the Dune Excavator' };
  if (kind === 'slave' && !merc) return { ok: false, reason: 'Slaves are bought at the mercenary post' };
  if (UNITS[kind].ark && !price && ![...state.buildings.values()].some(b => b.owner === PLAYER && b.type === 'keep' && b.ark)) return { ok: false, reason: 'Raise your keep to the Ark Citadel first' };
  if (declined('units', kind)) return { ok: false, reason: 'Switched off in the wiki' };
  const home = siege ? 'siegeworks' : merc ? 'mercpost' : stab ? 'stables' : cath ? 'cathedral' : dig ? 'excavator' : yard ? 'camelyard' : 'barracks';
  let br = fromId ? state.buildings.get(fromId) : null;
  if (!br || br.owner !== PLAYER || br.type !== home) { br = null; for (const b of state.buildings.values()) if (b.owner === PLAYER && b.type === home) { br = b; break; } }
  if (!br) return { ok: false, reason: siege ? 'Build a siege workshop first' : merc ? 'Build a mercenary post first' : stab ? 'Build the Royal Stables first' : cath ? 'Build the cathedral first' : dig ? 'Build a Dune Excavator first' : yard ? 'Build an Animal Trainer first' : 'Build a barracks first' };
  if (kind === 'sandworm' && wormsOf(state, PLAYER) >= SPICE.each * buildingsOf(state, PLAYER, 'camelyard').length) return { ok: false, reason: `Each Animal Trainer has room for ${SPICE.each} Ramlaks` };
  if (dig && prospectorsOf(state, PLAYER) >= DIG.men * buildingsOf(state, PLAYER, 'excavator').length) return { ok: false, reason: `Each Dune Excavator has room for ${DIG.men} prospectors` };
  const crew = siege ? SIEGE_CREW[kind] || 0 : 0; // engines are crewed by engineers, not peasants
  if (!crew && state.pop.idle < 1) return { ok: false, reason: 'No idle peasants to recruit' };
  if (crew && engineersOf(state, PLAYER).length < crew) return { ok: false, reason: `Needs ${crew} engineers — train them at the siege workshop` };
  const cost = price || (siege ? SIEGE_COST[kind] : merc ? MERC_COST[kind] : UNITS[kind].cost);
  if (!canAfford(state, cost)) {
    if ((state.res.gold || 0) < (cost.gold || 0)) return { ok: false, reason: 'Not enough gold' };
    if (cost.bows && (state.res.bows || 0) < cost.bows) return { ok: false, reason: 'No bows — build a fletcher' };
    if (cost.crossbows && (state.res.crossbows || 0) < cost.crossbows) return { ok: false, reason: 'No crossbows — set a fletcher to make them' };
    if (cost.armour && (state.res.armour || 0) < cost.armour) return { ok: false, reason: 'No leather armour — build a goat farm and a tannery' };
    if (cost.spears && (state.res.spears || 0) < cost.spears) return { ok: false, reason: 'No spears — build a spearmaker' };
    if (cost.swords && (state.res.swords || 0) < cost.swords) return { ok: false, reason: 'No swords — build an iron mine and a blacksmith' };
    if (cost.iron && (state.res.iron || 0) < cost.iron) return { ok: false, reason: 'Not enough iron — build an iron mine' };
    return { ok: false, reason: 'Not enough resources' };
  }
  // free tile next to the barracks (nearest ring first, skipping tiles already holding a soldier)
  const taken = new Set();
  for (const u of state.units.values()) if (u.kind !== 'peasant') taken.add(idx(Math.min(MAP_W - 1, Math.max(0, Math.floor(u.hx ?? u.x))), Math.min(MAP_H - 1, Math.max(0, Math.floor(u.hy ?? u.y)))));
  let spot = null, fallback = null;
  for (let r = 1; r <= 5 && !spot; r++) for (let y = br.y - r; y < br.y + br.h + r && !spot; y++) for (let x = br.x - r; x < br.x + br.w + r; x++) {
    if (x > br.x - r && x < br.x + br.w + r - 1 && y > br.y - r && y < br.y + br.h + r - 1) continue; // ring only
    if (!inBounds(x, y) || state.map.occ[idx(x, y)] || !walk(state, x, y, PLAYER)) continue;
    if (!fallback) fallback = [x, y];
    if (!taken.has(idx(x, y))) { spot = [x, y]; break; }
  }
  spot = spot || fallback;
  if (!spot) return { ok: false, reason: `No room around the ${BUILDINGS[home].label.toLowerCase()}` };
  if (crew) { // the crew walks to the workshop and builds it (stepSiegeJobs)
    const mil = ensureMil(state); pay(state, cost); mil.jobSeq = (mil.jobSeq || 0) + 1;
    const j = { id: mil.jobSeq, kind, ws: br.id, owner: PLAYER, need: crew, crew: [], t: 0, cost: { ...cost } };
    const free = engineersOf(state, PLAYER).sort((a, b) => dist(a.x, a.y, br.x, br.y) - dist(b.x, b.y, br.x, br.y));
    for (let i = 0; i < crew; i++) { const e = free[i]; e.sj = j.id; e.sjAt = false; j.crew.push(e.id); }
    siegeJobs(mil).push(j);
    return { ok: true, pending: true, from: br.id };
  }
  pay(state, cost); state.pop.idle--;
  const u = spawnUnit(state, kind, PLAYER, spot[0] + 0.5, spot[1] + 0.5);
  initUnit(state, u);
  toRally(state, br, u);
  return { ok: true, id: u.id, from: br.id };
}

function militaryUnits(state, ids) {
  const out = [];
  for (const id of ids || []) { const u = state.units.get(id); if (u && u.kind !== 'peasant') { if (u.ord === undefined) initUnit(state, u); out.push(u); } }
  return out;
}
// ---------- formations (Rome: Total War style) ----------
// Local slot layout for n soldiers: [right, back] offsets in tiles from the front-centre of the formation.
export const FORMATIONS = {
  line:   { label: 'Line',   tip: 'Wide line, three ranks deep', sp: 0.95 },
  deep:   { label: 'Column', tip: 'Narrow and deep — for gates and roads', sp: 0.9 },
  square: { label: 'Block',  tip: 'Compact square block', sp: 0.9 },
  shield: { label: 'Shields', tip: 'Shield wall. Swordsmen and Immortals in close ranks block frontal attacks and hold their posts.', sp: 0.69 },
  pike:   { label: 'Pikes', tip: 'Spear line. Stationary spearmen, halberdiers and Immortals gain reach and break charges in tandem.', sp: 0.78 },
  wedge:  { label: 'Wedge',  tip: 'Mounted troops lead. Riders charging together deal 20% more impact damage.', sp: 0.95 },
  loose:  { label: 'Loose',  tip: 'Spread out — fewer losses to arrows and boulders', sp: 1.7 },
};
function formationSlots(n, form, width) {
  const F = FORMATIONS[form] || FORMATIONS.square, sp = F.sp, out = [];
  if (form === 'wedge') {
    for (let r = 0; out.length < n; r++) for (let k = 0; k <= r * 2 && out.length < n; k += 2) {
      out.push([(k - r) * sp * 0.8, r * sp * 0.8]); // rows of 1, 2, 3 … with the point at the front
    }
    return out;
  }
  let cols = form === 'shield' || form === 'pike' ? Math.ceil(n / 2) : form === 'line' ? Math.max(1, Math.ceil(n / 3)) : form === 'deep' ? Math.max(1, Math.min(3, Math.ceil(Math.sqrt(n / 4)))) : form === 'loose' ? Math.max(1, Math.ceil(n / 2)) : Math.max(1, Math.ceil(Math.sqrt(n)));
  if (width > 0) cols = Math.max(1, Math.min(n, Math.floor(width / sp) + 1));
  const rows = Math.ceil(n / cols);
  for (let r = 0; r < rows; r++) {
    const inRow = Math.min(cols, n - r * cols);
    for (let c = 0; c < inRow; c++) out.push([(c - (inRow - 1) / 2) * sp, r * sp]);
  }
  return out;
}
// opts: { formation, face (radians, direction the front looks), width (front width in tiles), single }
function issueWaypoint(state,ids,[type,x,y,options]) {
  if(type==='attack')orderAttack(state,ids,x,true);
  else if(type==='amove')orderAttackMove(state,ids,x,y,true);
  else orderMove(state,ids,x,y,options,true);
}
export function orderMove(state, unitIds, x, y, opts = {}, queued = false) {
  ensureMil(state);
  const units = militaryUnits(state, unitIds); if (!units.length) return;
  if (!(x === x) || !(y === y)) return;
  if(!queued)dropOrders(state,unitIds);
  x = Math.min(MAP_W - 0.01, Math.max(0, x)); y = Math.min(MAP_H - 0.01, Math.max(0, y));
  const owner = units[0].owner, tx = Math.floor(x), ty = Math.floor(y);
  const slots = [], used = new Set();
  const tower = buildingAt(state, tx, ty);
  if (tower && GARRISON[tower.type] && tower.owner === owner) {
    // garrison: one unit per free tower tile (tiles held by units outside this group stay theirs), and no more than it has places for (towers.js)
    const mine = new Set(units.map(u => u.id)), busy = new Set();
    if (posted(state)) for (const [xx, yy] of freePlaces(state, tower, mine)) slots.push([xx + 0.5, yy + 0.5]);
    else for (const o of state.units.values()) if (!mine.has(o.id) && o.owner === owner && o.kind !== 'peasant') busy.add(idx(Math.floor(o.hx ?? o.x), Math.floor(o.hy ?? o.y)));
    if (!posted(state)) for (let yy = tower.y; yy < tower.y + tower.h; yy++) for (let xx = tower.x; xx < tower.x + tower.w; xx++) if (!busy.has(idx(xx, yy))) slots.push([xx + 0.5, yy + 0.5]);
    slots.length = Math.min(slots.length, units.length);
    units.sort((a, b) => (UNITS[b.kind].ranged ? 1 : 0) - (UNITS[a.kind].ranged ? 1 : 0) || a.id - b.id); // archers get the battlements
  }
  if (tower && tower.type === 'wall' && tower.owner === owner) {
    // man the wall-walk: spread along the connected wall and tower tiles, nearest to the click first
    const seen = new Set([idx(tx, ty)]), q = [[tx, ty]], mine = new Set(units.map(u => u.id)), rooms = new Map();
    const place = (b, xx, yy) => { // a tower on the way takes in no more than it has places for
      if (!posted(state) || !GARRISON[b.type]) return true;
      if (!rooms.has(b.id)) rooms.set(b.id, freePlaces(state, b, mine));
      return rooms.get(b.id).some(p => p[0] === xx && p[1] === yy);
    };
    for (let k = 0; k < q.length && slots.length < units.length; k++) {
      const [qx, qy] = q[k]; if (place(buildingAt(state, qx, qy), qx, qy)) slots.push([qx + 0.5, qy + 0.5]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = qx + dx, ny = qy + dy, nb = buildingAt(state, nx, ny);
        if (nb && nb.owner === owner && (nb.type === 'wall' || GARRISON[nb.type]) && !seen.has(idx(nx, ny))) { seen.add(idx(nx, ny)); q.push([nx, ny]); }
      }
    }
    units.sort((a, b) => (UNITS[b.kind].ranged ? 1 : 0) - (UNITS[a.kind].ranged ? 1 : 0) || a.id - b.id);
  }
  if (slots.length) {
    // Horses and engines wait at the foot of the wall, even in a mixed selection.
    units.sort((a, b) => Number(climbs(b)) - Number(climbs(a)));
    slots.length = Math.min(slots.length, units.filter(climbs).length);
  }
  const nT = slots.length;
  // ground move in formation: lay the slots out around the click and hand melee the front ranks
  const form = Object.hasOwn(FORMATIONS, opts.formation) ? opts.formation : units[0].form || 'square';
  if (!nT && units.length > 1 && !opts.single) { moveInFormation(state, units, x, y, form, opts.face, opts.width || 0); return; }
  // ground formation: the nearest distinct free tiles around the click, in the same walkable region
  const comp = getComp(state, owner, units.slice(nT).every(climbs));
  let c = 0, bx = tx, by = ty;
  for (let r = 0; r <= 8 && !c; r++) for (let dy = -r; dy <= r && !c; dy++) for (let dx = -r; dx <= r; dx++) {
    const xx = tx + dx, yy = ty + dy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !inBounds(xx, yy) || !comp[idx(xx, yy)] || state.map.occ[idx(xx, yy)]) continue;
    c = comp[idx(xx, yy)]; bx = xx; by = yy; break;
  }
  const need = units.length - slots.length;
  if (need > 0 && c) {
    const cand = [];
    const R = Math.ceil(Math.sqrt(need)) + 3;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const xx = bx + dx, yy = by + dy;
      if (!inBounds(xx, yy) || comp[idx(xx, yy)] !== c) continue;
      const b = buildingAt(state, xx, yy); if (b && (GARRISON[b.type] || GATES[b.type] || b.type === 'wall')) continue;
      cand.push([xx + 0.5, yy + 0.5, sq(xx + 0.5 - x) + sq(yy + 0.5 - y) + (b ? 4 : 0)]);
    }
    cand.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
    for (let i = 0; i < Math.min(need, cand.length); i++) slots.push(cand[i]);
  }
  while (slots.length < units.length) slots.push([bx + 0.5, by + 0.5]);
  const assign = (u, s, i) => {
    clearOrders(u); u.ord = MOVE; u.dx = s[0]; u.dy = s[1]; u.repT = state.time + (i % 10) * 0.01;
  };
  for (let i = 0; i < nT; i++) { assign(units[i], slots[i], i); used.add(units[i].id); if (tower && tower.type === 'keep') { units[i].kin = tower.id; units[i].kx = 0; } }
  const rest = units.filter(u => !used.has(u.id)), rs = slots.slice(nT);
  let gx = 0, gy = 0; for (const u of rest) { gx += u.x; gy += u.y; }
  if (rest.length) { gx /= rest.length; gy /= rest.length; }
  rs.sort((a, b) => (sq(b[0] - gx) + sq(b[1] - gy)) - (sq(a[0] - gx) + sq(a[1] - gy)));
  const free = rest.slice();
  for (let i = 0; i < rs.length && free.length; i++) {
    let bi = 0, bd = Infinity;
    for (let j = 0; j < free.length; j++) { const d = sq(free[j].x - rs[i][0]) + sq(free[j].y - rs[i][1]); if (d < bd) { bd = d; bi = j; } }
    assign(free[bi], rs[i], i); free.splice(bi, 1);
  }
}
function planFormation(state, units, x, y, form, face, width) {
  ensureMil(state);
  const owner = units[0].owner, comp = getComp(state, owner, units.every(climbs));
  let gx = 0, gy = 0; for (const u of units) { gx += u.x; gy += u.y; } gx /= units.length; gy /= units.length;
  if (face == null || !(face === face)) face = dist(gx, gy, x, y) > 0.5 ? atan2(y - gy, x - gx) : (units[0].face ?? units[0].dir ?? 0);
  const fx = cos(face), fy = sin(face), rx = -fy, ry = fx;
  // Prefer shields and braced pikes in their own ranks, riders at the
  // point of a wedge. Preserve left-to-right order within each rank.
  const rank = u => {
    const def = UNITS[u.kind];
    if (def.siege) return 4;
    if (form === 'shield' && def.shield || form === 'pike' && def.brace || form === 'wedge' && def.mounted && !def.ranged) return 0;
    return def.healer || def.drum ? 3 : def.ranged ? 2 : 1;
  };
  const order = units.slice().sort((a, b) => rank(a) - rank(b) || (a.x - b.x) * rx + (a.y - b.y) * ry || a.id - b.id);
  const loc = formationSlots(order.length, form, width);
  const size = order.some(u => UNITS[u.kind].big || UNITS[u.kind].siege) ? 1.5 : order.some(u => UNITS[u.kind].mounted) ? 1.12 : 0;
  const spread = Math.max(1, size / FORMATIONS[form].sp);
  const reserved = new Map(), world = [];
  const free = (px, py, region) => {
    const tx = Math.floor(px), ty = Math.floor(py);
    if (!region || !inBounds(tx, ty) || comp[idx(tx, ty)] !== region || state.map.occ[idx(tx, ty)]) return false;
    for (let yy = ty - 1; yy <= ty + 1; yy++) for (let xx = tx - 1; xx <= tx + 1; xx++) {
      const near = reserved.get(idx(xx, yy));
      if (near && near.some(([a, b]) => sq(a - px) + sq(b - py) < sq(Math.max(0.61, size - 0.1)))) return false;
    }
    return true;
  };
  for (let i = 0; i < order.length; i++) {
    const u = order[i], [r, back] = loc[i];
    const px = x + (rx * r - fx * back) * spread, py = y + (ry * r - fy * back) * spread;
    const region = compNear(comp, Math.floor(u.x), Math.floor(u.y));
    let best = null, bestD = Infinity;
    if (free(px, py, region)) best = [px, py];
    // Clip slots to the map before searching. At a cliff or gate choose
    // different free spaces on this unit's reachable side of the obstruction.
    const tx = Math.min(MAP_W - 1, Math.max(0, Math.floor(px))), ty = Math.min(MAP_H - 1, Math.max(0, Math.floor(py)));
    for (let radius = 0; radius <= 9 && !best; radius++) {
      for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const a = tx + dx + 0.5, b = ty + dy + 0.5;
        const d = sq(a - px) + sq(b - py);
        if (d < bestD && free(a, b, region)) { bestD = d; best = [a, b]; }
      }
    }
    best ||= [u.x, u.y];
    const key = idx(Math.floor(best[0]), Math.floor(best[1]));
    if (!reserved.has(key)) reserved.set(key, []);
    reserved.get(key).push(best);
    world.push(best);
  }
  return { order, world, face };
}

function moveInFormation(state, units, x, y, form, facing, width) {
  const { order, world, face } = planFormation(state, units, x, y, form, facing, width);
  const slowest = Math.min(...order.filter(u => !UNITS[u.kind].siege).map(u => UNITS[u.kind].speed));
  order.forEach((u, i) => {
    const w = world[i]; clearOrders(u); u.ord = MOVE; u.dx = w[0]; u.dy = w[1];
    u.repT = state.time + (i % 10) * 0.01; u.face = face; u.form = form;
    if (form === 'shield' || form === 'pike') u.marchSpeed = Math.min(slowest, 2);
  });
}
export function previewFormation(state, unitIds, x, y, opts = {}) {
  const units = [...unitIds].map(id => state.units.get(id)).filter(u => u && u.kind !== 'peasant');
  if (!units.length) return [];
  const form = Object.hasOwn(FORMATIONS, opts.formation) ? opts.formation : units[0].form || 'square';
  return planFormation(state, units, x, y, form, opts.face, opts.width || 0).world;
}
// attack-move: a move order on which they fight every enemy that comes within reach, then march on
export function orderAttackMove(state, unitIds, x, y, queued = false) {
  orderMove(state, unitIds, x, y, {}, queued);
  for (const u of militaryUnits(state, unitIds)) if (u.ord === MOVE) u.amove = true;
}
// stances: aggressive (chase far), defensive (default: answer nearby threats), hold (never leave the spot)
export const STANCES = { aggr: 'Aggressive', def: 'Defensive', hold: 'Hold ground' };
export function setStance(state, unitIds, stance) { for (const u of militaryUnits(state, unitIds)) u.stance = stance; }
export function setFormation(state, unitIds, form) { for (const u of militaryUnits(state, unitIds)) u.form = form; }
// Battle commands (cries.js): 'charge', 'volley' or 'hold' for the men who know how
const cryTools = state => ({ emit, human: o => isHuman(state, o), reach: u => unitRange(state, u, UNITS[u.kind]),
  foe: (u, R) => nearestEnemy(state, u, R, true, !UNITS[u.kind].ranged, 0) });
export function battleCry(state, ids, cry) {
  ensureMil(state); buildGrid(state);
  return giveCry(state, militaryUnits(state, ids).filter(u => u.owner === PLAYER), cry, cryTools(state));
}
// A war horn rallies nearby troops. Per-soldier cooldown keeps reselecting
// a group from bypassing the cost of a long engagement.
export function soundHorn(state, ids) {
  let rallied = 0;
  for (const u of militaryUnits(state, ids)) {
    if (u.owner !== PLAYER || UNITS[u.kind].siege || (u.hornReady || 0) > state.time) continue;
    if (u.routUntil) { u.routUntil = 0; u.fallback = null; holdHere(u); }
    u.morale = Math.min(100, Math.max(50, (u.morale ?? 85) + 32));
    u.ralliedUntil = state.time + 8;
    u.hornReady = state.time + 60;
    if (!rallied++) emit(state, { type: 'horn', x: u.x, y: u.y, owner: u.owner });
  }
  return rallied ? { ok: true, rallied } : { ok: false, reason: 'These soldiers are still recovering from the last rally.' };
}
export function stopUnits(state, unitIds, preserveRoute = false) {
  if(!preserveRoute)dropOrders(state,unitIds);
  for (const u of militaryUnits(state, unitIds)) holdHere(u);
}
export function orderAttack(state, unitIds, targetId, queued = false) {
  ensureMil(state);
  const units = militaryUnits(state, unitIds); if (!units.length) return;
  const tu = state.units.get(targetId), tb = tu ? null : state.buildings.get(targetId);
  if (!tu && !tb) return;
  const moat = isMoat(state, tb), way = moat && acrossMoat(state, tb, units[0].x, units[0].y); let banks = null;
  if (moat) { // three to a tile, and on to the ones beside it: a wider gap
    if (!units.some((u) => UNITS[u.kind].dig)) return { sent: 0, cannot: [], reason: 'Only slaves can fill in a canal. Hire them at a mercenary post.' };
    banks = [...state.buildings.values()].filter((b) => isMoat(state, b) && b.owner === tb.owner && dist(b.x, b.y, tb.x, tb.y) <= 2.3).sort((a, b) => dist(a.x, a.y, tb.x, tb.y) - dist(b.x, b.y, tb.x, tb.y) || a.id - b.id);
  }
  let i = 0; const cannot = []; // engines that can't fight soldiers keep the order they had
  const replace=!queued&&state.mil.pendingOrders?.length?[]:null;
  for (const u of units) {
    if (!foe(state, (tu || tb).owner, u.owner)) continue;
    if (moat && !UNITS[u.kind].dig) continue;
    if (tu && !UNITS[u.kind].dmg && !SIEGE_SHOT[u.kind] && !UNITS[u.kind].drum) { cannot.push(u.kind); continue; }
    if(replace)replace.push(u.id);
    clearOrders(u); u.repT = state.time + (i++ % 10) * 0.01;
    if (tu) { u.ord = ATKU; u.ou = tu.id; u.tu = tu.id; }
    else if (climbs(u) && tb.ladder?.owner === u.owner && u.sapper !== 'tunnel') {
      // A second right click on a ladder orders an assault over the wall.
      const dx = tb.ladder.dx, dy = tb.ladder.dy, acrossX = Math.abs(dx) >= Math.abs(dy);
      const tx = tb.x - (acrossX ? Math.sign(dx) : 0), ty = tb.y - (acrossX ? 0 : Math.sign(dy));
      const open = walk(state, tx, ty, u.owner);
      u.ord = MOVE; u.amove = true; u.dx = (open ? tx : tb.x) + .5; u.dy = (open ? ty : tb.y) + .5;
    }
    else { u.ord = ATKB; u.ob = moat ? banks[Math.floor((i - 1) / FILL.most) % banks.length].id : tb.id; if (moat) u.over = way; }
    u.hx = u.x; u.hy = u.y;
  }
  if(replace?.length)dropOrders(state,replace);
  return { sent: i, cannot };
}
// assembly point for units made at a barracks / mercenary post / siege workshop
export const RALLY_BUILDINGS = { barracks: 1, mercpost: 1, siegeworks: 1, stables: 1, cathedral: 1, excavator: 1, camelyard: 1 };
export function setRally(state, buildingId, x, y) {
  const b = state.buildings.get(buildingId); if (!b || b.owner !== PLAYER || !RALLY_BUILDINGS[b.type]) return false;
  if (x == null) { b.rally = null; return true; }
  b.rally = [Math.min(MAP_W - 0.5, Math.max(0.5, x)), Math.min(MAP_H - 0.5, Math.max(0.5, y))]; return true;
}
export function getWaveInfo(state) {
  const m = state.mil, ai = state.ai;
  return { number: m && m.wave ? m.wave.number : 0, status: ai ? ai.status : 'building', massingIn: ai && ai.status === 'massing' ? Math.max(0, ai.massingAt - state.time) : null };
}
