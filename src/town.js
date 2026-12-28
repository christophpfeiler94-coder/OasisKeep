// Neighbourhood development, crops, market demand and the household ledger.
// The renderer reads these reports. Only fixed simulation steps change them.
import { BUILDINGS, FOODS, MONTH_SECONDS, PLAYER, PRICES, RESEARCH, STORES, TOWERS, KEEP2 } from './defs.js';
import { canAfford, emit, isHuman, pay, purseOf, pushMsg, rlvl } from './core.js';
import { housing, WATER_NEED } from './water.js';
import { seasons } from './mods.js';
import { isHome, rents } from './homes.js';
import { asksMarble, lacksMarble, NO_MARBLE } from './marble.js';
import { roomy, secondPlot, plotReason, claimSecondPlot } from './keep-plot.js';

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const seasonIndex = s => (Math.max(0,seasons.indexOf(s.mod?.season))+Math.floor((s.time + 1e-8) / (3 * MONTH_SECONDS))) % 4;
export const season = s => SEASONS[seasonIndex(s)];
const CLIMATE = {
  wheatfarm: [1.08, .90, 1.27, .73], datefarm: [1, 1.25, 1.13, .78],
  teafarm: [1.23, .95, 1.08, .83], goatfarm: [1.11, .96, 1, .94], fishinghut: [.96, 1.06, 1.03, .91],
};
const bound = (x, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, x));
const round = x => Math.round(bound(x));
const city = (state, owner) => isHuman(state, owner) ? purseOf(state, owner)?.eco : state.ais?.[owner];
export const societyOf = (state, owner = PLAYER) => city(state, owner)?.society;
export const stageOf = b => b.ark ? 3 : b.stage || 1;
export const canDevelop = b => !!b && !isHome(b) && b.w >= 2 && b.h >= 2 && b.type !== 'trebuchet' && !b.ark;
export function climate(state, b) {
  const ratio = CLIMATE[b.type]?.[seasonIndex(state)] || 1;
  return ratio >= 1 ? ratio : ratio + (1 - ratio) * .35 * rlvl(state, b.owner, 'rotation');
}
export function localProduction(state, b) {
  const people = societyOf(state, b.owner);
  const labour = people ? .90 + people.health * .0014 + people.education * .0009 : 1;
  const water = WATER_NEED[b.type] && b.pressure != null ? .89 + .0021 * b.pressure : 1;
  const stage = 1 + .18 * (stageOf(b) - 1);
  return labour * climate(state, b) * stage * water * (b.road ? 1.08 : 1) * (state.mod?.production?.[b.type]??1);
}

export const LEVELS = ['Foundation', 'Established', 'Prosperous'];
export function developmentInfo(state, b, owner = PLAYER) {
  if (isHome(b)) return { ok: false, reason: 'A home rises by itself once its needs are met.' };
  if (!canDevelop(b) || b.owner !== owner) return { ok: false, reason: 'Choose a building in your town.' };
  if(b.works<1)return {ok:false,reason:'Finish the monument first.'};
  const n = stageOf(b);
  if (n === 3 || b.type === 'keep' && n === 2) return { ok: false, complete: true, reason: b.type === 'keep' ? 'The next step is the Ark Citadel.' : 'Fully developed.' };
  const def = BUILDINGS[b.type], cells = b.cells || 1, size = n * (b.w + b.h) / (cells > 1 ? (b.w + b.h) / 4 : 1); // a joined yard: the price of all its stockpiles
  const cost = { wood: Math.ceil(size * 1.5) * cells, stone: size * cells, ...n === 2 && asksMarble(state, owner) && { marble: size / 2 * cells }, gold: 6 * size * cells };
  const benefit = b.type === 'keep' && roomy(state) ? `A larger keep on ${KEEP2.size}x${KEEP2.size} tiles` : def.workers ? '18% faster work' : STORES[b.type]
    ? '25% more storage' : TOWERS[b.type] ? 'Improved archer cover' : b.type === 'reservoir' ? '25% more water storage' :
    b.type === 'observatory' || b.type === 'university' ? '10% faster studies' : 'Improved neighbourhood wealth';
  const info = { level: n + 1, cost, seconds: 6 + size * .9 * Math.sqrt(cells), benefit, ok: false };
  if (b.development) info.reason = 'Work in progress';
  else if (b.fire || b.hp < b.maxHp * .75 || b.mend) info.reason = 'Repair damage first.';
  else if (n === 2 && !b.road && !rlvl(state, owner, 'masonry')) info.reason = 'Connect a paved road or study Fortification I.';
  else if (isHuman(state, owner) && !canAfford(state, cost)) { info.reason = lacksMarble(state.res, cost) ? NO_MARBLE : 'Not enough resources.'; info.short = true; }
  else if (b.type === 'keep' && roomy(state)) { const plot = secondPlot(state, b); if (plot.blockers) info.reason = plotReason(plot); else info.ok = true; }
  else info.ok = true;
  return info;
}

// Several buildings at once: which of them the purse can raise by one level (go), the lowest levels and the cheapest first,
// which are only short of goods (wait), and why the others cannot start. Changes nothing.
export function developmentPlan(state, ids) {
  const plan = { go: [], cost: {}, wait: [], waitCost: {}, busy: 0, done: 0, held: {} }, ready = [], left = { ...state.res };
  for (const id of new Set(ids)) {
    const b = state.buildings.get(id); if (!b || b.owner !== PLAYER || !canDevelop(b)) continue;
    const info = developmentInfo(state, b);
    if (info.ok || info.short) ready.push({ id, level: info.level, cost: info.cost, sum: Object.values(info.cost).reduce((n, v) => n + v, 0) });
    else if (b.development) plan.busy++;
    else if (info.complete && b.type !== 'keep') plan.done++;
    else plan.held[info.reason] = (plan.held[info.reason] || 0) + 1;
  }
  ready.sort((a, b) => a.level - b.level || a.sum - b.sum || a.id - b.id);
  for (const { id, cost } of ready) {
    const can = Object.keys(cost).every(k => (left[k] || 0) >= cost[k]), sum = can ? plan.cost : plan.waitCost;
    (can ? plan.go : plan.wait).push(id);
    for (const k in cost) { sum[k] = (sum[k] || 0) + cost[k]; if (can) left[k] -= cost[k]; }
  }
  return plan;
}

export function develop(state, b, owner = PLAYER) {
  const info = developmentInfo(state, b, owner);
  if (!info.ok) return info;
  if (isHuman(state, owner)) { if (!pay(state, info.cost)) return { ok: false, reason: 'Not enough resources.' }; }
  else {
    const res = state.ais[owner].res;
    for (const k in info.cost) if (!(res[k] >= info.cost[k])) return { ok: false };
    for (const k in info.cost) res[k] -= info.cost[k];
  }
  b.development = { work: 0, seconds: info.seconds, next: info.level };
  (state.developing ||= new Set()).add(b.id);
  emit(state, { type: 'build', owner, id: b.id, x: b.x + b.w / 2, y: b.y + b.h / 2 });
  return { ok: true };
}

export function stepDevelopment(state, dt) {
  if (!state.developing?.size) return;
  for (const id of state.developing) {
    const b = state.buildings.get(id), job = b?.development;
    if (!job || b.ark) { state.developing.delete(id); if (b) delete b.development; continue; }
    if (b.fire || b.hp < .5 * b.maxHp) continue;
    job.work += dt;
    if (job.work + 1e-8 < job.seconds) continue;
    job.work = job.seconds;
    if (b.type === 'keep' && !claimSecondPlot(state, b, job)) continue;
    if (job.widen) { state.developing.delete(id); delete b.development; continue; } // it had its level already
    b.stage = job.next;
    const gain = Math.round(BUILDINGS[b.type].hp * .15) * (b.cells || 1);
    b.maxHp += gain; b.hp += gain;
    state.developing.delete(id); delete b.development;
    emit(state, { type: 'developed', id, owner: b.owner, x: b.x + b.w / 2, y: b.y + b.h / 2 });
    if (b.owner === PLAYER && !isHome(b)) pushMsg(state, BUILDINGS[b.type].label + ' reached level ' + b.stage + '.', 'good');
  }
}

// Resident occupations are taken from the jobs actually filled at payday.
export const CLASSES = { growers: 'Farmers & fishers', labourers: 'Labourers', artisans: 'Artisans' };
const occupation = b => CLIMATE[b.type] ? 'growers' : ['woodcutter', 'quarry', 'ironmine', 'marblequarry', 'saltpan'].includes(b.type) ? 'labourers' : 'artisans';
export function setLevy(state, group, level) {
  if (typeof group !== 'string' || !Object.hasOwn(CLASSES, group) || !Number.isInteger(level) || level < -2 || level > 3) return { ok: false, reason: 'Invalid tax rate.' };
  (state.pop.levies ||= {})[group] = level;
  return { ok: true };
}
export function taxes(state, eco) {
  const { tax, levies, idle } = state.pop;
  const counts = { growers: 0, labourers: 0, artisans: 0 };
  for (const b of state.buildings.values()) {
    if (b.owner === PLAYER && b.worker && state.units.has(b.worker)) counts[occupation(b)]++;
  }
  let gold = tax < 0 ? idle * eco.taxGold[tax] : 0, mood = idle * eco.taxPop[tax], people = idle;
  for (const group in counts) {
    const rate = levies?.[group] ?? tax, count = counts[group];
    gold += count * eco.taxGold[rate];
    mood += count * eco.taxPop[rate]; people += count;
  }
  if (tax > 0) gold += rents(state, PLAYER) * eco.taxGold[tax] * Math.min(1, people / Math.max(1, state.pop.max || people)); // finer homes pay more, empty ones nothing
  return { counts, gold: Math.round(gold), mood: people ? Math.round(mood / people) : eco.taxPop[tax] };
}

const DECAY = { fish: .075, bread: .028, cheese: .042, dates: .012 };
export function spoil(state) {
  const loss = {}, carry = state.eco.spoilCarry ||= {};
  const heat = state.snowUntil>state.time ? .4 : [1, 1.6, .9, .55][seasonIndex(state)];
  let storage = 0;
  for (const b of state.buildings.values()) if (b.owner === PLAYER && b.type === 'granary') storage = Math.max(storage, stageOf(b));
  const rate = heat * (storage ? 1 - .16 * (storage - 1) : 1.45) * (1 - .27 * rlvl(state, PLAYER, 'vaults'));
  for (const k of FOODS) {
    const qty = Math.max(0, Math.floor(state.res[k] || 0));
    const decay = qty * rate * DECAY[k] * (state.mod?.spoilage??1) + (carry[k] || 0);
    const lost = Math.min(qty, Math.floor(decay));
    carry[k] = qty > lost ? decay - lost : 0;
    if (lost > 0) { state.res[k] -= lost; loss[k] = lost; }
  }
  return loss;
}

const gap = (a, b) => Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
export function census(state, owner, plan) {
  const data = city(state, owner); if (!data) return;
  const homes = [], sites = [], human = isHuman(state, owner), wallet = human ? purseOf(state, owner) : data;
  for (const b of state.buildings.values()) if (b.owner === owner) {
    if (housing(b)) homes.push(b);
    else if (canDevelop(b)) sites.push(b);
  }
  const meals = plan || { kinds: data.starving ? 0 : 2, ratio: data.starving ? 0 : 1, r: 2, eats: {} };
  const diet = round(15 * meals.kinds + 25 * meals.ratio * Math.min(1, meals.r / 2)
    + (meals.eats.fish || meals.eats.cheese ? 8 : 0) + (meals.eats.bread || meals.eats.dates ? 7 : 0));
  const income = Math.min(12, Math.max(0, wallet.res.gold || 0) / 40);
  let beds = 0, health = 0, education = 0, wealth = 0, quality = 0;
  for (const home of homes) {
    let school = 0, commerce = 0, amenity = 0, craft = 0;
    for (const b of sites) {
      const d = gap(home, b);
      if (d > 12) continue;
      const k = stageOf(b);
      if (['university', 'madrasa', 'observatory'].includes(b.type)) school += (d < 7 ? 35 : 22) * k;
      if (b.type === 'market' || b.type === 'bazaar') commerce += 14 * k;
      if (d <= 7 && (b.type === 'garden' || b.type === 'bathhouse' && b.pressure > 15)) amenity += 10 * k;
      if (d <= 6 && (b.worker || k > 1)) craft += k;
    }
    const level = stageOf(home), occupied = housing(home);
    home.health = round(21 + .45 * diet + .23 * (home.pressure || 0) + Math.min(18, amenity) + 4 * (level - 1) + 6 * rlvl(state, owner, 'medicine') - (home.fire ? 30 : 0));
    home.education = round(10 + Math.min(72, school) + 6 * level + (home.road ? 7 : 0));
    home.wealth = round(10 + 10 * level + Math.min(26, commerce) + Math.min(24, craft * 2) + income + (home.road ? 10 + RESEARCH.roads.wealth * rlvl(state, owner, 'roads') : 0));
    home.quality = round((home.health * 2 + home.education + home.wealth) / 4);
    health += home.health * occupied; education += home.education * occupied;
    wealth += home.wealth * occupied; quality += home.quality * occupied; beds += occupied;
  }
  const avg = total => round(total / Math.max(1, beds));
  data.society = { diet, health: avg(health), education: avg(education), wealth: avg(wealth), quality: avg(quality), beds };
  return data.society;
}

// A small, bounded pressure on each good. A caravan brings one cheap import
// and one sought-after export for two months. The city shares no prices with
// a rival's treasury. This also keeps local UI queries side-effect free.
const MERCHANTS = [
  { name: 'Bukhara', offer: 'tea', wants: 'flour', qty: 10 },
  { name: 'Tabriz', offer: 'iron', wants: 'dates', qty: 20 },
  { name: 'Merv', offer: 'wheat', wants: 'bows', qty: 5 },
  { name: 'Herat', offer: 'stone', wants: 'cheese', qty: 15 },
  { name: 'Kashgar', offer: 'wood', wants: 'tea', qty: 10 },
  { name: 'Samarkand', offer: 'dates', wants: 'bread', qty: 20 },
];
export function merchant(s) {
  const turn = Math.floor(s.month / 2), port = MERCHANTS[turn % MERCHANTS.length];
  const gold = Math.round(PRICES[port.wants][1] * (port.qty / 5) * 1.65);
  return { ...port, turn, gold, sold: s.eco.lastDeal === turn };
}
export function commerceRate(s, res) {
  const port = merchant(s);
  const local = s.eco.demand?.[res] || 0;
  let climate = 1;
  if (FOODS.includes(res) || res === 'wheat') climate = [.98, 1.04, .91, 1.13][seasonIndex(s)];
  return climate * (res === port.offer ? .88 : res === port.wants ? 1.13 : 1) * (1 + local);
}
export function recordTrade(s, res, amount) {
  const demand = s.eco.demand ||= {};
  demand[res] = bound((demand[res] || 0) + amount * .0018, -.16, .16);
}
export function finishMarketMonth(s) {
  const entries = s.eco.demand;
  if (entries) for (const key in entries) entries[key] *= .64;
  if (s.month % 2 !== 0) return;
  const market = [...s.buildings.values()].find(b => b.owner === PLAYER && (b.type === 'market' || b.type === 'bazaar'));
  if (!market) return;
  const port = merchant(s);
  emit(s, { type: 'caravan', owner: PLAYER, x: market.x + 1, y: market.y + 1 });
  pushMsg(s, 'A merchant from ' + port.name + ' offers ' + port.gold + ' gold for ' + port.qty + ' ' + port.wants + '.', 'info');
}
export function merchantDeal(s, turn) {
  const offer = merchant(s);
  if (turn !== offer.turn || offer.sold) return { ok: false, reason: 'That offer has ended.' };
  const b = [...s.buildings.values()].find(b => b.owner === PLAYER && (b.type === 'market' || b.type === 'bazaar'));
  if (!b) return { ok: false, reason: 'Build a market first.' };
  if (!(s.res[offer.wants] >= offer.qty)) return { ok: false, reason: 'You need ' + offer.qty + ' ' + offer.wants + '.' };
  s.res[offer.wants] -= offer.qty; s.res.gold += offer.gold;
  s.eco.lastDeal = turn;
  emit(s, { type: 'caravan', x: b.x + b.w / 2, y: b.y + b.h / 2, owner: PLAYER, gold: offer.gold });
  return { ok: true, gold: offer.gold };
}
