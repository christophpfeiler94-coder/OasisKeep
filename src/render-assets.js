import { reserveBounce, fillBounce } from './bounce-light.js';
import { homeModel } from './homes.js';
import { loadJoinery } from './render-joinery.js';
import { fitDervish,whirlAngle } from './dervish.js';
import { fitHandle, smithStrike, smithWork } from './polearm.js';
import { loadForge,toolMesh } from './forge.js';
import { pushGrip,gripTarget } from './siege-crew.js';
import { rigPlans } from './engines.js';
import { fieldEngine,mountedEngine } from './render-engines.js';
import { precincts } from './precincts.js';
import { buildPrecinct } from './render-precincts.js';
import { loadSurfaces } from './render-surfaces.js';
import { loadRoad } from './render-road.js';
import { loadWorkshop } from './workshop.js';
import { workshopItem,loadInlay } from './render-workshop.js';
import { simplifyIndex, simplifyFigure, HAND_CHART } from './lod-index.js';
import { ironVeins } from './iron-vein.js';
import { loadGrove } from './render-grove.js';
import { createObservatory, observatoryInstruments, fitObservatory, fitTimurid } from './observatory.js';
import { troughPart } from './render-fountain.js';
import { groveWater } from './render-runnel.js';
import { modelStream, unwrapModel } from './model-stream.js';
import { rigRider, fairNormals } from './rider-rig.js';
import { bodyMotion, fitWalk, GAITS, groundTravel, hoofPath, solveLeg, strideFor, UNIT_SCALE } from './gait.js';
import { bridgeKeys } from './inbetween.js';
import { UNITS } from './defs.js';
import { faced } from './crown-stone.js';
import { SPANS, LANES, bridgeModel } from './crossing.js';
import { WALLED, GATED, wallModel, splitSlots } from './wall-kit.js';
import { STONEWORK, CROWNED, crownModel, crownNext, keepModel } from './dimensions.js';
import { LANDMARKS } from './civilizations.js';
import { stoneLayers } from './landmarks.js';
import { plantMaterial } from './render-light.js';
import { colourMesh } from './crafted.js';
import { loadLanterns } from './lanterns.js';
import { repairAtlas } from './repair-uv.js';
import { setCivicTranscoder, civicPreview, civicDetail } from './civic-materials.js';
import { setFortTranscoder, fortPreview, fortDetail, fortPattern, splitPieces } from './fort-stone.js';
import { setMarbleTranscoder, SETS, shared } from './ark-marble.js';
import { basinParts } from './render-basin.js';
import { setScanTranscoder, scanPreview, scanDetail } from './scan-library.js';
import { loadGuide, landmarkScans, civicScans } from './scan-buildings.js';
import { loadArms, loadStores, loadMarble, loadPanniers } from './arms.js';
import { buildingColor, masonryOf, dressBuilding, masonryMaterial, landmarkMaterial } from './building-detail.js';
import { windForce } from './light-field.js';
import { CLOTH, swayRegions } from './cloth-regions.js';
// Loads the Tripo-generated GLB models and prepares them for the renderer.
// Every model is normalised (centred, base on y=0) and scaled to its footprint in tiles.
// The enemy variant swaps the blue banner cloth to red in a copy of the texture.
import * as THREE from 'three';
import { yardGeometry, yardCrown } from './yard-model.js';
import { Fn, If, uniform, texture, attribute, positionLocal, modelWorldMatrix, vec3, vec4, sin, floor, pow, clamp, min, select } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addWeapons, weaponMesh, place, TORCH } from './unit-weapons.js';
import { HANDS } from '../assets/models/hands.js';
import { armBender, pushPoses, labourPoses } from './porter.js';
import { LABOUR } from './workmates.js';
import { GOODS_MESHES } from '../assets/models/goods.js';
import { NATURE_MESHES } from '../assets/models/nature.js';
import { fetchAgain, again, loadAgain } from './fetch-again.js';
import { AFAR } from './render-quality.js';

// Tripo goods (assets/models/goods.js): decimated meshes with the texture baked into sRGB vertex colours.
// wood = stacked logs, ore = iron ore node (stands in for the iron veins of iron-vein.js if they fail to load), hay = rope-tied bale (wheat).
function goodsGeo(name, table = GOODS_MESHES) {
  const w = table && table[name]; if (!w) return null;
  const dec = (s, T) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
  const p = dec(w.p, Float32Array), c = dec(w.c, Uint8Array), n = p.length / 3, col = new Float32Array(n * 3), t = new THREE.Color();
  for (let i = 0; i < n; i++) { t.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(dec(w.i, Uint16Array)), 1));
  if (w.n) { const q = dec(w.n, Int8Array), nn = new Float32Array(q.length); for (let i = 0; i < q.length; i++) nn[i] = q[i] / 127; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); } // smooth normals over per-face colours
  else g.computeVertexNormals();
  return g;
}
function goodsSized(name, size, table) { // like sizeProp, but keeps the shipped normals (uniform scale leaves them valid)
  const g = goodsGeo(name, table); if (!g) return null;
  g.computeBoundingBox(); const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
  g.translate(-c.x, -bb.min.y, -c.z); const k = size / Math.max(sz.x, sz.y, sz.z); g.scale(k, k, k); g.computeBoundingSphere(); return g;
}

// The star-shaped pool of the garden: the inner edge of its kerb, as tools/civic/garden.py prints it.
const GARDEN_STAR = [[2.71, 3.4], [1.91, 2.61], [1.91, 1.49], [.79, 1.49], [0, .69], [-.79, 1.49], [-1.91, 1.49], [-1.91, 2.61], [-2.71, 3.4], [-1.91, 4.19], [-1.91, 5.31], [-.79, 5.31], [0, 6.11], [.79, 5.31], [1.91, 5.31], [1.91, 4.19]]
  .map(([x, z]) => [x, z - 3.4]).reverse();
// target size in tiles. sx = size along X, y/z multipliers relative to sx (non-uniform for modular walls)
const SPECS = {
  keep:      { file: 'keep',      fit: 3.0, platform: 0.5 }, // platform = the roof terrace soldiers man (measured from the mesh)
  // Walls, towers, gates and stairs are laid of one stone (tools/stone/, src/fort-stone.js) and modelled in tiles.
  tower:     { file: 'tower',     unit: 1, origin: true, platform: 0.6 },
  // Meshy watchtower (Chris): slim sandstone shaft with a roofed balcony; platform = balcony floor as a fraction of the height
  watchtower: { file: 'watchtower', unit: 1, origin: true, platform: 0.765 }, // ~5.9 tiles tall: about 1.5x the Tower (3.9)
  wall:      { file: 'wall',      unit: 1, origin: true },
  gatehouse: { file: 'gatehouse', unit: 1, origin: true },
  // Meshy round bastion and great gatehouse (Chris), 3x3 plots. platform = the bastion's roof deck as a fraction of its height
  bastion:   { file: 'bastion',   unit: 1, origin: true, platform: 0.62 },
  greatgate: { file: 'greatgate', unit: 1, origin: true }, // passage along Z like the small gatehouse; runs into the walls either side and stands a little taller than it is wide-proportioned
  armoury:   { file: 'armoury',   fit: 1.96, origin: true, cloth: CLOTH.armoury }, // tools/civic/armoury.py
  goatfarm:  { file: 'goatfarm', unit: .1, origin: true, trough: true }, // tools/civic/goatfarm.py; its goats: render-life.js
  bazaar:    { file: 'bazaar',    fit: 5.88 }, // Trading Domes (Tripo, from the ChatGPT concept)
  // The monuments of brick and tile, built in code: tools/timurid/.
  shahizinda: { file: 'shahizinda', unit: .1, marble: 'timurid', normals: true, origin: true, flush: .05, cloth: CLOTH.shahizinda },
  // Ark Citadel (Chris's Oasis Keep citadel, built and baked in Blender: tools/citadel/): the keep once upgraded (b.ark).
  // origin: centred on the walled square (the model's own origin), so the entrance ramp spills out to the front instead
  // of pushing the fortress back off its plot. platform = the wall-walk (28.6 m of 48.1 m). walk = the wall-walk's
  // distance from the centre and gate = half the gate front left clear (towers and loggia), in model metres: the
  // garrison stands at posts along the wall-walk (render.js). standard = where the lord's banner stands (the gate
  // loggia's roof) and lamps = the two lamp posts at the foot of the stair, in model metres (x, [up,] z).
  // fit 7.13 over the model's 82.9 m depth = 0.086 tiles a metre: the walled square spans ~5.9 of the 7x7 plot, the
  // walls stand ~2.7 tiles high, and the stair foot ends short of the campfire, which moves out when the keep is
  // upgraded (research.js moveCampfireForArk)
  arkkeep:   { file: 'citadel', unit: .1, marble: 'ark', origin: true, normals: true, deck: 22, walk: 27.2, step: 3.9, gate: 13, standard: [30.2, 22, 30.2], lamps: [[-6.5, 39.4], [6.5, 39.4]],
    pools: [-8.35, 8.35].map(x => ({ x, z: 1.3, y: 14.52, w: 3.5, d: 6.4, depth: 1.2, bowl: { y: 15.56, r: .7 }, jets: 5, reach: 1.15 })) }, // on the 7x7 plot it takes when upgraded; built by tools/ark/
  // The keep's second level, tools/kurgan/. posts: where its garrison stands on the deck, x, z and the way each man faces; standard is the crown of a rear tower.
  keep2:     { file: 'keep2', unit: .1, marble: 'honey', normals: true, origin: true, deck: 18, standard: [20.5, 23.9, -20.5], cloth: CLOTH.keep2,
    posts: [...[8.6, -8.6, 12.8, -12.8].map(x => [x, 17.6, Math.PI / 2]), ...[13.5, 9, 4.5, 0, -4.5, -9].flatMap(z => [[17.6, z, 0], [-17.6, z, Math.PI]]), ...[0, 5, -5, 10, -10].map(x => [x, -17.4, -Math.PI / 2])] },
  observatory: { file: 'observatory', fit: 3.92 }, // Original fallback for the purpose-built observatory
  kalyan:    { file: 'kalyan', unit: .1, marble: 'timurid', normals: true, origin: true, flush: .05, cloth: CLOTH.kalyan },
  madrasa:   { file: 'madrasa',   fit: 7.84 }, // Mir-i-Arab Madrasa, Bukhara (Tripo)
  // Both built and baked in code (tools/civic/) from the observatory's own stone and tile, 10 units a tile.
  cathedral: { file: 'cathedral', fit: 5.88, origin: true, parts: [{ node: 'bellL', pivot: [-12, 28.5, 8.9], axis: [1, 0, 0], motion: 'ring', amp: 0.42, speed: 2.7 }, { node: 'bellR', pivot: [12, 28.5, 8.9], axis: [1, 0, 0], motion: 'ring', amp: 0.42, speed: 2.45 }],
    water: [-1, 1].flatMap(s => [{ x: 22.5 * s, y: 2.735, z: 7.8, w: 5.5, d: 6.1, floor: 'glazed', bowl: { y: 4.39, r: 1.16 }, jets: 6, reach: 2 }, { x: 22.6 * s, y: 3.57, z: -23.4, r: .92, floor: 'glazed' }]) },
  university: { file: 'university', fit: 3.92, origin: true, parts: [{ node: 'sphere', pivot: [-12.6, 18.86, -1.6], axis: [0, 1, 0], motion: 'spin', speed: 0.22 }],
    water: [{ x: 12.5, y: 1.19, z: 14.8, r: 1.99, n: 16, floor: 'glazed', bowl: { y: 2.43, r: .92 }, jets: 6, reach: 1.45 }] },
  // economy (Anno-style concepts, 2x2 footprints; the model's own ground base fills the plot)
  // tools/civic/hovel.py, hovel2.py, hovel3.py: the same family's home on its three levels (src/homes.js)
  hovel:      { file: 'hovel', unit: .1, origin: true, normals: true, cloth: CLOTH.hovel, smoke: [[5.9, 2.6, 4.9, 'smoke']] },
  hovel2:     { file: 'hovel2', unit: .1, origin: true, normals: true, marble: 'honey', cloth: CLOTH.hovel2 },
  hovel3:     { file: 'hovel3', unit: .1, origin: true, normals: true, marble: 'ark', cloth: CLOTH.hovel3 },
  woodcutter: { file: 'woodcutter', unit: .1, origin: true, normals: true, cloth: CLOTH.woodcutter, parts: [ // tools/civic/woodcutter.py; its two sawyers: workmates.js
    { node: 'saw', pivot: [0, 0, 0], axis: [-.535, .84, .095], motion: 'stroke', staffed: true, amp: .7, speed: 4.4 }] },
  quarry:     { file: 'quarry', unit: .1, origin: true, sunk: true, flush: .054, normals: true, cloth: CLOTH.quarry, parts: [ // tools/civic/quarry.py, its hill rooted in the ground; the crane: hoist.js
    { node: 'wheel', pivot: [5.15, 6.13, -4.26], axis: [.866, 0, .5], motion: 'hoist', role: 'wheel', sense: 1 },
    { node: 'load', pivot: [2.05, 5.28, 1.11], axis: [0, 1, 0], motion: 'hoist', role: 'load' },
    { node: 'falls', pivot: [2.05, 14.63, 1.11], axis: [0, 1, 0], motion: 'hoist', role: 'falls', fall: .935 }] },
  marblequarry: { file: 'marblequarry', unit: .1, origin: true, sunk: true, flush: .054, normals: true, cloth: CLOTH.marblequarry, parts: [ // tools/civic/marblequarry.py; the windlass of its shear-legs: hoist.js
    { node: 'drum', pivot: [6.246, 1.95, 1.373], axis: [.788, 0, .6157], motion: 'hoist', role: 'wheel', sense: 1, travel: .28, falls: 2, drum: .032 },
    { node: 'load', pivot: [3.20, 4.07, 5.27], axis: [0, 1, 0], motion: 'hoist', role: 'load', travel: .28 },
    { node: 'falls', pivot: [3.20, 9.5, 5.27], axis: [0, 1, 0], motion: 'hoist', role: 'falls', travel: .28, fall: .451 }] },
  excavator:  { file: 'excavator', unit: .1, origin: true, sunk: true, flush: .054, normals: true, cloth: CLOTH.excavator, parts: [ // tools/civic/excavator.py; the spoil comes up from the pit while his men are out: hoist.js
    { node: 'drum', pivot: [13.0, 2.18, 5.75], axis: [0, 0, -1], motion: 'hoist', role: 'wheel', sense: 1, travel: .42, falls: 1, drum: .031 },
    { node: 'load', pivot: [6.68, 4.32, 4.10], axis: [0, 1, 0], motion: 'hoist', role: 'load', travel: .42 },
    { node: 'falls', pivot: [6.68, 11.33, 4.10], axis: [0, 1, 0], motion: 'hoist', role: 'falls', travel: .42, fall: .706 }] },
  stockpile:  { file: 'stockpile',  unit: .1, origin: true }, // empty bays: the goods are drawn by goodsView in render.js
  siegeworks: { file: 'siegeworks', unit: .1, origin: true, sunk: true, flush: .02, normals: true, cloth: CLOTH.siegeworks, smoke: [[6.05, 2.3, 10.35, 'wisp']], parts: [ // tools/civic/siegeworks.py; the hoist on the tower: hoist.js, what is ordered: engine-yard.js
    { node: 'drum', pivot: [11.25, 16.25, -9.65], axis: [1, 0, 0], motion: 'hoist', role: 'wheel', sense: 1, travel: .56, falls: 1, drum: .038 },
    { node: 'load', pivot: [4.57, 8.70, -3.29], axis: [0, 1, 0], motion: 'hoist', role: 'load', travel: .56 },
    { node: 'falls', pivot: [4.57, 19.17, -3.29], axis: [0, 1, 0], motion: 'hoist', role: 'falls', travel: .56, fall: .847 },
    { node: 'keel', pivot: [0, 0, 0], axis: [0, 1, 0], motion: 'keel' },
    { node: 'saw', pivot: [0, 0, 0], axis: [-.208, .978, 0], motion: 'stroke', amp: .55, speed: 4.6 }] },
  stables:    { file: 'stables', fit: 2.94, cloth: CLOTH.stables, water: [{ x: 0, y: .147, z: -.1445, w: .608, d: .09, depth: .07, silt: .25 },
    ...[[-.083, -.325], [.258, .031], [.874, -.284]].map(([x, z]) => ({ x, y: .101, z, r: .036, n: 12, floor: 'dark', depth: .04 }))] }, // Royal Stables v2 (Tripo, from the ChatGPT concept)
  // tools/civic/ironmine.py, its foot in the ground; the lamps in the adit: hearth-glow.js. Parts whose names are equally long keep the same time.
  ironmine:   { file: 'ironmine', unit: .1, origin: true, sunk: true, normals: true, flush: .034, cloth: CLOTH.ironmine, parts: [
    { node: 'cart', pivot: [-1.9, 0, 4.55], axis: [0, 0, -1], motion: 'slide', role: 'sledge', amp: 5, speed: .7 },
    { node: 'drum', pivot: [-5.4, 11.1, -5.2], axis: [1, 0, 0], motion: 'wind', amp: -3.7, speed: .55 },
    { node: 'pail', pivot: [-5.4, 0, -4.92], axis: [0, 1, 0], motion: 'slide', amp: 1.0, speed: .55 }] },
  granary:    { file: 'granary', unit: .1, origin: true },
  // tools/civic/datefarm.py: the farmer's yard in the middle 2x2, runnel and basins on the ring round it; the palms are drawn by render.js, the water by render-runnel.js
  datefarm:   { file: 'datefarm', unit: .1, origin: true, cloth: CLOTH.datefarm, normals: true, sunk: true, runnel: true, smoke: [[1.55, 1.7, 1.5, 'steam']], parts: [ // the well sweep, its cord and its skin, moved by one clock: workmates.js
    { node: 'sweep', pivot: [1.05, 4.36, 7.3], axis: [0, 0, 1], motion: 'well', role: 'sweep', tip: [-3.37, 1.91] },
    { node: 'cord', pivot: [-2.32, 6.27, 7.3], axis: [0, 0, 1], motion: 'well', role: 'cord', tip: [-3.37, 1.91] },
    { node: 'skin', pivot: [-2.35, 2.05, 7.3], axis: [0, 0, 1], motion: 'well', role: 'skin', tip: [-3.37, 1.91] }] },
  teafarm:    { file: 'teafarm', fit: 1.96 },  // tea grower's hut in the middle 2x2; the tea rows around it are drawn by render.js
  chaikhana:  { file: 'chaikhana', unit: .1, origin: true, cloth: CLOTH.chaikhana, smoke: [[7.6, 17.6, -17.4, 'smoke'], [14.5, 9.6, -8.5, 'steam']],
    water: [{ x: -2.2, z: 8.4, y: 1.62, r: 5.6, n: 8, turn: Math.PI / 8, floor: 'glazed', bowl: { y: 3.72, r: 1.62 }, jets: 8, reach: 3.6 }] },
  wheatfarm:  { file: 'wheatfarm', fit: 1.96 }, // farmhouse in the middle 2x2 of its 4x4 plot; the wheat fields around it are drawn by render.js
  // Built and baked in code (tools/fishinghut/): modelled at 10 units a tile on its own origin, front row over the lake.
  // The boat rocks about its keel line at the water's surface (axis = where the bow points); smoke rises from the oven.
  fishinghut: { file: 'fishinghut', fit: 1.96, origin: true, cloth: CLOTH.fishinghut, smoke: [[7.0, 5.0, -7.1, 'smoke']], parts: [{ node: 'boat', pivot: [3.4, 0.16, 5.5], axis: [0.3907, 0, 0.9205], motion: 'bob', amp: 0.05, speed: 1.1 }] },
  // parts: moving pieces cut out by tools/split-parts.mjs (see PIPELINE.md). pivot/axis are in the GLB's world space.
  // motion: spin (turns while staffed) · swing/ring (bell) · sway (hanging things) · bob (boat on water) · slide (cart on rails)
  mill:       { file: 'mill', fit: 1.96, parts: [{ node: 'sails', pivot: [0.0092, 0.6601, 0.1654], axis: [-0.1723, 0.0747, 0.9822], motion: 'spin', speed: 1.2 }] },
  bakery:     { file: 'bakery', fit: 1.96, smoke: [[0.3035, 0.75, -0.2195, 'smoke']] },
  chapel:     { file: 'chapel', fit: 1.96, parts: [{ node: 'bell', pivot: [0.307, 0.785, 0.022], axis: [1, 0, 0], motion: 'ring', amp: 0.5, speed: 3.2 }, { node: 'lanternL', pivot: [-0.12, 0.45, 0.105], axis: [1, 0, 0], motion: 'sway', amp: 0.1, speed: 1.6 }, { node: 'lanternR', pivot: [0.19, 0.45, 0.115], axis: [1, 0, 0], motion: 'sway', amp: 0.1, speed: 1.45 }] },
  bathhouse:  { file: 'bathhouse', fit: 1.96, smoke: [[-0.153, 0.78, -0.055, 'steam'], [0.163, 0.715, -0.098, 'steam']] },
  market:     { file: 'market', fit: 1.96 },
  // tools/civic/garden.py: a kushk on its terrace, the carved slope, the star with a spout to each of three channels; the cypresses: COURT_TREES in grove.js
  garden:     { file: 'garden', unit: .1, origin: true, normals: true, cloth: CLOTH.garden, water: [
    { x: 0, y: 1.18, z: 3.4, floor: 'glazed', depth: .55, rim: GARDEN_STAR, bowl: { y: 2.36, r: .8 }, jets: 8, reach: 1.52 },
    { x: 0, y: .86, z: -.665, w: 2.94, d: .81, floor: 'glazed', depth: .3 },
    { x: 0, y: 2.46, z: -3.6, w: 1.7, d: 1.8, floor: 'glazed', depth: .3 },
    ...[-1, 1].map(s => ({ x: 6.275 * s, y: .56, z: 3.4, w: 4.91, d: .96, floor: 'glazed', depth: .3 })), { x: 0, y: .56, z: 8, w: .96, d: 1.56, floor: 'glazed', depth: .3 }],
    falls: [{ x: 0, y: 2.47, z: -2.72, w: 1.66, run: 1.75, drop: 1.52, bow: .12 }, // down the slope into its trough, over the spouts into the channels
      ...[[-3.62, 3.4, -1], [3.62, 3.4, 1], [0, 7.02, 0]].map(([x, z, s]) => ({ x, y: 1.29, z, w: .44, run: .22, drop: .73, turn: s * Math.PI / 2 }))] },
  dungeon:    { file: 'dungeon', fit: 1.96 }, // gaol with a barred pit and a hanging cage (Tripo, from the ChatGPT concept)
  pitch:      { file: 'pitch', fit: 1.0, sunk: true }, // one straight, mirrored trench tile along X (Tripo); render.js pitchKit cuts it into sectors so runs, corners and ends join up
  killingpit: { file: 'killingpit', fit: 0.98, sunk: true }, // stakes under a thatch mat (Tripo, tools/repair)
  well:       { file: 'well', fit: 0.98, water: [{ x: -.04, y: .275, z: -.003, r: .184, floor: 'lime', depth: .06 }, // in the shaft, a hand below its rim
    { x: .25, y: .19, z: .217, r: .061, n: 16, floor: 'lime', depth: .06 }] }, // and in the pail. Meshy well (Chris, from the wiki concept): tiled roof on posts over a stone shaft, 1x1
  // Built and baked in code like the university (tools/civic/): a brick caserne with an iwan gate, drill yard and watch turret; the tanner's yard
  barracks:   { file: 'barracks', fit: 2.94, origin: true, cloth: CLOTH.barracks },
  camelyard:  { file: 'camelyard', unit: .1, origin: true, water: [{ x: 12.75, y: 1.76, z: 5.2, w: 1.02, d: 5.92, floor: 'lime', silt: .3 }] }, // tools/civic/camelyard.py; the camels in it: render-camels.js
  tannery:    { file: 'tannery', unit: .1, origin: true },
  fletcher:   { file: 'fletcher', unit: .1, origin: true, cloth: CLOTH.fletcher },
  spearmaker: { file: 'spearmaker', unit: .1, origin: true, normals: true, cloth: CLOTH.spearmaker, parts: [ // tools/civic/spearmaker.py; its embers: hearth-glow.js
    { node: 'shaft', pivot: [0, 1.9, 3.12], axis: [1, 0, 0], motion: 'stroke', turn: 7.6, speed: 3.7 },    // the string of the bow runs over the shaft without slipping
    { node: 'bow', pivot: [-.85, 2.02, 3.12], axis: [0, 0, 1], motion: 'stroke', amp: 1.15, speed: 3.7 }] },
  blacksmith: { file: 'blacksmith', unit: .1, origin: true, cloth: CLOTH.blacksmith, smoke: [[1.1, 16.2, -7.4, 'smoke'], [1.75, 16.2, -7.0, 'smoke']], parts: [ // tools/civic/blacksmith.py; its fire: hearth-glow.js
    { node: 'bellowsL', pivot: [5.35, 3.6, -3.95], axis: [.087, 0, .996], motion: 'pump', amp: .085, speed: 1.9 },
    { node: 'bellowsR', pivot: [5.35, 3.6, -6.15], axis: [-.087, 0, .996], motion: 'pump', amp: -.085, speed: 1.9 },
    { node: 'rocker', pivot: [9.25, 7.35, -5.05], axis: [1, 0, 0], motion: 'pump', amp: -.30, speed: 1.9 }] }, // each end of the beam rises with the board that hangs from it
  mercpost:   { file: 'mercpost', fit: 1.96, yaw: -0.192 },
  stairs:     { file: 'stairs',     unit: 1, origin: true }, // rise toward +X like the gray-box
};
// The Stone Mason's second and third levels, in the travertine and the marble of the keep's own: tools/stonemason/. Cloth, water and moving parts stay where they were.
for (const type of STONEWORK) [[2, 'honey'], [3, 'ark']].forEach(([stage, marble]) => {
  SPECS[type + stage] = { ...SPECS[type], file: type + stage, fit: 0, unit: .1, marble, normals: true, origin: true };
});
// The crowns of all the others stand in the stone of the same two levels; they hang over a building, so they keep the height they are modelled at.
for (const type of [...CROWNED, 'yard']) [[2, 'honey'], [3, 'ark']].forEach(([stage, marble]) => {
  const name = 'crown-' + type + stage; SPECS[name] = { file: name, unit: .1, marble, normals: true, origin: true, aloft: true, cloth: CLOTH[name] };
});
// The bridges of the royal roads, by level, tiles of water and lanes: tools/stonemason/bridge.py, drawn by src/render-bridges.js. Their feet stand in the canal.
for (const [level, marble] of [[2, 'honey'], [3, 'ark']]) for (const long of SPANS) for (const wide of LANES) {
  const name = bridgeModel(level, long, wide); SPECS[name] = { file: name, unit: .1, marble, normals: true, origin: true, aloft: true };
}
// The town wall, its stairs and its gates of the same two levels (src/wall-kit.js).
for (const [level, marble] of [[2, 'honey'], [3, 'ark']]) for (const type of [...WALLED, ...GATED]) {
  const name = wallModel(type, level); SPECS[name] = { file: name, unit: .1, marble, normals: true, origin: true, slots: type === 'wall', aloft: GATED.has(type) };
}
SPECS.observatory2.instruments = SPECS.observatory3.instruments = 3.296; // how high those stand that src/observatory.js puts on its roof

// Units: Tripo characters baked into pose frames (tools/pose-units.mjs). Height in tiles before the renderer's unit scale.
const UNIT_SPECS = {
  peasant:   { file: 'peasant',   height: 0.6 },
  archer:    { file: 'archer',    height: 0.62, thin: true }, // thin = cloth of one layer, seen from both sides (tools/foot/)
  spearman:  { file: 'spearman',  height: 0.62, crownWidth: .05, thin: true },
  // also = the same man in a second set of frames, named torch_<frame> in his file: he runs with a torch as 'slave@torch'
  slave:     { file: 'slave',     height: 0.6, thin: true, also: 'torch', coat: [1.04, .87, .875] },
  swordsman: { file: 'swordsman', height: 0.64 },
  // siege engines: one static Tripo mesh each, sized by length along their facing (+X after yaw)
  ram:       { file: 'ram',       length: 1.25, yaw: Math.PI / 2, static: true, // Tripo mesh points its ram along +Z
    rig: { sync: 'swing', spokes: 6, parts: [ // log hangs on two chains from the roof beam; wheels turn about X (forward = +Z)
      { node: 'log', pivot: [0, 0.43, -0.1], axis: [1, 0, 0], role: 'swing', chain: 0.18 },
      { node: 'w1', pivot: [-0.1965, 0.11, 0.155], axis: [1, 0, 0], role: 'wheel', roll: 1 }, { node: 'w2', pivot: [0.215, 0.115, 0.145], axis: [1, 0, 0], role: 'wheel', roll: 1 },
      { node: 'w3', pivot: [-0.161, 0.115, -0.385], axis: [1, 0, 0], role: 'wheel', roll: 1 }, { node: 'w4', pivot: [0.22, 0.105, -0.335], axis: [1, 0, 0], role: 'wheel', roll: 1 }] } },
  // Meshy siege tower, textured like the other engines (was a vertex-coloured bake in nature.js, kept as a fallback); modelled facing -X
  siegetower: { file: 'siegetower', length: 1.45, yaw: Math.PI, static: true, enemyTint: [1.15, 0.92, 0.88],
    rig: { sync: 'dock', spokes: 8, rest: 1.45, parts: [ // wheels turn about Z (front = -X); the drawbridge stands up while rolling and drops when docked
      { node: 'w1', pivot: [-0.149, -0.311, -0.222], axis: [0, 0, 1], role: 'wheel', roll: 1 }, { node: 'w2', pivot: [-0.149, -0.311, 0.2215], axis: [0, 0, 1], role: 'wheel', roll: 1 },
      { node: 'w3', pivot: [0.216, -0.321, 0.2395], axis: [0, 0, 1], role: 'wheel', roll: 1 }, { node: 'w4', pivot: [0.221, -0.321, -0.244], axis: [0, 0, 1], role: 'wheel', roll: 1 },
      { node: 'bridge', pivot: [-0.29, 0.19, 0], axis: [0, 0, -1], role: 'bridge' }] } },
  // Meshy trebuchet (Chris): also mounted on towers (render.js, from these frames). Throws toward -X in the mesh; the beam pivots on the
  // A-frame axle, counterweight and sling hang from its ends and stay upright
  trebuchet: { file: 'trebuchet', length: 1.5, yaw: Math.PI, static: true, enemyTint: [1.15, 0.92, 0.88],
    rig: { sync: 'treb', parts: [
      { node: 'arm', pivot: [0.065, 0.125, -0.01], axis: [0, 0, -1], role: 'throw' },
      { node: 'sling', on: 'arm', at: [-0.435, 0.385, -0.01], role: 'hang' }, { node: 'cw', on: 'arm', at: [0.385, -0.03, -0.01], role: 'hang' }] } },
  // Tripo wagon (Chris, Age of Empires style): the trebuchet packed for travel, beam lashed flat on a four-wheeled cart.
  // Drawn instead of the engine while it is packed (render.js). Draw pole toward -X; the wheels were cut out of the fused
  // shell (glbcheck/packsplit.mjs) and turn about Z as it rolls; no attack frames (it cannot shoot packed)
  'trebuchet@packed': { file: 'trebuchet_packed', length: 1.4, yaw: Math.PI, static: true, enemyTint: [1.15, 0.92, 0.88],
    rig: { sync: 'roll', spokes: 10, parts: [
      { node: 'w1', pivot: [-0.192, 0.132, 0.17], axis: [0, 0, 1], role: 'wheel', roll: 1 }, { node: 'w2', pivot: [-0.191, 0.132, -0.17], axis: [0, 0, 1], role: 'wheel', roll: 1 },
      { node: 'w3', pivot: [0.296, 0.134, 0.171], axis: [0, 0, 1], role: 'wheel', roll: 1 }, { node: 'w4', pivot: [0.297, 0.134, -0.171], axis: [0, 0, 1], role: 'wheel', roll: 1 }] } },
  // Meshy mounts (Chris): horse and camel generated with the rider already in the saddle and rigged by Chris with Meshy's
  // Smart Rig (no animation library for it): prepareMount poses the skeleton procedurally (gaits, idle fidget, the rider's
  // attack) and bakes each pose by CPU skinning. The rider's weapon (a Tripo bow / sword from weapons.js) rides on a bone.
  // length = nose to tail in sim units (before US); the models face +Z
  // Meshy engineer (Chris rigged it, Mixamo skeleton, faces +Z): frames baked from its clips at load (prepareHuman) — walk,
  // idle, the heavy hammer swing as his work loop — plus a one-handed melee swing posed here, a hammer in his right hand.
  // box = the source model's bounds (to map Meshy-space points into the quantized mesh)
  engineer: { file: 'engineer', height:.6, human:{
    box:[[-.45856,0,-.17947],[.45856,1.7,.17947]],idle:'Idle_9',walk:'Walking'} },
  // Meshy halberdier (Chris rigged it, Mixamo skeleton, faces +Z): no idle clip — the bind pose with the arms brought down, the
  // halberd (weapons.js, built in Blender) upright beside him, butt on the ground; the walk keeps his right fist on the shaft;
  // the heavy two-handed swing is his attack, the shaft along the forearms and the axe blade leading the cut
  halberdier: { file: 'halberdier', height: 0.65, human: { box: [[-0.44748, 0, -0.19165], [0.44748, 1.7, 0.19165]], walk: 'Walking', attack: 'Heavy_Hammer_Swing',
    attackAt: [0.42, 0.52, 0.6, 0.66, 0.72, 0.78, 0.84, 0.92], tool: 'halberd', toolScale: 1.7, lean: 0.04 } },
  // The Immortal, built in code (tools/immortal/): pose frames with his spear, wicker shield, quiver and scale corslet already in
  // them. authored = placed by the file itself (feet at 0, the man 1.0 tall), so a long spear neither shrinks nor shifts him.
  // guard0 is the shield wall, knees bent behind a grounded shield (render.js)
  immortal: { file: 'immortal', height: 0.66, authored: true },
  // the war drummer, built the same way (tools/drummer/): drum, straps and mallets are part of his frames. work0-7 is one bar of
  // the march, a stroke on every second frame (render.js plays it on the simulation's own clock, DRUM.beat)
  drummer: { file: 'drummer', height: 0.64, authored: true },
  crossbowman: { file: 'crossbowman', height: 0.64, authored: true },
  // the Dune Excavator's man (tools/prospector/), his shovel part of his frames. work0-7 is one spadeful
  prospector: { file: 'prospector', height: 0.62, authored: true },
  // the Ramlak (tools/living/ramlak.py), its file in tiles: a body without joints that follows a line. dive0-7 and rise0-7 are for
  // its holes (render-beasts.js)
  sandworm: { file: 'ramlak', height: 1 / UNIT_SCALE, authored: true },
  // Not soldiers: the goats of the dairy, drawn by render-life.js on the same pose frames (tools/living/). coat = the tint of a
  // second animal from the same picture, in place of team colours
  nanny: { file: 'nanny', height: 1, authored: true, coat: [.62, .47, .36] },
  billy: { file: 'billy', height: 1, authored: true, coat: [1.75, 1.6, 1.5] },
  // the poultry of the yards (poultry.js, tools/living/chickens.py); the second coat is a dark hen
  hen: { file: 'hen', height: 1, authored: true, coat: [.46, .40, .38] },
  rooster: { file: 'rooster', height: 1, authored: true, coat: [1, 1, 1] },
  // the birds in the air (birds.js, tools/living/birds.py); the second coat is one of the dark doves every flock has
  dove: { file: 'dove', height: 1, authored: true, coat: [.56, .53, .52] },
  eagle: { file: 'eagle', height: 1, authored: true, coat: [1, 1, 1] },
  // the camels: free ones on the open land and the pack camels of the camel yard (render-camels.js, tools/living/camels.py)
  dromedary: { file: 'dromedary', height: 1, authored: true, coat: [.62, .52, .45] },
  packcamel: { file: 'packcamel', height: 1, authored: true, coat: [.8, .74, .7] },
  // the children of the town: walk, run and a pass with the foot (kick0-7)
  boy: { file: 'boy', height: 0.46, authored: true, tone: [1.3, 1.17, 1.0] },
  girl: { file: 'girl', height: 0.45, authored: true, tone: [1.38, 1.27, 1.12] },
  // Meshy hakim (Chris rigged it): a field healer, no weapon; his heal is the charged spell cast (render plays it as his 'attack' set)
  // Tripo Sufi dervish (Claude rigged it in Blender with Mixamo bone names and four skirt bones; clips 'Walking' and 'Whirl'):
  // a carved staff planted beside him at rest and on the walk, raised in his right hand while he whirls (his heal, act = Whirl,
  // one full turn per actT seconds); the robe flares as he turns. box = the model's own bounds (1.0 tall)
  dervish: { file: 'dervish', height: 0.66, human: { box: [[-0.275, 0, -0.16], [0.275, 1.0, 0.16]], walk: 'Walking', act: 'Whirl', actT: 1.2,
    actAt: [0, 1 / 12, 2 / 12, 3 / 12, 4 / 12, 5 / 12, 6 / 12, 7 / 12, 8 / 12, 9 / 12, 10 / 12, 11 / 12], tool: 'staff', toolScale: 1, lean: 0.03, slide: 0.3 } },
  hakim: { file: 'hakim', height: 0.6, human: { box: [[-0.4962, 0, -0.19765], [0.4962, 1.7, 0.19765]], walk: 'Walking', act: 'Charged_Spell_Cast', actAt: [0.85, 0.93, 0.3, 0.42, 0.55, 0.7], bare: true } },
  horsearcher: { file: 'horse', mount: { length: 1.0, rig: 'horse', weapon: 'bow' } },
  camelknight: { file: 'camel', mount: { length: 0.9, rig: 'camel', weapon: 'gilded' } },
  // Tripo H3.5 war elephant, skeleton from tools/mounts/rig.py: the howdah rides on the body bone, the mahout on the neck.
  // howdah = where up to three archers stand, on its floor (y 0.92) inside the railing, in the idle frame's model units (+X
  // ahead, +Z across): two in front, one behind them, all under the crown of the dome (its eaves are at 1.24)
  warelephant: { file: 'warelephant', mount: { length: 1.35, rig: 'elephant', howdah: [[-0.135, 0.92, -0.045], [-0.135, 0.92, 0.06], [-0.22, 0.92, 0.01]] } },
  catapult:  { file: 'catapult',  length: 1.15, yaw: Math.PI, static: true, // cup rests at the back and is flung up and over toward the target
    rig: { sync: 'throw', spokes: 8, parts: [ // throwing arm pivots on the A-frame; the chassis sits ~12 deg off-axis in the mesh, hence the axle direction
      { node: 'arm', pivot: [-0.08, 0.455, 0.025], axis: [0.204, 0, 0.979], role: 'throw' },
      { node: 'w1', pivot: [-0.245, 0.134, 0.265], axis: [0.204, 0, 0.979], role: 'wheel', roll: -1 }, { node: 'w2', pivot: [0.24, 0.134, 0.185], axis: [0.204, 0, 0.979], role: 'wheel', roll: -1 },
      { node: 'w3', pivot: [-0.345, 0.134, -0.215], axis: [0.204, 0, 0.979], role: 'wheel', roll: -1 }, { node: 'w4', pivot: [0.165, 0.134, -0.31], axis: [0.204, 0, 0.979], role: 'wheel', roll: -1 }] } },
};
export const UNIT_FRAMES = ['idle', 'walk0', 'walk1', 'walk2', 'walk3', 'attack0', 'attack1'];
const units = {}; // kind -> { frames: {name: geo}, mat:[player, enemy] }
export const getUnitModel = (kind) => (ready ? units[kind] || null : null);

// Nature props (trees, rocks, shrubs): sized by height (or width for rocks), base on y=0, centred.
// The living orchard comes from Blender, with hand-built distance meshes.
// The remaining props here use the original game's GLB loading path.
const PROP_SPECS = {
  rock:        { file: 'rock',        width: 1.15 }, // the quarry stone (kept as it was)
  deadtree:    { file: 'fdeadtree',   height: 1.5 },  // Dead Tree (Megascans)
  skeleton:    { file: 'fskull',      width: 0.32 },  // bleached cow skull, half in the sand (Megascans)
  naphthapot:  { file: 'naphthapot',  height: 0.4 },  // what catapults and trebuchets throw once Naphtha Pots is researched (ChatGPT concept -> Tripo)
  // Quixel Megascans from Fab (Standard License, use inside the game only; see the credits in the help panel), recoloured
  // toward our sand with the shading baked in. Scenery only: none of it blocks anything.
  ruinarch:    { file: 'ruinarch',    height: 2.3 },
  ruinpillar:  { file: 'ruinpillar',  height: 1.55 },
  ruinstairs:  { file: 'ruinstairs',  width: 1.5 },
  ruinwall:    { file: 'ruinwall',    width: 1.2 },
  cliff:       { file: 'cliff',       width: 3.5 },   // two layered cliffs: on the long rock walls and big massifs
  cliff2:      { file: 'cliff2',      width: 3.9 },
  bzpot:       { file: 'bzpot',       height: 0.25 }, // bazaar goods beside the market, bazaar, granary and keep
  bzrug:       { file: 'bzrug',       width: 0.72 },
  bzbasket:    { file: 'bzbasket',    width: 0.25 },
  bzcrate:     { file: 'bzcrate',     width: 0.34 },
  bzsack:      { file: 'bzsack',      height: 0.32 },
  bzlamp:      { file: 'bzlamp',      height: 0.2 },
  palmstump:   { file: 'palmstump',   width: 0.3 },  // what a felled palm leaves until it grows back
  palmlog:     { file: 'palmlog',     width: 0.95 },  // lies along X
  bridge:      { file: 'bridge',      width: 1.7 },   // sandstone footbridge over a canal (ChatGPT concept -> Tripo H3.5), deck along X
};
const props = {}; // name -> { geo, mat }
const structures={};
export const structure=id=>structures[id];
const replacements=['bridge','palmlog','palmstump','bzpot','naphthapot','bzcrate','bzsack','bzlamp','bzbasket','bzrug'];
const cargo=['jar','sack','tea','dates','bread','crate','wood','wheat','stone','iron','gold','swords','spears','bows','cheese','fish','flour'];
const inlay=new Set(['bridge','bzpot','naphthapot','bzlamp','bzrug','jar']);
async function prepareWorkshop(loadOriginal,loadCarry){
  const fanoos=loadLanterns();
  try{
    const kit=await loadWorkshop('workshop');
    const items={},goods={};
    scanPreview();scanDetail();
    for(const id of replacements)items[id]=workshopItem(id,kit,{decorated:inlay.has(id),masonry:id==='bridge',scans:true});
    for(const id of cargo)goods[id]=workshopItem(id,kit,{decorated:inlay.has(id),outdoors:false,scans:true});
    const core=workshopItem('palCore',kit),arm=workshopItem('palArm',kit);
    const lanterns=await fanoos;
    if(lanterns)items.bzlamp=lanterns.hand;
    Object.assign(props,items);
    Object.assign(carry,goods);
    Object.assign(structures,{core,arm});
  }catch(error){
    console.warn('Using the original workshop props',error);
    await Promise.all([...replacements.map(loadOriginal),...Object.keys(CARRY_GLB).map(loadCarry)]);
  }
}
export function preparePlants(parts){
  for(const name of Object.keys(parts)){
    if(!parts[name+'Far'])continue;
    const geo=colourMesh(parts[name]);
    const mid=colourMesh(parts[name+'Mid']),lo=colourMesh(parts[name+'Far']);
    const source={map:null,color:new THREE.Color(1,1,1),vertexColors:true,side:THREE.DoubleSide,
      alphaTest:0,normalMap:null,normalScale:new THREE.Vector2(1,1)};
    props[name]={geo,mid,lo,mat:plantMaterial(name,source,geo,WIND)};
    LOD_STATS['prop:'+name]=[geo.index.count/3,lo.index.count/3];
  }
}
async function loadPlants(baseUrl){
  // The original orchard also supplies the meadow and remains available
  // when a browser lacks gzip streams or a new file cannot be downloaded.
  const [orchard,grove]=await Promise.all([
    again(()=>import(baseUrl+'orchard.js')).then(m=>m.default).catch(e=>console.warn('Missing orchard',e)),
    loadGrove(WIND).catch(e=>console.warn('Using the original trees',e))
  ]);
  if(orchard)preparePlants(orchard);
  if(grove)for(const [name,plant] of Object.entries(grove)){
    props[name]=plant;
    LOD_STATS['prop:'+name]=[plant.geo.index.count/3,plant.lo.index.count/3];
  }
}
// arch: a sandstone arch landmark over rock outcrops · scrubpatch: dry grass and saltbush on the sand · deadpalm: a fallen
// palm and its stump · shorerocks: boulders standing in the oasis shallows
export const NATURE_SIZES = {}; // the Meshy arch, scrub patch, fallen palm and shore rocks gave way to Megascans scans (PROP_SPECS); nature.js still holds the siege fallbacks
export const getProp = (name) => (ready ? props[name] || null : null);

function prepareProp(name, gltf) {
  const spec = PROP_SPECS[name];
  let mesh = null, loMesh = null; gltf.scene.traverse((o) => { if (o.isMesh && o.name === 'lo') loMesh = o; else if (!mesh && o.isMesh) mesh = o; });
  gltf.scene.updateMatrixWorld(true);
  const geo = toFloat(mesh.geometry); geo.applyMatrix4(mesh.matrixWorld);
  if (spec.mirror) geo.scale(-1, 1, 1);
  if (spec.lean) geo.rotateZ(spec.lean);
  geo.computeBoundingBox();
  const bb = geo.boundingBox, size = bb.getSize(new THREE.Vector3()), ctr = bb.getCenter(new THREE.Vector3());
  geo.translate(-ctr.x, -bb.min.y, -ctr.z);
  const k = spec.height ? spec.height / size.y : spec.width / Math.max(size.x, size.z);
  geo.scale(k, k, k); geo.computeBoundingSphere();
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  // props are vertex-coloured (tools/bake-vcolor.mjs): the Tripo UV atlas does not survive heavy decimation
  const vc = !!geo.getAttribute('color');
  const mat = new THREE.MeshLambertMaterial({ map: vc ? null : mesh.material.map || null, vertexColors: vc, color: new THREE.Color(1.12, 1.1, 1.06), side: mesh.material.side });
  if (mesh.material.alphaTest > 0) mat.alphaTest = mesh.material.alphaTest; // Megascans plants: leaves cut out of a texture (both sides are real faces)
  if (mat.map) { mat.map.colorSpace = THREE.SRGBColorSpace; mat.map.anisotropy = ANISO; }
  const nm = !vc && mesh.material.normalMap; if (nm) { mat.normalMap = nm; mat.normalScale.copy(mesh.material.normalScale); nm.anisotropy = ANISO; }
  props[name] = { geo, mat: plantMaterial(name,mat,geo,WIND) };
  if (loMesh) props[name].lo = loGeometry(geo, loMesh.geometry.index.array); // a lighter copy shipped in the file, for far off
  if (name === 'ruinpillar') { // the same pillar toppled, half sunk in the sand
    const g = geo.clone(); g.rotateZ(Math.PI / 2); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y - (b.max.y - b.min.y) * 0.3, 0); g.computeBoundingSphere(); props.ruinfallen = { geo: g, mat: props[name].mat };
  }
}

const models = {}; // type -> { geo, mat:[player, enemy], height, platform }
// Most buildings ship a complete 4096-to-1 KTX2 mip chain.
const ANISO = 16; // three.js clamps this to what the GPU supports
function withNormals(m, src, k = 1) {
  if (!src || !src.normalMap) return;
  m.normalMap = src.normalMap; m.normalMap.anisotropy = ANISO;
  m.normalScale = (src.normalScale ? src.normalScale.clone() : new THREE.Vector2(1, 1)).multiplyScalar(k);
}
let ready = false;
export const modelsReady = () => ready;
const sites=new Map();
export function loadLandmark(type) {
  if(!Object.hasOwn(LANDMARKS,type))return;
  if(!sites.has(type))sites.set(type,stoneLayers(type,fromBase64).then(async lods=>{
    const plan=await landmarkScans(type,lods),geo=lods[0],mat=plan?landmarkMaterial(plan):masonryMaterial(true),height=geo.boundingBox.max.y;
    const parts=type==='ulughbeg'?[fitTimurid()]:[];
    return models[type]={geo,lods,mat:[mat,mat],height,parts,extent:Math.max(height,LANDMARKS[type].w)};
  }).catch(e=>{console.warn('Landmark unavailable',type,e);return null;}));
  return sites.get(type);
}
export const getModel=type=>(ready||sites.has(type))?models[type]:null;
// a yard of several joined stockpiles: made from the stockpile's own model once that is here
export function getYard(key){
  const base=getModel('stockpile');if(!base)return null;
  if(!models[key]){
    const geo=yardGeometry(base.geo,key),size=geo.boundingBox.getSize(new THREE.Vector3());
    const model=models[key]={...base,geo,lods:undefined,parts:[],smoke:[],extent:Math.max(size.x,size.y,size.z)};
    queueBuildingLods(key,model);
  }
  return models[key];
}

// A crown by its name (dimensions.js); that of a joined yard is laid out from its level's kit.
export const crownFile=name=>name.replace(/stockpile(\d)@.*/,'yard$1');
export function getCrown(name){
  const kit=getModel(crownFile(name));if(!kit||!name.includes('@'))return kit;
  if(!models[name]){
    const geo=yardCrown(kit.geo,name),size=geo.boundingBox.getSize(new THREE.Vector3());
    const model=models[name]={...kit,geo,lods:undefined,extent:Math.max(size.x,size.y,size.z)};
    queueBuildingLods(name,model);
  }
  return models[name];
}

// Shader hooks, as TSL nodes (WebGPU / WebGL 2): a material's flags (userData.team / weapon / cloth) are turned into its
// colour and position nodes. Buildings use physically based materials. A clone carries flags for the second livery.
function refreshNodes(mat) {
  const f = mat.userData, map = mat.map;
  if (f.team || f.weapon || f.building) {
    mat.colorNode = Fn(() => {
      const tx = map ? texture(map) : vec4(1.0), rgb = (f.building ? CROWNED.has(f.building) ? faced(buildingColor(map,f), masonryOf(map,f)) : buildingColor(map,f) : tx.rgb).toVar();
      if (f.team && !f.guide && !f.scans) { // rival colours (scanned buildings turn theirs themselves, src/scan-buildings.js): blue faction cloth turns red, tested on the texel in sRGB (0..255) as the old canvas pass did
        const s = pow(clamp(rgb, 0.0, 1.0), vec3(1.0 / 2.2)).mul(255.0);
        const blue = s.b.greaterThan(s.r.add(18.0)).and(s.b.greaterThan(s.g.add(8.0)));
        If(f.marble ? blue.and(shared) : blue, () => { rgb.assign(pow(vec3(min(255.0, s.b.mul(1.15)), s.g.mul(0.55), s.r.mul(0.6)).div(255.0), vec3(2.2))); });
      }
      const col = uniform(mat.color); // the material's own colour (materialColor would already include the map)
      const c = rgb.mul(col).toVar();
      if (f.weapon) { const w = attribute('_wcol', 'vec4'); If(w.a.greaterThan(0.5), () => { c.assign(col.mul(w.rgb)); }); } // Tripo weapons carry their colour per vertex
      return vec4(c, f.marble ? 1 : tx.a); // the alpha of a marble building is its lamplight: it must not thin the walls when they are seen through
    })();
  }
  if (f.cloth) {
    const sw = attribute('_sway', 'vec4');
    mat.positionNode = Fn(() => {
      const pos = positionLocal.toVar();
      If(sw.x.greaterThanEqual(0.0), () => {
        const kind = floor(sw.x.mul(0.5)), w = sw.x.sub(kind.mul(2.0));
        const wp = modelWorldMatrix.mul(vec4(positionLocal, 1.0)).xyz, seed = wp.x.mul(1.7).add(wp.z.mul(2.3));
        const d = select(kind.lessThan(0.5), sin(WIND.mul(6.0).sub(w.mul(6.0)).add(seed)).mul(0.05),                       // flag: wave runs out from the pole
          select(kind.lessThan(1.5), sin(WIND.mul(1.8).add(seed).add(w.mul(2.0))).mul(0.55).add(0.45).mul(0.03),            // banner: hem lifts off the wall
            sin(WIND.mul(2.2).add(seed).add(wp.x.mul(2.0))).mul(0.018)));                                                    // awning: slow billow
        pos.addAssign(sw.yzw.mul(d).mul(w).mul(windForce));
      });
      return pos;
    })();
  }
  mat.needsUpdate = true;
}
// The same material with another picture of the same size in UV: the 8K paint of Ultra Fidelity (src/ultra/units.js).
export function repaint(mat, map) { const m = mat.clone(); m.map = map; refreshNodes(m); return m; }
function teamSwap(mat) { mat.userData.team = true; refreshNodes(mat); }

// ---------- cloth: banners, flags and awnings wave in the wind ----------
// Each building GLB carries a per-vertex _SWAY (vec4) written by tools/add-sway.mjs:
// x = -1 for static vertices, else kind*2 + w (kind 0 flag, 1 hanging banner, 2 awning; w = 0 at the fixed edge .. 1 at the free edge),
// yzw = the direction that piece of cloth moves in (away from the wall, across the flag, or up for awnings).
export const WIND = uniform(0); // the cloth clock (render.js advances WIND.value; it stops while paused)
// Each building GLB carries a per-vertex _SWAY (tools/add-sway.mjs): banners, flags and awnings wave (refreshNodes)
function clothShader(mat) { mat.userData.cloth = true; refreshNodes(mat); }

// Posts along a square wall-walk (half-size W, model metres; the gate is on the +z side) in the order a garrison fills
// them: the front wall either side of the gate first (nearest the gate first), then the side walls from the front back,
// then the rear. Each post is [x, z, dir], dir facing out over the parapet (render convention: cos/sin in x/z).
function wallPosts(W, gate, step = 4.4) {
  const out = [], n = Math.max(1, Math.floor((2 * W) / step));
  for (let x = gate + step / 2; x <= W - step / 2; x += step) out.push([x, W, Math.PI / 2], [-x, W, Math.PI / 2]);
  for (let i = 0; i <= n; i++) { const z = W - (2 * W * i) / n; out.push([W, z, 0], [-W, z, Math.PI]); }
  const rear = []; for (let x = 0; x <= W - step / 2; x += step) rear.push(...(x ? [[x, -W, -Math.PI / 2], [-x, -W, -Math.PI / 2]] : [[0, -W, -Math.PI / 2]]));
  return out.concat(rear);
}
async function prepare(type, gltf) {
  const spec = SPECS[type];
  let mesh = null; const found = {}, partNames = new Set((spec.parts || []).map((p) => p.node)); gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (partNames.has(o.name)) found[o.name] = o;
    else if (!mesh) mesh = o;
  });
  const geo = toFloat(mesh.geometry); // handles quantized (KHR_mesh_quantization) exports too
  mesh.updateWorldMatrix(true, false); geo.applyMatrix4(mesh.matrixWorld);
  if (spec.cloth && !geo.attributes._sway) geo.setAttribute('_sway', new THREE.BufferAttribute(swayRegions(geo.attributes.position.array, spec.cloth), 4));
  if (spec.yaw) geo.rotateY(spec.yaw);
  geo.computeBoundingBox();
  const bb = geo.boundingBox, size = bb.getSize(new THREE.Vector3()), ctr = bb.getCenter(new THREE.Vector3()); let minY = bb.min.y; // bb is updated in place below
  if (spec.sunk || spec.aloft) minY = bb.min.y = 0; // reaches below the ground, which is open there (render-ground.js)
  if (spec.origin) { ctr.x = 0; ctr.z = 0; } // keep the model's own ground origin as the plot centre
  geo.translate(-ctr.x, -bb.min.y, -ctr.z);
  let sx, sy, sz;
  if (spec.unit) sx = sy = sz = spec.unit; // modelled at a known size (tools/civic/: 10 units a tile)
  else if (spec.fit) { sx = sz = spec.fit / Math.max(size.x, size.z); sy = spec.top ? spec.top / size.y : sx; }
  else { sx = spec.length / size.x; sy = sx * spec.ym; sz = sx * spec.zm; }
  const fort = !!geo.attributes._stone; // masonry: brings its own normals and shade
  const rampart = fort || !!spec.slots; // the pieces of a wall are turned one by one: their light is a sum of its own (rampartLight)
  geo.scale(sx, sy, sz); geo.computeBoundingBox(); if (!fort && !spec.normals) geo.computeVertexNormals(); // normals: true keeps the rounded ones of the model (SMOOTH in tools/bake-building.py)
  const tiled = !!geo.attributes._tile; if (tiled) { await civicPreview(); civicDetail(); if (['armoury', 'tannery', 'barracks'].includes(type.replace(/\d$/, ''))) loadArms(goods => { arms = goods; }); if (type === 'stockpile' || type === 'granary') loadStores(goods => { stores = goods; }); if (type === 'marblequarry') wantMarble(); if (type === 'camelyard' || type === 'datefarm') wantLoads(); }
  if (spec.marble) { await SETS[spec.marble].preview(); SETS[spec.marble].detail(); }
  if (fort) { await fortPreview(); fortDetail(); }
  else repairAtlas(type, geo, sx * mesh.matrixWorld.getMaxScaleOnAxis());
  const parts = [];
  for (const ps of spec.parts || []) { // moving parts: same placement as the body, re-centred on their pivot
    const part = found[ps.node]; if (!part) continue;
    const pg = toFloat(part.geometry); pg.applyMatrix4(part.matrixWorld);
    const pivot = new THREE.Vector3(...ps.pivot), axis = new THREE.Vector3(...ps.axis).normalize();
    if (spec.yaw) { pg.rotateY(spec.yaw); pivot.applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.yaw); axis.applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.yaw); }
    pg.translate(-ctr.x, -minY, -ctr.z); pg.scale(sx, sy, sz); pivot.set((pivot.x - ctr.x) * sx, (pivot.y - minY) * sy, (pivot.z - ctr.z) * sz);
    pg.translate(-pivot.x, -pivot.y, -pivot.z); if (!spec.normals) pg.computeVertexNormals();
    parts.push({ ...ps, geo: pg, pivot, axis, amp: ps.motion === 'slide' || ps.motion === 'stroke' ? (ps.amp || 0) * sx : ps.amp || 0 });
  }
  const src = mesh.material;
  // The ambient lighting attribute is shared by the wall kit, tower splits and every LOD.
  // Reserve it before preparing any draw, then the worker fills it in place.
  for (const g of [geo, ...parts.map(p => p.geo)]) {
    if (!g.attributes._shelter) g.setAttribute('_shelter', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
    if (!rampart) reserveBounce(g);
  }
  const kit = fort ? splitPieces(geo) : spec.slots ? splitSlots(geo) : null;
  const base = new THREE.MeshStandardNodeMaterial({ map: src.map || null, color: 0xffffff });
  const guide = !tiled && !fort && !spec.marble && await loadGuide(type), scans = tiled && civicScans(type);
  if (scans) { await scanPreview(); scanDetail(); }
  if (base.map || fort) {
    if (base.map) { base.map.colorSpace = THREE.SRGBColorSpace; base.map.anisotropy = ANISO; }
    base.userData.building = type;
    base.userData.tiled = tiled;
    base.userData.fort = fort;
    base.userData.marble = spec.marble;
    base.userData.rampart = rampart;
    if (scans) base.userData.scans = true;
    if (guide) base.userData.guide = true; // a copy of a material takes only plain data along
    base.userData.cloth = !!geo.attributes._sway;
    refreshNodes(base);
  }
  withNormals(base, src);
  if(type==='observatory')base.side=THREE.DoubleSide;
  if (base.map || fort) dressBuilding(base);
  const enemy = base.clone(); if (base.map) teamSwap(enemy);
  if (geo.getAttribute('_sway')) { clothShader(base); clothShader(enemy); for (const p of parts) if (!p.geo.getAttribute('_sway')) p.geo.setAttribute('_sway', new THREE.BufferAttribute(new Float32Array(p.geo.attributes.position.count * 4).fill(-1), 4)); } // a part is no cloth unless it says so
  if (spec.trough) parts.push(troughPart(WIND));
  if (spec.water) for (const p of basinParts(spec.water, spec.origin ? sx : 1, WIND, spec.falls)) { if (spec.origin) p.pivot.y -= minY * sy; parts.push(p); }
  if (spec.runnel) parts.push(...groveWater(sx, WIND));
  if(type==='observatory')parts.push(...await fitObservatory(geo,fromBase64,WIND));
  if (spec.instruments) parts.push(...await observatoryInstruments(fromBase64,WIND).catch(e=>{console.warn('The observatory stands without its instruments',e);return [];}));
  if (spec.pools) { // the citadel's court: basins as in render-basin.js, their floor of its own marble, one's own and a rival's
    const [own, rival] = [false, true].map(red => basinParts(spec.pools.map(b => ({ ...b, floor: SETS.ark.poolFloor(b.w * sx, b.d * sz, red) })), sx, WIND));
    own.forEach((p, i) => { p.pivot.y -= minY * sy; p.mat[1] = rival[i].mat[0]; parts.push(p); });
  }
  const height = Math.max(geo.boundingBox.max.y, spec.instruments || 0);
  const smoke = (spec.smoke || []).map(([x, y, z, kind]) => { // chimney mouths, in the placed model's local space
    const v = new THREE.Vector3(x, y, z); if (spec.yaw) v.applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.yaw);
    return { at: new THREE.Vector3((v.x - ctr.x) * sx, (v.y - bb.min.y) * sy, (v.z - ctr.z) * sz), kind };
  });
  const extent = geo.boundingBox.getSize(new THREE.Vector3());
  if (spec.flush) geo.userData.flush = spec.flush; // its floor runs out into the ground (render-ground.js)
  const model = models[type] = { geo, mat: [base, enemy], height, platform: spec.deck ? (spec.deck - minY) * sy : spec.platform ? height * spec.platform : 0, walk: spec.walk ? spec.walk * sx : 0,
    standard: spec.standard ? [(spec.standard[0] - ctr.x) * sx, (spec.standard[1] - minY) * sy, (spec.standard[2] - ctr.z) * sz] : null,
    lamps: spec.lamps ? spec.lamps.map(([x, z]) => [(x - ctr.x) * sx, (z - ctr.z) * sz]) : null,
    posts: spec.posts || spec.walk ? (spec.posts || wallPosts(spec.walk, spec.gate || 0, spec.step)).map(([x, z, d]) => [(x - ctr.x) * sx, (z - ctr.z) * sz, d]) : null,
    parts, smoke, extent: Math.max(extent.x, extent.y, extent.z), floor: spec.floor, kerb: spec.kerb, kit };
  if (geo.index && geo.index.count > 24000 && geo.attributes.uv) queueBuildingLods(type, model);
  if (geo.index && !rampart) queueBounce(type, model);
}

// The light that sand and walls throw into its shade (src/bounce.js), on a worker of its own so that no far level waits for it.
let bouncer, bouncerIdle, gathering = 0, noBounce = false;
function queueBounce(type, model) {
  if (noBounce) return;
  const failed = err => { console.warn('Bounced light unavailable, keeping the light of the city', err); noBounce = true; bouncer?.terminate(); };
  // Moving parts are lit where they hang at rest. What a part brings along ready-made (water, instruments) has a light of its own.
  const parts = model.parts.filter(p => p.pivot && p.geo?.attributes._bounce8);
  const placed = p => { const a = p.geo.attributes.position, out = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { out[3 * i] = a.getX(i) + p.pivot.x; out[3 * i + 1] = a.getY(i) + p.pivot.y; out[3 * i + 2] = a.getZ(i) + p.pivot.z; } return out; };
  try {
    clearTimeout(bouncerIdle);
    if (!bouncer) {
      bouncer = new Worker(new URL('./bounce-worker.js', import.meta.url), { type: 'module' });
      bouncer.onerror = failed;
      bouncer.onmessage = ({ data: { type, light } }) => {
        const md = models[type]; if (md) [md.geo, ...(md.lit || [])].forEach((g, i) => fillBounce(g, light[i]));
        if (--gathering === 0) bouncerIdle = setTimeout(() => { if (!gathering) { bouncer?.terminate(); bouncer = null; } }, 20000);
      };
    }
    model.lit = parts.map(p => p.geo); gathering++;
    const { position, normal } = model.geo.attributes;
    bouncer.postMessage({ type, position: position.array, normal: normal.array, index: model.geo.index.array, extra: parts.map(p => ({ position: placed(p), normal: p.geo.attributes.normal.array })) });
  } catch (err) { failed(err); }
}

let worker, workerIdle, pending = 0, unavailable = false;
function queueBuildingLods(type, model) {
  if (unavailable) return;
  const failed = (err) => {
    console.warn('Building LOD unavailable, keeping full meshes', err);
    unavailable = true;
    worker?.terminate();
  };
  try {
    clearTimeout(workerIdle);
    if (!worker) {
      worker = new Worker(new URL('./building-worker.js', import.meta.url), { type: 'module' });
      worker.onerror = failed;
      worker.onmessage = ({ data: { type, levels, afar, shelter } }) => {
        const md = models[type];
        if (shelter && !md.geo.attributes._stone) { // masonry brings its shade along
          const attr = md.geo.attributes._shelter;
          for (let i=0;i<attr.count;i++) attr.array[i] = shelter[i] / 255;
          attr.needsUpdate = true;
        }
        const mid = levels[0] ? loGeometry(md.geo, levels[0]) : md.geo;
        const far = levels[1] && levels[1].length < mid.index.count ? loGeometry(md.geo, levels[1]) : mid;
        md.lods = [md.geo, mid, far];
        md.afar = afar?.map(index => index.length < md.geo.index.count ? loGeometry(md.geo, index) : md.geo);
        // Reuse the compiled simplifier during a burst of construction.
        if (--pending === 0) workerIdle=setTimeout(()=>{
          if(!pending){worker?.terminate();worker=null;}
        },20000);
      };
    }
    const { index, attributes: a } = model.geo;
    pending++;
    worker.postMessage({ type, index: index.array, position: a.position.array, normal: a.normal.array, uv: a._stone ? fortPattern(model.geo) : a.uv.array, sway: a._sway?.array, tile: a._tile?.array, shade: a._stone && a._shelter.array, sizes: AFAR });
  } catch (err) { failed(err); }
}

// quantized (KHR_mesh_quantization) attributes -> plain float32 so matrices can be applied
function toFloat(geo) {
  const g = new THREE.BufferGeometry(); g.setIndex(geo.index);
  for (const name of ['position', 'normal', 'uv', 'color', '_sway']) {
    const a = geo.getAttribute(name); if (!a) continue;
    const out = new Float32Array(a.count * a.itemSize);
    const get = ['getX', 'getY', 'getZ', 'getW'];
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a[get[k]](i);
    if (name === '_sway') for (let i = 0; i < out.length; i++) out[i] /= i % 4 === 0 ? 21 : 127; // packed int8: x*21, dir*127
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  for (const [name, to] of [['_stone', '_stone'], ['_piece', '_piece'], ['_shade', '_shelter']]) { // masonry (src/fort-stone.js)
    const a = geo.getAttribute(name); if (!a) continue;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(to, new THREE.BufferAttribute(out, a.itemSize));
  }
  const at = geo.getAttribute('uv1'), kind = geo.getAttribute('uv2'); // a building of repeating tiles (src/civic-materials.js)
  if (at && kind) {
    const out = new Float32Array(at.count * 4);
    for (let i = 0; i < at.count; i++) out.set([at.getX(i), at.getY(i), kind.getX(i), kind.getY(i)], 4 * i);
    g.setAttribute('_tile', new THREE.BufferAttribute(out, 4));
  }
  return g;
}

// ---------- rigged siege engines: bake pose frames from moving parts ----------
// The GLB holds a body plus parts split out by tools/split-parts.mjs (arm/log and four wheels). Each frame is the body
// merged with the parts turned about their pivots: idle, walk0-7 (wheels roll one spoke gap per cycle, so it loops),
// attack0-N (catapult: throw + return, synced to the reload in render.js; ram: slow pull-back then the swing into the hit).
const THROW = [0.6, 1.3, 1.8, 2.0, 1.55, 1.0, 0.55, 0.2];             // arm angle (rad) per attack frame: up and over past vertical, then back down
const DOCK = [1.2, 0.85, 0.45, 0.12, 0];                                    // siege tower drawbridge (rad above flat) as it drops onto the wall
// trebuchet beam angle (rad, + = long end back over the top): fire 0-3, settle 4-5, wind back 6-9 (9 = cocked, long end down behind)
export const TREB = [2.1, 1.05, 0, -0.42, -0.15, 0, 0.7, 1.45, 2.3, 2.9];
const SWING = Array.from({ length: 10 }, (_, i) => {                       // log angle per attack frame (-: forward / impact)
  const ph = (i + 0.5) / 10; return ph < 0.8 ? -0.45 + 0.95 * (1 - Math.cos(Math.PI * ph / 0.8)) / 2 : 0.5 - 0.95 * (ph - 0.8) / 0.2;
});
function compactGeo(g) { // keep only the vertices this index uses
  const idx = g.index.array, map = new Int32Array(g.attributes.position.count).fill(-1), keep = [];
  const ni = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) { let v = map[idx[i]]; if (v < 0) { v = map[idx[i]] = keep.length; keep.push(idx[i]); } ni[i] = v; }
  const out = new THREE.BufferGeometry(); out.setIndex(new THREE.BufferAttribute(ni, 1));
  for (const name in g.attributes) { const a = g.attributes[name], n = a.itemSize, arr = new Float32Array(keep.length * n);
    keep.forEach((v, k) => { for (let c = 0; c < n; c++) arr[k * n + c] = a.array[v * n + c]; }); out.setAttribute(name, new THREE.BufferAttribute(arr, n)); }
  return out;
}
function mergeGeos(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const out = new THREE.BufferGeometry(), idx = new Uint32Array(ni); const names = Object.keys(list[0].attributes).filter((n) => list.every((g) => g.attributes[n]));
  const arrs = {}; for (const n of names) arrs[n] = new Float32Array(nv * list[0].attributes[n].itemSize);
  let vo = 0, io = 0;
  for (const g of list) { const gi = g.index.array; for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo; io += gi.length;
    for (const n of names) arrs[n].set(g.attributes[n].array, vo * g.attributes[n].itemSize); vo += g.attributes.position.count; }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); for (const n of names) out.setAttribute(n, new THREE.BufferAttribute(arrs[n], list[0].attributes[n].itemSize));
  return out;
}
function bakeRig(spec, rigParts) {
  const names = new Set(spec.rig.parts.map((p) => p.node));
  const body = compactGeo(mergeGeos(Object.keys(rigParts).filter((n) => !names.has(n)).flatMap((n) => rigParts[n])));
  const parts = spec.rig.parts.filter((p) => rigParts[p.node]).map((p) => ({ ...p, geo: compactGeo(mergeGeos(rigParts[p.node])), pv: new THREE.Vector3(...(p.pivot || [0, 0, 0])), ax: new THREE.Vector3(...(p.axis || [0, 1, 0])).normalize() }));
  const T = new THREE.Matrix4(), R = new THREE.Matrix4(), V = new THREE.Vector3();
  const pose = (main, wheel) => {
    const list = [body], Ms = {};
    for (const p of parts) {
      if (p.role === 'hang') continue;
      const ang = p.role === 'wheel' ? wheel * (p.roll || 1) : main;
      if (!ang) { list.push(p.geo); continue; }
      const M = new THREE.Matrix4();
      if (p.role === 'swing') { // two parallel chains: the log stays level and travels on an arc (chain length p.chain)
        const L = p.chain || 0.18, f = p.ax.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(); // forward (toward the tip) = axis x up
        M.makeTranslation(f.x * -L * Math.sin(ang), L * (1 - Math.cos(ang)), f.z * -L * Math.sin(ang));
      } else M.makeTranslation(p.pv.x, p.pv.y, p.pv.z).multiply(R.makeRotationAxis(p.ax, ang)).multiply(T.makeTranslation(-p.pv.x, -p.pv.y, -p.pv.z));
      Ms[p.node] = M; list.push(p.geo.clone().applyMatrix4(M));
    }
    for (const p of parts) { // hanging pieces (counterweight, sling) follow the end they hang from but stay upright
      if (p.role !== 'hang') continue;
      const M = Ms[p.on]; if (!M) { list.push(p.geo); continue; }
      V.set(...p.at).applyMatrix4(M); list.push(p.geo.clone().translate(V.x - p.at[0], V.y - p.at[1], V.z - p.at[2]));
    }
    const g = mergeGeos(list); g.rotateY(spec.yaw || 0); return g;
  };
  const rest = spec.rig.rest || 0, out = { idle: pose(rest, 0) }, gap = 2 * Math.PI / (spec.rig.spokes || 8);
  if (parts.some((p) => p.role === 'wheel')) for (let k = 0; k < 8; k++) out['walk' + k] = pose(rest, gap * k / 8);
  const sync = spec.rig.sync, seq = sync === 'throw' ? THROW : sync === 'dock' ? DOCK : sync === 'treb' ? TREB : SWING;
  if (sync !== 'roll') seq.forEach((a, k) => { out['attack' + k] = pose(a, 0); });
  // Every rigid pose was assembled in the same part order. Share
  // topology and UVs, so wheels and hinges never change their cuts as
  // a weapon moves and the simplifier runs only once per engine.
  for(const g of Object.values(out)){
    g.setIndex(out.idle.index);
    if(out.idle.attributes.uv)g.setAttribute('uv',out.idle.attributes.uv);
  }
  return out;
}

// Tripo weapons in the unit frames carry their own colour (vertex attribute _wcol, alpha 1) instead of a texel
function weaponShader(mat) { mat.userData.weapon = true; refreshNodes(mat); }

// ---------- Smart-Rig mounts: procedural poses ----------
// The skeletons of tools/mounts/rig.py: legs run shoulder/hip -> elbow/stifle -> knee/hock -> fetlock. Left = +X in the file
// (the models face +Z). A rider turns at the waist and the chest, and his arms are laid to his weapon by rider-rig.js.
const LEGS = Object.fromEntries(['LF', 'RF', 'LH', 'RH'].map((l) => [l, [0, 1, 2, 3].map((i) => l + i)]));
const MOUNT_RIGS = {
  horse: { legs: LEGS, neck: ['Neck', 'Head'], tail: ['Tail1', 'Tail2'], rider: ['Rider1', 'Rider2'], arms: ['L', 'R'] },
  camel: { legs: LEGS, neck: ['Neck', 'Head'], tail: ['Tail1', 'Tail2'], rider: ['Rider1', 'Rider2'], arms: ['R'] },
};
// the war elephant: column legs whose front wrists fold back and hind knees bend; a
// four-bone trunk; no weapon: it rears up and slams down (strike: [rear 0..1, trunk curl, head nod] per frame, the
// last frame just before the blow lands, synced to its attack cooldown)
MOUNT_RIGS.elephant = {
  legs: LEGS,
  bend: { F: [-0.2, 1.0, 0.3], H: [0.7, -0.35, 0.2] }, neck: ['Neck', 'Head'], tail: ['Tail1', 'Tail2'], rider: [], trunk: ['Trunk1', 'Trunk2', 'Trunk3', 'Trunk4'], body: 'Body',
  strike: [[0, 0.3, 0.12], [0, 0.1, 0.06], [0.1, -0.1, 0], [0.45, -0.5, -0.08], [0.8, -0.8, -0.12], [1, -0.9, -0.15]],
};
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

// bake a Smart-Rig mount into frames: idle, walk0..7 (gait), rest0..3 (fidget), attack0..5 (the rider fights), facing +X
function prepareMount(kind, gltf) {
  const spec = UNIT_SPECS[kind].mount, rig = MOUNT_RIGS[spec.rig], scene = gltf.scene; let sk = null;
  scene.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o; });
  if (!sk) throw new Error('mount without a skinned mesh');
  const bones = {}; for (const b of sk.skeleton.bones) bones[b.name] = b;
  sk.skeleton.pose(); scene.updateMatrixWorld(true); sk.skeleton.update();
  const q0 = {}, qp = {}; // bind-pose local rotation, and the parent's world rotation, per bone
  for (const b of sk.skeleton.bones) { q0[b.name] = b.quaternion.clone(); qp[b.name] = b.parent.getWorldQuaternion(new THREE.Quaternion()); }
  const tq = new THREE.Quaternion(), tp = new THREE.Quaternion();
  // rotate a bone about a world axis (in the bind frame); turns down a chain add up, as the axes stay put
  const turn = (name, axis, ang) => { const b = bones[name]; if (!b || !ang) return; tp.copy(qp[name]); tq.setFromAxisAngle(axis, ang); b.quaternion.premultiply(tp).premultiply(tq).premultiply(tp.invert()); };
  // The hooves lead and the legs are solved for them (gait.js), so a planted hoof keeps its place on the ground.
  const gait = GAITS[spec.rig], hoof = {}, bends = { F: [-0.25, 1.25], H: [-0.5, 0.95] };
  const setHooves = () => { // joints and soles in the bind pose, in the plane the legs swing in
    const at = new THREE.Vector3(), out = sk.matrixWorld.clone().multiply(sk.bindMatrixInverse), p = sk.geometry.attributes.position, si = sk.geometry.attributes.skinIndex, sw = sk.geometry.attributes.skinWeight;
    for (const leg in rig.legs) {
      const last = rig.legs[leg].slice(2).map((nm) => sk.skeleton.bones.indexOf(bones[nm])), pts = [];
      for (let i = 0; i < p.count; i++) for (let k = 0; k < 4; k++) if (last.includes(si.getComponent(i, k)) && sw.getComponent(i, k) > .4) { at.fromBufferAttribute(p, i); sk.applyBoneTransform(i, at); at.applyMatrix4(sk.matrixWorld); pts.push([at.y, at.z]); break; }
      const lo = pts.reduce((a, q) => Math.min(a, q[0]), Infinity), size = pts.reduce((a, q) => Math.max(a, q[0]), -Infinity) - lo, sole = pts.filter((q) => q[0] < lo + size * .15);
      const joints = rig.legs[leg].map((nm) => { at.setFromMatrixPosition(bones[nm].matrixWorld).applyMatrix4(out); return [at.y, at.z]; }); // the skin comes out in the mesh's own space
      joints.push([lo, sole.reduce((a, q) => a + q[1], 0) / sole.length]);
      hoof[leg] = joints;
    }
  };
  setHooves();
  const srcBox = new THREE.Box3().setFromObject(sk), bodyLen = srcBox.max.z - srcBox.min.z, midY = hoof.LF[0][0], path = [0, 0, 0], move = {};
  const legs = (t) => {
    bodyMotion(gait, t, bodyLen, move);
    const c = Math.cos(-move.pitch), s = Math.sin(-move.pitch);
    for (const leg in rig.legs) {
      hoofPath(gait, leg, t, bodyLen, path);
      const j = hoof[leg], y = j[4][0] + path[1] - move.dy - midY, z = j[4][1] + path[0]; // into the moving trunk's frame
      const bend = (rig.bend || bends)[leg[1] === 'F' ? 'F' : 'H'];
      const { turns } = solveLeg(j, bend, [y * c - z * s + midY, y * s + z * c], path[2] - move.pitch);
      turns.forEach((a, i) => turn(rig.legs[leg][i], AX.x, a));
    }
  };
  const nod = (a) => turn(rig.neck[0], AX.x, a), swish = (a) => { turn(rig.tail[0], AX.y, a); turn(rig.tail[1], AX.y, a * 0.6); };
  const curl = (a, side = 0) => { for (const b of rig.trunk || []) { turn(b, AX.x, a); turn(b, AX.y, side); } }; // - lifts the trunk forward and up
  // The riders' arms stay at rest here: rider-rig.js lays them to the weapon in scaled model space. It needs to know which
  // corners hang on them, and where their joints are in every frame.
  const src=sk.geometry,n=src.attributes.position.count,v=new THREE.Vector3();
  const su=src.attributes.uv,uv=new Float32Array(n*2);
  for(let i=0;i<n;i++){uv[i*2]=su.getX(i);uv[i*2+1]=su.getY(i);}
  const uvA=new THREE.BufferAttribute(uv,2),wcA=new THREE.BufferAttribute(new Float32Array(n*4),4);
  const body = spec.howdah && bones[rig.body];
  const arms = rig.arms?.map((side) => {
    const chain = ['Arm' + side + '0', 'Arm' + side + '1', 'Arm' + side + '2', 'Grip' + side].map((nm) => bones[nm]), ids = chain.slice(0, 3).map((b) => sk.skeleton.bones.indexOf(b));
    const si = src.attributes.skinIndex, sw = src.attributes.skinWeight, weight = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const j = ids.indexOf(si.getComponent(i, k)); if (j >= 0) weight[i * 3 + j] += sw.getComponent(i, k); }
    return { side: side === 'R' ? 1 : 0, chain, weight };
  });
  const faired = fairNormals(src);
  const bake = (fn,dy=0,pitch=0) => {
    for (const b of sk.skeleton.bones) b.quaternion.copy(q0[b.name]);
    if (fn) fn();
    scene.updateMatrixWorld(true); sk.skeleton.update();
    const deck = body ? { m: body.matrixWorld.clone(), dy } : null;
    const pos = new Float32Array(n * 3), c = Math.cos(pitch), s = Math.sin(pitch);
    const lean = (v) => { const y = v.y - midY, z = v.z; v.y = y * c - z * s + midY + dy; v.z = y * s + z * c; return v; };
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.attributes.position, i); sk.applyBoneTransform(i, v); lean(v.applyMatrix4(sk.matrixWorld)); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('uv',uvA);g.setAttribute('_wcol',wcA);
    g.setIndex(src.index);
    if(!spec.weapon)faired(g);
    g.userData.deck = deck;
    if (arms) { const M = sk.matrixWorld.clone().multiply(sk.bindMatrixInverse); g.userData.joints = arms.map((a) => a.chain.map((b) => lean(new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(M)))); }
    return g;
  };
  const raw = { idle: bake(null) };
  for (let i = 0; i < 8; i++) { const t = i / 8, s = 2 * Math.PI * t; // gait cycle (what the sim shows while moving)
    bodyMotion(gait, t, bodyLen, move); const { dy, pitch } = move;
    raw['walk' + i] = bake(() => { legs(t); nod(gait.nod * Math.sin(s * (gait.double ? 2 : 1) + 1.2) - pitch * .7); swish(0.18 * Math.sin(s)); curl(0.06 * Math.sin(s + 1), 0.05 * Math.sin(s)); for (const r of rig.rider) turn(r, AX.x, 0.05 * Math.sin(s + 2) - pitch * .8); }, dy, pitch);
    raw['walk' + i].userData.grounded = true;
  }
  for (let i = 0; i < 4; i++) { const s = 2 * Math.PI * i / 4; raw['rest' + i] = bake(() => { nod(0.05 * Math.sin(s)); swish(0.28 * Math.sin(s + 1)); curl(-0.12 * Math.max(0, Math.sin(s + 0.5)), 0.08 * Math.sin(s)); }); }
  if(spec.weapon)[0,.5,1,1,.6,.2].forEach((amount,i)=>{
    raw['attack'+i]=bake(()=>{
      for(const r of rig.rider)turn(r,AX.y,amount*.14);
      nod(.03*amount);
    });
  });
  (rig.strike || []).forEach(([rear, tr, hd], i) => { raw['attack' + i] = bake(() => { // rear up on the hind legs, front feet off the ground, trunk raised; then slam down
    turn(rig.body, AX.x, -0.16 * rear); for (const L of ['LH', 'RH']) turn(rig.legs[L][0], AX.x, 0.16 * rear);
    for (const L of ['LF', 'RF']) { turn(rig.legs[L][0], AX.x, -0.3 * rear); turn(rig.legs[L][2], AX.x, 0.9 * rear); }
    curl(tr * 0.5); nod(hd); swish(0.2 * rear); }); });
  for (const b of sk.skeleton.bones) b.quaternion.copy(q0[b.name]);
  // the models face +Z: turn to +X, base on y=0, centred, scaled to length
  for (const f in raw) raw[f].rotateY(Math.PI / 2);
  const idle = raw.idle; idle.computeBoundingBox(); const b2 = idle.boundingBox.clone(), ctr = b2.getCenter(new THREE.Vector3()), k = spec.length / (b2.max.x - b2.min.x);
  const frames = {};
  for (const f in raw) { const g = raw[f]; g.translate(-ctr.x, -b2.min.y, -ctr.z); g.scale(k, k, k); g.computeBoundingSphere(); frames[f] = g;
    for (const p of g.userData.joints?.flat() || []) p.set(p.z, p.y, -p.x).sub(v.set(ctr.x, b2.min.y, ctr.z)).multiplyScalar(k); }
  // The howdah rides on the body bone. Carry its seats through every baked frame, so the archers keep their feet on its
  // floor while the elephant bobs on the run and rears up to strike: seat = N * bob * T * Body_f * Body_idle^-1 * T^-1 * N^-1
  // (T: skinning to model space, N: the turn, base and scale above). tilt = how far the floor pitches nose-up, in radians:
  // the archers lean with it, or the canopy's front edge would cut through their heads when the elephant rears
  let howdah = null;
  if (body) {
    const T = sk.matrixWorld.clone().multiply(sk.bindMatrixInverse), Ti = T.clone().invert();
    const N = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-ctr.x, -b2.min.y, -ctr.z)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
    const Ni = N.clone().invert(), rest = idle.userData.deck.m.clone().invert(), M = new THREE.Matrix4(), bob = new THREE.Matrix4(), p = new THREE.Vector3();
    howdah = {};
    for (const f in frames) {
      const { m, dy } = frames[f].userData.deck;
      M.copy(N).multiply(bob.makeTranslation(0, dy, 0)).multiply(T).multiply(m).multiply(rest).multiply(Ti).multiply(Ni);
      const ahead = p.set(1, 0, 0).transformDirection(M), tilt = Math.atan2(ahead.y, ahead.x);
      howdah[f] = { seats: spec.howdah.flatMap((s) => p.fromArray(s).applyMatrix4(M).toArray()), tilt };
    }
  }
  if(spec.weapon)rigRider(kind,frames,arms,faired);
  for (let i = 0; i < 8; i++) frames['walk' + i].userData.grounded = true; // a gallop has a moment in the air: no snapping down
  const group = (pre) => Object.keys(frames).filter((nm) => new RegExp('^' + pre + '\\d+$').test(nm)).sort((a, b) => parseInt(a.slice(pre.length)) - parseInt(b.slice(pre.length)));
  const mat = sk.material, base = new THREE.MeshLambertNodeMaterial({ map: mat.map || null, color: new THREE.Color(1.3, 1.26, 1.2) });
  if (base.map) { base.map.colorSpace = THREE.SRGBColorSpace; base.map.anisotropy = ANISO; }
  const enemy = base.clone(); if (base.map) teamSwap(enemy);
  weaponShader(base); weaponShader(enemy);
  units[kind] = { sync: rig.strike ? 'strike' : null, nv: 1, frames, mat: [base, enemy], height: frames.idle.boundingSphere.radius, walk: group('walk'),
    attack: group('attack'), work: ['idle'], sets: { rest: group('rest') }, mount: { built: true, gait: gait.travel * spec.length * UNIT_SCALE }, howdah };
}
// ---------- rigged humans (Meshy + Mixamo skeleton) ----------
// a plain hammer: handle along +Y from the grip, head across X at the top; its colour rides in _wcol (weaponShader)
function hammerGeo() {
  const forged=toolMesh('engineerHammer');
  if(forged)return forged.toNonIndexed();
  const parts = [[new THREE.BoxGeometry(0.03, 0.36, 0.03).translate(0, 0.09, 0), [0.42, 0.27, 0.14]], [new THREE.BoxGeometry(0.15, 0.055, 0.06).translate(0.015, 0.265, 0), [0.2, 0.2, 0.22]],
    [new THREE.BoxGeometry(0.036, 0.05, 0.036).translate(0, -0.09, 0), [0.3, 0.19, 0.1]]];
  const gs = parts.map(([g, c]) => { g = g.toNonIndexed(); const n = g.attributes.position.count, w = new Float32Array(n * 4), uv = new Float32Array(n * 2).fill(0.5);
    for (let i = 0; i < n; i++) w.set([c[0], c[1], c[2], 1], i * 4); g.setAttribute('_wcol', new THREE.BufferAttribute(w, 4)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.deleteAttribute('normal'); return g; });
  return mergeGeometries(gs, false);
}
// the dervish's staff: grip at the origin, shaft along +Y (butt 0.56 below the grip), a brass knob and a turquoise band on top
function staffGeo() {
  const forged=toolMesh('staff');
  if(forged)return forged;
  const C = (g, c) => { g = g.toNonIndexed(); const n = g.attributes.position.count, w = new Float32Array(n * 4), uv = new Float32Array(n * 2).fill(0.5);
    for (let i = 0; i < n; i++) w.set([c[0], c[1], c[2], 1], i * 4); g.setAttribute('_wcol', new THREE.BufferAttribute(w, 4)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.deleteAttribute('normal'); return g; };
  return mergeGeometries([C(new THREE.CylinderGeometry(0.011, 0.013, 0.9, 7).translate(0, -0.11, 0), [0.34, 0.2, 0.1]),
    C(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 8).translate(0, 0.33, 0), [0.1, 0.5, 0.5]),
    C(new THREE.SphereGeometry(0.024, 9, 7).translate(0, 0.37, 0), [0.8, 0.6, 0.22]), C(new THREE.ConeGeometry(0.008, 0.03, 6).translate(0, 0.405, 0), [0.8, 0.6, 0.22])], false);
}
function prepareHuman(kind, gltf) {
  const spec = UNIT_SPECS[kind], H = spec.human, scene = gltf.scene; let sk = null;
  scene.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o; });
  if (!sk) throw new Error('human without a skinned mesh');
  const bones = {}; for (const b of sk.skeleton.bones) bones[b.name.replace(/^mixamorig:?/, '')] = b;
  const hips = bones.Hips, src = sk.geometry, n = src.attributes.position.count, v = new THREE.Vector3();
  // no skeleton.pose(): Meshy/Mixamo rigs bind ~15% larger than the rest pose their clips animate from, so bake everything
  // (idle without a clip included) from the rest pose the file loads in
  scene.updateMatrixWorld(true); sk.skeleton.update();
  const whirl=kind==='dervish';
  const fitted=whirl?fitDervish(sk):null,skin=fitted?.skin||sk;
  const hip0 = hips.position.clone(), q0 = new Map(); for (const b of sk.skeleton.bones) q0.set(b, b.quaternion.clone());
  // Meshy-space points -> the quantized mesh space the skinning comes out in (see prepareMount)
  const qb = new THREE.Box3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.attributes.position, i); sk.applyBoneTransform(i, v); qb.expandByPoint(v.applyMatrix4(sk.matrixWorld)); }
  const [rmin,rmax]=H.box,qs=(qb.max.y-qb.min.y)/(rmax[1]-rmin[1]);
  const hand=bones.RightHand;
  const pole=!!H.tool;
  const held=H.bare?null:H.tool==='staff'?staffGeo():pole?weaponMesh(H.tool):hammerGeo();
  const tool=held?.index?held.toNonIndexed():held;
  const scale=(pole?H.toolScale:1)*qs;
  const m=tool?.attributes.position.count||0;
  if(tool){tool.scale(scale,scale,scale);tool.computeBoundingBox();}
  const N = n + m, uv = new Float32Array(N * 2), wcol = new Float32Array(N * 4);
  const su = src.attributes.uv; for (let i = 0; i < n; i++) { uv[i * 2] = su.getX(i); uv[i * 2 + 1] = su.getY(i); }
  if(m){uv.set(tool.attributes.uv.array,n*2);wcol.set(tool.attributes._wcol.array,n*4);}
  const bi = src.index.array, idx = new Uint32Array(bi.length + m); idx.set(bi); for (let k = 0; k < m; k++) idx[bi.length + k] = n + k;
  const uvA = new THREE.BufferAttribute(uv, 2), wcA = new THREE.BufferAttribute(wcol, 4), ixA = new THREE.BufferAttribute(idx, 1);
  const mixer = new THREE.AnimationMixer(scene), clip = (nm) => gltf.animations.find((c) => c.name === nm);
  const tq = new THREE.Quaternion(), pq = new THREE.Quaternion();
  const turn = (name, axis, ang) => { const b = bones[name]; if (!b || !ang) return; b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(pq); tq.setFromAxisAngle(axis, ang); b.quaternion.premultiply(pq).premultiply(tq).premultiply(pq.invert()); };
  const hl = new THREE.Vector3(), hr = new THREE.Vector3(), tmp = new THREE.Vector3();
  const gripAt = (h, f, out) => out.setFromMatrixPosition(h.matrixWorld).lerp(tmp.setFromMatrixPosition(f.matrixWorld), 0.6);
  const bp = new THREE.Vector3(), cp = new THREE.Vector3(), rq = new THREE.Quaternion();
  const aim = (name, child, dir) => { // point a bone at a world direction (toward its child joint)
    const b = bones[name], c = bones[child]; if (!b || !c) return; scene.updateMatrixWorld(true);
    bp.setFromMatrixPosition(b.matrixWorld); cp.setFromMatrixPosition(c.matrixWorld); rq.setFromUnitVectors(cp.sub(bp).normalize(), dir.clone().normalize());
    b.parent.getWorldQuaternion(pq); b.quaternion.premultiply(pq).premultiply(rq).premultiply(pq.invert());
  };
  // two-bone IK: put a hand on a world point, the elbow bent toward `pole` (an arm a bit short just reaches toward it)
  const ws = (nm) => new THREE.Vector3().setFromMatrixPosition(bones[nm].matrixWorld);
  const reach = (side, target, poleDir) => {
    scene.updateMatrixWorld(true);
    const S = ws(side + 'Arm'), a = S.distanceTo(ws(side + 'ForeArm')), b = ws(side + 'ForeArm').distanceTo(ws(side + 'Hand'));
    const to = target.clone().sub(S), D = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, to.length())), u = to.normalize();
    const ca = (a * a + D * D - b * b) / (2 * a * D), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    const p = poleDir.clone().sub(u.clone().multiplyScalar(poleDir.dot(u))).normalize();
    const E = S.clone().addScaledVector(u, a * ca).addScaledVector(p, a * sa);
    aim(side + 'Arm', side + 'ForeArm', E.clone().sub(S)); scene.updateMatrixWorld(true);
    aim(side + 'ForeArm', side + 'Hand', S.clone().addScaledVector(u, D).sub(ws(side + 'ForeArm')));
  };
  // The same for a leg. The sole keeps the slant it has in the rest pose.
  const step = (side, ankle, rest) => {
    scene.updateMatrixWorld(true);
    const S = ws(side + 'UpLeg'), a = S.distanceTo(ws(side + 'Leg')), b = ws(side + 'Leg').distanceTo(ws(side + 'Foot'));
    const to = ankle.clone().sub(S), D = Math.min(a + b - 1e-4, to.length()), u = to.normalize(), ca = (a * a + D * D - b * b) / (2 * a * D);
    const p = new THREE.Vector3(side === 'Left' ? .25 : -.25, 0, 1); p.addScaledVector(u, -p.dot(u)).normalize();
    aim(side + 'UpLeg', side + 'Leg', u.clone().multiplyScalar(ca).addScaledVector(p, Math.sqrt(Math.max(0, 1 - ca * ca)))); scene.updateMatrixWorld(true);
    aim(side + 'Leg', side + 'Foot', S.addScaledVector(u, D).sub(ws(side + 'Leg'))); scene.updateMatrixWorld(true);
    const foot = bones[side + 'Foot']; foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rest));
  };
  const bake = (c, t, fn, twoHand, noTool) => {
    mixer.stopAllAction(); for (const b of sk.skeleton.bones) b.quaternion.copy(q0.get(b)); hips.position.copy(hip0);
    if (c) { const a = mixer.clipAction(c); a.reset().play(); mixer.setTime(t); }
    hips.position.x = hip0.x; hips.position.z = hip0.z; // in place: the sim moves him
    if (fn) fn();
    scene.updateMatrixWorld(true); sk.skeleton.update();
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.attributes.position, i); skin.applyBoneTransform(i, v); v.applyMatrix4(sk.matrixWorld); pos.set([v.x, v.y, v.z], i * 3); }
    let dy = 0; // polearm men have no idle clip to match the walk's hip height: stand every frame on its lowest foot
    if (pole || H.bare) { let lo = Infinity; for (let i = 0; i < n; i++) lo = Math.min(lo, pos[i * 3 + 1]); dy = qb.min.y - lo; for (let i = 0; i < n; i++) pos[i * 3 + 1] += dy; }
    let contact;
    if(tool&&!noTool){
      gripAt(hand,bones.RightHandMiddle1,hr);hr.y+=dy;
      const origin=hr.clone();
      let up,side;
      if(twoHand==='carry'){
        up=new THREE.Vector3(0,1,H.lean||0).normalize();
        if(fitted){
          hl.setFromMatrixPosition(bones.RightForeArm.matrixWorld);hl.y+=dy;
          fitted.grip(pos,dy,up,hl,hr);origin.copy(hr);
        }
        const lift=(fn?.lift||0)*qs;
        origin.addScaledVector(up,-tool.boundingBox.min.y-(hr.y-qb.min.y-lift)/up.y);
        side=new THREE.Vector3(0,0,1);
      }else if(fn?.dir){
        up=fn.dir;
        origin.addScaledVector(up,(pole?.48:.016)*qs);
        side=new THREE.Vector3(0,-up.z,up.y);
      }else if(pole){
        hl.setFromMatrixPosition(bones.RightForeArm.matrixWorld);hl.y+=dy;
        up=hr.clone().sub(hl).normalize();
        if(fitted){
          up.set(.025,1,.26).normalize();
          fitted.grip(pos,dy,up,hl,hr);origin.copy(hr);
        }
        origin.addScaledVector(up,(H.slide||0)*qs);
        side=new THREE.Vector3(1,0,0).cross(up);
        if(side.lengthSq()<1e-4)side.set(0,0,1);
      }else{
        // During the walk keep the head clear of the legs.
        up=new THREE.Vector3(-.25,-.68,1).normalize();
        side=new THREE.Vector3(0,1,0);
      }
      const tp=place(tool.clone(),origin,up,side).attributes.position;
      pos.set(tp.array,n*3);
      if(fn?.spacing){
        gripAt(bones.LeftHand,bones.LeftHandMiddle1,hl);hl.y+=dy;
        contact=hr.clone().addScaledVector(up,fn.spacing).distanceTo(hl)/qs;
      }
    }else if(m){
      hr.setFromMatrixPosition(hand.matrixWorld);
      for(let i=0;i<m;i++)pos.set([hr.x,hr.y,hr.z],(n+i)*3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', uvA); g.setAttribute('_wcol', wcA); g.setIndex(ixA); g.computeVertexNormals();
    if(contact!==undefined)g.userData.handleGap=contact;
    return g;
  };
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  const idleC = clip(H.idle), walkC = clip(H.walk);
  let raw;
  if (pole) { // polearm infantry: no idle clip, so the bind pose with the arms brought down; the walk keeps the right arm on the shaft
    const carryArm = () => { aim('RightArm', 'RightForeArm', new THREE.Vector3(-0.22, -1, 0.06)); aim('RightForeArm', 'RightHand', new THREE.Vector3(-0.05, 0.3, 1)); };
    const restArm = () => { aim('LeftArm', 'LeftForeArm', new THREE.Vector3(0.18, -1, 0.02)); aim('LeftForeArm', 'LeftHand', new THREE.Vector3(0.08, -1, 0.25)); };
    const idleFn = () => { carryArm(); restArm(); };
    raw = { idle: bake(idleC, 0, idleFn, 'carry') };
    if (walkC) for (let i = 0; i < 8; i++) { const f = () => carryArm(); f.lift = 0.04; raw['walk' + i] = bake(walkC, (walkC.duration * i) / 8, f, 'carry'); }
    const actC = H.act && clip(H.act);
    if (actC) H.actAt.forEach((f,i)=>{
      const pose=bake(actC,actC.duration*f,whirl?()=>hips.quaternion.copy(q0.get(hips)):null,true);
      if(whirl)pose.userData.turn=whirlAngle(f,1);
      raw['attack'+i]=pose;
    });
    const P = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const b of sk.skeleton.bones) b.quaternion.copy(q0.get(b)); hips.position.copy(hip0); scene.updateMatrixWorld(true);
    const wq = (nm) => bones[nm].getWorldQuaternion(new THREE.Quaternion()), stance = { hips: ws('Hips'), Left: ws('LeftFoot'), Right: ws('RightFoot'), LeftQ: wq('LeftFoot'), RightQ: wq('RightFoot') };
    if (!actC)
    // the attack, posed: frame 0 is the moment of the hit (render.js plays the set once per cooldown from the blow) —
    // thrust home, hold, draw back to guard, wind back for the next thrust. [lean, right upper arm, right forearm, left upper arm, left forearm, twist]
    // [lean, twist, right fist from the right shoulder (raw metres: +X his left, +Y up, +Z ahead), shaft direction, hips ahead, hips down]
    [[0.36, 0.24, P(0.06, -0.18, 0.5), P(0.04, -0.1, 1), .15, .13],    // thrust home
     [0.32, 0.22, P(0.05, -0.2, 0.45), P(0.04, -0.09, 1), .13, .125],  // hold
     [0.14, 0.05, P(0.02, -0.3, 0.18), P(0.06, 0.02, 1), .05, .085],   // draw back
     [0.06, -0.08, P(0, -0.36, 0.06), P(0.08, 0.14, 1), -.01, .07],    // guard
     [0.0, -0.22, P(-0.04, -0.33, -0.15), P(0.1, 0.16, 1), -.07, .08],  // wind back
     [-0.04, -0.3, P(-0.05, -0.32, -0.22), P(0.1, 0.14, 1), -.09, .095]] // coiled
      .forEach(([lean, tw, rOff, dir, ahead, sink], i) => {
        const f = () => {
          // Feet planted in a long guard, left foot leading; the hips carry his weight into the thrust and back out of it.
          const at = stance.hips.clone().add(P(0, -sink * qs, ahead * qs)); hips.position.copy(hips.parent.worldToLocal(at)); turn('Hips', Y, -.22 + tw * .3);
          step('Left', stance.Left.clone().add(P(.02, 0, .3).multiplyScalar(qs)), stance.LeftQ); step('Right', stance.Right.clone().add(P(-.06, 0, -.25).multiplyScalar(qs)), stance.RightQ);
          turn('Spine', X, lean * 0.6); turn('Spine1', X, lean * 0.4); turn('Spine1', Y, tw); scene.updateMatrixWorld(true);
          const goal=ws('RightArm').addScaledVector(rOff,qs);
          // Keep the butt on the outside of the coat in the wind-up.
          f.spacing=.328*qs;
          f.dir=fitHandle(ws,reach,aim,goal,dir,f.spacing);
        };
        raw['attack'+i]=bake(null,0,f,'thrust');
      });
  } else if (H.bare) { // empty-handed (the hakim): bind pose with the arms down for idle, the walk, a clip as his act (heal)
    const restArms = () => { aim('RightArm', 'RightForeArm', new THREE.Vector3(-0.18, -1, 0.02)); aim('RightForeArm', 'RightHand', new THREE.Vector3(-0.08, -1, 0.25)); aim('LeftArm', 'LeftForeArm', new THREE.Vector3(0.18, -1, 0.02)); aim('LeftForeArm', 'LeftHand', new THREE.Vector3(0.08, -1, 0.25)); };
    raw = { idle: bake(idleC, 0, idleC ? null : restArms) };
    const actC = clip(H.act); if (actC) (H.actAt || [0.2, 0.35, 0.5, 0.65, 0.8, 0.95]).forEach((f, i) => { raw['attack' + i] = bake(actC, actC.duration * f); });
  } else raw = { idle: bake(idleC, 0) };
  if (!pole && walkC) for (let i = 0; i < 8; i++) raw['walk' + i] = bake(walkC, (walkC.duration * i) / 8);
  if(kind==='engineer'){
    const swing=(pose,pair)=>{
      const [x,y,z,angle,lean,twist]=pose;
      const f=()=>{
        turn('Spine',X,.59*lean);turn('Spine1',X,.41*lean);
        turn('Spine1',Y,twist);turn('Neck',X,-.48*lean);
        scene.updateMatrixWorld(true);
        const mid=ws('RightArm').lerp(ws('LeftArm'),.5);
        const goal=mid.addScaledVector(new THREE.Vector3(x,y,z),qs);
        const axis=new THREE.Vector3(.13,Math.cos(angle),Math.sin(angle));
        f.spacing=pair?.127*qs:0;
        f.dir=fitHandle(ws,reach,aim,goal,axis,f.spacing);
        if(!pair){
          aim('LeftArm','LeftForeArm',new THREE.Vector3(.43,-1,-.28));
          aim('LeftForeArm','LeftHand',new THREE.Vector3(-.12,-.57,.61));
        }
      };
      return bake(idleC,0,f,true);
    };
    smithStrike.forEach((pose,i)=>{raw['attack'+i]=swing(pose,false);});
    smithWork.forEach((pose,i)=>{raw['work'+i]=swing(pose,true);});
  }
  if(kind==='engineer'&&walkC){
    // Solve the arms in bind coordinates, keeping the contacts fixed
    // while the legs and shoulders go through the walk cycle. Measure
    // the floor in each pose before doing IK, just like snapToGround.
    const box=new THREE.Box3(),body=raw.idle.attributes.position;
    for(let i=0;i<n;i++)box.expandByPoint(v.fromBufferAttribute(body,i));
    const centre=box.getCenter(new THREE.Vector3()),size=(box.max.y-box.min.y)/spec.height;
    const floor=()=>{
      scene.updateMatrixWorld(true);sk.skeleton.update();
      let y=Infinity;
      for(let i=0;i<n;i++){
        v.fromBufferAttribute(src.attributes.position,i);
        sk.applyBoneTransform(i,v);y=Math.min(y,v.applyMatrix4(sk.matrixWorld).y);
      }
      return y;
    };
    const contact=(side,step)=>{
      const sign=side==='Right'?1:-1;
      const [x,y,z]=step==null?[pushGrip.forward,pushGrip.height,sign*pushGrip.span]:gripTarget(step);
      const target=new THREE.Vector3(centre.x-z*size,sole+y*size,centre.z+x*size);
      const joint=side+'Hand',finger=joint+'Middle1';
      const reachAxis=new THREE.Vector3(0,-.34,1).normalize();
      const fingerLength=ws(joint).distanceTo(ws(finger));
      target.addScaledVector(reachAxis,-.6*fingerLength);
      reach(side,target,new THREE.Vector3(-sign*.78,-1,-.28));
      aim(joint,finger,reachAxis);
    };
    let sole;
    const pose=(clip,time,step)=>{
      const g=bake(clip,time,()=>{
        turn('Spine',X,step==null?.346:.348+.135*(1-Math.sin(step*2*Math.PI)));
        turn('Spine1',X,.105);
        turn('Neck',X,-.22);
        sole=floor();
        contact('Right',step);
        if(step==null)contact('Left',step);
        else{
          aim('LeftArm','LeftForeArm',new THREE.Vector3(.26,-1,-.12));
          aim('LeftForeArm','LeftHand',new THREE.Vector3(-.2,-.53,.39));
        }
      },false,true);
      // Retain measured contact locations for rig diagnostics, independent
      // of the GLB's object scale or the chosen camera.
      g.userData.hands=(step==null?['Right','Left']:['Right']).map(side=>{
        const p=gripAt(bones[side+'Hand'],bones[side+'HandMiddle1'],hr);
        return [(p.z-centre.z)/size,(p.y-sole)/size,(centre.x-p.x)/size];
      });
      return g;
    };
    raw.brace=pose(idleC,0,null);
    for(let i=0;i<8;i++)raw['push'+i]=pose(walkC,walkC.duration*i/8,null);
    for(let i=0;i<12;i++)raw['winch'+i]=pose(idleC,0,i/12);
  }
  mixer.stopAllAction(); for (const b of sk.skeleton.bones) b.quaternion.copy(q0.get(b)); hips.position.copy(hip0);
  for (const f in raw) raw[f].rotateY(Math.PI / 2); // faces +Z -> the sim's +X
  // size and centre from the body alone: a 2.2 m halberd must not shrink the man carrying it
  const idle = raw.idle, bb = new THREE.Box3(), ip = idle.attributes.position; for (let i = 0; i < n; i++) bb.expandByPoint(v.fromBufferAttribute(ip, i));
  const ctr = bb.getCenter(new THREE.Vector3()), k = spec.height / (bb.max.y - bb.min.y);
  const frames = {}; for (const f in raw) { const g = raw[f]; g.translate(-ctr.x, -bb.min.y, -ctr.z); g.scale(k, k, k); g.computeBoundingSphere(); frames[f] = g; }
  const group = (pre) => Object.keys(frames).filter((nm) => new RegExp('^' + pre + '\\d+$').test(nm)).sort((a, b) => parseInt(a.slice(pre.length)) - parseInt(b.slice(pre.length)));
  const base = new THREE.MeshLambertNodeMaterial({ map: sk.material.map || null, color: new THREE.Color(1.35, 1.3, 1.25) });
  if (base.map) { base.map.colorSpace = THREE.SRGBColorSpace; base.map.anisotropy = ANISO; }
  const enemy = base.clone(); if (base.map) teamSwap(enemy);
  weaponShader(base); weaponShader(enemy);
  const work = group('work');
  units[kind] = { sync: null, nv: 1, frames, mat: [base, enemy], height: spec.height, walk: group('walk'), attack: group('attack'), attackT: H.actT, work: work.length ? work : ['idle'], sets: { work, build: work, push: group('push'),winch:group('winch') } };
}
// Feet on the ground in every pose. All frames of a unit were placed by the idle pose's lowest point, but a captured walk
// or swing lifts or drops the body (up to ~7% of its height), so in those frames the feet hovered or sank. Each frame is
// now set down on its own lowest body point; weapons (_wcol alpha) don't count, a blade may dip below the soles.
// Siege engines and the half-body riders keep their placement; for a mount, the shift is kept in .snap so the rider's
// saddle comes along (render.js).
const SIEGE_KINDS = new Set(['ram', 'catapult', 'trebuchet', 'siegetower', 'mantlet']);
// Match every walk to the ground it covers (gait.js). u.gait / u.gaits[set]: tiles per two steps, for render.js strides.
const MUZZLE = [0.372, 0.829, 0.04]; // crossbowman, attack7, in heights of the man (tools/crossbowman/build.py prints it)
function fitGaits() {
  for (const kind in units) {
    const u = units[kind], def = UNITS[kind.split('@')[0]];
    if (u.gaits || !def || def.siege || !u.frames.idle?.attributes.normal) continue;
    if (u.frames.nocked) { // where the drawn arrow's head is as it leaves the string: render.js looses it from there
      const p = u.frames.nocked.attributes.position, w = u.frames.nocked.attributes._wcol; let k = 0;
      for (let i = 1; i < p.count; i++) if (w.getW(i) > .5 && (p.getX(i) > p.getX(k) || !(w.getW(k) > .5))) k = i;
      u.muzzle = [p.getX(k), p.getY(k), p.getZ(k)];
    }
    if (def.worm) { u.gait = 4; u.gaits = { walk: 4 }; continue; } // GAIT in ramlak.py: the bends of its body lie still on the ground while it slides along them
    if (kind === 'crossbowman') u.muzzle = MUZZLE.map((v) => v * u.height); // the head of the bolt as he looses it
    if (u.mount) { // how deep he lies when he has fallen on his side
      const p = u.frames.idle.attributes.position, z = []; for (let i = 0; i < p.count; i += 3) z.push(Math.abs(p.getZ(i)));
      u.bulk = z.sort((a, b) => a - b)[Math.floor(z.length * .97)] * UNIT_SCALE;
    }
    if (u.mount) { if (u.mount.gait) { u.gait = u.mount.gait; u.gaits = { walk: u.gait }; } continue; }
    const H = u.height || 0.6, idle = u.frames.idle, lists = (keys) => {
      const all = [keys.map((k) => u.frames[k])];
      for (let v = 1; v < u.nv; v++) if (keys.every((k) => u.frames[k + '~' + v])) all.push(keys.map((k) => u.frames[k + '~' + v]));
      return all;
    };
    const gaits = {};
    for (const [set, keys] of [['walk', u.walk], ['carry', u.sets.carry], ['push', u.sets.push]]) {
      if (!keys || keys.length < 4) continue;
      const robe = def.whirl ? .5 : 1, want = strideFor(def.speed) * (robe < 1 ? .72 : 1) / UNIT_SCALE; // the dervish glides in short steps under his skirt
      const fitted = (set !== 'push' || kind === 'peasant') && fitWalk(lists(keys), idle, H, want, { robe, lean: set !== 'walk' ? 0 : Math.max(0, .05 * (def.speed - 1.2)) });
      gaits[set] = (fitted || Math.max(.35, groundTravel(keys.map((k) => u.frames[k]), idle, H))) * UNIT_SCALE;
    }
    u.gaits = gaits; if (gaits.walk) u.gait = gaits.walk;
    if (!def.whirl) u.between = bridgeKeys(u.frames, u.attack, H, u.nv || 1);
  }
}
function snapToGround() {
  try { fitGaits(); } catch (e) { console.warn('gaits', e); }
  for (const kind in units) {
    if (kind.includes('@') || SIEGE_KINDS.has(kind) || UNITS[kind]?.worm || (UNIT_SPECS[kind] && UNIT_SPECS[kind].static)) continue;
    const u = units[kind], snap = {}, done = new Map();
    for (const f in u.frames) {
      const g = u.frames[f];
      let dy = done.get(g);
      if (dy === undefined && g.userData.grounded) done.set(g, dy = 0); // the gait already stands on its planted feet
      if (dy === undefined) {
        const p = g.attributes.position, w = g.getAttribute('_wcol'); let lo = Infinity;
        for (let i = 0; i < p.count; i++) { if (w && w.getW(i) > 0.5) continue; const y = p.getY(i); if (y < lo) lo = y; }
        dy = Number.isFinite(lo) && Math.abs(lo) > 0.002 ? -lo : 0;
        if (dy) { g.translate(0, dy, 0); g.computeBoundingSphere(); if (g.boundingBox) g.computeBoundingBox(); }
        done.set(g, dy);
      }
      if (dy) snap[f] = dy;
    }
    if (u.mount) u.snap = snap;
  }
}
// the rider: a soldier's frames from the hips up (legs would poke through the animal), for the mounted kinds
function makeRiders() {
  for (const kind in UNIT_SPECS) {
    const m = units[kind] && units[kind].mount, r = m && units[m.rider]; if (!r) continue;
    const frames = {}, cut = (g) => {
      g.computeBoundingBox(); const hip = g.boundingBox.min.y + (g.boundingBox.max.y - g.boundingBox.min.y) * 0.46, p = g.attributes.position, ix = g.index ? g.index.array : null, out = [];
      const tri = ix ? ix.length : p.count;
      for (let t = 0; t < tri; t += 3) { const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2; if ((p.getY(a) + p.getY(b) + p.getY(c)) / 3 > hip) out.push(a, b, c); }
      const h = g.clone(); h.setIndex(out); h.translate(0, -hip, 0); h.computeBoundingSphere(); return h;
    };
    const keep = ['idle', ...r.attack]; for (const f of keep) if (r.frames[f] && !frames[f]) frames[f] = cut(r.frames[f]);
    units[kind + '@rider'] = { sync: null, nv: 1, frames, mat: r.mat, walk: ['idle'], attack: r.attack, work: ['idle'], sets: {} };
  }
}

// Where his palms are in every frame, in the finished figure's own measures: x ahead, y up, z to his right (render-pail.js).
function palmsOf(raw, hands, ctr, floor, k) {
  const out = {}, H = (raw.idle.boundingBox || (raw.idle.computeBoundingBox(), raw.idle.boundingBox)).max.y - floor;
  const place = (ahead, up, left) => [(ahead * H - ctr.x) * k, up * H * k, (-left * H - ctr.z) * k];
  for (const f in raw) {
    const bent = raw[f].userData.hands, h = hands[f]; if (!bent && !h) continue;
    out[f] = {};
    ['R', 'L'].forEach((s, i) => { const at = (j) => h[s][j] + (h[s][j + 3] - h[s][j]) * .85; out[f][s] = bent ? place(...bent[i]) : place(at(2), at(1), at(0)); });
  }
  return out;
}

// Where the flame of his torch sits in a frame: on the corners round the tip, which go along when the walk is re-timed.
function flameOf(frames, hand, ctr, floor, k) {
  const [x, y, z] = [0, 1, 2].map((i) => hand.T[i] + hand.T[i + 3] * TORCH), tip = [(z - ctr.x) * k, (y - floor) * k, (-x - ctr.z) * k];
  const near = [], p = frames.idle.attributes.position, w = frames.idle.attributes._wcol;
  for (let i = 0; i < p.count; i++) if (w.getW(i) > .5 && Math.hypot(p.getX(i) - tip[0], p.getY(i) - tip[1], p.getZ(i) - tip[2]) < .02 * k) near.push(i);
  return (f) => {
    const q = (frames[f] || frames.idle).attributes.position, at = [0, 0, 0];
    for (const i of near) { at[0] += q.getX(i) / near.length; at[1] += q.getY(i) / near.length; at[2] += q.getZ(i) / near.length; }
    return at;
  };
}
function prepareUnit(kind, gltf, like = null) { // like = the measure of the same man's first set of frames
  const spec = UNIT_SPECS[like ? like.kind : kind], raw = {}, rigParts = {}; let mat = null, nv = 1;
  if (spec.mount) return prepareMount(kind, gltf);
  if (spec.human) return prepareHuman(kind, gltf);
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    // rig parts by node name (gltfpack keeps the part names on the parent node, the mesh itself is mesh_N)
    if (spec.static && spec.rig) { const g = toFloat(o.geometry); g.applyMatrix4(o.matrixWorld); if (!g.getAttribute('normal')) g.computeVertexNormals(); const want = new Set(spec.rig.parts.map((q) => q.node)), nm = want.has(o.name) ? o.name : o.parent && want.has(o.parent.name) ? o.parent.name : o.name; (rigParts[nm] = rigParts[nm] || []).push(g); mat = mat || o.material; return; }
    if (spec.static) { if (!raw.idle) { const g = toFloat(o.geometry); g.applyMatrix4(o.matrixWorld); g.rotateY(spec.yaw || 0); raw.idle = g; mat = o.material; } return; }
    const name = o.name || (o.parent && o.parent.name);
    const g = toFloat(o.geometry); g.applyMatrix4(o.matrixWorld);
    raw[name] = g; mat = mat || o.material;
  });
  if (spec.also) for (const n of Object.keys(raw)) {
    const second = n.startsWith(spec.also + '_'), g = raw[n]; if (second || like) delete raw[n];
    if (second && like) raw[n.slice(spec.also.length + 1)] = g;
  }
  // Scale by the body before attaching weapons. A long spear rising
  // above the helmet must not shrink or re-centre the soldier.
  const bodyBox=!spec.static&&raw.idle?new THREE.Box3().setFromBufferAttribute(raw.idle.attributes.position):null;
  if (!spec.static) { // weapons go into the hands in bake space, then the whole frame turns: model faces +Z, sim units face +X
    try { nv = addWeapons(kind, raw, HANDS) || 1; } catch (e) { console.warn('weapons', kind, e); }
    if (kind === 'peasant') try { const bend = armBender(raw, HANDS.peasant); Object.assign(raw, pushPoses(raw, HANDS.peasant, undefined, bend), labourPoses(bend, LABOUR)); } catch (e) { console.warn('hands at work', e); }
    for (const n in raw) raw[n].rotateY(Math.PI / 2);
  }
  if (spec.rig) Object.assign(raw, bakeRig(spec, rigParts));
  const idle = raw.idle; if (!idle) throw new Error('no idle frame');
  idle.computeBoundingBox();
  const bb=bodyBox?bodyBox.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI/2)):idle.boundingBox.clone();
  const ctr = bb.getCenter(new THREE.Vector3()), k = like ? like.k : spec.authored ? spec.height : spec.length ? spec.length / (bb.max.x - bb.min.x) : spec.height / (bb.max.y - bb.min.y);
  if (spec.authored) { ctr.set(0, 0, 0); bb.min.y = 0; }
  if (like) { ctr.copy(like.ctr); bb.min.y = like.floor; }
  idle.userData.crownWidth = spec.crownWidth || (spec.authored ? .1 : 0); // sockets.js: the spear tip beside him, or on his back, is not his helmet
  const palms = kind === 'peasant' && bodyBox ? palmsOf(raw, HANDS.peasant, ctr, bb.min.y, k) : null;
  const frames = {}, done = new Set();
  for (const f in raw) {
    const g = raw[f]; if (done.has(g)) continue; done.add(g);
    g.translate(-ctr.x, -bb.min.y, -ctr.z); g.scale(k, k, k); g.computeBoundingSphere();
    frames[f] = g;
  }
  // animation groups: walk0..n, attack0..n, work0..n (Mixamo bakes) — older hand-posed files only have walk0-3/attack0-1
  const group = (p) => Object.keys(frames).filter((n) => new RegExp('^' + p + '\\d+$').test(n)).sort((a, b) => parseInt(a.slice(p.length)) - parseInt(b.slice(p.length)));
  const walk = group('walk'), attack = group('attack'), work = group('work');
  // brighter than the buildings: small figures need contrast against the sand
  const base = new THREE.MeshLambertNodeMaterial({ map: mat.map || null, color: spec.static ? new THREE.Color(1.1, 1.08, 1.05) : new THREE.Color(1.35, 1.3, 1.25) });
  if (spec.thin) base.side = THREE.DoubleSide;
  if (spec.tone) base.color.multiply(new THREE.Color(...spec.tone));
  if (base.map) { base.map.colorSpace = THREE.SRGBColorSpace; base.map.anisotropy = ANISO; }
  // units stay without normal maps: on the small, decimated bodies they read as faceting, not detail
  const enemy = base.clone(); if (spec.coat) enemy.color.multiply(new THREE.Color(...spec.coat)); else if (base.map) teamSwap(enemy); if (spec.enemyTint) enemy.color.multiply(new THREE.Color(...spec.enemyTint)); // no blue cloth to swap: tint the whole engine
  if (kind === 'immortal' || kind === 'crossbowman') { // they may come to carry forged gear (outfits.js)
    const bare = new THREE.BufferAttribute(new Float32Array(idle.attributes.position.count * 4), 4); for (const f in frames) if (!frames[f].attributes._wcol) frames[f].setAttribute('_wcol', bare);
  }
  if (frames.idle && frames.idle.getAttribute('_wcol')) { weaponShader(base); weaponShader(enemy); }
  // every other <name><n> run is a job animation set (chop, mine, pick, harvest, craft, lift, carry ...)
  const sets = {};
  for (const n of Object.keys(frames)) { const m = /^([a-z@]+)\d+$/.exec(n); if (m && !sets[m[1]]) sets[m[1]] = group(m[1]); } // job sets, and job@tool sets with the tool in hand
  const fallbackWork = work.length ? work : sets.craft || (attack.length ? attack : ['idle']);
  units[kind] = { palms, sync: spec.rig ? spec.rig.sync : null, nv, frames, mat: [base, enemy], height: spec.height, walk: walk.length ? walk : ['idle'], attack: attack.length ? attack : spec.also ? work : ['idle'], work: fallbackWork, sets };
  if (like) units[kind].flame = flameOf(frames, HANDS[kind].idle, ctr, like.floor, k);
  else if (spec.also) prepareUnit(kind + '@' + spec.also, gltf, { kind, ctr, floor: bb.min.y, k });
}

// base64 -> bytes: the browser's own decoder (Uint8Array.fromBase64: Chrome 140+, Firefox 133+, Safari 18.2+) is ~6x faster
// than a JS loop over every byte, which matters for ~88 MB of models; older browsers keep the loop (a data: URL fetch is slower)
function fromBase64(b64) {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(b64);
  const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); return buf;
}
function parseModule(loader, url, onGltf, label) {
  const local=globalThis.document?.querySelector('meta[name="oasis-binary-models"]');
  const source=new URL(url,import.meta.url);
  const native=!!local&&source.origin===location.origin&&source.pathname.endsWith('.js');
  if(native)source.pathname=source.pathname.slice(0,-3)+'.glb';
  return fetchAgain(source).then(async response=>{
    if(!response.ok)throw Error('HTTP '+response.status);
    const bytes=native?await response.arrayBuffer():fromBase64(unwrapModel(await response.text())).buffer;
    return new Promise((res,rej)=>loader.parse(bytes,'',async g=>{
      try {await onGltf(g);res(true);} catch(e){rej(e);}
    },rej));
  }).catch(e=>{console.warn('Model unavailable',label,e);return false;});
}

// Core scenery, keep and first soldiers arrive together. Other buildings
// are requested by placement, proximity or selection rather than by a timer.
const FIRST_WAVE = new Set(['keep', 'tower', 'wall', 'gatehouse', 'stockpile', 'granary']);
const FIRST_UNITS = new Set(['peasant', 'archer', 'spearman']);
const stream=modelStream(2);
export function wantModel(type,distance=0){
  if(Object.hasOwn(LANDMARKS,type))return loadLandmark(type);
  if(!Object.hasOwn(SPECS,type)||models[type]||(!ready&&FIRST_WAVE.has(type)))return;
  stream.request(type,distance);
}
export function modelStats(){
  return {...stream.stats(),ready:Object.keys(models),units:Object.keys(units)};
}
// An artifact out of the sand (render-relics.js): the whole scene of its file, once per kind.
let lateLoader=null;
export const loadRelic=kind=>new Promise((res,rej)=>{
  if(!lateLoader)return rej(Error('No loader yet'));
  parseModule(lateLoader.loader,lateLoader.baseUrl+'relic-'+kind+'.js',g=>res(g.scene),'relic-'+kind).then(ok=>ok||rej(Error('No model')));
});
let secondWave=Promise.resolve();
// Units few battles see are not part of the start-up download. The renderer asks for them when a keep becomes the Ark Citadel,
// (a barracks for the drummer), or when it first meets one on the map: kind -> the unit drawn if the file fails
const LATE_UNITS = { immortal: 'halberdier', drummer: 'dervish', crossbowman: 'archer', prospector: 'engineer', sandworm: null, nanny: null, billy: null, boy: null, girl: null, dromedary: null, packcamel: null, hen: null, rooster: null, dove: null, eagle: null };
export const LIVING = ['nanny', 'billy', 'boy', 'girl', 'dromedary', 'packcamel', 'hen', 'rooster', 'dove', 'eagle'];
const lateJobs = new Map(); let loadLate = null;
export function wantUnit(kind) {
  if (!loadLate || units[kind] || !Object.hasOwn(LATE_UNITS, kind)) return lateJobs.get(kind);
  if (!lateJobs.has(kind)) { const job = loadLate(kind); lateJobs.set(kind, job); secondWave = Promise.all([secondWave, job]); }
  return lateJobs.get(kind);
}
// A still capture must not freeze a placeholder into a 4K photograph.
export async function finishBuildings(records,includeEngines=true,more=[]){
  const kinds=new Set(more);
  for(const {b} of records.values()){kinds.add(b.type==='keep'?keepModel(b):homeModel(b));for(const k of [crownModel(b),crownNext(b)])if(k)kinds.add(k);}
  const sites=[];
  for(const type of kinds)sites.push(wantModel(type));
  await Promise.all([...sites,stream.idle(),secondWave]);
  const detail=[loadSurfaces(true),loadInlay(true)];
  if(kinds.has('road'))detail.push(loadRoad(true));
  if(includeEngines&&Object.values(units).some(m=>m.gear?.joinery))detail.push(loadJoinery(true));
  if(props.palm?.refine)detail.push(props.palm.refine());
  if([...kinds].some(type=>models[type]?.geo?.attributes._tile))detail.push(civicDetail());
  if([...kinds].some(type=>models[type]?.mat?.[0]?.userData.guide||models[type]?.mat?.[0]?.userData.scans))detail.push(scanDetail());
  if([...kinds].some(type=>models[type]?.geo?.attributes._stone))detail.push(fortDetail());
  for(const type of kinds)if(SPECS[type]?.marble)detail.push(SETS[SPECS[type].marble].detail());
  for(const type of kinds)for(const sp of models[type]?.parts||[]){
    if(sp.ready)detail.push(sp.ready);
    if(sp.refine)detail.push(sp.refine());
  }
  await Promise.all(detail);
}
// Used by the asset verifier and for deliberate preloading in a kiosk.
export function preloadBuildings(){
  for(const type of Object.keys(SPECS))wantModel(type,Number.MAX_SAFE_INTEGER);
}
// Colour maps ship as KTX2 (Basis ETC1S), transcoded on the fly to what the GPU reads natively (BC7 on desktops, ASTC on
// Apple and phones): a quarter of the memory of the old WebP textures. The Basis transcoder travels inside the artifact
// (assets/basis.js): its sandbox lets a page import scripts from the CDN but not fetch() files there, which KTX2Loader does.
async function ktx2Loader(renderer, baseUrl) {
  const B = await again(()=>import(baseUrl + '../basis.js'));
  const bin = Uint8Array.from(atob(B.wasm), (c) => c.charCodeAt(0));
  const jsURL = URL.createObjectURL(new Blob([B.js], { type: 'application/javascript' })), wasmURL = URL.createObjectURL(new Blob([bin], { type: 'application/wasm' }));
  const mgr = new THREE.LoadingManager(); mgr.setURLModifier((u) => (u.endsWith('basis_transcoder.js') ? jsURL : u.endsWith('basis_transcoder.wasm') ? wasmURL : u));
  if (renderer.init) await renderer.init(); // WebGPURenderer: its device must exist before the GPU's formats can be asked
  return new KTX2Loader(mgr).setTranscoderPath('').detectSupport(renderer);
}
// One transcoder for whoever needs a compressed picture later (src/ultra/).
let transcoder=null;
export async function loadCompressed(url){
  if(!transcoder)throw Error('No KTX2 transcoder');
  const loader=await transcoder;return loadAgain(loader,url);
}
export async function loadModels(baseUrl = '../assets/models/', onMore = null, renderer = null, onUnits = null) {
  const loader = new GLTFLoader(); lateLoader={loader,baseUrl}; loader.setMeshoptDecoder(MeshoptDecoder); // models ship meshopt-compressed (EXT_meshopt_compression)
  if (renderer) { try { const ktx2 = await (transcoder = ktx2Loader(renderer, baseUrl)); loader.setKTX2Loader(ktx2); setCivicTranscoder(ktx2); setFortTranscoder(ktx2); setScanTranscoder(ktx2); setMarbleTranscoder(ktx2); } catch (e) { console.warn('KTX2 transcoder unavailable', e); } }
  let engineAssets;
  const equipment=loadForge();
  const unitJob = async kind => {
    if(Object.hasOwn(rigPlans,kind)){
      engineAssets||=loadWorkshop('engines').catch(error=>{
        console.warn('Using the original siege engines',error);return null;
      });
      const set=await engineAssets;
      if(set){
        try{
          const unit=fieldEngine(kind,set);
          const [near,,far]=unit.gear.counts;
          units[kind]=unit;
          LOD_STATS[kind]=[near,far];
          return true;
        }catch(error){console.warn('Using the original '+kind,error);}
      }
    }
    return parseModule(loader,baseUrl+UNIT_SPECS[kind].file+'.js',async g=>{
      await equipment;
      prepareUnit(kind,g);
    },kind);
  };
  const buildingJob = async type => {
    if(Object.hasOwn(precincts,type)){
      try {models[type]=await buildPrecinct(type,props,WIND);}
      catch(error){console.warn('Using the original '+type,error);}
    }
    if(type==='observatory'){
      try {models[type]=await createObservatory(fromBase64,WIND);}
      catch(e){console.warn('Using the original observatory',e);}
    }
    const file=SPECS[type].file;
    const ok=!!models[type]||!!file&&await parseModule(loader,baseUrl+file+'.js',g=>prepare(type,g),type);
    if(ok&&models[type]&&onMore){
      try {onMore(type);} catch(e){console.warn('onMore',e);}
    }
    return ok&&!!models[type];
  };
  const propJob=n=>parseModule(loader,baseUrl+PROP_SPECS[n].file+'.js',g=>prepareProp(n,g),n);
  const carryJob=n=>parseModule(loader,baseUrl+CARRY_GLB[n].file+'.js',g=>{carryGlb[n]=g;},CARRY_GLB[n].file);
  const jobs = Object.keys(SPECS).filter((t) => FIRST_WAVE.has(t)).map((type) => parseModule(loader, baseUrl + SPECS[type].file + '.js', (g) => prepare(type, g), type))
    .concat([...FIRST_UNITS].map(k=>unitJob(k).then(ok=>ok||unitJob(k))))   // whoever arrived damaged gets a second try at once
    .concat(loadPlants(baseUrl),loadSurfaces(),loadRoad(),loadJoinery())
    .concat(prepareWorkshop(propJob,carryJob),loadInlay())
    .concat(Object.keys(PROP_SPECS).filter(n=>!replacements.includes(n)).map(propJob))
    .concat(parseModule(loader,baseUrl+'ironvein.js',g=>Object.assign(props,ironVeins(g,toFloat,ANISO)),'ironvein'));
  const unitsIn = () => { // the second wave: every other unit, and what is put together from them
    try { makeRiders(); } catch (e) { console.warn('riders', e); }
    if (!units.halberdier && units.swordsman) units.halberdier = units.swordsman; // model missing: a swordsman stands in
    if (!units.engineer && units.peasant) units.engineer = units.peasant; // until the engineer has his own model: a peasant (hammer in hand at work)
    // Meshy siege pieces. Both were modelled facing -X (siege tower: drawbridge; trebuchet: throwing side): turn them to +X,
    // the sim's facing. The tower trebuchet stands on a tower top (render.js); the siege tower is a unit with one frame.
    const tb = goodsSized('trebuchet', 1.45, NATURE_MESHES);
    if(units.trebuchet?.gear)props.trebuchet=mountedEngine(units.trebuchet);
    if (units.trebuchet && !props.trebuchet) { // the tower trebuchet: the unit's frames (idle + throw cycle), a touch smaller
      const ut = units.trebuchet, k = 1.45 / 1.5, frames = {};
      for (const f in ut.frames) frames[f] = ut.frames[f].clone().scale(k, k, k);
      props.trebuchet = { geo: frames.idle, frames, seq: ut.attack, mat: ut.mat[0], mats: ut.mat };
    }
    if (tb && !props.trebuchet) { tb.rotateY(Math.PI); props.trebuchet = { geo: tb, mat: new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color(1.1, 1.08, 1.04) }) }; }
    const st = goodsSized('siegetower', 1.45, NATURE_MESHES);
    if (st && !units.siegetower) {
      st.rotateY(Math.PI);
      const m0 = new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color(1.1, 1.08, 1.05) }), m1 = new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color(1.15, 0.92, 0.88) }); // the enemy's a touch redder
      st.computeBoundingBox();
      units.siegetower = { sync: null, nv: 1, frames: { idle: st }, mat: [m0, m1], height: st.boundingBox.max.y, walk: ['idle'], attack: ['idle'], work: ['idle'], sets: {} };
    }
    try { snapToGround(); } catch (e) { console.warn('ground snap', e); }
    if (onUnits) { try { onUnits(); } catch (e) { console.warn('onUnits', e); } }
  };
  // Whoever is still missing after that is asked for every now and then. He takes the place of his stand-in when he comes.
  const comeLate=async(missing,rounds=20)=>{
    for(let wait=3000;missing.length&&rounds--;wait=20000){
      await new Promise(done=>setTimeout(done,wait));
      missing=missing.filter(k=>!units[k]);let came=false;
      for(const k of missing)if(await unitJob(k)&&units[k])came=true;
      if(came)unitsIn();
    }
  };
  return Promise.all(jobs).then(async () => {
    const ore = props.vein0 ? null : goodsSized('ore', 1.0);
    if (ore) props.orenode = { geo: ore, mat: new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color(1.12, 1.1, 1.06) }) };
    // Meshy nature props (assets/models/nature.js), sized in tiles by their widest side
    for (const [n, size] of Object.entries(NATURE_SIZES)) {
      const g = goodsSized(n, size, NATURE_MESHES);
      if (g) props[n] = { geo: g, mat: new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color(1.1, 1.08, 1.04) }) };
    }
    ready = Object.keys(models).length + Object.keys(units).length + Object.keys(props).length > 0;
    if(!carry.jar){
      try { buildCarry(); } catch (e) { console.warn('carried goods props unavailable', e); }
    }
    try { snapToGround(); } catch (e) { console.warn('ground snap', e); }
    stream.connect(buildingJob);
    secondWave=new Promise(resolve=>setTimeout(resolve,0)).then(()=>
      Promise.all(Object.keys(UNIT_SPECS).filter(k=>!FIRST_UNITS.has(k)&&!Object.hasOwn(LATE_UNITS,k)).map(unitJob))
    ).then(unitsIn).then(()=>{
      comeLate(Object.keys(UNIT_SPECS).filter(k=>!units[k]&&!Object.hasOwn(LATE_UNITS,k)));
      loadLate=async kind=>{
        await unitJob(kind);
        if(!units[kind])comeLate([kind]);
        if(!units[kind]&&units[LATE_UNITS[kind]])units[kind]=units[LATE_UNITS[kind]];   // never an empty entry: the loops over units trip over it
        try {snapToGround();} catch(e){console.warn('ground snap',e);}
        if(onUnits)onUnits();
      };
    });
    return ready;
  });
}

// ---------- unit LOD ----------
// A light copy of every unit for the usual RTS zoom, where a soldier is 30-80 px tall and the full 6-30k triangle body is
// wasted. The simplifier keeps a subset of the original vertices, and all pose frames of a unit share one triangle list
// (only the positions move), so one simplification of the idle pose gives the index buffer for every frame; the light
// geometry reuses the frame's vertex buffers and costs no extra vertex memory.
let simplifierP = null;
// meshoptimizer's simplifier (MIT), from the same CDN as three.js
const SIMPLIFIER_URL = 'https://cdn.jsdelivr.net/npm/meshoptimizer@1.3.0/meshopt_simplifier.js';
const simplifier = () => (simplifierP ||= again(()=>import(SIMPLIFIER_URL)).then(async (m) => { await m.MeshoptSimplifier.ready; return m.MeshoptSimplifier; }));
export const LOD_STATS = {};
let workT = 0; // yield to the game only after ~8 ms of simplifying, not after every model (a yield costs a frame)
const breathe = () => (performance.now() - workT < 8 ? null : new Promise((r) => setTimeout(r, 0)).then(() => { workT = performance.now(); }));
function loGeometry(g, idx) { // shares every vertex attribute with g; only the triangle list is shorter
  const lg = new THREE.BufferGeometry();
  for (const a in g.attributes) lg.setAttribute(a, g.attributes[a]);
  lg.setIndex(new THREE.BufferAttribute(g.attributes.position.count < 65536 ? Uint16Array.from(idx) : idx, 1));
  if (!g.boundingSphere) g.computeBoundingSphere(); lg.boundingSphere = g.boundingSphere; lg.boundingBox = g.boundingBox;
  if (g.userData.flush) lg.userData.flush = g.userData.flush;
  return lg;
}
async function lighterBody(S, kind, u, ratio, err, minTris, hands) {
  const byIndex = new Map(), byGeo = new Map(), out = {}; let from = 0, to = 0;
  const hand = (g) => (i) => i < u.frames.idle.attributes.position.count && g.attributes.uv.getY(i) > HAND_CHART;
  for (const f in u.frames) {
    const g = u.frames[f]; if (!g.index) continue;
    let lg = byGeo.get(g);
    if (lg === undefined) {
      let idx = byIndex.get(g.index);
      if (idx === undefined) { idx = kind === 'peasant' && g.attributes.uv ? simplifyFigure(S, g, ratio, err, minTris, hand(g), hands) : simplifyIndex(S, g, ratio, err, minTris); byIndex.set(g.index, idx); if (idx) { from += g.index.count / 3; to += idx.length / 3; } await breathe(); }
      lg = idx ? loGeometry(g, idx) : null; byGeo.set(g, lg);
    }
    if (lg) out[f] = lg;
  }
  return [out, from, to];
}
async function lighten(S, kind, u) {
  const [lo, from, to] = await lighterBody(S, kind, u, 0.22, 0.0125, 1400);
  u.lo = lo; if (from) LOD_STATS[kind] = [from, to];
}
// The body in between, for the few steps where a man is large on the screen but not looked at closely: no point strays by more than about
// a pixel at the distance where it takes over. Only where the light body leaves room for it.
async function between(S, kind, u) {
  const [mid, from, to] = u.lo?.idle ? await lighterBody(S, kind, u, 0.45, 0.004, 3600, { share: 700, fine: 0.0012 }) : [{}, 0, 0];
  for (const f in mid) if (u.lo[f] && mid[f].index.count <= u.lo[f].index.count) u.lo[f] = mid[f]; // much sewn mail: the light body came out heavier than this one
  u.mid = mid; if (from) LOD_STATS['mid:' + kind] = [from, to];
}
// The same for a set of poses with other weapons in hand (outfits.js).
export async function lightBodies(kind, u) { const S = await simplifier(); await lighten(S, kind, u); await between(S, kind, u); }
export async function buildUnitLods(done) { // done(kind): these men have theirs
  const S = await simplifier(); workT = performance.now();
  for (const kind in units) {
    const u = units[kind]; if (u.lo || u.thinning) continue;
    u.thinning = true; // it pauses for the game's frames, and may be called again meanwhile
    try { await lighten(S, kind, u); if (!u.gear) await between(S, kind, u); } finally { u.thinning = false; }
    done?.(kind);
    await breathe();
  }
  return LOD_STATS;
}
// nature props seen from afar (the upper half of the screen at the usual zoom): about a third of the triangles
export async function buildPropLods() {
  const S = await simplifier(); workT = performance.now();
  for (const n in props) {
    const p = props[n]; if (p.gear || p.lo !== undefined || !p.geo.index) continue;
    // a tight error: palm fronds are thin, and a looser one visibly narrows them
    const idx = simplifyIndex(S, p.geo, 0.3, 0.005, 300); p.lo = idx ? loGeometry(p.geo, idx) : null;
    if (idx) LOD_STATS['prop:' + n] = [p.geo.index.count / 3, idx.length / 3];
    await breathe();
  }
  return LOD_STATS;
}

// ---------- carried goods ----------
// Goods a worker hauls, each about a quarter tile wide: the workshop's (workshop-props.js); these plain ones stand in if it fails.
const carry = {};
// downloaded low-poly goods (poly.pizza): wood = 7 logs from "Wood Pile" by K H (Kash), CC-BY 3.0;
// stone = "Bricks" by Quaternius, CC0; iron/gold = "Gold Ingots" by Quaternius, CC0. Tints: [hex per material or null].
const CARRY_GLB = { wood: { file: 'carry-wood', size: 0.34, tint: null }, stone: { file: 'carry-stone', size: 0.26, tint: 0x9e8a68, flat: true },
  iron: { file: 'carry-iron', size: 0.22, tint: 0x6f7378 } };
const carryGlb = {};
function glbProp(n, tint) { // one vertex-coloured geometry from a downloaded GLB (material colours baked in)
  const g = carryGlb[n]; if (!g) return null; g.scene.updateMatrixWorld(true);
  const parts = [], c = new THREE.Color();
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    const q = toFloat(o.geometry); q.applyMatrix4(o.matrixWorld); q.deleteAttribute('uv');
    if (!q.getAttribute('normal')) q.computeVertexNormals();
    c.copy(o.material.color || new THREE.Color(1, 1, 1)); if (tint != null) { const t = new THREE.Color(tint); c.setRGB(t.r * (0.7 + c.r * 0.6), t.g * (0.7 + c.g * 0.6), t.b * (0.7 + c.b * 0.6)); }
    const n2 = q.attributes.position.count, col = new Float32Array(n2 * 3); for (let i = 0; i < n2; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    q.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (!q.index) q.setIndex([...Array(n2).keys()]); parts.push(q);
  });
  let m = parts.length ? mergeGeometries(parts, false) : null; if (m && CARRY_GLB[n].flat) m = m.toNonIndexed(); // flat-shaded blocks
  return m ? sizeProp(m, CARRY_GLB[n].size) : null;
}
let arms = null; // photographic arms and leather (arms.js), once a building that handles them has been fetched
let stores = null;
let marbles = null; // the bare rock and the carried block (arms.js), once a deposit lies open or somebody has marble in hand
export const wantMarble = () => { if (!marbles) loadMarble(all => { marbles = all; }); return marbles; };
let loads = null; // what lies in the panniers of a pack camel, and the carried basket of dates (arms.js)
export const wantLoads = () => { if (!loads) loadPanniers(all => { loads = all; }); return loads; };
export const getStored = (res) => stores?.[res] || null;
export const getCarry = (res) => res === 'marble' ? wantMarble()?.block || carry.marble || carry.crate || null : res === 'dates' && loads ? loads.basket : arms?.[res] || carry[res] || carry.crate || null;
function sizeProp(g, size) { // centre on x/z, sit on y = 0, longest side = size
  g.computeBoundingBox(); const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
  g.translate(-c.x, -bb.min.y, -c.z); const k = size / Math.max(sz.x, sz.y, sz.z); g.scale(k, k, k); g.computeVertexNormals(); return g;
}
function tinted(mat, r, g, b) { const m = mat.clone(); m.color = new THREE.Color(r, g, b); m.side = THREE.DoubleSide; m.shadowSide = THREE.BackSide; m.onBeforeCompile = () => {}; m.customProgramCacheKey = () => 'carry'; return m; }
function lowPoly(parts) { // [[geometry, hex], ...] -> one vertex-coloured mesh
  const pos = [], col = [], idx = []; const c = new THREE.Color();
  for (const [g, hex] of parts) { c.set(hex); const o = pos.length / 3;
    pos.push(...g.attributes.position.array); for (let k = 0; k < g.attributes.position.count; k++) col.push(c.r, c.g, c.b);
    if (g.index) for (const v of g.index.array) idx.push(v + o); else for (let v = 0; v < g.attributes.position.count; v++) idx.push(v + o); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function buildCarry() {
  const vc = new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color(1.1, 1.08, 1.04), side: THREE.DoubleSide, shadowSide: THREE.BackSide }); // back faces only into the shadow map: no self-shadow acne blotting out faces
  const cyl = (rt, rb, h, y, seg = 9) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, y, 0); return g; };
  const sph = (r, sx, sy, sz, x, y, z) => { const g = new THREE.IcosahedronGeometry(r, 1); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
  carry.dates = { geo: lowPoly([[cyl(0.12, 0.09, 0.1, 0.05), 0xa77a3e], [sph(0.105, 1, 0.45, 1, 0, 0.1, 0), 0x7a2a22], [sph(0.03, 1, 1, 1, 0.04, 0.13, 0.02), 0x8e3528], [sph(0.03, 1, 1, 1, -0.05, 0.12, -0.03), 0x6b2019]]), mat: vc };
  carry.tea = { geo: lowPoly([[cyl(0.12, 0.09, 0.1, 0.05), 0xb0844a], [cyl(0.125, 0.125, 0.014, 0.1, 9), 0x7d5a2e], [sph(0.11, 1, 0.5, 1, 0, 0.105, 0), 0x4f8a2e],
    [sph(0.035, 1.4, 0.5, 0.8, 0.04, 0.15, 0.02), 0x6aa83a], [sph(0.035, 1.4, 0.5, 0.8, -0.05, 0.14, -0.03), 0x3f7424], [sph(0.03, 1.4, 0.5, 0.8, 0, 0.155, -0.05), 0x76b844]]), mat: vc }; // a basket of plucked tea leaves
  carry.bread = { geo: lowPoly([[(() => { const b = new THREE.BoxGeometry(0.26, 0.025, 0.14); b.translate(0, 0.012, 0); return b; })(), 0x8a5e34],
    [sph(0.06, 1.3, 0.6, 0.9, -0.07, 0.05, 0), 0xc58a46], [sph(0.06, 1.3, 0.6, 0.9, 0.07, 0.05, 0), 0xb97b3b], [sph(0.055, 1.3, 0.6, 0.9, 0, 0.09, 0), 0xd09552]]), mat: vc };
  const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  const crate = [[box(0.22, 0.13, 0.15, 0, 0.065, 0), 0xa9773f]];
  for (const y of [0.012, 0.118]) for (const z of [-0.07, 0.07]) crate.push([box(0.226, 0.018, 0.016, 0, y, z), 0x6e4522]); // frame battens
  for (const x of [-0.105, 0.105]) crate.push([box(0.016, 0.13, 0.156, x, 0.065, 0), 0x6e4522]);
  carry.crate = { geo: lowPoly(crate), mat: vc };
  const log = (r, len, x, y, z) => { const g = new THREE.CylinderGeometry(r, r * 1.05, len, 8); g.rotateX(Math.PI / 2); g.translate(x, y, z); return g; };
  const end = (r, x, y, z, s) => { const g = new THREE.CircleGeometry(r * 0.92, 8); if (s < 0) g.rotateY(Math.PI); g.translate(x, y, z); return g; };
  const logs = [], L = 0.32, R0 = 0.04;
  for (const [x, y] of [[-0.082, R0], [0, R0], [0.082, R0], [-0.041, R0 * 2.7], [0.041, R0 * 2.7]]) {
    const r = R0 * (0.92 + ((x * 97 + y * 13) % 0.08)); logs.push([log(r, L, x, y, 0), 0x6e4a2a], [end(r, x, y, L / 2 + 0.001, 1), 0xd2a368], [end(r, x, y, -L / 2 - 0.001, -1), 0xc49558]);
  }
  logs.push([box(0.2, 0.012, 0.014, 0, 0.13, 0.08), 0x8c6a3c], [box(0.2, 0.012, 0.014, 0, 0.13, -0.08), 0x8c6a3c]); // rope ties
  const tw = goodsSized('wood', 0.36), th = goodsSized('hay', 0.3);
  carry.wood = { geo: tw || glbProp('wood', null) || lowPoly(logs), mat: vc };
  if (th) carry.wheat = { geo: th, mat: vc };
  const stone = [[box(0.12, 0.075, 0.09, -0.065, 0.0375, 0), 0xcdb994], [box(0.12, 0.075, 0.09, 0.065, 0.0375, 0.005), 0xc2ad86], [box(0.11, 0.07, 0.085, 0.0, 0.11, 0), 0xd8c6a2]];
  carry.marble = { geo: lowPoly(stone.map(([g]) => [g, 0xe9e4da])), mat: vc }; // until marble.bin is there
  carry.stone = { geo: glbProp('stone', CARRY_GLB.stone.tint) || lowPoly(stone), mat: vc };
  const ingots = glbProp('iron', CARRY_GLB.iron.tint), gold = glbProp('iron', null);
  if (ingots) carry.iron = { geo: ingots, mat: vc };
  if (gold) carry.gold = { geo: gold, mat: vc };
  const stick = (r, h, x, z, tilt) => { const g = new THREE.CylinderGeometry(r, r, h, 5); g.rotateZ(Math.PI / 2 + tilt); g.translate(x, 0.03, z); return g; };
  const spears = []; for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.022, y = (i % 2) * 0.012; spears.push([stick(0.008, 0.4, 0, z, 0).translate(0, y, 0), 0x8a5a2e]);
    spears.push([(() => { const g = new THREE.ConeGeometry(0.014, 0.05, 4); g.rotateZ(-Math.PI / 2); g.translate(0.22, 0.03 + y, z); return g; })(), 0x6d6f74]); }
  spears.push([box(0.02, 0.05, 0.1, -0.08, 0.035, 0), 0x5a3a1c], [box(0.02, 0.05, 0.1, 0.08, 0.035, 0), 0x5a3a1c]);           // twine
  carry.spears = { geo: lowPoly(spears), mat: vc };
  const bows = []; for (let i = 0; i < 3; i++) { const g = new THREE.TorusGeometry(0.2, 0.011, 4, 14, 1.9); g.rotateZ(-0.95 + Math.PI / 2); g.rotateX(Math.PI / 2); g.translate(0, 0.02 + i * 0.016, (i - 1) * 0.02 - 0.1); bows.push([g, 0x7a4e26]); }
  bows.push([box(0.02, 0.07, 0.09, 0, 0.035, 0.07), 0x5a3a1c]);
  carry.bows = { geo: lowPoly(bows), mat: vc };
  const xbows = []; for (let i = 0; i < 2; i++) { const y = 0.02 + i * 0.035, z = (i - 0.5) * 0.07; const g = new THREE.TorusGeometry(0.13, 0.011, 4, 10, 1.7); g.rotateZ(-0.85); g.rotateX(Math.PI / 2); g.translate(0.06, y + 0.015, z);
    xbows.push([box(0.36, 0.028, 0.03, 0, y, z), 0x7a4a26], [g, 0x3f4f86], [box(0.02, 0.012, 0.05, 0.19, y + 0.014, z), 0x8a8f98]); }
  carry.crossbows = { geo: lowPoly(xbows), mat: vc };
  const hides = []; for (let i = 0; i < 4; i++) hides.push([box(0.3 - i * 0.02, 0.018, 0.2 - (i % 2) * 0.03, (i % 2) * 0.012, 0.012 + i * 0.02, 0), [0xa8713f, 0xc49a6a, 0x8f5a30, 0xb78552][i]]);
  hides.push([box(0.016, 0.09, 0.21, 0.07, 0.044, 0), 0xd9c79a], [box(0.016, 0.09, 0.21, -0.07, 0.044, 0), 0xd9c79a]);
  carry.leather = { geo: lowPoly(hides), mat: vc };
  const coat = []; for (let i = 0; i < 5; i++) coat.push([box(0.2 + (i < 2 ? 0.05 : 0), 0.034, 0.12, 0, 0.02 + i * 0.03, (i % 2) * 0.006), i % 2 ? 0x8a5229 : 0x9c6235]);
  coat.push([box(0.09, 0.045, 0.1, 0.13, 0.155, 0), 0x7a4722], [box(0.09, 0.045, 0.1, -0.13, 0.155, 0), 0x7a4722], [box(0.21, 0.016, 0.125, 0, 0.075, 0.002), 0x2f4a8c]);
  carry.armour = { geo: lowPoly(coat), mat: vc };
  const swords = crate.slice(); for (const z of [-0.04, 0, 0.04]) swords.push([box(0.012, 0.06, 0.012, 0.0, 0.16, z), 0x4a2e18], [box(0.06, 0.012, 0.014, 0.0, 0.135, z), 0x6d6f74]); // hilts stick out of the lid
  carry.swords = { geo: lowPoly(swords), mat: vc };
  carry.cheese = { geo: lowPoly([[cyl(0.1, 0.1, 0.07, 0.035, 12), 0xe6c766], [cyl(0.101, 0.101, 0.012, 0.072, 12), 0xd8b24c]]), mat: vc };
  // which prop each good uses (tints for goods that share a prop)
  const alias = { sack: ['crate', 0xffe7a8], jar: ['crate', 0xffffff], wheat: ['crate', 0xffe7a8], flour: ['crate', 0xffffff], fish: ['crate', 0xffffff] };
  for (const r in alias) { const [base, hex] = alias[r], b = carry[base]; if (!b || carry[r]) continue; const c = new THREE.Color(hex); carry[r] = { geo: b.geo, mat: hex === 0xffffff ? b.mat : tinted(b.mat, c.r, c.g, c.b) }; }
}
