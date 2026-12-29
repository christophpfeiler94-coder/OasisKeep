// Who hurts whom, and by how much: attack types against armour types, dice, and armour points, after Warcraft III. Pure rules:
// the simulation (military.js) and the stat card (ui-warfare.js) both read them here, so the card never tells a different story.
// Battles saved or recorded before these rules (state.roster below 4) are fought out with the old ones: DAMAGE_VS in defs.js.
import { relicPower } from './relics.js';
import { UNITS, RESEARCH, SIEGE_SHOT, FIRE_ARROW } from './defs.js';
import { FEAR } from './realm.js';
import { rand, rlvl, isHuman, joyOf } from './core.js';
import { strikePower, rankOf } from './tactics.js';

export const modern = state => state.roster >= 4;
export const ATTACKS = {
  blade: 'Blade', arrow: 'Piercing', bolt: 'Heavy bolt', siege: 'Siege', crush: 'Crushing',
};
export const ARMOURS = {
  none: 'Unarmoured', light: 'Light', medium: 'Medium', heavy: 'Heavy', fort: 'Fortified', engine: 'Timber engine',
};
// Warcraft III's rows are Normal, Pierce, Magic, Siege and Chaos. The last column is our own: engines are torn apart by hand.
export const EFFECT = {
  blade: { none: 1,   light: 1,    medium: 1.5, heavy: 1, fort: .7,  engine: 2 },
  arrow: { none: 1.5, light: 2,    medium: .75, heavy: 1, fort: .35, engine: .35 },
  bolt:  { none: 1,   light: 1.25, medium: .75, heavy: 3, fort: .35, engine: .35 },
  siege: { none: 1.5, light: 1,    medium: .5,  heavy: 1, fort: 1.5, engine: 1.5 },
  crush: { none: 1,   light: 1,    medium: 1,   heavy: 1, fort: 1,   engine: 2 },
};
// A blow is base + dice d sides. armour: type and points; every point is worth 6% more staying power.
const unit = (attack, base, dice, sides, armour, points = 0) => ({ attack, base, dice, sides, armour, points });
export const WAR = {
  peasant:     unit('', 0, 0, 0, 'none'),
  slave:       unit('blade', 1, 1, 2, 'light'),
  engineer:    unit('blade', 1, 1, 3, 'light', 1),
  prospector:  unit('', 0, 0, 0, 'light'),
  archer:      unit('arrow', 13, 1, 6, 'medium'),
  crossbowman: unit('bolt', 45, 1, 12, 'medium', 3),
  spearman:    unit('blade', 5, 1, 4, 'medium'),
  swordsman:   unit('blade', 16, 1, 7, 'heavy', 3),
  halberdier:  unit('blade', 12, 1, 7, 'heavy', 1),
  immortal:    unit('blade', 19, 1, 9, 'heavy', 4),
  dervish:     unit('', 0, 0, 0, 'none'),
  hakim:       unit('', 0, 0, 0, 'none'),
  drummer:     unit('', 0, 0, 0, 'medium', 1),
  horsearcher: unit('arrow', 15, 1, 5, 'light', 3),
  camelknight: unit('blade', 19, 1, 9, 'heavy', 4),
  warelephant: unit('crush', 32, 2, 9, 'fort', 1),
  sandworm:    unit('', 0, 0, 0, 'heavy', 4),
  ram:         unit('siege', 0, 0, 0, 'engine', 2),
  siegetower:  unit('', 0, 0, 0, 'engine', 2),
  catapult:    unit('siege', 46, 1, 16, 'engine'),
  trebuchet:   unit('siege', 72, 1, 24, 'engine'),
};
const mounted = k => !!UNITS[k].mounted && k !== 'warelephant' && k !== 'sandworm';
// What a soldier is trained for: a passive skill on his card, and a multiplier on the blow.
export const SKILLS = {
  spearman:   [{ name: 'Pike', vs: 'riders', on: mounted, k: 4 }, { name: 'Pike', vs: 'elephants', on: k => k === 'warelephant', k: 8 }],
  halberdier: [{ name: 'Halberd', vs: 'riders', on: mounted, k: 2.5 }, { name: 'Halberd', vs: 'elephants', on: k => k === 'warelephant', k: 5 }],
  immortal:   [{ name: 'Royal spear', vs: 'riders', on: mounted, k: 2 }, { name: 'Royal spear', vs: 'elephants', on: k => k === 'warelephant', k: 2.5 }],
};
export const reduction = points => .06 * points / (1 + .06 * points);
export function effect(attacker, target) {
  const a = attacker ? WAR[attacker] : null, d = WAR[target];
  let k = EFFECT[a?.attack || 'arrow'][d.armour];
  for (const s of (attacker && SKILLS[attacker]) || []) if (s.on(target)) k *= s.k;
  return k;
}
export function armourOf(state, u) {
  const w = WAR[u.kind], own = w.points;
  const bonus = UNITS[u.kind].siege ? RESEARCH.frames.per * rlvl(state, u.owner, 'frames') : 2 * rlvl(state, u.owner, 'armour') + rankOf(u) + relicPower(state, u.owner, 'armour');
  return { type: w.armour, points: own, bonus, total: own + bonus };
}
// research, experience, courage, a contented realm and the drum: everything that strengthens a blow before it lands
function power(state, u, drum) {
  const def = UNITS[u.kind];
  let k = strikePower(u) * drum;
  if (u.owner !== undefined && !def.siege) k *= 1 + (def.ranged ? RESEARCH.arrows.per * rlvl(state, u.owner, 'arrows') : RESEARCH.blades.per * rlvl(state, u.owner, 'blades'));
  if (def.siege && rlvl(state, u.owner, 'naphtha') && SIEGE_SHOT[u.kind]) k *= 1.4;
  if (!def.siege) k *= 1 + relicPower(state, u.owner, 'damage');
  if (!def.siege && isHuman(state, u.owner) && joyOf(state, u.owner)) k *= 1 + FEAR.dmg * joyOf(state, u.owner);
  return k;
}
const mean = w => w.base + w.dice * (w.sides + 1) / 2;
export function attackOf(state, u, drum = 1) {
  const w = WAR[u.kind];
  if (!w.attack || !w.dice) return null;
  return { type: w.attack, min: w.base + w.dice, max: w.base + w.dice * w.sides, bonus: Math.round(mean(w) * (power(state, u, drum) - 1)) };
}
export function strike(state, u, drum = 1) {
  const w = WAR[u.kind], a = attackOf(state, u, drum);
  if (!a) return 0;
  let n = w.base + a.bonus;
  for (let i = 0; i < w.dice; i++) n += 1 + Math.floor(rand(state) * w.sides);
  return Math.max(1, n);
}
// the bowmen of a keep or a minaret, who are not on the map: dmg is what an arrow does to a man in medium armour
export function fortArrow(state, owner, dmg) {
  const m = dmg / EFFECT.arrow.medium;
  let k = 1 + RESEARCH.arrows.per * rlvl(state, owner, 'arrows');
  if (isHuman(state, owner) && joyOf(state, owner)) k *= 1 + FEAR.dmg * joyOf(state, owner);
  return Math.round(m * .85) + Math.floor(rand(state) * (Math.round(m * .3) + 1)) + Math.round(m * (k - 1));
}
// what gets through: the type of the blow against the type of the armour, then the points
export const through = (state, attacker, target) => effect(attacker, target.kind) * (1 - reduction(armourOf(state, target).total));
// a burning arrow bites into timber engines, unless wet hides hang over them
export const scorch = (state, shooter, target) => shooter?.kind === 'archer' && UNITS[target.kind].siege && rlvl(state, shooter.owner, 'firearrows') && !rlvl(state, target.owner, 'frames') ? FIRE_ARROW.engine : 1;
// winged heads hold off what a spear is made for: riders and elephants (SKILLS), for everyone who carries one
export const winged = (state, u, target) => u && UNITS[u.kind].brace && SKILLS[u.kind]?.some(s => s.on(target.kind)) ? 1 + RESEARCH.spearheads.per * rlvl(state, u.owner, 'spearheads') : 1;
// how long an engine takes between two shots (cd without any study), and how much harder it is on walls
export const reloadOf = (state, owner, cd) => cd * (1 - RESEARCH.winches.per * rlvl(state, owner, 'winches'));
export const batter = (state, owner) => 1 + RESEARCH.boulders.per * rlvl(state, owner, 'boulders');
export const stoneThrough = (state, target) => EFFECT.siege[WAR[target.kind].armour] * (1 - reduction(armourOf(state, target).total));
