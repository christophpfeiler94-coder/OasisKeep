import { trained, threats } from './beasts.js';
import { houseOf } from './civilizations.js';
import { observe, patrol, report, planAttack, worth } from './scouting.js';
import { steward } from './steward.js';
import { stamina, morale } from './tactics.js';
import { defensiveOrder, defensiveSite } from './siege.js';
// The rival lord: builds an economy around the red keep, recruits an army from what it produces,
// and marches when the army is strong enough. Replaces the old timer-driven waves.
//
// His economy is real: every workshop and farm is staffed by one of his own peasants (economy.js runs them with the
// same state machines as yours), who fells palms, quarries, harvests and carries the goods to his stockpile and
// granary. Only taxes are abstract. His soldiers are drafted from his idle peasants, so killing workers and burning
// workshops starves his army. He defends against raids, picks troops that counter yours, and pulls a beaten army back.
import { hypot } from './dmath.js';
import { BUILDINGS, UNITS, SIEGE_COST, SIEGE_CREW, MERC_COST, ENEMY, PLAYER, MAP_W, MAP_H } from './defs.js';
import { canPlace, placeBuilding, pushMsg, emit, rand, inBounds, idx, foe, foesOf, isHuman, humansOf, asHuman } from './core.js';
import { balanced, ruleSet } from './balance.js';
import { declined } from './config.js';
import { enemySpawn, marchArmy, ensureMilReady, orderAttack, orderMove, lordMil, orderBoard, howdahRiders, HOWDAH, moatBetween, stoppedByMoat, sendFillers } from './military.js';
import { moated } from './moats.js';
import { researchInfo, startResearch, arkInfo, upgradeKeep, hasArk, seatOf, studyOf, forged } from './research.js';
import { RESEARCH } from './defs.js';
import { say } from './realm.js';
import { homeLevel, isHome, RENT } from './homes.js';
import { setProduct } from './economy.js';

// ---------- difficulty ----------
// prod: production multiplier · first/step: army size for the first attack and growth per attack · cap: max army
// grace: earliest first attack (s) · patience: attack with 60 % of the target if nothing happened for this long
// recruitCd: seconds between recruits · siegeFrom: attack number from which rams/catapults join · garrison: keep garrison scale
export const DIFFICULTIES = {
  easy: {
    id: 'easy', label: 'Easy', blurb: 'A cautious lord. Slow economy, small armies, the first attack comes late.',
    prod: 0.6, match: 0.5, first: 5, step: 3, cap: 30, grace: 540, patience: 330, recruitCd: 11, siegeFrom: 4, garrison: 0.5, tech: 1, studyMax: 1,
    start: { wood: 40, stone: 20, gold: 50, food: 40, spears: 2, bows: 0 }, peasants: 4, player: { wood: 35, stone: 15, gold: 50, bread: 10 },
  },
  normal: {
    id: 'normal', label: 'Normal', blurb: 'A rival who builds as you do and attacks when ready.',
    prod: 1.0, match: 0.8, first: 8, step: 5, cap: 60, grace: 420, patience: 260, recruitCd: 6.5, siegeFrom: 3, garrison: 1, tech: 2, studyMax: 2,
    start: { wood: 60, stone: 30, gold: 85, food: 60, spears: 4, bows: 2 }, peasants: 6, player: {},
  },
  hard: {
    id: 'hard', label: 'Hard', blurb: 'A warlord. Fast economy, big armies with siege engines, little time to prepare.',
    prod: 1.2, match: 1.1, first: 12, step: 7, cap: 100, grace: 420, patience: 200, recruitCd: 3.8, siegeFrom: 2, garrison: 1.5, tech: 3, studyMax: 3,
    start: { wood: 90, stone: 50, gold: 135, food: 80, spears: 8, bows: 6 }, peasants: 9, player: {},
  },
};
export const DEFAULT_DIFFICULTY = 'normal';
export function getDifficulty(state, ai = state.ai) {
  const D = DIFFICULTIES[(ai && ai.diff) || state.diff] || DIFFICULTIES[DEFAULT_DIFFICULTY];
  return ai && !state.mission && !D.campaign ? withTrait(D, ai.policy || ai.owner) : D;
}
// ---------- the rival lords' characters (skirmish) ----------
// mod: what he changes about his difficulty · w: troops he favours · trader: how often his letters offer goods instead of
// demanding tribute · lines: his own words (realm.js say)
export const TRAITS = {
  1: { title: 'The Conqueror', blurb: 'Brings engines early and attacks weak sections of the wall.', trader: 0.15, w: { swordsman: 1.4, halberdier: 1.2 },
    mod: (D) => ({ siegeFrom: Math.max(1, D.siegeFrom - 1), patience: D.patience * 1.1 }),
    lines: { attack: ['My rams are rolling. I hope your gate is as thick as your head.', 'I have counted the stones in your wall. There are too few.'], beaten: ['You held. I will bring bigger engines.', 'Keep your wall, boy. I only came to measure it.'], hurt: ['You dare scratch my keep?'], paid: ['Wise. Walls cost more than gold.'], refused: ['Then I will collect it from the rubble.'] } },
  2: { title: 'The Merchant Emir', blurb: 'Paves trade routes, buys scarce goods and hires camel knights.', trader: 0.6, w: { archer: 1.4, camelknight: 1.7 },
    mod: (D) => ({ patience: D.patience * 1.25, step: D.step + 1 }),
    lines: { attack: ['Nothing personal. Your oasis is simply worth more than your friendship.', 'I have paid for this war in advance. Do not disappoint me.'], beaten: ['A poor investment. I shall write it off.', 'My accountants will hear about this.'], hurt: ['Careful! Do you know what that tower cost?'], paid: ['A pleasure doing business with you.'], refused: ['You will find my interest rates rather steep.'] } },
  3: { title: 'The Raider', blurb: 'Sends mounted bands to raid exposed food and water supplies.', trader: 0.1, w: { horsearcher: 2.2, spearman: 1.4 },
    mod: (D) => ({ first: Math.max(3, Math.round(D.first * 0.6)), step: Math.max(2, Math.round(D.step * 0.7)), patience: D.patience * 0.6, grace: D.grace * 0.85, siegeFrom: D.siegeFrom + 1 }),
    lines: { attack: ['My riders are thirsty. They hear you have a well.', 'Run to your keep, little lord. We like a chase.'], beaten: ['Ha! We were only after the dates.', 'You fight well for a man with a roof.'], hurt: ['The Jackal bites back!'], paid: ['Good dog. We ride elsewhere, for now.'], refused: ['Then we take it, and the goats too.'] } },
  4: { title: 'The Architect', blurb: 'Raises watchtowers and reinforces fortifications before marching.', trader: .35, w: { archer: 1.7, halberdier: 1.6 },
    mod: D => ({ grace: D.grace*1.14, first: D.first+2, garrison: D.garrison+.25 }),
    lines: { attack: ['I see a flaw in the foundations of your city.'], beaten: ['We shall rebuild.'], hurt: ['Send for the masons!'], paid: ['The price of a new gate.'], refused: ['Let the taller walls prevail.'] } },
  5: { title: 'The Scholar', blurb: 'Studies weapons and agriculture early and fields trained archers.', trader: .5, w: { archer: 1.6, horsearcher: 1.45 },
    mod: D => ({ grace: D.grace*1.06, tech: Math.max(2,D.tech), studyMax: Math.min(3,D.studyMax+1) }),
    lines: { attack: ['Our astronomers have calculated the range.'], beaten: ['A costly lesson. We will study it well.'], hurt: ['Save the library!'], paid: ['You have endowed a school.'], refused: ['Then history will record your answer.'] } },
};
export const traitOf = (ai) => TRAITS[ai?.policy || ai?.owner || 1] || TRAITS[1];
const traitD = new Map(); let traitRules = -1; // the copies hold numbers of one set of rules (balance.js): made anew when a battle under others is stepped
function withTrait(D, owner) { if (traitRules !== ruleSet) { traitD.clear(); traitRules = ruleSet; } const k = D.id + '|' + owner; if (!traitD.has(k)) traitD.set(k, TRAITS[owner] ? { ...D, ...TRAITS[owner].mod(D) } : D); return traitD.get(k); }
// rival lords by owner (campaigns may rename them, and add allies)
export const LORD_NAMES = ['You', 'Lord Varzan', 'Emir Kassim', 'Rashid the Jackal'];
export const lordName = (state, o) => (state.lordNames && state.lordNames[o]) || LORD_NAMES[o] || 'A rival lord';

// ---------- taxes (per building per second at prod 1); everything else is made by his workers ----------
export const MAKE = {
  keep: { out: { gold: 0.55 } },     // taxes
  hovel: { out: { gold: 0.14 } },    // more people taxed
  market: { out: { gold: 0.35 } },   // trade
};
// what his workers make: the same buildings and work times as yours (economy.js ECO), divided by the difficulty's prod
export const WORKED = ['woodcutter', 'quarry', 'ironmine', 'datefarm', 'wheatfarm', 'goatfarm', 'fishinghut', 'fletcher', 'spearmaker', 'blacksmith', 'tannery'];
const UPKEEP = 0.02;                 // food per soldier per second
const HEAD_TAX = 0.05;               // gold per peasant per second (x prod)
const AI_RES = ['wood', 'stone', 'iron', 'food', 'gold', 'bows', 'spears', 'swords'];

// build plan: [type, how many]; worked through in order, re-checked every think so lost buildings get rebuilt
export const PLAN = [
  ['stockpile', 1], ['woodcutter', 1], ['datefarm', 1], ['granary', 1], ['armoury', 1], ['spearmaker', 1], ['woodcutter', 2], ['quarry', 1], ['fletcher', 1],
  ['hovel', 2], ['datefarm', 2], ['market', 1], ['ironmine', 1], ['blacksmith', 1], ['woodcutter', 3], ['hovel', 3], ['well', 1],
  ['siegeworks', 1], ['wheatfarm', 1], ['hovel', 4], ['spearmaker', 2], ['fletcher', 2], ['fishinghut', 1], ['hovel', 5],
  ['datefarm', 3], ['mercpost', 1], ['woodcutter', 4], ['quarry', 2], ['ironmine', 2], ['blacksmith', 2], ['hovel', 7], ['well', 2],
];
// once the town stands, he reaches for learning, horses, a monument and the citadel, as far as his difficulty allows
// (tech 1: observatory · 2: + stables, university, monument · 3: + the Ark Citadel and its war elephants)
export const LATE_PLAN = [['observatory', 1, 1], ['stables', 1, 2], ['university', 1, 2], ['monument', 1, 2], ['ark', 1, 3]];
// each rival lord raises his own monument (the Trading Domes only pay a player who trades, so the lords pick the other three)
export const AI_MONUMENTS = ['kalyan', 'shahizinda', 'madrasa'];
export const monumentFor = (owner) => AI_MONUMENTS[(owner - 1 + AI_MONUMENTS.length) % AI_MONUMENTS.length];
// what his astronomers and scholars study first (he takes the lowest level of the first line he can afford)
const AI_STUDIES_OLD = { observatory: ['armour', 'arrows', 'blades', 'astronomy', 'drill', 'naphtha'], university: ['masonry', 'tools', 'farming', 'medicine', 'hydraulics', 'rotation', 'wagons', 'trade'] };
const AI_STUDIES = { blacksmith: ['armour', 'arrows', 'blades', 'astronomy', 'drill', 'firearrows', 'spearheads', 'shafts', 'buttspikes'], siegeworks: ['naphtha', 'boulders', 'frames', 'winches', 'axles'], observatory: ['farming', 'hydraulics', 'rotation', 'wagons'], university: ['masonry', 'tools', 'medicine', 'trade', 'roads'] };
const ARMS = { blacksmith: 1, fletcher: 1, spearmaker: 1, siegeworks: 1 };
const PRIORITY = {
  1: ['siegeworks'],
  2: ['market','well','hovel','mercpost'],
  3: ['fletcher','stables','well'],
  4: ['well','watchtower','hovel','quarry'],
  5: ['ironmine','market','observatory'],
};
export function buildPlan(ai, campaign=false) {
  if (campaign) return PLAN;
  // Secure basic food, wood, stone and a weapon workshop first.
  const early=PRIORITY[ai.policy]||PRIORITY[1];
  const orders=early.map(type=>[type,type==='hovel'||type==='quarry'?2:1]);
  if (ai.policy===4) orders.push(['watchtower',2]);
  if (ai.policy===5) orders.push(['blacksmith',1],['fletcher',1],['well',1],['hovel',3],['datefarm',2],['woodcutter',3],['university',1]);
  return [...PLAN.slice(0,8),['hovel',1],...orders,...PLAN.slice(8)];
}
// Crossbowmen (state.roster 2): a goat farm for the hides, a tannery for the coats, and his second fletcher turns to crossbows
export const CROSSBOW_PLAN = [['goatfarm', 1], ['tannery', 1], ['fletcher', 2]];
const CAMEL_PLAN = [['camelyard', 1]]; // state.roster 5: his outlying quarries and groves have no roads
const crossbows = (state) => state.roster >= 2 && !state.mission && !declined('units', 'crossbowman');
const SITE_R0 = 7, SITE_R1 = 24;     // search ring around the enemy keep

// ---------- setup ----------
// one AI per lord other than the player (state.ais[owner]); state.ai stays the first rival for the UI
export function initAI(state, diffIds = [DEFAULT_DIFFICULTY], policies = []) {
  if (!Array.isArray(diffIds)) diffIds = [diffIds];
  state.ais = [];
  for (const L of state.lords) {
    if (isHuman(state, L.owner)) continue;
    const D = DIFFICULTIES[diffIds[L.owner - humansOf(state).length] || diffIds[0]] || DIFFICULTIES[DEFAULT_DIFFICULTY];
    const choice=policies?.[L.owner-humansOf(state).length];
    const policy=Number.isInteger(choice) && TRAITS[choice] ? choice : L.owner;
    state.ais[L.owner] = {
      policy,
      owner: L.owner, diff: D.id, res: Object.fromEntries(AI_RES.map((r) => [r, D.start[r] || 0])),
      home: [], attacks: 0, lastAttackT: 0, thinkT: 1 + L.owner * 0.37, recruitT: 4 + L.owner, prodT: 0,
      status: 'building', massingAt: 0, starving: false, built: 0, lost: 0, target: humansOf(state)[0],
      prod: D.prod, idle: D.peasants || 6, made: {}, workers: 0, killed: 0, campaign: null, raid: null, garrison: D.campaign ? D.garrison : withTrait(D,policy).garrison,
    };
  }
  state.ai = state.ais.find(Boolean) || null;
  const D0 = DIFFICULTIES[diffIds[0]] || DIFFICULTIES[DEFAULT_DIFFICULTY];
  state.diff = D0.id;
  for (const o of humansOf(state)) asHuman(state, o, () => { for (const r in D0.player) state.res[r] = (state.res[r] || 0) + D0.player[r]; });
}

const count = (state, ai, type) => { let n = 0; for (const b of state.buildings.values()) if (b.owner === ai.owner && b.type === type) n++; return n; };
const first = (state, ai, type) => { for (const b of state.buildings.values()) if (b.owner === ai.owner && b.type === type) return b; return null; };
const pooled = key => ['bread','wheat','dates','flour','cheese','fish'].includes(key) ? 'food' : key;
const affordable = (res, cost) => { for (const k in cost) if ((res[pooled(k)] || 0) < cost[k]) return false; return true; };
const spend = (res, cost) => { for (const k in cost) res[pooled(k)] -= cost[k]; };

// ---------- production ----------
function produce(state, ai, D, secs) {
  const res = ai.res;
  for (const b of state.buildings.values()) {
    if (b.owner !== ai.owner) continue;
    const m = MAKE[b.type]; if (!m) continue;
    const k = D.prod * secs * (state.mod?.production?.[b.type]??1) * (isHome(b) ? 1 + .125 * RENT[homeLevel(b) - 1] : 1);
    for (const r in m.out) res[r] = (res[r] || 0) + m.out[r] * k;
  }
  // his people pay taxes like yours: about a gold a head a month at prod 1 (your 'average taxes')
  res.gold += ((ai.idle || 0) + (ai.workers || 0)) * HEAD_TAX * D.prod * secs;
  let soldiers = 0; for (const u of state.units.values()) if (u.owner === ai.owner && !u.garr && !UNITS[u.kind].siege && u.kind !== 'peasant') soldiers++;
  res.food -= soldiers * UPKEEP * secs;
  ai.starving = res.food < 0; if (res.food < 0) res.food = 0;
}

// ---------- building ----------
function siteFor(state, ai, type) {
  const def = BUILDINGS[type], K = state.lords[ai.owner], lm = lordMil(state, ai.owner), gate = lm && lm.gate;
  const cx = K.x + 1, cy = K.y + 1, others = state.lords.filter((L) => L.owner !== ai.owner);
  let best = null, bestD = 1e9;
  for (let r = SITE_R0; r <= SITE_R1 && !best; r++) {
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
      if (!inBounds(x, y) || !inBounds(x + def.w - 1, y + def.h - 1)) continue;
      // keep the road out of the gate clear (a corridor in front of the gatehouse)
      if (gate && gate.road && x + def.w > gate.road[0] && x < gate.road[2] && y + def.h > gate.road[1] && y < gate.road[3]) continue;
      // stay on his own side of the map: nearer his keep than any other lord's
      const mx = x + def.w / 2, my = y + def.h / 2, dOwn = hypot(mx - cx, my - cy);
      if (others.some((L) => hypot(mx - L.x - 1, my - L.y - 1) < dOwn + 3)) continue;
      if (!canPlace(state, type, x, y, ai.owner).ok) continue;
      if (!clearAround(state, x, y, def.w, def.h)) continue;          // one free tile all round so nothing gets walled in
      const d = dOwn + rand(state) * 1.5;
      if (d < bestD) { bestD = d; best = [x, y]; }
    }
  }
  return best;
}
function clearAround(state, x, y, w, h) {
  for (let ty = y - 1; ty <= y + h; ty++) for (let tx = x - 1; tx <= x + w; tx++) {
    if (tx >= x && tx < x + w && ty >= y && ty < y + h) continue;
    if (inBounds(tx, ty) && state.map.occ[idx(tx, ty)] && state.buildings.get(state.map.occ[idx(tx,ty)])?.type!=='road') return false;
  }
  return true;
}
function build(state, ai) {
  ai.saveFor = null;
  const plan = buildPlan(ai,state.mission);
  for (const [type, want] of crossbows(state) ? [...plan.slice(0, -6), ...CROSSBOW_PLAN, ...(state.roster >= 5 ? CAMEL_PLAN : []), ...plan.slice(-6)] : plan) {
    if (declined('buildings', type)) continue;
    if (count(state, ai, type) >= want) continue;
    if (ai.noSite && ai.noSite[type] > state.time) continue;  // looked for a site recently and found none
    const at = siteFor(state, ai, type);
    if (!at) { (ai.noSite = ai.noSite || {})[type] = state.time + 60; continue; } // no rock / soil / palms nearby: try the next item
    const cost = BUILDINGS[type].cost;
    if (!affordable(ai.res, cost)) { ai.saveFor = type; return; }   // save up for it instead of skipping ahead
    const b = placeBuilding(state, type, at[0], at[1], ai.owner, { free: true });
    if (b) { spend(ai.res, cost); ai.built++; if (type === 'fletcher' && crossbows(state) && count(state, ai, 'fletcher') > 1 && count(state, ai, 'tannery')) setProduct(state, b, 'crossbows'); }
    return;
  }
  if (crossbows(state) && count(state, ai, 'tannery') && count(state, ai, 'fletcher') > 1) { // one of his fletchers built earlier
    let set = false, last = null; for (const b of state.buildings.values()) if (b.owner === ai.owner && b.type === 'fletcher') { last = b; if (b.make === 'crossbows') set = true; }
    if (!set) setProduct(state, last, 'crossbows');
  }
  buildLate(state, ai);
}
const hasMonument = (state, ai) => { for (const b of state.buildings.values()) if (b.owner === ai.owner && BUILDINGS[b.type] && BUILDINGS[b.type].monument) return true; return false; };
function buildLate(state, ai) {
  const D = getDifficulty(state, ai);
  for (const [item, want, tech] of LATE_PLAN) {
    if ((D.tech || 0) < tech) continue;
    if (D.ancient && (item === 'ark' || item === 'monument')) continue; // a campaign battle set before the Ark and the Samarkand monuments were built
    if (ai.noSite && ai.noSite[item] > state.time) continue;
    if (item === 'ark') {
      if (hasArk(state, ai.owner) || declined('buildings', 'ark')) continue;
      const i = arkInfo(state, ai.owner);
      if (!i.ok) { (ai.noSite = ai.noSite || {}).ark = state.time + 90; continue; }
      if (!affordable(ai.res, i.cost)) { ai.saveFor = 'ark'; return; }
      if (upgradeKeep(state, ai.owner).ok) { spend(ai.res, i.cost); pushMsg(state, `${lordName(state, ai.owner)} raises his keep into an Ark Citadel. War elephants may follow.`, 'warn'); }
      return;
    }
    const type = item === 'monument' ? (ai.monument || houseOf(state,ai.owner).site || monumentFor(ai.owner)) : item;
    if (item === 'monument' ? hasMonument(state, ai) : count(state, ai, type) >= want) continue;
    if (declined('buildings', type)) continue;
    const at = siteFor(state, ai, type);
    if (!at) { (ai.noSite = ai.noSite || {})[item] = state.time + 90; continue; }
    const cost = BUILDINGS[type].cost;
    if (!affordable(ai.res, cost)) { ai.saveFor = type; return; }
    if (placeBuilding(state, type, at[0], at[1], ai.owner, { free: true })) {
      spend(ai.res, cost); ai.built++;
      if (BUILDINGS[type].monument) pushMsg(state, `${lordName(state, ai.owner)} raises the ${BUILDINGS[type].label}.`, 'warn');
    }
    return;
  }
}

// ---------- research: his smiths, engineers, astronomers and scholars study like yours, paid from his stores ----------
// One study for his army and one for his town at a time, however many workshops he has. In a campaign his smiths wait for his observatory:
// the missions are measured on that. His smith, his fletcher and his spearmaker work through one list (AI_STUDIES.blacksmith), from
// the day the smithy stands: the bows and arrows on it are made at a fletcher, the spears at a spearmaker (not in a campaign).
function research(state, ai) {
  const now = forged(state), plan = now ? AI_STUDIES : AI_STUDIES_OLD, busy = now ? { arms: 0, town: 0 } : null;
  if (now) for (const b of state.buildings.values()) if (b.owner === ai.owner && b.res) busy[ARMS[b.type] ? 'arms' : 'town'] = 1;
  if (now && state.mission && !count(state, ai, 'observatory')) busy.arms = 1;
  for (const b of state.buildings.values()) {
    const seat = seatOf(state, b); if (b.owner !== ai.owner || b.res || !plan[seat] || busy?.[ARMS[seat] ? 'arms' : 'town']) continue;
    let best = null;
    const bench = (type) => seat === 'blacksmith' ? [...state.buildings.values()].find((x) => x.owner === ai.owner && x.type === type && !x.res) : null;
    for (const key of plan[seat]) {
      if (!RESEARCH[key] || key === 'wagons' && !(state.roster >= 3) || key === 'roads' && !(ai.paved > 2)) continue; // no fine roads for a lord who has laid none
      const site = studyOf(state, key)?.site; if (site === 'spearmaker' && state.mission) continue;
      const at = site === 'fletcher' || site === 'spearmaker' ? bench(site) : b, i = researchInfo(state, at, key, ai.owner); if (!i.ok || !i.cost || !affordable(ai.res,i.cost)) continue;
      if (i.level >= (getDifficulty(state, ai).studyMax || 1)) continue;   // an easy lord stops at the first level, a normal one at the second
      if (!best || i.level < best.i.level) best = { key, i, at };
    }
    if (!best || !affordable(ai.res, best.i.cost)) continue;
    // studies begin after his first attacks (a hard lord after one, the others after two), and only once the next
    // attack's army stands: soldiers come first
    if (!state.mission && ai.saveFor && (ai.attacks || state.research?.[ai.owner]) && ai.res.gold<best.i.cost.gold+(BUILDINGS[ai.saveFor]?.cost?.gold||0)) continue;
    if ((state.mission || ai.policy!==5) && ai.attacks < ((getDifficulty(state, ai).tech || 0) >= 3 ? 1 : 2)) continue;
    if (soldierCount(state, armyIds(state, ai)) < Math.ceil(attackTarget(state, ai) * 0.6)) continue;
    if (startResearch(state, best.at, best.key, ai.owner).ok) { spend(ai.res, best.i.cost); if (now) busy[ARMS[seat] ? 'arms' : 'town'] = 1; }
  }
}

// ---------- the howdah: his archers at home climb onto his war elephants ----------
function fillHowdahs(state, ai) {
  const home = armyIds(state, ai);
  for (const id of home) {
    const el = state.units.get(id); if (!el || el.kind !== 'warelephant') continue;
    let free = HOWDAH.max - howdahRiders(state, el.id);
    for (const u of state.units.values()) if (u.board === el.id) free--;
    if (free <= 0) continue;
    const archers = home.map((i) => state.units.get(i)).filter((u) => u && u.kind === 'archer' && !u.board);
    if (archers.length < 3) return;   // keep a few on foot for the walls
    const r = orderBoard(state, archers.slice(0, Math.min(free, archers.length - 2)).map((u) => u.id), el.id);
    if (r.ok) ai.home = ai.home.filter((i) => !r.ids.includes(i));
  }
}

// campaign set-up: a lord who has ruled his land for years starts with workshops, farms and an army at his gate
export function prebuild(state, owner, types = [], army = {}) {
  const ai = state.ais[owner]; if (!ai) return;
  for (const type of types) { const at = siteFor(state, ai, type); if (at && placeBuilding(state, type, at[0], at[1], owner, { free: true })) ai.built++; }
  const br = first(state, ai, 'barracks'); if (!br) return;
  for (const kind in army) for (let i = 0; i < army[kind]; i++) ai.home.push(enemySpawn(state, kind, br).id);
  ai.idle += 4; // his town comes with people to staff it
}

// ---------- recruiting ----------
function armyIds(state, ai) { ai.home = ai.home.filter((id) => state.units.has(id)); return ai.home; }
function recruitOne(state, ai, D) {
  const home = armyIds(state, ai);
  let field = 0; for (const u of state.units.values()) if (u.owner === ai.owner && u.wave) field++;
  if (home.length + field + (ai.patrol?1:0) >= D.cap || ai.starving) return;
  const drafted = (ai.idle || 0) >= 1;   // soldiers (not mercenaries or engines) need a free peasant
  const soldiersHome = soldierCount(state, home);
  // muster what the next attack needs, but match a threat: raiders at the gate, or a rival army that outgrows his own
  const sight=state.mission?null:report(ai,ai.target);
  let foeArmy = 0; for (const u of sight?.troops || state.units.values()) if (u.owner === ai.target && u.kind !== 'peasant' && !UNITS[u.kind].siege && !UNITS[u.kind].dig && !UNITS[u.kind].prospect && !UNITS[u.kind].worm) foeArmy++;
  // a lord who raids with small bands still keeps as many men as the others while other computer lords are about: his raids used to leave his own town open
  const B = DIFFICULTIES[D.id], guard = balanced(state) && !state.mission && B && foesOf(state, ai.owner).some((o) => !isHuman(state, o)) ? Math.min(D.cap - 2, B.first + B.step * ai.attacks) : 0;
  const target = Math.max(attackTarget(state, ai), guard, ai.raid ? Math.ceil((ai.raid.n || 0) * 1.3) : 0, state.time > D.grace ? Math.round(foeArmy * D.match) : Math.round(foeArmy * D.match * 0.6));
  if (soldiersHome >= target + 2) return;
  // ...and once half an army stands ready, leave the gold for a building that is waiting on it
  if (!ai.raid && ai.saveFor && soldiersHome >= Math.ceil(target / 2) && (BUILDINGS[ai.saveFor].cost.gold || 0) > ai.res.gold) return;
  const res = ai.res, barracks = first(state, ai, 'barracks'), siegeworks = first(state, ai, 'siegeworks'), merc = first(state, ai, 'mercpost');
  // siege engines for the coming attack
  const next = escalation(state, ai, D) + 1; // the attack he arms for
  if (siegeworks && next >= D.siegeFrom) {
    let rams = 0, cats = 0, towers = 0; for (const id of home) { const u = state.units.get(id); if (u.kind === 'ram') rams++; else if (u.kind === 'catapult') cats++; else if (u.kind === 'siegetower') towers++; }
    const wantRams = Math.min(4, 1 + ((next - D.siegeFrom) >> 1)), wantCats = next >= D.siegeFrom + 1 ? Math.min(3, 1 + ((next - 1 - D.siegeFrom) >> 1)) : 0;
    let walls = sight?.walls || 0; if (!sight) for (const b of state.buildings.values()) if (b.owner === ai.target && b.type === 'wall') walls++;
    if (walls >= 6 && drafted && !declined('units', 'engineer') && !home.some(id => state.units.get(id)?.kind === 'engineer') &&
        affordable(res, { gold: SIEGE_COST.engineer.gold, wood: 12 })) {
      spend(res, SIEGE_COST.engineer); ai.idle--;
      const worker = enemySpawn(state, 'engineer', siegeworks);
      worker.sapper = ai.attacks % 2 ? 'tunnel' : 'ladder';
      ai.home.push(worker.id); return;
    }
    const wantTowers = walls >= 10 && next >= D.siegeFrom ? Math.min(2, 1 + ((next - D.siegeFrom) >> 2)) : 0; // a walled-in rival: towers to climb over
    for (const [kind, have, want] of [['ram', rams, wantRams], ['siegetower', towers, wantTowers], ['catapult', cats, wantCats]]) {
      const cost = { ...SIEGE_COST[kind], gold: (SIEGE_COST[kind].gold || 0) + (SIEGE_CREW[kind] || 0) * SIEGE_COST.engineer.gold }; // he hires the crew with it
      if (have >= want || declined('units', kind) || !affordable(res, cost)) continue;
      if (!drafted) continue;
      spend(res, cost); ai.idle--; ai.home.push(enemySpawn(state, kind, siegeworks).id); return;
    }
  }
  if (!barracks) return;
  // soldiers: a mix that counters the player's army, among what the weapon stock allows
  const w = counterWeights(state, ai.target, sight?.troops), options = [], likes = state.mission ? {} : traitOf(ai).w; for (const k in likes) if (w[k]) w[k] *= likes[k];
  if (drafted) for (const k of ['swordsman', 'archer', 'spearman', 'halberdier']) if (!declined('units', k) && affordable(res, UNITS[k].cost)) options.push([k, w[k]]);
  if (drafted && crossbows(state) && affordable(res, UNITS.crossbowman.cost)) options.push(['crossbowman', w.crossbowman * (likes.archer || 1)]);
  // a drummer for every score of men, once there is a company to drum for
  if (drafted && state.roster && !state.mission && soldiersHome >= 8 && !declined('units', 'drummer') && affordable(res, { gold: UNITS.drummer.cost.gold + 30 })) {
    let n = 0; for (const id of home) if (state.units.get(id)?.kind === 'drummer') n++;
    if (n < Math.min(3, 1 + Math.floor(soldiersHome / 20))) options.push(['drummer', 0.3]);
  }
  // his royal guard, once his keep is the Ark: a core of a few, not the whole army
  if (drafted && state.roster && !state.mission && hasArk(state, ai.owner) && !declined('units', 'immortal') && affordable(res, { ...UNITS.immortal.cost, gold: UNITS.immortal.cost.gold + 40 })) {
    let n = 0; for (const id of home) if (state.units.get(id)?.kind === 'immortal') n++;
    if (n < 3 + 2 * ai.attacks && n < 12) options.push(['immortal', 0.45]);
  }
  // riders from his Royal Stables, and Timur's elephants once his keep is the Ark (a few: they are dear)
  const stables = first(state, ai, 'stables');
  if (drafted && stables) {
    for (const k of ['horsearcher', 'camelknight']) if (!declined('units', k) && affordable(res, UNITS[k].cost)) options.push([k, w[k] * 0.6]);
    let els = 0; for (const id of home) { const u = state.units.get(id); if (u && u.kind === 'warelephant') els++; }
    if (hasArk(state, ai.owner) && !declined('units', 'warelephant') && els < 1 + (ai.attacks >> 1) && els < 4 && affordable(res, { gold: UNITS.warelephant.cost.gold + 80, iron: UNITS.warelephant.cost.iron })) options.push(['warelephant', 0.6]);
  }
  if (options.length) {
    const favoured=houseOf(state,ai.owner).kind;
    for(const option of options)if(option[0]===favoured)option[1]*=1.65;
    let tot = 0; for (const o of options) tot += o[1];
    let pick = rand(state) * tot, kind = options[0][0];
    for (const [k, w] of options) { if ((pick -= w) <= 0) { kind = k; break; } }
    spend(res, UNITS[kind].cost); ai.idle--; ai.home.push(enemySpawn(state, kind, kind === 'warelephant' && trained(state) && first(state, ai, 'camelyard') || (UNITS[kind].stables ? stables : barracks)).id); return;
  }
  // rich but out of weapons: hire mercenaries
  if (merc && res.gold > 260) for (const kind of ['spearman', 'archer', 'swordsman']) {
    if (declined('units', kind) || !affordable(res, MERC_COST[kind])) continue;
    spend(res, MERC_COST[kind]); ai.home.push(enemySpawn(state, kind, merc).id); return;
  }
}

// archers beat slow melee blobs, armoured swordsmen walk through arrows, cheap spearmen fill the ranks
export function counterWeights(state, vs = PLAYER, observed=null) {
  const n = { archer: 0, crossbowman: 0, spearman: 0, swordsman: 0, halberdier: 0, immortal: 0, horsearcher: 0, camelknight: 0, warelephant: 0 }; let tot = 0;
  for (const u of observed || state.units.values()) if (u.owner === vs && n[u.kind] !== undefined) { const w = u.kind === 'warelephant' ? 4 : 1; n[u.kind] += w; tot += w; } // an elephant weighs like four men
  if (!tot) return { swordsman: 0.3, archer: 0.35, crossbowman: 0.3, spearman: 0.45, halberdier: 0.05, horsearcher: 0.25, camelknight: 0.25 };
  const fa = (n.archer + n.crossbowman) / tot, plate = (n.swordsman + n.halberdier + n.immortal + n.camelknight) / tot, fm = (n.spearman + n.swordsman + n.halberdier + n.immortal) / tot, fr = (n.horsearcher + n.camelknight + n.warelephant) / tot; // riders call for halberds
  // by attack and armour types (warfare.js): arrows for light armour, blades for medium, bolts for heavy, pikes for riders
  if (state.roster >= 4) return { swordsman: 0.2 + 0.6 * fa + 0.5 * (n.spearman / tot), archer: 0.3 + 0.7 * (n.horsearcher / tot), crossbowman: 0.2 + 0.8 * plate, spearman: 0.35 + 0.5 * ((n.horsearcher + n.camelknight) / tot),
    halberdier: 0.05 + 1.2 * fr, horsearcher: 0.15 + 0.4 * fm, camelknight: 0.15 + 0.8 * fa };
  return { swordsman: 0.2 + 0.7 * fa, archer: 0.2 + 0.6 * fm + 0.3 * (n.halberdier / tot), crossbowman: 0.2 + 0.8 * plate, spearman: 0.35 + 0.2 * (n.swordsman / tot), halberdier: 0.05 + 1.2 * fr,
    horsearcher: 0.15 + 0.5 * fm, camelknight: 0.15 + 0.8 * fa };
}

// ---------- defending: send the home army at raiders near his town, then back to the muster field ----------
const DEFEND_R = 26;
function defend(state, ai) {
  const K = state.buildings.get(state.keepId[ai.owner]); if (!K) return;
  const kx = K.x + K.w / 2, ky = K.y + K.h / 2, raiders = [];
  for (const u of state.units.values()) if (u.kind !== 'peasant' && foe(state, ai.owner, u.owner) && hypot(u.x - kx, u.y - ky) < DEFEND_R) raiders.push(u);
  const home = armyIds(state, ai).map((id) => state.units.get(id)).filter((u) => u && !UNITS[u.kind].siege);
  if (raiders.length) {
    if (ai.raid) ai.raid.n = Math.max(ai.raid.n || 0, raiders.length);
    if (!ai.raid) { ai.raid = { t: state.time, n: raiders.length }; if (balanced(state)) ai.raid.from = raiders[0].owner; if (raiders.some((u) => u.owner === PLAYER)) pushMsg(state, `${lordName(state, ai.owner)} turns his guards against your raiders.`, 'info'); }
    // A captain can concentrate the archers on one approach and pour
    // oil at one breach per decision. The same supplies and cooldowns apply.
    let oil = false, volley = false;
    for (const b of state.buildings.values()) {
      if (b.owner !== ai.owner || !defensiveSite(b)) continue;
      if (!oil && (b.ladder || b.sap || raiders.some(u => Math.abs(u.x - b.x - b.w/2) < b.w/2 + 1.65 && Math.abs(u.y - b.y - b.h/2) < b.h/2 + 1.65))) {
        oil = defensiveOrder(state, b, 'oil', ai.owner).ok;
      }
      if (!volley && b.type !== 'wall') volley = defensiveOrder(state, b, 'volley', ai.owner).ok;
      if (oil && volley) break;
    }
    // aim each defender at the raider nearest to him; send about twice the raiders' number
    const want = Math.min(home.length, raiders.length * 2 + 2);
    const pick = home.slice().sort((a, b) => near(a, raiders).d - near(b, raiders).d).slice(0, want);
    for (const u of pick) { const t = near(u, raiders).u; if (u.ou !== t.id) orderAttack(state, [u.id], t.id); }
    return;
  }
  const holes = threats(state, ai.owner); // his watch has heard a Ramlak under the ground, or a tunnel stands open: his men go and wait over it
  if (holes.length) {
    ai.raid ||= { t: state.time, n: 1 };
    for (const u of home.filter(q => UNITS[q.kind].dmg && !UNITS[q.kind].ranged).sort((a, b) => near(a, holes).d - near(b, holes).d || a.id - b.id).slice(0, 8)) {
      const h = near(u, holes).u; if (hypot(u.x - h.x, u.y - h.y) > 1) orderMove(state, [u.id], h.x, h.y, { single: true });
    }
    return;
  }
  if (ai.raid) { // all clear: walk back to the muster field
    if (balanced(state) && !state.mission && ai.raid.n >= 6) { const r = ai.raid.from !== undefined && ai.intel?.[ai.raid.from]; if (r) { r.might *= 0.5; ai.prey = null; if (openWar(state, ai) && foe(state, ai.owner, ai.raid.from)) ai.strike = { o: ai.raid.from, until: state.time + WAR.strike }; } } // who has just lost an army before his walls is weak at home: strike back before he has filled the ranks
    ai.raid = null; const lm = lordMil(state, ai.owner), far = home.filter((u) => lm && hypot(u.x - lm.spawn.x, u.y - lm.spawn.y) > 7);
    if (far.length && lm) orderMove(state, far.map((u) => u.id), lm.spawn.x, lm.spawn.y);
  }
}
function near(u, list) { let best = null, bd = 1e9; for (const t of list) { const d = hypot(t.x - u.x, t.y - u.y); if (d < bd) { bd = d; best = t; } } return { u: best, d: bd }; }

// ---------- retreating: a broken army walks home and joins the garrison again ----------
const MARCH_T = 120, STALL_T = 40, SIEGE_MAX = 420; // s: an army's march, how long it may achieve nothing, and how long a siege lasts
function checkRetreat(state, ai, D) {
  const alive = []; let did = 0; // everyone of his still out there, archers who jumped off a fallen elephant included
  for (const u of state.units.values()) if (u.owner === ai.owner && u.wave) { alive.push(u.id); did = Math.max(did, u.didT || 0); }
  if (!alive.length) { ai.campaign = null; return; }
  const soldiers = alive.filter((id) => !follower(state.units.get(id)));
  // a scripted army (campaign.js) marches without a plan of its own: watch over it like any other
  const c = ai.campaign || (ai.campaign = { ids: alive.slice(), n0: soldiers.length, t: state.time, target: state.units.get(alive[0]).tko ?? humansOf(state)[0] });
  const out = state.time - c.t, K = state.buildings.get(state.keepId[c.target]);
  const beaten = out > 25 && soldiers.length <= Math.ceil(c.n0 * (c.n0 >= 6 ? 0.3 : 0.5));
  // stuck: nobody has landed a blow that counts for a while (bowmen in front of a wall), or the siege drags on and the keep is not under attack
  const idle = out > MARCH_T && state.time - Math.max(did, c.t + MARCH_T) > STALL_T && !(c.wait > state.time), drags = out > SIEGE_MAX && !(K && state.time - (K.lastHit ?? -99) < 30);
  const broken=out>25 && !state.mission && soldiers.length && soldiers.filter(id=>{
    const u=state.units.get(id); return u.routUntil || morale(u)<30 || stamina(u)<12 && u.hp<u.maxHp*.45;
  }).length*2>=soldiers.length;
  const raided=c.strategy==='raid' && (!state.buildings.has(c.objective) || out>145);
  const done = openWar(state, ai, D) && !K; // the keep he came for lies in ruins: home, not on to the next lord unannounced
  if (!beaten && !idle && !drags && !broken && !raided && !done) return;
  if (!done && !idle && !drags && winning(state, ai, D, c, soldiers)) { if (raided) press(state, ai, c); return; }
  const back = alive, lm = lordMil(state, ai.owner); // the engines go home too
  state.mil.waves=state.mil.waves.filter(w=>w.owner!==ai.owner);
  for (const id of back) {
    const u=state.units.get(id);
    u.wave=0; u.tko=undefined; u.objective=0; u.role=''; u.withdrawUntil=state.time+45;
  }
  if (lm && back.length) orderMove(state, back, lm.spawn.x, lm.spawn.y);
  ai.home.push(...back.filter((id) => !ai.home.includes(id))); ai.campaign = null; ai.retreats = (ai.retreats || 0) + 1; ai.lastAttackT = state.time;
  if (done) return;
  if (raided) {
    if (c.target===PLAYER) pushMsg(state,lordName(state,ai.owner)+' calls the raiding party home.','info');
    return;
  }
  if (isHuman(state, c.target)) say(state, ai, 'beaten', c.target);
  if (c.target === PLAYER && back.length) pushMsg(state, beaten || broken ? `${lordName(state, ai.owner)}'s army is beaten — ${soldiers.length} survivors fall back to his keep.` : `${lordName(state, ai.owner)} breaks off the siege: his men cannot get past your walls.`, 'good');
}

// ---------- attacking ----------
// o: whom he means to march on. Against a player an army is as large as it always was, whatever the lords do among themselves
export function attackTarget(state, ai = state.ai, o = -1) {
  const D = getDifficulty(state, ai), war = ai && rivals(state, ai, D) && !(o >= 0 && isHuman(state, o));
  return Math.min(D.cap - 2, D.first + (war ? Math.max(D.step, DIFFICULTIES[D.id]?.step || 0) : D.step) * (war ? escalation(state, ai, D) : ai ? ai.attacks : 0)); // in the open war the Raider's small bands are not enough either
}
const rivals = (state, ai, D) => openWar(state, ai, D) && foesOf(state, ai.owner).some((o) => !isHuman(state, o)); // open war, and another computer lord to wage it on
// how far the war has escalated: a step with every attack, and in the open war also with time, so that a lord who waits for his
// chance does not fall behind the one who throws his men away
function escalation(state, ai, D) { return ai ? rivals(state, ai, D) ? Math.max(ai.attacks, Math.floor((state.time - D.grace) / WAR.step)) : ai.attacks : 0; }
const follower = (u) => UNITS[u.kind].siege || UNITS[u.kind].torch || UNITS[u.kind].drum; // engines, torch-bearers and drummers go along but don't count as soldiers
function soldierCount(state, ids) { let n = 0; for (const id of ids) { const u = state.units.get(id); if (u && !follower(u)) n++; } return n; }
// from his siegeFrom-th attack on, a lord with a mercenary post buys a few slaves with torches for the march
function torchBearers(state, ai, D) {
  const mp = first(state, ai, 'mercpost'), n = Math.min(4, 2 + ai.attacks - (D.siegeFrom ?? 2)); if (!mp || n < 2) return;
  for (let have = armyIds(state, ai).filter((id) => UNITS[state.units.get(id).kind].torch).length; have < n && ai.res.gold >= 60; have++) { ai.res.gold -= MERC_COST.slave.gold; ai.home.push(enemySpawn(state, 'slave', mp).id); }
}
// Slaves against a canal in his army's way (moats.js): some march with it, and more follow while it stands before the water. Each
// time these fall he sends more. They cost him what they cost you; without a mercenary post he sends peasants of his own.
const DIGGERS = { least: 4, most: 9, every: 20, walk: 80, crews: 5 };
function hireDiggers(state, ai, n) {
  const post = first(state, ai, 'mercpost'), at = post || state.buildings.get(state.keepId[ai.owner]), ids = [];
  while (ids.length < n && ai.res.gold >= MERC_COST.slave.gold && (post || ai.idle >= 1)) { ai.res.gold -= MERC_COST.slave.gold; if (!post) ai.idle--; ids.push(enemySpawn(state, 'slave', at).id); }
  return ids;
}
function packDiggers(state, ai) {
  if (!moatBetween(state, ai.owner, ai.target)) return;
  const have = armyIds(state, ai).filter((id) => UNITS[state.units.get(id).kind].dig).length;
  ai.home.push(...hireDiggers(state, ai, DIGGERS.least + Math.min(3, ai.attacks) - have));
}
function crossMoat(state, ai) {
  if (!moated(state) || !ai.campaign || state.time < (ai.moatT || 0)) return;
  const stop = stoppedByMoat(state, ai.owner); if (!stop) return;
  ai.moatT = state.time + 5;
  let n = 0; for (const u of state.units.values()) if (u.owner === ai.owner && u.wave && UNITS[u.kind].dig) n++; if (n > 1) return;
  const c = ai.campaign; if ((c.crews || 0) >= DIGGERS.crews) return; // hopeless: the army goes home (checkRetreat)
  c.crews = (c.crews || 0) + 1;
  const ids = hireDiggers(state, ai, Math.min(DIGGERS.most, DIGGERS.least + c.crews)); if (!ids.length) return;
  sendFillers(state, ids, stop); c.ids.push(...ids); ai.moatT = state.time + DIGGERS.every; c.wait = state.time + DIGGERS.walk; // the army waits for them
}
// whom to march on: a lord he is at war with. The player draws most of the hate (a campaign can fix the target);
// among the rest he prefers the near and the weak.
function pickTarget(state, ai) {
  let foes = foesOf(state, ai.owner); if (!foes.length) return -1;
  if (ai.truce > state.time && foes.length > 1) foes = foes.filter((o) => o !== PLAYER);
  if (ai.focus !== undefined && foes.includes(ai.focus)) return ai.focus;
  const K = state.lords[ai.owner]; let best = foes[0], bs = -1e9;
  for (const o of foes) {
    const L = state.lords[o], d = hypot(L.x - K.x, L.y - K.y);
    let army = state.mission ? 0 : report(ai,o).troops.length; if (state.mission) for (const u of state.units.values()) if (u.owner === o && u.kind !== 'peasant') army++;
    const ffa = new Set(state.team).size === state.team.length;
    const sc = (isHuman(state, o) ? (ffa ? 0 : 30) : 0) - d * 0.6 - army * (ffa ? 0.3 : 0.8) + rand(state) * (ffa ? 22 : 12) + (o === ai.lastTarget ? 6 : 0);
    if (sc > bs) { bs = sc; best = o; }
  }
  return best;
}
// ---------- the open war (balance.js balanced) ----------
// For the first WAR.after seconds past his grace a lord probes with small bands, as he always did. Then he fights to win: he
// compares his army with what his scouts have seen of a rival's, waits until the odds are good (less and less so the longer he has
// waited), strikes the lord who is bleeding or whose army is away, leads almost everyone he has, sends the reserve after a won
// battle and does not turn back from a town that nobody defends any more.
// Against a player the size of an army and the moment it marches stay what they were (attackTarget, D.patience), and no
// two lords march on one player at the same time while they have other enemies.
export const WAR = { after: 300, step: 180, odds: 1.3, haste: 0.5, least: 0.7, keep: 90, prey: 70, fresh: 120, guard: 0.12, press: 1.15, reserve: 6, strike: 40, band: 12, draft: 0.9, muster: 24, weary: 2100, wane: 240 };
export const openWar = (state, ai, D = getDifficulty(state, ai)) => balanced(state) && !state.mission && state.time > D.grace + WAR.after;
// a long war empties the villages: from WAR.weary on recruits come more and more slowly, for all lords alike, so that a won battle counts
// (two equal lords used to refill their ranks for ever). Only among computer lords: who has a player for an enemy recruits as he always did
const weariness = (state, ai, D) => openWar(state, ai, D) && !foesOf(state, ai.owner).some((o) => isHuman(state, o)) ? 1 + Math.max(0, state.time - WAR.weary) / WAR.wane : 1;
function might(state, ids) { let n = 0; for (const id of ids) { const u = state.units.get(id); if (u) n += worth(u.kind) * (0.4 + 0.6 * u.hp / u.maxHp); } return n; }
// what he believes stands at a rival's town (scouting.js garrison); without fresh news he takes care: hardly weaker than himself
function strengthOf(state, ai, o, own) {
  if (!isHuman(state, o)) { let m = 0; for (const u of state.units.values()) if (u.owner === o && !u.wave && u.kind !== 'peasant') m += worth(u.kind) * (0.4 + 0.6 * u.hp / u.maxHp); return m; } // the lords' courts are full of each other's spies; a player's town they have to scout
  const r = report(ai, o); if (r.might === undefined) return own;
  return state.time - r.seen < WAR.fresh ? r.might : Math.max(r.might, own * 0.8);
}
const marchedOn = (state, o, but) => state.ais.some((a) => a && !a.dead && a !== but && (a.campaign?.target === o || a.status === 'massing' && a.target === o));
// the rival he means to march on next; he keeps his mind for WAR.prey seconds, and his scouts watch that town (planning.js chooseScout)
function choosePrey(state, ai, own) {
  let foes = foesOf(state, ai.owner);
  const lords = foes.filter((o) => !isHuman(state, o)), free = foes.filter((o) => !isHuman(state, o) || !(ai.truce > state.time && o === PLAYER) && !marchedOn(state, o, ai));
  if (lords.length) foes = free;
  if (!foes.length) return -1;
  if (ai.focus !== undefined && foes.includes(ai.focus)) return ai.focus;
  if (ai.prey && ai.prey.until > state.time && foes.includes(ai.prey.o)) return ai.prey.o;
  const K = state.lords[ai.owner], ffa = new Set(state.team).size === state.team.length; let best = foes[0], bs = -1e9;
  for (const o of foes) {
    const L = state.lords[o], human = isHuman(state, o), v = human ? null : state.ais[o];
    let sc = -hypot(L.x - K.x, L.y - K.y) * 0.6 + rand(state) * 16;
    if (human) sc += ffa ? 8 : 30; // no better and no worse than a lord as strong as himself
    else sc += 12 * Math.min(2.5, own / (strengthOf(state, ai, o, own) + WAR.keep)) + (marchedOn(state, o, ai) ? 10 : 0) + (v?.campaign ? 8 : 0);
    if (o === ai.lastTarget) sc += 4;
    if (sc > bs) { bs = sc; best = o; }
  }
  ai.prey = { o: best, until: state.time + WAR.prey }; return best;
}
// he is winning: what is left of his army is stronger than what he can see of the defenders
function winning(state, ai, D, c, soldiers) {
  if (!openWar(state, ai, D) || soldiers.length < 4 || !state.buildings.has(state.keepId[c.target])) return false;
  return might(state, soldiers) > strengthOf(state, ai, c.target, 1e9) * WAR.press + WAR.keep;
}
// the raid has done its work and nobody stops them: on to the keep
function press(state, ai, c) {
  c.strategy = 'advance'; c.objective = 0;
  for (const u of state.units.values()) if (u.owner === ai.owner && u.wave) { u.objective = 0; u.role = ''; if (!state.mil.waves.some((w) => w.id === u.wave)) u.ob = state.keepId[c.target]; }
}
// a won battle: whoever is ready at home follows the army
function reinforce(state, ai, D) {
  const c = ai.campaign; if (!c || ai.raid || isHuman(state, c.target) || state.time - c.t < 30 || state.time < (c.more || 0) || !openWar(state, ai, D)) return;
  const out = []; for (const u of state.units.values()) if (u.owner === ai.owner && u.wave && !follower(u)) out.push(u.id);
  if (!winning(state, ai, D, c, out)) return;
  const home = armyIds(state, ai).filter((id) => !follower(state.units.get(id))), n = Math.floor(home.length * (1 - 2 * WAR.guard)); if (n < WAR.reserve) return;
  const go = home.slice(0, n); c.more = state.time + 45; ai.home = ai.home.filter((id) => !go.includes(id));
  if (c.strategy === 'raid') press(state, ai, c);
  marchArmy(state, go, ai.attacks, ai.owner, c.target, { strategy: 'advance', objective: 0, formation: 'line' });
  c.ids.push(...go); c.n0 += go.length;
}
function ready(state, ai, D, soldiers, need, waited) { // whom he marches on now, or -1
  // the counterstroke: at once, with whoever is still on his feet; a player gets the warning and the pause he always had
  const hit = ai.strike; ai.counter = false;
  if (hit && hit.until > state.time && soldiers >= WAR.band && !isHuman(state, hit.o) && foesOf(state, ai.owner).includes(hit.o) &&
    might(state, armyIds(state, ai)) * (1 - WAR.guard) > strengthOf(state, ai, hit.o, 0) + WAR.keep) { ai.strike = null; ai.counter = true; return hit.o; }
  const few = soldiers < Math.min(WAR.muster / weariness(state, ai, D), Math.ceil(need * 0.6)); // too few to march on a lord
  if (few && !foesOf(state, ai.owner).some((o) => isHuman(state, o))) return -1;
  const own = might(state, armyIds(state, ai)), o = choosePrey(state, ai, own); if (o < 0) return -1;
  if (isHuman(state, o)) { need = attackTarget(state, ai, o); return soldiers >= need || waited > D.patience && soldiers >= Math.ceil(need * 0.6) ? o : -1; }
  if (few) return -1;
  const v = state.ais[o]; if ((v.campaign || v.status === 'massing') && v.target === ai.owner) return -1; // that lord is on his way here: meet him before the own walls, then strike back
  const odds = own * (1 - WAR.guard) / (strengthOf(state, ai, o, own) + WAR.keep);
  return odds >= Math.max(WAR.least, WAR.odds - WAR.haste * Math.max(0, waited) / Math.max(D.patience, DIFFICULTIES[D.id]?.patience || 0)) ? o : -1; // the Raider's haste is for his raids
}
function decideAttack(state, ai, D) {
  if (ai.status === 'massing') {
    if (state.time < ai.massingAt) return;
    if (ai.raid || !foe(state,ai.owner,ai.target) || !state.buildings.has(state.keepId[ai.target])) { ai.status = 'building'; return; } // his target fell meanwhile
    const home = armyIds(state, ai), soldiers = soldierCount(state, home);
    // march: about one and a half times the planned attack, the rest (at least a small guard) stays home
    const all = openWar(state, ai, D) && !isHuman(state, ai.target);
    const sendN = all ? soldiers - Math.floor(soldiers * WAR.guard) : Math.min(soldiers - Math.floor(soldiers * 0.15), Math.ceil(attackTarget(state, ai, ai.target) * 1.5)), go = [], stay = [];
    let sent = 0;
    for (const id of home) { const u = state.units.get(id); if (follower(u) || sent < sendN && !(u.kind === 'spearman' && soldiers - sent <= soldiers * 0.15)) { go.push(id); if (!follower(u)) sent++; } else stay.push(id); }
    if (!sent) { ai.status='building'; return; }
    const plan = state.mission ? null : planAttack(state, ai);
    ai.home = stay; ai.attacks++; ai.lastAttackT = state.time; ai.status = 'building'; ai.lastTarget = ai.target;
    marchArmy(state, go, ai.attacks, ai.owner, ai.target, plan);
    ai.campaign = { ...plan, ids: go.slice(), n0: soldierCount(state, go), t: state.time, target: ai.target };
    return;
  }
  if (ai.raid || ai.campaign || ai.hold) return;      // busy defending, an army is still out, or told to wait (campaign)
  if (state.time < D.grace || ai.retreats && state.time-ai.lastAttackT<35 && !(ai.strike?.until > state.time)) return;
  const home = armyIds(state, ai), soldiers = soldierCount(state, home), need = attackTarget(state, ai);
  const waited = state.time - Math.max(ai.lastAttackT, D.grace);
  if (ai.truce > state.time && !foesOf(state, ai.owner).some((o) => o !== PLAYER)) return; // paid to leave you alone, and nobody else to fight
  const war = openWar(state, ai, D), chosen = war ? ready(state, ai, D, soldiers, need, waited) : -1;
  if (war ? chosen >= 0 : soldiers >= need || (waited > D.patience && soldiers >= Math.ceil(need * 0.6))) {
    const t = war ? chosen : pickTarget(state, ai); if (t < 0) return;
    if (isHuman(state, t)) say(state, ai, 'attack', t);
    ai.target = t; ai.status = 'massing'; ai.massingAt = state.time + (war && ai.counter ? 4 : 15); torchBearers(state, ai, D); packDiggers(state, ai);
    const who = lordName(state, ai.owner);
    if (t === PLAYER) {
      pushMsg(state, `Scouts report ${who} gathering ${soldiers} soldiers at his gate — an attack is coming!`, 'warn');
      emit(state, { type: 'wave', number: ai.attacks + 1, owner: ai.owner });
    } else pushMsg(state, `${who} gathers ${soldiers} soldiers to march on ${lordName(state, t)}.`, foe(state, PLAYER, t) ? 'info' : 'warn');
  }
}

// ---------- step ----------
export function stepAI(state, dt) {
  if (!state.ais || state.over) return;
  ensureMilReady(state);
  for (const ai of state.ais) {
    if (!ai || ai.dead || !state.buildings.has(state.keepId[ai.owner])) continue;
    const D = getDifficulty(state, ai);
    ai.prodT += dt; if (ai.prodT >= 1) { produce(state, ai, D, ai.prodT); ai.prodT = 0; }
    ai.thinkT -= dt;
    if (ai.thinkT <= 0) {
      ai.thinkT = 2;
      if (!state.mission) observe(state,ai);
      build(state,ai);
      if (!state.mission) steward(state,ai);
      research(state,ai);
      if (!ai.raid && ai.status !== 'massing') fillHowdahs(state,ai);
      defend(state,ai);
      if (!state.mission) patrol(state,ai,lordName(state,ai.owner));
      checkRetreat(state,ai,D);
      reinforce(state,ai,D);
      crossMoat(state,ai);
      decideAttack(state,ai,D);
    }
    const K = state.buildings.get(state.keepId[ai.owner]); if (K.lastHit > state.time - 1 && K.hp < K.maxHp * 0.9 && !ai.hurtSaid) { ai.hurtSaid = true; say(state, ai, 'hurt'); }
    ai.recruitT -= dt; if (ai.recruitT <= 0) { ai.recruitT = D.recruitCd * (ai.raid ? openWar(state, ai, D) ? WAR.draft : 0.35 : ai.res.gold > 1500 ? 0.5 : 1) * weariness(state, ai, D); recruitOne(state, ai, D); } // under attack he drafts three times as fast
  }
}

// for the UI / wiki / tests
export function getAIInfo(state, ai = state.ai) {
  if (!ai) return null;
  const home = ai.home.filter((id) => state.units.has(id));
  let field = 0; for (const u of state.units.values()) if (u.owner === ai.owner && u.wave) field++;
  let buildings = 0; for (const b of state.buildings.values()) if (b.owner === ai.owner && MAKE[b.type] && b.type !== 'keep') buildings++;
  return { owner: ai.owner, name: lordName(state, ai.owner), dead: !!ai.dead, difficulty: getDifficulty(state, ai).label, status: ai.raid ? 'defending' : field ? 'marching' : ai.status, workers: ai.workers || 0, idle: Math.floor(ai.idle || 0), killed: ai.killed || 0, made: ai.made || {}, home: soldierCount(state, home), siege: home.length - soldierCount(state, home), field, attacks: ai.attacks, target: attackTarget(state, ai), buildings, res: ai.res };
}
