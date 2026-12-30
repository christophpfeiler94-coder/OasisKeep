// The homes of the town and what they ask for. A family builds its hovel up into a house and then into a merchant's house by
// itself, as goods and services reach it, and lets it go again when they stay away. Nobody pays for the work.
// Runs once a month on the simulation's own clock, with the same rules for every lord.
import { delights, streamed } from './running-water.js';
import { BUILDINGS } from './defs.js';
import { stoneModel } from './dimensions.js';
import { spiced } from './beasts.js';

export const HOMES = ['Hovel', 'House', "Merchant's House"];
export const HOME = { beds: 2, rise: 2, fall: 3, market: 12, comfort: 10, pressure: 25, seconds: 10 }; // months of plenty before the work starts, months of want before a level is lost; reach in tiles
export const RENT = [0, 1, 2.5]; // what a home of each level pays, in working people's taxes
// level: which step needs it; share: the town has only so much to go round, the others are found near the home
export const NEEDS = [
  { key: 'rations', level: 2, label: 'Full rations', hint: 'Give full rations and keep the granary stocked.' },
  { key: 'variety', level: 2, label: 'Two kinds of food', hint: 'Add another kind: dates, cheese, fish or bread.' },
  { key: 'water', level: 2, label: 'Fresh water', hint: 'Dig a well nearby, or bring an aqueduct.' },
  { key: 'market', level: 2, label: 'Market nearby', hint: 'Build a Market within 12 tiles.' },
  { key: 'bread', level: 3, share: true, label: 'Bread', hint: 'Bake more bread: a quarter of the meal, or more.' },
  { key: 'tea', level: 3, share: true, label: 'Tea', hint: 'A Chaikhana with tea serves 25 people.' },
  { key: 'faith', level: 3, share: true, label: 'Faith', hint: 'A Chapel serves 20 people, a Cathedral 120.' },
  { key: 'comfort', level: 3, label: 'Bathhouse or garden', hint: 'Build a Garden or a Bathhouse with running water within 10 tiles.' },
  { key: 'road', level: 3, label: 'Paved road', hint: 'Lay a road from the door to a market or a store.' },
  { key: 'spice', level: 3, share: true, label: 'Spice', hint: 'Train a Ramlak at the Animal Trainer, or buy spice at the market. A house uses a quarter of a load a month.' }, // since beasts.js; keep the order, a home stores its needs by number
  { key: 'stream', level: 3, label: 'Running water', hint: 'A well is not enough. Bring an aqueduct from an oasis within 4 tiles, or build a cistern on that line.' }, // since running-water.js
];
const bits = level => NEEDS.reduce((sum, need, i) => sum | (need.level <= level ? 1 << i : 0), 0);
const WANTS = [0, 0, bits(2), bits(3)]; // everything a home of that level must have
export const asked = (state, need) => (need.key !== 'spice' || spiced(state)) && (need.key !== 'stream' || streamed(state)); // not in battles from before it, nor in missions without an Animal Trainer
export const isHome = b => b?.type === 'hovel';
export const homeLevel = b => b.stage || 1;
export const homeName = b => HOMES[homeLevel(b) - 1];
export const homeModel = b => isHome(b) && homeLevel(b) > 1 ? 'hovel' + homeLevel(b) : stoneModel(b); // its model, its height and its picture
export const has = (b, i) => !!((b.needs || 0) >> i & 1);
export const wellKept = (b, level) => ((b.needs || 0) & WANTS[level]) === WANTS[level];
export const monthsLeft = b => b.trend < 0 ? HOME.fall + b.trend : 0; // until it falls

const gap = (a, b) => Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
const near = (home, sites, reach) => sites.some(b => gap(home, b) <= reach);

// town: { rations, variety } and the shares 0..1 of its people that { bread, tea, faith, spice } are enough for (spice: of its homes).
// Returns what happened, for the ledger and the advisor.
export function settleHomes(state, owner, town) {
  const homes = [], markets = [], comforts = [];
  for (const b of state.buildings.values()) if (b.owner === owner) {
    if (isHome(b)) homes.push(b);
    else if (b.type === 'market' || b.type === 'bazaar') markets.push(b);
    else if (delights(state, b)) comforts.push(b);
  }
  const report = { levels: [0, 0, 0], risen: [0, 0, 0], fallen: 0, slipping: 0, missing: {} };
  for (const b of homes) {
    const met = { rations: town.rations, variety: town.variety, water: (b.pressure || 0) >= HOME.pressure, market: near(b, markets, HOME.market),
      comfort: near(b, comforts, HOME.comfort), road: !!b.road, stream: !!b.running };
    b.needs = NEEDS.reduce((sum, need, i) => sum | (met[need.key] ? 1 << i : 0), 0);
  }
  // What does not go round is brought first where all else is in order, then to the finer homes, then to the older ones.
  const alone = NEEDS.reduce((sum, need, i) => sum | (need.share ? 0 : 1 << i), 0), ready = b => (b.needs & alone) === alone ? 1 : 0;
  const queue = homes.map(b => [ready(b), homeLevel(b), b]).sort((p, q) => q[0] - p[0] || q[1] - p[1] || p[2].id - q[2].id);
  NEEDS.forEach((need, i) => {
    if (!asked(state, need)) { for (const b of homes) b.needs |= 1 << i; return; }
    if (!need.share || !(town[need.key] > 0)) return;
    const n = Math.max(1, Math.round(Math.min(1, town[need.key]) * homes.length));
    for (const [, , b] of queue.slice(0, n)) b.needs |= 1 << i;
  });
  for (const b of homes) {
    const n = homeLevel(b);
    if (!b.development) {
      if (!wellKept(b, n)) b.trend = Math.min(0, b.trend || 0) - 1;
      else b.trend = n < 3 && wellKept(b, n + 1) ? Math.max(0, b.trend || 0) + 1 : 0;
      if (b.trend <= -HOME.fall) { lower(b); report.fallen++; }
      else if (b.trend < 0) report.slipping++;
      else if (b.trend >= HOME.rise && !b.fire && !b.mend && b.hp >= b.maxHp * .75) { raise(state, b); report.risen[n]++; }
    }
    report.levels[homeLevel(b) - 1]++;
    const goal = WANTS[Math.min(3, b.trend < 0 ? homeLevel(b) : homeLevel(b) + 1)];
    NEEDS.forEach((need, i) => { if (goal >> i & 1 && !has(b, i)) report.missing[need.key] = (report.missing[need.key] || 0) + 1; });
  }
  return report;
}
// The neighbours do not all finish on the same day.
function raise(state, b) {
  b.trend = 0;
  b.development = { work: 0, seconds: HOME.seconds + b.id % 5, next: homeLevel(b) + 1 };
  (state.developing ||= new Set()).add(b.id);
}
function lower(b) {
  b.trend = 0; b.stage = homeLevel(b) - 1;
  b.maxHp -= Math.round(BUILDINGS[b.type].hp * .15); b.hp = Math.min(b.hp, b.maxHp);
}
// What the merchants' houses that got spice use of it in a month.
export function spiceUse(state, owner, each) {
  if (!spiced(state)) return 0;
  const i = NEEDS.findIndex(n => n.key === 'spice'); let n = 0;
  for (const b of state.buildings.values()) if (b.owner === owner && isHome(b) && homeLevel(b) === 3 && has(b, i)) n++;
  return n * each;
}
// Taxes on the homes themselves, in taxed heads.
export function rents(state, owner) {
  let sum = 0;
  for (const b of state.buildings.values()) if (b.owner === owner && isHome(b)) sum += RENT[homeLevel(b) - 1];
  return sum;
}
// The advisor's words on a month's changes.
export function homeNews(report) {
  const news = [], many = (n, name) => n === 1 ? 'A ' + name.toLowerCase() : n + ' ' + name.toLowerCase() + 's';
  report.risen.forEach((n, i) => { if (n) news.push([`${many(n, HOMES[i - 1])} ${n === 1 ? 'is' : 'are'} being built up into ${n === 1 ? 'a ' : ''}${HOMES[i].toLowerCase()}${n === 1 ? '' : 's'}.`, 'good']); });
  if (report.fallen) news.push([`${report.fallen === 1 ? 'A home has' : report.fallen + ' homes have'} fallen a level for want of goods.`, 'bad']);
  return news;
}
