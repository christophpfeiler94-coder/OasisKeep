// Display time is continuous between the 20 Hz simulation ticks. The animation
// samples never drive damage, targeting, random numbers or pathfinding.
import { attackPhase, strikeOffset } from './combat.js';

const unit = x => Math.max(0, Math.min(1, x));
const ease = t => t * t * (3 - 2 * t);
export function turnTowards(from, target, step) {
  const d = Math.atan2(Math.sin(target - from), Math.cos(target - from));
  return from + Math.max(-step, Math.min(step, d));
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
  const attacking = u.anim === 'attack';
  const reach = attacking ? strikeOffset(u.kind, remaining, def.cd) : 0;
  const rigid = def.siege || def.big;
  out.forward = reach - (rigid ? 0 : .065 * weight);
  out.lean = rigid ? 0 : (u.reaction === 'block' ? -.13 : .16) * weight
    - (u.routUntil ? .14 : 0) - (attacking && !def.ranged ? .42 * reach : 0);
  out.twist = def.siege || def.mounted ? 0 : (u.swingSide || 1) * (reach * 1.32 + weight * .16);
  out.guard = !rigid && u.reaction !== 'flinch' ? weight : 0;
  return out;
}

// Knee buckle, angular acceleration then short bounce. Fold sideways on a
// mount, fall away from the killing blow on foot. Stay at the final angle.
export function fallPose(out, t, mounted, surrender) {
  const progress = unit(t / (mounted ? .82 : .64));
  const impact = unit((progress - .18) / .65);
  const turn = impact * impact;
  out.knee = surrender ? ease(unit(t / .48)) : Math.sin(Math.PI * progress) * .85;
  out.angle = surrender ? -.16 * out.knee : 1.54 * turn - .09 * Math.sin(Math.PI * unit((progress - .83) / .17));
  out.lift = surrender ? 0 : (mounted ? .25 : .075) * turn;
  return out;
}
