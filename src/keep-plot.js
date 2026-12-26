// The ground a keep takes when it rises: 5x5 tiles for its second level, 7x7 for the Ark Citadel (research.js).
import { PLAYER, BUILDINGS, TERRAIN, KEEP2 } from './defs.js';
import { idx, inBounds, evictUnits, removeBuilding, isHuman, asHuman, pushMsg } from './core.js';

// A clear N x N square that takes in the keep, as centred on it as the ground allows (no other building, water, rock or the
// campfire). paved: his own roads may lie there, the keep is built over them. Returns { x, y } or { blockers: [labels] } for the nearest try.
export function keepPlot(state, k, N, paved = false) {
  const cf = k.owner === PLAYER ? state.campfire : null, tries = [];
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
      if (id && id !== k.id) {
        const b = state.buildings.get(id); if (paved && b?.type === 'road' && b.owner === k.owner) continue;
        block.add(b ? (BUILDINGS[b.type] || {}).label || b.type : 'building');
      }
    }
    if (bad) continue;
    if (!block.size) return { x: x0, y: y0 };
    if (!first) first = [...block];
  }
  return { blockers: first || [] };
}
// The stair of an upper keep comes down where the campfire stood (two tiles in front of the old keep): the fire moves out to the
// first clear tile in front of the new plot, centred on the stair, so the people gathering there stand at the foot of the stair
// instead of on it. The fire object is moved in place, so state.fires (online games) follows it.
export function moveCampfire(state, k) {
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
// The keep takes the whole plot: palms fall, roads under it go, whoever stands there steps aside.
export function takePlot(state, k, { x: x0, y: y0 }, N) {
  for (let y = y0; y < y0 + N; y++) for (let x = x0; x < x0 + N; x++) {
    const t = idx(x, y), id = state.map.occ[t]; if (id && id !== k.id) removeBuilding(state, id);
    state.map.occ[t] = k.id;
    if (state.map.terrain[t] === TERRAIN.PALM) { state.map.terrain[t] = TERRAIN.SAND; state.map.trees[t] = 0; state.mapVersion++; }
  }
  k.x = x0; k.y = y0; k.w = N; k.h = N;
  moveCampfire(state, k);
  state.navVersion++; evictUnits(state, k);
}

// ---------- the second level ----------
// In battles begun before state.roster 8 it stood on the 3x3 tiles of the first, until such a save is opened again (openKeeps).
export const roomy = state => state.roster >= 8 || !!state.keepPlots;
export const secondPlot = (state, k) => keepPlot(state, k, KEEP2.size, true);
export const plotReason = ({ blockers }) => `The keep needs a clear ${KEEP2.size}x${KEEP2.size} plot. ` + (blockers.length ? 'In the way: ' + blockers.slice(0, 3).join(', ') : 'Rock, water or the edge of the map is too close.');
// Takes the ground if it is free. Otherwise the finished keep waits for it, and its lord is told once.
export function claimSecondPlot(state, k, job) {
  if (!roomy(state) || k.w >= KEEP2.size) return true;
  const claim = () => {
    const plot = secondPlot(state, k);
    if (!plot.blockers) { takePlot(state, k, plot, KEEP2.size); return true; }
    if (!job.waits && k.owner === PLAYER) pushMsg(state, plotReason(plot), 'warn');
    job.waits = true; return false;
  };
  return isHuman(state, k.owner) && k.owner !== PLAYER ? asHuman(state, k.owner, claim) : claim();
}
// A battle from before: keeps of the second level take their plot now, or as soon as it is clear.
export function openKeeps(state) {
  if (roomy(state)) return;
  state.keepPlots = true;
  for (const b of state.buildings.values()) if (b.type === 'keep' && !b.ark && b.stage === 2 && b.w < KEEP2.size) {
    b.development = { work: 1, seconds: 1, next: 2, widen: true };
    (state.developing ||= new Set()).add(b.id);
  }
}
