// The lighter bodies of soldiers and townsfolk, worked out beside the game: see figureBodies in lod-index.js.
import { MeshoptSimplifier as S } from 'https://cdn.jsdelivr.net/npm/meshoptimizer@1.3.0/meshopt_simplifier.js';
import { figureBodies } from './lod-index.js';
self.onmessage = async ({ data: { id, body } }) => {
  try {
    await S.ready;
    const { lo, mid } = figureBodies(S, body);
    self.postMessage({ id, lo, mid });
  } catch { self.postMessage({ id }); }                         // render-assets.js does it itself then
};
