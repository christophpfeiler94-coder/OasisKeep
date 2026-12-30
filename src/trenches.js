// How pitch trenches join. Where they lie side by side they are one ditch: a run, a corner, a crossing, and a broad field without
// islands of sand in it. Where they touch corner to corner (a line drawn at a slant) a slanting ditch leads from one to the other,
// across the corners of the two tiles beside them. The renderer cuts the ground, the planks and the pitch after this, and the rules
// know from it who stands in a trench (realm.js). Pure: no drawing, no state of its own.
import { MAP_W, MAP_H, TERRAIN } from './defs.js';

export const TRENCH = .268;                                  // half the width of the ditch, in tiles
// The eight ways out of a tile, in turn from one to the next: even ones over a side, odd ones over a corner. bit k of a tile's
// joins says that the ditch goes on that way.
export const WAYS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const SIDES = 1 | 4 | 16 | 64, SLANT = 1 / Math.SQRT2;
const inside = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
const at = (state, x, y) => inside(x, y) ? state.buildings.get(state.map.occ[y * MAP_W + x]) : null;
const trench = (state, x, y) => at(state, x, y)?.type === 'pitch';
// Beside a slanting ditch: open ground, or a town wall that runs along it. No ditch goes under a house, a road or water.
function free(state, x, y) {
  if (!inside(x, y)) return false;
  const t = state.map.terrain[y * MAP_W + x], b = at(state, x, y);
  return t !== TERRAIN.WATER && t !== TERRAIN.ROCK && (!b || b.type === 'wall' || b.type === 'palisade');
}
export function joins(state, x, y) {
  let m = 0; for (let k = 0; k < 8; k += 2) if (trench(state, x + WAYS[k][0], y + WAYS[k][1])) m |= 1 << k;
  for (let k = 1; k < 8; k += 2) {
    const [dx, dy] = WAYS[k]; if (!trench(state, x + dx, y + dy)) continue;
    const a = m >> (k - 1) & 1, b = m >> (k + 1 & 7) & 1;    // all four are trenches: the corner between them is open, too
    if (a && b || !a && !b && free(state, x + dx, y) && free(state, x, y + dy)) m |= 1 << k;
  }
  return m;
}
export const joined = (m, k) => (m >> (k & 7) & 1) === 1;
export const slanted = (m, k) => joined(m, k) && !joined(m, k - 1); // over the corner, with no trench beside it

// A slanting ditch that runs straight on through a tile: its banks run on as well, without the corners of a square standing out.
export const straight = (m) => !(m & SIDES) && ((m & 34) === 34 || (m & 136) === 136);

// How far inside the ditch a point lies, in tiles, negative outside. x and y count from the corner of the tile with these joins, and
// may lie a little beyond it, where a slanting ditch cuts the corners next door.
const box = (x, y, x0, x1, y0, y1) => Math.min(x - x0, x1 - x, y - y0, y1 - y);
export function ditch(m, x, y) {
  const lo = .5 - TRENCH, hi = .5 + TRENCH;
  const through = straight(m); let d = through ? -Infinity : box(x, y, lo, hi, lo, hi); if (!m) return d;
  for (let k = 0; k < 8; k++) if (m >> k & 1) {
    const [dx, dy] = WAYS[k];
    if (k & 1 && slanted(m, k)) {
      const u = x - .5, v = y - .5, along = (u * dx + v * dy) * SLANT;
      const back = through && joined(m, k + 4) ? along + Math.SQRT2 : along;
      d = Math.max(d, Math.min(TRENCH - Math.abs(u * dy - v * dx) * SLANT, back, Math.SQRT2 - along));
    } else d = Math.max(d, box(x, y, lo + Math.min(0, dx), hi + Math.max(0, dx), lo + Math.min(0, dy), hi + Math.max(0, dy)));
  }
  return d;
}
export const slants = (m) => m & ~SIDES;

// Who wades across a slanting ditch between two of its tiles stands on neither of them, and yet in the pitch (state.roster 22).
export const trenched = (state) => state.roster >= 22 || !!state.trenches;
export const openTrenches = (state) => { state.trenches = true; };
export function wades(state, b, x, y) {
  if (Math.floor(x) === b.x && Math.floor(y) === b.y) return true;
  if (Math.abs(x - b.x - .5) > .9 || Math.abs(y - b.y - .5) > .9 || !trenched(state) || trench(state, Math.floor(x), Math.floor(y))) return false;
  const m = joins(state, b.x, b.y); return slants(m) !== 0 && ditch(m, x - b.x, y - b.y) > 0;
}
