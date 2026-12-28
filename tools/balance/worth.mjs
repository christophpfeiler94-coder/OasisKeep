// What every workplace is worth, and what every source of popularity costs.
// node tools/balance/worth.mjs [--old]
// Two of each workplace stand where an ordinary player would put them (town.mjs), fully staffed and with all they need in store, for a
// whole year of four seasons on three maps: walking, seasons and mood of the ground are measured, not guessed. Goods count at what the market
// pays for them; what a workshop uses up is taken off at the same rate.
import { pathToFileURL } from 'node:url';
import { newGame } from '../../src/game.js';
import { tick } from '../../src/battle.js';
import { BUILDINGS, PRICES } from '../../src/defs.js';
import { ECO, PRODUCTS } from '../../src/economy.js';
import { setProduct } from '../../src/economy.js';
import { siteOf } from './town.mjs';
import * as core from '../../src/core.js';

export const TIERS = { raw: ['woodcutter', 'quarry'], food: ['datefarm', 'goatfarm', 'fishinghut', 'wheatfarm', 'teafarm', 'mill', 'bakery'], craft: ['spearmaker', 'fletcher', 'fletcher+', 'blacksmith', 'tannery'], deep: ['ironmine', 'marblequarry'] };
const price = (g) => PRICES[g][1] / 5;
export function worth({ old = false, maps = [['twin-oases', 1], ['dry-river', 2], ['frontier', 3]], secs = 240, each = 2 } = {}) {
  const made = {}, stood = {};
  for (const [map, seed] of maps) for (const cross of [false, true]) {
    const s = newGame(seed, ['easy'], { map, ...(old && { balance: false }), rules: { wonder: false, desert: false } }), types = cross ? ['goatfarm', 'fletcher', 'tannery'] : Object.values(TIERS).flat().filter((t) => !t.includes('+') && t !== 'tannery' && t !== 'marblequarry');
    const fill = () => { for (const k of ['wood', 'stone', 'iron', 'wheat', 'flour', 'tea', 'leather']) s.res[k] = 40; for (const k of ['bread', 'dates', 'cheese', 'fish']) s.res[k] = 60; for (const k of ['bows', 'spears', 'swords', 'crossbows', 'armour']) s.res[k] = 10; s.res.gold = 900; s.pop.idle = Math.max(s.pop.idle, 6); s.pop.popularity = 70; };
    fill(); s.res.wood = s.res.stone = 5000; const place = (t) => { s.res.wood = s.res.stone = s.res.gold = 5000; const at = siteOf(s, t); return at && core.placeBuilding(s, t, at[0], at[1], 0); };
    s.pop.idle = 40; for (const t of ['armoury', 'hovel', 'hovel', 'well', 'well', 'well']) place(t);
    for (const t of types) for (let i = 0; i < each; i++) { const b = place(t); if (!b) continue; if (cross && t === 'fletcher') setProduct(s, b, 'crossbows'); const k = cross && t === 'fletcher' ? 'fletcher+' : t; if (!cross || t !== 'goatfarm') stood[k] = (stood[k] || 0) + secs / 60; }
    const warm = 60, end = warm + secs; let last = {}, got = {};
    while (s.time < end) {
      fill(); for (const a of s.ais) if (a) a.hold = true; tick(s); s.events.length = 0;
      const p = s.eco.produced; for (const g in p) { const d = p[g] - (p[g] >= (last[g] || 0) ? last[g] || 0 : 0); if (d > 0 && s.time > warm) got[g] = (got[g] || 0) + d; } last = { ...p };
    }
    for (const g in got) { const k = g === 'crossbows' ? 'fletcher+' : Object.keys(ECO).find((t) => ECO[t]?.out === g && t !== 'saltpan'); if (k && (!cross || g !== 'cheese')) (made[k] ||= {})[g] = (made[k]?.[g] || 0) + got[g]; }
  }
  const rows = [];
  for (const [tier, list] of Object.entries(TIERS)) for (const t of list) {
    if (!stood[t]) continue; const b = BUILDINGS[t.replace('+', '')], cfg = t === 'fletcher+' ? PRODUCTS.fletcher.crossbows : ECO[t], out = cfg.out, n = (made[t]?.[out] || 0) / stood[t], ins = cfg.in ? n / cfg.outPer * cfg.inPer : 0;
    const cost = Object.entries(b.cost).reduce((a, [k, v]) => a + (k === 'gold' ? v : v * PRICES[k][0] / 5), 0), net = n * price(out) - (cfg.in ? ins * price(cfg.in) : 0);
    rows.push({ tier, work: t, 'out/min': +n.toFixed(1), good: out, 'net gold/min': +net.toFixed(1), cost: Math.round(cost), 'pays back min': +(cost / net).toFixed(1) });
  }
  const med = (l) => { const a = l.slice().sort((x, y) => x - y), h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
  for (const r of rows) r['of median'] = +(r['net gold/min'] / med(rows.filter((x) => x.tier === r.tier).map((x) => x['net gold/min']))).toFixed(2);
  return rows;
}
// popularity a month, for a town of so many people: what one more point costs to build, and to keep up in gold a month
export function moods(people = 40) {
  const gold = (c) => Object.entries(c).reduce((a, [k, v]) => a + (k === 'gold' ? v : v * PRICES[k][0] / 5), 0), B = BUILDINGS, up = (serves) => Math.ceil(people / serves), rows = [];
  const add = (what, points, build, month = 0) => rows.push({ what, points: +points.toFixed(1), build: Math.round(build), 'gold/month': +month.toFixed(1), 'build/point': Math.round(build / points), 'month/point': +(month / points).toFixed(1) });
  add('chapels', ECO.faithPop, up(ECO.chapelServes) * gold(B.chapel.cost)); add('one chapel', Math.max(1, Math.round(ECO.faithPop * Math.min(1, ECO.chapelServes / people))), gold(B.chapel.cost));
  add('wells', ECO.waterPop, Math.max(1, up(ECO.wellServes)) * gold(B.well.cost)); add('garden', 1, gold(B.garden.cost)); add('bathhouse', ECO.bathPop, gold(B.bathhouse.cost), B.bathhouse.upkeep);
  add('chaikhanas', ECO.chaikhana.pop, up(ECO.chaikhana.serves) * gold(B.chaikhana.cost), people * ECO.chaikhana.perGuest * PRICES.tea[1] / 5); add('cathedral', ECO.cathedralPop + ECO.faithPop, gold(B.cathedral.cost)); add('stables', ECO.stablesPop, gold(B.stables.cost)); add('university', ECO.universityPop, gold(B.university.cost));
  add('double rations', ECO.rationPop[3], 0, people * PRICES.dates[1] / 5); add('second food', ECO.varietyPop, gold(B.goatfarm.cost));
  for (const m of ['shahizinda', 'kalyan', 'madrasa']) add(m, { shahizinda: ECO.shrinePop, kalyan: ECO.minaretPop, madrasa: ECO.madrasaPop }[m], gold(B[m].cost));
  const w = people * .5; for (const t of [1, 2, 3]) add(`tax ${t} (gives gold)`, ECO.taxPop[t] - ECO.taxPop[0], 0, w * ECO.taxGold[t]); for (const t of [-1, -2]) add(`gifts ${t}`, ECO.taxPop[t] - ECO.taxPop[0], 0, -people * ECO.taxGold[t]);
  return rows;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const old = process.argv.includes('--old'); console.table(worth({ old })); console.table(moods()); }
