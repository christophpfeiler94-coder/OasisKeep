// A player of average skill builds a town against one computer lord. Prints a timeline and what went wrong.
// node tools/balance/town.mjs --map=twin-oases --diff=normal --seeds=1,2,3 --mins=22 [--old] [--json]
//   --old: the numbers and maps from before balance.js (state.roster 15)
//   --lords: how many computer lords, everybody against everybody (1); a wave is then any army sent at him
//   --pace: seconds between his orders. 4 is a practised player, 6 the average, 12 a newcomer who still reads the menus
// He gives one order every six seconds, puts buildings near their work but not on the very best tile, keeps an eye on
// food and mood, mans the keep and two watchtowers, sells what he has too much of, and fights raiders near his town.
import { pathToFileURL } from 'node:url';
import { newGame } from '../../src/game.js';
import { tick } from '../../src/battle.js';
import { BUILDINGS, UNITS, FOODS, TERRAIN, MAP_W, MAP_H } from '../../src/defs.js';
import { canPlace, storeCap, storeUsed } from '../../src/core.js';
import { ECO, population, getPopularityBreakdown } from '../../src/economy.js';
import { setupOf, gameOptions } from '../../src/skirmish.js';
import { hypot } from '../../src/dmath.js';
import * as op from '../../src/orders.js';

const T = TERRAIN, WORK = { woodcutter: 'stockpile', quarry: 'stockpile', ironmine: 'stockpile', wheatfarm: 'stockpile', teafarm: 'stockpile', datefarm: 'granary', goatfarm: 'granary', fishinghut: 'granary',
  mill: 'stockpile', bakery: 'stockpile', fletcher: 'stockpile', spearmaker: 'stockpile', blacksmith: 'stockpile', armoury: 'stockpile' };
// his plan, in order: [building, how many]. Food, homes and stores that run short jump the queue (urgent())
export const ORDER = [['woodcutter', 2], ['datefarm', 1], ['hovel', 1], ['quarry', 1], ['woodcutter', 3], ['goatfarm', 1], ['hovel', 2], ['well', 1], ['market', 1], ['armoury', 1], ['spearmaker', 1], ['barracks', 1],
  ['datefarm', 2], ['hovel', 3], ['fletcher', 1], ['quarry', 2], ['watchtower', 1], ['hovel', 4], ['chapel', 1], ['watchtower', 2], ['well', 2], ['wheatfarm', 1], ['mill', 1], ['bakery', 1], ['fletcher', 2],
  ['ironmine', 1], ['blacksmith', 1], ['hovel', 6], ['garden', 1], ['watchtower', 4], ['spearmaker', 2], ['chapel', 2], ['woodcutter', 4], ['bathhouse', 1], ['teafarm', 1], ['chaikhana', 1], ['hovel', 8], ['ironmine', 2], ['blacksmith', 2], ['well', 3], ['observatory', 1], ['hovel', 10], ['spearmaker', 3], ['fletcher', 3], ['datefarm', 7], ['blacksmith', 3], ['hovel', 14]];

// where an ordinary player puts a building: near its store and its work, clear of its neighbours, never on the very best tile
export function siteOf(s, type, rnd = () => .5) {
  const K = s.lords[0], E = s.lords[1], cx = K.x + 1.5, cy = K.y + 1.5;
const mine = (t) => [...s.buildings.values()].filter((b) => b.owner === 0 && (!t || b.type === t)), have = (t) => mine(t).length, mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
  const def = BUILDINGS[type], depot = mine(WORK[type] || 'keep')[0] || mine('keep')[0], [dx, dy] = depot ? mid(depot) : [cx, cy], t = s.map.terrain; let best = null, bd = 1e9;
  const R = 32, ex = E.x - K.x, ey = E.y - K.y, el = hypot(ex, ey), n = have(type), side = n % 2 ? 1 : -1;
  for (let y = Math.max(1, K.y - R); y < Math.min(MAP_H - 5, K.y + R); y++) for (let x = Math.max(1, K.x - R); x < Math.min(MAP_W - 5, K.x + R); x++) {
    if (x < K.x + 5 && x + def.w > K.x - 2 && y < K.y + 7 && y + def.h > K.y - 2) continue; // the keep's plot and the campfire
    const mx = x + def.w / 2, my = y + def.h / 2; let d = hypot(mx - dx, my - dy) + rnd() * 2.5;
    if (type === 'watchtower') d = hypot(mx - cx - ex / el * 7 + ey / el * side * (3 + 3 * (n >> 1)), my - cy - ey / el * 7 - ex / el * side * (3 + 3 * (n >> 1)));
    if (d >= bd) continue;
    if (!canPlace(s, type, x, y).ok) continue;
    if (type !== 'stockpile') { let tight = false; for (let b = y - 1; b <= y + def.h && !tight; b++) for (let a = x - 1; a <= x + def.w; a++) if (s.map.occ[b * MAP_W + a]) { tight = true; break; } if (tight) continue; }
    if (type !== 'datefarm' && type !== 'wheatfarm' && type !== 'teafarm') { let soil = 0; for (let b = y; b < y + def.h; b++) for (let a = x; a < x + def.w; a++) if (t[b * MAP_W + a] === T.FERTILE) soil++; d += soil * 2; } // he keeps good soil for farms
    if (type === 'woodcutter') { let palm = 1e9, m = 0; for (let b = y - 5; b < y + 7; b++) for (let a = x - 5; a < x + 7; a++) if (a >= 0 && b >= 0 && t[b * MAP_W + a] === T.PALM) { m++; palm = Math.min(palm, hypot(a + .5 - mx, b + .5 - my)); } d += palm * 1.5 + Math.max(0, 6 - m) * 2; }
    if (d < bd) { bd = d; best = [x, y]; }
  }
  return best;
}

export function town({ seed = 1, diff = 'normal', map = 'twin-oases', mins = 22, old = false, pace = 6, every = 2, lords = 1, policies = [1, 2, 3], plan = ORDER, watch } = {}) {
  const su = lords > 1 && setupOf({ map, rivals: Array(lords).fill(diff), policies, ffa: true });
  const s = newGame(seed, su ? su.rivals : [diff], { ...(su ? gameOptions(su) : { map }), ...(old && { balance: false }), rules: { wonder: true, desert: true } });
  let r = (seed * 48271 + 11) >>> 0; const rnd = () => (r = Math.imul(r, 1664525) + 1013904223 >>> 0) / 4294967296; // his own dice
  const K = s.lords[0], E = s.lords[1], cx = K.x + 1.5, cy = K.y + 1.5, lm = {}, rows = [], stalls = [], noSite = {}, posted = new Set(), posts = new Map(), attacks = [], notes = {};
  const mine = (type) => [...s.buildings.values()].filter((b) => b.owner === 0 && (!type || b.type === type));
  const have = (type) => mine(type).length;
  const men = () => [...s.units.values()].filter((u) => u.owner === 0 && u.kind !== 'peasant');
  const foes = () => [...s.units.values()].filter((u) => u.owner !== 0 && u.kind !== 'peasant' && hypot(u.x - cx, u.y - cy) < 26);
  const food = () => FOODS.reduce((n, f) => n + (s.res[f] || 0), 0), mark = (k) => { lm[k] ??= +(s.time / 60).toFixed(1); };
  let nextOrder = pace * 2, taxAt = 0, lastDone = 0, why = '', since = null, deadline = 0, peak = 0, hungry = 0, starved = 0, unhappy = 0, lostB = 0, lostW = 0, lastPop = 60;
  const done = () => { const gap = s.time - lastDone; if (since && gap > 60) stalls.push({ from: +(lastDone / 60).toFixed(1), secs: Math.round(gap), for: why }); lastDone = s.time; since = null; };

  const poor = (cost) => { for (const k in cost) if ((s.res[k] || 0) < cost[k]) return k; return null; };
  function build(type) {
    if ((noSite[type] || 0) > s.time) return 'no site';
    const short = poor(BUILDINGS[type].cost); if (short) { why = `${short} for ${type}`; since ??= s.time; return 'poor'; }
    const at = siteOf(s, type, rnd); if (!at) { noSite[type] = s.time + 60; notes['no site: ' + type] = (notes['no site: ' + type] || 0) + 1; return 'no site'; }
    if (!op.placeBuilding(s, type, at[0], at[1], 0)) return 'no site';
    mark(type + (have(type) > 1 ? have(type) : '')); done(); return 'ok';
  }
  function urgent(n) {
    const makers = ['datefarm', 'goatfarm', 'fishinghut', 'bakery'].reduce((a, k) => a + have(k), 0), f = food();
    if (s.time > 40 && makers * 9 < n + 2 && (f < n * 4 || makers * 6 < n)) return have('datefarm') <= have('goatfarm') + 1 && !(noSite.datefarm > s.time) ? 'datefarm' : 'goatfarm';
    if (storeUsed(s, 'stockpile') > storeCap(s, 'stockpile') * .92) return 'stockpile';
    if (storeCap(s, 'granary') && storeUsed(s, 'granary') > storeCap(s, 'granary') * .92 && have('granary') < 3) return 'granary';
    if (n >= s.pop.max - 1 && s.pop.popularity > 52 && s.pop.idle < 4) return 'hovel';
    return null;
  }
  function mood(n) { // rations and taxes, looked at once a month
    const f = food(), g = s.pop.popularity, total = getPopularityBreakdown(s).reduce((a, x) => a + x.value, 0);
    const want = f < n * .8 && s.time > 60 ? 1 : 2; if (s.pop.rations !== want) { op.setRations(s, want); return true; }
    let tax = s.pop.tax;
    if (g + total * 2 < 56 && total < 0) tax--; else if (g > 85 && total >= 0) tax++; else if (g > 68 && total >= 2 && tax < 2) tax++;
    tax = Math.max(0, Math.min(3, tax)); if (tax !== s.pop.tax) { op.setTax(s, tax); return true; }
    return false;
  }
  function market() { // sells what he has plenty of when gold is short, buys bread in a famine
    if (!have('market')) return false;
    const n = population(s), g = s.res.gold;
    if (food() < n * 1.2 && g > 40 && op.trade(s, 'dates', 10).ok) return true;
    if (g < 90) for (const [k, keep] of [['iron', 40], ['stone', 110], ['wood', 130], ['wheat', 40], ['cheese', 120], ['dates', 150]]) if ((s.res[k] || 0) > keep + 20 && op.trade(s, k, -20).ok) return true;
    const w = why.split(' ')[0]; if (since && s.time - since > 25 && ['wood', 'stone', 'iron'].includes(w) && g > 90 && op.trade(s, w, 10).ok) return true;
    return false;
  }
  function recruit() {
    if (!have('barracks')) return false;
    const vacant = s.eco.vacant || 0; if (s.pop.idle - vacant < 2) return false;
    let got = 0; const start = s.pop.idle - vacant;
    for (let i = 0; i < 3 && start - got >= 2; i++) for (const k of ['swordsman', 'archer', 'spearman']) if (!poor(UNITS[k].cost) && op.recruit(s, k)?.ok) { got++; break; } // three clicks on the barracks are one order to him
    if (got) { done(); const n = men().length; mark('first soldier'); for (const m of [5, 10, 20, 40]) if (n >= m) mark(m + ' soldiers'); return true; }
    return false;
  }
  function command() { // bowmen up on the towers and the keep, the others before the keep; out against raiders he can take
    const list = men(), near = foes(), foot = list.filter((u) => !UNITS[u.kind].ranged && UNITS[u.kind].dmg);
    const bows = list.filter((u) => UNITS[u.kind].ranged && !posted.has(u.id));
    if (bows.length) {
      const spots = [...mine('watchtower').map((b) => [b, 4]), [s.buildings.get(s.keepId[0]), 9]];
      for (const id of posted) if (!s.units.has(id)) { posted.delete(id); posts.delete(id); }
      for (const [b, room] of spots) { let n = 0; for (const v of posts.values()) if (v === b.id) n++; if (n < room) { const up = bows.slice(0, room - n).map((u) => u.id); op.orderMove(s, up, b.x, b.y); for (const id of up) { posted.add(id); posts.set(id, b.id); } return true; } }
    }
    if (near.length && foot.length) {
      const close = near.filter((e) => hypot(e.x - cx, e.y - cy) < (foot.length > near.length * .8 ? 20 : 11)); if (!close.length) return false;
      const e = close.sort((a, b) => hypot(a.x - cx, a.y - cy) - hypot(b.x - cx, b.y - cy))[0];
      const idle = foot.filter((u) => hypot(u.x - e.x, u.y - e.y) > 4); if (idle.length && s.time - (notes.fightAt || -99) > 8) { notes.fightAt = s.time; op.orderAttackMove(s, idle.map((u) => u.id), e.x, e.y); return true; }
    } else if (!near.length) {
      const away = foot.filter((u) => hypot(u.x - cx, u.y - cy) > 13 && !(u.sentHome > s.time)); if (away.length) { for (const u of away) u.sentHome = s.time + 30; op.orderMove(s, away.map((u) => u.id), cx + (E.x > K.x ? 4 : -4), cy + 6); return true; }
    }
    return false;
  }
  function act() {
    const n = population(s);
    if (s.ask) { op.answer(s, false); return; }
    if (command()) return;
    if (s.time - taxAt >= 20) { taxAt = s.time; if (mood(n)) return; }
    const hurt = !foes().length && mine().find((b) => b.hp < b.maxHp * .6 && !(b.mend > 0)); if (hurt && op.repair(s, hurt)?.ok) return;
    const u = urgent(n); if (u) { const r = build(u); if (r === 'ok') return; if (r === 'poor') { if (!market()) recruit(); return; } }
    if (rnd() < .5 && recruit()) return;
    for (const [type, want] of plan) {
      if (have(type) >= want) continue;
      if (BUILDINGS[type].workers && s.pop.idle < 1 && s.eco.vacant > 1) { why = 'people for ' + type; since ??= s.time; break; } // nobody to work there yet
      const r = build(type); if (r === 'ok') return; if (r === 'poor') break;
    }
    if (market()) return;
    if (rnd() < .4 && improve()) return;
    recruit();
  }
  function improve() { // more than enough of everything: weapons are studied, and workplaces raised a level
    if (s.res.gold < 300) return false;
    for (const [type, keys] of [['blacksmith', ['armour', 'blades']], ['fletcher', ['arrows']]]) { const b = mine(type).find((x) => !x.res); if (b) for (const k of keys) if (op.startResearch(s, b, k, 0)?.ok) { mark('study ' + k); done(); return true; } }
    if (s.res.wood > 150 && s.res.stone > 150) for (const type of ['fletcher', 'spearmaker', 'blacksmith', 'granary', 'datefarm', 'barracks', 'watchtower']) for (const b of mine(type)) if (op.develop(s, b.id)?.ok) { mark('level 2'); done(); return true; }
    return false;
  }
  const seen = new Set(), falls = {}; let wave = null; const homes = new Map();
  while (s.time < mins * 60 && !s.over) {
    tick(s);
    for (const e of s.events) { if (e.type === 'destroyed' && e.owner === 0) { lostB++; if (wave) wave.lost++; } if (e.type === 'death' && e.owner === 0) { if (e.kind === 'peasant') lostW++; if (wave) wave.dead++; } if (e.type === 'death' && e.owner !== 0 && wave) wave.killed++; }
    s.events.length = 0;
    for (const l of s.lords) if (l.fallen) falls[l.owner] ??= +(s.time / 60).toFixed(1);
    for (const ai of s.ais) if (ai?.campaign?.target === 0 && !seen.has(ai.campaign)) { seen.add(ai.campaign); wave = { n: seen.size, by: ai.owner, at: +(s.time / 60).toFixed(1), size: ai.campaign?.n0 || 0, mine: men().length, lost: 0, dead: 0, killed: 0, keep: 1 }; attacks.push(wave); }
    if (wave) { const k = s.buildings.get(s.keepId[0]); wave.keep = Math.min(wave.keep, k ? +(k.hp / k.maxHp).toFixed(2) : 0); }
    if (s.time >= nextOrder) { nextOrder = s.time + pace; act(); }
    const m = s.eco.lastMonth; if (m && m.month !== homes.month) { homes.month = m.month; if (m.ate < m.pop * .95 && s.pop.rations >= 2) hungry++; if (s.eco.fed < .5) starved++; if (s.pop.popularity < 50) unhappy++; peak = Math.max(peak, m.pop); lastPop = m.pop; }
    if (s.time - lastDone > 60 && since) { const last = stalls.at(-1); if (last?.open && last.from === +(lastDone / 60).toFixed(1)) last.secs = Math.round(s.time - lastDone); else stalls.push({ from: +(lastDone / 60).toFixed(1), secs: Math.round(s.time - lastDone), for: why, open: true }); }
    if (watch) watch(s);
    if (s.time / 60 >= (rows.length + 1) * every) rows.push({ min: (rows.length + 1) * every, people: population(s), beds: s.pop.max, idle: Math.floor(s.pop.idle), mood: Math.round(s.pop.popularity), tax: s.pop.tax, food: Math.round(food()), wood: Math.round(s.res.wood), stone: Math.round(s.res.stone), iron: Math.round(s.res.iron || 0), gold: Math.round(s.res.gold), arms: Math.round((s.res.spears || 0) + (s.res.bows || 0) + (s.res.swords || 0)), soldiers: men().length, buildings: mine().length });
  }
  // a stall is noted twice when it ends in an order: keep the longest of each
  const long = new Map(); for (const x of stalls) { const o = long.get(x.from); if (!o || x.secs > o.secs) long.set(x.from, { from: x.from, secs: x.secs, for: x.for }); }
  return { seed, map, diff, over: s.over, min: +(s.time / 60).toFixed(1), rows, milestones: lm, stalls: [...long.values()], hungry, starved, unhappy, peak, lostB, lostW, attacks, falls, notes, errors: s.simErrors, state: s };
}

export const table = (rows) => { const k = Object.keys(rows[0] || {}); return [k.map((x) => x.padStart(9)).join(''), ...rows.map((r) => k.map((x) => String(r[x]).padStart(9)).join(''))].join('\n'); };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = Object.fromEntries(process.argv.slice(2).map((v) => { const [k, x = true] = v.replace(/^--/, '').split('='); return [k, x]; }));
  for (const seed of String(a.seeds || a.seed || 1).split(',')) for (const map of String(a.map || 'twin-oases').split(',')) for (const diff of String(a.diff || 'normal').split(',')) {
    const { state, ...o } = town({ seed: +seed, map, diff, mins: +(a.mins || 22), pace: +(a.pace || 6), old: !!a.old, lords: +(a.lords || 1), policies: String(a.policies || '1,2,3').split(',').map(Number) });
    if (a.json) { console.log(JSON.stringify(o)); continue; }
    console.log(`\n== ${map} ${diff} seed ${seed}${a.old ? ' (old numbers)' : ''}: ${o.over || 'stands'} at ${o.min} min; hungry months ${o.hungry}, starving ${o.starved}, unhappy ${o.unhappy}; lost ${o.lostB} buildings, ${o.lostW} workers`);
    console.log(table(o.rows));
    console.log('reached: ' + Object.entries(o.milestones).map(([k, v]) => k + ' ' + v).join(', '));
    console.log('stalls: ' + (o.stalls.map((x) => `${x.from} min ${x.secs} s (${x.for})`).join('; ') || 'none'));
    console.log('attacks: ' + (o.attacks.map((w) => `#${w.n} ${w.at} min ${w.size} men of lord ${w.by} against ${w.mine}, killed ${w.killed}, cost ${w.dead} dead ${w.lost} buildings, keep ${Math.round(w.keep * 100)}%`).join('; ') || 'none'), Object.keys(o.notes).filter((k) => k.startsWith('no')).join(', '), o.errors || '', Object.keys(o.falls).length ? 'fallen: ' + JSON.stringify(o.falls) : '');
  }
}
