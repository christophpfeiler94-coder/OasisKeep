import * as THREE from 'three';
import { basinShapes, basinWater, fallingWater } from './render-basin.js';
import { civicPreview, civicDetail } from './civic-materials.js';
import { getModel } from './render-assets.js';
import { homeModel } from './homes.js';

// The pool in the court of a Merchant's House (tools/civic/hovel3.py), in the model's measures, ten to a tile. It lies a finger above the
// flat water of the model itself, which shows in the preview of a home and while it is being built.
export const HOME_POOL = { x: 4.75, y: 1.12, z: 3.6, r: 2.12, n: 8, turn: Math.PI / 8, floor: 'glazed', depth: .8, bowl: { y: 1.97, r: .5 }, jets: 4, reach: 1.25 };

// A town has dozens of these homes, so all their pools share one mesh to a stretch of map, and all their jets another.
export function createHomePools(scene, ChunkInst, clock, pools) {
  let water, jets, seen = false;
  const ready = () => !!getModel('hovel3');
  function build() {
    civicPreview(); civicDetail(); // the tiles on the floor
    const { at, sheets: [{ geo, look }], jets: arcs } = basinShapes([HOME_POOL], .1);
    water = new ChunkInst(scene, geo.translate(...at), basinWater(clock, look), 16, { receive: true });
    jets = new ChunkInst(scene, arcs.translate(...at), fallingWater(clock), 16);
    jets.setLod(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(9, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(6, 2)).setIndex([0, 1, 2])); // too thin to see from afar
    pools.set('homePool', water); pools.set('homeJets', jets);
  }
  return {
    put(b) {
      if (homeModel(b) !== 'hovel3' || !ready()) return;
      if (!water) build();
      for (const set of [water, jets]) set.put(set.next(), b.x + b.w / 2, 0, b.y + b.h / 2, (b.rot || 0) * Math.PI / 2, 1, 1, 1);
    },
    // True once, when the model has come in and its pools can be laid.
    arrived: () => !seen && (seen = ready()),
  };
}
