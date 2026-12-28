// What the land within 24 tiles of each keep holds, and how far the seats are apart. Counts places for a building as well as tiles.
// node tools/balance/land.mjs [--old] [--maps]      (frontier seeds 1-20; --maps: the hand-made maps)
import { pathToFileURL } from 'node:url';
import { createGame, canPlace } from '../../src/core.js';
import { useRules, LATEST } from '../../src/balance.js';
import { MAPS } from '../../src/maps.js';
import { TERRAIN as T, MAP_W, MAP_H, BUILDINGS } from '../../src/defs.js';
import { hypot } from '../../src/dmath.js';

const R = 24;
export function land(map, seed, lords, old = false) {
  useRules(old ? 15 : LATEST); const s = createGame(seed, { map, lords, even: !old }), t = s.map.terrain; s.roster = old ? 15 : LATEST; for (const k in s.res) s.res[k] = 1e6;
  return s.lords.map((L) => {
    const c = { wood: 0, soil: 0, stone: 0, iron: 0, water: 0 }, near = { wood: 99, soil: 99, stone: 99, iron: 99, water: 99 }, cx = L.x + 1.5, cy = L.y + 1.5;
    for (let y = Math.max(0, L.y - R); y < Math.min(MAP_H, L.y + R + 3); y++) for (let x = Math.max(0, L.x - R); x < Math.min(MAP_W, L.x + R + 3); x++) {
      const d = hypot(x + .5 - cx, y + .5 - cy), i = y * MAP_W + x; if (d > R) continue;
      const k = t[i] === T.PALM ? 'wood' : t[i] === T.FERTILE ? 'soil' : t[i] === T.WATER ? 'water' : t[i] === T.ROCK ? (s.map.ore[i] ? 'iron' : 'stone') : null; if (k) { c[k]++; near[k] = Math.min(near[k], d); }
    }
    const fit = (type) => { const used = new Set(), B = BUILDINGS[type]; let n = 0; for (let y = Math.max(0, L.y - R); y < Math.min(MAP_H - B.h, L.y + R); y++) next: for (let x = Math.max(0, L.x - R); x < Math.min(MAP_W - B.w, L.x + R); x++) { if (hypot(x + B.w / 2 - cx, y + B.h / 2 - cy) > R) continue; for (let b = 0; b < B.h; b++) for (let a = 0; a < B.w; a++) if (used.has((y + b) * MAP_W + x + a)) continue next; if (!canPlace(s, type, x, y, L.owner === 0 ? 0 : L.owner).ok) continue; n++; for (let b = 0; b < B.h; b++) for (let a = 0; a < B.w; a++) used.add((y + b) * MAP_W + x + a); } return n; };
    return { owner: L.owner, ...c, near, farms: fit('datefarm'), quarries: fit('quarry'), mines: fit('ironmine') };
  });
}
export const KEYS = ['wood', 'soil', 'stone', 'iron', 'water', 'farms', 'quarries', 'mines'];
export const spread = (seats, k) => { const v = seats.map((x) => x[k]); return { min: Math.min(...v), max: Math.max(...v), ratio: +(Math.min(...v) / Math.max(1, ...v)).toFixed(2) }; };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const old = process.argv.includes('--old'), list = process.argv.includes('--maps') ? Object.keys(MAPS).filter((m) => m !== 'frontier').map((m) => [m, 1, MAPS[m].rivals + 1]) : Array.from({ length: 20 }, (_, i) => ['frontier', i + 1, 4]);
  console.log('map/seed'.padEnd(16) + KEYS.map((k) => k.padStart(18)).join('') + '   farthest: soil stone iron wood');
  for (const [m, seed, n] of list) { const seats = land(m, seed, n, old); console.log((m === 'frontier' ? 'seed ' + seed : m).padEnd(16) + KEYS.map((k) => { const v = seats.map((x) => x[k]); return v.join('/').padStart(18); }).join('') + '   ' + ['soil', 'stone', 'iron', 'wood'].map((k) => Math.max(...seats.map((x) => x.near[k])).toFixed(0).padStart(5)).join('')); }
}
