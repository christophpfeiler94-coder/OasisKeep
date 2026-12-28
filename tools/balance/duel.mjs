// What is a soldier worth? Fights between equal VALUE, not equal numbers, on open sand (tests/arena.mjs: only the military runs).
//   node tools/balance/duel.mjs [duels|ground|walls|engines|mercs|helpers]... [--roster 15] [--seeds 2] [--quick]
// Without a name it runs everything, in about a minute. --roster 15 plays with the numbers from before roster 16 (src/balance.js).
//
// VALUE of a man = his gold
//                + the market's sale price of every good he takes (what the lord gives up by arming him instead of selling)
//                + wage() x the seconds a craftsman spends on his weapon (ECO: time per piece).
// Sale rather than purchase price, because lords arm from their own workshops. The wage is set
// low because the sale price already pays for much of the work: it only leans the scales towards what is quick to make.
//
// Both sides attack-move at each other from 16 tiles; idle men are sent on again. Every pair is fought on --seeds seeds (half as many
// for the large armies), each with the sides swapped. A cell is the row's SCORE in per cent: 50 + half the difference between the
// shares of value that survive (by health left), so 100 = the row lost nothing, 50 = even, 60 = "60:40". --quick fights only the smaller size.
import { UNITS, PRICES, MERC_COST, SIEGE_COST, SIEGE_CREW } from '../../src/defs.js';
import { ECO, PRODUCTS } from '../../src/economy.js';
import { spawnUnit, placeBuilding } from '../../src/core.js';
import { orderAttackMove, orderAttack } from '../../src/military.js';
import { useRules, LATEST } from '../../src/balance.js';
import { arena, march } from '../../tests/arena.mjs';

export const wage = () => 11 / ECO.spearmaker.time; // gold a second: half a coin while a spear took 22 s, and as work slows down (state.roster 18) every worker earns less
export const FIGHTERS = ['archer', 'crossbowman', 'spearman', 'swordsman', 'halberdier', 'immortal', 'horsearcher', 'camelknight', 'warelephant'];
const SHORT = { archer: 'arch', crossbowman: 'xbow', spearman: 'spear', swordsman: 'sword', halberdier: 'halb', immortal: 'immo', horsearcher: 'h.arch', camelknight: 'camel', warelephant: 'eleph' };
export const SIZES = [750, 2250]; // two elephants or 22 spearmen; six or 67
const MAKER = { bows: () => ECO.fletcher, crossbows: () => PRODUCTS.fletcher.crossbows, spears: () => ECO.spearmaker, swords: () => ECO.blacksmith, armour: () => ECO.tannery };
const labour = (good) => { const m = MAKER[good]?.(); return m ? wage() * m.time * m.inPer / (m.batch * m.outPer) : 0; };
export const costValue = (cost) => Object.entries(cost).reduce((n, [k, v]) => n + v * (k === 'gold' ? 1 : PRICES[k][1] + labour(k)), 0);
export const valueOf = (k) => costValue(UNITS[k].siege ? SIEGE_COST[k] : UNITS[k].cost) + (SIEGE_CREW[k] || 0) * costValue(SIEGE_COST.engineer);

let field = null;
export function fresh(seed, roster = LATEST) {
  if (!field) field = arena();
  const s = field; useRules(roster); s.roster = roster;
  s.units.clear(); s.events.length = 0; s.seed = seed; s.time = 0; s.nextId = 1000; s.research = {}; // the same fight again, whatever was fought before
  for (const k of ['projectiles', 'shots', 'losses', 'renewals', 'docks']) if (s.mil?.[k]) s.mil[k].length = 0;
  return s;
}
// army: [[kind, count], ...]; the first kinds stand in front, bowmen behind. dir 1 = faces right
function line(s, owner, army, x, dir) {
  const all = [];
  let depth = 0;
  for (const [kind, n] of army) {
    const gap = UNITS[kind].big ? 1.6 : .7, wide = Math.max(1, Math.min(n, Math.round(9.8 / gap)));
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / wide), col = i % wide, inRow = Math.min(wide, n - row * wide);
      all.push(spawnUnit(s, kind, owner, x - dir * (depth + row * gap), 64 + (col - (inRow - 1) / 2) * gap, { dir: dir > 0 ? 0 : Math.PI }));
    }
    depth += Math.ceil(n / wide) * gap + .3;
  }
  return all;
}
const left = (units) => { let n = 0, all = 0; for (const u of units) { const v = u.worth ?? 1; all += v; if (u.hp > 0) n += v * u.hp / u.maxHp; } return n / all; };
const centre = (units) => { let x = 0, y = 0, n = 0; for (const u of units) if (u.hp > 0) { x += u.x; y += u.y; n++; } return [x / n, y / n]; };
// fought to the end or for `secs`; returns the shares of each side that survive
export function battle(a, b, { seed = 1, swap = false, secs = 120, roster = LATEST, worth = null, stand = false } = {}) {
  const s = fresh(seed * 7919, roster);
  const A = line(s, swap ? 1 : 0, a, swap ? 72 : 56, swap ? -1 : 1), B = line(s, swap ? 0 : 1, b, swap ? 56 : 72, swap ? 1 : -1);
  if (worth) for (const u of [...A, ...B]) u.worth = worth(u.kind);
  if (stand) for (const u of A) { u.form = 'pike'; u.stance = 'hold'; }
  const alive = (us) => us.some((u) => u.hp > 0 && UNITS[u.kind].dmg);
  for (let t = 0; t < secs && alive(A) && alive(B); t += 2) {
    for (const [us, them] of stand ? [[B, A]] : [[A, B], [B, A]]) { // stand: the first side holds its ground in a close pike line (form 'pike')
      const idle = us.filter((u) => u.hp > 0 && !u.ord && !u.routUntil && !u.tu).map((u) => u.id); // ord 0: he stands
      if (idle.length) orderAttackMove(s, idle, ...centre(them));
    }
    march(s, 40); s.events.length = 0;
  }
  return [left(A), left(B)];
}
export const score = (x, y) => 50 + 50 * (x - y);
const troop = (kind, budget) => Math.max(1, Math.round(budget / valueOf(kind)));
// one pair at equal value: numbers are rounded, so the larger budget error is kept small by trying a few budgets near the wanted one
export function duel(a, b, budget, seeds = 2, roster = LATEST) {
  let best = null; useRules(roster);
  for (let k = .85; k <= 1.151; k += .05) { const n = troop(a, budget * k), m = troop(b, budget * k), err = Math.abs(Math.log(n * valueOf(a) / (m * valueOf(b)))); if (!best || err < best[2] - .005) best = [n, m, err]; }
  let x = 0, y = 0;
  for (let i = 0; i < seeds * 2; i++) { const [p, q] = battle([[a, best[0]]], [[b, best[1]]], { seed: 1 + (i >> 1), swap: !!(i & 1), roster }); x += p; y += q; }
  return [x / seeds / 2, y / seeds / 2, best[0], best[1]];
}

const cell = (v, w = 7) => String(v).padStart(w);
export function duels(o) {
  const mean = {};
  for (const size of o.quick ? SIZES.slice(0, 1) : SIZES) {
    const S = {}, L = {};
    for (const a of FIGHTERS) for (const b of FIGHTERS) if (a < b) { const [x, y] = duel(a, b, size, size > 1000 ? Math.ceil(o.seeds / 2) : o.seeds, o.roster); (S[a] ||= {})[b] = score(x, y); (S[b] ||= {})[a] = score(y, x); (L[a] ||= {})[b] = x; (L[b] ||= {})[a] = y; }
    console.log(`\nDuels at equal value, about ${size} a side: the row's score against the column (share of its value left)`);
    console.log(cell('', 7) + cell('value') + FIGHTERS.map((k) => cell(SHORT[k], 9)).join('') + cell('mean') + '  wins/losses');
    for (const a of FIGHTERS) {
      const row = FIGHTERS.filter((b) => b !== a).map((b) => S[a][b]), m = row.reduce((p, q) => p + q) / row.length;
      for (const b of FIGHTERS) if (b !== a) ((mean[a] ||= {})[b] ||= []).push(S[a][b]);
      console.log(cell(SHORT[a]) + cell(Math.round(valueOf(a))) + FIGHTERS.map((b) => cell(a === b ? '-' : `${Math.round(S[a][b])} (${Math.round(100 * L[a][b])})`, 9)).join('') + cell(Math.round(m)) + `  ${row.filter((v) => v > 60).length}/${row.filter((v) => v < 40).length}`);
    }
  }
  console.log('\nBoth sizes together');
  for (const a of FIGHTERS) {
    const row = Object.entries(mean[a]).map(([b, v]) => [b, v.reduce((p, q) => p + q) / v.length]), m = row.reduce((p, q) => p + q[1], 0) / row.length;
    const names = (f) => row.filter(([, v]) => f(v)).map(([b]) => SHORT[b]).join(' ') || 'nobody';
    console.log(cell(SHORT[a]) + cell(Math.round(m)) + `  beats ${names((v) => v > 60)}; loses to ${names((v) => v < 40)}`);
  }
}

// ---- a line that stands its ground: spears planted against a charge, bowmen behind a screen of foot soldiers
function ground(o) {
  const say = (name, a, b) => { const out = []; for (const f of [1, 3]) { let x = 0, y = 0; for (let i = 0; i < 2; i++) { const [p, q] = battle(a.map(([k, n]) => [k, n * f]), b.map(([k, n]) => [k, n * f]), { seed: 5 + (i >> 1), swap: !!(i & 1), roster: o.roster, worth: valueOf, stand: name.startsWith('standing') }); x += p; y += q; } out.push(Math.round(score(x / 2, y / 2))); }
    console.log(`  ${name.padEnd(52)} ${out.map((v) => cell(v, 5)).join('')}`); };
  useRules(o.roster); const n = (k, v) => [k, troop(k, v)];
  console.log('\nHolding the ground, and mixed armies: score of the first side at about 750 and 2250 a side');
  for (const foe of ['camelknight', 'horsearcher', 'warelephant']) say(`standing spearmen against ${UNITS[foe].label}s`, [n('spearman', 750)], [n(foe, 750)]);
  for (const k of ['archer', 'crossbowman', 'horsearcher']) for (const foe of ['swordsman', 'halberdier', 'camelknight']) say(`half swordsmen, half ${UNITS[k].label}s against ${UNITS[foe].label}s`.replace(/mans/g, 'men'), [n('swordsman', 375), n(k, 375)], [n(foe, 750)]);
}

// ---- walls: archers on a wall-walk against an attack from the ground
const wallLine = (s, x = 66) => { const w = []; for (let y = 54; y <= 74; y++) w.push(placeBuilding(s, 'wall', x, y, 1, { free: true })); return w; };
const manned = (s, w, n) => Array.from({ length: n }, (_, i) => { const b = w[10 + (i % 2 ? 1 : -1) * ((i + 1) >> 1)]; return spawnUnit(s, 'archer', 1, b.x + .5, b.y + .5); });
function newField(roster) { useRules(roster); const s = arena(); s.roster = roster; return s; }
function walls(o) {
  useRules(o.roster); const n = troop('archer', 500);
  console.log(`\nAttack on a wall: ${n} archers on the wall-walk (value ${Math.round(n * valueOf('archer'))}) against 1000 of value on the ground, 90 s; bowmen shoot, blades hack at the wall`);
  for (const k of FIGHTERS) {
    const s = newField(o.roster), w = wallLine(s), D = manned(s, w, n), A = line(s, 0, [[k, troop(k, 1000)]], 52, 1), ids = A.map((u) => u.id);
    if (UNITS[k].ranged) orderAttackMove(s, ids, 60.5, 64); else orderAttack(s, ids, w[10].id);
    let breach = 0; for (let t = 0; t < 90 && !breach; t++) { march(s, 20); s.events.length = 0; if (w.some((b) => !s.buildings.has(b.id))) breach = t + 1; }
    console.log(`  ${UNITS[k].label.padEnd(14)} attackers left ${cell(Math.round(100 * left(A)), 4)}%   archers left ${cell(Math.round(100 * left(D)), 4)}%   ${breach ? `breach after ${breach} s` : `no breach (${Math.round(100 * (1 - Math.min(...w.map((b) => b.hp / b.maxHp))))}% through)`}`);
  }
}

// ---- engines: how fast each brings down a wall and a keep, and whether it gets there under the arrows of six archers
function engines(o) {
  useRules(o.roster);
  console.log('\nEngines (value with their crew), from 14 tiles away: seconds to the first breach (siege tower: to the wall-walk), to raze a keep of 3000, and the same breach with six archers on the wall');
  const kinds = [['ram', 1], ['catapult', 1], ['trebuchet', 1], ['siegetower', 1], ['warelephant', 1], ['swordsman', Math.round(140 / valueOf('swordsman'))]];
  for (const [k, count] of kinds) {
    const run = (what) => {
      const s = newField(o.roster); let target, men = [];
      if (what === 'keep') target = s.buildings.get(s.keepId[1]); else { const w = wallLine(s); target = w[10]; if (what === 'fire') men = manned(s, w, 6); }
      const A = line(s, 0, [[k, count]], what === 'keep' ? target.x - 13 : 52, 1); if (what === 'keep') for (const u of A) { u.y += target.y + 1.5 - 64; }
      if (what === 'keep') for (const u of A) u.hp = u.maxHp = 1e6; // the keep's own bowmen are not what is measured
      orderAttack(s, A.map((u) => u.id), target.id);
      const T = what === 'fire' ? 120 : what === 'keep' ? 600 : 240;
      for (let t = 1; t <= T; t++) {
        march(s, 20); s.events.length = 0;
        for (const u of A) if (u.ammo !== undefined && u.ammo < 1) u.ammo = 8; // carts bring stone
        if ((!s.buildings.has(target.id) || target.dock || (k === 'siegetower' && A[0].docked))) return what === 'fire' ? `${t} s with ${Math.round(100 * left(A))}% health` : t;
      }
      return what === 'fire' ? 'lost' : '-';
    };
    const wall = run('wall'), keep = k === 'siegetower' ? '-' : run('keep');
    console.log(`  ${(count > 1 ? count + ' ' : '') + UNITS[k].label}`.padEnd(20) + `value ${cell(Math.round(count * valueOf(k)), 4)}   wall ${cell(wall, 4)} s   keep ${cell(keep, 4)} s   under fire ${run('fire')}`);
  }
}

// ---- hired men against recruits
function mercs(o) {
  useRules(o.roster);
  console.log('\nMercenaries: gold against a recruit of your own (his gold, his value), and the premium for having no weapon chain');
  for (const k in MERC_COST) if (UNITS[k].dmg && k !== 'slave') console.log(`  ${UNITS[k].label.padEnd(12)} hired ${cell(MERC_COST[k].gold, 4)} gold   recruit ${cell(UNITS[k].cost.gold, 4)} gold, value ${cell(Math.round(valueOf(k)), 4)}   premium ${cell(Math.round(100 * (MERC_COST[k].gold / valueOf(k) - 1)), 4)}%`);
}

// ---- drummer, hakim and dervish: the same army with a helper, or with his price in more soldiers
function helpers(o) {
  useRules(o.roster);
  console.log('\nHelpers: an army with them against the same army with their price in more men; score of the side with the helpers: one at 600 of value, one drummer or three healers at 1800');
  for (const h of ['drummer', 'hakim', 'dervish']) for (const k of ['swordsman', 'spearman', 'crossbowman']) {
    const out = [600, 1800].map((v) => {
      const n = troop(k, v), c = v > 600 && UNITS[h].healer ? 3 : 1, more = Math.round((n * valueOf(k) + c * valueOf(h)) / valueOf(k)); let x = 0, y = 0;
      for (let i = 0; i < 4; i++) { const [p, q] = battle([[k, n], [h, c]], [[k, more]], { seed: 9 + (i >> 1), swap: !!(i & 1), roster: o.roster, worth: valueOf }); x += p; y += q; }
      return score(x / 4, y / 4);
    });
    console.log(`  ${UNITS[h].label.padEnd(12)} with ${UNITS[k].label.padEnd(12)} ${out.map((v) => cell(Math.round(v), 5)).join('')}`);
  }
}

const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? +args[args.indexOf(k) + 1] : d);
if (process.argv[1]?.endsWith('duel.mjs')) {
  const o = { roster: opt('--roster', LATEST), seeds: opt('--seeds', 2), quick: args.includes('--quick') };
  const all = { duels, ground, walls, engines, mercs, helpers }, want = args.filter((a) => all[a]);
  for (const k of want.length ? want : Object.keys(all)) { const t = performance.now(); all[k](o); console.log(`(${k}: ${((performance.now() - t) / 1000).toFixed(0)} s)`); }
}
