import { wades } from './trenches.js';
import { inBloom } from './running-water.js';
import { siteRate } from './civilizations.js';
import { isHuman, purseOf } from './core.js';
import { armistice, breakArmistices } from './diplomacy.js';
// The life of the realm beyond food and war: fire, repairs, the monument victory, the rival lords' letters, the desert's
// weather, the mood of the streets (gardens and dungeons) and the caravans on the Silk Road.
// Pure simulation (node-safe, deterministic), stepped by game.js. Skirmish switches: state.opts = { wonder, desert }.
import { hypot } from './dmath.js';
import { PLAYER, BUILDINGS, UNITS, PRICES, WEAPONS, MONTH_SECONDS, MAP_W, MAP_H, RESEARCH, FIRE_ARROW } from './defs.js';
import { rand, emit, pushMsg, foe, ally, foesOf, damageBuilding, damageUnit, removeBuilding, rlvl, idx, inBounds, storeCap, storeUsed, humansOf, asHuman } from './core.js';
import { lordName, traitOf } from './enemy-ai.js';

export const gap = (a, b) => Math.max(Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w), Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h), 0);
const rectD = (x, y, b) => hypot(Math.max(b.x - x, 0, x - (b.x + b.w)), Math.max(b.y - y, 0, y - (b.y + b.h)));

// ---------- fire ----------
// Soldiers who attack a wooden building set it alight sooner or later, and so do siege stones once Naphtha is researched.
// A fire burns FIRE.life seconds, eats FIRE.dps of the building's health a second and can leap to a neighbour. Wells
// nearby put it out: each one counts (up to three). Since state.roster 12 a well does nothing by itself: people run to it for
// buckets (bucket-chain.js), and water in the pipes does not put a fire out either.
export const FLAMMABLE = new Set(['hovel', 'woodcutter', 'granary', 'datefarm', 'wheatfarm', 'teafarm', 'goatfarm', 'camelyard', 'fishinghut', 'mill', 'bakery', 'stockpile', 'market', 'chaikhana', 'fletcher', 'tannery', 'spearmaker', 'blacksmith', 'armoury', 'barracks', 'mercpost', 'stables', 'siegeworks', 'palisade']);
export const FIRE = { life: 40, dps: 0.027, spread: 0.022, gap: 1, wellR: 10, well: 2.5, torch: 0.05, wet: 25,
  // the bucket chain: seconds of burning one bucket takes away, people at a fire, seconds to fill a bucket and to swing it, how much
  // faster than at work they run with an empty and a full one; tiles from the fire to a well, to a worker who is called and to the
  // campfire; how near enemy soldiers keep them away
  bucket: 4, crew: 5, fill: 1.2, swing: 0.4, run: 1.6, loaded: 1.35, reach: 24, call: 18, far: 45, danger: 4.5 };
export const bucketed = (state) => state.roster >= 12 || !!state.buckets;
export function openBuckets(state) { if (!bucketed(state)) state.buckets = true; } // a save from before the bucket chain, opened again (save.js)
export function ignite(state, b, by = -1) {
  if (!b || !FLAMMABLE.has(b.type) || b.fire || (b.wetT || 0) > state.time) return false;
  b.fire = { left: FIRE.life }; state.burning = (state.burning || 0) + 1;
  emit(state, { type: 'ignite', id: b.id, x: b.x + b.w / 2, y: b.y + b.h / 2, owner: b.owner });
  if (b.owner === PLAYER && state.time - (state.fireMsg ?? -99) > 25) {
    state.fireMsg = state.time;
    pushMsg(state, `Fire! Your ${BUILDINGS[b.type].label.toLowerCase()} is burning.${fought(state, b) ? ' The people run to the well.' : ' There is no well close enough to fight it.'}`, 'bad');
  }
  return true;
}
function wellsNear(state, b) { let n = b.pressure >= 60 ? 1 : 0; for (const w of state.buildings.values()) if (w.type === 'well' && w.owner === b.owner && gap(w, b) <= FIRE.wellR) n++; return Math.min(3, n); }
const fought = (state, b) => { if (!bucketed(state)) return wellsNear(state, b) > 0; for (const w of state.buildings.values()) if (w.type === 'well' && w.owner === b.owner && gap(w, b) <= FIRE.reach) return true; return false; };
function putOut(state, b, bucket = false) {
  b.fire = null; b.wetT = state.time + FIRE.wet;
  emit(state, { type: 'doused', x: b.x + b.w / 2, y: b.y + b.h / 2, bucket });
}
export function quench(state, b) { if (b.fire && (b.fire.left -= FIRE.bucket) <= 0) putOut(state, b, true); } // a bucket of water
function stepFires(state, dt) {
  if (!state.burning) return;
  let n = 0;
  for (const b of [...state.buildings.values()]) {
    if (!b.fire) continue;
    b.fire.left -= dt * (bucketed(state) ? 1 : 1 + wellsNear(state, b) * FIRE.well);
    if (b.fire.left <= 0) { putOut(state, b); continue; }
    if (rand(state) < FIRE.spread * dt * 4) { // a spark flies to one of the neighbours
      const near = []; for (const o of state.buildings.values()) if (o !== b && !o.fire && FLAMMABLE.has(o.type) && gap(o, b) <= FIRE.gap) near.push(o);
      if (near.length) ignite(state, near[Math.floor(rand(state) * near.length)]);
    }
    if (!damageBuilding(state, b.id, b.maxHp * FIRE.dps * dt)) n++;
  }
  state.burning = n;
}
// Torches: a slave sent against a wooden building lights it for certain after TORCH.time seconds beside it, then runs on to
// the next one within TORCH.next tiles (military.js torchRun). Torch in hand he sprints (military.js RUNNER) and ducks
// (defs.js TORCH_DUCK of the damage). One man can do it again and again, if he lives that long.
export const TORCH = { time: 2, next: 9 };
export const canBurn = (state, b) => !!b && FLAMMABLE.has(b.type) && !b.fire && !((b.wetT || 0) > state.time);
// naphtha pots (RESEARCH.naphtha): the stone that hits a building sets it and what stands against it on fire
export function naphthaHit(state, owner, b) { if (!b || !rlvl(state, owner, 'naphtha')) return; ignite(state, b, owner); for (const o of state.buildings.values()) if (o !== b && o.owner === b.owner && FLAMMABLE.has(o.type) && gap(o, b) <= 0 && rand(state) < 0.35) ignite(state, o, owner); }

// A burning arrow (RESEARCH.firearrows): the man it hits burns for a while. A second arrow keeps the fire going, it does not add another.
export function singe(state, shooter, t) {
  if (shooter?.kind !== 'archer' || UNITS[t.kind].siege || !rlvl(state, shooter.owner, 'firearrows')) return;
  t.singe = state.time + FIRE_ARROW.burn; state.singed = t.singe;
}
function stepSinged(state, dt) {
  if (!(state.singed > state.time)) return;
  for (const u of [...state.units.values()]) if (u.singe > state.time) damageUnit(state, u, FIRE_ARROW.dps * dt);
}

// ---------- pitch trenches ----------
// A ditch of pitch lies dark until an enemy steps in and a bowman of yours (or the keep) is near enough to light it; the fire
// then runs along the whole trench (how trenches join: trenches.js). Everyone hostile in it catches fire and keeps burning for PITCH.cling seconds. One use: the pitch is gone afterwards.
export const PITCH = { burn: 9, dps: 17, cling: 3.5, siege: 1.6, reach: 0.95, archer: 12, keep: 14, run: 0.12 };
export function lightPitch(state, b, delay = 0) {
  if (!b || b.type !== 'pitch' || b.lit) return false;
  const q = [[b, delay]], seen = new Set([b.id]);
  while (q.length) {
    const [c, d] = q.shift(); c.lit = state.time + d;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = c.x + dx, y = c.y + dy; if (!inBounds(x, y)) continue; const o = state.buildings.get(state.map.occ[idx(x, y)]); if (o && o.type === 'pitch' && o.owner === b.owner && !o.lit && !seen.has(o.id)) { seen.add(o.id); q.push([o, d + PITCH.run]); } }
  }
  emit(state, { type: 'ignite', id: b.id, x: b.x + 0.5, y: b.y + 0.5, owner: b.owner });
  return true;
}
function stepPitch(state, dt) {
  let any = null; for (const b of state.buildings.values()) if (b.type === 'pitch') (any || (any = [])).push(b);
  if (!any && !(state.aflame > state.time)) return;
  any = any || [];
  const foes = []; for (const u of state.units.values()) if (u.kind !== 'peasant' && u.hp > 0) foes.push(u);
  for (const b of any) {
    if (b.lit) {
      if (state.time < b.lit) continue;
      if (state.time > b.lit + PITCH.burn) { removeBuilding(state, b.id); continue; }
      continue;
    }
    if (!foes.some((u) => foe(state, b.owner, u.owner) && wades(state, b, u.x, u.y))) continue;
    const k = state.buildings.get(state.keepId[b.owner]);
    if ((k && rectD(b.x + 0.5, b.y + 0.5, k) < PITCH.keep) || foes.some((u) => u.owner === b.owner && UNITS[u.kind].ranged && !UNITS[u.kind].siege && hypot(u.x - b.x, u.y - b.y) < PITCH.archer * (u.kind === 'archer' && rlvl(state, u.owner, 'firearrows') ? FIRE_ARROW.pitch : 1))) lightPitch(state, b);
  }
  // burns: each enemy once, however many burning tiles he stands between
  for (const u of foes) {
    let hot = false; for (const b of any) if (b.lit && state.time >= b.lit && state.time <= b.lit + PITCH.burn && foe(state, b.owner, u.owner) && Math.abs(u.x - b.x - 0.5) < PITCH.reach && Math.abs(u.y - b.y - 0.5) < PITCH.reach) { hot = true; break; }
    if (hot) { u.burn = state.time + PITCH.cling; state.aflame = u.burn + 0.5; }
    if (u.burn > state.time) damageUnit(state, u, PITCH.dps * dt * (UNITS[u.kind].siege ? PITCH.siege : 1));
  }
}

// ---------- repairs ----------
// Half the building's price for what is missing, paid at once; the masons then need up to 20 seconds. Not while it is
// burning or under attack.
export const REPAIR = { share: 0.5, calm: 8, rate: 0.05, keepStone: 80 };
export function repairInfo(state, b) {
  const miss = b ? 1 - b.hp / b.maxHp : 0; if (miss < 0.01 || b.type === 'canal' || b.type === 'pitch') return { ok: false, done: true };
  const base = b.type === 'keep' ? { stone: REPAIR.keepStone * (b.ark ? 2 : 1) / REPAIR.share } : BUILDINGS[b.type].cost, cost = {};
  for (const r in base) { const n = Math.ceil(base[r] * miss * REPAIR.share * (b.cells || 1)); if (n > 0) cost[r] = n; }
  const out = { ok: false, cost, mending: b.mend > 0 };
  if (b.mend > 0) out.reason = 'The masons are at work';
  else if (b.fire) out.reason = 'Put the fire out first';
  else if (state.time - (b.lastHit ?? -99) < REPAIR.calm) out.reason = 'Not while it is under attack';
  else if (Object.keys(cost).some((r) => (state.res[r] || 0) < cost[r])) out.reason = 'Not enough resources';
  else out.ok = true;
  return out;
}
export function repair(state, b) {
  const i = repairInfo(state, b); if (!i.ok) return i;
  for (const r in i.cost) state.res[r] -= i.cost[r];
  b.mend = b.maxHp - b.hp; emit(state, { type: 'repair', x: b.x + b.w / 2, y: b.y + b.h / 2, owner: b.owner }); return i;
}
export function damaged(state) { const out = []; for (const b of state.buildings.values()) if (b.owner === PLAYER && !repairInfo(state, b).done && !(b.mend > 0)) out.push(b); return out; }
export function repairAll(state) { // walls, towers and gates first
  let n = 0, left = 0; for (const b of damaged(state).sort((a, b) => (BUILDINGS[b.type].cat === 'castle') - (BUILDINGS[a.type].cat === 'castle'))) if (repair(state, b).ok) n++; else left++;
  return { n, left };
}
function stepRepairs(state, dt) {
  for (const b of state.buildings.values()) {
    if (!(b.mend > 0)) continue;
    const n = Math.min(b.mend, b.maxHp * REPAIR.rate * dt, b.maxHp - b.hp); b.hp += n; b.mend -= n; if (b.hp >= b.maxHp - 0.01 || n <= 0) b.mend = 0;
  }
  // a rival lord's masons patch his castle between battles, with his own stone
  for (const ai of state.ais || []) {
    if (!ai || ai.dead || ai.raid || (ai.mendT = (ai.mendT || 0) - dt) > 0) continue;
    ai.mendT = 4;
    for (const b of state.buildings.values()) {
      if (b.owner !== ai.owner || b.hp >= b.maxHp * 0.98 || b.fire || b.mend > 0 || state.time - (b.lastHit ?? -99) < 30) continue;
      const stone = Math.max(1, Math.ceil(b.maxHp * 0.15 / 120)); if (ai.res.stone < stone + 10) break;
      ai.res.stone -= stone; b.mend = Math.min(b.maxHp - b.hp, b.maxHp * 0.15); break;
    }
  }
}

// ---------- the monument victory ----------
// A lord whose monument stands can proclaim his city the Pearl of the Silk Road. Hold the monument for WONDER.time seconds
// and the war is won; the other lords drop everything to stop him.
export const WONDER = { time: 18 * MONTH_SECONDS, people: 60, cost: { wood: 150, stone: 200, gold: 1000 } };
export const monumentOf = (state, o) => { for (const b of state.buildings.values()) if (b.owner === o && BUILDINGS[b.type].monument) return b; return null; };
export function wonderInfo(state, owner = PLAYER) {
  const m = monumentOf(state, owner), w = state.wonders && state.wonders[owner], out = { ok: false, cost: WONDER.cost, left: w ? w.left : null };
  if (!state.opts || !state.opts.wonder) out.reason = 'Not in this battle';
  else if (w) out.reason = 'Proclaimed';
  else if (!m) out.reason = 'Build a monument first';
  else if (m.works<1) out.reason = 'Finish construction before proclaiming';
  else if (owner === PLAYER && (state.pop.total || 0) < WONDER.people) out.reason = `Needs ${WONDER.people} people in your city`;
  else { const res = owner === PLAYER ? state.res : state.ais[owner].res; if (Object.keys(WONDER.cost).some((r) => (res[r] || 0) < WONDER.cost[r])) out.reason = 'Not enough resources'; else out.ok = true; }
  return out;
}
export function proclaim(state, owner = PLAYER) {
  const i = wonderInfo(state, owner); if (!i.ok) return i;
  breakArmistices(state,owner);
  const res = owner === PLAYER ? state.res : state.ais[owner].res, m = monumentOf(state, owner); for (const r in WONDER.cost) res[r] -= WONDER.cost[r];
  (state.wonders || (state.wonders = {}))[owner] = { id: m.id, left: WONDER.time, told: WONDER.time };
  for (const ai of state.ais || []) if (ai && !ai.dead && foe(state, ai.owner, owner)) { ai.oldFocus = ai.focus; ai.focus = owner; ai.hold = false; ai.truce = 0; ai.lastAttackT = -1e4; }
  const what = BUILDINGS[m.type].label;
  pushMsg(state, owner === PLAYER ? `Your heralds proclaim the ${what} the Pearl of the Silk Road. Hold it for ${WONDER.time / MONTH_SECONDS} months and the war is won. Every rival will come for it!` : `${lordName(state, owner)} proclaims his ${what} the Pearl of the Silk Road. Destroy it within ${WONDER.time / MONTH_SECONDS} months or he wins the war!`, owner === PLAYER ? 'good' : 'bad');
  emit(state, { type: 'story', text: owner === PLAYER ? 'The Pearl of the Silk Road' : `${lordName(state, owner)} reaches for victory` });
  return i;
}
function stepWonders(state, dt) {
  if (!state.wonders) return;
  for (const k in state.wonders) {
    const o = +k, w = state.wonders[k], name = o === PLAYER ? 'Your' : lordName(state, o) + "'s";
    if (!state.buildings.has(w.id) || !state.buildings.has(state.keepId[o])) {
      delete state.wonders[k]; pushMsg(state, `${name} monument has fallen. The war goes on.`, foe(state, PLAYER, o) ? 'good' : 'bad');
      for (const ai of state.ais || []) if (ai && ai.focus === o) ai.focus = ai.oldFocus;
      continue;
    }
    w.left -= dt;
    for (const t of [180, 60, 20]) if (w.left <= t && w.told > t) { w.told = t; pushMsg(state, `${name} monument: ${t >= 60 ? t / 60 + ' minute' + (t > 60 ? 's' : '') : t + ' seconds'} until the war is decided.`, foe(state, PLAYER, o) ? 'bad' : 'good'); }
    if (w.left > 0 || state.over) continue;
    const won = ally(state, PLAYER, o); state.over = won ? 'win' : 'lose';
    state.endWhy = won ? 'Your monument still stands, and caravans from every land carry your name. The rival lords lay down their banners.' : `${lordName(state, o)}'s monument still stands. The desert bows to him, and your banner comes down.`;
  }
}
function aiWonder(state, ai) { // a rich rival far into the war tries it himself
  if (!state.opts || !state.opts.wonder || state.time < 1500 || ai.attacks < 5 || ai.raid || ai.res.gold < WONDER.cost.gold + 400) return;
  if (wonderInfo(state, ai.owner).ok && rand(state) < 0.02) proclaim(state, ai.owner);
}

// ---------- letters from the rival lords: tribute, offers, taunts ----------
export function say(state, ai, what, to) { // to: only that player reads it
  // a line in the lord's own voice (enemy-ai.js TRAITS)
  if (state.mission || !ai || state.time - (ai.sayT ?? -99) < 45) return;
  const L = traitOf(ai).lines[what]; if (!L) return;
  ai.sayT = state.time; const line = L[Math.floor(rand(state) * L.length)]; if (to === undefined || to === PLAYER) pushMsg(state, line, 'lord', { name: lordName(state, ai.owner), owner: ai.owner });
}
export const LETTER = { first: 330, every: 260, wait: 40, truce: 200 };
function stepLetters(state) {
  if (state.mission || !state.ais || state.humans) return; // no letters online
  const ask = state.ask;
  if (ask) { if (state.time > ask.until || !foesOf(state, PLAYER).includes(ask.from)) answer(state, false); return; }
  if (state.askT === undefined) state.askT = LETTER.first + rand(state) * 120;
  if (state.time < state.askT) return;
  state.askT = state.time + LETTER.every + rand(state) * 200;
  const from = state.ais.filter((a) => a && !a.dead && foe(state, PLAYER, a.owner) && !a.raid && !(a.truce > state.time) && !(state.wonders && (state.wonders[PLAYER] || state.wonders[a.owner]))); if (!from.length) return;
  const ai = from[Math.floor(rand(state) * from.length)], T = traitOf(ai), name = lordName(state, ai.owner), five = (n) => Math.round(n / 5) * 5;
  if (rand(state) < T.trader) { // he offers goods for gold
    const r = ['stone', 'wood', 'iron'][Math.floor(rand(state) * 3)], n = { stone: 60, wood: 80, iron: 20 }[r], gold = five(PRICES[r][0] / 5 * n * 0.75);
    state.ask = { from: ai.owner, kind: 'offer', give: { gold }, get: { [r]: n }, until: state.time + LETTER.wait, text: `${name} offers you ${n} ${r} for ${gold} gold. War is war, but business is business.`, yes: `Buy (${gold} gold)`, no: 'Decline' };
  } else {
    const gold = five(Math.min(600, 60 + state.time / 60 * 12));
    state.ask = { from: ai.owner, kind: 'tribute', give: { gold }, until: state.time + LETTER.wait, text: `${name} demands ${gold} gold. Pay, and his army leaves you alone for ${Math.round(LETTER.truce / 60 * 10) / 10} minutes. Refuse, and it comes sooner.`, yes: `Pay ${gold} gold`, no: 'Refuse' };
  }
  emit(state, { type: 'letter', owner: ai.owner });
}
export function answer(state, yes) {
  const a = state.ask; if (!a) return { ok: false };
  const ai = state.ais[a.from];
  if (yes) {
    for (const r in a.give) if ((state.res[r] || 0) < a.give[r]) return { ok: false, reason: `Not enough ${r}` };
    if (a.get) for (const r in a.get) if (storeUsed(state, 'stockpile') + a.get[r] > storeCap(state, 'stockpile')) return { ok: false, reason: 'Your stockpile has no room for it' };
    for (const r in a.give) { state.res[r] -= a.give[r]; if (ai && r === 'gold') ai.res.gold += a.give[r]; }
    if (a.get) for (const r in a.get) state.res[r] = (state.res[r] || 0) + a.get[r];
  }
  state.ask = null; if (!ai) return { ok: true };
  ai.sayT = -99;
  if (a.kind === 'tribute') { if (yes) { ai.truce = armistice(state, PLAYER, ai.owner, LETTER.truce); (state.pacts ||= []).push({from:PLAYER,to:ai.owner,kind:'tribute',start:state.time,end:ai.truce,next:ai.truce}); say(state, ai, 'paid'); } else { ai.lastAttackT -= 80; say(state, ai, 'refused'); } }
  return { ok: true };
}

// ---------- the desert: sandstorms, locusts, rain ----------
export const DESERT = { first: 300, every: 240, storm: 32, stormRange: 0.7, stormWork: 0.7, locusts: 0.65 };
export const storming = (state) => !!(state.storm && state.storm > state.time);
export function scheduledWeather(state){
  const schedule=state.mod?.weather;
  if(!schedule||!state.opts?.desert)return;
  const front=schedule[state.nextFront||0];
  if(front&&state.time+1e-8>=front.at){
    state.nextFront=(state.nextFront||0)+1;
    applyWeather(state,front.type);
  }
}
function stepDesert(state) {
  if (!state.opts?.desert||state.mod?.weather) return;
  if (state.skyT === undefined) state.skyT = DESERT.first + rand(state) * 180;
  if (state.time < state.skyT) return;
  state.skyT = state.time + DESERT.every + rand(state) * 240;
  const roll=rand(state);
  const fields=[...state.buildings.values()].some(b=>b.fields?.length);
  applyWeather(state,roll<.45||!fields?'storm':roll<.75?'locusts':'rain');
}
export function applyWeather(state,type){
  const farms=[...state.buildings.values()].filter(b=>b.fields?.length);
  if(type!=='locusts'){
    state.storm=Math.min(state.storm||0,state.time);
    state.snowUntil=Math.min(state.snowUntil||0,state.time);
    state.rainUntil=Math.min(state.rainUntil||0,state.time);
  }
  if(type==='snow'){
    state.snowStart=state.time;
    state.snowUntil=state.time+38;
    emit(state,{type:'snow'});
    pushMsg(state,'Snow is falling. Cold air slows spoilage in the granaries.','info');
  }else if(type==='storm'){
    state.storm = state.time + DESERT.storm; emit(state, { type: 'storm' });
    pushMsg(state, 'A sandstorm rolls in! Bowmen see a third less far and everyone works slower until it passes.', 'warn');
  } else if (type==='locusts') {
    let mine = 0; for (const b of farms) for (const f of b.fields) if (rand(state) < DESERT.locusts) { f.g = 0; if (b.owner === PLAYER) mine++; }
    emit(state, { type: 'locusts' }); pushMsg(state, mine ? 'Locusts! The swarm has eaten most of your fields bare. Goats, fish and what lies in the granary are safe.' : 'A swarm of locusts passes over the desert.', mine ? 'bad' : 'warn');
  } else {
    for (const b of farms) for (const f of b.fields) f.g = Math.min(1, f.g + 0.6);
    for (const b of state.buildings.values()) if (b.fire) b.fire.left = 0;
    state.rainUntil = state.time + 24; emit(state, { type: 'rain' }); pushMsg(state, 'Rain over the desert! The fields ripen early and every fire is out.', 'good');
  }
}

// ---------- the mood of the streets: gardens against dungeons ----------
// Each garden: +1 popularity a month, your soldiers strike 3% harder, but people work 4% slower. A dungeon does the
// opposite. At most five of each count.
export const FEAR = { max: 5, pop: 1, work: 0.04, dmg: 0.03 };
export function countFear(state) { let g = 0, d = 0; for (const b of state.buildings.values()) if (b.owner === PLAYER) { if (b.type === 'garden') g += inBloom(state, b) ? 1 : 0; else if (b.type === 'dungeon') d++; } state.joy = Math.min(FEAR.max, g) - Math.min(FEAR.max, d); return state.joy; }

// ---------- caravans on the Silk Road ----------
// A market can send one caravan at a time: up to 100 of one good, paid on return at a better price than the market's. The
// further the city, the better the price and the likelier robbers are to take it.
export const ROUTES = { bukhara: { label: 'Bukhara', months: 2, gain: 1.2, risk: 0.04 }, samarkand: { label: 'Samarkand', months: 4, gain: 1.35, risk: 0.09 }, changan: { label: "Chang'an", months: 8, gain: 1.55, risk: 0.15 } };
export const CARAVAN_MAX = 100;
// a caravan that knows the stars (RESEARCH.starcharts) travels by night: sooner home, and harder for robbers to find
export const roadOf = (state, to) => { const R = ROUTES[to], n = rlvl(state, PLAYER, 'starcharts'); return n ? { ...R, months: R.months * (1 - RESEARCH.starcharts.per * n), risk: R.risk * (1 - .35 * n) } : R; };
const markets = (state) => { let n = 0; for (const b of state.buildings.values()) if (b.owner === PLAYER && (b.type === 'market' || b.type === 'bazaar')) n++; return n; };
export const routeGold = (res, n, to) => Math.round(PRICES[res][1] / 5 * n * ROUTES[to].gain);
export function sendCaravan(state, res, n, to) {
  const R = ROUTES[to] && roadOf(state, to); n = Math.min(CARAVAN_MAX, Math.floor(n / 5) * 5);
  if (!R || !PRICES[res] || WEAPONS.includes(res)) return { ok: false, reason: 'Caravans do not carry that' };
  if ((state.caravans || []).length >= markets(state)) return { ok: false, reason: markets(state) ? 'Your caravan is on the road. Another market can send another one' : 'Build a market first' };
  if (n < 5 || (state.res[res] || 0) < n) return { ok: false, reason: `Not enough ${res}` };
  state.res[res] -= n; (state.caravans || (state.caravans = [])).push({ res, n, to, back: state.time + R.months * MONTH_SECONDS, gold: routeGold(res, n, to), lost: rand(state) < R.risk });
  return { ok: true };
}
function stepCaravans(state) {
  const C = state.caravans; if (!C || !C.length) return;
  for (let i = C.length - 1; i >= 0; i--) {
    const c = C[i]; if (state.time < c.back) continue; C.splice(i, 1);
    if (c.lost) { pushMsg(state, `Robbers fell on your caravan to ${ROUTES[c.to].label}. ${c.n} ${c.res} are lost.`, 'bad'); continue; }
    state.res.gold += c.gold; pushMsg(state, `Your caravan is back from ${ROUTES[c.to].label}: ${c.n} ${c.res} sold for ${c.gold} gold.`, 'good');
    for (const b of state.buildings.values()) if (b.owner === PLAYER && (b.type === 'market' || b.type === 'bazaar')) { emit(state, { type: 'caravan', x: b.x + b.w / 2, y: b.y + b.h / 2, gold: c.gold }); break; }
  }
}

// A worksite is vulnerable before dedication. Once paid for, the guilds
// finish it without another order. Effects and victory require a live site.
export function stepLandmarks(state,dt){
  for(const lord of state.lords){
    if(!lord.site || lord.fallen)continue;
    const b=state.buildings.get(lord.site);
    if(!b || b.owner!==lord.owner)continue;
    if(b.works<1){
      b.works=Math.min(1,b.works+dt*siteRate(b));
      if(b.works===1){
        const label=BUILDINGS[b.type].label;
        pushMsg(state,`${b.owner===PLAYER?'Your city':lordName(state,b.owner)} completed ${label}.`,b.owner===PLAYER?'good':'info');
        emit(state,{type:'build',id:b.id,x:b.x+b.w/2,y:b.y+b.h/2});
      }
    }else if(b.type==='sultanhan'){
      b.toll=(b.toll||0)+dt;
      if(b.toll>=10){
        const purse=isHuman(state,b.owner)?purseOf(state,b.owner):state.ais[b.owner];
        const count=Math.floor(b.toll/10);
        b.toll-=10*count;
        if(purse)purse.res.gold+=count*(b.road?6:3);
      }
    }
  }
}

// ---------- step: four times a second ----------
const TICK = 0.25;
export function stepRealm(state, dt) {
  state.realmT = (state.realmT || 0) + dt; if (state.realmT < TICK) return;
  const t = state.realmT; state.realmT = 0;
  stepLandmarks(state,t);
  stepFires(state, t); stepPitch(state, t); stepSinged(state, t); stepRepairs(state, t); stepWonders(state, t); for (const o of humansOf(state)) asHuman(state, o, () => stepCaravans(state));
  state.slowT = (state.slowT || 0) + t; if (state.slowT < 1) return; state.slowT = 0;
  for (const o of humansOf(state)) asHuman(state, o, () => countFear(state)); stepDesert(state); stepLetters(state);
  for (const ai of state.ais || []) if (ai && !ai.dead) aiWonder(state, ai);
}
