import { readySite } from './civilizations.js';
import { societyOf, stageOf } from './town.js';
// Research (Warcraft 3 style) and the Ark Citadel keep upgrade.
// state.research[owner][key] = level reached; a building that studies carries b.res = { k, t, T, cost }.
// Effects are read where they apply: military.js (damage, armour, range), economy.js (work speed), core.js (masonry).
import { PLAYER, BUILDINGS, RESEARCH, ARK_KEEP, TERRAIN, MONUMENTS } from './defs.js';
import { pushMsg, rlvl, emit, idx, inBounds, evictUnits } from './core.js';

const ROMAN = ['', 'I', 'II', 'III', 'IV'];
export const roman = (n) => ROMAN[n] || String(n);
const has = (res, cost) => { for (const k in cost) if ((res[k] || 0) < cost[k]) return false; return true; };
const keepOf = (state, o) => state.buildings.get(state.keepId[o]);
export const hasArk = (state, o) => { const k = keepOf(state, o); return !!(k && k.ark); };
// Where research happens: soldiers' arms at the blacksmith, engines at the siege workshop, the rest at the observatory and the
// university, each line at its own site (RESEARCH[k].site). Battles begun before state.roster 7 keep the old order: the army's
// studies at the observatory, the town's at the university (RESEARCH[k].before), and none of the lines that came later.
// A university makes every study of its lord UNIVERSITY_SPEED times as fast.
export const RESEARCH_SITES = { blacksmith: 'smiths', siegeworks: 'engineers', observatory: 'astronomers', university: 'scholars' };
export const forged = (state) => state.roster >= 7;
export const studyOf = (state, key) => { const R = RESEARCH[key]; return !R || R.since && !(state.roster >= R.since) ? null : forged(state) || !R.before ? R : { ...R, ...R.before }; };
// Ulugh Beg's Observatory is a second seat for the astronomers: once it stands, it takes on the observatory's studies as well.
export const seatOf = (state, b) => !b ? '' : b.type === 'ulughbeg' ? forged(state) && b.works === 1 ? 'observatory' : '' : RESEARCH_SITES[b.type] && (forged(state) || b.type === 'observatory' || b.type === 'university') ? b.type : '';
export const studiesAt = (state, b) => { const seat = seatOf(state, b); return seat ? Object.keys(RESEARCH).filter((k) => studyOf(state, k)?.site === seat) : []; };
export const UNIVERSITY_SPEED = 1.25;
// the Great Madrasa's masters: every study faster and cheaper, and tier III without the Ark (MONUMENTS.madrasa)
export const hasMadrasa = (state, o) => { for (const b of state.buildings.values()) if (b.owner === o && b.type === 'madrasa') return true; return false; };
export const researchSpeed = (state, o) => {
  let k=1;
  for (const b of state.buildings.values())if(b.owner===o&&b.type==='university'){k=UNIVERSITY_SPEED;break;}
  return k*(hasMadrasa(state,o)?MONUMENTS.madrasa.speed:readySite(state,o,'ulughbeg')?1.25:1)*(state.mod?.research??1);
};
export const studySpeed = (state, b) => researchSpeed(state, b.owner) * (1 + .10 * (stageOf(b) - 1) + .002 * (societyOf(state, b.owner)?.education || 0));
// a building of this lord already busy with this line (only one research of a kind at a time)
function busyWith(state, o, key) { for (const b of state.buildings.values()) if (b.owner === o && b.res && b.res.k === key) return b; return null; }

// can `owner` start the next level of `key` in building b? { ok, reason, level, cost, time }
export function researchInfo(state, b, key, owner = PLAYER) {
  const R = studyOf(state, key), lv = rlvl(state, owner, key), next = lv + 1;
  if (!R) return { level: lv, next, max: 0, cost: null, time: 0, ok: false, reason: 'Not known in this battle' };
  const md = hasMadrasa(state, owner), rc = R.cost[lv] || null, cost = rc && md ? Object.fromEntries(Object.entries(rc).map(([k, v]) => [k, Math.round(v * MONUMENTS.madrasa.cost)])) : rc;
  const out = { level: lv, next, max: R.levels, cost, time: R.time[lv] || 0, ok: false, reason: '' };
  if (lv >= R.levels) { out.reason = 'Fully researched'; return out; }
  if (R.requires && !rlvl(state, owner, R.requires)) { const first = studyOf(state, R.requires); out.reason = `Requires ${first.label} I${first.site === R.site ? '' : ` (${BUILDINGS[first.site].label.toLowerCase()})`}`; return out; }
  if (!b || b.owner !== owner || seatOf(state, b) !== R.site) { out.reason = `Studied at the ${BUILDINGS[R.site].label.toLowerCase()}`; return out; }
  if (b.res) { out.reason = b.res.k === key ? 'Researching…' : `The ${RESEARCH_SITES[R.site]} are busy with another study`; return out; }
  if (busyWith(state, owner, key)) { out.reason = 'Already being researched'; return out; }
  if (next >= 3 && !hasArk(state, owner) && !md) { out.reason = 'Tier III needs the Ark Citadel (upgrade your keep)'; return out; }
  if (owner === PLAYER && !has(state.res, out.cost)) { out.reason = 'Not enough resources'; return out; }
  out.ok = true; return out;
}
export function startResearch(state, b, key, owner = PLAYER) {
  const i = researchInfo(state, b, key, owner); if (!i.ok) return { ok: false, reason: i.reason };
  if (owner === PLAYER) for (const k in i.cost) state.res[k] -= i.cost[k];
  b.res = { k: key, t: 0, T: i.time, cost: i.cost };
  return { ok: true };
}
export function cancelResearch(state, b) {
  if (!b || !b.res) return false;
  if (b.owner === PLAYER) for (const k in b.res.cost) state.res[k] = (state.res[k] || 0) + b.res.cost[k];
  b.res = null; return true;
}
export function stepResearch(state, dt) {
  for (const b of state.buildings.values()) {
    if (!b.res) continue;
    b.res.t += dt * studySpeed(state, b); if (b.res.t < b.res.T) continue;
    const key = b.res.k, o = b.owner; b.res = null;
    const r = state.research || (state.research = {}), mine = r[o] || (r[o] = {});
    mine[key] = (mine[key] || 0) + 1;
    if (o === PLAYER) { pushMsg(state, `Research complete: ${studyOf(state, key).label} ${roman(mine[key])}.`, 'good'); emit(state, { type: 'research', key, level: mine[key] }); }
  }
}

// ---------- the Ark Citadel: an upgrade of the lord's keep ----------
// the Ark's plot: a clear ARK_KEEP.size square that takes in the keep, as centred on it as the ground allows
// (no other building, water, rock or the campfire). Returns { x, y } or { blockers: [types] } for the nearest try.
export function arkPlot(state, k) {
  const N = ARK_KEEP.size, cf = k.owner === PLAYER ? state.campfire : null, tries = [];
  for (let oy = -(N - k.h); oy <= 0; oy++) for (let ox = -(N - k.w); ox <= 0; ox++) tries.push([ox, oy, Math.abs(ox + (N - k.w) / 2) + Math.abs(oy + (N - k.h) / 2)]);
  tries.sort((a, b) => a[2] - b[2]);
  let first = null;
  for (const [ox, oy] of tries) {
    const x0 = k.x + ox, y0 = k.y + oy, block = new Set(); let bad = false;
    for (let y = y0; y < y0 + N && !bad; y++) for (let x = x0; x < x0 + N; x++) {
      if (!inBounds(x, y)) { bad = true; break; }
      const i = idx(x, y), t = state.map.terrain[i], id = state.map.occ[i];
      if (t === TERRAIN.WATER || t === TERRAIN.ROCK) bad = true;
      if (cf && x === cf.x && y === cf.y) bad = true;
      if (id && id !== k.id) { const b = state.buildings.get(id); block.add(b ? (BUILDINGS[b.type] || {}).label || b.type : 'building'); }
    }
    if (bad) continue;
    if (!block.size) return { x: x0, y: y0 };
    if (!first) first = [...block];
  }
  return { blockers: first || [] };
}
export function arkInfo(state, owner = PLAYER) {
  const k = keepOf(state, owner), cost = BUILDINGS.ark.cost;
  if (!k) return { ok: false, reason: 'No keep' };
  if (k.development) return { ok: false, reason: 'Wait for the keep upgrade to finish.', cost };
  if (k.ark) return { ok: false, done: true, reason: 'Already the Ark Citadel' };
  if (owner === PLAYER && state.allow && !state.allow.has('ark')) return { ok: false, reason: 'Not yet available in this battle', cost };
  const plot = arkPlot(state, k);
  if (plot.blockers) return { ok: false, cost, reason: plot.blockers.length ? `The Ark needs a clear ${ARK_KEEP.size}x${ARK_KEEP.size} plot around the keep. In the way: ${plot.blockers.slice(0, 3).join(', ')}` : `No room for a ${ARK_KEEP.size}x${ARK_KEEP.size} citadel around this keep` };
  if (owner === PLAYER && !has(state.res, cost)) return { ok: false, reason: 'Not enough resources', cost };
  return { ok: true, cost, plot };
}
// Once the keep is the Ark Citadel its entrance stair comes down where the campfire stood (two tiles in front of the
// old keep): the fire moves out to the first clear tile in front of the citadel's plot, centred on the stair, so the
// people gathering there stand at the foot of the stair instead of on it. The fire object is moved in place, so
// state.fires (online games) follows it.
export function moveCampfireForArk(state, k) {
  const cf = k.owner === PLAYER ? state.campfire : null; if (!cf) return;
  const wx = k.x + Math.floor(k.w / 2), wy = k.y + k.h + 2; // ~1.8 tiles past the stair foot: room for the ring of people
  for (let r = 0; r <= 4; r++) for (let dy = 0; dy <= r; dy++) for (const dx of r ? [0, ...Array.from({ length: r }, (_, i) => [i + 1, -(i + 1)]).flat()] : [0]) {
    if (Math.max(Math.abs(dx), dy) !== r) continue;
    const x = wx + dx, y = wy + dy; if (!inBounds(x, y)) continue;
    const i = idx(x, y), t = state.map.terrain[i];
    if (state.map.occ[i] || t === TERRAIN.WATER || t === TERRAIN.ROCK) continue;
    cf.x = x; cf.y = y; return;
  }
}
export function upgradeKeep(state, owner = PLAYER) {
  const i = arkInfo(state, owner); if (!i.ok) return i;
  const k = keepOf(state, owner);
  if (owner === PLAYER) for (const r in i.cost) state.res[r] -= i.cost[r];
  k.ark = true; k.maxHp += ARK_KEEP.hp; k.hp += ARK_KEEP.hp;
  // the citadel takes its whole plot: the keep's footprint grows to the 7x7 square
  const N = ARK_KEEP.size; k.x = i.plot.x; k.y = i.plot.y; k.w = N; k.h = N;
  for (let y = k.y; y < k.y + N; y++) for (let x = k.x; x < k.x + N; x++) {
    const t = idx(x, y); state.map.occ[t] = k.id;
    if (state.map.terrain[t] === TERRAIN.PALM) { state.map.terrain[t] = TERRAIN.SAND; state.map.trees[t] = 0; state.mapVersion++; }
  }
  moveCampfireForArk(state, k);
  state.navVersion++; evictUnits(state, k);
  if (owner === PLAYER) pushMsg(state, 'Your keep rises as the Ark Citadel. Its bowmen now cover 9 tiles.', 'good');
  emit(state, { type: 'upgrade', id: k.id, what: 'ark', owner });
  return { ok: true };
}
