import { readySite } from './civilizations.js';
// Fixed-step combat rules. Nothing here depends on a render frame, the local
// seat, a worker finishing, or the choice of graphics settings.
import { UNITS, COMBAT, RESEARCH } from './defs.js';
import { atan2, cos, sin, sq } from './dmath.js';
import { CRIES, holding } from './cries.js';

export const RANKS = [
  { title: 'Recruit', xp: 0 },
  { title: 'Seasoned', xp: 50 },
  { title: 'Veteran', xp: 130 },
  { title: 'Royal guard', xp: 280 },
];
export const rankOf = u => u.xp >= 280 ? 3 : u.xp >= 130 ? 2 : u.xp >= 50 ? 1 : 0;
const clamp = n => Math.min(100, Math.max(0, n));
export const morale = u => u.morale ?? 85;
export const stamina = u => 100 - (u.fatigue || 0);
export const shaken = u => morale(u) < 35;
export const canCharge = u => !!UNITS[u.kind].mounted && !UNITS[u.kind].ranged &&
  (u.run || 0) >= COMBAT.chargeRun && stamina(u) >= 20 && !shaken(u);

export function gainExperience(state, u, amount) {
  if (!u || !state.units.has(u.id) || u.kind === 'peasant' || !(amount > 0)) return;
  const before = rankOf(u);
  u.xp = Math.min(500, (u.xp || 0) + amount);
  if (rankOf(u) > before) {
    u.morale = clamp(morale(u) + 15);
    if (state.events.length < 400) state.events.push({ type: 'promoted', id: u.id, x: u.x, y: u.y, owner: u.owner, rank: rankOf(u) });
  }
}

export function strikePower(u) {
  return (1 + 0.06 * rankOf(u)) * (shaken(u) ? 0.86 : 1) * (1 - 0.004 * Math.max(0, 55 - stamina(u)));
}

export function moveSpeed(u, def) { // u.rushing: he runs in a charge (set every tick in military.js)
  const fitness = 1 - 0.0045 * Math.max(0, 55 - stamina(u));
  const traction = def.mounted ? 0.66 + Math.min(0.52, (u.run || 0) * 0.17) : 1;
  const pace=def.speed*(u.regiment==='seljuk'?1.12:1)*(u.greased?1+RESEARCH.axles.per:1);
  const speed = u.marchSpeed && u.ord === 1 && !u.tu ? Math.min(pace, u.marchSpeed) : pace;
  return speed * fitness * traction * (u.rushing ? CRIES.charge.pace : 1);
}

// The same guard cannot intercept a whole volley. Consider attack direction
// at contact, not when the other unit picked a target. All tests are in radians.
export function bearingOffset(defender, x, y) {
  const angle = atan2(y - defender.y, x - defender.x);
  let d = Math.abs(angle - (defender.dir || 0)) % (Math.PI * 2);
  return d > Math.PI ? 2 * Math.PI - d : d;
}

export function guard(state, t, x, y, ranged, power) {
  if (t.kind === 'peasant' || t.routUntil || UNITS[t.kind].siege) return power;
  const off = bearingOffset(t, x, y);
  if (off >= COMBAT.flankA) return power;
  if (holding(state, t)) power *= CRIES.hold.guard;
  const def = UNITS[t.kind], wall = t.form === 'shield' && t.cohesion && def.shield;
  const fresh = stamina(t) >= 18 && !shaken(t);
  const ready = fresh && state.time >= (t.guardUntil || 0);
  let action = '', factor = 1;
  if (ranged && def.shield) {
    factor = COMBAT.shield;
    if (ready) { factor *= wall ? 0.42 : 0.82; action = 'block'; }
  } else if (!ranged && ready && (def.shield || def.brace || t.kind === 'camelknight')) {
    if (wall) { action = 'block'; factor = 0.51; }
    else if (t.anim !== 'walk' && off < 0.85 && (t.cd || 0) <= def.cd * 0.65) {
      action = 'parry'; factor = def.brace ? 0.76 : 0.61;
    }
  }
  if (action) {
    if(t.regiment==='samanid')factor*=.85;
    t.guardUntil = state.time + (wall ? 1.65 : 2.45) - rankOf(t) * 0.14;
    t.reaction = action; t.reactionAt = state.time;
    t.fatigue = clamp((t.fatigue || 0) + 4);
    if (state.events.length < 400) state.events.push({ type: action, id: t.id, kind: t.kind,
      x: t.x, y: t.y, owner: t.owner, dx: t.x - x, dy: t.y - y, arrow: ranged });
  }
  return power * factor;
}

export function recordWound(state, u, amount) {
  if (u.kind === 'peasant' || UNITS[u.kind].siege || amount <= 0) return;
  const resistance = 1 - 0.1 * rankOf(u) - (u.cohesion ? 0.15 : 0);
  u.morale = clamp(morale(u) - Math.min(35, amount / u.maxHp * 68) * resistance);
  if (u.reactionAt !== state.time) { u.reaction = 'flinch'; u.reactionAt = state.time; }
  // Events are optional and dropped when a frame is busy. Keep simulation
  // shock independent of that stream, including when a save interrupts a tick.
  if (amount >= u.hp) (state.mil.losses ||= []).push({ owner: u.owner, x: u.x, y: u.y });
}

// Sample local superiority from the existing 4x4 spatial grid, five times a
// second. A formation only confers benefits while its members stay together.
export function readLine(state, u, grid, stride) {
  let friends = 0, threats = 0, support = false, healer = false;
  const bx = u.x >> 2, by = u.y >> 2;
  for (const lord of state.lords) {
    const ally = state.team[lord.owner] === state.team[u.owner];
    if (!ally && state.cease?.[u.owner]?.[lord.owner] > state.time) continue;
    for (let y = Math.max(0, by - 1); y <= Math.min(stride - 1, by + 1); y++) {
      for (let x = Math.max(0, bx - 1); x <= Math.min(stride - 1, bx + 1); x++) {
        for (const v of grid[lord.owner][y * stride + x]) {
          if (v === u || v.hp <= 0 || v.routUntil) continue;
          const d2 = sq(u.x - v.x) + sq(u.y - v.y);
          if (d2 > 12.25) continue;
          if (!ally) { threats++; continue; }
          friends++;
          const def = UNITS[v.kind];
          if (def.healer) healer = true;
          if (v.form !== u.form || v.owner !== u.owner || !v.form || d2 > 3.61) continue;
          if (u.form === 'shield' && !def.shield || u.form === 'pike' && !def.brace) continue;
          if (cos(u.dir - v.dir) > 0.45) support = true;
        }
      }
    }
  }
  u.cohesion = support;
  u.pressure = threats - friends;
  u.inspired = healer || (u.ward || 0) > state.time;
}

export function stepReadiness(state, u, dt) {
  const def = UNITS[u.kind];
  if (def.siege || u.kind === 'peasant') return;
  const fighting = u.anim === 'attack' && !def.healer, moving = u.anim === 'walk';
  const recent = state.time - (u.lastHit ?? -99) < 4;
  if(u.regiment==='timurid')u.aimTime=moving?0:Math.min(1,(u.aimTime||0)+dt);
  const fatigue = fighting ? 3.3 : moving ? (def.mounted ? 1.25*(u.regiment==='seljuk'?.75:1) : 0.85) : -7.5;
  const training = 1 - .12 * (state.research?.[u.owner]?.drill || 0);
  const water = state.water?.[u.owner]?.domestic ?? 1;
  const drain = fatigue > 0 ? training * (1 + .26 * (1 - water)) : .65 + .35 * water;
  u.fatigue = clamp((u.fatigue || 0) + fatigue * dt * drain);
  const isolated = (u.pressure || 0) >= 3;
  let regen = !recent && !fighting ? 3.2 : isolated ? -2.6 : -0.28;
  if (u.cohesion) regen += readySite(state,u.owner,'mausoleum')?1.85:.85;
  if (u.inspired) regen += 2.4;
  if (stamina(u) < 15) regen -= 1.3;
  u.morale = clamp(morale(u) + regen * dt);
}

export function shockLine(state, grid, stride) {
  const losses = state.mil.losses;
  if (!losses?.length) return;
  for (const loss of losses) {
    const bx = loss.x >> 2, by = loss.y >> 2;
    for (let y = Math.max(0, by - 1); y <= Math.min(stride - 1, by + 1); y++) {
      for (let x = Math.max(0, bx - 1); x <= Math.min(stride - 1, bx + 1); x++) {
        for (const u of grid[loss.owner][x + stride * y]) {
          if (UNITS[u.kind].siege || u.routUntil || sq(u.x - loss.x) + sq(u.y - loss.y) > 12.25) continue;
          const shock = (u.cohesion || u.inspired ? 4 : 8) * (1 - 0.14 * rankOf(u));
          u.morale = clamp(morale(u) - shock);
        }
      }
    }
  }
  losses.length = 0;
}

export function breakCheck(state, u) {
  if (UNITS[u.kind].siege || holding(state, u) || u.sj || u.tw || u.wl || state.time < (u.ralliedUntil || 0)) return '';
  if (morale(u) <= 10 && u.pressure >= 3 && u.hp <= 0.28 * u.maxHp && !u.inspired) return 'surrender';
  if (!u.routUntil && morale(u) < 20) return 'rout';
  return '';
}

// Preserve momentum through a gentle arc, shed it on a sharp turn. A unit
// cannot build up a charge by pacing back and forth along a wall.
export function advanceRun(u, dx, dy, dt) {
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d <= 0.2 * dt) { u.run = Math.max(0, (u.run || 0) - dt * 2); return; }
  const along = u.heading == null ? 1 : (dx * cos(u.heading) + dy * sin(u.heading)) / d;
  u.run = Math.min(12, (along < 0.7 ? 0 : (u.run || 0)) + d);
  u.heading = atan2(dy, dx);
}
