// The stat card of a selected unit, after Warcraft III: health, damage with its bonus, armour, speed, range, skills and
// experience. Every number comes from warfare.js, the same rules the battle is fought with.
import { UNITS, RESEARCH, SIEGE_SHOT, FIRE_ARROW } from './defs.js';
import { rlvl } from './core.js';
import { ATTACKS, ARMOURS, EFFECT, SKILLS, WAR, armourOf, attackOf, modern, reduction, reloadOf, batter } from './warfare.js';
import { RANKS, rankOf, moveSpeed } from './tactics.js';
import { unitRange, drumPower } from './military.js';
import { paceOf } from './towers.js';

const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const line = d => icon(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`);
const ICONS = {
  blade: line('M19 3L9 13M19 3L18 8L10.5 15M19 3L14 4L8.5 11M6 11L13 18M9.5 14.500L4 20'),
  arrow: line('M4 20L18 6M20 4L18.500 10L14 5.500ZM4 20L4 16M4 20L8 20M7 17L7 13M7 17L11 17'),
  bolt: line('M4 20L20 4M20 4L15 6L18 9ZM5 9Q5 5 9 5M5 9Q6 16 15 19M9 5Q16 6 19 15M5 9L9 5M15 19L19 15'),
  siege: line('M4 20H20M7 20L12 11L17 20M6 14L17 7M17 7A2.500 2.500 0 1 0 21 5A2.500 2.500 0 0 0 17 7M6 14L4 17H8Z'),
  crush: line('M5 4Q3 14 10 17Q17 19 20 12M9 4Q8 11 12 13Q16 14 20 12M5 20H19'),
  armour: line('M12 3L20 6V12Q20 18 12 21Q4 18 4 12V6ZM12 3V21'),
  speed: line('M13 3L6 13H12L10 21L18 10H12Z'),
  range: line('M12 3A9 9 0 1 0 21 12M12 8A4 4 0 1 0 16 12M12 12L21 3M17 3H21V7'),
  walls: line('M4 21V8H7V10H10V8H14V10H17V8H20V21ZM4 15H20'),
};
const pace = cd => cd <= 1.05 ? 'Fast' : cd <= 1.45 ? 'Average' : cd <= 2.2 ? 'Slow' : 'Very slow';
const pct = v => Math.round(v * 100) + '%';
const list = names => names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0];

export function blowText(kind) {
  const w = WAR[kind];
  return w.dice ? `${w.base + w.dice}–${w.base + w.dice * w.sides} ${ATTACKS[w.attack].toLowerCase()}` : 'unarmed';
}
export const armourText = kind => `${WAR[kind].points} ${ARMOURS[WAR[kind].armour].toLowerCase()}`;

// what a type of blow is good and bad at, in words; and what a type of armour fears
export function strengths(attack) {
  const row = EFFECT[attack], of = f => Object.keys(row).filter(a => f(row[a])).map(a => WEARS[a]);
  return { strong: of(v => v > 1), weak: of(v => v < 1) };
}
export function fears(armour) {
  const of = f => Object.keys(EFFECT).filter(a => f(EFFECT[a][armour])).map(a => BLOWS[a]);
  return { weak: of(v => v > 1), strong: of(v => v < 1) };
}

// everything on the card for one soldier, or the average of a group of one kind
export function stats(state, units) {
  const u = units[0], def = UNITS[u.kind], n = units.length;
  const mean = f => units.reduce((v, x) => v + f(x), 0) / n;
  const a = attackOf(state, u), arm = armourOf(state, u);
  const bonus = a ? Math.round(mean(x => attackOf(state, x, def.siege ? 1 : drumPower(state, x)).bonus)) : 0;
  const total = mean(x => armourOf(state, x).total), rank = rankOf(u);
  return {
    kind: u.kind, n, hp: Math.ceil(mean(x => x.hp)), maxHp: Math.round(mean(x => x.maxHp)),
    attack: a && { type: a.type, min: a.min, max: a.max, bonus }, walls: def.siege ? Math.round(def.bdmg * batter(state, u.owner)) : def.bdmg >= 20 ? def.bdmg : 0,
    armour: { type: arm.type, points: arm.points, bonus: Math.round(total - arm.points), cut: reduction(total) },
    spear: def.brace ? { heads: 1 + RESEARCH.spearheads.per * rlvl(state, u.owner, 'spearheads'), reach: RESEARCH.shafts.per * rlvl(state, u.owner, 'shafts'), spike: rlvl(state, u.owner, 'buttspikes') } : null,
    fire: u.kind === 'archer' && !!rlvl(state, u.owner, 'firearrows'),
    cd: def.siege ? +reloadOf(state, u.owner, def.cd).toFixed(1) : +mean(x => paceOf(state, x, def)).toFixed(2), range: def.ranged ? unitRange(state, u, def) : 0, speed: moveSpeed(u, def),
    rank, xp: Math.floor(u.xp || 0), next: RANKS[rank + 1]?.xp || 0, floor: RANKS[rank].xp || 0, kills: u.kills || 0,
  };
}
const BLOWS = { blade: 'blades', arrow: 'arrows', bolt: 'crossbow bolts', siege: 'siege stones', crush: 'elephants' };
const WEARS = { none: 'the unarmoured', light: 'light', medium: 'medium', heavy: 'heavy', fort: 'fortified', engine: 'siege engines' };
const plus = v => v > 0 ? ` <i class="up">+${v}</i>` : v < 0 ? ` <i class="down">−${-v}</i>` : '';
const row = (ic, name, value, sub, title = '') => `<div class="stat" title="${title}">${ICONS[ic]}<span class="g"><small>${name}</small><b class="num">${value}</b>${sub ? `<em>${sub}</em>` : ''}</span></div>`;

function sheet(s) {
  const def = UNITS[s.kind], out = [];
  if (s.attack) {
    const t = strengths(s.attack.type), all = Object.entries(EFFECT[s.attack.type]).map(([k, v]) => `${ARMOURS[k]} ${pct(v)}`).join(' · ');
    out.push(row(s.attack.type, `Damage · ${ATTACKS[s.attack.type]}`, `${s.attack.min}–${s.attack.max}${plus(s.attack.bonus)}`,
      [t.strong.length && 'Strong against ' + list(t.strong), t.weak.length && 'Weak against ' + list(t.weak)].filter(Boolean).join('<br>'), 'Against armour: ' + all));
  }
  if (s.walls) out.push(row('walls', 'Damage · buildings', s.walls, ''));
  const f = fears(s.armour.type), all = Object.keys(EFFECT).map(k => `${ATTACKS[k]} ${pct(EFFECT[k][s.armour.type])}`).join(' · ');
  out.push(row('armour', `Armour · ${ARMOURS[s.armour.type]}`, `${s.armour.points}${plus(s.armour.bonus)}`,
    (s.armour.cut > .005 ? `Takes ${pct(s.armour.cut)} less damage` : 'No protection') + (f.weak.length ? '<br>Weak against ' + list(f.weak) : ''), 'Damage taken from: ' + all));
  out.push('<div class="pair">' + (s.attack || s.walls ? row('speed', 'Attack speed', pace(s.cd), `Every ${s.cd} s`) : '')
    + row('range', 'Range', s.range ? s.range.toFixed(1).replace('.0', '') : def.dmg || s.walls ? 'Melee' : '—', SIEGE_SHOT[s.kind] ? `Not under ${SIEGE_SHOT[s.kind].min}` : '') + '</div>');
  const skills = {};
  for (const k of SKILLS[s.kind] || []) (skills[k.name] ||= []).push(`×${+(k.k * (s.spear?.heads || 1)).toFixed(2)} against ${k.vs}`);
  if (def.brace) (skills['Brace'] = [s.spear.spike ? 'stops a charge from the front and the side, and hurts the rider 50% more' : 'stops a charge from the front']);
  if (s.spear?.reach) (skills['Long shaft'] = [`reaches ${s.spear.reach.toFixed(1)} tiles further`]);
  if (def.shield) (skills['Shield'] = ['blocks part of arrows and blows from the front']);
  if (def.trample) (skills['Trample'] = ['hurts everyone around the target']);
  if (def.dmg && def.mounted && !def.ranged && !def.trample) (skills['Charge'] = ['×1.8 on the first blow after a run']);
  if (def.torch) (skills['Torch'] = ['sets wooden buildings on fire']);
  if (s.fire) (skills['Fire arrows'] = [`burn for ${FIRE_ARROW.burn} s, set wood and pitch alight`]);
  for (const k in skills) out.push(`<p class="skill"><b>${k}</b> ${skills[k].join(', ')}</p>`);
  if (!def.siege && s.kind !== 'peasant' && s.n === 1) {
    const f = s.next ? (s.xp - s.floor) / (s.next - s.floor) : 1;
    out.push(`<div class="xp"><span>${RANKS[s.rank].title}</span><span class="num">${s.next ? `${s.xp} / ${s.next} XP` : 'Highest rank'} · ${s.kills} kill${s.kills === 1 ? '' : 's'}</span></div><div class="hp gold"><i style="width:${pct(Math.max(0, Math.min(1, f)))}"></i></div>`);
  }
  return out.join('');
}

// sel() gives the ids that are selected now. Of a mixed group the card shows the kind there is most of.
export function statCard(S, sel, thumb, tag = '') {
  const pick = () => {
    const kinds = new Map(), state = S();
    for (const id of sel()) { const u = state.units.get(id); if (u) (kinds.get(u.kind) || kinds.set(u.kind, []).get(u.kind)).push(u); }
    return [...kinds.values()].sort((a, b) => b.length - a.length)[0];
  };
  if (!modern(S()) || !pick()) return null;
  const node = document.createElement('div'); node.className = 'statCard';
  let shown = '';
  function refresh() {
    const units = pick(); if (!units) return;
    const u = units[0], s = stats(S(), units), f = s.hp / s.maxHp;
    const html = `<div class="who">${thumb('units', u.kind)}<div class="g"><h3>${UNITS[u.kind].label}${s.n > 1 ? ` <span class="num">× ${s.n}</span>` : ''}${tag}</h3>`
      + `<div class="hp"><i style="width:${pct(Math.max(0, Math.min(1, f)))};background:var(--${f > .5 ? 'good' : f > .25 ? 'warn' : 'bad'})"></i></div>`
      + `<span class="num life">${s.hp} / ${s.maxHp}${s.n > 1 ? ' <small>each, on average</small>' : ''}</span></div></div>` + sheet(s);
    if (html !== shown) node.innerHTML = shown = html;
  }
  return { node, refresh };
}
