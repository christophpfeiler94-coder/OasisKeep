import { shelterBake } from './occlusion.js';
// One job per building type. Keep UV seams, lock moving cloth and reject folds.
// Return indices and an ambient lighting mask so every instance shares the original vertex buffers.
import { MeshoptSimplifier as S } from 'https://cdn.jsdelivr.net/npm/meshoptimizer@1.3.0/meshopt_simplifier.js';

// Houses of many small tiled pieces, where nearly every edge is a seam of the pattern: seams may be stitched and what is
// smaller than the error dropped. Their far level keeps a little more, so that lattices and glowing bars survive. The woodcutter's thatch is cut leaf by leaf and may lose more. Only the points where two materials meet stay apart, else one would be drawn with the other's picture.
// The numbers: how far (as a share of the building's size) the middle and the far level may stray, and the share of triangles the far one
// aims for. A rough hill forgives more than a lattice does. A fourth number is the share of the middle level, else .48: the date grove is full
// of round soil and fruit that thins out early.
const LOOSE = new Map([['fletcher', [.003, .0045, .27]], ['blacksmith', [.003, .0045, .27]], ['woodcutter', [.003, .01, .21]], ['quarry', [.003, .0045, .27]], ['marblequarry', [.003, .0045, .27]], ['excavator', [.003, .0045, .27]], ['garden', [.004, .010, .14, .40]], ['market', [.004, .010, .14, .37]], ['spearmaker', [.004, .010, .14, .40]], ['siegeworks', [.004, .010, .14, .40]], ['ironmine', [.0045, .012, .20]], ['datefarm', [.003, .006, .16, .36]], ['keep', [.0012, .0025, .30, .60]], ['keep2', [.003, .0045, .27]], ['arkkeep', [.003, .0045, .27]],
  ['hovel', [.003, .0045, .27]], ['hovel2', [.003, .0045, .27]], ['hovel3', [.003, .0045, .27]], ['kalyan', [.003, .008, .16]], ['shahizinda', [.003, .008, .16]]]);
// Models with much more detail close up than others of their size: from afar they need not cost more than those.
const FINE = { arkkeep: .6, keep2: .6, kalyan: .7, shahizinda: .7 };
for (const type of ['armoury', 'barracks', 'university', 'observatory']) for (const level of [2, 3]) { LOOSE.set(type + level, [.003, .0045, .27]); FINE[type + level] = level === 2 ? .8 : .7; } // tools/stonemason/
for (const type of ['mill', 'bakery', 'wheatfarm']) for (const level of ['', 2, 3]) { LOOSE.set(type + level, [.003, .0045, .27]); if (level) FINE[type + level] = .8; }
function keepMaterialsApart(position, tile, lock) {
  const first = new Map(), key = i => [0, 1, 2].map(k => Math.round(position[3 * i + k] * 4000)).join();
  const borders = new Set();
  for (let i = 0; i < lock.length; i++) { const k = key(i), layer = tile[4 * i + 2]; if (!first.has(k)) first.set(k, layer); else if (first.get(k) !== layer) borders.add(k); }
  for (let i = 0; i < lock.length; i++) if (borders.has(key(i))) lock[i] |= 2;
}

self.onmessage = async ({ data: { type, index, position, normal, uv, sway, tile, shade, sizes } }) => {
  await S.ready;
  const lock = new Uint8Array(position.length / 3);
  if (sway) for (let i = 0; i < lock.length; i++) lock[i] = sway[i * 4] >= 0;
  const crown = /^(crown-|bridge\d)/.test(type), loose = tile && (crown || LOOSE.has(type)); // tools/crowns/: masonry like the Stone Mason's
  if (loose) keepMaterialsApart(position, tile, lock);
  // Buildings of repeating tiles: keep the pattern straight rather than the soft shade
  if (tile) { uv = new Float32Array(lock.length * 2); for (let i = 0; i < lock.length; i++) { uv[2 * i] = tile[4 * i] / 30; uv[2 * i + 1] = tile[4 * i + 1] / 30; } }
  // Masonry keeps its own shade: a wall merged into one face would else take the dark of the corbels over all its length
  let look = uv, weights = [1, 1];
  if (shade) { weights = [1, 1, 1]; look = new Float32Array(lock.length * 3); for (let i = 0; i < lock.length; i++) { look[3 * i] = uv[2 * i]; look[3 * i + 1] = uv[2 * i + 1]; look[3 * i + 2] = shade[i]; } }
  const levels = (([mid, far, share, half = 0.48]) => [[half, mid], [share, far]])(loose ? LOOSE.get(type) || [.003, .0045, .27] : [0.003, 0.008, 0.18]).map(([ratio, error]) => {
    const target = Math.max(1200, Math.round(index.length / 3 * ratio * (FINE[type] || (crown ? .7 : 1)))) * 3;
    const [out] = S.simplifyWithAttributes(index, position, 3, look, weights.length, weights, lock, target, error, loose ? ['Permissive', 'PreserveFolds', 'Prune'] : ['PreserveFolds']);
    return out.length < index.length * 0.9 ? out : null;
  });
  // For Ultra, levels of its own (sizes: AFAR in render-quality.js): nothing may stray by more than about a pixel at the size where they take over, however many triangles
  // that saves. Four samples a pixel would shade each of several triangles in it.
  // Not for a building with one painted sheet: pieces joined across its seams would show the wrong part of the sheet.
  let from = index;
  const afar = !sizes || !loose && !shade ? null : sizes.map(pixels => {
    const [out] = S.simplifyWithAttributes(from, position, 3, look, weights.length, weights.map(w => w * .5), lock, 0, .8 / pixels, ['Permissive', 'Prune']);
    return from = out.length < from.length * .9 ? out : from;
  }).map(a => a.slice());
  const shelter = shelterBake(position, normal, index);
  self.postMessage({ type, levels, afar, shelter }, [shelter.buffer, ...(afar || []).map(a => a.buffer), ...levels.filter(Boolean).map(a => a.buffer)]);
};
