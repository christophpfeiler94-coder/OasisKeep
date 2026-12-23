// Seconds spent committing to the first blow. Subsequent windups fit inside
// the normal cooldown. Contact poses refer to the hand and mount bakes.
const strikes = {
  slave:       { windup: 0.25, contact: 3, reach: 0.08 },
  engineer:    { windup: 0.35, contact: 3, reach: 0.09 },
  swordsman:   { windup: 0.30, contact: 3, reach: 0.14 },
  spearman:    { windup: 0.25, contact: 3, reach: 0.10 },
  halberdier:  { windup: 0.35, contact: 0, reach: 0.11 },
  immortal:    { windup: 0.30, contact: 0, reach: 0.10 },
  archer:      { windup: 0.45, contact: 5, reach: -0.025 },
  crossbowman: { windup: 0.50, contact: 0, reach: -0.03, guard: 6, recover: 2.3 }, // he spends the wait spanning and loading, then aims
  horsearcher: { windup: 0.30, contact: 3, reach: -0.02 },
  camelknight: { windup: 0.30, contact: 4, reach: 0.12 },
  warelephant: { windup: 0.50, contact: 0, reach: 0.09 },
  ram:         { windup: 0.45, contact: 0, reach: 0 },
};

export function beginAttack(u, target, charging) {
  u.anim = 'attack';
  if (u.strikeTarget !== target) {
    u.strikeTarget = target;
    if (!charging && strikes[u.kind]) u.cd = Math.max(u.cd || 0, strikes[u.kind].windup);
  }
}

// Time zero is the release or impact. Spend the middle of the cooldown
// guarding, then play the remaining frames leading into the next strike.
export function attackFrame(kind, frames, remaining, duration) {
  if (!frames?.length) return 'idle';
  const phase = attackPhase(kind, frames, remaining, duration);
  return frames[Math.floor(phase) % frames.length];
}

export function attackPhase(kind, frames, remaining, duration) {
  if (!frames?.length || !duration) return 0;
  const action = strikes[kind];
  const elapsed = Math.max(0, duration - remaining);
  if (!action) return elapsed / duration * frames.length;
  const { windup } = action, contact = action.contact % frames.length;
  const guard = action.guard ? action.guard : contact === 0 ? Math.floor(frames.length / 2) : frames.length - contact;
  const phase = remaining <= windup
    ? guard + (frames.length - guard) * (1 - remaining / windup)
    : guard * Math.min(1, elapsed / (action.recover || 0.42));
  return (contact + Math.min(frames.length, Math.max(0, phase))) % frames.length;
}

export function strikeOffset(kind, remaining, duration) {
  const action = strikes[kind];
  if (!action) return 0;
  const progress = remaining <= action.windup
    ? Math.max(0, 1 - remaining / action.windup)
    : Math.max(0, 1 - (duration - remaining) / 0.32);
  return action.reach * progress * progress * (3 - 2 * progress);
}
