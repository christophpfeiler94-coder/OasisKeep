// Display time is continuous between the 20 Hz simulation ticks. The animation
// samples never drive damage, targeting, random numbers or pathfinding.
import { attackPhase, strikeOffset } from './combat.js';

const unit = x => Math.max(0, Math.min(1, x));
const ease = t => t * t * (3 - 2 * t);
export function turnTowards(from, target, step) {
  const d = Math.atan2(Math.sin(target - from), Math.cos(target - from));
  return from + Math.max(-step, Math.min(step, d));
}

// Simulation steps arrive at 20 Hz. Walk the drawn man evenly between the last two instead of lunging at each new one,
// which made every marching unit tremble. r is the unit's view record; returns the ground covered this frame.
export const TICK = .05;
export function follow(r, x, y, now, fraction, dt) {
  if (r.t1 === undefined || now < r.t1 || (x - r.x) ** 2 + (y - r.y) ** 2 > 9) {
    r.t0 = r.t1 = now; r.x0 = r.x1 = r.x = x; r.y0 = r.y1 = r.y = y;
    return 0;
  }
  if (now > r.t1) { r.t0 = Math.max(r.t1, now - .25); r.x0 = r.x1; r.y0 = r.y1; r.t1 = now; }
  r.x1 = x; r.y1 = y;
  const span = r.t1 - r.t0, k = span > 1e-6 ? unit((now + fraction - TICK - r.t0) / span) : 1;
  const a = 1 - Math.exp(-dt * 24);
  const dx = (r.x0 + (x - r.x0) * k - r.x) * a, dy = (r.y0 + (y - r.y0) * k - r.y) * a;
  r.x += dx; r.y += dy;
  return Math.hypot(dx, dy);
}

// Where he is drawn beside his true place: at his bench, or round the campfire. Eased, so neither arriving nor leaving is a jump.
export function stepAside(r, x, y, dt, rate) {
  if (r.ox === undefined) { r.ox = x; r.oy = y; return; }
  const a = 1 - Math.exp(-dt * rate);
  r.ox += (x - r.ox) * a; r.oy += (y - r.oy) * a;
}

// The same for someone who has a way to go to where he is drawn: at a walk, not all at once. True while he is under way, r.aim is his heading.
export function walkAside(r, x, y, dt, speed) {
  if (r.ox === undefined) { r.ox = x; r.oy = y; return false; }
  const dx = x - r.ox, dy = y - r.oy, d = Math.hypot(dx, dy), step = speed * dt;
  if (d <= step || d < 1e-3) { r.ox = x; r.oy = y; return false; }
  r.ox += dx / d * step; r.oy += dy / d * step; r.aim = Math.atan2(dy, dx);
  return true;
}

// Which way the man is seen to act. The order flips the moment he arrives, a step before his drawn body does; and a
// crowd pushes standing men about, or holds marching ones up. The feet follow what the eye sees.
export function visibleAct(r, act, distance, dt, speed, busy) {
  if (dt > 0) r.v = (r.v || 0) + (distance / dt - (r.v || 0)) * (1 - Math.exp(-dt * 20));
  const v = (r.v || 0) / speed, was = r.act;
  if (act === 'walk') r.stall = v < .1 ? (r.stall || 0) + dt : 0;
  else r.stall = 0;
  if (act === 'walk') r.act = r.stall > .2 ? 'idle' : 'walk';
  else if (act === 'idle' || act === 'attack' && !busy) r.act = v > (was === 'walk' ? .2 : .45) ? 'walk' : act;
  else r.act = act;
  return r.act;
}

// A critically damped turn: the body starts to swing, and settles, instead of rotating at a fixed rate and stopping dead.
export function swingTo(r, want, dt, k, limit) {
  if (r.dir === undefined) { r.dir = want; r.turn = 0; return want; }
  const d = Math.atan2(Math.sin(r.dir - want), Math.cos(r.dir - want)), e = Math.exp(-k * dt), w = (r.turn || 0) + k * d;
  let next = (d + w * dt) * e, turn = ((r.turn || 0) - w * k * dt) * e;
  const most = limit * dt;
  if (Math.abs(next - d) > most) { next = d + Math.sign(next - d) * most; turn = Math.sign(turn) * Math.min(Math.abs(turn), limit); }
  r.turn = turn;
  r.dir += next - d;
  return r.dir;
}

// Blend from one act into the next. The GPU mixes two keys, so the change goes in two smooth legs: the key pair on
// show runs on to one of its ends, and that end melts into the key the new act will have reached by then.
// fadeLead(): seconds to look ahead when choosing that key, on the frame an act begins; 0 otherwise.
const SETTLE = .045;
export function fadeLead(r, tag, clock, length) {
  if (r.tag === tag) return 0;
  const first = r.tag === undefined || !r.shown;
  r.tag = tag;
  if (first || !(length > 0)) { r.fade = 0; return 0; }
  const s = r.shown;
  // Even keys only: half as many geometry pairs to keep for each unit.
  const even = /[02468]$/.test(s.to) && !/[02468]$/.test(s.from);
  r.fadeA = s.from; r.fadeB = s.to; r.fadeM = s.mix; r.fadeEnd = s.mix > 0 && (even || s.mix > .5 && !/[02468]$/.test(s.from)) ? 1 : 0;
  r.fadeFrom = r.fadeEnd ? s.to : s.from; r.fadeTo = null;
  r.fadeAt = clock; r.fade = length + (Math.abs(r.fadeEnd - s.mix) > .02 ? SETTLE : 0);
  return r.fade;
}
// The walk goes on under a fade: end it on an even key, at the moment the stride gets there. rate: keys a second.
export function leadWalk(r, key, set, stride, rate) {
  const pos = stride * set.length, k = 2 * Math.ceil((pos + r.fade * rate) / 2);
  r.fade = Math.min(.4, (k - pos) / rate);
  return samplePose(key, set, k);
}
export function fadeKeys(r, key, clock) {
  if (r.fade) {
    const t = clock - r.fadeAt, settle = Math.abs(r.fadeEnd - r.fadeM) > .02 ? SETTLE : 0;
    r.fadeTo ||= key.mix > .5 ? key.to : key.from;
    if (t < 0 || t >= r.fade) r.fade = 0;
    else if (t < settle) { key.from = r.fadeA; key.to = r.fadeB; key.mix = r.fadeM + (r.fadeEnd - r.fadeM) * (t / settle); }
    else { key.from = r.fadeFrom; key.to = r.fadeTo; key.mix = ease((t - settle) / (r.fade - settle)); }
  }
  const s = r.shown ||= {};
  s.from = key.from; s.to = key.to; s.mix = key.mix;
  return key;
}

// Standing men breathe, shift their weight and now and then look about, each at his own pace.
export function idleLife(out, clock, phase) {
  const t = clock * (.86 + .045 * phase) + phase * 37;
  out.sway = .0055 * Math.sin(t * 2.6) + .006 * Math.sin(t * .43);
  const look = Math.sin(t * .31) + .6 * Math.sin(t * .73 + 1.3);
  out.twist = .03 * Math.sin(t * .39 + 2) + (Math.abs(look) > .9 ? .3 * (look - Math.sign(look) * .9) : 0);
  return out;
}

// Reuse a record in the renderer's hot loop. Sequence positions are in keys,
// and can wrap (walk, attack) or stop at the last key (siege drawbridge).
export function samplePose(out, keys, pos, loop = true) {
  if (!keys?.length) return still(out);
  const n = keys.length;
  const frame = loop ? ((pos % n) + n) % n : Math.max(0, Math.min(n - 1, pos));
  const i = Math.floor(frame);
  out.from = keys[i];
  out.to = keys[(i + 1) % n];
  out.mix = frame - i;
  return out;
}

export function still(out, key = 'idle') {
  out.from = out.to = key;
  out.mix = 0;
  return out;
}

// Follow the extra keys which bridge a wide turn (inbetween.js) without disturbing the timing of the set.
export function through(out, between) {
  const gap = between?.[out.from];
  if (!gap || gap.to !== out.to || !(out.mix > 0)) return out;
  const x = out.mix * (gap.keys.length + 1), i = Math.min(gap.keys.length, Math.floor(x));
  if (i) out.from = gap.keys[i - 1];
  if (i < gap.keys.length) out.to = gap.keys[i];
  out.mix = x - i;
  return out;
}

export function strikePose(out, kind, frames, remaining, duration) {
  samplePose(out, frames, attackPhase(kind, frames, remaining, duration));
  if (kind === 'archer' && out.to === 'attack5' && out.from === 'attack4') out.to = 'nocked';
  if (kind === 'horsearcher' && out.to === 'attack3' && out.from === 'attack2') out.to = 'nocked';
  return out;
}

export function enginePose(out, sync, keys, since, cd) {
  if (since < 0) return still(out);
  if (sync === 'treb') {
    if (since < .32) return samplePose(out, keys, since / .32 * 4, false);
    if (since < .9) return samplePose(out, keys, 4 + (since - .32) / .58, false);
    if (since < cd * .35) return still(out);
    return samplePose(out, keys, 6 + (since - cd * .35) / (cd * .45) * 3, false);
  }
  if (sync === 'throw') {
    if (since < .3) return samplePose(out, keys, since / .3 * 4);
    if (since < 1.5) return samplePose(out, keys, 4 + (since - .3) / 1.2 * 3, false);
    return still(out);
  }
  return samplePose(out, keys, since / cd * keys.length);
}

export function combatMotion(out, u, def, now, remaining) {
  const hit = Math.max(0, now - (u.reactionAt ?? -10));
  const weight = hit < .34 ? ease(Math.min(1, hit / .065, (.34 - hit) / .22)) : 0;
  const reel = Math.max(0, now - (u.staggerAt ?? -10)); // knocked off his balance (military.js): thrown back, then he catches himself
  const daze = reel < .6 ? ease(Math.min(1, reel / .09, (.6 - reel) / .4)) : 0;
  const attacking = u.anim === 'attack';
  const reach = attacking ? strikeOffset(u.kind, remaining, def.cd) : 0;
  const rigid = def.siege || def.big;
  const lunge = reach - (rigid ? 0 : .065 * weight + .13 * daze), foot = !rigid && !def.mounted;
  // Men on foot lunge from planted feet: the pose shader carries the trunk forward. Mounts shove with their whole weight.
  out.forward = foot ? 0 : lunge;
  out.sway = foot ? lunge : 0;
  out.lean = rigid ? 0 : (u.reaction === 'block' ? -.13 : .16) * weight + .42 * daze
    - (u.routUntil ? .14 : 0) - (attacking && !def.ranged ? .42 * reach : 0);
  out.twist = def.siege || def.mounted ? 0 : (u.swingSide || 1) * (reach * 1.32 + weight * .16 + daze * .34);
  out.guard = !rigid && u.reaction !== 'flinch' ? weight : 0;
  return out;
}

// Knee buckle, angular acceleration then short bounce. Fold sideways on a
// mount, fall away from the killing blow on foot. Stay at the final angle.
// bulk: half the width of a beast, which it lies on; a very wide one takes its time to topple.
export function fallPose(out, t, mounted, surrender, bulk = .19) {
  const progress = unit(t / (mounted ? .82 + Math.max(0, bulk - .2) * 6 : .64));
  const impact = unit((progress - .18) / .65);
  const turn = impact * impact;
  out.knee = surrender ? ease(unit(t / .48)) : Math.sin(Math.PI * progress) * .85 + .26 * turn;
  out.angle = surrender ? -.16 * out.knee : 1.54 * turn - .09 * Math.sin(Math.PI * unit((progress - .83) / .17));
  out.lift = surrender ? 0 : (mounted ? bulk : .095) * turn;
  out.twist = surrender || mounted ? 0 : .4 * turn; // one shoulder down, the legs drawn up a little: a man, not a plank
  return out;
}
