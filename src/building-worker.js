import { shelterBake } from './occlusion.js';
// One job per building type. Keep UV seams, lock moving cloth and reject folds.
// Return indices and an ambient lighting mask so every instance shares the original vertex buffers.
import { MeshoptSimplifier as S } from 'https://cdn.jsdelivr.net/npm/meshoptimizer@1.3.0/meshopt_simplifier.js';

self.onmessage = async ({ data: { type, index, position, normal, uv, sway, tile } }) => {
  await S.ready;
  const lock = new Uint8Array(position.length / 3);
  if (sway) for (let i = 0; i < lock.length; i++) lock[i] = sway[i * 4] >= 0;
  // Buildings of repeating tiles: keep the pattern straight rather than the soft shade
  if (tile) { uv = new Float32Array(lock.length * 2); for (let i = 0; i < lock.length; i++) { uv[2 * i] = tile[4 * i] / 30; uv[2 * i + 1] = tile[4 * i + 1] / 30; } }
  const levels = [[0.48, 0.003], [0.18, 0.008]].map(([ratio, error]) => {
    const target = Math.max(1200, Math.round(index.length / 3 * ratio)) * 3;
    const [out] = S.simplifyWithAttributes(index, position, 3, uv, 2, [1, 1], lock, target, error, ['PreserveFolds']);
    return out.length < index.length * 0.9 ? out : null;
  });
  const shelter = shelterBake(position, normal, index);
  self.postMessage({ type, levels, shelter }, [shelter.buffer, ...levels.filter(Boolean).map(a => a.buffer)]);
};
