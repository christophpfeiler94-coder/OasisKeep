import { stepDiplomacy } from './diplomacy.js';
import { keepStores } from './stores.js';
// Glue: the only module the UI needs for game lifecycle.
import { createGame, pushMsg, opponent, removeBuilding, emit, humansOf, isHuman, takeSeat, foe, alive } from './core.js';
import { initEconomy, stepEconomy } from './economy.js';
import { initMilitary, stepMilitary, grantCompany } from './military.js';
import { readRules } from './mods.js';
import { initAI, stepAI, DEFAULT_DIFFICULTY, lordName } from './enemy-ai.js';
import { PLAYER } from './defs.js';
import { stepResearch } from './research.js';
import { layMarble } from './marble.js';
import { layRelics, RELICS } from './relics.js';
import { layBeasts } from './beasts.js';
import { stepRealm, scheduledWeather } from './realm.js';
import { useRules, LATEST } from './balance.js';
// difficulty: 'easy' | 'normal' | 'hard' (see DIFFICULTIES in enemy-ai.js), or one per rival as an array.
// online (net.js): opts.humans = the owners played by people, 0..n-1; difficulty then lists the computer lords after them (may be empty)
// opts: { map, teams } — map id from maps.js; teams per owner (default: every rival allied against you)
export function newGame(seed, difficulty = DEFAULT_DIFFICULTY, opts = {}) {
  const diffs = Array.isArray(difficulty) ? difficulty : [difficulty];
  const roster = opts.veins === false ? 10 : opts.beasts === false ? 13 : opts.balance === false ? 15 : opts.scarce === false || opts.mission ? 17 : opts.moats === false ? 18 : opts.relics === false ? 19 : opts.posts === false ? 20 : opts.trenches === false ? 21 : opts.streams === false ? 22 : LATEST; useRules(roster); // the numbers are in place before the first castle stands
  const s = createGame(seed, { map: opts.map, chart: opts.chart, houses:opts.houses, lords: opts.humans ? opts.humans.length + diffs.length : diffs.length + 1, teams: opts.teams, humans: opts.humans, me: opts.me, dunes: opts.dunes, veins: opts.veins, even: roster >= 16 && !opts.mission });
  s.roster = roster; // rival lords train Immortals and war drummers too (1), crossbowmen (2), and study goods wagons (3); attack and armour types (4, warfare.js), pack camels and rally flags on buildings (5), workers who mind what lies in which store (6), and soldiers' upgrades at the blacksmith, engines' at the siege workshop, and stockpiles that can be joined (7), a second keep on 5x5 tiles (8), siege engines that roll out of the workshop's lane (9), upgrades for bowmen at the fletcher (10), iron in outcrops of its own, where no quarry can stand (11, veins.js), people who run to the well for buckets when a building burns (12, bucket-chain.js), upgrades for spears at the spearmaker (13), the Animal Trainer with its Ramlaks, their spice and their tunnels (14, beasts.js), a third level that asks for marble (15, marble.js), rival lords who bring a war to its end with the numbers of balance.js (16), rival lords who give battle commands (17, cries.js), a poorer start (18), canals nobody crosses and only slaves fill in (19, moats.js; missions learn it in main.js), artifacts under the dunes (20, relics.js; likewise), three towers with three uses (21, towers.js; likewise), slanting pitch trenches that catch whoever wades across between two tiles (22, trenches.js; likewise), merchants' houses, baths and gardens that want water from an oasis (23, running-water.js; never in missions): absent or lower (from the start: a campaign places its first buildings under these rules) in battles saved or recorded before these existed, which play on as they were
  s.diff = diffs[0]; s.lordNames = opts.names || null;
  s.opts = opts.rules ? { ...opts.rules } : null; // skirmish rules: { wonder: monument victory, desert: storms, locusts, rain }
  if(opts.mod&&!s.humans)s.mod=readRules(opts.mod);
  initEconomy(s); initAI(s, diffs, opts.policies); initMilitary(s); layMarble(s); if (roster >= 20) layRelics(s); if (opts.beasts !== false) layBeasts(s);
  if(s.mod)for(const l of s.lords){
    const ai=s.ais[l.owner],stores=ai?ai.res:s.res;
    for (const [k,v] of Object.entries(s.mod.supplies||{})){
      const key=ai&&['bread','dates','fish','cheese'].includes(k)?'food':k;
      stores[key]=(stores[key]||0)+v;
    }
    if(s.mod.army)grantCompany(s,l,s.mod.army);
  }
  if(s.mod?.weather)scheduledWeather(s);
  keepStores(s);
  if (s.humans) takeSeat(s);
  return s;
}
// Advance simulation by dt seconds (callers use fixed dt <= 0.1; call several times per frame for speed-up).
export function step(state, dt) {
  if (state.over) return;
  useRules(state.roster);
  run(state, 'diplomacy', stepDiplomacy, dt);
  run(state, 'economy', stepEconomy, dt); run(state, 'rivals', stepAI, dt); run(state, 'military', stepMilitary, dt); run(state, 'research', stepResearch, dt); run(state, 'realm', stepRealm, dt); run(state, 'stores', keepStores, dt); state.time += dt;
  if (state.over) return; // the monument victory (realm.js)
  if(state.mod?.weather)scheduledWeather(state);
  // a lord whose keep falls is finished: his people scatter and his town burns
  for (const L of state.lords) if (!L.fallen && !state.buildings.has(state.keepId[L.owner])) { L.fallen = true; if (L.owner !== PLAYER || state.humans) fall(state, L); }
  if (state.humans) { // online the battle goes on until one side is left; a player whose keep has fallen may watch
    const left = state.lords.filter((L) => !L.fallen); if (left.some((a) => left.some((b) => opponent(state, a.owner, b.owner)))) return;
    state.over = left.length && !opponent(state, PLAYER, left[0].owner) ? 'win' : 'lose'; return;
  }
  if (state.lords[PLAYER].fallen) { state.over = 'lose'; pushMsg(state, 'Your keep has fallen.', 'bad'); }
  else if (!state.mission && !state.lords.some(l => !l.fallen && opponent(state,PLAYER,l.owner))) { state.over = 'win'; pushMsg(state, state.lords.length > 2 ? 'Every rival keep lies in ruins. Victory!' : 'The enemy keep lies in ruins. Victory!', 'good'); }
}
// each part of the simulation runs on its own: one throwing (a bug) must not stop the others, nor time itself.
// The first time a message turns up it is logged and kept in state.simErrors for the UI to show.
function run(state, tag, f, dt) {
  try { f(state, dt); } catch (e) {
    const key = tag + ': ' + (e && e.message); state.simErrors = state.simErrors || [];
    if (!state.simErrors.includes(key)) { state.simErrors.push(key); console.error('[Oasis Keep] ' + tag, e); }
  }
}
function fall(state, L) {
  if (L.owner === PLAYER) pushMsg(state, 'Your keep has fallen. You can watch the battle or leave it.', 'bad'); else pushMsg(state, `${lordName(state, L.owner)} has fallen! His keep lies in ruins and his men scatter.`, foe(state, PLAYER, L.owner) ? 'good' : 'bad');
  for (const u of [...state.units.values()]) if (u.owner === L.owner) { state.units.delete(u.id); emit(state, { type: 'death', id: u.id, kind: u.kind, owner: u.owner, x: u.x, y: u.y }); }
  for (const b of [...state.buildings.values()]) if (b.owner === L.owner) { b.paved = 0; removeBuilding(state, b.id, true); }
  if (state.ais && state.ais[L.owner]) state.ais[L.owner].dead = true;
}
// a fingerprint of everything that must be the same on every player's computer (net.js compares it every few seconds)
export function fingerprint(state) {
  let h = 2166136261; const f = new Float64Array(1), w = new Uint32Array(f.buffer);
  const add = (v) => { f[0] = v || 0; h = Math.imul(h ^ w[0], 16777619); h = Math.imul(h ^ w[1], 16777619); };
  add(state.seed); add(state.time); add(state.nextId);
  for (const u of state.units.values()) { add(u.id); add(u.x); add(u.y); add(u.hp); }
  for (const b of state.buildings.values()) { add(b.id); add(b.hp); add(b.owner); }
  for (const o of humansOf(state)) { const p = o === PLAYER ? state : state.purse[o]; for (const r in p.res) add(p.res[r]); add(p.pop.idle); add(p.pop.popularity); }
  for (const ai of state.ais || []) if (ai) for (const r in ai.res) add(ai.res[r]);
  for (const t of state.tunnels || []) { add(t.id); add(t.dug); add(t.until); add(t.worm ? t.worm.hp : 0); for (const m of t.men) { add(m.u.id); add(m.u.hp); add(m.at); } }
  if (state.relics) state.relics.sites.forEach((s, i) => { if (s.seen || s.gone) { add(i + 1); add(s.dug); add(s.seen); add(s.gone ? 1 : 0); add(Object.keys(RELICS).indexOf(s.kind)); } }); // nobody knows of the others yet
  for (const o in state.relics?.held) { add(+o); add(Object.keys(RELICS).indexOf(state.relics.held[o])); }
  return h >>> 0;
}
