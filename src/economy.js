import { isRoad } from './paving.js';
import { relicPower } from './relics.js';
import { readySite } from './civilizations.js';
import { HOME, homeNews, settleHomes, spiceUse } from './homes.js';
import { SPICE } from './beasts.js';
import { census, commerceRate, finishMarketMonth, localProduction, recordTrade, season, spoil, stepDevelopment, taxes } from './town.js';
import { updateWater, waterFor, housing, pavedBetween, wagonBay, heapPlace } from './water.js';
// Economy: workers, production chains, food / tax / popularity, immigration, trade, advisor.
// Owns every unit of kind 'peasant', for both lords: the rival's workers run the same state machines, but draw on and
// deliver to state.ai.res and come out of the red keep (see aiStaffing). Private data lives in state.eco / state.ai and
// on peasant units (job, st, t, load, ...).
import { atan2, cos, hypot, sin } from './dmath.js';
import { MAP_W, MAP_H, TERRAIN, PLAYER, ENEMY, BUILDINGS, UNITS, MONTH_SECONDS, PRICES, BAZAAR_TRADE, MONUMENTS, FOODS, STORES, WEAPONS, RESEARCH, RESEARCH_FOOD, RESEARCH_TOOLS } from './defs.js';
import { FEAR, DESERT, FIRE, storming } from './realm.js';
import { muster, stepBucket, standDown } from './bucket-chain.js';
import { bathOpen } from './running-water.js';
import { updateIrrigation, greenDesert, IRR } from './irrigation.js';
const AIOF = (state) => (state.ais && state.ais[OWN]) || null; // the AI lord whose worker is being stepped
import { duneSpeed } from './dunes.js';
import { YARDS, putIn, takeFrom, roomIn } from './stores.js';
import { openPalm, siftOre } from './woodtools.js';
import { crewPace, crewHaul, crewStride, regrowth, stepLed, learnFrom } from './woodcraft.js';
import { stepAid, stepTrain } from './woodcrew.js';
import { rand, idx, findPath, moveAlong, spawnUnit, pushMsg, emit, setTerrain, tileCost, freeTileNear, trunkAt, storeCap, storeUsed, rlvl, roadPace, humansOf, isHuman, asHuman, alive } from './core.js';

// ---------------------------------------------------------------- tunables
export const ECO = {
  // gatherers: work seconds, amount carried per trip
  woodcutter: { time: 4, out: 'wood', amount: 6, dest: 'stockpile', treeCost: 4 },   // a palm (24) lasts 6 trips, 36 wood
  quarry:     { time: 6, out: 'stone', amount: 4, dest: 'stockpile' },
  datefarm:   { time: 2, spots: 3, out: 'dates', amount: 11, dest: 'granary', grow: 44 }, // picks 3 ripe palms (2 s each), then hauls; one grove feeds ~10 people on full rations
  teafarm:    { time: 2, spots: 3, out: 'tea', amount: 7, dest: 'stockpile', grow: 36 },  // plucks 3 tea rows, then hauls
  wheatfarm:  { time: 2, spots: 3, out: 'wheat', amount: 9, dest: 'stockpile' },
  goatfarm:   { time: 3, spots: 3, out: 'cheese', amount: 8, dest: 'granary', hides: { every: 3, out: 'leather', amount: 4, dest: 'stockpile' } }, // anywhere, a little slower than dates; hides: goatLoad()
  ironmine:   { time: 10, out: 'iron', amount: 3, dest: 'stockpile', atBuilding: true },
  marblequarry: { time: 12, out: 'marble', amount: 3, dest: 'stockpile', atBuilding: true },
  saltpan:    { time: 6, out: 'salt', amount: 5, dest: 'stockpile', atBuilding: true },
  fishinghut: { time: 5, out: 'fish', amount: 6, dest: 'granary', atBuilding: true },
  // processors: take up to `batch` input from `src`, turn every `inPer` input into `outPer` output
  mill:       { time: 5, in: 'wheat', inPer: 1, outPer: 1, batch: 8, out: 'flour', src: 'stockpile', dest: 'stockpile' },
  bakery:     { time: 7, in: 'flour', inPer: 1, outPer: 2, batch: 4, out: 'bread', src: 'stockpile', dest: 'granary' },
  fletcher:   { time: 44, in: 'wood', inPer: 2, outPer: 1, batch: 4, out: 'bows', src: 'stockpile', dest: 'stockpile' },   // ~2.2 bows a minute
  tannery:    { time: 41, in: 'leather', inPer: 2, outPer: 1, batch: 4, out: 'armour', src: 'stockpile', dest: 'stockpile' }, // ~2.3 coats a minute while the hides last
  spearmaker: { time: 31, in: 'wood', inPer: 1, outPer: 1, batch: 2, out: 'spears', src: 'stockpile', dest: 'stockpile' }, // ~3 spears a minute
  chaikhana:  { in: 'tea', batch: 10, src: 'stockpile', cap: 30, serves: 25, perGuest: 0.2, pop: 6 }, // the keeper's tea run; monthly service in teaService()
  blacksmith: { time: 60, in: 'iron', inPer: 2, outPer: 1, batch: 4, out: 'swords', src: 'stockpile', dest: 'stockpile' }, // ~1.7 swords a minute
  // monthly
  rationFood: [0, 0.5, 1, 2],          // food eaten per head per month by ration level
  rationPop: [-8, -4, 0, 4],           // popularity / month by ration level
  rationLabel: ['no rations', 'half rations', 'full rations', 'double rations'],
  varietyPop: 1,                       // per extra kind of food eaten (bread, dates, cheese, fish)
  taxGold: { '-2': -0.8, '-1': -0.4, 0: 0, 1: 1.8, 2: 2.5, 3: 3.2 },   // gold a month: taxes per working person (the idle earn nothing to tax), gifts per head
  taxPop: { '-2': 6, '-1': 3, 0: 1, 1: -1, 2: -3, 3: -6 },
  hungerPop: -12, hungerMin: -3,       // popularity when nobody eats (in proportion to the missing rations), and for any shortage at all
  hungerStop: 0.9, starveAt: 0.5, starveShare: 0.06, // newcomers stay away below this share of the rations; below starveAt, two months running, this share of the people leave
  palmRegrow: 210,                     // seconds until a felled palm stands again
  taxLabel: { '-2': 'generous gifts', '-1': 'small gifts', 0: 'no taxes', 1: 'low taxes', 2: 'average taxes', 3: 'high taxes' },
  crowdPop: -3,                        // more people than housing
  chapelServes: 20, faithPop: 3,       // full coverage = +3
  cathedralServes: 120, cathedralPop: 2, // the cathedral: faith for many, and its feasts on top
  universityPop: 1,                    // the university's scholars
  wellServes: 20, waterPop: 2,         // full coverage = +2, some = +1
  bathPop: 2, bathMax: 4,              // per bathhouse whose upkeep is paid
  shrinePop: 3, shrineGold: 8,         // Shah-i-Zinda: pilgrims (popularity / month, gold / month); see MONUMENTS for the rest
  minaretPop: 4,                       // Kalyan Minaret: call to prayer (popularity); its watch is in military.js
  madrasaPop: 2, madrasaGold: 0,       // Mir-i-Arab Madrasa: scholars (popularity); its teaching speeds research (research.js)
  stablesPop: 1,                       // the lord's stables (one counts)
  immigrateAt: 50,
  immSlow: 5, immFast: 1.5,            // seconds between arrivals at popularity 50 / 100
  emiSlow: 6, emiFast: 2,              // seconds between departures at popularity 49 / 0
  retry: 2.5,                          // base seconds a blocked worker waits before re-pathing
};
// What the fletcher makes is the lord's choice (b.make, setProduct): bows unless told otherwise.
export const PRODUCTS = { fletcher: { bows: ECO.fletcher, crossbows: { ...ECO.fletcher, time: 63, inPer: 3, batch: 6, out: 'crossbows' } } }; // ~1.7 crossbows a minute
export const jobOf = (b) => (b.make && PRODUCTS[b.type]?.[b.make]) || ECO[b.type];
export function setProduct(state, b, make) {
  if (!b || !PRODUCTS[b.type] || !Object.hasOwn(PRODUCTS[b.type], make)) return { ok: false, reason: 'Cannot make that here' };
  b.make = make; return { ok: true };
}
const SPEED = UNITS.peasant.speed;
// Where the worker stands while working, inside the footprint: tiles from the building centre in the model's own frame
// (before b.rot), the floor height there (render only) and which way he faces (sim angle, 0 = +x, PI/2 = +y).
// Picked on the Tripo models with tools/preview/spots.html. Workplaces not listed are worked from outside
// (woodcutters fell palms, farms walk their fields).
export const WORK_SPOTS = {
  quarry:     { x: 0.15, y: -0.1, h: 0.045, dir: -Math.PI / 2 },  // on the quarry floor, facing the rock face
  marblequarry: { x: -0.26, y: -0.03, h: 0.042, dir: -Math.PI / 2 }, // on the quarry floor, before the block he is cutting free
  ironmine:   { x: 0.12, y: 0.54, h: 0.018, dir: 0 },               // on the sorting floor, between the sledge way and the ore heap
  fishinghut: { x: -0.22, y: 0.5, h: 0.148, dir: Math.PI / 2 },   // end of the jetty, over the water
  mill:       { x: -0.1, y: 0.13, h: 0.035, dir: -Math.PI / 2 },  // before the open room, facing the stones
  bakery:     { x: -0.42, y: 0.38, h: 0.035, dir: -Math.PI / 2 }, // at the bench with the three tandoors
  fletcher:   { x: 0.355, y: 0.015, h: 0.058, dir: 1.05 },          // kneeling at the shaving bench in the sun
  spearmaker: { x: 0.05, y: 0.15, h: 0.032, dir: Math.PI / 2 },   // kneeling behind the lathe in the court
  tannery:    { x: -0.42, y: 0.5, h: 0.02, dir: Math.PI / 2 },    // at the scraper's beam in the yard
  blacksmith: { x: 0.035, y: 0.115, h: 0.056, dir: 0 },            // at the anvil, the tongs in his left fist
  camelyard:  { x: -0.6, y: 0.66, h: 0.02, dir: Math.PI / 2 },     // in the middle of the training ring
  chaikhana:  { x: 1.35, y: -0.62, h: 0.16, dir: -Math.PI / 2 },               // at the samovar counter
};
export function workSpot(b, sp = WORK_SPOTS[b.type]) {
  if (!sp) return null;
  const a = (b.rot || 0) * Math.PI / 2, c = cos(a), sn = sin(a);
  return { x: b.x + b.w / 2 + sp.x * c + sp.y * sn, y: b.y + b.h / 2 - sp.x * sn + sp.y * c, h: sp.h, dir: sp.dir - a };
}
// ---------------------------------------------------------------- wheat fields
// A wheat farm is a 2x2 farmhouse in the middle of its 4x4 plot; the 12 tiles around it are fields. Each field grows
// from stubble (g = 0) to ripe wheat (g = 1); the farmer cuts ripe fields and they grow back. Fields live on the building.
export const FIELD_GROW = 40;          // seconds from freshly cut to ripe
const fieldGrow = (b) => (ECO[b.type] && ECO[b.type].grow) || FIELD_GROW;
export function farmFields(b) {
  if (b.fields && b.fields.length) return b.fields;
  const f = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (x >= 1 && x <= b.w - 2 && y >= 1 && y <= b.h - 2) continue; // the farmhouse
    f.push({ x: b.x + x, y: b.y + y, g: 0.45 + 0.15 * ((x * 7 + y * 3) % 4) }); // a new farm starts half grown, unevenly
  }
  b.fields = f; return f;
}
function growFields(state, dt) {
  for (const b of state.buildings.values()) if (BUILDINGS[b.type] && BUILDINGS[b.type].fields) for (const fl of farmFields(b)) if (fl.g < 1) fl.g = Math.min(1, fl.g + dt / fieldGrow(b) * localProduction(state, b) * (b.irrigated ? IRR.farmBoost : 1) * (1 + RESEARCH.farming.per * rlvl(state, b.owner, 'farming')));
}
const GATHER = new Set(['woodcutter', 'quarry', 'datefarm', 'wheatfarm', 'teafarm', 'goatfarm', 'ironmine', 'marblequarry', 'saltpan', 'fishinghut']);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
let OWN = PLAYER;                     // owner of the worker being stepped (set by the main loop)
// the rival keeps one pooled store: every food is 'food', salt sells for gold
const AI_RES = { dates: 'food', wheat: 'food', cheese: 'food', fish: 'food', bread: 'food', flour: 'food', salt: 'gold', tea: 'gold' };
const aiKey = (r) => AI_RES[r] || r;
function stock(state, res) { if (OWN === PLAYER) return state.res[res] || 0; const a = AIOF(state); return a ? a.res[aiKey(res)] || 0 : 0; }
function addStock(state, res, n) {
  if (OWN === PLAYER) { state.res[res] = (state.res[res] || 0) + n; return; }
  const ai = AIOF(state); if (!ai) return; const k = aiKey(res); ai.res[k] = (ai.res[k] || 0) + n; (ai.made || (ai.made = {}))[k] = (ai.made[k] || 0) + n;
}
// a load leaves the store the worker stands at
function draw(state, res, n, tb) {
  if (OWN === PLAYER) state.res[res] -= n; else AIOF(state).res[aiKey(res)] -= n;
  if (tb) takeFrom(tb, res, n);
}
export const workSpeed = (state, b) => localProduction(state, b) * (isHuman(state, b.owner) ? 1 - FEAR.work * (state.joy || 0) : state.ais?.[b.owner]?.prod || 1) * (storming(state) ? DESERT.stormWork : 1) * (b && b.irrigated ? IRR.farmBoost : 1) // irrigated farms work faster
  * (b ? 1 + (RESEARCH_FOOD[b.type] ? RESEARCH.farming.per * rlvl(state, b.owner, 'farming') : RESEARCH_TOOLS[b.type] ? RESEARCH.tools.per * rlvl(state, b.owner, 'tools') : 0) : 1) // observatory research
  * (b && state.relics ? 1 + (RESEARCH_FOOD[b.type] ? relicPower(state, b.owner, 'food') : RESEARCH_TOOLS[b.type] ? relicPower(state, b.owner, 'craft') : 0) : 1) // the sickle and the hammer (relics.js)
  * (b?.type === 'woodcutter' ? crewPace(state, b.owner) : 1); // what the player learned as a woodcutter himself

// ---------------------------------------------------------------- init / public API
export function initEconomy(state) { for (const o of humansOf(state)) asHuman(state, o, () => initTown(state)); }
function initTown(state) {
  state.eco = {
    monthT: 0, immT: 0, emiT: 0, foodCarry: 0,
    workers: 0, arriving: 0, homing: new Set(), edge: null, edgeNav: -1,
    advT: {},                                   // advisor cooldowns
    produced: {}, lastMonth: null,              // stats
  };
  recount(state);
}
export function setTax(state, n) { delete state.pop.levies; state.pop.tax = clamp(Math.round(Number(n) || 0), -2, 3); }
export function setRations(state, n) { state.pop.rations = clamp(Math.round(Number(n) || 0), 0, 3); }

// [buy, sell] per lot of 5; the Trading Domes make every trade better
export function tradePrice(state, res) {
  if (typeof res !== 'string' || !Object.hasOwn(PRICES, res)) return null;
  const p = PRICES[res], bz = hasBuilding(state, 'bazaar');
  const bk = RESEARCH.trade.per * rlvl(state, PLAYER, 'trade') + relicPower(state, PLAYER, 'trade');
  const pact = state.eco.tradePacts ? .04 : 0;
  const market = commerceRate(state, res);
  // Pressure changes immediately after a purchase. Keep the highest bid
  // below the lowest ask of this session, even with every discount stacked.
  const ask = p[0] * (bz ? BAZAAR_TRADE.buy : 1) * (1 - bk - pact);
  const buy = Math.max(2, Math.round(ask * market));
  const bid = p[1] * (bz ? BAZAAR_TRADE.sell : 1) * (1 + bk + pact) * market;
  const floor = Math.round(ask * market / (1 + (state.eco.demand?.[res] || 0)) * .84);
  return [buy, Math.max(1, Math.min(buy - 1, floor - 1, Math.round(bid)))];
}
// the Trading Domes' caravan (one a season, every BAZAAR_TRADE.caravanEvery months): it buys a share of what you hold beyond a reserve (weapons stay in the armoury),
// at the domes' prices
const CARAVAN_KEEP = 60;
function caravan(state) {
  const res = state.res; let gold = 0; const sold = [];
  for (const r in PRICES) {
    if (WEAPONS.includes(r) || FOODS.includes(r)) continue; // weapons and food stay
    const lots = Math.floor(Math.max(0, (res[r] || 0) - CARAVAN_KEEP) * BAZAAR_TRADE.caravan / 5); if (lots <= 0) continue;
    const p = tradePrice(state, r); res[r] -= lots * 5; gold += lots * p[1]; sold.push(`${lots * 5} ${r}`);
  }
  if (!gold) return;
  for (const b of state.buildings.values()) if (b.owner === PLAYER && b.type === 'bazaar') { emit(state, { type: 'caravan', x: b.x + b.w / 2, y: b.y + b.h / 2, gold }); break; }
  res.gold += gold; pushMsg(state, `A caravan at the Trading Domes bought ${sold.slice(0, 3).join(', ')}${sold.length > 3 ? '…' : ''} for ${gold} gold.`, 'good');
}
export function trade(state, res, amount) {
  const price = tradePrice(state, res);
  if (!price) return { ok: false, reason: 'Cannot trade that' };
  if (!Number.isFinite(amount) || amount === 0 || amount % 5 !== 0) return { ok: false, reason: 'Trade in lots of 5' };
  if (!hasBuilding(state, 'market') && !hasBuilding(state, 'bazaar')) return { ok: false, reason: 'Build a market first' };
  const lots = Math.abs(amount) / 5;
  if (amount > 0) {
    const cost = price[0] * lots;
    if (state.res.gold < cost) return { ok: false, reason: 'Not enough gold' };
    const st = Object.keys(STORES).find((k) => STORES[k].goods.includes(res)); // bought goods need room in the store that keeps them
    if (st) {
      const cap = storeCap(state, st), name = BUILDINGS[st].label.toLowerCase();
      if (!cap) return { ok: false, reason: st === 'armoury' ? 'Build an armoury to store weapons' : `Build a ${name} first` };
      if (storeUsed(state, st) + amount > cap) return { ok: false, reason: `The ${name} is full` };
    }
    state.res.gold -= cost; state.res[res] = (state.res[res] || 0) + amount;
  } else {
    if ((state.res[res] || 0) < -amount) return { ok: false, reason: 'Not enough ' + res };
    state.res[res] += amount; state.res.gold += price[1] * lots;
  }
  recordTrade(state, res, amount);
  return { ok: true };
}

/** Total civilians: idle + employed. */
export function population(state) { return state.pop.idle + (state.eco.workers || 0); }

export function getPopularityBreakdown(state) {
  const n = population(state);
  return factors(state, n, foodPlan(state, n)).list;
}

// ---------------------------------------------------------------- helpers
function hasBuilding(state, type) { for (const b of state.buildings.values()) if (b.owner === PLAYER && b.type === type) return true; return false; }
function nearest(state, type, x, y, ok) {
  let best = null, bd = 1e9;
  for (const b of state.buildings.values()) {
    if (b.owner !== OWN || b.type !== type || ok && !ok(b)) continue;
    const d = Math.abs(b.x + b.w / 2 - x) + Math.abs(b.y + b.h / 2 - y);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}
function advise(state, key, text, kind = 'warn', cooldown = 45) {
  if (OWN !== PLAYER) return;
  const a = state.eco.advT;
  if (a[key] !== undefined && state.time - a[key] < cooldown) return;
  a[key] = state.time; pushMsg(state, text, kind); emit(state, { type: 'advise', key });
}
export function setSt(u, st) { u.st = st; u.t = 0; u.path = null; u.pathI = 0; u.arrived = false; u.tgt = 0; }
export function face(u, b) { const dx = b.x + b.w / 2 - u.x, dy = b.y + b.h / 2 - u.y; if (dx || dy) u.dir = atan2(dy, dx); }

// Walk towards a goal. Returns 1 = there, 0 = on the way, -1 = no route (unit now waits a few seconds).
export function travel(state, u, dt, tx, ty, opts) {
  if (u.arrived) return 1;
  if (u.path) {
    const p = u.path[u.pathI];
    if (p && !tileCost(state, Math.floor(p[0]), Math.floor(p[1]), OWN)) { u.path = null; u.anim = 'idle'; return 0; } // route got blocked: re-path next tick
    const tile = state.map.occ[(u.y | 0) * MAP_W + (u.x | 0)];
    const paving = tile && state.buildings.get(tile);
    const haste = u.st === 'douse' ? u.pail === 2 ? FIRE.loaded : FIRE.run : crewStride(state, u); // running with buckets (bucket-chain.js)
    const pace = haste * (isRoad(paving) && paving.road && paving.owner === OWN ? SPEED * roadPace(state, OWN) : u.cart ? SPEED * WAGON.sand : SPEED);
    if (u.camel) { // no road quickens a camel, and no sand slows it
      if (moveAlong(u, dt, SPEED * CAMELS.pace * (p && state.map.dune ? duneSpeed(state.map, u.x, u.y, p[0] - u.x, p[1] - u.y, 2) : 1))) { u.arrived = true; return 1; }
      return 0;
    }
    if (moveAlong(u, dt, p && state.map.dune ? pace * duneSpeed(state.map, u.x, u.y, p[0] - u.x, p[1] - u.y, 0) : pace)) { u.arrived = true; return 1; }
    return 0;
  }
  if (!u.inside && !tileCost(state, Math.floor(u.x), Math.floor(u.y), OWN)) { // stuck on a blocked tile (a building went up on his doorstep): step off it
    const free = freeTileNear(state, u.x, u.y); if (free) { u.x = free[0]; u.y = free[1]; }
  }
  const p = findPath(state, u.x, u.y, tx, ty, { owner: OWN, porter: true, cart: !!u.cart, ...opts });
  if (!p) { u.wait = ECO.retry + rand(state) * 2; u.anim = 'idle'; u.fails = (u.fails || 0) + 1; return -1; }
  u.fails = 0;
  if (!p.length) { u.arrived = true; return 1; }
  u.path = p; u.pathI = 0;
  return 0;
}
// Walk next to the nearest player building of `type`. Returns it once the unit stands beside it, else null.
// Which of a player's stores will do (state.roster 6; before that everyone went to the nearest): to fetch, one where enough of the
// good lies, or failing that any of it; to deliver, one with room for the load. Null: they are all alike to him.
function storeFor(state, u, type, want) {
  if (OWN !== PLAYER || !YARDS[type] || !(state.roster >= 6)) return null;
  if (!want) return u.load > 0 ? [(d) => roomIn(state, d) >= u.load - 1e-6] : null;
  return [(d) => (d.goods?.[want.res] || 0) >= want.n - 1e-6, (d) => (d.goods?.[want.res] || 0) >= 1];
}
function pickStore(state, u, type, b, want) {
  for (const ok of storeFor(state, u, type, want) || []) { const d = u.cart && pavedDepot(state, b, type, ok) || nearest(state, type, u.x, u.y, ok); if (d) return d; }
  return u.cart && pavedDepot(state, b, type) || nearest(state, type, u.x, u.y);
}
function goType(state, u, dt, type, b, want = null) { // want: { res, n } to fetch; else he brings what he carries
  let tb = u.tgt ? state.buildings.get(u.tgt) : null;
  if (!tb || (tb.type !== type && !(OWN !== PLAYER && tb.type === 'keep')) || tb.owner !== OWN) {
    tb = pickStore(state, u, type, b, want) || (OWN !== PLAYER ? keepOf(state) : null); // the rival stores at his keep until he has a stockpile
    u.path = null; u.arrived = false; u.tgt = tb ? tb.id : 0;
    if (!tb) {
      u.wait = 3; u.anim = 'idle';
      advise(state, 'no' + type, `Your workers have no ${BUILDINGS[type].label.toLowerCase()} to use. Build one!`, 'bad', 30);
      return null;
    }
  }
  const r = travel(state, u, dt, tb.x, tb.y, { building: tb });
  if (r === -1) advise(state, 'blocked', 'Some workers cannot reach their destination. Leave a gap or build a gatehouse.', 'warn', 60);
  if (r !== 1) return null;
  const others = want && storeFor(state, u, type, want); // someone was quicker: on to another store that has it
  if (others && !others[1](tb) && nearest(state, type, u.x, u.y, others[1])) { u.path = null; u.arrived = false; u.tgt = 0; return null; }
  if (!u.cart && !u.camel) face(u, tb); return tb; // a wagon is left standing along the wall, not turned into it
}
function goJob(state, u, dt, b) {
  const r = travel(state, u, dt, b.x, b.y, { building: b });
  if (r === -1) advise(state, 'blocked', 'Some workers cannot reach their destination. Leave a gap or build a gatehouse.', 'warn', 60);
  if (r !== 1) return false;
  face(u, b); return true;
}
// walk straight (no pathing: the footprint is blocked) toward x,y; true once there
export function stepStraight(u, dt, x, y) {
  const dx = x - u.x, dy = y - u.y, d = hypot(dx, dy), st = SPEED * 0.75 * dt;
  if (d <= st || d < 0.02) { u.x = x; u.y = y; return true; }
  u.x += dx / d * st; u.y += dy / d * st; u.dir = atan2(dy, dx); u.anim = 'walk';
  return false;
}
// go to the building, then step inside to its work spot (where it has one)
function goWork(state, u, dt, b) {
  const sp = workSpot(b);
  if (!sp) return goJob(state, u, dt, b);
  if (u.inside === b.id) return true;
  if (!u.entering) { if (!goJob(state, u, dt, b)) return false; u.entering = true; u.door = [u.x, u.y]; }
  const there = stepStraight(u, dt, sp.x, sp.y);
  u.floorH = hypot(sp.x - u.x, sp.y - u.y) < 0.3 ? sp.h : 0;
  if (!there) return false;
  u.entering = false; u.inside = b.id; u.floorH = sp.h; u.dir = sp.dir;
  return true;
}
// back out through the spot he came in by; true once outside
export function leave(u, dt) {
  if (!u.inside && !u.entering) return true;
  const d = u.door || [u.x, u.y];
  if (hypot(d[0] - u.x, d[1] - u.y) < 0.3) u.floorH = 0;
  if (!stepStraight(u, dt, d[0], d[1])) return false;
  u.inside = 0; u.entering = false; u.floorH = 0; u.path = null; u.arrived = false;
  return true;
}

// ---------------------------------------------------------------- goods wagons (RESEARCH.wagons)
// b.wagon: where the hand wagon of a workplace stands (water.js wagonBay), kept while the study is done and paving leads
// from its door to its store. b.stow: the goods waiting on it. u.cart: the worker is out pushing it.
const WAGON = { near: 3, sand: 0.85 }; // a store closer than this many tiles is quicker by hand; pace of a wagon off the paving
const wagonLoads = (cfg) => WEAPONS.includes(cfg.out) ? 2 : RESEARCH.wagons.per;
// how full it is, in thirds, for the picture of it
export function wagonFill(b, res, n) {
  const cfg = ECO[b.type]; if (!cfg || !(n > 0)) return 0;
  const one = res === cfg.in ? cfg.batch : cfg.hides?.out === res ? cfg.hides.amount : cfg.amount || cfg.batch / cfg.inPer * cfg.outPer;
  return Math.max(1, Math.min(3, Math.round(3 * n / (one * wagonLoads(cfg)))));
}
// the nearest store of this kind that the building's own paving reaches
function pavedDepot(state, b, type, ok) {
  let best = null, bd = 1e9, any = false;
  if (b) for (const kind of isHuman(state, b.owner) ? [type] : [type, 'keep']) { // a rival stores at his keep until he has a stockpile
    for (const d of state.buildings.values()) {
      if (d.owner !== b.owner || d.type !== kind || ok && !ok(d)) continue; any = true;
      const away = Math.abs(d.x + d.w / 2 - b.x - b.w / 2) + Math.abs(d.y + d.h / 2 - b.y - b.h / 2);
      if (away < bd && pavedBetween(state, b, d)) { bd = away; best = d; }
    }
    if (any) break;
  }
  return best;
}
function wagonStand(state, b) {
  const cfg = ECO[b.type]; if (!BUILDINGS[b.type].workers || !cfg?.dest && !cfg?.src || !b.road) return null;
  const bay = wagonBay(state, b); if (!bay) return null;
  const arms = WEAPONS.includes(cfg.out) && [...state.buildings.values()].some((d) => d.owner === b.owner && d.type === 'armoury');
  let far = 0;
  for (const type of new Set([cfg.src, arms ? 'armoury' : cfg.dest])) {
    if (!type) continue;
    const d = pavedDepot(state, b, type), [x, y] = bay.tile; if (!d) return null;
    far = Math.max(far, d.x - x, x - d.x - d.w + 1, d.y - y, y - d.y - d.h + 1);
  }
  return far >= WAGON.near ? bay : null;
}
function updateWagons(state) { // after the roads are known: only when something was built, lost or studied
  const levels = state.lords.map((l) => rlvl(state, l.owner, 'wagons')), key = levels.some(Boolean) ? state.navVersion + ':' + levels.join('') : '';
  if ((state.wagonKey || '') === key) return; state.wagonKey = key;
  for (const b of state.buildings.values()) { const bay = levels[b.owner] ? wagonStand(state, b) : null; if (bay) b.wagon = bay; else if (b.wagon) delete b.wagon; }
}
function atBay(state, u, dt, b) { // out of the building and over to the wagon's place; true once there
  if (!leave(u, dt)) return false;
  const [x, y] = b.wagon.tile;
  if (travel(state, u, dt, x, y) !== 1) return false;
  u.path = null; u.arrived = false; u.tgt = 0; u.dir = b.wagon.dir; return true;
}
function ship(state, u, b) { // a gatherer has a load in his arms: onto the wagon, or off to the store with it
  let cart = !!b.wagon;
  if (cart && b.type === 'woodcutter') { // his palms may stand nearer to the stockpile than to his hut
    const d = pavedDepot(state, b, 'stockpile'), [x, y] = b.wagon.tile;
    cart = !!d && hypot(x + 0.5 - u.x, y + 0.5 - u.y) < 0.6 * hypot(d.x + d.w / 2 - u.x, d.y + d.h / 2 - u.y);
  }
  if (heapFor(state, u, b)) { setSt(u, 'heap'); return; }
  if (!b.camp && b.pile && b.pile.res === u.carrying) { u.load += b.pile.n; b.pile = null; } // no camels come here any more
  if (!b.wagon && b.stow && b.stow.res === u.carrying) { u.load += b.stow.n; b.stow = null; } // the paving is gone: carry the rest too
  setSt(u, cart ? 'stow' : 'haul');
}
// the wagon steps of a gatherer; true while he is busy with them
function stepWagon(state, u, b, dt, cfg) {
  if (u.st !== 'stow' && u.st !== 'load' && u.st !== 'park') return false;
  if (!b.wagon) { u.cart = 0; if (u.st === 'stow') ship(state, u, b); else setSt(u, 'start'); return true; }
  if (!atBay(state, u, dt, b)) return true;
  if (u.st === 'park') { u.cart = 0; setSt(u, 'start'); return true; }
  if (u.st === 'stow') {
    const s = b.stow || (b.stow = { res: u.carrying, n: 0 });
    if (s.res !== u.carrying) { setSt(u, 'haul'); return true; }
    s.n += u.load; u.load = 0; u.carrying = null;
    if (s.n < wagonLoads(cfg) * (cfg.hides && s.res === cfg.hides.out ? cfg.hides.amount : cfg.amount)) { setSt(u, 'start'); return true; }
  }
  if (!b.stow) { setSt(u, 'start'); return true; }
  u.carrying = b.stow.res; u.load = b.stow.n; b.stow = null; u.cart = 1; setSt(u, 'haul'); return true;
}

// ---------------------------------------------------------------- pack camels
// The camel yard (b.camels) serves the workplaces that no paving joins to their store. There the worker heaps his goods beside
// the wall (b.camp: the place, b.pile: what lies there) and goes on working; a camel fetches the heap. A workshop is also brought
// what it works with (b.feed). When the heap is as high as it may get, or nothing has been brought, he walks himself, as he
// would without camels.
export const CAMELS = { most: 3, train: 30, loads: 3, heap: 4, from: 1.6, patience: 22, near: 3, reach: 48, pace: 1.15, rest: 1 };
// where they stand in the yard, in the model's own frame (see WORK_SPOTS), and the gate they go in and out by
export const CAMEL_STALLS = [-0.96, 0, 0.96].map((x) => ({ x, y: -0.72, h: 0.02, dir: Math.PI / 2 }));
const GATE = { x: 0.95, y: 2, h: 0, dir: -Math.PI / 2 };
const oneLoad = (b, res) => { const cfg = jobOf(b); return cfg.hides?.out === res ? cfg.hides.amount : cfg.amount || cfg.batch / cfg.inPer * cfg.outPer; };
const heapFor = (state, u, b) => !!b.camp && !b.wagon && u.load > 0 && (!b.pile || b.pile.res === u.carrying && b.pile.n + u.load <= CAMELS.heap * oneLoad(b, u.carrying) + 1e-9)
  && (b.type !== 'woodcutter' || nearerHome(state, u, b));
function nearerHome(state, u, b) { // his palms may stand nearer to the stockpile than to his hut
  const d = nearest(state, 'stockpile', u.x, u.y);
  return !!d && hypot(b.camp.x - u.x, b.camp.y - u.y) < 0.6 * hypot(d.x + d.w / 2 - u.x, d.y + d.h / 2 - u.y);
}
const wants = (state, b) => { const cfg = jobOf(b); return !!cfg.in && (b.feed?.n || 0) < cfg.batch && stock(state, cfg.in) >= cfg.batch; };
/** How high the heap beside a workplace is, in loads. */
export const heapLoads = (b) => b.pile ? b.pile.n / oneLoad(b, b.pile.res) : 0;
function heapStand(state, b, yards) {
  const cfg = ECO[b.type]; if (!cfg?.dest || !BUILDINGS[b.type].workers || b.wagon) return null;
  if (!yards.some((y) => y.owner === b.owner && hypot(y.x - b.x, y.y - b.y) < CAMELS.reach)) return null;
  const type = WEAPONS.includes(cfg.out) && [...state.buildings.values()].some((d) => d.owner === b.owner && d.type === 'armoury') ? 'armoury' : cfg.dest;
  let away = 1e9;
  for (const kind of isHuman(state, b.owner) ? [type] : [type, 'keep']) {
    for (const d of state.buildings.values()) if (d.owner === b.owner && d.type === kind) {
      if (pavedBetween(state, b, d)) return null; // a road leads there: that is the wagon's work
      away = Math.min(away, Math.max(d.x - b.x - b.w, b.x - d.x - d.w, d.y - b.y - b.h, b.y - d.y - d.h));
    }
    if (away < 1e9) break;
  }
  return away < 1e9 && away >= CAMELS.near ? heapPlace(state, b) : null;
}
function updateHeaps(state) { // once a second, but only when something was built or lost, or a yard has changed
  const yards = []; let key = '';
  for (const b of state.buildings.values()) if (b.type === 'camelyard' && b.worker && b.camels?.length) { yards.push(b); key += b.id + ','; }
  if (key) key += state.navVersion; if ((state.heapKey || '') === key) return; state.heapKey = key;
  for (const b of state.buildings.values()) { const p = yards.length ? heapStand(state, b, yards) : null; if (p) b.camp = p; else if (b.camp) delete b.camp; }
}
function stepHeap(state, u, b, dt) { // over to the heap with it; true while he is about it
  if (u.st !== 'heap') return false;
  if (!heapFor(state, u, b)) { setSt(u, 'haul'); u.arrived = false; if (b.camp) u.tgt = 0; return true; }
  if (!leave(u, dt)) return true;
  const r = travel(state, u, dt, b.camp.tile[0], b.camp.tile[1]);
  if (r !== 1) return true;
  if (!b.pile) b.pile = { res: u.carrying, n: 0, at: state.time };
  b.pile.n += u.load; u.load = 0; u.carrying = null; u.dir = b.camp.dir; setSt(u, 'start'); return true;
}
function stepTrainer(state, u, b, dt) {
  if (!goWork(state, u, dt, b)) return;
  u.anim = 'work'; b.camels ||= [];
  if (b.camels.length >= CAMELS.most) { b.train = 0; return; }
  b.train = (b.train || 0) + dt * workSpeed(state, b);
  if (b.train < CAMELS.train) return;
  const i = b.camels.length, s = workSpot(b, CAMEL_STALLS[i]), g = workSpot(b, GATE); b.train = 0;
  b.camels.push({ camel: 1, owner: b.owner, n: i, x: s.x, y: s.y, dir: s.dir, st: 'rest', t: 0, inside: b.id, floorH: s.h, anim: 'idle', load: 0, carrying: null, job: 0, door: tileCost(state, Math.floor(g.x), Math.floor(g.y), OWN) ? [g.x, g.y] : null });
  if (OWN === PLAYER) pushMsg(state, i ? 'Another pack camel is ready to work.' : 'Your first pack camel is ready to work. Workplaces without a road can leave their goods to it.', 'good');
}
function stepYard(state, b, dt) { OWN = b.owner; for (const c of b.camels) if (c.wait > 0) { c.wait -= dt; c.anim = 'idle'; } else stepCamel(state, c, b, dt); }
// the heap most worth the walk: not one another camel is on its way to, and not for a handful of goods until they have lain there a while
function pickHeap(state, c) {
  const taken = new Set(); let best = null, bd = 1e9;
  for (const y of state.buildings.values()) if (y.type === 'camelyard' && y.owner === OWN && y.camels) for (const o of y.camels) if (o !== c && o.job) taken.add(o.job);
  for (const w of state.buildings.values()) {
    if (w.owner !== OWN || !w.camp || taken.has(w.id)) continue;
    const n = heapLoads(w); if (!(n >= CAMELS.from || w.pile && state.time - w.pile.at >= CAMELS.patience || wants(state, w))) continue;
    const d = hypot(w.camp.x - c.x, w.camp.y - c.y) - 7 * Math.min(n, CAMELS.loads);
    if (d < bd) { bd = d; best = w; }
  }
  return best;
}
function packed(state, b, c) { // off to work? Without a trainer they stay in the yard
  const w = b.worker ? pickHeap(state, c) : null; c.job = w?.id || 0;
  if (w) setSt(c, wants(state, w) ? 'fetch' : 'go');
  return !!w;
}
function drop(c) { c.job = 0; setSt(c, 'back'); }
// The lane inside the yard: from the stall straight ahead, across in front of the stalls, out between the gate posts.
const lane = (b, c) => [{ x: CAMEL_STALLS[c.n % CAMEL_STALLS.length].x, y: -0.02 }, { x: GATE.x, y: 0.1 }].map((p) => workSpot(b, { h: 0, dir: 0, ...p }));
function leaveStall(c, b, dt) {
  const way = lane(b, c);
  while (c.inside && (c.out || 0) < way.length) { const p = way[c.out || 0]; if (!stepStraight(c, dt, p.x, p.y)) return false; c.out = (c.out || 0) + 1; }
  if (!leave(c, dt)) return false;
  c.out = 0; return true;
}
function stepCamel(state, c, b, dt) {
  const w = c.job ? state.buildings.get(c.job) : null;
  c.t += dt;
  switch (c.st) {
    case 'fetch': { // a workshop's wood, hides or grain
      const cfg = w?.camp && jobOf(w); if (!cfg?.in) { drop(c); return; }
      if (!leaveStall(c, b, dt)) return;
      const tb = goType(state, c, dt, cfg.src, null, { res: cfg.in, n: cfg.batch });
      if (!tb) { if (c.fails > 2) { c.fails = 0; drop(c); } return; }
      const have = Math.floor(stock(state, cfg.in)), n = Math.min(cfg.batch * CAMELS.loads, have - have % cfg.inPer);
      if (n >= cfg.inPer) { draw(state, cfg.in, n, tb); c.carrying = cfg.in; c.load = n; c.full = Math.max(1, Math.min(3, Math.round(n / cfg.batch))); }
      else if (!w.pile) { drop(c); return; }
      setSt(c, 'go'); return;
    }
    case 'go':
      if (!leaveStall(c, b, dt)) return;
      if (!w?.camp || !w.pile && !c.load) { // the workplace is gone: what it carries goes back to the store
        if (c.load) { c.job = 0; c.dest = c.carrying === 'dates' ? 'granary' : 'stockpile'; setSt(c, 'haul'); } else drop(c);
        return;
      }
      if (travel(state, c, dt, w.camp.tile[0], w.camp.tile[1]) !== 1) { if (c.fails > 2 && !c.load) { c.fails = 0; drop(c); } return; }
      c.dir = w.camp.dir; setSt(c, 'load'); return;
    case 'load': {
      c.anim = 'idle'; if (c.t < 2) return;
      if (c.load && w) { w.feed = { res: c.carrying, n: (w.feed?.res === c.carrying ? w.feed.n : 0) + c.load }; c.load = 0; c.carrying = null; if (w.pile) { c.t = .8; return; } }
      if (!w?.pile) { drop(c); return; }
      const p = w.pile, n = Math.min(p.n, CAMELS.loads * oneLoad(w, p.res)), cfg = jobOf(w);
      c.job = 0; c.carrying = p.res; c.load = n; c.full = Math.max(1, Math.min(3, Math.round(n / oneLoad(w, p.res)))); c.dest = cfg.hides?.out === p.res ? cfg.hides.dest : cfg.dest;
      p.n -= n; if (p.n > 1e-6) p.at = state.time; else w.pile = null;
      setSt(c, 'haul'); return;
    }
    case 'haul': haul(state, c, dt, c.dest, 'back', null); if (c.st === 'back') packed(state, b, c); return;
    case 'back': { // home, unless there is work on the way
      if (!c.entering && c.t >= CAMELS.rest) { c.t = 0; if (packed(state, b, c)) return; }
      const s = workSpot(b, CAMEL_STALLS[c.n % CAMEL_STALLS.length]);
      if (!c.entering) {
        const g = workSpot(b, GATE), t = c.t, open = tileCost(state, Math.floor(g.x), Math.floor(g.y), OWN);
        if (travel(state, c, dt, open ? Math.floor(g.x) : b.x, open ? Math.floor(g.y) : b.y, open ? undefined : { building: b }) !== 1) { c.t = t; return; }
        c.entering = true; c.door = [c.x, c.y];
      }
      const way = lane(b, c).reverse(), k = c.out || 0;
      if (k < way.length) { c.floorH = 0; if (stepStraight(c, dt, way[k].x, way[k].y)) c.out = k + 1; return; }
      const there = stepStraight(c, dt, s.x, s.y); c.floorH = hypot(s.x - c.x, s.y - c.y) < 1.4 ? s.h : 0;
      if (there) { c.entering = false; c.out = 0; c.inside = b.id; c.dir = s.dir; setSt(c, 'rest'); }
      return;
    }
    default: c.anim = 'idle'; if (c.t >= CAMELS.rest) { c.t = 0; packed(state, b, c); }
  }
}

function deposit(state, u, tb, n = u.load || 0) {
  const res = u.carrying;
  if (res && n > 0) {
    addStock(state, res, n);
    if (OWN === PLAYER || tb.type === 'granary' || aiKey(res) === res) putIn(tb, res, n); // a rival's grain is food at once (AI_RES)
    if (OWN === PLAYER) state.eco.produced[res] = (state.eco.produced[res] || 0) + n;
    emit(state, { type: 'deliver', res, x: u.x, y: u.y });
  }
  if (u.mine && res === 'wood') learnFrom(state, OWN, n); // from the palms the player fells by hand (woodcrew.js)
  u.load -= n; if (!(u.load > 0)) { u.carrying = null; u.load = 0; if (u.mine) delete u.mine; }
}
export function haul(state, u, dt, destType, next, b) {
  if (!leave(u, dt)) return;
  if (u.load > 0 && WEAPONS.includes(u.carrying)) { // weapons: only the armoury takes them (a rival lord without one uses his stockpile)
    if (storeCap(state, 'armoury', OWN) > 0) destType = 'armoury';
    else if (OWN === PLAYER) { u.wait = 2; u.anim = 'idle'; advise(state, 'noarmoury', 'Your weapon makers have nowhere to put their work. Build an armoury!', 'warn', 40); return; }
  }
  const tb = goType(state, u, dt, destType, b); if (!tb) return;
  if (OWN === PLAYER && STORES[destType] && u.load > 0 && storeUsed(state, destType) + u.load > storeCap(state, destType)) { // full: wait with the load
    if (u.carrying === 'leather') { u.load = 0; u.carrying = null; setSt(u, next); return; } // but a full stockpile must not stop the goats' cheese: the hides are left to spoil
    const room = u.cart ? storeCap(state, destType) - storeUsed(state, destType) : 0; if (room >= 1) deposit(state, u, tb, Math.floor(room)); // a wagon is unloaded as far as there is room
    u.wait = 2; u.anim = 'idle';
    advise(state, 'full' + destType, destType === 'granary' ? 'The granary is full! Build another granary.' : destType === 'armoury' ? 'The armoury is full! Build another armoury.' : 'The stockpile is full! Build another stockpile next to it.', 'warn', 40);
    return;
  }
  deposit(state, u, tb); setSt(u, next);
}

// nearest standing palm to the worker's hut that this worker has not found unreachable
function pickTree(state, u, b) {
  const { terrain, trees } = state.map, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  let best = -1, bd = 1e9;
  const gold = (state.craft?.[OWN]?.gold || 0) - 1; // the treasure palm is the player's
  for (let i = 0; i < terrain.length; i++) {
    if (terrain[i] !== TERRAIN.PALM || trees[i] <= 0 || i === gold) continue;
    if (u.bad && u.bad.includes(i)) continue;
    const dx = (i % MAP_W) + 0.5 - cx, dy = ((i / MAP_W) | 0) + 0.5 - cy, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

// ---------------------------------------------------------------- worker state machines
// A goatherd whose lord keeps a tannery flays as well as milks: every third load is hides, and they go to the stockpile.
function goatLoad(state, u, b, cfg) {
  const h = cfg.hides; let tannery = false;
  if (h) for (const o of state.buildings.values()) if (o.owner === b.owner && o.type === 'tannery') { tannery = true; break; }
  const begun = b.wagon ? b.stow : b.camp ? b.pile : null; // the wagon and the heap take one kind of goods at a time
  if (tannery && !begun) b.trips = (b.trips || 0) + 1;
  const room = tannery && (OWN !== PLAYER || storeUsed(state, h.dest) + h.amount <= storeCap(state, h.dest));
  const good = begun ? (begun.res === h?.out ? h : cfg) : room && b.trips % h.every === 0 ? h : cfg;
  u.carrying = good.out; u.load = good.amount;
}
function stepGatherer(state, u, b, dt) {
  const cfg = ECO[b.type];
  if (u.st === 'haul') { haul(state, u, dt, cfg.hides && u.carrying === cfg.hides.out ? cfg.hides.dest : cfg.dest, u.cart ? 'park' : 'start', b); return; }
  if (stepWagon(state, u, b, dt, cfg) || stepHeap(state, u, b, dt)) return;
  if (b.type === 'woodcutter') {
    const { terrain, trees } = state.map;
    if (u.st === 'work') {
      if (terrain[u.tree] !== TERRAIN.PALM) { u.tree = -1; setSt(u, 'start'); return; }   // someone else felled it
      u.anim = 'work'; u.t += dt;
      if (u.t >= cfg.time / workSpeed(state, b)) {
        const i = u.tree; trees[i] = Math.max(0, trees[i] - cfg.treeCost);
        if (trees[i] <= 0) { setTerrain(state, i % MAP_W, (i / MAP_W) | 0, TERRAIN.SAND); u.tree = -1; if (state.craft) openPalm(state, OWN, i); (state.palms || (state.palms = [])).push([i, state.time + ECO.palmRegrow / regrowth(state, OWN) * (0.85 + rand(state) * 0.3)]); }
        u.carrying = cfg.out; u.load = crewHaul(state, OWN, cfg.amount); ship(state, u, b);
      }
      return;
    }
    // 'start': choose a palm and walk to it
    if (u.tree === undefined || u.tree < 0 || terrain[u.tree] !== TERRAIN.PALM) {
      u.tree = pickTree(state, u, b); u.path = null; u.arrived = false;
      if (u.tree < 0) {
        if (u.bad && u.bad.length) { u.bad.length = 0; u.wait = 3; }
        else { u.wait = 6; advise(state, 'notrees', 'A woodcutter has run out of palms to fell.', 'warn', 90); }
        u.anim = 'idle'; return;
      }
    }
    const tx = u.tree % MAP_W, ty = (u.tree / MAP_W) | 0;
    const r = travel(state, u, dt, tx, ty, { adjacent: true });
    if (r === 1) { // next to the tile: step up to the trunk itself, then swing
      const [px, py] = trunkAt(tx, ty), dx = u.x - px, dy = u.y - py, d = hypot(dx, dy) || 1;
      if (d > 0.36 && !stepStraight(u, dt, px + dx / d * 0.34, py + dy / d * 0.34)) return;
      u.dir = atan2(py - u.y, px - u.x); u.bad = null; const t = u.tree; setSt(u, 'work'); u.tree = t;
    }
    else if (r === -1) { (u.bad || (u.bad = [])).push(u.tree); if (u.bad.length > 6) u.bad.shift(); else u.wait = 0.2; u.tree = -1; }
    return;
  }
  if (b.type === 'quarry' || cfg.atBuilding) {
    if (u.st === 'work') {
      u.anim = 'work'; u.t += dt;
      if (u.t >= cfg.time / workSpeed(state, b)) { u.carrying = cfg.out; u.load = cfg.amount; if (state.craft && b.type === 'ironmine') siftOre(state, OWN, b); ship(state, u, b); }
      return;
    }
    if (goWork(state, u, dt, b)) setSt(u, 'work');
    return;
  }
  if (BUILDINGS[b.type].fields) { // wheat farm: walk to a ripe field, cut it with the sickle, after a few fields haul the sheaves
    const fields = farmFields(b);
    if (u.st === 'work') {
      const fl = fields[u.fi];
      if (!fl || fl.g < 1) { u.fi = undefined; setSt(u, 'start'); return; }
      u.anim = 'work'; u.t += dt;
      if (u.t >= cfg.time / workSpeed(state, b)) {
        fl.g = 0; u.fi = undefined; u.spot = (u.spot || 0) + 1;
        if (u.spot >= cfg.spots) { u.spot = 0; u.carrying = cfg.out; u.load = cfg.amount; ship(state, u, b); }
        else setSt(u, 'start');
      }
      return;
    }
    if (u.fi === undefined || !fields[u.fi] || fields[u.fi].g < 1) {
      let best = -1, bd = 1e9;
      for (let i = 0; i < fields.length; i++) { const fl = fields[i]; if (fl.g < 1) continue; const d = Math.abs(fl.x + 0.5 - u.x) + Math.abs(fl.y + 0.5 - u.y); if (d < bd) { bd = d; best = i; } }
      if (best < 0) { // nothing ripe: bring in what was cut so far, else wait for the wheat to grow
        if (u.spot) { u.carrying = cfg.out; u.load = Math.round(cfg.amount * u.spot / cfg.spots); u.spot = 0; ship(state, u, b); }
        else if (b.stow && b.wagon) setSt(u, 'load');
        else { u.wait = 1.5; u.anim = 'idle'; }
        return;
      }
      u.fi = best; u.path = null; u.arrived = false;
    }
    const fl = fields[u.fi], r = travel(state, u, dt, fl.x, fl.y, {});
    if (r === 1) { const fi = u.fi; setSt(u, 'work'); u.fi = fi; u.dir = atan2(fl.y + 0.5 - u.y, fl.x + 0.5 - u.x); }
    else if (r === -1) { u.fi = undefined; advise(state, 'blocked', 'Some workers cannot reach their destination. Leave a gap or build a gatehouse.', 'warn', 60); }
    return;
  }
  // farms: tend several spots inside the field, then carry the harvest away
  if (u.st === 'work') {
    u.anim = 'work'; u.t += dt;
    if (u.t >= cfg.time / workSpeed(state, b)) {
      u.spot = (u.spot || 0) + 1;
      if (u.spot >= cfg.spots) { u.spot = 0; goatLoad(state, u, b, cfg); ship(state, u, b); }
      else { setSt(u, 'start'); u.fx = undefined; }
    }
    return;
  }
  if (u.fx === undefined) { u.fx = b.x + Math.floor(rand(state) * b.w); u.fy = b.y + Math.floor(rand(state) * b.h); u.path = null; u.arrived = false; }
  const r = travel(state, u, dt, u.fx, u.fy, {});
  if (r === 1) { setSt(u, 'work'); u.fx = undefined; }
  else if (r === -1) { u.fx = undefined; advise(state, 'blocked', 'Some workers cannot reach their destination. Leave a gap or build a gatehouse.', 'warn', 60); }
}

// the chaikhana keeper: fetch tea from the stockpile, pour it into the teahouse's urns, then serve until they run low
function stepChaikhana(state, u, b, dt) {
  const cfg = ECO.chaikhana, low = cfg.cap - cfg.batch * (b.wagon ? 2 : 1); b.tea = b.tea || 0;
  switch (u.st) {
    case 'bring':
      if (!parked(state, u, dt, b)) return;
      if (goWork(state, u, dt, b)) { b.tea = Math.min(cfg.cap, b.tea + (u.load || 0)); u.carrying = null; u.load = 0; setSt(u, 'work'); }
      return;
    case 'work': // serving tea at the samovar
      u.anim = 'work'; u.t += dt;
      if (u.t >= 6 && b.tea <= low) setSt(u, 'start');
      return;
    default: {
      if (b.tea > low && !u.cart) { if (goWork(state, u, dt, b)) setSt(u, 'work'); return; }
      if (!leave(u, dt) || !takeWagon(state, u, dt, b)) return;
      const tb = goType(state, u, dt, cfg.src, b, { res: 'tea', n: cfg.batch }); if (!tb) return;
      const n = Math.min(cfg.batch * (u.cart ? 2 : 1), Math.floor(stock(state, 'tea')), cfg.cap - Math.floor(b.tea));
      if (n < 1) { u.wait = 2; u.anim = 'idle'; if (OWN === PLAYER) advise(state, 'notea', 'The chaikhana has run out of tea. Build a tea garden or buy tea at the market.', 'warn', 60); return; }
      draw(state, 'tea', n, tb); u.carrying = 'tea'; u.load = n; setSt(u, 'bring');
    }
  }
}
export function teaInfo(state) { return teaService(state, population(state), false); }
// monthly: each chaikhana with tea serves up to cfg.serves people; coverage of the whole town sets the bonus
function teaService(state, n, drink) {
  const cfg = ECO.chaikhana; let served = 0, houses = 0, dry = 0;
  for (const b of state.buildings.values()) {
    if (b.owner !== PLAYER || b.type !== 'chaikhana') continue;
    houses++;
    const left = Math.max(0, n - served), want = Math.min(cfg.serves, left), have = Math.floor((b.tea || 0) / cfg.perGuest + 1e-9);
    const s = Math.min(want, have);
    if (!s && want) dry++;
    served += s;
    if (drink && s) b.tea = Math.max(0, (b.tea || 0) - s * cfg.perGuest);
  }
  const cover = n > 0 ? Math.min(1, served / n) : 0;
  return { houses, served, dry, cover, value: served ? Math.max(1, Math.round(cfg.pop * cover)) : 0 };
}

// A maker pushes his wagon both ways: finished goods out, the next stock of wood, hides or grain back.
function takeWagon(state, u, dt, b) {
  if (u.cart || !b.wagon) return true;
  if (atBay(state, u, dt, b)) u.cart = 1;
  return false;
}
function parked(state, u, dt, b) {
  if (!u.cart) return true;
  if (!b.wagon) { u.cart = 0; return true; }
  if (atBay(state, u, dt, b)) u.cart = 0;
  return false;
}
function stepProcessor(state, u, b, dt) {
  let cfg = jobOf(b);
  if (u.st === 'bring' || u.st === 'work') cfg = PRODUCTS[b.type]?.[u.making] || ECO[b.type]; // a change of orders waits until the wood in hand is used up
  else if (PRODUCTS[b.type] && u.st !== 'haul' && (b.make || u.making)) u.making = cfg.out;
  switch (u.st) {
    case 'heap': stepHeap(state, u, b, dt); return;
    case 'haul':
      if (!u.cart && !u.path && !u.arrived && heapFor(state, u, b)) { setSt(u, 'heap'); return; }
      if (takeWagon(state, u, dt, b)) haul(state, u, dt, cfg.dest, 'start', b); return;
    case 'bring':
      if (!parked(state, u, dt, b)) return;
      if (goWork(state, u, dt, b)) { u.carrying = null; setSt(u, 'work'); }
      return;
    case 'work':
      u.anim = 'work'; u.t += dt;
      if (u.t >= cfg.time * Math.max(0.5, u.load / cfg.batch) / workSpeed(state, b)) {
        u.load = Math.floor(u.load / cfg.inPer) * cfg.outPer; u.carrying = cfg.out; setSt(u, 'haul');
      }
      return;
    default: { // 'start': fetch input from storage
      if (u.cart && !b.wagon) u.cart = 0;
      if (!u.cart && b.feed?.n >= cfg.inPer && b.feed.res === cfg.in) { // a camel has brought it to the wall
        if (!goJob(state, u, dt, b)) return;
        const n = Math.min(cfg.batch, b.feed.n - b.feed.n % cfg.inPer); b.feed.n -= n; if (!(b.feed.n > 0)) b.feed = null;
        u.carrying = cfg.in; u.load = n; setSt(u, 'bring'); return;
      }
      const tb = goType(state, u, dt, cfg.src, b, { res: cfg.in, n: cfg.batch }); if (!tb) return;
      const have = Math.floor(stock(state, cfg.in));
      const n = Math.min(cfg.batch * (u.cart ? wagonLoads(cfg) : 1), have - (have % cfg.inPer));
      if (n < cfg.inPer) { u.wait = 1; u.anim = 'idle'; return; }   // nothing to process yet: wait at the store
      draw(state, cfg.in, n, tb); u.carrying = cfg.in; u.load = n; setSt(u, 'bring');
    }
  }
}

// Workers run for the campfire when raiders come close, and go back once their workplace is clear.
const FLEE_NEAR = 4.5, SAFE_DIST = 8;
export function enemyNear(state, x, y, r) {
  for (const e of state.units.values()) if (e.owner !== OWN && state.team[e.owner] !== state.team[OWN] && e.kind !== 'peasant' && Math.abs(e.x - x) < r && Math.abs(e.y - y) < r && hypot(e.x - x, e.y - y) < r) return true;
  return false;
}
// no raiders around the campfire: people gather there and set out to work from it (checked twice a second)
const CAMP_R = 9;
export function campSafe(state) {
  const e = state.eco, cf = state.campfire; if (!cf) return true;
  if (e.campT === undefined || state.time - e.campT >= 0.5 || state.time < e.campT) { const own = OWN; OWN = PLAYER; e.campT = state.time; e.campOk = !enemyNear(state, cf.x + 0.5, cf.y + 0.5, CAMP_R); OWN = own; }
  return e.campOk;
}
function fleeCheck(state, u, b, dt) {
  u.dangerT = (u.dangerT || 0) - dt;
  if (u.dangerT <= 0) {
    u.dangerT = 0.5;
    if (!u.fleeing) {
      if (enemyNear(state, u.x, u.y, FLEE_NEAR)) {
        if (u.st === 'douse') standDown(u);
        u.fleeing = true; setSt(u, 'flee'); if (u.cart) { u.cart = 0; u.carrying = null; u.load = 0; } // he lets go of the wagon
        u.wait = 0; u.inside = 0; u.entering = false; u.floorH = 0;
        advise(state, 'flee', 'Raiders are attacking your workers! They ran to the campfire — send soldiers to clear the area.', 'warn', 30);
      }
    } else if (!enemyNear(state, u.x, u.y, FLEE_NEAR) && !enemyNear(state, b.x + b.w / 2, b.y + b.h / 2, SAFE_DIST)) {
      u.fleeing = false; setSt(u, 'start');
    }
  }
  if (!u.fleeing) return false;
  const k = keepOf(state), toFire = !k || (OWN === PLAYER && state.campfire && campSafe(state)); // raiders at the fire itself: in through the keep's door
  if (u.toFire !== toFire) { u.toFire = toFire; u.path = null; u.arrived = false; }
  if (toFire && state.campfire && OWN === PLAYER) travel(state, u, dt, state.campfire.x, state.campfire.y); else if (k) travel(state, u, dt, k.x, k.y, { building: k });
  if (u.arrived) {
    u.anim = 'idle';
    if (!toFire && OWN === PLAYER) { b.worker = null; state.pop.idle++; state.units.delete(u.id); } // safe behind the keep's walls: back to work once it is quiet (staffing)
  }
  return true;
}
function keepOf(state) { return state.buildings.get(state.keepId[OWN]); }
function stepWalker(state, u, dt) { // 'home' (laid-off worker walking back) or 'arrive' (immigrant walking in): both go to the campfire
  const k = keepOf(state), cf = OWN === PLAYER ? state.campfire : null;
  let done = !k && !cf;
  if (cf) { const r = travel(state, u, dt, cf.x, cf.y); done = r === 1 || (r === -1 && u.fails >= 2); }
  else if (k) { const r = travel(state, u, dt, k.x, k.y, { building: k }); done = r === 1 || (r === -1 && u.fails >= 2); }
  if (!done) return;
  if (OWN !== PLAYER) { const ai = AIOF(state); if (u.st === 'home' && ai) ai.idle++; state.units.delete(u.id); return; }
  if (u.st === 'arrive') state.pop.idle++;
  state.eco.homing.delete(u.id);
  state.units.delete(u.id);
}

// ---------------------------------------------------------------- hiring / bookkeeping
export function spawnPoint(state, b) {
  const cf = state.campfire;
  if (cf) { // workers set out from the campfire, from a spot on the ring around it
    const a = rand(state) * Math.PI * 2;
    return [cf.x + 0.5 + cos(a) * 0.9, cf.y + 0.5 + sin(a) * 0.9];
  }
  const k = keepOf(state); if (!k) return null;
  const tx = b ? b.x + b.w / 2 : k.x + k.w / 2, ty = b ? b.y + b.h / 2 : k.y + k.h + 2;
  let best = null, bd = 1e9;
  for (let y = k.y - 1; y <= k.y + k.h; y++) for (let x = k.x - 1; x <= k.x + k.w; x++) {
    if (x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) continue;
    if (!tileCost(state, x, y, PLAYER)) continue;
    const d = hypot(x + 0.5 - tx, y + 0.5 - ty);
    if (d < bd) { bd = d; best = [x + 0.5, y + 0.5]; }
  }
  return best || [k.x + k.w / 2, k.y + k.h / 2];
}
// the walkable tile at the keep's front, nearest the campfire: where people come out of the castle
export function keepDoor(state) {
  const k = keepOf(state); if (!k) return null;
  const cf = OWN === PLAYER ? state.campfire : null, tx = cf ? cf.x + 0.5 : k.x + k.w / 2, ty = cf ? cf.y + 0.5 : k.y + k.h + 2;
  let best = null, bd = 1e9;
  for (let y = k.y - 1; y <= k.y + k.h; y++) for (let x = k.x - 1; x <= k.x + k.w; x++) {
    if (x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) continue;
    if (!tileCost(state, x, y, OWN)) continue;
    const d = hypot(x + 0.5 - tx, y + 0.5 - ty);
    if (d < bd) { bd = d; best = [x + 0.5, y + 0.5]; }
  }
  if (best) { // start right at the facade, so they visibly step out of the gate
    const kx = k.x + k.w / 2, ky = k.y + k.h / 2, dx = kx - best[0], dy = ky - best[1], l = hypot(dx, dy) || 1;
    best = [best[0] + dx / l * 0.42, best[1] + dy / l * 0.42];
  }
  return best;
}
function hire(state, b) {
  const p = spawnPoint(state, b); if (!p) return;
  const u = spawnUnit(state, 'peasant', PLAYER, p[0], p[1], { job: b.id, st: 'start', t: 0, load: 0, wait: 0, arrived: false, tgt: 0, fails: 0 });
  b.worker = u.id; state.pop.idle--;
}
// The rival lord's people: a pool of idle peasants (state.ai.idle) that grows toward his housing, one newcomer at a time.
// Each empty enemy workplace takes one; they step out of the red keep and walk to work. Killed workers are lost.
const AI_ARRIVE = 4;                 // seconds between newcomers at prod 1 (a popular player gets one every 3-4 s)
function aiStaffing(state, dt) {
  const ai = AIOF(state); if (!ai || ai.dead || !state.buildings.has(state.keepId[OWN])) return;
  if (!(ai.idle >= 0)) ai.idle = ai.peasants0 || 4;
  let beds = 0, workers = 0;
  for (const b of state.buildings.values()) {
    if (b.owner !== OWN) continue;
    const def = BUILDINGS[b.type];
    if (def.housing) beds += housing(b);
    if (!def.workers) continue;
    if (b.worker && !state.units.has(b.worker)) { b.worker = null; ai.killed = (ai.killed || 0) + 1; }
    if (b.worker) { workers++; continue; }
    if (ai.idle >= 1) {
      const p = keepDoor(state); if (!p) continue;
      const u = spawnUnit(state, 'peasant', OWN, p[0], p[1], { job: b.id, st: 'start', t: 0, load: 0, wait: 0, arrived: false, tgt: 0, fails: 0 });
      b.worker = u.id; ai.idle--; workers++;
    }
  }
  ai.workers = workers; ai.housing = beds;
  ai.immT = (ai.immT || 0) + dt * (ai.prod || 1);
  if (ai.immT >= AI_ARRIVE) { ai.immT = 0; if (workers + ai.idle < beds) ai.idle++; }
}

function layOff(state, u) { // building gone: back to the idle pool at once; the figure walks home and disappears
  u.inside = 0; u.entering = false; u.floorH = 0; u.cart = 0;
  if (OWN !== PLAYER) { u.job = 0; u.carrying = null; u.load = 0; u.wait = 0; setSt(u, 'home'); return; } // counted back in when he reaches the keep
  u.job = 0; u.carrying = null; u.load = 0; u.wait = 0; setSt(u, 'home');
  state.pop.idle++; state.eco.homing.add(u.id);
}

function recount(state) {
  let max = 0, workers = 0;
  for (const b of state.buildings.values()) {
    if (b.owner !== PLAYER) continue;
    const def = BUILDINGS[b.type];
    if (def.housing) max += housing(b);
    if (def.workers && b.worker && state.units.has(b.worker)) workers++;
  }
  state.pop.max = max; state.eco.workers = workers; state.pop.workers = workers;
}

function staffing(state) {
  const eco = state.eco, pop = state.pop;
  // people who were walking home and got killed are lost
  if (eco.homing.size) for (const id of eco.homing) if (!state.units.has(id)) { eco.homing.delete(id); if (pop.idle > 0) pop.idle--; }
  let vacant = 0, lost = 0; const safe = campSafe(state); // raiders at the campfire: nobody sets out, everyone shelters in the keep
  for (let pass = 0; pass < 2; pass++) { // food producers get first pick of the idle pool
    for (const b of state.buildings.values()) {
      if (b.owner !== PLAYER) continue;
      const def = BUILDINGS[b.type];
      if (!def.workers || (def.cat === 'food') !== (pass === 0)) continue;
      if (b.worker && !state.units.has(b.worker)) { b.worker = null; lost++; b.hireAt = state.time + 8; }
      if (b.worker || !safe || (b.hireAt || 0) > state.time) continue;
      if (pop.idle < 1) { vacant++; continue; }
      if (enemyNear(state, b.x + b.w / 2, b.y + b.h / 2, SAFE_DIST)) { b.hireAt = state.time + 2; continue; } // not while raiders stand at the workplace
      hire(state, b);
    }
  }
  if (lost) advise(state, 'killed', lost > 1 ? 'Workers have been killed!' : 'A worker has been killed!', 'bad', 15);
  if (!safe && pop.idle >= 1) advise(state, 'shelter', 'Raiders at the campfire! Your people shelter in the keep and wait for your soldiers.', 'bad', 40);
  if (vacant) advise(state, 'vacant', `${vacant} workplace${vacant > 1 ? 's stand' : ' stands'} empty. You need more people.`, 'warn', 60);
  eco.vacant = vacant;
}

// ---------------------------------------------------------------- food / popularity
function foodPlan(state, n) {
  const pop = state.pop, r = clamp(pop.rations | 0, 0, 3);
  const need = n * ECO.rationFood[r] + state.eco.foodCarry, want = Math.floor(need + 1e-9);
  const have = FOODS.map((f) => Math.max(0, Math.floor(state.res[f] || 0)));
  const eat = Math.min(want, have.reduce((a, b) => a + b, 0));
  // spread the meal over every food in store, one portion at a time from the fullest pile
  const take = FOODS.map(() => 0); let left = eat;
  while (left > 0) { // equal shares; a pile too small for its share is emptied and the rest is shared again
    const open = FOODS.map((f, i) => i).filter((i) => have[i] > take[i]); if (!open.length) break;
    const share = Math.max(1, Math.floor(left / open.length));
    for (const i of open) { if (left <= 0) break; const n = Math.min(share, have[i] - take[i], left); take[i] += n; left -= n; }
  }
  const eats = {}; FOODS.forEach((f, i) => { eats[f] = take[i]; });
  const kinds = take.filter((v) => v > 0).length;
  return { r, need, want, eat, eats, kinds, eb: eats.bread || 0, ed: eats.dates || 0, ratio: want > 0 ? eat / want : 1 };
}
function faithful(state, owner) { // how many people the chapels and the cathedral have room for
  let chapels = 0, cath = 0; for (const b of state.buildings.values()) if (b.owner === owner) { if (b.type === 'chapel') chapels++; else if (b.type === 'cathedral') cath++; }
  return { cath, served: chapels * ECO.chapelServes + cath * ECO.cathedralServes };
}
// What reaches the homes this month (homes.js). Asked before the meal is eaten and the tea poured.
function provisions(state, n, plan) {
  const { res } = state, stocked = FOODS.filter(k => plan.eats[k] > 0 || res[k] >= 1).length;
  return { rations: n > 0 && plan.r >= 2 && plan.ratio >= 1, variety: stocked > 1,
    bread: (res.bread || 0) / Math.max(1, plan.want * .25), tea: teaService(state, n, false).cover, faith: faithful(state, PLAYER).served / Math.max(1, n),
    spice: (res.spice || 0) / SPICE.home / Math.max(1, houses(state, PLAYER)) };
}
const houses = (state, owner) => { let n = 0; for (const b of state.buildings.values()) if (b.owner === owner && b.type === 'hovel') n++; return n; };
// A rival's stores hold food of every kind together: what his farms, ovens and tea houses are tells the rest.
function rivalProvisions(state, ai) {
  const kinds = new Set(), n = Math.max(1, (ai.idle || 0) + (ai.workers || 0)); let tea = 0, bread = 0, spice = state.mission ? 1e3 : 0; // a rival of the campaign has no Animal Trainer
  for (const b of state.buildings.values()) if (b.owner === ai.owner) {
    if (FARMS_OF[b.type]) kinds.add(FARMS_OF[b.type]);
    if (b.type === 'chaikhana') tea += ECO.chaikhana.serves; else if (b.type === 'bakery') bread += 60; else if (b.type === 'camelyard') spice += SPICE.serves;
  }
  return { rations: !ai.starving && ai.res.food >= 1, variety: kinds.size > 1, bread: bread / n, tea: tea / n, faith: faithful(state, ai.owner).served / n, spice: spice / n };
}
const FARMS_OF = { datefarm: 'dates', goatfarm: 'cheese', fishinghut: 'fish', wheatfarm: 'bread' };
function factors(state, n, plan) {
  const pop = state.pop, list = [];
  const r = plan.r, full = ECO.rationPop[r];
  const food = plan.ratio >= 1 ? full : Math.min(ECO.hungerMin, Math.round(ECO.hungerPop * (1 - plan.ratio) + full * plan.ratio));
  list.push({ label: plan.ratio < 1 ? (plan.eat > 0 ? 'Food (running short)' : 'Food (none left)') : `Food (${ECO.rationLabel[r]})`, value: food });
  list.push({ label: plan.kinds > 1 ? `Food variety (${plan.kinds} kinds)` : 'Food variety', value: Math.max(0, plan.kinds - 1) * ECO.varietyPop });
  const tax = clamp(pop.tax | 0, -2, 3);
  list.push({ label: pop.levies ? 'Taxes by occupation' : `Tax (${ECO.taxLabel[tax]})`, value: pop.levies ? taxes(state, ECO).mood : ECO.taxPop[tax] });
  const city = state.eco.society;
  if (city && (city.quality >= 65 || city.health < 36)) list.push({ label: 'Living conditions', value: city.health < 36 ? -2 : 1 });
  list.push({ label: n > pop.max ? 'Housing (overcrowded)' : 'Housing', value: n > pop.max ? ECO.crowdPop : 0 });
  const { served, cath } = faithful(state, PLAYER);
  list.push({ label: 'Faith', value: served ? Math.max(1, Math.round(ECO.faithPop * Math.min(1, served / Math.max(1, n)))) : 0 });
  if (cath) list.push({ label: 'Cathedral feasts', value: ECO.cathedralPop });
  let wells = 0, baths = 0; for (const b of state.buildings.values()) if (b.owner === PLAYER) { if (b.type === 'well') wells++; else if (b.type === 'bathhouse' && bathOpen(state, b)) baths++; }
  const water = waterFor(state);
  if (water && water.domestic < .65 && n > 8) list.push({ label: 'Water shortage', value: water.domestic < .35 ? -4 : -2 });
  else if (wells || water?.reserves) list.push({ label: 'Fresh water', value: !water || water.domestic >= .95 ? ECO.waterPop : 1 });
  if (baths) { const paid = Math.min(baths, Math.floor((state.res.gold || 0) / BUILDINGS.bathhouse.upkeep)); list.push({ label: paid < baths ? 'Bathhouses (unpaid)' : 'Bathhouses', value: Math.min(ECO.bathMax, paid * ECO.bathPop) }); }
  if (state.joy) list.push({ label: state.joy > 0 ? 'Gardens' : 'Dungeons (fear)', value: state.joy * FEAR.pop });
  if(readySite(state,PLAYER,'mausoleum'))list.push({label:'Samanid Mausoleum',value:4});
  const tea = teaService(state, n, false);
  if (tea.houses) list.push({ label: tea.served ? `Tea (${Math.round(tea.cover * 100)}% served)` : 'Tea (none to serve)', value: tea.value });
  let stables = false; for (const b of state.buildings.values()) if (b.owner === PLAYER && b.type === 'stables') { stables = true; break; }
  if (stables) list.push({ label: 'Royal Stables', value: ECO.stablesPop });
  if (hasBuilding(state, 'shahizinda')) list.push({ label: 'Shah-i-Zinda pilgrims', value: ECO.shrinePop });
  if (hasBuilding(state, 'kalyan')) list.push({ label: 'Kalyan Minaret', value: ECO.minaretPop });
  if (hasBuilding(state, 'madrasa')) list.push({ label: 'Madrasa scholars', value: ECO.madrasaPop });
  if (hasBuilding(state, 'university')) list.push({ label: 'University scholars', value: ECO.universityPop });
  let total = 0; for (const f of list) total += f.value;
  return { list, total };
}

// gold a month at the present tax: working people pay, the idle do not; gifts go to everyone
export function taxIncome(state) { return taxes(state, ECO).gold; }
// what weighs most on the people's mood right now, in words: 'average taxes (-3), not enough food (-5)'
function grievances(list) {
  const bad = list.filter((f) => f.value < 0).sort((a, b) => a.value - b.value).slice(0, 2);
  return bad.map((f) => `${(/^Tax \((.*)\)$/.exec(f.label) || [0, /^Food/.test(f.label) ? 'not enough food' : /^Housing/.test(f.label) ? 'too few hovels' : f.label.toLowerCase()])[1]} (${f.value})`).join(' and ');
}
// felled palms grow back where nothing was built meanwhile
function regrowPalms(state) {
  if (!state.palms && state.eco.palms) state.palms = state.eco.palms; // an older save
  const q = state.palms; if (!q || !q.length) return;
  const { terrain, trees, occ } = state.map; let n = 0;
  for (let k = q.length - 1; k >= 0; k--) {
    const [i, t] = q[k]; if (state.time < t) continue;
    if (terrain[i] === TERRAIN.SAND && occ[i]) { q[k][1] = state.time + 60; continue; }
    q.splice(k, 1); if (terrain[i] !== TERRAIN.SAND) continue;
    terrain[i] = TERRAIN.PALM; trees[i] = 24; n++;
  }
  if (n) { state.mapVersion++; state.navVersion++; }
}

function monthly(state) {
  if (PLAYER === humansOf(state)[0]) greenDesert(state); // the sand along watered canals turns green (once, however many play)
  const eco = state.eco, pop = state.pop, res = state.res, n = population(state);
  const plan = foodPlan(state, n);
  const homes = eco.homes = settleHomes(state, PLAYER, provisions(state, n, plan));
  const report = census(state, PLAYER, plan), f = factors(state, n, plan);
  // eat
  for (const k in plan.eats) res[k] -= plan.eats[k];
  { const used = spiceUse(state, PLAYER, SPICE.home); if (used) res.spice = Math.max(0, res.spice - used); }
  teaService(state, n, true); // the chaikhanas pour this month's tea
  // bathhouse upkeep
  let baths = 0; for (const b of state.buildings.values()) if (b.owner === PLAYER && b.type === 'bathhouse' && bathOpen(state, b)) baths++;
  if (baths) res.gold = Math.max(0, res.gold - Math.min(baths, Math.floor(res.gold / BUILDINGS.bathhouse.upkeep)) * BUILDINGS.bathhouse.upkeep);
  if (hasBuilding(state, 'shahizinda')) res.gold += ECO.shrineGold; // pilgrims' offerings
  if (hasBuilding(state, 'madrasa')) res.gold += ECO.madrasaGold; // the madrasa's endowment (waqf)
  if (hasBuilding(state, 'bazaar') && (eco.caravanM = (eco.caravanM || 0) + 1) % BAZAAR_TRADE.caravanEvery === 0) caravan(state); // the Trading Domes: a caravan each season buys your surplus
  eco.foodCarry = plan.ratio < 1 ? 0 : plan.need - plan.want;
  eco.fed = plan.ratio; // newcomers stay away from a hungry town (migration)
  eco.starveM = plan.r > 0 && plan.ratio < ECO.starveAt ? (eco.starveM || 0) + 1 : 0;
  if (eco.starveM >= 2 && n > 0) { // a second month with empty bowls: people walk away into the desert, the idle first
    const go = Math.max(1, Math.ceil(n * ECO.starveShare)); for (let k = 0; k < go; k++) leaveTown(state);
    pushMsg(state, `${go} ${go === 1 ? 'person has' : 'people have'} left the town, starving. Your people need food!`, 'bad');
  }
  for (const [text, kind] of homeNews(homes)) pushMsg(state, text, kind);
  if (homes.fallen) { recount(state); for (let k = HOME.beds * homes.fallen; k > 0 && n - HOME.beds * homes.fallen + k > pop.max; k--) leaveTown(state); } // those who no longer find a bed move on
  if (homes.slipping) advise(state, 'homes', `${homes.slipping === 1 ? 'A home lacks' : homes.slipping + ' homes lack'} what ${homes.slipping === 1 ? 'it was' : 'they were'} built on and will fall a level if that lasts. Select one to see what is missing.`, 'warn', 55);
  // tax
  const tax = clamp(pop.tax | 0, -2, 3);
  let gold = taxIncome(state);
  if (gold < 0 && res.gold < -gold) { // cannot afford the gifts
    const previous = pop.levies ? taxes(state, ECO).mood : ECO.taxPop[tax];
    gold = 0; setTax(state, 0); f.total += ECO.taxPop[0] - previous;
    pushMsg(state, 'The treasury is empty - gifts to the people have stopped.', 'warn');
  }
  res.gold += gold;
  pop.popularity = clamp(pop.popularity + f.total, 0, 100);
  const spoiled = spoil(state);
  state.month++;
  finishMarketMonth(state);
  eco.lastMonth = { season: season(state), spoiled, diet: report.diet, month: state.month, pop: n, ate: plan.eat, gold, delta: f.total, produced: eco.produced };
  eco.produced = {};
  emit(state, { type: 'month' });
  // advisor
  const left = FOODS.reduce((a, k) => a + (res[k] || 0), 0), perMonth = n * ECO.rationFood[plan.r];
  { const t = teaService(state, n, false); if (t.dry) advise(state, 'teadry', t.dry > 1 ? `${t.dry} chaikhanas have no tea left to pour.` : 'A chaikhana has no tea left to pour.', 'warn', 55); }
  if (plan.ratio < 1) advise(state, 'starve', left <= 0 && plan.eat === 0 ? 'The granary is empty! Your people are starving.' : 'There was not enough food for everyone this month.', 'bad', 0);
  else if (perMonth > 0 && left < perMonth * 1.5) advise(state, 'foodlow', 'Food stocks are running low, my lord.', 'warn', 55);
  if (pop.popularity < ECO.immigrateAt) { const why = grievances(f.list); advise(state, 'unpop', n > 0 ? `The people are unhappy and are leaving the castle${why ? `. What troubles them: ${why}` : ''}.` : 'Nobody wants to live here. Raise your popularity.', 'bad', 55); }
  else if (f.total < 0 && pop.popularity + f.total * 4 < ECO.immigrateAt) { const why = grievances(f.list); if (why) advise(state, 'mood', `The mood is turning, my lord: ${why}. Below 50 your people will start to leave.`, 'warn', 70); }
  else if (n >= pop.max) advise(state, 'housing', 'There is no room for newcomers. Build more hovels.', 'info', 75);
  if (gold > 0 && state.month % 3 === 0) advise(state, 'taxin', `Tax collected: ${gold} gold this month.`, 'info', 0);
}

// ---------------------------------------------------------------- migration
function migration(state, dt) {
  const eco = state.eco, pop = state.pop, p = pop.popularity, n = population(state);
  if (p >= ECO.immigrateAt) {
    eco.emiT = 0;
    if (eco.fed !== undefined && eco.fed < ECO.hungerStop) { eco.immT = 0; return; } // word of the hunger travels: nobody new comes
    if (!campSafe(state)) return; // newcomers wait until the square is clear
    if (n + eco.arriving >= pop.max) { eco.immT = Math.min(eco.immT, 1); return; }
    eco.immT += dt * (.83 + (eco.society?.quality ?? 45) * .0038) * (.77 + .23 * (waterFor(state)?.domestic ?? 1));
    const every = (ECO.immSlow + (ECO.immFast - ECO.immSlow) * (p - 50) / 50) / (hasBuilding(state, 'shahizinda') ? MONUMENTS.shahizinda.immigrate : 1); // pilgrims settle
    if (eco.immT < every) return;
    eco.immT = 0;
    const e = keepDoor(state); // newcomers step out of the keep's gate and walk to the campfire
    if (e) { spawnUnit(state, 'peasant', PLAYER, e[0], e[1], { job: 0, st: 'arrive', t: 0, load: 0, wait: 0, arrived: false, tgt: 0, fails: 0 }); eco.arriving++; }
    else pop.idle++; // sealed in: newcomers are let in through the walls
  } else {
    eco.immT = 0;
    if (n <= 0) return;
    eco.emiT += dt;
    const every = ECO.emiFast + (ECO.emiSlow - ECO.emiFast) * p / 50;
    if (eco.emiT < every) return;
    eco.emiT = 0;
    leaveTown(state);
  }
}
function leaveTown(state) { // one person goes: an idle one, else a worker walks out
  if (state.pop.idle >= 1) { state.pop.idle--; return; }
  for (const b of state.buildings.values()) {
    if (b.owner !== PLAYER || !b.worker || !BUILDINGS[b.type].workers) continue;
    state.units.delete(b.worker); b.worker = null; break;
  }
}

// ---------------------------------------------------------------- main step
export function stepEconomy(state, dt) {
  if (!state.eco || !state.eco.homing) initEconomy(state);
  const H = humansOf(state).filter((o) => !state.humans || alive(state, o)); // online, a fallen player has no town left to run
  stepDevelopment(state, dt);
  state.irrT = (state.irrT || 0) - dt;
  state.flowTime = (state.flowTime || 0) + dt;
  if (state.irrT < 1e-8) {
    state.irrT = 1; updateIrrigation(state); updateWater(state, state.flowTime); updateWagons(state); updateHeaps(state);
    state.flowTime = 0; regrowPalms(state);
  }
  for (const o of H) asHuman(state, o, () => { if (!(state.pop.idle >= 0)) state.pop.idle = 0; OWN = PLAYER; staffing(state); muster(state, OWN); });
  if (state.ais) for (const ai of state.ais) if (ai) {
    OWN = ai.owner; aiStaffing(state, dt); muster(state, OWN);
    if ((ai.censusAt || 0) <= state.time) { ai.homes = settleHomes(state, ai.owner, rivalProvisions(state, ai)); census(state, ai.owner); ai.censusAt = state.time + MONTH_SECONDS; }
  }

  const arriving = {};
  for (const u of state.units.values()) {
    if (u.kind !== 'peasant') continue;
    if (u.owner !== PLAYER && isHuman(state, u.owner)) asHuman(state, u.owner, () => stepPeasant(state, u, dt, arriving)); else stepPeasant(state, u, dt, arriving);
  }
  for (const b of state.buildings.values()) if (b.type === 'camelyard' && b.camels) {
    if (b.owner !== PLAYER && isHuman(state, b.owner)) asHuman(state, b.owner, () => stepYard(state, b, dt)); else stepYard(state, b, dt);
  }
  if (state.craft) for (const o of H) if (state.craft[o]?.train) asHuman(state, o, () => { OWN = PLAYER; stepTrain(state, state.craft[o], dt); });
  growFields(state, dt);
  for (const o of H) asHuman(state, o, () => stepTown(state, dt, arriving[o] || 0));
  OWN = PLAYER;
}
function stepPeasant(state, u, dt, arriving) {
    OWN = u.owner;
    if (u.st === 'arrive') arriving[OWN] = (arriving[OWN] || 0) + 1;
    if (u.led) { const b = state.buildings.get(u.job); if (b?.worker === u.id) stepLed(state, u, dt); else { delete u.led; layOff(state, u); } return; }
    if (u.wait > 0) { u.wait -= dt; u.anim = 'idle'; return; }
    if (u.aid) { stepAid(state, u, dt); return; }
    if (u.st === 'home' || u.st === 'arrive') { stepWalker(state, u, dt); return; }
    const b = u.job ? state.buildings.get(u.job) : null;
    if (b && b.worker === u.id && fleeCheck(state, u, b, dt)) return;
    if (u.st === 'douse') {
      if (u.job && b?.worker !== u.id) { u.job = 0; delete u.duty; if (OWN === PLAYER) { state.pop.idle++; state.eco.homing.add(u.id); } } // his workplace is lost: he fights on as one of the idle
      stepBucket(state, OWN, u, dt); return;
    }
    if (!b || b.worker !== u.id) { layOff(state, u); return; }
    if (GATHER.has(b.type)) stepGatherer(state, u, b, dt); else if (b.type === 'chaikhana') stepChaikhana(state, u, b, dt); else if (b.type === 'camelyard') stepTrainer(state, u, b, dt); else stepProcessor(state, u, b, dt);
}
function stepTown(state, dt, arriving) { // one player's household: people, popularity, the month's accounts
  const eco = state.eco; OWN = PLAYER;
  eco.arriving = arriving;
  recount(state);
  migration(state, dt);

  eco.monthT += dt;
  if (eco.monthT >= MONTH_SECONDS) { eco.monthT -= MONTH_SECONDS; monthly(state); }
  state.pop.total = population(state);
}
