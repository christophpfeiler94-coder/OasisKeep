import { bathOpen } from './running-water.js';
import { isRoad } from './paving.js';
import { homeLevel, homeModel, isHome } from './homes.js';
import { pushBars,drums,workStation,pushStation,crankTurn } from './siege-crew.js';
import { wheelRadius,releasePoint,launchDelay } from './engines.js';
import { wheelEffects } from './wheels.js';
import { enginePool, engineLines, hewnStone,mountScale } from './render-engines.js';
import { engineYards,inHand,laneTaken,underWay } from './engine-yard.js';
import { GroveBatch } from './grove-batches.js';
import { treeSite, courtTrees, COURT_TREES } from './grove.js';
import { hearth } from './hearth.js';
import { trackField, windWay, daylight, lanternPower, irradiancePower } from './light-field.js';
import { dials as bounceDials } from './bounce-light.js';
import { clearAir } from './atmosphere.js';
import { dull } from './render-reflections.js';
import { optics } from './optics.js';
import { SAMPLES, daylightOf } from './develop.js';
import { stoke, hearthOf, forging } from './hearth-place.js';
import { createMissiles, missileLook } from './missiles.js';
import { createNockFire } from './nock-fire.js';
import { showEvent, boulderWeight, bucketLandings, wallOf } from './effects.js';
import { surface } from './acoustics.js';
import { construction } from './street-life.js';
import { meadow } from './meadow.js';
import { impactRig, hitStop, reducedMotion } from './feedback.js';
import { fitPart } from './precincts.js';
import { newHoist, haul, hang } from './hoist.js';
import { relicView } from './render-relics.js';
import { prospectorsOf } from './marble.js';
import { newWell, drawWater, hangSkin, driveTool, weighing, SAW_CUT } from './workmates.js';
import { loadSurfaces } from './render-surfaces.js';
import { TRENCH, WAYS, joins, joined, slanted, straight, ditch } from './trenches.js';
import { ditchKit } from './ditch-kit.js';
import { loadInlay } from './render-workshop.js';
import { bridgeLevel,span,approach,stoneLevel,stoneReach,bridgeSpans,bridgeModel as bridgeName } from './crossing.js';
import { bridgeView } from './render-bridges.js';
import { STAIR_DIR, stairRun, flight } from './stair-kit.js';
import { WALLED, GATED, wallModel, gateLook, broadFaces, broadSides } from './wall-kit.js';
import { whirlAngle } from './dervish.js';
import { dress } from './figure-surface.js';
import { groundFrame, footCode, wheelAngles, seatAt } from './grounding.js';
import { crests, standards } from './regalia.js';
import { goodsWagons } from './render-wagon.js';
import { camels } from './render-camels.js';
import { burrows } from './render-beasts.js';
import { wagonFill } from './economy.js';
import { insignia } from './insignia.js';
import { focusOf } from './flight.js';
import { photographer } from './render-photo.js';
import { createOverlay } from './render-map.js';
import { createPost, grade } from './render-post.js';
import { livingCity } from './render-life.js';
import { stance, skirt } from './street-life.js';
import { flutter } from './silk.js';
import { assembly, rising, sinking, courseHeight } from './render-build.js';
import { createLighting, setArkLamps } from './render-light.js';
import { vegetation } from './foliage.js';
import { createCivicView } from './render-civic.js';
import { createSiegeView } from './render-siege.js';
import { RAMPART, breachStage } from './siege.js';
import { charging, holding } from './cries.js';
import { combatMotion, enginePose, fadeKeys, fadeLead, fallPose, follow, stepAside, walkAside, idleLife, leadWalk, samplePose, still, strikePose, swingTo, through, visibleAct } from './motion.js';
import { GAITS } from './gait.js';
import { crown, headMatrix } from './sockets.js';
import { createPosePool, incline } from './render-poses.js';
import { rankOf } from './tactics.js';
import { ultraBlocked, ultraOptions, ultraQuality, ultraCascades, ultraStart, ultraFloor, cardTime, savedUltra, saveUltra, saveFidelity } from './fidelity.js';
import { buildingLevel, afarLevel, lighter, plantLevel, sharpRatio, AO_MODES, AA_METHODS, LIGHT_PASSES, PROFILES, RESOLUTIONS, fixedRatio, reflectionSize, profileMatch, cascadePixels } from './render-quality.js';
import { createSteady, createRelief, steadyRange, STRICT } from './steady.js';
import { declined } from './config.js';
// Three.js view of the sim state. Render agent. Sim (x,y) -> three (x, 0, y).
import * as THREE from 'three';
import { Fn, Loop, uniform, texture, positionWorld, materialColor, materialOpacity, vec2, vec3, vec4, float, sin, cos, abs, pow, clamp, smoothstep, dot, normalize, floor, mod, select, mix, max } from 'three/tsl';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { cropMaterials, cropShapes, soilTile, bankRing } from './crops.js';
import { tileHash, rlvl, trunkAt } from './core.js';
import { MAP_W, MAP_H, TERRAIN, PLAYER, BUILDINGS, UNITS, DRUM, SIEGE_SHOT, STORES, TREBUCHET, TOWERS, TREB_MOUNTS, GATES, SIEGE_CREW } from './defs.js';
import { keepRange, unitRange } from './military.js';
import { paceOf } from './towers.js';
import {
  buildingGeometry, hasShape, unitGeometry, palmGeometry, rockGeometry, wallCoreGeometry, wallArmGeometry, palisadeCoreGeometry, palisadeArmGeometry,
  BUILDING_H, TOWER_TOP, WALL_TINT, TEAM,
} from './render-models.js';
import { YARDS, RISE, shareOf, layOut } from './stores.js';
import { STONEWORK, keepModel } from './dimensions.js';
import { crownView } from './crowns.js';
import { gatePose, joinOf, joinedGate, hallView, hall, prepare } from './gate-join.js';
import { yardKey, yardBeds } from './yard-model.js';
import { createPitch } from './pitch-pool.js';
import { reloadOf } from './warfare.js';
import { LAND_STONES, OUTCROPS, STRAYS, FACES, RUBBLE } from './stones.js';
import { loadModels, unitsArrived, loadCompressed, loadRelic, repaint, finishBuildings, getModel, getYard, getCrown, crownFile, getUnitModel, wantUnit, LIVING, getProp, getCarry, wantMarble, getStored, wantLoads, structure, WIND, wantModel, buildUnitLods, lightBodies, buildPropLods } from './render-assets.js';
import { arsenalPiece, dress as equip, dressed, lookKey } from './outfits.js';
import { hitSurface } from './elevation.js';
import { SolarLight } from './atmosphere.js';
import { NearLight, SunFirst } from './near-light.js';
import { aside } from './image-decode.js';
import { again } from './fetch-again.js';
import { createPacer, holdPicture } from './ultra/pace.js';
import { createGrowth, GROWTH } from './growth.js';
import { SightPipeline, wholeBlocks, roomForShaders } from './sight.js';
import { SunCascades } from './cascades.js';
import { createShore } from './render-shore.js';
import { plantings } from './planting.js';
import { gpuMeter, distribution } from './frame-metrics.js';
import { createTerrain } from './render-terrain.js';
import { VEINS } from './iron-vein.js';
import { createDunes } from './render-dunes.js';
import { world } from './dunes.js';
import { weatherFx, particleMode } from './fxprefs.js';
import { createVFX } from './render-vfx.js';
import { createFire } from './render-fire.js';
import { pails, heaveAt } from './render-pail.js';
import { spadework } from './render-spadework.js';
import { SPADES, digFacing } from './spadework.js';
import { toolMesh } from './forge.js';
import { loadShovel } from './shovel.js';

const SKY = 0xeed9b4; // the haze colour too: a pale, warm dust the distance fades into
const RES_COLOR = { wood: 0x8a5a2b, stone: 0xb8b0a2, marble: 0xeceae6, spice: 0xc9701d, wheat: 0xe0b83a, flour: 0xf1ead8, bread: 0xc98a4a, dates: 0x8a2f2a, gold: 0xe6b422, bows: 0x5e3b1a, spears: 0x70747c, crossbows: 0x5e3b1a, leather: 0xa8713f, armour: 0x8a5229 };
const CONNECTS = { wall: 1, palisade: 1, gatehouse: 1, greatgate: 1, tower: 1, watchtower: 1, bastion: 1, keep: 1 };
const LINEAR = { wall: 1, palisade: 1, canal: 1, road: 1, aqueduct: 1, reservoir: 1 }; // walls: rebuildWalls; canals: syncCanals — not one mesh per building
// workplace -> [peasant animation set, seconds per loop, tool in hand (unit-weapons.js bakes <set>@<tool> frames)]
const JOB_ANIM = {
  woodcutter: ['chop', 1.1, 'axe'], quarry: ['smash', 1.3, 'sledge'], ironmine: ['dig', 2.4, 'shovel'], marblequarry: ['mine', 1.6, 'hammer'],
  datefarm: ['pick', 2.4, 'basket'], wheatfarm: ['harvest', 1.6, 'sickle'], teafarm: ['pick', 2.0, 'basket'], chaikhana: ['lift', 2.6, 'tray'], goatfarm: ['milk', 2.2, 'bucket'], camelyard: ['rope', 4.2],
  fishinghut: ['fish', 6.0, 'rod'], mill: ['lift', 3.0, 'tray'], bakery: ['lift', 2.6, 'tray'],
  fletcher: ['craft', 2.0, 'knife'], spearmaker: ['craft', 1.7, 'knife'], tannery: ['craft', 1.7, 'knife'], blacksmith: ['bang', 1.2, 'hammer'],
  saltpan: ['harvest', 1.8], granary: ['lift', 2.6], market: ['craft', 2.0],
};
const hash = tileHash;

// Growable InstancedMesh wrapper with direct array writes.
class Inst {
  constructor(scene, geom, mat, cap, opts = {}) {
    this.scene = scene; this.geom = geom; this.mat = mat; this.opts = opts; this.mesh = null; this.n = 0; this._make(cap);
  }
  _make(cap) {
    const old = this.mesh;
    for (const key of ['_pose','_grove']) {
      const attr=this.geom.attributes[key];
      if(attr&&attr.count<cap){
        const next=new THREE.InstancedBufferAttribute(new Float32Array(cap*attr.itemSize),attr.itemSize);
        next.array.set(attr.array);
        this.geom.setAttribute(key,next);next.needsUpdate=true;
      }
    }
    const m = new THREE.InstancedMesh(this.geom, this.mat, cap);
    // culled against the camera (and the sun's shadow camera) by a bounding sphere of its instances, refreshed in end()
    m.frustumCulled = this.opts.cull !== false; m.castShadow = !!this.opts.cast; m.receiveShadow = !!this.opts.receive;
    if (this.opts.order) m.renderOrder = this.opts.order;
    // Not marked as dynamic: the engine would send those again in every pass, whether they changed or not. end() says when they did.
    if (this.opts.color) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); }
    if (old) {
      m.instanceMatrix.array.set(old.instanceMatrix.array); if (this.opts.color) m.instanceColor.array.set(old.instanceColor.array);
      m.visible = old.visible; this.scene.remove(old); old.dispose();
    }
    m.count = 0; this.cap = cap; this.mesh = m; this.M = m.instanceMatrix.array; this.Cl = this.opts.color ? m.instanceColor.array : null;
    this.scene.add(m);
  }
  begin() { this.n = 0; }
  // reserve one slot, returns its index (grows when full)
  next() { if (this.n >= this.cap) this._make(this.cap * 2); return this.n++; }
  end() {
    const m = this.mesh; if (!this.n && !m.count) return; m.count = this.n; fresh(m.instanceMatrix, this.n); if (this.Cl) fresh(m.instanceColor, this.n);
    if (m.frustumCulled) instSphere(m, this.M, this.n);
  }
  // yaw-only transform with uniform-ish scale
  put(i, x, y, z, yaw, sx, sy, sz) {
    const M = this.M, o = i * 16, c = Math.cos(yaw), s = Math.sin(yaw);
    M[o] = c * sx; M[o + 1] = 0; M[o + 2] = -s * sx; M[o + 3] = 0;
    M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 7] = 0;
    M[o + 8] = s * sz; M[o + 9] = 0; M[o + 10] = c * sz; M[o + 11] = 0;
    M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
  }
  color(i, r, g, b) { const o = i * 3; this.Cl[o] = r; this.Cl[o + 1] = g; this.Cl[o + 2] = b; }
}

// Sends the first n rows to the graphics card if one of them differs from what was sent last. Most of what stands in a city stands still.
function fresh(attr, n) {
  const a = attr.array, e = n * attr.itemSize, old = attr.sent;
  if (old && attr.sentTo >= e) { let i = 0; while (i < e && a[i] === old[i]) i++; if (i === e) return; }
  const was = old || (attr.sent = new Float32Array(a.length)); for (let i = 0; i < e; i++) was[i] = a[i];
  attr.sentTo = e; attr.clearUpdateRanges(); attr.addUpdateRange(0, e); attr.needsUpdate = true;
}

// bounding sphere of an instanced mesh from its instances' positions and largest scale (cheaper than three's
// computeBoundingSphere, which transforms the geometry's sphere per instance through Matrix4 objects)
function instSphere(m, M, n) {
  const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
  const gs = g.boundingSphere, bs = m.boundingSphere || (m.boundingSphere = new THREE.Sphere());
  if (!n) { bs.center.set(0, -1e5, 0); bs.radius = 0; return; }
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, sMax = 0;
  for (let i = 0, o = 0; i < n; i++, o += 16) {
    const x = M[o + 12], y = M[o + 13], z = M[o + 14];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    const sc = Math.max(Math.abs(M[o]) + Math.abs(M[o + 2]), Math.abs(M[o + 5]) + Math.abs(M[o + 4]) + Math.abs(M[o + 6]), Math.abs(M[o + 8]) + Math.abs(M[o + 10]));
    if (sc > sMax) sMax = sc;
  }
  const r0 = gs.radius * sMax + gs.center.length() * sMax;
  bs.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  bs.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + r0;
}
// Static scenery spread over the whole world (palms, rocks, scrub, the desert past the edge): the same begin / next /
// put / end interface as Inst, but end() files the instances into CHUNK x CHUNK tile cells, one InstancedMesh each,
// so the camera and the sun's shadow camera skip every cell they can't see instead of drawing the whole world.
const CHUNK = 12;
class ChunkInst {
  constructor(scene, geom, mat, cap, opts = {}) {
    this.scene = scene; this.geom = geom; this.mat = mat; this.opts = opts; this.cells = new Map();
    this.cap = Math.max(16, cap); this.M = new Float32Array(this.cap * 16); this.Cl = opts.color ? new Float32Array(this.cap * 3) : null; this.n = 0; this._vis = true;
  }
  begin() { this.n = 0; }
  next() {
    if (this.n >= this.cap) {
      this.cap *= 2; const M = new Float32Array(this.cap * 16); M.set(this.M); this.M = M;
      if (this.Cl) { const C = new Float32Array(this.cap * 3); C.set(this.Cl); this.Cl = C; }
    }
    return this.n++;
  }
  put(i, x, y, z, yaw, sx, sy, sz) { Inst.prototype.put.call(this, i, x, y, z, yaw, sx, sy, sz); }
  color(i, r, g, b) { const o = i * 3; this.Cl[o] = r; this.Cl[o + 1] = g; this.Cl[o + 2] = b; }
  end() {
    const M = this.M, by = new Map();
    for (let i = 0; i < this.n; i++) { const k = Math.floor(M[i * 16 + 12] / CHUNK) * 1000 + Math.floor(M[i * 16 + 14] / CHUNK); let a = by.get(k); if (!a) by.set(k, a = []); a.push(i); }
    for (const [k, c] of this.cells) if (!by.has(k)) c.count = 0;
    for (const [k, idx] of by) {
      let m = this.cells.get(k);
      if (!m || m.instanceMatrix.count < idx.length) {
        if (m) { this.scene.remove(m); m.dispose(); }
        const cap = Math.max(8, Math.ceil(idx.length * 1.25));
        m = new THREE.InstancedMesh(this.geom, this.mat, cap); m.castShadow = !!this.opts.cast; m.receiveShadow = !!this.opts.receive; if (this.opts.order) m.renderOrder = this.opts.order;
        if (this.Cl) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        m.visible = this._vis; this.cells.set(k, m); this.scene.add(m);
      }
      const A = m.instanceMatrix.array, C = this.Cl && m.instanceColor.array;
      let moved = m.count !== idx.length || m.boundingSphere === null, dyed = moved; // most cells are as they were: nothing to send to the graphics card
      for (let j = 0; j < idx.length; j++) {
        for (let a = j * 16, b = idx[j] * 16, e = a + 16; a < e; a++, b++) if (A[a] !== M[b]) { A[a] = M[b]; moved = true; }
        if (C) for (let a = j * 3, b = idx[j] * 3, e = a + 3; a < e; a++, b++) if (C[a] !== this.Cl[b]) { C[a] = this.Cl[b]; dyed = true; }
      }
      if (C && dyed) m.instanceColor.needsUpdate = true;
      if (!moved) continue;
      m.count = idx.length; m.instanceMatrix.needsUpdate = true;
      instSphere(m, A, idx.length);
    }
  }
  get meshes() { return [...this.cells.values()]; }
  get count() { return this.n; }
  // level of detail per cell: cells whose nearest point is further than `far` from the eye draw the light geometry
  setLod(lo, far = null) { this.lo = lo; this.far = far; }
  lodPick(eye, far, pixels=1080) {
    if (!this.lo) return; if (this.far != null && far !== Infinity) far = this.far;
    for (const m of this.cells.values()) {
      if (!m.count) continue;
      const bs = m.boundingSphere, d = bs ? bs.center.distanceTo(eye) - bs.radius : 0;
      let g=d>far?this.lo:this.geom;
      if(this.mid && bs && far!==Infinity){
        const height=this.extent||this.geom.boundingBox.max.y;
        const size=pixels*height/(.65*Math.max(1,d+bs.radius*.51));
        const level=plantLevel(size,m.geometry===this.geom?0:m.geometry===this.mid?1:2);
        g=level===0?this.geom:level===1?this.mid:this.lo;
      }
      if (m.geometry !== g) m.geometry = g;
      if(this.distant)m.material=g===this.lo?this.distant:this.mat;
    }
  }
}

// which material set a lord's buildings and men use: blue for the player's side, red for his foes
let TEAMS = [0, 1, 1, 1];
const MI = (o) => (TEAMS[o] === TEAMS[PLAYER] ? 0 : 1);
// soft disc under each man in his lord's colour
const DISC = [[0.2, 0.42, 0.95], [0.95, 0.22, 0.15], [0.98, 0.66, 0.12], [0.62, 0.32, 0.92]];
const _dc = new Map();
function discCol(state, o) { const hex = state.colors && state.colors[o]; if (!hex) return DISC[o] || DISC[1]; let c = _dc.get(hex); if (!c) { const n = parseInt(hex.slice(1), 16); c = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; _dc.set(hex, c); } return c; }
export function createRenderer(canvas,forceWebGL=false,requiredLimits={}) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', forceWebGL, requiredLimits });
  const sight=new SightPipeline(),shine=new THREE.Vector3();renderer.drawingPipeline=sight;
  renderer.lighting.createNode=(lights=[])=>new SunFirst().setLights(lights);
  let gpuReady = false; const gpuInit = (forceWebGL ? Promise.resolve() : roomForShaders(renderer.backend)).then(() => renderer.init()).then(() => { gpuReady = true; wholeBlocks(renderer.backend); aside.on = !!renderer.backend.isWebGPUBackend; });
  const deviceLost=new Promise(resolve=>{
    renderer.onDeviceLost=info=>{gpuReady=false;resolve(info);};
  });
  const backendName = () => (renderer.backend && renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2');
  // Auto adapts to frame time, Sharp supersamples up to UHD, Native follows the display.
  let profile='Auto';
  try {
    const saved=localStorage.getItem('oasiskeep.profile');
    if(Object.hasOwn(PROFILES,saved))profile=saved;
  } catch {}
  let quality=PROFILES[profile];
  // Ultra Fidelity (src/ultra/): null in High. kept holds the player's own High settings meanwhile.
  let ultra=null,kept=null,tuned=null,ultraWork=Promise.resolve();
  let resMode = 'auto'; try { const v = localStorage.getItem('oasiskeep.resmode'); if (RESOLUTIONS.includes(v)) resMode = v;
    // High used to be fixed at native. Whoever had it chosen before gets the smooth one once; native can still be picked by hand.
    if (!localStorage.getItem('oasiskeep.steady')) { localStorage.setItem('oasiskeep.steady', '1'); if (profile === 'High' && v === 'native') localStorage.setItem('oasiskeep.resmode', resMode = 'smooth'); } } catch (e) { /* storage blocked */ }
  const DPR = () => Math.min(2, window.devicePixelRatio || 1);
  const sharp = () => sharpRatio(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, DPR());
  const RES_STEP = 0.125, resHi = () => Math.min(sharp(), Math.max(2, DPR() + 0.5)), resLo = () => Math.max(1, DPR() * 0.6);
  // 'auto' starts a step above the screen's density (1.5x on a 1x monitor) and climbs from there if the GPU has room
  const steady = createSteady(), range = () => {
    const w=canvas.clientWidth || window.innerWidth,h=canvas.clientHeight || window.innerHeight,r=steadyRange(w,h,DPR());
    if(kept){r.start=Math.min(r.start,ultraStart(w,h,r.lo));r.lo=Math.min(r.lo,ultraFloor(DPR()));r.strict=STRICT;} // Ultra begins with fewer pixels, climbs where there is room and may fall further
    return r;
  };
  let trial=null;                                                         // the settings finder at work: {ratio, was} (best-settings.js)
  const fullRatio = () => trial ? trial.ratio : resMode==='smooth' ? range().start : resMode==='auto' ? Math.min(resHi(),Math.max(DPR(),1.5)) :
    fixedRatio(canvas.clientWidth||window.innerWidth,canvas.clientHeight||window.innerHeight,DPR(),resMode);
  let pixelRatio = fullRatio();
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  // frame() decides when the sun's shadow map is redrawn (every other frame when fast): per light under WebGPURenderer
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 55, 150); // near/far follow the zoom (applyCamera): a soft haze on the far side of every view

  const camera = new THREE.PerspectiveCamera(36, 1, 0.12, 175); // far plane just past the fog's end (150): nothing beyond it can be seen anyway
  const cam = { x: 14, y: 50, yaw: 0.6, pitch: 0.93, dist: 30 };
  const impacts=impactRig();
  let eye=null;
  function applyCamera(kick) {
    const near=eye?.near||.12;if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix();}
    if(eye) {
      Object.assign(cam,focusOf(eye));
      camera.position.set(eye.x,eye.h,eye.y);
      camera.rotation.set(-eye.pitch,eye.yaw,0,'YXZ');
    } else {
      // A small inset keeps the strategic view on the playable map.
      cam.dist = Math.max(3, Math.min(80, cam.dist));
      const inset = Math.min(MAP_W / 2, MAP_H / 2, cam.dist * 0.15);
      cam.x = Math.max(inset, Math.min(MAP_W - inset, cam.x)); cam.y = Math.max(inset, Math.min(MAP_H - inset, cam.y));
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      camera.position.set(cam.x + cam.dist * cp * Math.sin(cam.yaw), cam.dist * sp, cam.y + cam.dist * cp * Math.cos(cam.yaw));
      camera.lookAt(cam.x, 0, cam.y);
      if(kick){
        camera.translateX(kick.x*cam.dist);
        camera.translateY(kick.y*cam.dist);
      }
    }
    const fov=eye?.fov||36;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    camera.updateMatrixWorld();
    // a lower afternoon sun (about 40 degrees up): longer shadows give the buildings and dunes depth
    sun.position.set(cam.x - 30, 32, cam.y + 20); sun.target.position.set(cam.x, 0, cam.y); sun.target.updateMatrixWorld();
    scene.fog.near = cam.dist * 0.9 + 18; scene.fog.far = Math.min(170, cam.dist * 2.6 + 60);
    fitShadow();
  }

  // light: a warm sun against a slightly cool sky fill, so sunlit faces glow and shaded ones stay readable and a touch blue;
  // the ground bounce is warm sand
  const skyLight = new THREE.HemisphereLight(0xdde6f2, 0xb88a58, 1.2); scene.add(skyLight);
  let sun = new SolarLight(0xffd8a6, 2.75), cascades=null;
  // shadow map: 4096 where the GPU allows it, and the shadow frustum follows the zoom so close views get sharper shadows
  const SHADOW_HI = 4096; // WebGPU and WebGL 2 both guarantee 8192 px textures
  sun.castShadow = true; sun.shadow.mapSize.set(SHADOW_HI, SHADOW_HI); sun.shadow.autoUpdate = false;
  let sc = sun.shadow.camera; sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 140;
  let shadowHalf = 36;
  function fitShadow() { // half-size of the sun's view in tiles: covers what the camera sees, no more
    const h = Math.round(Math.max(12, Math.min(40, cam.dist * 0.95 + 6))); // close zooms: a tighter box, crisper shadows
    if (h === shadowHalf) return; shadowHalf = h; sc.left = -h; sc.right = h; sc.top = h; sc.bottom = -h; sc.updateProjectionMatrix();
  }
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const post=createPost(renderer,scene,camera);
  let gradeOn=true, aoMode='Auto',aa='Auto',lightPass='Auto';
  try {
    gradeOn=localStorage.getItem('oasiskeep.grade')!=='off';
    const mode=localStorage.getItem('oasiskeep.ao');
    if (AO_MODES.includes(mode)) aoMode=mode;
    const storedAA=localStorage.getItem('oasiskeep.aa'),storedLight=localStorage.getItem('oasiskeep.traces');
    if(AA_METHODS.includes(storedAA))aa=storedAA;
    if(LIGHT_PASSES.includes(storedLight))lightPass=storedLight;
  } catch {}
  function drawScene() { post.draw(aoMode,gradeOn && !lowQ,lowQ,cam.dist,profile,eye?.optics,aa,lightPass); }
  // detail: 'auto' (units and scenery far from the eye use their light versions, 4096 px shadow map) or 'max' (always the
  // full models, and an 8192 px shadow map where the GPU allows it: 4x the shadow texels). Chosen in Options, kept here.
  let detailMode = 'auto'; try { if (localStorage.getItem('oasiskeep.detail') === 'max') detailMode = 'max'; } catch (e) { /* storage blocked */ }
  const SHADOW_MAX = 8192;
  let afterwards=false,developing=null;                                                    // a picture in the darkroom (develop() below): the town on the screen waits
  function applyDetail() {
    const sizes=developing||detailMode==='max'?[]:tuned?ultraCascades(tuned):cascadePixels(profile);
    const sz = detailMode === 'max' ? SHADOW_MAX : quality.shadowSize;
    // A photograph needs one map in place of cascades or a small one. The light goes with it: standing things would hold on to the old map.
    if((cascades?.sizes||[]).join()!==sizes.join()||(developing||afterwards)&&sun.shadow.mapSize.x!==sz){
      // Lights own the compiled shadow node. Switch lights only at a change
      // of cascade count, keeping the live target and direction.
      const old=sun;
      scene.remove(old);
      cascades?.release();
      old.dispose();
      sun=new SolarLight(old.color,old.intensity);
      sun.position.copy(old.position);sun.target=old.target;
      sun.castShadow=old.castShadow;
      sun.shadow.autoUpdate=false;
      sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;
      sc=sun.shadow.camera;sc.near=1;sc.far=140;
      shadowHalf=-1;fitShadow();
      scene.add(sun);
      cascades=sizes.length?new SunCascades(sun,camera,sizes):null;
      // Three treats even null as a custom shadow expression.
      if(cascades)sun.shadow.shadowNode=cascades;
    }
    if (sun.shadow.mapSize.x === sz) return;
    // Three's ShadowNode owns its render target and resizes it on update.
    sun.shadow.mapSize.set(sz, sz);
    sun.shadow.needsUpdate = true;
  }
  applyDetail();
  // shadows: 'auto' (on, dropped if the frame rate stays low), 'on' or 'off' — chosen in Options, kept in this browser
  let shadowMode = 'auto'; try { const v = localStorage.getItem('oasiskeep.shadows'); if (v === 'on' || v === 'off') shadowMode = v; } catch (e) { /* storage blocked */ }
  const applyShadows = (on) => { renderer.shadowMap.enabled = on; sun.castShadow = on; };
  if (shadowMode === 'off') applyShadows(false);

  // ---------- materials ----------
  const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const basicI = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false });

  // ---------- terrain ----------
  const terrain = createTerrain(scene);
  const tracks=trackField();
  const groundReady=terrain.load();
  const photo=photographer(renderer,camera,terrain,groundReady,async()=>{
    await initialModels;
    const siege=Array.from(stateSeen?.units?.values()||[]).some(u=>Object.hasOwn(SIEGE_CREW,u.kind))||
      Array.from(bRecs.values()).some(({b})=>b.treb);
    await finishBuildings(bRecs,siege,[...bridges.names(bridgeGroups),...new Set(Array.from(bRecs.values()).filter(({b})=>WALLED.has(b.type)||GATED.has(b.type)).map(({b})=>wallModel(b.type,masonry(b.owner))))]);
  });
  const paintTerrain = (state) => terrain.paint(state), shapeGround = (state) => terrain.shape(state);
  const water = terrain.water.mesh, pitchPool = createPitch(scene, terrain.time, terrain.water);
  const palms = new ChunkInst(scene, palmGeometry(), vcMat, 512, { cast: true });
  const rocks = new ChunkInst(scene, rockGeometry(), vcMat, 256, { cast: true, receive: true });
  let flora = null; // Tripo nature props once loaded: { palm, palmcluster, acacia, rock, shrub } -> Inst
  // Scenery past the edge of the world (not part of the game): scrub, groves and boulders thinning out with distance,
  // so the desert runs on to the horizon instead of ending in bare sand.
  function outerScenery() {
    const B = 26;
    for (let y = -B; y < MAP_H + B; y++) for (let x = -B; x < MAP_W + B; x++) {
      if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) continue;
      const d = Math.max(-x, x - MAP_W + 1, -y, y - MAP_H + 1), fade = 1 - d / (B + 2);
      const h1 = hash(x + 400, y + 400), h2 = hash(y + 491, x + 417), h3 = hash(x * 3 + 1207, y * 5 + 401);
      const cell = hash(Math.floor((x + 400) / 7) * 13 + 5, Math.floor((y + 400) / 7) * 7 + 3); // clusters
      if (cell > 0.8 && h3 < 0.3 * fade) { // a grove
        const kind = palmKind(h1 < 0.45 ? 'acacia' : h1 > 0.8 ? 'palmcluster' : h1 > 0.62 ? 'palm2' : 'palm');
        if (!kind) continue;
        const s = 0.8 + h2 * 0.4, I = flora[kind]; I.put(I.next(), x + 0.3 + h2 * 0.4, 0, y + 0.3 + h1 * 0.4, h2 * 6.283, s, s * (0.92 + h1 * 0.16), s);
      } else if (cell < 0.07 && h3 < 0.45 * fade) { // a boulder field
        if (flora.rock0) { const s = 0.7 + h2 * 0.7, I = flora.rock0; I.put(I.next(), x + 0.5, -0.05, y + 0.5, h1 * 6.283, s, s * (0.6 + h2 * 0.7), s); }
      } else if (h3 > 1 - 0.05 * fade && !declined('props', 'shrub')) {
        if (flora.scrubpatch && h1 < 0.4) { const s = 0.75 + h2 * 0.4, I = flora.scrubpatch; I.put(I.next(), x + 0.5, sand, y + 0.5, h2 * 6.283, s, s * (0.85 + h1 * 0.4), s); }
        else if (flora.shrub) { const s = 0.7 + h1 * 0.6, I = flora.shrub; I.put(I.next(), x + 0.25 + h2 * 0.5, sand && duneH(x + 0.25 + h2 * 0.5, y + 0.25 + h1 * 0.5), y + 0.25 + h1 * 0.5, h2 * 6.283, s, s, s); }
      } else if (cell > 0.3 && cell < 0.36 && h3 > 0.5 && h3 < 0.5 + 0.012 * fade) { // a dead tree or old bones out in the open desert
        desertRelic(x + 0.5, y + 0.5, h1, h2);
      } else if (flora.deadpalm && cell > 0.8 && h3 > 0.3 && h3 < 0.06 * fade + 0.3) { // a fallen palm among the outer groves
        const s = 0.8 + h1 * 0.3, I = flora.deadpalm; I.put(I.next(), x + 0.5, 0, y + 0.5, h2 * 6.283, s, s, s);
      }
    }
    if (flora.arch) { // sandstone arches stand out in the desert beyond the edge: a few per side, 5..11 tiles out
      const I = flora.arch;
      for (let side = 0; side < 4; side++) for (let k = 0; k < 4; k++) {
        const h = hash(side * 31 + k * 7 + 11, k * 13 + side * 5 + 3); if (h > 0.6) continue;
        const along = (k + 0.25 + hash(k + 50, side + 70) * 0.5) / 4, out = 5 + hash(side + 90, k + 40) * 6;
        const x = side === 0 ? -out : side === 1 ? MAP_W + out : along * MAP_W, y = side === 2 ? -out : side === 3 ? MAP_H + out : along * MAP_H;
        const s = 0.85 + h * 0.4; I.put(I.next(), x, -0.05, y, hash(k + 3, side + 9) * 6.283, s, s * (0.9 + h * 0.2), s);
      }
    }
  }
  // a palm-tile kind that loaded and isn't switched off (falls back to the date palm); null when none can be drawn
  const palmKind = (k) => { if (!flora[k] || declined('props', k)) k = 'palm'; return flora[k] && !declined('props', k) ? k : null; };
  function desertRelic(x, z, h1, h2) { // the bleached dead tree, or (rarer) a skeleton half-buried in the sand
    const kind = h1 < 0.62 ? 'deadtree' : 'skeleton', I = flora[kind]; if (!I || declined('props', kind)) return;
    const s = kind === 'deadtree' ? 0.8 + h2 * 0.45 : 0.85 + h2 * 0.3; I.put(I.next(), x, kind === 'skeleton' ? -0.05 : 0, z, h2 * 6.283, s, s, s);
  }
  // ---------- ruins, cliffs, bazaar goods, stumps (Fab scans) ----------
  // Where the ruins and the cliffs stand is worked out once per map, so nothing jumps about when something is built;
  // a piece only disappears while a building stands on it. Pure scenery: the sim knows nothing of it.
  const RUINS = [ // [prop, dx, dz, yaw, scale]
    [['ruinarch', 0, 0, 0, 1], ['ruinpillar', -1.75, 0.5, 0.3, 1], ['ruinfallen', 1.6, 1.1, 0.5, 1], ['ruinstairs', 0, 1.35, 0, 0.95], ['ruinpillar', 1.8, -0.2, 1.8, 0.8]],
    [['ruinpillar', -1.7, -0.6, 0, 1], ['ruinpillar', -0.5, -0.7, 1.6, 0.92], ['ruinpillar', 0.75, -0.6, 3.1, 1.04], ['ruinfallen', 0.5, 0.9, 1.1, 1], ['ruinwall', -1.5, 1, 0.2, 1]],
    [['ruinstairs', 0, 0, 0, 1.15], ['ruinwall', -1.4, -0.9, 0, 1.1], ['ruinwall', 1.4, -0.9, -Math.PI / 2, 1.1], ['ruinpillar', -1.1, 1.1, 0.8, 0.9], ['ruinfallen', 1.3, 1.2, 2.2, 0.9]],
  ];
  let sceneryFor = null, ruinSites = [], cliffSites = [];
  const dunes = createDunes(scene, terrain), duneH = dunes.height; // the dunes (dunes.js): their mesh, and the height underfoot
  function planScenery(state) {
    const t = state.map.terrain, ore = state.map.ore; sceneryFor = state.map; ruinSites = []; cliffSites = [];
    const at = (x, y) => (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? t[y * MAP_W + x] : -1), C = 17;
    for (let cy = 0; cy * C < MAP_H; cy++) for (let cx = 0; cx * C < MAP_W; cx++) for (let k = 0; k < 7; k++) {
      const x = cx * C + Math.floor(hash(cx * 7 + k * 31 + 3, cy * 11 + 5) * C), y = cy * C + Math.floor(hash(cy * 13 + k * 17 + 9, cx * 5 + 2) * C);
      let ok = (state.lords || []).every((l) => Math.hypot(l.x - x, l.y - y) > 12);
      for (let dy = -3; ok && dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (at(x + dx, y + dy) !== TERRAIN.SAND || duneH(x + dx + .5, y + dy + .5) > .03) { ok = false; break; }
      if (!ok || ruinSites.some((r) => Math.hypot(r.x - x, r.y - y) < 12)) continue;
      const h = hash(x + 5, y + 8); ruinSites.push({ x: x + 0.5, y: y + 0.5, kind: Math.floor(h * 2.999), yaw: hash(y + 2, x + 6) * 6.283 }); break;
    }
    const used = new Set(), mass = new Int32Array(t.length), size = [0]; // mass: which run of connected rock a tile belongs to
    for (let i = 0; i < t.length; i++) if (t[i] === TERRAIN.ROCK && !mass[i]) {
      const id = size.length, q = [i]; size.push(0); mass[i] = id;
      while (q.length) { const j = q.pop(), jx = j % MAP_W; size[id]++; for (const [k, ok] of [[j - 1, jx > 0], [j + 1, jx < MAP_W - 1], [j - MAP_W, j >= MAP_W], [j + MAP_W, j + MAP_W < t.length]]) if (ok && t[k] === TERRAIN.ROCK && !mass[k]) { mass[k] = id; q.push(k); } }
    }
    for (let y = 1; y < MAP_H - 1; y++) for (let x = 1; x < MAP_W - 1; x++) {
      let ok = true;
      if (size[mass[y * MAP_W + x]] < 45) continue; // only the long rock walls and big massifs: the small outcrops stay as they are
      const tiles = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = (y + dy) * MAP_W + x + dx; if (t[i] !== TERRAIN.ROCK || used.has(i) || ore && ore[i]) ok = false; tiles.push(i); }
      if (!ok) continue;
      for (const i of tiles) used.add(i);
      const run = (ax, ay) => { let n = 0; for (const s of [1, -1]) for (let k = 2; k < 6 && at(x + ax * k * s, y + ay * k * s) === TERRAIN.ROCK; k++) n++; return n; };
      cliffSites.push({ x: x + 0.5, y: y + 0.5, tiles, along: run(1, 0) >= run(0, 1) ? 0 : Math.PI / 2, h: hash(x + 21, y + 33) });
    }
  }
  const GOODS_SETS = [ // [prop, dx, dz, y, yaw, scale] round a spot beside the building
    [['bzrug', 0, 0, 0.004, 0, 1], ['bzpot', -0.2, -0.08, 0.02, 0, 0.9], ['bzbasket', 0.04, 0.06, 0.02, 1, 1], ['bzlamp', 0.24, -0.08, 0.02, 0, 0.8]],
    [['bzcrate', 0, 0, 0, 0.15, 1], ['bzcrate', 0.03, 0.01, 0.155, 0.5, 0.85], ['bzsack', 0.3, 0.04, 0, 0.4, 1], ['bzsack', -0.29, 0.05, 0, 2.2, 0.9]],
    [['bzpot', 0, 0, 0, 0, 1.15], ['bzpot', 0.22, 0.07, 0, 1, 0.85], ['bzpot', -0.2, 0.08, 0, 2, 0.95], ['bzbasket', 0.02, 0.24, 0, 0, 0.95]],
    [['bzsack', 0, 0, 0, 0, 1.05], ['bzsack', 0.2, 0.06, 0, 1.4, 0.9], ['bzbasket', -0.22, 0.1, 0, 0, 1.05], ['bzpot', -0.06, 0.22, 0, 0, 0.75]],
  ];
  const GOODS_AT = { market: 2, bazaar: 8, keep: 4 }; // how many sets stand round each (none at the granary: what lies there is what is in store)
  function dressScenery(state, at) {
    const occ = state.map.occ, put = (n, x, y, z, yaw, s, sy = s, sz = s) => { const I = flora[n]; if (I && !declined('props', DECLINE[n] || n)) I.put(I.next(), x, y, z, yaw, s, sy, sz); };
    const free = (x, y) => { const q = at(x, y); return (q === TERRAIN.SAND || q === TERRAIN.FERTILE) && !occ[y * MAP_W + x]; };
    for (const r of ruinSites) {
      const c = Math.cos(r.yaw), s = Math.sin(r.yaw);
      for (const [n, dx, dz, yaw, k] of RUINS[r.kind]) { const x = r.x + dx * c + dz * s, z = r.y - dx * s + dz * c; if (free(Math.floor(x), Math.floor(z))) put(n, x, -0.04, z, r.yaw + yaw, k); }
      for (let k = 0; k < 7; k++) { // what has come down lies round about, half blown over
        const a = k * 0.9 + r.yaw, d = 0.5 + hash(Math.floor(r.x) + k * 5, Math.floor(r.y) + k) * 2.1, x = r.x + Math.cos(a) * d, z = r.y + Math.sin(a) * d;
        if (free(Math.floor(x), Math.floor(z))) put(RUBBLE[k % 2], x, 0, z, a * 7, 0.75 + (k % 3) * 0.3);
      }
    }
    for (const c of cliffSites) { if (!cliffUp(c, occ)) continue; const k = 0.94 + (c.h * 7 % 1) * 0.14; put(FACES[c.h < 0.5 ? 1 : 0], c.x, -0.06, c.y, c.along + (c.h * 3 % 1 < 0.5 ? Math.PI : 0) + (c.h * 11 % 1 - .5) * .3, k, k * (0.86 + (c.h * 5 % 1) * 0.34), k); }
    for (const b of state.buildings.values()) {
      const n = b.ark ? 0 : GOODS_AT[b.type]; if (!n) continue; // the citadel keeps its stores inside its walls
      const w = b.w || BUILDINGS[b.type].w, h = b.h || BUILDINGS[b.type].h, spots = [];
      for (let k = 0; k < w; k++) { spots.push([b.x + k + 0.5, b.y - 0.3, Math.PI, b.x + k, b.y - 1], [b.x + k + 0.5, b.y + h + 0.3, 0, b.x + k, b.y + h]); }
      for (let k = 0; k < h; k++) { spots.push([b.x - 0.3, b.y + k + 0.5, -Math.PI / 2, b.x - 1, b.y + k], [b.x + w + 0.3, b.y + k + 0.5, Math.PI / 2, b.x + w, b.y + k]); }
      if (b.type === 'market') { const r = (b.rot || 0) * Math.PI / 2; for (let k = spots.length; k--;) if (Math.cos(spots[k][2] - r) > .5) spots.splice(k, 1); } // the mouth of its lane stays open
      const key = (p) => hash(p[3] * 3 + 11, p[4] * 7 + 5), pick = spots.sort((p, q) => key(p) - key(q)).slice(0, n); // fixed spots, so a new neighbour hides one set instead of shuffling them all
      pick.forEach(([x, z, yaw, tx, ty], i) => {
        if (!free(tx, ty)) return; const c = Math.cos(yaw), s = Math.sin(yaw);
        for (const [m, dx, dz, y, ry, k] of GOODS_SETS[(i + b.x + b.y) % GOODS_SETS.length]) put(m, x + dx * c + dz * s, y, z - dx * s + dz * c, yaw + ry, k);
      });
    }
    for (const [i] of state.palms || []) { // felled palms: the stump where the trunk stood, often the log beside it
      if (ownStumps.has(i)) continue; // felled by the player's own hand, who still stands before it
      const x = i % MAP_W, y = (i / MAP_W) | 0; if (at(x, y) !== TERRAIN.SAND || occ[i]) continue;
      const h1=hash(x,y),h2=hash(y+91,x+17),[px,pz]=trunkAt(x,y),k=.85+h1*.3;
      put('palmstump', px, -0.02, pz, h2 * 6.283, k, k * 1.7, k);
      if (hash(x * 3 + 7, y * 5 + 1) < 0.65) { const a = h1 * 6.283; put('palmlog', px + Math.cos(a) * 0.2 - Math.sin(a) * 0.4, 0, pz - Math.sin(a) * 0.2 - Math.cos(a) * 0.4, a, 0.95, 0.5, 0.5); }
    }
  }
  const cliffUp = (c, occ) => flora.cliff0 && !declined('props', 'cliff') && c.tiles.every((i) => !occ[i]);
  let floraBuildings = -1,flowers=null,wild=null;
  const DECLINE = { bank0: 'shorerocks', bank1: 'shorerocks', bank2: 'shorerocks', sedge0: 'reeds', sedge1: 'reeds', lotus: 'reeds', shrub2: 'shrub', scrubpatch: 'shrub', drygrass: 'grass', grassstrip: 'grass', scree: 'rock', scree0: 'rock', scree1: 'rock', cliff0: 'cliff', cliff1: 'cliff' }; // the switch each belongs to
  const WET = { bank0: [.36, 1], bank1: [.36, 1], bank2: [.36, 1], sedge0: [.23, .57], sedge1: [.23, .57], lotus: [.24, .34] }, STONE = new Set(['rock', 'scree']); // how each darkens the water round its foot
  // Which of the scanned stones lies there: an outcrop on rock, a loose boulder beside it, either handful of rubble.
  function stoneOf(p, t) {
    if (!STONE.has(p.kind)) return p.kind;
    const h = hash(p.i % MAP_W * 3 + 11, (p.i / MAP_W | 0) * 5 + 7);
    return p.kind === 'scree' ? RUBBLE[h < .5 ? 0 : 1] : t[p.i] === TERRAIN.ROCK ? OUTCROPS[Math.floor(h * 3.999)] : STRAYS[h < .5 ? 0 : 1];
  }
  function bareMarble() { // fetched with the first deposit that lies open (arms.js); until it is there the tiles show bare rock ground
    const all = getProp('marble0') ? { marble0: getProp('marble0'), marble1: getProp('marble1'), marble2: getProp('marble2') } : wantMarble(); if (!all) return false;
    for (const n of ['marble0', 'marble1', 'marble2']) { const pr = all[n], I = flora[n] = new ChunkInst(scene, pr.geo, pr.mat, 32, { cast: true, receive: true }); I.mid = pr.mid; I.setLod(pr.lo); }
    return true;
  }
  // The palm on a tile as it is drawn, for the woodcutter's own eyes (woodcutter-view.js). While he is at one it keeps its size:
  // the game draws a palm smaller the less wood is left in it, and this one would shrink under his axe.
  const wholePalms=new Map(),ownStumps=new Set();
  const palmGrowth=(i,left)=>.6+.4*Math.min(1,(wholePalms.get(i)??left)/24);
  function palmAt(state,i){
    const x=i%MAP_W,y=i/MAP_W|0,t=state.map.terrain;if(!flora||t[i]!==TERRAIN.PALM)return null;
    let green=false;if(x>1&&y>1&&x<MAP_W-2&&y<MAP_H-2)for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const q=t[(y+a)*MAP_W+x+b];if(q===TERRAIN.FERTILE||q===TERRAIN.WATER)green=true;}
    const site=treeSite(x,y,MAP_W,MAP_H,state.map.occ,green,hash(x*3+7,y*5+1)),kind=palmKind(site.kind),batch=kind&&flora[kind];if(!batch?.groups)return null;
    const s=(.66+hash(x,y)*.6)*palmGrowth(i,state.map.trees[i]),r=site.width*s,h2=hash(y+91,x+17),[px,pz]=trunkAt(x,y),near=batch.groups[0],own=batch.sites.find(q=>q.x===px&&q.z===pz);
    return {kind,tint:own?[own.red,own.green,own.blue]:[1,1,1],x:px,y:0,z:pz,yaw:h2*6.283,sx:r,sy:s*(.92+h2*.16),sz:r,leanX:site.leanX,leanZ:site.leanZ,geometry:near.geom,material:near.mat};
  }
  function rebuildFlora(state) {
    if (flora && state.map.marble && !flora.marble0) bareMarble();
    const t = state.map.terrain, tr = state.map.trees, occ = state.map.occ, cf = state.campfire;
    terrain.water.beginContacts();
    palms.begin(); rocks.begin(); if (flora) for (const k in flora) flora[k].begin();
    const at = (x, y) => (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? t[y * MAP_W + x] : -1);
    const palmsNear = (x, y) => { let n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (at(x + dx, y + dy) === TERRAIN.PALM) n++; return n; };
    const freeAround = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = at(x + dx, y + dy); if (q !== TERRAIN.SAND && q !== TERRAIN.FERTILE || occ[(y + dy) * MAP_W + x + dx]) return false; } return true; };
    const wetNear = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(x + dx, y + dy) === TERRAIN.WATER) return true; return false; };
    const covered = new Set(); // rock tiles under a cliff's spine need no boulders of their own; they still gather round its foot
    if (flora && flora.ruinpillar) { if (sceneryFor !== state.map) planScenery(state); for (const c of cliffSites) if (cliffUp(c, occ)) for (const k of c.along ? [1, 4, 7] : [3, 4, 5]) covered.add(c.tiles[k]); dressScenery(state, at); }
    const fert = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const q = t[(y + dy) * MAP_W + (x + dx)]; if (q === TERRAIN.FERTILE || q === TERRAIN.WATER) return true; } return false; };
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const i = y * MAP_W + x, h1 = hash(x, y), h2 = hash(y + 91, x + 17), h3 = hash(x * 3 + 7, y * 5 + 1);
      const sand = t[i] === TERRAIN.SAND ? duneH(x + .5, y + .5) : 0; if (sand > .3) continue; // nothing grows on a dune's body; scrub roots in its foot
      if (cf && t[i] !== TERRAIN.PALM && Math.abs(x - cf.x) < 3 && Math.hypot(x - cf.x, y - cf.y) < 2.2) continue; // no shrub in the fire or among the people round it
      if (t[i] === TERRAIN.PALM) {
        const grow = palmGrowth(i, tr[i]);
        if (flora) {
          const oasis = x > 1 && y > 1 && x < MAP_W - 2 && y < MAP_H - 2 && fert(x, y);
          const site=treeSite(x,y,MAP_W,MAP_H,occ,oasis,h3);
          const kind=palmKind(site.kind);
          if(kind){
            const s=(.66+h1*.6)*grow,I=flora[kind],r=site.width*s; // young trees and old ones
            const [px,pz]=trunkAt(x,y);
            I.put(I.next(),px,0,pz,h2*6.283,r,s*(.92+h2*.16),r,1,site.leanX,site.leanZ);
            if(oasis&&h3<.4&&flora.palm&&!declined('props','palm')&&!site.leanX&&!site.leanZ){ // offshoots round the foot of an old date palm
              const a=h2*31,q=(.24+h3*.4)*grow;flora.palm.put(flora.palm.next(),px+Math.cos(a)*.3,-.42*q,pz+Math.sin(a)*.3,a*3,q,q*.8,q);}
          }
        } else {
          const s = (0.75 + h1 * 0.5) * grow;
          palms.put(palms.next(), x + 0.3 + h2 * 0.4, 0, y + 0.3 + h1 * 0.4, h2 * 6.283, s, s * (0.9 + h2 * 0.3), s);
        }
      } else if (t[i] === TERRAIN.ROCK && !occ[i] && !covered.has(i)) { // no outcrop prop under a quarry / iron mine
        if (state.map.marble?.[i]) { // white rock a prospector has dug free: three groups that turn with the tile, highest in the middle of the deposit
          const I = flora?.['marble' + (x + 2 * y) % 3], open = state.map.marble, deep = (open[i - 1] && open[i + 1] ? .5 : 0) + (open[i - MAP_W] && open[i + MAP_W] ? .5 : 0), s = .98 + h3 * .14 + deep * .12;
          const worked = [-1, 0, 1].some((a) => [-1, 0, 1].some((c) => state.buildings.get(occ[i + a + c * MAP_W])?.type === 'marblequarry')), k = worked ? .72 : 1, tall = worked ? .4 : 1; // what is left beside a quarry has been cut down
          if (I) I.put(I.next(), x + .5 + (h2 - .5) * .2, -.02 - .03 * h1, y + .5 + (h1 - .5) * .2, Math.floor(h2 * 4) * Math.PI / 2 + (h1 - .5) * .5, s * k, s * tall * (.85 + h2 * .2 + deep * .45), s * k);
        } else if (flora && flora.rock0) {
          const I = state.map.ore?.[i] ? flora['vein' + (x + 2 * y) % 3] || flora.orenode : null;
          if (I) { // an iron vein, where iron mines go (veins.js, iron-vein.js): its rocks lie along one strike, highest in the middle
            const ore = state.map.ore, deep = (ore[i - 1] && ore[i + 1] ? .5 : 0) + (ore[i - MAP_W] && ore[i + MAP_W] ? .5 : 0), s = 0.98 + h3 * 0.2 + deep * 0.2;
            const yaw = Math.sin(x * .11 + y * .07) * 2 + (h1 < .5 ? 0 : Math.PI) + (h2 - .5) * 1.1;
            I.put(I.next(), x + 0.5 + (h2 - 0.5) * 0.24, -0.02 - 0.04 * h1, y + 0.5 + (h1 - 0.5) * 0.24, yaw, s, s * (0.9 + h2 * 0.25 + deep * 0.35), s);
          }
        } else {
          const s = 0.9 + h1 * 0.7;
          rocks.put(rocks.next(), x + 0.35 + h2 * 0.3, 0, y + 0.35 + h1 * 0.3, h1 * 6.283, s, s * (0.7 + h2 * 0.8), s);
        }
      } else if (flora && t[i] === TERRAIN.SAND && !occ[i] && h3 > 0.9 && h3 < 0.906 && !sand && !wetNear(x, y) && palmsNear(x, y) === 0 && freeAround(x, y)) { // now and then a dead tree or old bones on the open sand
        desertRelic(x + 0.5, y + 0.5, h1, h2);
      } else if (flora && flora.palmlog && t[i] === TERRAIN.SAND && !occ[i] && h3 > 0.93 && h3 < 0.945 && palmsNear(x, y) >= 2 && freeAround(x, y)) { // a fallen palm at the edge of a grove: its stump and the trunk beside it
        const a = h2 * 6.283, k = 0.85 + h1 * 0.3, S = flora.palmstump, L = flora.palmlog;
        if (S) S.put(S.next(), x + 0.4, -0.02, y + 0.4, a, k, k * 1.7, k);
        L.put(L.next(), x + 0.4 + Math.cos(a) * 0.2 - Math.sin(a) * 0.4, 0, y + 0.4 - Math.sin(a) * 0.2 - Math.cos(a) * 0.4, a, 1, 0.55, 0.55);
      }
    }
    if (flora) { // scrub, grass, reeds and stones (planting.js), worked out again only when the ground has changed
      if (wild?.map !== state.map || wild.version !== state.mapVersion) wild = { map: state.map, version: state.mapVersion, list: plantings(state.map, terrain.cover) };
      const trod = terrain.reader.trodden;
      for (const p of wild.list) {
        const I = flora[stoneOf(p, t)], stone = WET[p.kind] !== undefined || STONE.has(p.kind); if (!I || occ[p.i] || p.kind === 'rock' && covered.has(p.i) || declined('props', DECLINE[p.kind] || p.kind)) continue;
        if (cf && Math.hypot(p.x - cf.x - .5, p.z - cf.y - .5) < 2.7) continue;        // nor in the fire or among the people round it
        if (!stone && trod(p.x, p.z) > 0.3) continue;                                 // nothing grows where people walk
        I.put(I.next(), p.x, (t[p.i] === TERRAIN.SAND ? duneH(p.x, p.z) : 0) - p.sink, p.z, p.yaw, p.s, p.sy, p.s);
        if (WET[p.kind] && t[p.i] === TERRAIN.WATER) terrain.water.contact(p.x, p.z, p.s * WET[p.kind][0], WET[p.kind][1]);
      }
    }
    // world-edge rule: no scenery is placed past the edge of the world any more (outerScenery is kept but not called)
    terrain.water.endContacts();
    flowers?.paint(state);
    palms.end(); rocks.end(); if (flora) for (const k in flora) flora[k].end();
    floraBuildings = state.buildings.size;
  }

  // ---------- buildings ----------
  const atmosphere = createLighting(scene,sun,skyLight,Inst,ChunkInst);
  const civic = createCivicView(scene, ChunkInst, WIND);
  const bRecs = new Map(); // id -> {mesh, b}
  const walls = new Inst(scene, wallCoreGeometry(), new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true }), 512, { cast: true, receive: true, color: true });
  const arms = new Inst(scene, wallArmGeometry(), walls.mat, 1024, { cast: true, receive: true, color: true });
  const palMat = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });
  let palCore = new Inst(scene, palisadeCoreGeometry(), palMat, 256, { cast: true, receive: true }), palArm = new Inst(scene, palisadeArmGeometry(), palMat, 512, { cast: true, receive: true });
  function structureBatch(model,cap){
    const batch=new ChunkInst(scene,model.geo,model.mat,cap,{cast:true,receive:true});
    batch.mid=model.mid;batch.distant=model.distant;
    batch.extent=model.geo.boundingSphere.radius*1.6;
    batch.setLod(model.lo);
    return batch;
  }
  const _wc = [new THREE.Color(WALL_TINT[0]), new THREE.Color(WALL_TINT[1])];
  let mapVersionSeen = -1, stateSeen = null;
  const DIRS = [[1, 0, 0], [0, 1, -Math.PI / 2], [-1, 0, Math.PI], [0, -1, Math.PI / 2]]; // dx, dy(sim), yaw
  // Tripo models (loaded async). Until they arrive (or if they fail) the gray-box shapes are used.
  let mWalls = null, towerTop = TOWER_TOP, watchTop = 3.1, bastionTop = 1.5, keepTop = 1.6, arkTop = 2.2, arkH = 0, arkPosts = null, keepPosts = null, arkFlag = null; // watchtower: balcony floor; bastion: roof deck (both set from the model)
  const buildingModelsIn = () => { // heights and roof platforms of whichever building models have arrived
    for (const t of [...Object.keys(BUILDINGS), 'hovel2', 'hovel3', ...[...STONEWORK].flatMap(t => [t + 2, t + 3])]) { const m = getModel(t); if (m) BUILDING_H[t] = m.height; }
    const tw = getModel('tower'); if (tw) towerTop = tw.platform;
    const wt = getModel('watchtower'); if (wt) watchTop = wt.platform;
    const bs = getModel('bastion'); if (bs) bastionTop = bs.platform;
    const kp = getModel('keep'); if (kp) { keepTop = kp.platform; keepPosts = kp.posts || null; }
    const k2 = getModel('keep2'); if (k2) BUILDING_H.keep2 = k2.height;
    const ak = getModel('arkkeep'); if (ak) { arkTop = ak.platform; arkH = ak.height; arkPosts = ak.posts || null; arkFlag = ak.standard || null; setArkLamps(ak.lamps || null); }
  };
  const tallOf = b => Math.max(crowns.height(b), b.ark && arkH ? arkH : BUILDING_H[b.type === 'keep' ? keepModel(b) : homeModel(b)] || 1.2);
  const raised = b => !b.ark && keepModel(b) === 'keep2' && getModel('keep2'); // the second level's model, once it is there
  const deckOf = b => b.ark ? arkTop : raised(b)?.platform ?? keepTop;
  const postsOf = b => b.ark ? arkPosts : raised(b) ? raised(b).posts : keepPosts;
  // second-wave building models: syncBuildings swaps each gray box for its model on the next frame (rec.real)
  const machines=enginePool(scene,Inst),workshops=new Map();
  // what an owner's siegeworks have taught, as levels in the order of engineLines, or null
  const engineLook=(state,owner)=>{
    let l=workshops.get(owner);if(!l)workshops.set(owner,l=[]);let any=0;engineLines.forEach((k,i)=>{any|=l[i]=rlvl(state,owner,k)|0;});return any?l:null;
  };
  const pail=pails(scene,Inst); // in the hands of those who fight a fire
  const spades=spadework(scene,Inst,{ground:(x,z)=>duneH(x,z),fx:()=>FX,sound:(name,x,z,y)=>audio?.tool(name,x,z,y)}); // the sand the diggers move
  const relics=relicView(scene,{camera,load:loadRelic,ground:(x,z)=>duneH(x,z)}); // artifacts coming out of the sand
  const yards=engineYards(scene,{model:getUnitModel,want:wantUnit,side:MI});
  const setupUnits = () => { // Tripo characters: one instanced mesh per pose frame and owner, for every kind that has arrived
    for (const kind of [...Object.keys(UNITS), ...LIVING]) {
      const um = getUnitModel(kind); if (!um || uModel[kind]) continue;
      if(um.gear){uModel[kind]={gear:um.gear,n:[]};continue;}
      const worn=dress(kind,um,loadCompressed);if(kind==='peasant'||kind==='slave'||kind==='prospector')loadShovel(loadCompressed);
      const fr = { kind, palms: um.palms, height: um.height, sync: um.sync, attackT: um.attackT, nv: um.nv || 1, walk: um.walk, attack: um.attack, work: um.work, sets: um.sets || {}, mount: um.mount || null, snap: um.snap || null, howdah: um.howdah || null, gaits: um.gaits || null, muzzle: um.muzzle || null, bulk: um.bulk, between: um.between || null, n: Object.keys(um.frames) }; for (const f in um.frames) fr[f] = [0, 1].map((o) => new Inst(scene, um.frames[f], worn[o], 64, { cast: true, receive: true }));
      uModel[kind] = fr; if (kind === 'peasant') pail.fit(toolMesh('bucket'), um.mat[0]);
      const rm = um.mount && getUnitModel(kind + '@rider'); // mounted kinds: the soldier riding it, drawn on the saddle
      if (rm) { const worn = dress(kind + '@rider', rm, loadCompressed), rr = { kind: kind + '@rider', attack: rm.attack, n: Object.keys(rm.frames) }; for (const f in rm.frames) rr[f] = [0, 1].map((o) => new Inst(scene, rm.frames[f], worn[o], 64, { cast: true })); fr.mount = um.mount; uModel[kind + '@rider'] = rr; fr.rider = rr; }
    }
  };
  // What the lord has learned shows on his men (outfits.js): '<kind>#<levels>' is a set of poses of its own beside the kind's.
  // It is made when the first such soldier is drawn, piece by piece while the game runs, and let go once nobody has worn it for a while.
  const looks = new Map(), lookKeys = new Map(), worn = new Map(), unitModel = kind => looks.get(kind)?.um || getUnitModel(kind);
  const lookOf = (state, kind, owner) => {
    if (!dressed(kind)) return null;
    const at = kind + ':' + owner; let key = lookKeys.get(at);
    if (key === undefined) lookKeys.set(at, key = lookKey(kind, line => rlvl(state, owner, line)));
    if (!key) return null;
    const id = kind + '#' + key, look = looks.get(id), body = getUnitModel(kind);
    if (!look || look.um && look.um.body !== body) { if (look) dropLook(id); if (body && uModel[kind] && !body.gear) makeLook(id, kind, key, body); }
    else if (!look.ready) look.sides.add(state.team && state.team[owner] === state.team[PLAYER] ? 0 : 1);
    else { look.seen = clock; worn.set(at, id); return uModel[id]; }
    const before = looks.get(worn.get(at)); if (before) before.seen = clock; // until the new gear is ready he keeps what he has
    return uModel[worn.get(at)] || null;
  };
  // One at a time: a lord's whole army may learn at once, and between two pictures there is time for one piece of work only.
  let outfitter = Promise.resolve();
  function makeLook(id, kind, key, body) {
    const look = { um: null, seen: clock, sides: new Set(), ready: false }; looks.set(id, look);
    outfitter = outfitter.then(() => looks.get(id) === look && sewLook(look, id, kind, key, body));
  }
  async function sewLook(look, id, kind, key, body) {
    try {
      const um = await equip(kind, key, body); if (!um) return;
      await new Promise(go => setTimeout(go, 0));
      await lightBodies(kind, um).catch(() => {});
      await new Promise(go => setTimeout(go, 0));
      if (looks.get(id) !== look || !uModel[kind]) return;
      const suit = dress(kind, um, loadCompressed), made = new Set(), pair = (frames, f, mat, opts) => { const two = []; for (const o of [0, 1]) Object.defineProperty(two, o, { get() { let I = this['I' + o]; if (!I) made.add(I = this['I' + o] = new Inst(scene, frames[f], mat(o), 16, opts)); return I; } }); return two; };
      const fr = { ...uModel[kind], kind: id, nv: 1, n: Object.keys(um.frames), made, lo: null, muzzle: um.muzzle || null };
      for (const f in uModel[kind]) if (f.includes('~')) delete fr[f];
      for (const f of fr.n) fr[f] = pair(um.frames, f, o => suit[o], { cast: true, receive: true });
      if (um.lo) { fr.lo = {}; for (const f in um.lo) fr.lo[f] = pair(um.lo, f, o => um.mat[o], { cast: true }); }
      fr.middle = um.mid; look.um = um; uModel[id] = fr;
    } catch (e) { console.warn('look', id, e); setTimeout(() => { if (looks.get(id) === look) looks.delete(id); }, 15000); } // a download that failed is tried again
  }
  function dropLook(id) {
    const fr = uModel[id]; looks.delete(id); delete uModel[id]; ultra?.units.drop(id);
    if (fr) for (const I of fr.made) poses.drop(I);
  }
  // New gear is tried on first, pose by pose and a few a frame, by men too small to be seen in the middle of the view. The soldiers
  // keep the old until then: a hundred new batches in one frame would be felt, and Ultra leaves out what is not ready yet (pace.js).
  function tryOn() {
    for (const [id, look] of looks) {
      if (!look.um || look.ready) continue;
      const fr = uModel[id];
      if (!look.todo) {
        look.since = performance.now(); look.trying = []; look.todo = [];
        for (const own of look.sides) for (const set of [['idle'], fr.walk, fr.attack].map(l => l.filter(f => fr[f]))) set.forEach((f, i) => look.todo.push([own, f, set[(i + 1) % set.length]]));
      }
      look.trying = look.trying.filter(t => !t.I || pacer?.on && pacer.lacks(t.I.mesh));
      while (look.trying.length < 3 && look.todo.length) look.trying.push({ of: look.todo.shift(), I: null });
      if (!look.trying.length || performance.now() - look.since > 6000) { look.ready = true; look.todo = look.trying = null; continue; }
      const x = cam.x, z = cam.y, y = duneH(x, z) + .05;
      for (const t of look.trying) {
        const [own, f, g] = t.of, a = uPick(fr, f, own, x, y, z), [I, i] = poses.submit(a, f === g ? a : uPick(fr, g, own, x, y, z), .5);
        I.put(i, x, y, z, 0, 1e-4, 1e-4, 1e-4); t.I = I;
      }
      return; // one kind after the other
    }
  }
  const airLooks = () => { lookKeys.clear(); for (const [id, l] of looks) if (l.um && clock - l.seen > 90) dropLook(id); };
  const allUnitsIn = () => {
    setupUnits();
    { // the trebuchet packed on its wagon (Age of Empires style): drawn instead of the engine while it travels
      const pm = getUnitModel('trebuchet@packed');
      if(pm?.gear)uModel['trebuchet@packed']={gear:pm.gear,n:[]};
      else if (pm && !uModel['trebuchet@packed']) { const fr = { sync: null, nv: 1, walk: pm.walk, attack: pm.attack, work: pm.work, sets: pm.sets || {}, mount: null, snap: null, n: Object.keys(pm.frames) }; for (const f in pm.frames) fr[f] = [0, 1].map((o) => new Inst(scene, pm.frames[f], pm.mat[o], 32, { cast: true })); uModel['trebuchet@packed'] = fr; }
      const tm = getUnitModel('slave@torch'); // a slave running with a torch
      if (tm && !uModel['slave@torch']) { const worn=dress('slave@torch',tm,loadCompressed),fr = { kind: 'slave@torch', sync: null, nv: 1, walk: tm.walk, attack: tm.attack, work: tm.work, sets: {}, mount: null, snap: tm.snap || null, gaits: tm.gaits || null, n: Object.keys(tm.frames) }; for (const f in tm.frames) fr[f] = [0, 1].map((o) => new Inst(scene, tm.frames[f], worn[o], 32, { cast: true })); uModel['slave@torch'] = fr; }
    }
    const gear=getUnitModel('catapult')?.gear||getUnitModel('trebuchet')?.gear;
    if(gear){
      for(const I of [stones,pots])if(I){scene.remove(I.mesh);I.mesh.dispose();}
      stones=new Inst(scene,gear.set.shot0,gear.mat[0],32,{cast:true,receive:true});
      pots=new Inst(scene,gear.set.flask0,gear.mat[0],32,{cast:true,receive:true});
    }
    buildUnitLods(kind => { // light bodies for units away from the camera (render-assets buildUnitLods)
      for (const k in uModel) {
        const um = getUnitModel(k); if (!um || um !== getUnitModel(kind) || um.gear || !um.lo || uModel[k].lo) continue; // once each: this runs again for every late-coming unit, and a replaced batch would leave its men standing as statues
        const lo = {}; for (const f in um.lo) lo[f] = [0, 1].map((o) => new Inst(scene, um.lo[f], um.mat[o], 64, { cast: true }));
        uModel[k].lo = lo; uModel[k].middle = um.mid;
      }
    }).catch((e) => console.warn('unit LOD unavailable', e));
  };
  const initialModels=loadModels(undefined, () => buildingModelsIn(), renderer, allUnitsIn).then((ok) => {
    if (!ok) return;
    const w = getModel('wall');
    if (w) { // modular wall kit cut from the one Tripo segment (see rebuildWalls)
      mWalls = wallBatches(w); wallFloor ||= new Inst(scene, walkPlane(w.geo), w.mat[0], 512, { cast: true, receive: true });
      stoneWalls.clear(); wallsFar = false;
    }
    buildingModelsIn();
    setupUnits();
    if(structure('core')){
      for(const I of [palCore,palArm]){scene.remove(I.mesh);I.mesh.dispose();}
      palCore=structureBatch(structure('core'),256);
      palArm=structureBatch(structure('arm'),512);
    }
    const rk = getProp('shot');
    if (rk) { // catapult boulders: a scanned stone (stones.js), shrunk to a 0.28-tile one
      const g = rk.geo.clone(); g.computeBoundingBox(); const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
      g.translate(-c.x, -c.y, -c.z); const k = 0.28 / Math.max(sz.x, sz.y, sz.z); g.scale(k, k, k);
      scene.remove(stones.mesh); stones = new Inst(scene, g, rk.mat, 32, { cast: true });
    }
    const np = getProp('naphthapot');
    if (np) { const g = np.geo.clone(); g.translate(0, -0.2, 0); pots = new Inst(scene, g, np.mat, 32, { cast: true }); }
    if (getProp('palm')) { // nature props: any that loaded (a missing kind falls back in rebuildFlora)
      flora = {};
      const plant=getProp('scrubpatch');
      if(plant?.grove&&!declined('props','shrub')){
        // Potted shrubs update with the street furniture. Give their
        // independent batches dedicated instance attributes.
        civic.setPlanters(new GroveBatch(scene,Inst,{...plant,
          geo:plant.geo.clone(),mid:plant.mid.clone(),lo:plant.lo.clone()}));
      }
      if(getProp('clover')&&!declined('props','grass'))flowers=meadow(scene,Inst,getProp('clover'));
      createShore(scene,ChunkInst,WIND,flora);
      for (const n of LAND_STONES) { const pr = getProp(n); if (pr) flora[n] = new ChunkInst(scene, pr.geo, pr.mat, 128, { cast: !RUBBLE.includes(n), receive: true }); } // stones.js
      const caps = { palm: 700, palm2: 600, palmcluster: 400, shrub: 900, shrub2: 900, drygrass: 700, grass: 900, grassstrip: 500, deadtree: 64, skeleton: 32 }; // capacity covers the world plus the scenery around it
      const flat = { shrub: 1, shrub2: 1, drygrass: 1, grass: 1, grassstrip: 1, skeleton: 1 }; // too low to cast a shadow worth its cost
      for (const n of [...Object.keys(caps),'acacia','scrubpatch']) {
        const pr=getProp(n);if(!pr)continue;
        if(pr.grove){flora[n]=new GroveBatch(scene,Inst,pr);if(pr.small)flora[n].tint=[2.0,1.3,1.75];} // desert scrub is grey-olive, not garden green
        else flora[n]=new ChunkInst(scene,pr.geo,pr.mat,caps[n]||400,{cast:!flat[n],receive:true});
      }
      const ore = getProp('orenode'); if (ore) flora.orenode = new ChunkInst(scene, ore.geo, ore.mat, 256, { cast: true, receive: true }); // iron veins (state.map.ore)
      for (const n of VEINS) { const pr = getProp(n); if (pr) flora[n] = new ChunkInst(scene, pr.geo, pr.mat, 128, { cast: true, receive: true }); }
      for (const n of ['arch', 'deadpalm']) { // Meshy nature props (see render-assets NATURE_SIZES)
        const pr = getProp(n); if (pr && !declined('props', n)) flora[n] = new ChunkInst(scene, pr.geo, pr.mat, n === 'arch' ? 32 : 400, { cast: n !== 'scrubpatch', receive: n === 'arch' });
      }
      for (const n of ['ruinarch', 'ruinpillar', 'ruinfallen', 'ruinstairs', 'ruinwall', 'bzpot', 'bzrug', 'bzbasket', 'bzcrate', 'bzsack', 'bzlamp', 'palmstump', 'palmlog']) {
        const pr = getProp(n); if (pr) flora[n] = new ChunkInst(scene, pr.geo, pr.mat, n.startsWith('palm') ? 256 : 64, { cast: n !== 'bzrug', receive: true });
      }
      mapVersionSeen = -1; // repaint flora with the new props
      // thin-leaved plants lose some frond width when simplified, so they switch only far off, where they are a few pixels
      const FOLIAGE = { palm: 1, palm2: 1, palmcluster: 1, shrub: 1, shrub2: 1, drygrass: 1, grass: 1, grassstrip: 1, deadtree: 1, scrubpatch: 1, deadpalm: 1 };
      buildPropLods().then(() => { for (const n in flora) { const pr = getProp(n); if (pr && pr.lo && flora[n].setLod) {
        flora[n].mid=pr.mid;flora[n].distant=pr.distant;
        if(pr.mat.userData.workshop)flora[n].extent=pr.geo.boundingSphere.radius*1.8;
        flora[n].setLod(pr.lo, FOLIAGE[n] ? 55 : null);
      } } })
        .catch((e) => console.warn('prop LOD unavailable', e));
    }
    for (const rec of bRecs.values()) if (rec.mesh) scene.remove(rec.mesh);
    bRecs.clear(); // next frame re-creates every building with the new models
  });

  // Stronghold-style adaptive walls: every wall tile looks at its neighbours and picks pieces from a kit
  // cut out of the segment of tools/stone/build.py (1 long on X, 0.41 thick on Z, walk at 1.035, merlons above WALL_CRENEL):
  //  full   - the whole segment (isolated tile, straight run, wall end)
  //  half   - centre -> +X half, rotated toward each connected neighbour (corners, T, crosses, diagonals)
  //  pier   - the square block in the middle of a junction; side: its battlement towards open ground; post: one of its corners
  //  face.. - the face below the wall-walk, set out to the edge of the tile on the open sides of thick (2+ wide) walls (src/wall-kit.js)
  //  stub   - half a wall below the walk: closes the joint where a single wall runs on from a thick one
  //  crest  - a strip of wall-walk with the outer (+Z) battlement, along the edges of a thick wall; a paved floor fills the middle
  const WALL_CRENEL = 1.06, WALL_HALF_T = 0.215, WALK_Y = 0.9, CREST_HALF_T = 0.2;
  // paved wall-walk on thick walls, of the wall's own stone (made once the wall's model is here)
  let wallFloor = null, wallsFar = false;
  // One batch for every piece, own and rival. On the first level the floor is wallFloor; the finer stone brings its own (src/wall-kit.js).
  function wallBatches(md) {
    const near = wallKit(md.kit), far = wallKit(md.kit.far), all = {};
    for (const k in near) if (near[k]) all[k] = [0, 1].map((o) => Object.assign(new Inst(scene, near[k], md.mat[o], k === 'crest' ? 1024 : 512, { cast: true, receive: true }), { near: near[k], far: far[k] }));
    return all;
  }
  const stoneWalls = new Map(), WALL_WORK = 5; // level -> its batches; seconds the masons take when a study is done
  let wallsAt = new Map(), wallGrowth = null; // owner -> the level his walls are drawn at; one's own going up: { from, to, t }
  const masonry = owner => stateSeen ? 1 + Math.min(2, rlvl(stateSeen, owner, 'roads')) : 1;
  const wallsOf = level => stoneWalls.get(level) || mWalls;
  const allWalls = () => [mWalls, ...stoneWalls.values()].filter(Boolean);
  const eachWall = f => { for (const kit of allWalls()) for (const k in kit) for (const I of kit[k]) f(I); };
  // Whose walls are to be drawn at another level than they are: true once, then rebuildWalls lays them.
  function wallLevels(state) {
    if (!mWalls) return false; let changed = false; const owners = new Map(); // owner -> what he has of them
    for (const { b } of bRecs.values()) if (b.type === 'wall' || GATED.has(b.type)) owners.set(b.owner, (owners.get(b.owner) || new Set(['wall'])).add(b.type));
    for (const [o, kinds] of owners) {
      const due = masonry(o), had = wallsAt.get(o); let show = due;
      const late = due > 1 ? [...kinds].map(k => wallModel(k, due)).filter(n => !getModel(n)) : []; // walls and gates change together
      for (const n of late) wantModel(n, 1);
      if (late.length && (had?.level || 1) !== due) show = had?.level || 1;
      else if (due > 1 && !stoneWalls.has(due)) {
        const kit = wallBatches(getModel(wallModel('wall', due))); if (wallsFar) for (const k in kit) for (const I of kit[k]) I.geom = I.mesh.geometry = I.far; stoneWalls.set(due, kit);
      }
      if (had?.level === show) { had.late &&= show < due; continue; }
      if (had && !had.late && show > had.level && o === PLAYER) { settleWalls(); wallGrowth = { from: had.level, to: show, t: 0 }; } // not when they stood before their model came
      wallsAt.set(o, { level: show, late: show < due }); changed = true;
    }
    return changed;
  }
  const wallsShown = owner => { const level = wallsAt.get(owner)?.level || 1; return wallGrowth && owner === PLAYER ? { level, from: wallGrowth.from, share: Math.min(.999, wallGrowth.t / WALL_WORK) } : { level, share: 1 }; };
  // A great gate of finer stone ends short of its plot: the last half tile of wall on either side is of the wall's own kit.
  function putGateEnds(b, kit, across, sides = [-1, 1]) {
    const W = kit.half[MI(b.owner)], cx = b.x + b.w / 2, cz = b.y + b.h / 2, [dx, dz] = across ? [1, 0] : [0, 1];
    for (const s of sides) W.put(W.next(), cx + dx * s, 0, cz + dz * s, Math.atan2(-dz * s, dx * s), 1, 1, 1);
  }
  function settleWalls() { // the masons are done: every batch wears its own surface again
    if (!wallGrowth) return; wallGrowth = null;
    eachWall(I => { if (I.own) { I.mat = I.mesh.material = I.own; I.own = null; delete I.mesh.userData.rise; } });
  }
  function raiseWalls(state, dt) {
    if (!wallGrowth) return;
    if ((wallGrowth.t += dt) >= WALL_WORK) { settleWalls(); rebuildWalls(state); return; }
    const rise = courseHeight(wallGrowth.t / WALL_WORK, 1.36);
    for (const [level, make] of [[wallGrowth.from, sinking], [wallGrowth.to, rising]]) for (const pair of [...Object.values(wallsOf(level)), ...level < 2 && wallFloor ? [[wallFloor]] : []]) {
      const I = pair[0]; if (!I.own) { I.own = I.mat; I.mat = I.mesh.material = make(I.own.userData.ultraOf || I.own); } I.mesh.userData.rise = rise;
    }
  }
  function wallDetail(px) { // px: how many pixels a tile covers in the middle of the view
    const far = px < (wallsFar ? 54 : 48); if (!mWalls || far === wallsFar) return;
    wallsFar = far; eachWall(I => { I.geom = I.mesh.geometry = far ? I.far : I.near; });
  }
  function walkPlane(like) {
    const g = new THREE.PlaneGeometry(1, 1), n = 4; g.rotateX(-Math.PI / 2);
    g.setAttribute('_stone', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, WALK_Y, 3, 0]).flat(), 4));
    g.setAttribute('_shelter', new THREE.Float32BufferAttribute(new Array(n).fill(.8), 1));
    for (const k in like.attributes) if (!g.attributes[k]) g.setAttribute(k, new THREE.Float32BufferAttribute(new Array(n * like.attributes[k].itemSize).fill(0), like.attributes[k].itemSize));
    return g;
  }
  function wallKit({ run, pier, side, post, step, floor }) {
    const geo = run, p = geo.attributes.position, ix = geo.index.array;
    const cut = (keep) => {
      const out = [];
      for (let t = 0; t < ix.length; t += 3) {
        const a = ix[t], b = ix[t + 1], c = ix[t + 2];
        const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3, z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
        if (keep(x, y, z)) out.push(a, b, c);
      }
      const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
      g.setIndex(out); g.computeBoundingSphere(); return g;
    };
    // The strip along the edge of a thick wall ends at its step: the cut ends of the whole wall would stand out over the paving. They lie open, not against a next tile.
    const ends = p.clone(), open = geo.attributes._shelter?.clone(), n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) if (open && Math.abs(p.getX(i)) > .49 && Math.abs(n.getX(i)) > .9) open.setX(i, Math.max(.9, open.getX(i)));
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) > .49 && Math.abs(n.getX(i)) > .9 && p.getZ(i) < -.139) ends.setZ(i, -.139);
    const crest = keep => { const g = cut(keep); g.setAttribute('position', ends); if (open) g.setAttribute('_shelter', open); return g; };
    return {
      full: geo,
      half: cut((x, y) => x > -0.02 && (x > .19 || y <= WALL_CRENEL)),
      pier, side, post, step, floor,
      ...broadFaces(geo, WALK_Y),
      stub: cut((x, y) => x > -.02 && y < WALK_Y),
      crest: crest((x, y, z) => y >= WALK_Y && z > -.12),
      // the same pieces without merlons: the battlement opens where stairs come up onto the wall
      // A broken stretch loses sections of the crest first, then the
      // parapet. Share the authored vertex buffers across all damage states.
      fullChipped: cut((x, y) => y <= WALL_CRENEL || x < -.18 || x > .22),
      halfChipped: cut((x, y) => x > -.02 && (y <= WALL_CRENEL || x > .22)),
      crestChipped: crest((x, y, z) => y >= WALK_Y && z > -.12 && (y <= WALL_CRENEL || Math.abs(x) > .21)),
      fullFlat: cut((x, y) => y <= WALL_CRENEL),
      halfFlat: cut((x, y) => x > -0.02 && y <= WALL_CRENEL),
    };
  }
  const ORTH = [[1, 0], [0, 1], [-1, 0], [0, -1]], DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  function wallAt(state, x, y, owner) { const b = connAt(state, x, y, owner); return b && b.type === 'wall' ? b : null; }
  // part of a 2x2 block of walls -> rendered as one solid, walkable-looking mass (thick wall)
  function thickWall(state, b) {
    for (const [dx, dy] of DIAG) if (wallAt(state, b.x + dx, b.y, b.owner) && wallAt(state, b.x, b.y + dy, b.owner) && wallAt(state, b.x + dx, b.y + dy, b.owner)) return true;
    return false;
  }
  let stairTo = new Map(); // wall tile "x,y" -> [[dx,dy] toward each stairs that climbs onto it]
  function collectStairs(state) {
    stairTo = new Map();
    for (const b of state.buildings.values()) {
      if (b.type !== 'stairs') continue;
      const [dx, dy] = STAIR_DIR[(b.rot || 0) & 3], k = (b.x + dx) + ',' + (b.y + dy);
      if (!stairTo.has(k)) stairTo.set(k, []); stairTo.get(k).push([-dx, -dy]);
    }
  }
  // how a thin wall tile is drawn: a whole segment along one axis, or a junction (core + halves)
  function wallShape(state, b) {
    const conn = ORTH.filter(([dx, dy]) => connAt(state, b.x + dx, b.y + dy, b.owner));
    const diag = DIAG.filter(([dx, dy]) => wallAt(state, b.x + dx, b.y + dy, b.owner)
      && !connAt(state, b.x + dx, b.y, b.owner) && !connAt(state, b.x, b.y + dy, b.owner)); // diagonal runs join corner to corner
    const has = (dx, dy) => conn.some((c) => c[0] === dx && c[1] === dy);
    const ew = has(1, 0) || has(-1, 0), ns = has(0, 1) || has(0, -1);
    return { conn, diag, ns, full: !diag.length && !(ew && ns) };
  }
  // how far past the edge of its tile the top step must reach to sink into what it leads onto.
  // Measured on the Tripo meshes: above knee height the wall face is ~0.14 from the wall's centre line (its flared
  // base is wider), a thick wall's face sits ~0.08 inside its tile, and the tower ~0.3 inside its plot at step height.
  // Each reach includes a little overlap so the join hides inside the masonry.
  function stairReach(state, b) {
    const [dx, dy] = STAIR_DIR[(b.rot || 0) & 3], tx = b.x + dx, ty = b.y + dy;
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return 0;
    const nb = state.buildings.get(state.map.occ[ty * MAP_W + tx]); if (!nb || nb.owner !== b.owner) return 0;
    if (nb.type === 'tower' || nb.type === 'bastion') return 0.36;
    if (nb.type !== 'wall' || !mWalls) return 0;
    if (thickWall(state, nb)) return 0.14; // stays below the paved wall-walk (0.91); the landing tops out at 0.87
    const sh = wallShape(state, nb);
    if (sh.full && (dx !== 0) === !sh.ns) return 0.06; // the segment's end faces the stairs
    return 0.42; // wall runs across the stairs: into the wall, short of its centre line
  }
  function placeStairs(state, rec) {
    const b = rec.b, m = rec.mesh; if (!m) return;
    const { left, right, run } = stairRun(b, (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? state.buildings.get(state.map.occ[y * MAP_W + x]) : null);
    const [dx, dy] = STAIR_DIR[(b.rot || 0) & 3], hi = 0.49 + Math.max(...run.map(s => stairReach(state, s))); // a broad flight goes as far as its farthest part, so that its steps are level
    const md = rec.real && getModel(rec.mk); if (md) m.geometry = flight(md.geo, left, right);
    // stretch the flight up to 30%, then slide it toward the wall for the rest (the foot may leave a strip of sand)
    const L = Math.min(hi + 0.49, 0.98 * 1.3), o = hi - L / 2;
    m.scale.x = L / 0.98; m.rotation.y = (b.rot || 0) * Math.PI / 2; // one in a corner may have turned to a new one beside it
    m.position.set(b.x + 0.5 + dx * o, 0, b.y + 0.5 + dy * o);
  }
  function putWall(state, b, mWalls) {
    const stage = breachStage(b), stair = stairTo.get(b.x + ',' + b.y);
    const open = stage === 2 || stair;
    const P = k => ((open && mWalls[k + 'Flat']) || (stage && mWalls[k + 'Chipped']) || mWalls[k])[MI(b.owner)], cx = b.x + 0.5, cz = b.y + 0.5;
    const conn = ORTH.filter(([dx, dy]) => connAt(state, b.x + dx, b.y + dy, b.owner));
    // towers, gatehouses and the keep stand inset in their footprint: run an extra half segment into them so no gap shows
    for (const [dx, dy] of conn) {
      const nb = connAt(state, b.x + dx, b.y + dy, b.owner); if (!nb || nb.type === 'wall' || GATES[nb.type]) continue; // a gate brings its own piece of wall
      if (nb.type === 'watchtower' || nb.type === 'bastion') { // round shaft / drum in the middle of its plot: angle the last run into it, not past its side
        const ox = cx + dx * 0.35, oz = cz + dy * 0.35, ux = nb.x + nb.w / 2 - ox, uz = nb.y + nb.h / 2 - oz, L = Math.hypot(ux, uz);
        const reach = Math.max(0.4, L - (nb.type === 'bastion' ? 0.85 : 0.50)), W = mWalls.half[MI(b.owner)]; // stop in the masonry of the shaft (0.52), short of the room in it (interior-plans.js), / the drum (radius ~1.0-1.2 at wall height: its base flares out to 1.45)
        W.put(W.next(), ox, 0, oz, Math.atan2(-uz, ux), reach / 0.5, 1, 1); continue;
      }
      const W = mWalls.half[MI(b.owner)]; W.put(W.next(), cx + dx * 0.38, 0, cz + dy * 0.38, Math.atan2(-dy, dx), 1, 1, 1);
    }
    if (thickWall(state, b)) {
      let W; const broad = (x, y) => { const w = wallAt(state, x, y, b.owner); return !!w && thickWall(state, w); };
      for (const { dx, dy, yaw, pieces } of broadSides(b.x, b.y, broad)) {
        for (const k of pieces) { W = P(k); W.put(W.next(), cx, 0, cz, yaw, 1, 1, 1); }
        if (wallAt(state, b.x + dx, b.y + dy, b.owner)) { W = P('stub'); W.put(W.next(), cx, 0, cz, Math.atan2(-dy, dx), 1, 1, 1); }
      }
      if (mWalls.floor) { W = mWalls.floor[MI(b.owner)]; W.put(W.next(), cx, 0, cz, 0, 1, 1, 1); } else { W = wallFloor; W.put(W.next(), cx, WALK_Y + 0.01, cz, 0, 1, 1, 1); }
      W = P('crest');
      for (const [dx, dy] of ORTH) {
        if (connAt(state, b.x + dx, b.y + dy, b.owner)) continue; // battlements only where the wall faces open ground
        if (stage === 2 || stair && stair.some((d) => d[0] === dx && d[1] === dy)) continue; // ...and not where stairs come up
        W.put(W.next(), cx + dx * (0.5 - CREST_HALF_T), 0, cz + dy * (0.5 - CREST_HALF_T), Math.atan2(dx, dy), 1, 1, 1);
        const S = mWalls.step[MI(b.owner)]; S.put(S.next(), cx + dx * (0.5 - CREST_HALF_T), 0, cz + dy * (0.5 - CREST_HALF_T), Math.atan2(dx, dy), 1, 1, 1);
      }
      return;
    }
    const { conn: oc, diag, ns, full } = wallShape(state, b);
    if (!oc.length && diag.length === 2 && diag[0][0] === -diag[1][0] && diag[0][1] === -diag[1][1]) { // the middle of a 45-degree run: one whole segment along the diagonal
      const yaw = Math.atan2(-diag[0][1], diag[0][0]), W = P('full'); W.put(W.next(), cx, 0, cz, yaw, Math.SQRT2 * 1.01, 1, 1); return;
    }
    if (full) { // isolated, wall end or straight run: the whole segment along its axis
      const W = P('full'); W.put(W.next(), cx, 0, cz, (ns ? Math.PI / 2 : 0) + ((b.x * 7 + b.y * 13) % 5 > 1 ? Math.PI : 0), 1, 1, 1); return; // either way round, so that the same broken merlon does not return on every tile
    }
    let W = P('pier'); W.put(W.next(), cx, 0, cz, 0, 1, 1, 1);
    if (!open) { // battlements where nothing joins; the corners stand unless a diagonal run comes in there
      W = P('side'); if (!stage) for (const [dx, dy] of ORTH) if (!oc.some((c) => c[0] === dx && c[1] === dy)) W.put(W.next(), cx, 0, cz, Math.atan2(-dy, dx), 1, 1, 1);
      W = P('post'); for (const [dx, dy] of DIAG) if (!diag.some((c) => c[0] === dx && c[1] === dy)) W.put(W.next(), cx, 0, cz, Math.atan2(-dy, dx) + Math.PI / 4, 1, 1, 1);
    }
    W = P('half');
    for (const [dx, dy] of oc) W.put(W.next(), cx, 0, cz, Math.atan2(-dy, dx), 1, 1, 1);
    for (const [dx, dy] of diag) W.put(W.next(), cx, 0, cz, Math.atan2(-dy, dx), Math.SQRT2, 1, 1);
  }
  // pitch trenches: the model is cut into pieces (ditch-kit.js), and each tile puts together what its joins ask for (trenches.js)
  let pitchI = null; const pitchTiles = [], ditches = new Map(), beside = new Map(); // tile -> its joins; tile next to a slanting ditch -> the trenches that cut its corner
  function pitchKit() {
    const md = !pitchI && getModel('pitch'); if (!md) return pitchI;
    const kit = ditchKit(md.geo); pitchI = {};
    for (const k in kit) pitchI[k] = new Inst(scene, kit[k], md.mat[0], k === 'arm' || k === 'bank' ? 256 : 32, { cast: true, receive: true });
    return pitchI;
  }
  const ditchOf = (b) => ditches.get(b.y * MAP_W + b.x) || 0;
  function putDitch(state, b, pk) {
    const m = joins(state, b.x, b.y), cx = b.x + .5, cz = b.y + .5; ditches.set(b.y * MAP_W + b.x, m);
    const put = (I, yaw, x = cx, z = cz, long = 1) => I.put(I.next(), x, 0, z, yaw, long, 1, 1);
    const through = straight(m);
    if (!through) for (let k = 0; k < 8; k += 2) {            // over each side: on into the next trench, or closed by a bank
      const yaw = -k * Math.PI / 4;
      if (joined(m, k)) { // no planks along a side where the corner is open: there the field goes on
        const right = !joined(m, k + 1), left = !joined(m, k - 1);
        if (right && left) put(pk.arm, yaw); else if (right) put(pk.armRight, yaw); else if (left) put(pk.armLeft, yaw);
      } else { // a slanting ditch leaves only the far end of the bank standing, two of them nothing
        const right = joined(m, k + 1), left = joined(m, k - 1);
        if (!right && !left) put(pk.bank, yaw + Math.PI / 2); else if (!right) put(pk.bankRight, yaw + Math.PI / 2); else if (!left) put(pk.bankLeft, yaw + Math.PI / 2);
      }
    }
    for (let k = 1; k < 8; k += 2) if (slanted(m, k)) {       // over a corner: its two banks, as far as the middle between the tiles
      const [dx, dy] = WAYS[k], yaw = -k * Math.PI / 4;
      for (const [I, line, next] of [[pk.slantRight, pk.lineRight, k + 2], [pk.slantLeft, pk.lineLeft, k - 2]]) { // from the edge of the square, or from where two slanting ditches part
        if (through && !slanted(m, next)) { put(line, yaw); continue; }
        const from = slanted(m, next) ? TRENCH : TRENCH * (Math.SQRT2 - 1), r = from * Math.SQRT1_2;
        put(I, yaw, cx + dx * r, cz + dy * r, (Math.SQRT1_2 - from) * 2);
      }
      for (const i of [b.y * MAP_W + b.x + dx, (b.y + dy) * MAP_W + b.x]) { const l = beside.get(i); if (l) l.push(b); else beside.set(i, [b]); }
    }
  }
  function connAt(state, x, y, owner) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return null;
    const id = state.map.occ[y * MAP_W + x]; if (!id) return null;
    const b = state.buildings.get(id); return b && b.owner === owner && CONNECTS[b.type] ? b : null;
  }
  // Gates one behind the other are one gatehouse (gate-join.js): how each stands, as the walls were last laid.
  const gatePoses = new Map(), gateShape = (geo, b, name, was) => { // was: what it shows now, and goes on showing while the shape it asks for is being cut
    const [level, join] = gateCut(b, name); if (!join) return geo; const key = level + '/' + join, all = [1, 2, join].map(j => joinedGate(geo, level, j)), cut = all.every(Boolean) && all[2];
    if (cut) [1, 2, join].forEach((j, i) => gateCuts.set(level + '/' + j, all[i])); return cut || (was?.userData.join === key ? was : gateCuts.get(key) || geo);
  };
  let joinRush = 90; // frames after a game is opened in which the joined gates are cut faster, so that they stand joined from the start
  const gateCuts = new Map(); // level/join -> the last one that was ready, whatever its fineness: both halves come at once, never a whole gate beside a half one
  const gateCut = (b, name) => { const pose = gatePoses.get(b.id); return [+name[9] || 1, pose && /^gatehouse[23]?$/.test(name) ? joinOf(pose) : 0]; };
  const gateWaits = (geo, b, name) => { const [level, join] = gateCut(b, name); return !!join && ![1, 2, join].every(j => joinedGate(geo, level, j)); };
  const halls = hallView(scene, { model: getModel, want: name => wantModel(name, 1), side: MI, level: b => Math.max(wallGrowth && b.owner === PLAYER ? wallGrowth.from : wallsAt.get(b.owner)?.level || 1, b.stage || 1) });
  function rebuildWalls(state) {
    walls.begin(); arms.begin(); wallFloor?.begin(); palCore.begin(); palArm.begin(); eachWall(I => I.begin());
    const pk = pitchKit(); pitchTiles.length = 0; ditches.clear(); beside.clear(); if (pk) for (const k in pk) pk[k].begin();
    collectStairs(state); gatePoses.clear();
    for (const rec of bRecs.values()) {
      const b = rec.b;
      if (b.type === 'stairs') placeStairs(state, rec);
      else if (b.type === 'pitch') {
        if (!pk) continue; // the gray box stands in until the model arrives
        if (rec.mesh) rec.mesh.visible = false; pitchTiles.push(b);
        putDitch(state, b, pk);
      }
      else if (b.type === 'palisade') {
        const cx = b.x + 0.5, cz = b.y + 0.5; palCore.put(palCore.next(), cx, 0, cz, hash(b.x, b.y) * 6, 1, .74, 1);
        for (const [dx, dy, yaw] of DIRS) if (connAt(state, b.x + dx, b.y + dy, b.owner)) palArm.put(palArm.next(), cx, 0, cz, yaw, 1, .74, 1);
      } else if (b.type === 'wall' && mWalls) {
        putWall(state, b, wallsOf(wallsAt.get(b.owner)?.level || 1));
        if (wallGrowth && b.owner === PLAYER) putWall(state, b, wallsOf(wallGrowth.from)); // the old one stands until the new one has reached its height
      }
      else if (b.type === 'wall') {
        const c = _wc[b.owner] || _wc[0], k = 0.9 + hash(b.x, b.y) * 0.14, cx = b.x + 0.5, cz = b.y + 0.5;
        let i = walls.next(); walls.put(i, cx, 0, cz, 0, 1, 1, 1); walls.color(i, c.r * k, c.g * k, c.b * k);
        for (const [dx, dy, yaw] of DIRS) {
          const nb = connAt(state, b.x + dx, b.y + dy, b.owner); if (!nb) continue;
          i = arms.next(); arms.put(i, cx, 0, cz, yaw, nb.type === 'wall' ? 1 : 1.5, 1, 1); arms.color(i, c.r * k, c.g * k, c.b * k);
        }
      } else if (GATES[b.type] && rec.mesh) { // passage along Z unless the wall line runs north-south through it
        const at = (x, y) => connAt(state, x, y, b.owner), pose = gatePose(b, at, o => o === b || construction(o, state.time) >= 1 && construction(b, state.time) >= (b.type === 'greatgate' ? 1 : 0)), { turn } = pose;
        rec.mesh.rotation.y = turn ? Math.PI / 2 : 0; gatePoses.set(b.id, pose);
        if (rec.real) {
          rec.mesh.geometry = gateShape(getModel(rec.mk).geo, b, rec.mk, rec.mesh.geometry); rec.lodSource = null; rec.waits = true;
          const soon = joinOf(gatePose(b, at)); // cut while the other one, or the finer stone, is still being built
          if (soon) for (const n of new Set([wallsAt.get(b.owner)?.level || 1, masonry(b.owner)])) {
            const md = getModel(wallModel('gatehouse', n)); if (!md) continue;
            for (const way of [1, 2]) if (b.type === 'gatehouse') joinedGate(md.geo, n, way); else hall(md.geo, n, way * 2 - 3);
          }
        }
        const level = wallsAt.get(b.owner)?.level || 1;
        if (b.type === 'greatgate' && mWalls && (level > 1 || b.stage > 1)) {
          const sides = [-1, 1].filter(s => !joinOf(pose) || connAt(state, b.x + 1 + (turn ? 0 : 2 * s), b.y + 1 + (turn ? 2 * s : 0), b.owner)); // the towers of a long gatehouse stand free where no wall comes up to them
          putGateEnds(b, wallsOf(level), !turn, sides); if (wallGrowth && b.owner === PLAYER) putGateEnds(b, wallsOf(wallGrowth.from), !turn, sides);
        }
      }
    }
    if (pk) for (const k in pk) pk[k].end();
    walls.end(); arms.end(); wallFloor?.end(); palCore.end(); palArm.end(); eachWall(I => I.end());
  }
  // towers: the domed roof over the fighting platform is its own material group, so hovering can make it see-through
  // watchtower: the tiled roof starts above the balcony railing
  const ROOF_FROM = { tower: 0.745, watchtower: 0.86, bastion: 0.7 }; // fraction of the height: above the parapet / railing, below the roof
  const splitCache = new Map();
  function towerSplit(geo, type = 'tower') {
    if (splitCache.has(geo)) return splitCache.get(geo);
    const pos = geo.attributes.position, ix = geo.index.array, cut = (geo.boundingBox ? geo.boundingBox.max.y : 2) * ROOF_FROM[type];
    const body = [], roof = [];
    for (let t = 0; t < ix.length; t += 3) {
      const y = (pos.getY(ix[t]) + pos.getY(ix[t + 1]) + pos.getY(ix[t + 2])) / 3;
      (y > cut ? roof : body).push(ix[t], ix[t + 1], ix[t + 2]);
    }
    const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(body.concat(roof)); g.addGroup(0, body.length, 0); g.addGroup(body.length, roof.length, 1);
    g.boundingBox = geo.boundingBox; g.computeBoundingSphere();
    splitCache.set(geo, g); return g;
  }
  const crowns = crownView(scene, { model: getCrown, want: (name, far) => wantModel(crownFile(name), far), side: MI, record: b => bRecs.get(b.id), ghost: m => ghostOf(m), lod: lodOf, shape: gateShape, look: (b, own) => GATED.has(b.type) ? gateLook(b, own, wallsShown(b.owner)) : own });
  // The level a lord's bridges are of: that of his roads (render-bridges.js).
  const bridges = bridgeView(scene, { model: getModel, want: wantModel, side: MI, lod: lodOf, level: owner => stateSeen ? 1 + Math.min(2, rlvl(stateSeen, owner, 'roads')) : 1 });
  function lodOf(md, pos, was) {
    const view = camera.matrixWorldInverse.elements, focal = renderer.domElement.height * camera.projectionMatrix.elements[5] * 0.5;
    const depth = -(view[2] * pos.x + view[6] * md.height * 0.5 + view[10] * pos.z + view[14]);
    const wide = md.extent * focal / Math.max(0.1, depth);
    was.level = buildingLevel(wide * quality.lod, was.level < 0 ? undefined : was.level); was.afar = ultra && md.afar ? afarLevel(wide, was.afar) : 0;
    return lighter(md, was.level, was.afar);
  }
  function updateBuildingLods() {
    const focal = renderer.domElement.height * camera.projectionMatrix.elements[5] * 0.5;
    const view = camera.matrixWorldInverse.elements;
    wallDetail(detailMode === 'max' ? Infinity : focal * quality.lod / Math.max(0.1, cam.dist));
    for (const rec of bRecs.values()) {
      if (!rec.real) continue;
      const md = getModel(rec.mk);
      if (rec.waits) rec.lodSource = null; else if (!md?.lods&&!md?.parts?.some(sp=>sp.refine)) continue;
      const pos = rec.mesh.position;
      const depth = -(view[2] * pos.x + view[6] * md.height * 0.5 + view[10] * pos.z + view[14]);
      const wide = md.extent * focal / Math.max(0.1, depth);
      const level = detailMode === 'max' ? 0 : buildingLevel(wide * quality.lod, rec.level);
      const afar = ultra && detailMode !== 'max' && md.afar ? afarLevel(wide, rec.afar) : 0;
      if (level === rec.level && afar === (rec.afar || 0) && rec.lodDamage === rec.damage && rec.lodSource===md.lods && !rec.waits) continue;
      rec.lodSource=md.lods;
      rec.lodDamage = rec.damage;
      rec.level = level; rec.afar = afar;
      const geo = lighter(md, level, afar);
      if(md.farMat)rec.mesh.material=(level===2?md.farMat:md.mat)[MI(rec.b.owner)];
      for(const {sp,m} of rec.parts){
        if(sp.lods)m.geometry=sp.lods[level]||sp.geo;
        if(sp.farMat)m.material=(level===2?sp.farMat:sp.mat)[MI(rec.b.owner)];
        if(level===0)sp.refine?.();
      }
      rec.mesh.geometry = TOWERS[rec.b.type] ? towerSplit(geo, rec.b.type) : gateShape(geo, rec.b, rec.mk, rec.mesh.geometry);
      if (rec.waits) rec.waits = gateWaits(geo, rec.b, rec.mk);
      if (TOWERS[rec.b.type] && rec.damage === 2) {
        const g = rec.mesh.geometry;
        if (!g.userData.broken) {
          const broken = new THREE.BufferGeometry();
          for (const k in g.attributes) broken.setAttribute(k, g.attributes[k]);
          broken.setIndex(g.index); broken.addGroup(0, g.groups[0].count, 0);
          broken.boundingBox = g.boundingBox; broken.boundingSphere = g.boundingSphere;
          g.userData.broken = broken;
        }
        rec.mesh.geometry = g.userData.broken;
      }
    }
  }
  // A finer home whose model is still on its way is drawn as the one it grew from.
  function standIn(b,model){
    if(b.type!==model&&!getModel('hovel'))wantModel('hovel',1);
    return homeLevel(b)>2&&getModel('hovel2')?'hovel2':getModel('hovel')?'hovel':model;
  }
  function syncBuildings(state) {
    let dirty = false, arrived = null;
    for (const b of state.buildings.values()) {
      const yard = b.cells > 1 && getYard(yardKey(b));
      const requested = b.type === 'stairs' ? wallModel('stairs', masonry(b.owner)) : b.type === 'keep' ? keepModel(b) : yard ? yardKey(b) : homeModel(b);
      if(!LINEAR[b.type]&&!getModel(requested)){
        const view=eye||cam;
        const x=b.x+b.w*.5-view.x,y=b.y+b.h*.5-view.y;
        wantModel(requested,1+x*x+y*y);
        if(requested==='arkkeep')wantUnit('immortal');
        if(requested==='excavator')wantUnit('prospector');
        if(requested==='camelyard'&&state.beasts&&!declined('units','sandworm'))wantUnit('sandworm');
        if(b.type==='barracks'&&b.owner===PLAYER){wantUnit('drummer');wantUnit('crossbowman');}
      }
      const mk = getModel(requested)?requested:b.type==='keep'?'keep':isHome(b)?standIn(b,requested):getModel(b.type)?b.type:requested;
      const old = bRecs.get(b.id);
      const damage = RAMPART(b) ? breachStage(b) : 0;
      if (old && old.damage !== damage) {
        if (damage > old.damage) siegeView.breakApart(b.x + b.w * .5, b.y + b.h * .5, b.id, b.type, TOWERS[b.type] ? 2.4 : 1, damage * 6);
        old.damage = damage; dirty = true;
      }
      if (old && b.type === 'greatgate' && old.stage !== b.stage) { old.stage = b.stage; dirty = true; } // its ends are laid with the walls
      if (old && old.mk === mk && old.px === b.x && old.py === b.y && (old.real || LINEAR[b.type] || !getModel(mk))) continue; // a gray box is replaced once its model arrives
      if (old && !old.real && old.px === b.x && old.py === b.y) { if (arrived && arrived !== mk) continue; arrived = mk; } // one kind a frame: each takes the card some milliseconds to prepare
      if (old) { if (old.mesh) scene.remove(old.mesh); bRecs.delete(b.id); }
      let mesh = null;
      if (!LINEAR[b.type]) {
        const md = getModel(mk);
        mesh = md && TOWERS[b.type] ? new THREE.Mesh(towerSplit(md.geo, b.type), [md.mat[MI(b.owner)], md.mat[MI(b.owner)]])
          : md ? new THREE.Mesh(md.geo, md.mat[MI(b.owner)]) : new THREE.Mesh(buildingGeometry(b.type, MI(b.owner)), vcMat);
        mesh.position.set(b.x + b.w / 2, 0, b.y + b.h / 2); mesh.rotation.y = (b.rot || 0) * Math.PI / 2; mesh.castShadow = true; mesh.receiveShadow = true;
        scene.add(mesh);
      }
      const parts = [];
      const md = mesh && getModel(mk);
      if (md && md.parts) for (const sp of md.parts) { // moving parts: child meshes animated in animateParts()
        const m=fitPart(new THREE.Mesh(sp.geo,sp.mat?.[MI(b.owner)]||mesh.material),sp);
        m.castShadow=sp.shadow!==false;m.receiveShadow=true;mesh.add(m);
        parts.push({ m, sp, t: hash(b.x + (sp.motion === 'pump' ? 0 : sp.node.length), b.y) * 40, rate: 0 });
      }
      bRecs.set(b.id, { mesh, b, parts, mk, damage, stage: b.stage, real: !!md, px: b.x, py: b.y }); dirty = true;
    }
    if (bRecs.size !== state.buildings.size) {
      for (const [id, rec] of bRecs) if (!state.buildings.has(id)) { if (rec.mesh) scene.remove(rec.mesh); bRecs.delete(id); dirty = true; }
    }
    for (const rec of bRecs.values()) if (GATES[rec.b.type]) { const up = construction(rec.b, state.time) >= 1; if (rec.up !== up) { rec.up = up; dirty = true; } } // the one before it goes on into it once it stands
    if (wallLevels(state)) dirty = true;
    if (dirty) { atmosphere.relight(); rebuildWalls(state); terrain.footprint.paint(bRecs, ditchOf); if (terrain.trails(state)) floraBuildings = -1; }
  }

  // ---------- moving building parts (windmill sails, quarry wheel, bell, boat, cart, hanging sacks) ----------
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _side = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  function seatTimber(x,z){
    audio?.setDown(x,z,.44);
    FX.shavings(x,.32,z);
  }
  function animateParts(state, dt) {
    WIND.value += dt; // cloth shader clock (stops while paused)
    for (const rec of bRecs.values()) {
      if (!rec.parts || !rec.parts.length && rec.mk !== 'keep' && rec.b.type !== 'bakery' && rec.b.type !== 'bathhouse') continue; // the keep, the bakery and the bathhouse have no moving parts, but fires
      const b = rec.b, def = BUILDINGS[b.type];
      const hand = b.worker && state.units.get(b.worker);
      const order = b.type === 'siegeworks' && inHand(state, b.id);
      const at = b.type === 'excavator' ? prospectorsOf(state, b.owner) > 0 : order ? underWay(order) : b.owner !== PLAYER || hand?.anim === 'work'; // the hands on the wheel, the cart being pushed
      const busy = b.owner !== PLAYER ? true : def.workers ? !!hand : true; // enemy and worker-less buildings always run
      const lamps = b.type === 'ironmine', evening = b.type === 'garden' || b.type === 'market' || rec.mk === 'keep', burns = lamps || evening || b.type === 'blacksmith' || b.type === 'spearmaker' || b.type === 'siegeworks' || b.type === 'bakery' || b.type === 'bathhouse', lit = b.type === 'bathhouse' ? bathOpen(state, b) : lamps ? busy : at; // the coals of the forge; the lamps in the mine burn while it has a miner, those of a garden, a market and of the first keep after dark
      const fire = burns ? rec.mesh.userData.heat = evening ? lanternPower.value : stoke(rec.mesh.userData.heat ?? (lit ? 1 : 0), lit, busy, dt) : 0;
      rec.staffed = busy; rec.at = at; // for those who lend a hand: workmates.js
      for (const p of rec.parts) {
        const sp = p.sp, m = p.m; if (burns) m.userData.heat = fire;
        if (sp.motion==='drink'){
          m.userData.grazeTime=state.time+hash(b.x,b.y)*12;
        } else if (sp.motion === 'sidereal') {
          // A revolution per simulated day. Replays and saves resume the
          // same phase even if the observatory model loaded much later.
          m.quaternion.setFromAxisAngle(sp.axis,-(state.time+4)*Math.PI/180);
        } else if (sp.motion === 'spin') { // ease between full speed (staffed) and a slow drift
          p.rate += ((sp.manned ? at ? 1 : 0 : busy ? 1 : 0.2) * sp.speed - p.rate) * Math.min(1, dt * 0.8); p.t += p.rate * dt;
          m.quaternion.setFromAxisAngle(sp.axis, p.t);
        } else if (sp.motion === 'hoist') { // wheel, block and rope of the quarry's crane, moved by one clock
          const w=rec.hoist ||= newHoist(p.t);
          if(p===rec.parts[0])haul(w,at,dt);
          hang(m,sp,w);
          if(sp.role==='wheel'&&w.pull){
            m.getWorldPosition(_side);
            audio?.tool('pulley',_side.x,_side.z,_side.y);
          }else if(sp.role==='load'&&w.setDown){
            m.getWorldPosition(_side);
            audio?.setDown(_side.x,_side.z,_side.y,b.type==='quarry'||b.type==='marblequarry');
          }
        } else if (sp.motion === 'pump') { // the bellows and their beam, one breath in while the other goes out
          p.rate += ((at ? 1 : 0) - p.rate) * Math.min(1, dt * 0.9); p.t += dt * sp.speed; m.quaternion.setFromAxisAngle(sp.axis, sp.amp * Math.sin(p.t) * p.rate);
        } else if (sp.motion === 'slide' || sp.motion === 'wind') { // drum, pail and ore sledge
          const turn=driveTool(p,sp,at,dt),wind=sp.motion==='wind';
          const offset=sp.amp*(.5-.5*Math.cos(p.t))*p.rate;
          if(wind)m.quaternion.setFromAxisAngle(sp.axis,rec.wound=offset);
          else m.position.copy(sp.pivot).addScaledVector(sp.axis,offset);
          if(sp.role==='sledge')rec.sledge=offset;
          if(turn && (wind || sp.role==='sledge')){
            m.getWorldPosition(_side);
            audio?.tool(wind?'pulley':'sledge',_side.x,_side.z,_side.y,turn>0?1:1.13);
          }
        } else if (sp.motion === 'stroke') { // the turner's bow and the shaft its string goes round, driven by one clock so that nothing slips
          const c = rec.stroke ||= { rate: 0, t: p.t, by: sp.node };
          if (sp.node === c.by) {
            const turn=driveTool(c,sp,sp.staffed?busy:at,dt);
            if (turn && SAW_CUT[b.type]) {
              rec.mesh.localToWorld(_side.fromArray(SAW_CUT[b.type]).multiplyScalar(.1));
              audio?.tool(turn<0?'ripsaw':'drawSaw',_side.x,_side.z,_side.y);
            } else if (turn && b.type === 'spearmaker') {
              m.getWorldPosition(_side);
              audio?.tool('lathe',_side.x,_side.z,_side.y);
              FX.shavings(_side.x,_side.y,_side.z);
            }
          }
          const s = Math.sin(c.t) * c.rate; if (sp.turn) m.quaternion.setFromAxisAngle(sp.axis, sp.turn * s); else m.position.copy(sp.pivot).addScaledVector(sp.axis, sp.amp * s);
        } else if (sp.motion === 'well') { // the sweep over the well, its cord and its skin, and what they spill
          hangSkin(m, sp, p === rec.parts[0] ? drawWater(rec.well ||= newWell(p.t), dt, busy) : rec.well);
          if(sp.role==='skin'&&rec.well.beginPour){
            m.getWorldPosition(_side);
            audio?.tool('decant',_side.x,_side.z,_side.y);
          }
        } else if (sp.motion === 'keel') { // the sills of the next engine, until the one on order takes their place
          if (underWay(order)) rec.lane = 2.6; else if (rec.lane && !laneTaken(state, b)) rec.lane = Math.max(0, rec.lane - dt);
          m.visible = !rec.lane; // and until the finished one is out of the way
        } else if (sp.motion === 'weigh') { // the public scales: the beam tips, a pan at either end goes with it and swings a little
          const a = weighing(state.time + hash(b.x, b.y) * 50);
          if (!sp.side) m.quaternion.setFromAxisAngle(sp.axis, a);
          else { m.position.copy(sp.pivot); m.position.y -= sp.side * sp.arm * Math.sin(a); m.quaternion.setFromAxisAngle(sp.axis, .05 * Math.sin(state.time * 1.7 + sp.side)); }
        } else if (sp.motion === 'ring') { // the bell rings for a few seconds every half minute
          p.t += dt; const c = p.t % 30, env = c < 6 ? Math.sin(Math.PI * c / 6) : 0;
          m.quaternion.setFromAxisAngle(sp.axis, sp.amp * env * Math.sin(p.t * sp.speed));
        } else if (sp.motion === 'sway' || sp.motion === 'bob') { // wind / water: two slow out-of-phase wobbles
          p.t += dt; const a = sp.amp * Math.sin(p.t * sp.speed), a2 = sp.amp * 0.6 * Math.sin(p.t * sp.speed * 0.73 + 1.7);
          _side.crossVectors(sp.axis, _up).normalize();
          m.quaternion.multiplyQuaternions(_q.setFromAxisAngle(sp.axis, a), _q2.setFromAxisAngle(_side, a2));
          if (sp.motion === 'bob') {
            m.position.copy(sp.pivot).setY(sp.pivot.y + 0.01 * Math.sin(p.t * sp.speed * 0.8));
            const beat=Math.floor(p.t*sp.speed/Math.PI);
            if (beat!==p.lastBeat) {
              p.lastBeat=beat;m.getWorldPosition(_side);
              terrain.water.splash(_side.x,_side.z,.018,2);
            }
          }
        }
      }
    }
  }
  // tower trebuchets: the Meshy trebuchet stands on the tower platform, turned toward its last target; after a throw it
  // rocks back on its frame for a moment
  let trebs = null;
  // irrigation canals (irrigation.js): a raised earth bank, the dug trench inside it and, once water reaches it, water.
  // Each tile is a centre piece plus an arm toward every neighbouring canal or lake tile, so runs join up. A planned
  // canal shows as stakes; while slaves dig, the trench widens with b.dug.
  const stakeGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.22, 5).translate(0, 0.11, 0);
  const canalI = {
    stake: new Inst(scene, stakeGeo, new THREE.MeshLambertMaterial({ color: 0x6b4a2a }), 512, { cast: true }),
  };
  // Movement along the canal is composited over the common water surface.
  // Per tile (canalData, one texel a tile): RG the downstream direction, B a mask of the sides that join another wet canal
  // or the lake (1 +X, 2 -X, 4 +Z, 8 -Z) — open sides fade into the muddy bank. Written by syncCanals.
  const canalData = new THREE.DataTexture(new Uint8Array(MAP_W * MAP_H * 4), MAP_W, MAP_H);
  canalData.magFilter = canalData.minFilter = THREE.NearestFilter; canalData.needsUpdate = true;
  const canalWaterTime = uniform(0);
  const canalWaterMat = new THREE.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  canalWaterMat.colorNode = vec4(0.78, 0.96, 1.0, 1.0);
  canalWaterMat.opacityNode = Fn(() => {
    const wp = positionWorld.xz, cell = floor(wp), d = texture(canalData, cell.add(0.5).div(vec2(MAP_W, MAP_H)));
    const dir = normalize(d.xy.mul(255.0).sub(128.0).div(127.0).add(1e-5)), off = wp.sub(cell).sub(0.5), m = floor(d.z.mul(255.0).div(16.0).add(0.5));
    const along = dot(wp, dir), across = dot(wp, vec2(dir.y.negate(), dir.x)), t = canalWaterTime;
    const flow = sin(along.mul(4.0).sub(t.mul(2.2)).add(sin(across.mul(5.0).add(t.mul(0.6))).mul(0.8))).mul(0.5).add(0.5); // the current, away from the oasis
    const flow2 = sin(along.mul(9.0).sub(t.mul(3.6)).add(across.mul(3.0))).mul(0.5).add(0.5);
    const glint = smoothstep(0.9, 1.0, flow.mul(flow2));
    const ex = mod(m, 2.0), wx = mod(floor(m.div(2.0)), 2.0), ez = mod(floor(m.div(4.0)), 2.0), wz = mod(floor(m.div(8.0)), 2.0);
    const side = (open, v) => select(open.lessThan(0.5), smoothstep(0.2, 0.5, v).oneMinus(), float(1)); // open sides fade out toward the bank
    return smoothstep(0.6, 1.0, flow).mul(0.1).add(glint.mul(0.06)).mul(side(ex, off.x)).mul(side(wx, off.x.negate())).mul(side(ez, off.y)).mul(side(wz, off.y.negate()));
  })();
  const canalWaterGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); // unit quad, one per tile
  canalI.water = new Inst(scene, canalWaterGeo, canalWaterMat, 1024, { order: 2 });
  canalI.water.mesh.userData.noMirror=true;

  let canalSeen = '', canalPaintT = 0;
  // Bridges run along local X. The alternate GLB is available when the
  // workshop bundle cannot be decoded.
  // The model's deck runs along its local X; it is turned to cross the canal.
  let bridgeI = null, bridgeModel = false;
  function bridgeInst() {
    const pr = getProp('bridge');
    if (bridgeI && (bridgeModel || !pr)) return bridgeI;
    if (bridgeI) { scene.remove(bridgeI.mesh); bridgeI.mesh.dispose(); }
    bridgeI = pr?.mid ? structureBatch(pr,64) : pr ? new Inst(scene, pr.geo, pr.mat, 64, { cast: true, receive: true }) : new Inst(scene, buildingGeometry('bridge', PLAYER), vcMat, 64, { cast: true });
    bridgeModel = !!pr; return bridgeI;
  }
  function syncCanals(state, dt) {
    let n = 0, nb = 0; for (const b of state.buildings.values()) if (b.type === 'canal') { n++; if (b.bridge) nb++; }
    const key = `${state.irrVersion || 0}|${n}|${state.mapVersion}|${nb}|${getProp('bridge') ? 1 : 0}|${nb ? bridges.signature(bridgeGroups, eye || cam) : ''}`; if (key === canalSeen) return;
    canalPaintT -= dt; if (canalPaintT > 0 && key.split('|')[1] === canalSeen.split('|')[1]) return; // digging: repaint at most 4x a second
    canalSeen = key; canalPaintT = 0.25;
    terrain.paintCanals(state); // trench mud, lake bed and banks in the ground's own textures (render-terrain.js)
    // plain earth channels (the ground paints the trench and its wet bed); watered ones carry flowing oasis water. The
    // flow runs away from the oasis: each wet canal's distance from open water (BFS over the network) decides which way
    // every arm of it streams
    for (const I of Object.values(canalI)) I.begin(); canalData.image.data.fill(0);
    buildBridgeGroups(state); // one bridge per group of neighbouring bridged tiles, scaled to span them
    bridges.lay(bridgeGroups, eye || cam);
    { const BI = bridgeInst(); BI.begin(); for (const g of bridgeGroups) if (!g.hidden) BI.put(BI.next(), g.cx, 0, g.cy, g.ax ? 0 : Math.PI / 2, g.s, g.s, g.ws); }
    const W = MAP_W, T = state.map.terrain, occ = state.map.occ;
    const canalOf = (b, x, y) => { if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return null; const n = state.buildings.get(occ[y * W + x]); return n && n.type === 'canal' && n.owner === b.owner && n.dug >= 1 ? n : null; };
    const isWater = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && T[y * W + x] === TERRAIN.WATER;
    const dist = new Map(), q = [];
    for (const b of state.buildings.values()) if (b.type === 'canal' && b.wet && ORTH.some(([dx, dy]) => isWater(b.x + dx, b.y + dy))) { dist.set(b.id, 0); q.push(b); }
    for (let k = 0; k < q.length; k++) { const b = q[k]; for (const [dx, dy] of ORTH) { const n = canalOf(b, b.x + dx, b.y + dy); if (n && n.wet && !dist.has(n.id)) { dist.set(n.id, dist.get(b.id) + 1); q.push(n); } } }
    const wy = 0.033;
    for (const b of state.buildings.values()) {
      if (b.type !== 'canal') continue;
      const cx = b.x + 0.5, cy = b.y + 0.5;
      if (!(b.dug > 0) || b.refill) { // staked out: not yet dug, or to be filled in
        for (const [sx, sy] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) canalI.stake.put(canalI.stake.next(), cx + sx, 0, cy + sy, 0, 1, 1, 1);
        if (!(b.dug > 0)) continue;
      }
      if (!b.wet || b.fill > .5) continue; // dry or still being dug: just the trench
      const d0 = dist.get(b.id) ?? 0; let mask = 0, fx = 0, fy = 0;
      ORTH.forEach(([dx, dy]) => {
        const bit = dx > 0 ? 1 : dx < 0 ? 2 : dy > 0 ? 4 : 8;
        if (isWater(b.x + dx, b.y + dy)) { mask |= bit; fx -= dx; fy -= dy; return; } // fed from the oasis: flows away from it
        const n = canalOf(b, b.x + dx, b.y + dy); if (!n || !n.wet) return;
        mask |= bit; if ((dist.get(n.id) ?? 0) > d0) { fx += dx; fy += dy; } else { fx -= dx; fy -= dy; } // toward downstream, away from upstream
      });
      if (!fx && !fy) fx = 1;
      const yaw = Math.atan2(-fy, fx); // local +X downstream (the quad is square: any turn still covers the tile)
      canalI.water.put(canalI.water.next(), cx, wy, cy, yaw, 1, 1, 1);
      { const i = (b.y * MAP_W + b.x) * 4, cd = canalData.image.data; cd[i] = 128 + Math.round(Math.cos(yaw) * 127); cd[i + 1] = 128 - Math.round(Math.sin(yaw) * 127); cd[i + 2] = mask * 16; cd[i + 3] = 255; }
    }
    for (const I of Object.values(canalI)) I.end(); bridgeInst().end(); canalData.needsUpdate = true;
  }
  function loadedRound(state,o,since){
    if(o.ammo===0&&(since<0||since>=launchDelay))return null;
    return rlvl(state,o.owner,'naphtha')?'flask':'shot';
  }
  function syncTrebuchets(state,fraction) {
    const p = getProp('trebuchet'); if (!p) return;
    if(p.gear){
      for(const b of state.buildings.values())if(b.treb){
        const since=state.time+fraction-(b.treb.fired??-99);
        const dir=b.treb.aim??(b.owner===PLAYER?0:Math.PI);
        const top=(b.type==='bastion'?bastionTop:towerTop)+.01;
        const own=state.team&&state.team[b.owner]===state.team[PLAYER]?0:1;
        machines.put(p.gear,b,own,b.x+b.w/2,top,b.y+b.h/2,dir,.95*mountScale,0,0,since,reloadOf(state,b.owner,TREBUCHET.cd),0,0,loadedRound(state,b,since),engineLook(state,b.owner));
      }
      return;
    }
    if (!trebs) { // one instanced mesh per frame and side: the beam fires, settles and winds back with the tower's reload
      trebs = {};
      for (const f in (p.frames || { idle: p.geo })) trebs[f] = [0, 1].map((o) => new Inst(scene, (p.frames || { idle: p.geo })[f], (p.mats || [p.mat, p.mat])[o], 16, { cast: true, receive: true }));
    }
    for (const f in trebs) { trebs[f][0].begin(); trebs[f][1].begin(); }
    for (const b of state.buildings.values()) {
      if (!b.treb) continue;
      const since = state.time - (b.treb.fired ?? -99), f = p.seq ? trebFrame(p.seq, since, reloadOf(state, b.owner, TREBUCHET.cd)) : 'idle';
      const yaw = -(b.treb.aim || (b.owner === PLAYER ? 0 : Math.PI)), s = 0.95, own = state.team && state.team[b.owner] === state.team[PLAYER] ? 0 : 1;
      const I = (trebs[f] || trebs.idle)[own]; I.put(I.next(), b.x + b.w / 2, (b.type === 'bastion' ? bastionTop : towerTop) + 0.01, b.y + b.h / 2, yaw, s, s, s);
    }
    for (const f in trebs) { trebs[f][0].end(); trebs[f][1].end(); }
  }
  // ---------- units ----------
  const uInst = {}; // kind -> [player Inst, enemy Inst]
  for (const kind in UNITS) uInst[kind] = [0, 1].map((o) => new Inst(scene, unitGeometry(kind, o), vcMat, UNITS[kind].siege ? 16 : 128, { cast: true }));
  const uModel = {}; // kind -> {frame: [player Inst, enemy Inst]} once the Tripo units load
  const uRecs = new Map(); // id -> {x,y,h,phase,stamp}
  let audio=null;
  const carry = new Inst(scene, new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshLambertMaterial(), 64, { color: true }); // fallback until models load
  const carryP = {},loadPoint=new THREE.Vector3();
  function goodsBatch(pool,res,x,y,z,stock=false,item=getCarry(res)){
    if(!item)return null;
    const eye=camera.position;
    const d2=(eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2;
    const size=item.geo.boundingSphere?.radius||.15;
    const scale=size*lodScale*(stock?1.25:1);
    const level=detailMode==='max'||!item.lo?0:d2>(146*scale)**2?2:d2>(55*scale)**2&&item.mid?1:0;
    const key=(item.key||res)+level;
    return pool[key]||=new Inst(scene,level===0?item.geo:level===1?item.mid:item.lo,
      level===2&&item.distant?item.distant:item.mat,stock?48:32,{cast:!stock,receive:level===0});
  }
  const _rc = {}; for (const k in RES_COLOR) _rc[k] = new THREE.Color(RES_COLOR[k]);
  // the flame of a slave sent to burn a building (u.lt, drawn with the torch runner's body 'slave@torch'): the head of his
  // torch in each pose frame (ahead, up, to his right)
  const torchPos = (u, f, x, y, z) => { const t = getUnitModel('slave@torch')?.flame(f) || [.08, .5, .15], c = Math.cos(u.dir), s = Math.sin(u.dir); return [x + (c * t[0] - s * t[2]) * US, y + t[1] * US, z + (s * t[0] + c * t[2]) * US]; };
  const rings = new Inst(scene, (() => { const g = new THREE.RingGeometry(0.26, 0.34, 18); g.rotateX(-Math.PI / 2); return g; })(),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, fog: false }), 128, { color: true });
  // how far a selected drummer is heard: a circle of small gold marks that lie on the ground, the soldiers he heartens ringed in gold
  const earshot = new Inst(scene, flatStud(), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.62, depthWrite: false, fog: false }), 128, { order: 4 });
  function flatStud() { const g = new THREE.CircleGeometry(0.075, 4); g.rotateX(-Math.PI / 2); return g; }
  const drumsOn = [];
  // how far the selected shooters reach: a turning ring like the drummer's, in blue. Men who stand together share one
  // outline: only the marks outside every comrade's reach are drawn. A lone engine also shows the ground too close to hit.
  const reach = new Inst(scene, new THREE.PlaneGeometry(.4, .085).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, fog: false }), 256, { color: true, order: 4 });
  const shooters = new Map();
  function aimFrom(x, z, r, min = 0) { const k = Math.round(x * 1.5) + ',' + Math.round(z * 1.5) + ',' + Math.round(r * 4); if (!shooters.has(k)) shooters.set(k, { x, z, r, min }); }
  function drawReach() {
    reach.begin(); const all = [...shooters.values()], gap = .72;
    const ring = (s, r, near) => {
      const n = Math.max(16, Math.round(Math.PI * 2 * r / gap));
      for (let i = 0; i < n; i++) {
        const a = (i + clock * (near ? -.2 : .2)) / n * Math.PI * 2, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
        if (!near && all.some((o) => o !== s && (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r - .02) ** 2)) continue;
        const j = reach.next(), k = Math.min(1.35, .75 + r * .045) * (near ? .8 : 1); reach.put(j, x, duneH(x, z) + .035, z, -a - Math.PI / 2, k, 1, k);
        if (near) reach.color(j, .9, .1, .04); else reach.color(j, .05, .42, 1);
      }
    };
    for (const s of all) { ring(s, s.r, false); if (s.min && all.length <= 3) ring(s, s.min, true); }
    shooters.clear(); reach.end();
  }
  function earshotOf(u, x, z) {
    for (let i = 0; i < 48; i++) { const a = (i + clock * .25) / 48 * Math.PI * 2, px = x + Math.cos(a) * DRUM.range, pz = z + Math.sin(a) * DRUM.range, k = u.drumming ? 1 : .6; earshot.put(earshot.next(), px, duneH(px, pz) + .03, pz, a, k, 1, k); }
  }
  const bars = new Inst(scene, new THREE.PlaneGeometry(1, 1), basicI, 256, { color: true, order: 20 });
  // under every unit: a soft dark contact shadow that grounds the feet on the sand, and a faint team-coloured halo for
  // ownership at RTS zoom. Both lie flat on the ground (they used to be a bright unlit plate 3 cm up, which covered the
  // soles and made the soldiers look as if they hovered on it).
  const radial = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, a] of stops) g.addColorStop(at, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const flatDisc = (r) => { const g = new THREE.PlaneGeometry(r * 2, r * 2); g.rotateX(-Math.PI / 2); return g; };
  const shadowBlobs = new Inst(scene, flatDisc(0.2), new THREE.MeshBasicMaterial({ color: 0x1a1208, map: radial([[0, 0.62], [0.45, 0.42], [1, 0]]), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 256, { order: 2 });
  const discs = new Inst(scene, flatDisc(0.26), new THREE.MeshBasicMaterial({ map: radial([[0, 0], [0.5, 0.06], [0.74, 0.74], [0.86, 0.46], [1, 0]]), transparent: true, opacity: 0.95, depthWrite: false, fog: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 256, { color: true, order: 3 });
  function followGrade(inst,i,x,h,z,k) {
    if(h<.001 || Math.abs(duneH(x,z)-h)>.16)return;
    const r=.22*k;
    inst.M[i*16+1]=(duneH(x+r,z)-duneH(x-r,z))/.44;
    inst.M[i*16+9]=(duneH(x,z+r)-duneH(x,z-r))/.44;
  }
  const groundMark = (x, h, z, c, k = 1, near = 1) => { // contact shadow + team halo, a few mm above whatever the unit stands on
    const j=shadowBlobs.next();
    shadowBlobs.put(j, x, h + 0.004, z, 0, k, 1, k);
    followGrade(shadowBlobs,j,x,h,z,k);
    if(!c)return;
    const i = discs.next(); discs.put(i, x, h + 0.006, z, 0, k * near, 1, k * near); discs.color(i, c[0], c[1], c[2]);
    followGrade(discs,i,x,h,z,k*near);
  };
  // the same for a beast as long as the Ramlak: ovals that lie along it, tilted with the sand under both its ends
  const WORM = { shade: [10.5, 3.6], team: [14.6, 5.2], picked: [1, 1] };
  const wormRings = new Inst(scene, (() => { // the ring of a chosen one, as thin at the ends as at the sides
    const p = [], n = [], K = 64; for (let i = 0; i <= K; i++) { const a = i / K * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); p.push(c * 2.95, 0, s * 1.05, c * 3.05, 0, s * 1.15); if (i < K) n.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(n); return g;
  })(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, fog: false, side: THREE.DoubleSide }), 16, { color: true });
  function oval(inst, x, h, z, dir, [long, wide], k, c) {
    const i = inst.next(), e = 1.6, cx = Math.cos(dir), cz = Math.sin(dir), M = inst.M, o = i * 16;
    inst.put(i, x, h, z, -dir, long * k, 1, wide * k); if (c) inst.color(i, c[0], c[1], c[2]);
    const up = (duneH(x + cx * e, z + cz * e) - duneH(x - cx * e, z - cz * e)) / (2 * e), side = (duneH(x - cz * .6, z + cx * .6) - duneH(x + cz * .6, z - cx * .6)) / 1.2;
    for (const q of [o, o + 8]) { const a = M[q] * cx + M[q + 2] * cz, b = M[q + 2] * cx - M[q] * cz; M[q + 1] = a * up + b * side; }
    return i;
  }
  let selUnits = new Set(), selBuilding = 0, frameNo = 0, clock = 0, spare = false, spareOnly = null;const relief = createRelief();
  // formation drag preview: gold slot rings + a facing arrow
  const prevRings = new Inst(scene, (() => { const g = new THREE.RingGeometry(0.22, 0.32, 16); g.rotateX(-Math.PI / 2); return g; })(),
    new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.85, depthWrite: false, fog: false }), 256, { order: 21 });
  const prevArrow = new THREE.Mesh((() => { const sh = new THREE.Shape(); sh.moveTo(0, 0.5); sh.lineTo(0.35, 0); sh.lineTo(0.12, 0); sh.lineTo(0.12, -0.5); sh.lineTo(-0.12, -0.5); sh.lineTo(-0.12, 0); sh.lineTo(-0.35, 0); sh.closePath(); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); return g; })(),
    new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); prevArrow.renderOrder = 21; prevArrow.visible = false; scene.add(prevArrow);
  let preview = null, previewFace = 0;
  // rally flag of the selected barracks / mercenary post / siege workshop
  const rallyFlag = (() => {
    const g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: 0x6b4a2a }), cloth = new THREE.MeshLambertMaterial({ color: 0x2f62b8, side: THREE.DoubleSide });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.1, 6), wood); pole.position.y = 0.55;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.28, 8, 2).translate(0.21, 0, 0), cloth); flag.position.set(0.01, 0.92, 0); flag.rotation.y = -0.43;
    const ring = new THREE.Mesh((() => { const r = new THREE.RingGeometry(0.28, 0.36, 20); r.rotateX(-Math.PI / 2); return r; })(), new THREE.MeshBasicMaterial({ color: 0x8fc4ff, transparent: true, opacity: 0.8, depthWrite: false }));
    ring.position.y = 0.05; g.add(pole, flag, ring); g.visible = false; scene.add(g); g.userData.flag = flag; return g;
  })();
  const rallyLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: 0x8fc4ff, dashSize: 0.3, gapSize: 0.2, transparent: true, opacity: 0.8 }));
  rallyLine.visible = false; scene.add(rallyLine);
  const US = 1.3; // unit model scale (readability at RTS zoom)
  const BIG = { ram: 1.25, siegetower: 1.75, trebuchet: 1.55, warelephant: 1.85, sandworm: 1.6 };
  // the war elephant's howdah: render-assets carries its seats (model units) through every pose frame of the rigged
  // elephant (um.howdah); these fixed ones (along the body, across it; floor height) only serve a model without them
  const HOWDAH_SEATS = [[-0.135, -0.045], [-0.135, 0.06], [-0.22, 0.01]], HOWDAH_Y = 0.92;
  const MARK = { warelephant: 2.4 }; // big beasts still get a ground mark, scaled up // big engines: health bar height, wide ring, no ground disc, easier to click
  // trebuchet beam frames (render-assets TREB): fire 0-3 as the boulder leaves, settle 4-5, rest, then wind back 6-9 and wait cocked
  const trebFrame = (seq, since, cd) => since < 0 ? 'idle' : since < 0.32 ? seq[Math.min(3, Math.floor(since / 0.32 * 4))] : since < 0.9 ? seq[4 + Math.min(1, Math.floor((since - 0.32) / 0.58 * 2))]
    : since < cd * 0.35 ? 'idle' : seq[6 + Math.min(3, Math.floor((since - cd * 0.35) / (cd * 0.45) * 4))];
  const stats = { syncMs: 0, calls: 0, tris: 0, gpuMs: null };
  const camR = new THREE.Vector3(), camU = new THREE.Vector3();

  function putBar(x, y, z, w, frac, own) {
    // At inspection zoom keep the gauge above the subject and out of
    // adjacent soldiers' faces. Preserve a legible lower bound at map scale.
    const k = Math.max(.45, Math.min(1.7, cam.dist / 22));
    w *= Math.min(1.25, .48 + .52 * k);
    const hgt = .062 * k;
    for (let pass = 0; pass < 2; pass++) {
      const i = bars.next(), M = bars.M, o = i * 16, ww = pass ? Math.max(0.001, w * frac) : w + .032 * k, hh = pass ? hgt : hgt + .032 * k;
      const off = pass ? -(w - ww) / 2 : 0;
      M[o] = camR.x * ww; M[o + 1] = camR.y * ww; M[o + 2] = camR.z * ww; M[o + 3] = 0;
      M[o + 4] = camU.x * hh; M[o + 5] = camU.y * hh; M[o + 6] = camU.z * hh; M[o + 7] = 0;
      M[o + 8] = 0; M[o + 9] = 0; M[o + 10] = 1; M[o + 11] = 0;
      M[o + 12] = x + camR.x * off; M[o + 13] = y + camR.y * off; M[o + 14] = z + camR.z * off; M[o + 15] = 1;
      if (!pass) bars.color(i, 0.05, 0.04, 0.03);
      else if (!own) bars.color(i, 0.9, 0.22, 0.16);
      else bars.color(i, frac > 0.5 ? (1 - frac) * 1.7 : 0.9, frac > 0.5 ? 0.8 : frac * 1.6, 0.12);
    }
  }
  // ---------- siege crews ----------
  // An engine's engineers (u.crew; rival engines: their full crew) are drawn around it with the engineer model: on the
  // move they walk behind it pushing, a ram's crew keeps pushing while it batters, catapult and trebuchet crews stand at
  // its sides working it while it shoots, otherwise they wait at the back. Purely visual: the crew rides with the engine.
  const crewDims = {};
  function engineDims(kind) {
    if (crewDims[kind]) return crewDims[kind];
    const em=getUnitModel(kind);
    let b=em?.gear?.bounds;
    if(!b){
      const g=em?.frames?.idle;
      if(!g)return {front:.6,back:-.6,W:.3};
      g.computeBoundingBox();b=g.boundingBox;
    }
    return (crewDims[kind] = { front: b.max.x, back: b.min.x, W: Math.max(Math.abs(b.min.z), Math.abs(b.max.z)) });
  }
  const footing={},crewFloor={},seat={};
  const station={},crewBase={};
  function drawOperators(kind,n,own,x,y,z,dir,scale,pitch,roll,since,cd,stride,walking,graded,distance=0,gait=1){
    const em=uModel.engineer;
    if(!em||!n)return;
    const cranking=drums[kind]&&!walking&&em.sets?.winch?.length;
    for(let i=0;i<n;i++){
      let phase;
      if(cranking&&i<2){
        workStation(kind,i,station);
        const keys=em.sets.winch;
        samplePose(crewKey,keys,crankTurn(since,cd)*keys.length);
      }else if(!cranking&&pushBars[kind]?.[i>>1]&&em.sets?.push?.length){
        pushStation(kind,i,station);
        const set=em.sets.push;
        if(walking){
          phase=stride+i*.29;
          samplePose(crewKey,set,phase*set.length);
        }
        else still(crewKey,em.brace?'brace':set[0]);
      }else{
        // The third trebuchet engineer guards the spare ammunition.
        station.x=.36;station.z=.508;station.dir=-Math.PI/2;
        still(crewKey);
      }
      seatAt(crewBase,station.x*scale,0,station.z*scale,x,y,z,dir,pitch,roll);
      const heading=dir+station.dir;
      const a=Math.cos(station.dir),b=Math.sin(station.dir);
      const lean=pitch*a-roll*b,bank=roll*a+pitch*b;
      let plant=0;
      if(graded){
        groundFrame(crewFloor,duneH,crewBase.x,crewBase.z,heading);
        const offset=crewFloor.height-crewBase.y;
        // Follow the chassis plane at the waist, planting feet against
        // the residual gradient beneath each operator.
        if(Math.abs(offset)>.02)crewBase.y+=offset-Math.sign(offset)*.02;
        plant=footCode(crewFloor.along,crewFloor.across+Math.tan(bank),lean);
      }
      // One pusher carries the sound of the crew so the axle stays audible.
      if(distance && phase!==undefined)wheels.crewStep(stateSeen,crewBase,heading,phase,distance,gait,i===0?audio:null);
      drawKey(em,crewKey,own,crewBase.x,crewBase.y,crewBase.z,heading,scale,0,0,lean,bank,0,0,null,plant);
    }
  }
  function drawCrew(u, r, px, py, pz, own, an, graded,kind=u.kind) {
    const em = uModel.engineer, n = u.crew ?? SIEGE_CREW[u.kind] ?? 0; if (!em || !n) return;
    const d = engineDims(kind), def = UNITS[u.kind];
    const mode = an === 'walk' || (an === 'attack' && u.kind === 'ram') ? 'push' : an === 'attack' && def.ranged ? 'work' : 'wait';
    const push = em.sets && em.sets.push && em.sets.push.length ? em.sets.push : em.walk, c = Math.cos(r.dir), sn = Math.sin(r.dir);
    const behind = n <= 3 ? n : 2; // more than three: two behind, the rest along the sides at the back
    for (let i = 0; i < n; i++) {
      let lx, lz, rel = 0;
      if (mode === 'work') { const side = i % 2 ? -1 : 1; lz = side * (d.W + 0.16); lx = d.back * 0.25 - 0.26 * (i >> 1); rel = -side * Math.PI / 2; } // at the sides, facing the engine
      else if (i < behind) { lx = d.back - 0.14; lz = (i - (behind - 1) / 2) * 0.24; }
      else { const k = i - behind, side = k % 2 ? -1 : 1; lx = d.back * 0.45 - 0.2 * (k >> 1); lz = side * (d.W + 0.1); }
      const ph = r.phase * .13 + i * .29;
      if (mode === 'push') samplePose(crewKey, push, (an === 'walk' ? r.stride + i * .3 : clock + ph) * push.length);
      else if (mode === 'work') samplePose(crewKey, em.work, (clock / 1.2 + ph) * em.work.length);
      else still(crewKey);
      const x=px+(c*lx-sn*lz)*US,z=pz+(sn*lx+c*lz)*US,dir=r.dir+rel;
      if(graded)groundFrame(crewFloor,duneH,x,z,dir);
      drawKey(em, crewKey, own, x, graded?crewFloor.height:py, z, dir, US,0,0,0,0,0,0,null,
        graded?footCode(crewFloor.along,crewFloor.across):0);
    }
  }
  // over a bridge (Tripo model, 1.7 tiles long): its deck stands 0.245 over the canal tile, its ramps run down onto the
  // banks to either side. Height along the crossing from the canal tile's centre.
  const isCanal = (state, tx, ty) => { const n = tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H && state.buildings.get(state.map.occ[ty * MAP_W + tx]); return n && n.type === 'canal'; };
  const runs = (state, tx, ty) => isCanal(state, tx, ty) || (tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H && state.map.terrain[ty * MAP_W + tx] === TERRAIN.WATER);
  const bridgeAcrossX = (state, b) => !(runs(state, b.x + 1, b.y) || runs(state, b.x - 1, b.y)); // canal runs along Z: the deck crosses along X
  // Bridges next to each other join into one bigger bridge, like walls into thick walls: a run of bridged tiles across a
  // wide canal becomes one long, taller bridge; bridges side by side along the canal become one wide one. Groups are
  // rebuilt with the canals (syncCanals); each knows its crossing axis, size and the tiles it covers, ramps included.
  let bridgeGroups = [], bridgeAt = new Map(); // tile index -> group
  function buildBridgeGroups(state) {
    bridgeGroups = []; bridgeAt = new Map(); const seen = new Set(), occ = state.map.occ;
    const tileB = (tx, ty) => { if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return null; const n = state.buildings.get(occ[ty * MAP_W + tx]); return n && n.type === 'canal' && n.bridge ? n : null; };
    for (const b of state.buildings.values()) {
      if (b.type !== 'canal' || !b.bridge || seen.has(b.id)) continue;
      const tiles = [], q = [b]; seen.add(b.id);
      while (q.length) { const c = q.pop(); tiles.push(c); for (const [dx, dy] of ORTH) { const n = tileB(c.x + dx, c.y + dy); if (n && n.owner === b.owner && !seen.has(n.id)) { seen.add(n.id); q.push(n); } } }
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const c of tiles) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y); }
      // crossing axis: the way the canal has banks at both ends of the group
      let bx = 0, bz = 0;
      for (let y = y0; y <= y1; y++) { if (!runs(state, x0 - 1, y)) bx++; if (!runs(state, x1 + 1, y)) bx++; }
      for (let x = x0; x <= x1; x++) { if (!runs(state, x, y0 - 1)) bz++; if (!runs(state, x, y1 + 1)) bz++; }
      bx /= 2 * (y1 - y0 + 1); bz /= 2 * (x1 - x0 + 1);
      const ax = bx > bz ? true : bz > bx ? false : x1 - x0 !== y1 - y0 ? x1 - x0 > y1 - y0 : bridgeAcrossX(state, tiles[0]);
      const len = ax ? x1 - x0 + 1 : y1 - y0 + 1, wid = ax ? y1 - y0 + 1 : x1 - x0 + 1, sc = Math.max((len + 0.7) / 1.7, wid > 1 ? 0.85 + 0.25 * wid : 1); // wider bridges stand a little taller too
      const g = { owner: b.owner, ax, cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2, len, wid, s: sc, ws: wid === 1 ? sc : Math.max(sc, wid * 0.82 / 0.5),
        deck: 0.245 * sc, ramp: 0.35 * sc, half: len / 2, halfW: wid === 1 ? 0.25 * sc + 0.07 : wid * 0.41 + 0.07 };
      bridgeGroups.push(g);
      const reach = Math.ceil(Math.max(g.ramp,(span+approach)*sc-len/2,stoneReach*bridgeSpans(len,wid)[0].stretch)-.001);
      for (let k = -reach; k < len + reach; k++) for (let w = 0; w < wid; w++) {
        const tx = ax ? x0 + k : x0 + w, ty = ax ? y0 + w : y0 + k; if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) continue;
        const i = ty * MAP_W + tx; if (!bridgeAt.has(i)) bridgeAt.set(i, g);
      }
    }
  }
  function bridgeHAt(x, y) { // deck height over a bridge group, sloping down its ramps onto the banks
    const g = bridgeAt.size ? bridgeAt.get((y | 0) * MAP_W + (x | 0)) : null; if (!g) return 0;
    const along = g.ax ? x - g.cx : y - g.cy, side = g.ax ? y - g.cy : x - g.cx;
    const d = Math.abs(along);
    if (g.stone) { const s = bridgeSpans(g.len, g.wid)[0]; return Math.abs(side) > g.wid / 2 ? 0 : stoneLevel(d / s.stretch, s.long); }
    if (Math.abs(side) > g.halfW) return 0;
    if(bridgeI?.mid)return bridgeLevel(d/g.s)*g.s;
    return d <= g.half ? g.deck : d < g.half + g.ramp ? g.deck * (1 - (d - g.half) / g.ramp * 0.65) : 0;
  }
  // Who steps into a trench stands in the pitch, not on the air above it.
  const wadeH = (x, y) => {
    if (!pitchI) return 0; const i = (y | 0) * MAP_W + (x | 0), own = ditches.get(i);
    if (own !== undefined) return ditch(own, x - (x | 0), y - (y | 0)) > .02 ? -.12 : 0;
    const l = beside.get(i); if (l) for (const b of l) if (ditch(ditchOf(b), x - b.x, y - b.y) > .02) return -.12;
    return 0;
  };
  function standH(state, x, y) { // height a soldier stands at: tower top, wall-walk, or partway up the stairs
    const tx = x | 0, ty = y | 0; if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return 0;
    const id = state.map.occ[ty * MAP_W + tx]; if (!id) return beside.size && wadeH(x, y) || bridgeHAt(x, y);
    const b = state.buildings.get(id); if (!b) return 0;
    if (isRoad(b)) return .026;
    if (b.type === 'pitch') return wadeH(x, y);
    if (b.type === 'tower') return towerTop;
    if (b.type === 'watchtower') return watchTop;
    if (b.type === 'bastion') return bastionTop;
    if (b.type === 'keep') return deckOf(b);
    if (b.type === 'wall') return mWalls && thickWall(state, b) ? WALK_Y + 0.01 : mWalls ? 1.04 : 1.2;
    if (b.type === 'canal' && b.bridge) return bridgeHAt(x, y);
    if (b.type === 'stairs') { // ramp: height grows toward the wall the steps face
      const a = (b.rot || 0) * Math.PI / 2, f = (x - (tx + 0.5)) * Math.cos(a) - (y - (ty + 0.5)) * Math.sin(a);
      return Math.max(0, Math.min(1, 0.5 + f)) * 1.0;
    }
    return 0;
  }
  function unitH(state, u) { const h = unitH0(state, u); return Math.abs(h) > 0.001 ? h : duneH(u.x, u.y); } // on the ground: over any dune
  function unitH0(state, u) { // military marks garrisoned units with u.tw = tower id
    if (u.tw) { const b = state.buildings.get(u.tw); if (b) return b.type === 'watchtower' ? watchTop : b.type === 'bastion' ? bastionTop : b.type === 'keep' ? deckOf(b) : towerTop; }
    if (u.kind === 'peasant') { if (u.floorH) return u.floorH; const b = state.buildings.get(state.map.occ[(u.y | 0) * MAP_W + (u.x | 0)]); return isRoad(b) ? .026 : b?.type === 'pitch' || !b && beside.size && wadeH(u.x, u.y) ? wadeH(u.x, u.y) : b && !(b.type === 'canal' && b.bridge) ? 0 : bridgeHAt(u.x, u.y); } // a workshop floor or jetty, or a bridge and its ramps
    return UNITS[u.kind] && UNITS[u.kind].siege ? 0 : standH(state, u.x, u.y);
  }
  // ---------- campfire ----------
  const fire = new THREE.Group(); fire.visible = false; scene.add(fire);
  const plumes=createFire(scene,duneH,bRecs);
  const pit=hearth();fire.add(pit.mesh);
  const flameMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const flames = [[0xff7a1a, 0.9, 0.17, 0.42], [0xffb030, 0.85, 0.12, 0.34], [0xffe28a, 0.8, 0.07, 0.24]].map(([c, o, r, h]) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7, 1, true), flameMat(c, o)); f.position.y = 0.08 + h / 2; fire.add(f); return f;
  });
  const fireLight = new NearLight(0xff8a36, 2.2, 4.5, 1.6); fireLight.position.y = 0.55; fire.add(fireLight);
  function fireUpdate(cf) {
    if (!cf) { fire.visible = false; return; }
    fire.visible = true; fire.position.set(cf.x + 0.5, duneH(cf.x+.5,cf.y+.5), cf.y + 0.5);
    pit.level(!lowQ&&profile!=='Low'&&camera.position.distanceToSquared(fire.position)<(11*lodScale)**2);
    flames.forEach((f, i) => {
      f.visible=!plumes.active.has('camp');
      const k = 1 + 0.18 * Math.sin(clock * (11 + i * 3.1) + i) + 0.1 * Math.sin(clock * (23 + i * 5.3));
      f.scale.set(1 - 0.08 * Math.sin(clock * 9 + i), k, 1 - 0.08 * Math.cos(clock * 8 + i)); f.position.y = 0.08 + f.geometry.parameters.height * k / 2;
      f.rotation.y = clock * (0.8 + i * 0.5);
    });
    fireLight.intensity = 1.17 + .21 * Math.sin(clock * 13) + .13 * Math.sin(clock * 29);
  }

  // a unit further than lodNear from the eye is drawn with its light body (same pose, about a fifth of the triangles), between lodMid and
  // lodNear with one of about half
  let lodScale = 1, lodNear2 = 16 * 16, lodMid2 = 8 * 8, PROP_LOD_FAR = 30;
  const uPick = (um, f, own, x, y, z) => {
    const lo = um.lo && um.lo[f], c = camera.position, dx = c.x - x, dy = c.y - y, dz = c.z - z, far = (dx * dx + dy * dy + dz * dz) / (lodScale * lodScale);
    if (ultra && um.kind) {
      const I = ultra.units.pick(um.kind, f, own, lo && far > lodNear2 ? 2 : lo && far > lodMid2 ? 1 : 0);
      if (I) return I;
    }
    if (lo && detailMode !== 'max') { if (far > lodNear2) return lo[own]; if (far > lodMid2 && um.middle?.[f]) return midBody(um, f, own); }
    return um[f][own];
  };
  // The body in between, with everything the near one wears. Its batches are made when the first man needs one.
  const midBody = (um, f, own) => {
    const near = um[f][own], two = (um.mids ||= {})[f] ||= [null, null];
    if (!two[own]) { two[own] = new Inst(scene, um.middle[f], near.mat, 16, near.opts); um.made?.add(two[own]); }
    return two[own];
  };
  const eachUnitInst = (cb) => { for (const k in uModel) { const um = uModel[k]; if (um.made) { um.made.forEach(cb); continue; } for (const f of um.n) { cb(um[f][0]); cb(um[f][1]); } if (um.lo) for (const f in um.lo) { cb(um.lo[f][0]); cb(um.lo[f][1]); } if (um.mids) for (const f in um.mids) for (const I of um.mids[f]) if (I) cb(I); } ultra?.units.each(cb); };
  // Both ways set the live values only. What the player chose for High stays stored as it was.
  function adoptQuality(q){
    lowQ=0;slowT=0;upT=0;
    detailMode=q.detailMode;aoMode=q.aoMode;gradeOn=q.gradeOn;aa=q.aa;lightPass=q.lightPass;shadowMode=q.shadowMode;
    profile=q.profile;quality=q.quality;
    applyDetail();applyShadows(shadowMode!=='off');applyBudget();
    resMode=q.resMode;steady.reset();Object.assign(dyn,{hold:0,ceilT:0,probe:null,lastUp:-99,time:0});setRatio(fullRatio());
  }
  // Between the modes the last picture stays up while the new surfaces are made ready behind it (src/ultra/pace.js).
  let pacer,curtain=null;
  function drawCurtain(){
    if(pacer===undefined)pacer=createPacer(renderer,scene,camera);
    if(!pacer||curtain)return null;
    return new Promise(done=>{curtain={ask:done,calm:0,since:0,lift:null};setTimeout(done,250);});       // no frame is drawn: go on without
  }
  function paceFrame(takingPhoto){
    if(!pacer?.on&&!curtain)return;
    pacer.frame(takingPhoto,!!curtain?.lift);
    if(!curtain&&!kept){pacer.stop();return;}                              // High draws as it always has
    if(!curtain||curtain.ask||takingPhoto)return;
    curtain.since||=performance.now();
    curtain.calm=pacer.missing||pacer.waiting>40?0:curtain.calm+1;        // no hole in the view; the last few show their High surface
    const t=performance.now()-curtain.since;
    if(t>400&&curtain.calm>3||t>6000){curtain.lift?.();curtain=null;if(!ultra)pacer.stop();}
  }
  function paceShot(){if(curtain?.ask){try{curtain.lift=holdPicture(renderer.domElement);}catch{/* the picture may blink instead */}const go=curtain.ask;curtain.ask=null;go();}}
  const allGroves=()=>[...Object.values(flora||{}),grovePalm,cypresses,civic.greenery].filter(g=>g instanceof GroveBatch);
  const growth=createGrowth({scene,terrain,groves:allGroves});
  const wantGrowth=()=>growth.want(kept||lowQ||!flora?null:GROWTH[profile]||null);
  async function enterUltra(next){
    await initialModels;
    const {createUltra}=await again(()=>import('./ultra/index.js'));
    await drawCurtain();pacer?.start();
    const same=ultra&&['vegetation','effects'].every(k=>tuned[k]===next[k]);  // the rest are dials of the renderer
    if(ultra&&!same){post.setLook(null);ultra.stop();ultra=null;}
    kept||={profile,quality,resMode,shadowMode,aoMode,gradeOn,detailMode,aa,lightPass};wantGrowth();
    const shade=tuned?.shadows;tuned=next;
    const q=ultraQuality(next);
    adoptQuality({profile:'Ultra',quality:q,resMode:q.resolution,shadowMode:q.shadows,aoMode:q.ao,gradeOn:true,detailMode:'auto',aa:'Auto',lightPass:'Auto'});
    // without shadows the fine ones traced over the picture go too
    const finish=()=>post.setLook(next.shadows==='off'?{...ultra.look,contact:null}:ultra.look);
    if(same){if(shade!==next.shadows)finish();return;}
    ultra=createUltra({THREE,scene,camera,renderer,Inst,poses,terrain,model:unitModel,loadTexture:loadCompressed,repaint,sun:()=>sun,
      groves:allGroves,
      props:()=>Object.entries(flora||{}).filter(([,I])=>I instanceof ChunkInst),plumes,vfx,ground:duneH,sky:()=>skyLight},next);
    finish();
  }
  function leaveUltra(){
    if(!kept)return;
    const q=kept;kept=null;tuned=null;
    post.setLook(null);ultra?.stop();ultra=null;
    adoptQuality(q);
  }
  // One near-photographic picture of the view (src/darkroom.js), over some minutes. onStep(done, of) is called as it grows. Resolves with
  // a PNG, or null when it was given up. While it is made the screen shows it and nothing else is drawn.
  // job.stop keeps what there is, job.drop gives it up.
  async function develop(state,size,job,onStep=()=>{}){
    if(!eye||developing||photo.pending||trial||bench)throw new Error('The camera is busy');
    developing=job;
    const was={profile,quality,resMode,shadowMode,aoMode,gradeOn,detailMode,aa,lightPass},[width,height]=size,ambient={};
    const drawn=()=>new Promise(go=>{requestAnimationFrame(go);setTimeout(go,250);}),lamps=lowQ; // goes on, slower, behind another tab
    let room=null,air=null,out=null;
    const base=new THREE.Vector3(),turned=new THREE.Vector3(),tone=new THREE.Color(),lower=new THREE.Color(),sh=new THREE.Vector3();
    try{
      const {createDarkroom}=await again(()=>import('./darkroom.js'));
      await photo.gather();
      if(job.drop)return null;
      const look=profile==='Low'||profile==='Medium'||profile==='Auto'?'High':profile;
      adoptQuality({...was,profile:look,quality:{...PROFILES[look],lod:2,shadowSize:4096,mirror:2048,reflectTo:90},detailMode:'auto',shadowMode:'on',aoMode:'Off'});
      // The finer models and plants arrive over some frames.
      const until=performance.now()+12000,least=performance.now()+1500;
      for(let calm=0;performance.now()<until&&(calm<8||performance.now()<least);){
        await drawn();if(job.drop)return null;
        renderer.setDrawingBufferSize(width,height,1);renderFrame(state,0,0,0,true);
        calm=[...bRecs.values()].every(q=>q.real||LINEAR[q.b.type])&&!(growth.wanted&&!growth.on)?calm+1:0;
      }
      renderer.setDrawingBufferSize(vw,vh,pixelRatio);
      base.subVectors(sun.position,sun.target.position);const far=base.length(),globe=atmosphere.globe;
      Object.assign(ambient,{sky:skyLight.intensity,globe:globe.intensity,near:bounceDials.near.value,probes:irradiancePower.value});
      const bright=(r,g,b)=>r*.2126+g*.7152+b*.0722,overhead=globe.sh.getIrradianceAt(turned.set(0,1,0),sh).toArray(),above=bright(...overhead)*ambient.globe;
      const c=sun.color,h=skyLight.color,day=daylightOf(bright(c.r,c.g,c.b)*sun.intensity*base.y/far,above+bright(h.r,h.g,h.b)*ambient.sky,base.y/far),fair=day.sky/Math.max(1e-4,above);
      const mood=name=>{
        const on=name==='view'?0:1;
        skyLight.intensity=ambient.sky*on;globe.intensity=ambient.globe*on;bounceDials.near.value=on;irradiancePower.value=ambient.probes*on;dull.value=on?0:.8;
        air?.();air=on?clearAir():null;
      };
      room=createDarkroom({renderer,scene,camera,layer:job.layer});
      room.begin({width,height,focus:{x:cam.x,y:cam.y,dist:cam.dist},optics:{...optics,...eye.optics},grade:ultra?.look.grade||grade,shine:ultra?.look.glow?.strength,gain:day.gain,mood,
        sun(i,sunward){sun.position.fromArray(sunward(base.toArray(),i)).multiplyScalar(far).add(sun.target.position);sun.shadow.needsUpdate=true;},
        sky(d,to){
          globe.sh.getAt(d,sh);to.set(Math.max(0,sh.x),Math.max(0,sh.y),Math.max(0,sh.z)).multiplyScalar(ambient.globe*fair);
        },
        ground(to){                                                       // sand in the sun, for what lies beyond the part of the town that is looked at
          const s=sun.intensity*base.y/far/Math.PI;tone.copy(sun.color).multiplyScalar(s);lower.setRGB(...overhead).multiplyScalar(ambient.globe*fair/Math.PI);
          to.set((tone.r+lower.r)*.55,(tone.g+lower.g)*.39,(tone.b+lower.b)*.23);
        }});
      // Until every surface has its shader for this, objects are missing or the page stands still: draw once and wait for the card.
      mood('town');room.warm();await trials.done();
      await room.measure();
      let shown=0;
      while(!room.complete&&!job.stop&&!job.drop){
        await drawn();
        room.step();
        const now=performance.now();
        if(now-shown>900||room.done<4||room.complete){room.show();shown=now;}
        await trials.done();
        onStep(room.done,SAMPLES);
      }
      if(job.drop||!gpuReady||!room.done)return null;
      await drawn();
      renderer.setDrawingBufferSize(width,height,1);
      room.show();
      out=await new Promise(go=>renderer.domElement.toBlob(go,'image/png'));
      if(!out)throw new Error('The image could not be encoded.');
      return out;
    }finally{
      air?.();dull.value=0;if('sky' in ambient){skyLight.intensity=ambient.sky;atmosphere.globe.intensity=ambient.globe;bounceDials.near.value=ambient.near;irradiancePower.value=ambient.probes;}
      room?.dispose();developing=null;afterwards=true;adoptQuality(was);afterwards=false;lowQ=lamps;if(lowQ)applyShadows(false);
      renderer.setDrawingBufferSize(vw,vh,pixelRatio);
    }
  }
  // Lends the picture to src/best-settings.js: any look at a fixed sharpness, nothing stored, and afterwards all as it was.
  const trials={
    async begin(){
      await ultraWork.catch(()=>{});await gpuInit;await initialModels;
      const was={ultra:tuned};
      if(kept)leaveUltra();
      trial={ratio:pixelRatio,was:Object.assign(was,{profile,quality,resMode,shadowMode,aoMode,gradeOn,detailMode,aa,lightPass})};
    },
    async set(look,ratio){
      trial.ratio=ratio;trial.least=Infinity;
      if(look.options){await enterUltra({...look.options,scale:'native'});return;}
      if(kept){await drawCurtain();leaveUltra();}
      const q=PROFILES[look.profile];
      adoptQuality({profile:look.profile,quality:q,resMode:'native',shadowMode:q.shadows,aoMode:q.ao,gradeOn:q.grade,detailMode:'auto',aa:'Auto',lightPass:'Auto'});
    },
    draw(state){
      renderer._nodes.nodeFrame.update();                                  // or the passes of a second frame between two refreshes are skipped
      state.events.length=0;frame(state,1/60,1/60);
    },
    // When the graphics card is through with what it was given
    done(){
      const b=renderer.backend;
      if(b.isWebGPUBackend)return b.device.queue.onSubmittedWorkDone();
      const gl=b.gl,mark=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
      return new Promise(go=>{
        const bell=new MessageChannel();
        bell.port1.onmessage=()=>{
          if(mark&&!gl.isContextLost()&&gl.clientWaitSync(mark,0,0)===gl.TIMEOUT_EXPIRED)return bell.port2.postMessage(0);
          gl.deleteSync(mark);bell.port1.close();go();
        };
        bell.port2.postMessage(0);
      });
    },
    get settled(){
      if(curtain)return false;
      for(const r of bRecs.values())if(!r.real&&!LINEAR[r.b.type])return false;
      // Something may wait for ever, where a surface cannot be made on this card: enough that no more of them arrive.
      const wait=pacer?.on?pacer.waiting:0,now=performance.now();
      if(!(wait>=trial.least)){trial.least=wait;trial.since=now;}
      return wait<=2||now-trial.since>2500;
    },
    async end(){
      if(!trial)return;
      const {was}=trial;
      if(kept)leaveUltra();
      trial=null;adoptQuality(was);
      if(was.ultra)try{await enterUltra(was.ultra);}catch(e){console.warn('[Oasis Keep] Ultra Fidelity did not come back.',e);leaveUltra();}
    },
  };
  const _uBegin = (I) => I.begin(), _uEnd = (I) => { I.end(); I.mesh.visible = I.n > 0; };
  const poses = createPosePool(scene, Inst), key = {}, motion = {}, life1 = {}, workplace = {}, riderKey = {}, crewKey = {};
  const fallen = [], fall = {}, fallenKey = {}, knocked = new Map(); // knocked: whom a charge hit, how hard and from where
  const regalia=crests(scene,Inst),ranks=insignia(scene,Inst),banners=standards(scene);
  const wagons=goodsWagons(scene,Inst,{scale:US,ground:(x,z)=>standH(stateSeen,x,z)||duneH(x,z),goods(res,x,y,z,yaw,size){
    const b=goodsBatch(carryP,res,x,y,z);
    if(b)b.put(b.next(),x,y-(b.geom.boundingBox?.min.y||0)*size,z,yaw,size,size,size);
  }});
  const holes=burrows({scene,drawKey,uModel,size:US,fx:()=>FX,sand:()=>terrain.duneMat,ground:(x,z)=>duneH(x,z)});
  const LOGS=1,logPile={}; // the stockpile's own logs, under a name of their own
  const herds=camels({scene,drawKey,uModel,size:1.24,ground:(x,z)=>standH(stateSeen,x,z)||duneH(x,z),goods(res,x,y,z,yaw,size){
    const b=goodsBatch(carryP,res,x,y,z);
    if(b)b.put(b.next(),x,y-(b.geom.boundingBox?.min.y||0)*size,z,yaw,size,size,size);
    else{const i=carry.next(),c=_rc[res]||_rc.wood;carry.put(i,x,y+.05,z,yaw,size,size,size);carry.color(i,c.r,c.g,c.b);}
  },logs(x,z,n,turn){ // felled wood on the ground, ten to a layer
    const item=getStored('wood');if(!item)return;const b=goodsBatch(carryP,'logs',x,.1,z,false,logPile.item===item?logPile:Object.assign(logPile,item,{item,key:'logs'}));
    const rows=Math.max(1,Math.min(6,Math.round(n/10))),low=b.geom.boundingBox?.min.y||0;
    for(let i=0;i<rows;i++){const px=x+Math.sin(i*7.1+turn)*.012,pz=z+Math.cos(i*5.3+turn)*.012;b.put(b.next(),px,duneH(x,z)-low*LOGS+i*RISE.wood*LOGS-.006,pz,turn+(i%2)*Math.PI/2+Math.sin(i*3.7+turn)*.09,LOGS,LOGS,LOGS);}
  },load(res,x,y,z,dir,size,pitch,ahead,up,aside,lean,turn,wide,high){ // in a pannier: goes with the camel's body, uphill and from side to side
    const item=wantLoads()?.[res],b=item&&goodsBatch(carryP,res,x,y,z,false,item);
    if(!b)return;
    const i=b.next(),M=b.M,o=i*16;
    b.put(i,x,y,z,-dir,size,size,size);incline(M,i,pitch);
    for(let k=o;k<o+3;k++)M[k+12]+=M[k]*ahead+M[k+4]*up+M[k+8]*aside;
    incline(M,i,0,lean);
    const c=Math.cos(turn)*wide,s=Math.sin(turn)*wide;
    for(let k=o;k<o+3;k++){const f=M[k],e=M[k+8];M[k]=f*c-e*s;M[k+4]*=high;M[k+8]=f*s+e*c;}
  }});
  const helmet=new THREE.Matrix4();
  function drawKey(um, k, own, x, h, z, dir, scale, twist = 0, knee = 0, lean = 0, roll = 0, level = 0, sway = 0, regiment = null, plant = 0, burden = null) {
    const a = uPick(um, um[k.from] ? k.from : 'idle', own, x, h, z);
    const b = k.mix > 0 && um[k.to] ? uPick(um, k.to, own, x, h, z) : a;
    const [instance, i] = poses.submit(a, b, k.mix, twist, plant || knee, sway);
    instance.put(i, x, h, z, -dir, scale, scale, scale);
    incline(instance.M, i, lean, roll);
    if(regiment && detailMode!=='max' && cam.dist>24*lodScale)regiment=null;
    if (!level && !regiment && !burden) return;
    const ref=um.idle[own].geom, deform=instance!==a;
    const ca=crown(um[k.from]?.[own].geom||ref,ref);
    const cb=deform && k.mix && um[k.to] ? crown(um[k.to][own].geom,ref) : ca;
    headMatrix(helmet,instance.M,i,ca,cb,deform?k.mix:0,deform?twist:0,deform?knee:0,deform?sway:0);
    // The load stays level even as the porter turns and nods. Follow the
    // animated crown, including stride, lean, idle breathing and fallback poses.
    if(burden)burden.setFromMatrixPosition(helmet);
    const hat=regiment?regalia.put(regiment,helmet,ref):null;
    if(level)ranks.put(level,own,helmet,ref,hat,.05*Math.sin(clock*2.6+x*1.7+z));
  }
  function rememberFall(e) {
    const def = UNITS[e.kind];
    if (!def || def.siege) return;
    const rec = uRecs.get(e.id);
    const few = lowQ || profile === 'Low', hit = e.hitDir ?? e.dir ?? 0;
    if (fallen.length >= (few ? 72 : 150)) fallen.shift();
    const blow = knocked.get(e.id), fling = e.type === 'surrender' || def.big ? 0 : blow && clock - blow.at < .5 ? blow.k : .5;
    fallen.push({ vx: -Math.cos(blow?.dir ?? hit) * fling, vy: -Math.sin(blow?.dir ?? hit) * fling, toss: fling > 1 ? fling : 0, ttl: e.type === 'surrender' ? 3.2 : few ? 14 : 40, x: rec?.x ?? e.x, y: rec?.y ?? e.y, height: rec?.h, kind: e.kind,
      dir: rec?.poseDir ?? rec?.dir ?? e.dir ?? 0, owner: e.owner, at: clock, mounted: !!def.mounted, regiment:rec?.regiment,
      pose: rec?.f || 'idle', hit, spin: (e.id & 1 ? 1 : -1), surrender: e.type === 'surrender' });
  }
  function drawFallen(state) {
    let count = 0;
    for (const f of fallen) {
      const age = clock - f.at, ttl = f.ttl;
      if (age >= ttl) continue;
      fallen[count++] = f;
      const um = lookOf(state, f.kind, f.owner) || uModel[f.kind]; if (!um) continue;
      const own = state.team[f.owner] === state.team[PLAYER] ? 0 : 1;
      // the blow carries him: he slides to a stop within half a second, thrown by a charge through the air
      const slid = 1 - Math.exp(-6 * age), x = f.x + f.vx * slid / 2.4, z = f.y + f.vy * slid / 2.4;
      const ground = standH(state, x, z) || duneH(x, z);
      fallPose(fall, age, f.mounted, f.surrender, um.bulk);
      const h = Math.max(ground, (f.height ?? ground) - 4.9 * age * age) + fall.lift + (f.toss ? Math.max(0, f.toss * 1.1 * age - 3.4 * age * age) : 0);
      const fade = Math.min(1, (ttl - age) / 1.2);
      still(fallenKey, f.pose);
      fallenKey.to = 'idle'; fallenKey.mix = Math.min(1, age / .46);
      if (fallenKey.mix === 1) still(fallenKey);
      const side = Math.sin(f.hit - f.dir), back = Math.cos(f.hit - f.dir);
      const worm = UNITS[f.kind].worm; // it goes slack, and the sand takes it
      const roll = worm ? 0 : f.mounted ? f.spin : -side + .1 * f.spin;
      const pitch = f.mounted ? 0 : back * fall.angle;
      drawKey(um, fallenKey, own, x, h - (1 - fade) * .5 - (worm ? .012 * age + fall.lift : 0), z, f.dir, US, worm ? 0 : fall.twist * f.spin,
        f.mounted ? 0 : fall.knee, pitch, fall.angle * roll,0,0,f.regiment);
      shadowBlobs.put(shadowBlobs.next(), x, ground + .005, z, -f.dir, 1.9 * fade, 1, fade);
    }
    fallen.length = count;
  }
  // unit id -> [x, z, dir] for every man garrisoning a keep of the second level or an Ark Citadel, filling the posts of its model (SPECS) in id order
  const _keepMen = new Map(), _postOf = new Map();
  function wallPosts(state) {
    _postOf.clear(); _keepMen.clear();
    for (const u of state.units.values()) { if (!u.tw) continue; const b = state.buildings.get(u.tw); if (b && b.type === 'keep' && postsOf(b)) { let l = _keepMen.get(b); if (!l) _keepMen.set(b, l = []); l.push(u.id); } }
    for (const [b, ids] of _keepMen) {
      ids.sort((p, q) => p - q);
      const a = (b.rot || 0) * Math.PI / 2, c = Math.cos(a), v = Math.sin(a), cx = b.x + b.w / 2, cz = b.y + b.h / 2, posts = postsOf(b), n = posts.length;
      ids.forEach((id, i) => {
        const [u, z0, d] = posts[i % n], k = 1 - 0.06 * Math.floor(i / n); // a second rank a step further in
        _postOf.set(id, [cx + (u * c + z0 * v) * k, cz + (z0 * c - u * v) * k, d - a]);
      });
    }
    return _postOf;
  }
  let houses=null,housesWork=null; // the rooms one walks into in the first person
  let unseen=0,cutterView=null; // the man the player looks out of is not drawn
  function syncUnits(state, dt, fraction, animationTime) {
    vegetation.begin(cam,animationTime,lowQ||profile==='Low');
    for (const k in uInst) { uInst[k][0].begin(); uInst[k][1].begin(); }
    earshot.begin(); drumsOn.length = 0; for (const id of selUnits) { const d = state.units.get(id); if (d?.drumming) drumsOn.push(d); }
    airLooks(); eachUnitInst(_uBegin); poses.begin(); pail.begin(); spades.begin(state,clock,cam); ranks.begin();wagons.begin();regalia.begin(); tryOn();
    carry.begin(); for (const k in carryP) carryP[k].begin(); rings.begin(); wormRings.begin(); bars.begin(); discs.begin(); shadowBlobs.begin(); frameNo++;
    life.begin(state,animationTime,clock,camera,bRecs,atmosphere.hour.day,lowQ,lodScale);
    // the garrison of an upper keep: each man at a post along the wall-walk (in order of joining: the front walls first),
    // facing out over the parapet unless he is shooting
    const postOf = wallPosts(state);
    for (const u of state.units.values()) {
      let r = uRecs.get(u.id);
      if (!r) { r = { x: u.x, y: u.y, h: unitH(state, u), phase: (u.id * 0.618) % 1 * 6.283, stamp: 0 }; uRecs.set(u.id, r); if (UNITS[u.kind].siege) yards.launch(state, u, r); }
      if (u.id === unseen) { r.x = u.x; r.y = u.y; r.h = unitH(state, u); r.stamp = frameNo; continue; }
      // at his bench he stands where the model has it, not only where the path ended; and he walks round the campfire
      const settled = u.kind === 'peasant' && u.anim === 'work' && u.job && stance(state.buildings.get(u.job), workplace, u);
      const round = !settled && u.kind === 'peasant' && state.campfire && skirt(u, state.campfire, workplace), def = UNITS[u.kind];
      const building = u.sjAt && yards.place(state, u, workplace), spot = settled || round || building ? workplace : u; // at the engine in the yard; the finished one rolls out of its lane
      const under = (building || r.rolls) && walkAside(r, spot.x - u.x, spot.y - u.y, dt, def.speed * (building ? 1 : .8));
      if (!under) { r.rolls = false; stepAside(r, spot.x - u.x, spot.y - u.y, dt, round ? 14 : 6); }
      const post = postOf && u.tw ? postOf.get(u.id) : null;
      const digs = SPADES[u.kind] && u.anim === 'work' ? digFacing(state, u) : null;
      const wantDir = digs !== null ? digs : under ? r.aim : post && u.anim !== 'attack' ? post[2] : spot.dir;
      swingTo(r, wantDir, dt, def.siege ? 4 : def.big ? 6 : def.mounted ? 9 : u.anim === 'attack' ? 19 : 13, def.siege ? 3.5 : def.mounted ? 7 : 14);
      const packedLook = UNITS[u.kind].pack && (u.packT > 0 ? u.packTo === false : !!u.packed); // unpacking still shows the wagon, packing still the engine
      const own = state.team && state.team[u.owner] === state.team[PLAYER] ? 0 : 1, um = (packedLook && uModel[u.kind + '@packed']) || (u.lt && uModel[u.kind + '@torch']) || lookOf(state, u.kind, u.owner) || uModel[u.kind];
      const distance = follow(r, u.x + r.ox, u.y + r.oy, state.time, fraction, dt), pushing = def.siege && uModel.engineer?.gaits?.push;
      const cart = u.cart && um?.sets.push;
      const carrying = !cart && u.carrying && um?.sets.carry && !declined('anims', u.kind + '.carry');
      const gait = pushing || um?.gaits?.[cart ? 'push' : carrying ? 'carry' : 'walk'] || (def.siege ? .9 : def.mounted ? 1.68 : 1.12); // ground covered by two steps (gait.js)
      r.stride = ((r.stride ?? r.phase / 6.283) + distance / gait) % 1;
      const support=unitH0(state,u);
      const targetH=Math.abs(support)>.001?support:duneH(r.x,r.y);
      r.h += (targetH - r.h) * Math.min(1, dt * 8); r.stamp = frameNo;
      let px = r.x, pz = r.y, py = r.h, sy = 1;
      if (u.tw) { const wb = state.buildings.get(u.tw); if (wb && (wb.type === 'watchtower' || wb.type === 'bastion' || wb.type === 'keep')) { const cx = wb.x + wb.w / 2, cz = wb.y + wb.h / 2, k = wb.type === 'bastion' ? 0.68 : wb.type === 'keep' ? (wb.ark ? 0.7 : 0.55) : 0.5; if (post) { px = post[0]; pz = post[1]; } else { px = cx + (px - cx) * k; pz = cz + (pz - cz) * k; } } } // the balcony is narrower than the 2x2 plot
      const an = visibleAct(r, under ? 'walk' : u.anim, distance, animationTime, def.speed, def.ranged || state.time - (u.didT ?? -9) < .35 || (u.cd || 0) < .12);
      const cd = hitStop(u,def,state.time+fraction,Math.max(0,(u.cd||0)-fraction));
      if(an==='walk' && animationTime>0 && !u.tw)vegetation.disturb(px,pz,r.dir,def.mounted||def.siege);
      // The horse's forefeet land before mid-stride. The other mounts pace
      // in even pairs. Use the same contacts for sound, dust and tracks.
      const second=u.kind==='horsearcher'?GAITS.horse.beat.LF:.5;
      const foot=r.stride>=second?1:0;
      const walking=an==='walk'&&animationTime>0&&distance>.0001;
      const canPrint=walking&&!u.tw&&!u.wl&&!u.floorH&&Math.abs(support)<=.001&&cam.dist<24;
      if(walking&&def.siege)wheels.roll(state,r,packedLook?'trebuchet@packed':u.kind,distance,px,py,pz);
      if (!def.siege&&walking&&r.wakeStride!==undefined&&r.wakeStride!==foot) {
        if(py<.08)terrain.water.splash(px,pz,def.mounted?.045:.023);
        if(!def.worm)audio?.footstep(state,px,py,pz,def.mounted&&u.kind);
        if(!u.tw&&!u.wl&&!u.floorH&&support<=.03&&(def.mounted||cam.dist<20))FX.footfall(surface(state,px,pz,weatherFx()),px,pz,r.dir,def.big?2:def.mounted?1:0,def.speed);
        if(canPrint&&!def.worm){
          const overshoot=(r.stride-second*foot)*gait;
          tracks.contact(state,px-overshoot*Math.cos(r.dir),pz-overshoot*Math.sin(r.dir),r.dir,foot,
            u.kind==='warelephant'?'elephant':def.mounted?'hoof':'boot');
        }
      }
      if(def.worm&&canPrint)holes.furrow(tracks,state,r,px,pz,distance);
      r.wakeStride=foot;
      combatMotion(motion, u, def, state.time + fraction, cd);
      px += Math.cos(r.dir) * motion.forward; pz += Math.sin(r.dir) * motion.forward;
      const near=detailMode==='max' || cam.dist<26*lodScale;
      const vehicle=def.mounted||def.siege;
      const graded=!u.tw && !u.wl && !u.floorH && Math.abs(support)<=.001 &&
        targetH>0 && Math.abs(r.h-targetH)<.22;
      const spin=def.whirl && um?.attackT && an==='attack' && !declined('anims',u.kind+'.attack');
      let poseDir=spin?r.dir-whirlAngle(Math.max(0,def.cd-cd),um.attackT):r.dir;
      let pitch=0,roll=0,plant=0;
      if(graded)py=r.h=duneH(px,pz);
      if(near && graded){
        groundFrame(footing,duneH,px,pz,poseDir,def.siege?.58:def.worm?1.7:def.mounted?.37:.18);
        if(vehicle){
          wheelAngles(footing,footing.along,footing.across);
          pitch=footing.pitch;roll=footing.roll;
        }else plant=footCode(footing.along,footing.across,motion.lean);
      }else if(near && !vehicle && motion.lean)plant=footCode(0,0,motion.lean);
      if(um?.gear){
        const kind=um.gear.kind;
        if(walking)r.spin=((r.spin||0)-distance/(US*wheelRadius))%(2*Math.PI);
        const dock=u.docked?1:u.dockW?1-(u.dockAt-state.time-fraction)/.9:0;
        const cycle=reloadOf(state,u.owner,def.cd);
        let since=an==='attack'?cycle-cd:-1;
        if(def.ranged&&u.lastLaunch!=null)since=state.time+fraction-u.lastLaunch;
        if(declined('anims',u.kind+'.attack'))since=-1;
        machines.put(um.gear,r,own,px,py,pz,r.dir,US,pitch,roll,since,cycle,r.spin,dock,
          def.ranged?loadedRound(state,u,since):null,engineLook(state,u.owner));
        drawOperators(kind,u.crew??SIEGE_CREW[u.kind],own,px,py,pz,r.dir,US,pitch,roll,since,cycle,
          r.stride,an==='walk',near&&graded,canPrint?distance:0,gait);
      }else if (um) {
        still(key);
        const out=def.worm&&holes.rising(u.id,clock,px,pz); // it is still coming out of its hole
        if(out){px=out.x;pz=out.z;py=duneH(px,pz);poseDir=out.dir;pitch=roll=0;}
        const lead = def.siege ? 0 : fadeLead(r, cart && an !== 'work' ? 'push' : carrying && an === 'walk' ? 'carry' : an, clock, cam.dist < 34 * lodScale ? an === 'attack' ? .12 : .15 : 0);
        if (out) samplePose(key, um.sets.rise, out.at * (um.sets.rise.length - 1), false);
        else if (um.sync === 'dock' && u.docked) {
          if (r.dockT == null) r.dockT = clock;
          samplePose(key, um.attack, (clock - r.dockT) / .9 * (um.attack.length - 1), false);
        } else if (an === 'walk') {
          r.dockT = null;
          const set = cart || (carrying ? um.sets.carry : um.walk);
          if (lead) leadWalk(r, key, set, r.stride, def.speed / gait * set.length);
          else samplePose(key, set, r.stride * set.length);
        } else if (cart && an === 'idle') still(key, cart[0]); // waiting with his hands on the bar
        else if (an === 'attack' && !declined('anims', u.kind + '.attack')) {
          if (um.sync) enginePose(key, um.sync, um.attack, reloadOf(state, u.owner, def.cd) - cd, reloadOf(state, u.owner, def.cd));
          else {
            const pace = paceOf(state, u, def), duration = um.attackT || pace;
            const remaining = um.attackT ? duration - ((pace - cd) % duration) : cd;
            strikePose(key, u.kind, um.attack, Math.max(0, remaining - lead), duration);
            through(key, um.between);
          }
        } else if (an === 'work') {
          const job = u.job && state.buildings.get(u.job), js = u.aid ? JOB_ANIM.woodcutter : job && JOB_ANIM[job.type];
          if (job?.camels) poseDir = herds.leads(job, state.time + fraction * .05) ?? poseDir;
          if (def.drum) samplePose(key, um.work, (state.time + fraction) / (DRUM.beat * 4) * um.work.length); // in time with every other drum, and with its sound
          const spade = js || !um.work ? -1 : spades.turn(u, r, um.work.length, px, py, pz, poseDir, US * um.height); // a digger's own pace, and his sand
          if (spade >= 0) samplePose(key, um.work, spade);
          const set = def.drum || spade >= 0 ? null : js ? !declined('anims', u.kind + '.' + js[0]) && ((js[2] && um.sets[js[0] + '@' + js[2]]) || um.sets[js[0]]) : um.work;
          if (set) samplePose(key, set, (clock / (js ? js[1] : def.worm ? 3.4 : 1.2) + r.phase * .13) * set.length);
        } else if (an === 'fill' && um.sets.dip) samplePose(key, um.sets.dip, .5 + .5 * Math.sin((u.t + fraction) * 7.5) + .5, false); // hauls the bucket up, hand over hand
        else if (an === 'throw' && um.sets.heave) samplePose(key, um.sets.heave, heaveAt(u.t + fraction), false);
        else if ((um.mount || def.worm) && an === 'idle') {
          const rest = um.sets.rest || um.attack;
          samplePose(key, rest, (clock / (def.worm ? 9 : 4) + r.phase * .13) * rest.length);
        } else if (an === 'idle' && u.cohesion && (def.shield && u.form === 'shield' || def.brace && u.form === 'pike')) {
          if (um.sets.guard) still(key, um.sets.guard[0]); // his own shield-wall stance
          else still(key, um.attack[def.shield ? 0 : u.kind === 'halberdier' ? 3 : 1]);
        }
        // A shield faces its assailant. A parrying fighter brings the blade
        // up and meets the blow before completing the rest of the swing.
        if (out) r.fade = 0; else fadeKeys(r, key, clock);
        if (motion.guard && !r.fade && (def.shield || def.brace) && um.attack.length > 1) {
          if (key.mix > .5) key.from = key.to;
          key.to = um.sets.guard?.[0] || um.attack[u.reaction === 'block' ? 0 : 1]; key.mix = motion.guard;
        }
        const rank = rankOf(u), wv = um.nv > 1 ? (rank ? (rank === 1 ? 2 : 0) : u.id % um.nv) : 0;
        if (wv) for (const field of ['from', 'to']) {
          const variant = key[field] + '~' + wv;
          if (um[variant]) key[field] = variant;
        }
        const f = key.mix > .5 && !um.mount ? key.to : key.from;
        life1.sway = life1.twist = 0;
        if (near && an === 'idle' && !def.siege && !def.mounted) idleLife(life1, clock, r.phase);
        if (def.mounted && !def.big) roll -= Math.max(-.11, Math.min(.11, (r.turn || 0) * .02 * Math.min(1, (r.v || 0) / 2))); // lean into the bend
        drawKey(um, key, own, px, py, pz, poseDir, US, motion.twist + life1.twist, 0, motion.lean+pitch, roll, def.big || def.siege ? 0 : rank, life1.sway + motion.sway / US,u.regiment,plant,u.carrying&&!cart?loadPoint:null);
        r.regiment=u.regiment;
        if (u.pail && u.st === 'douse' && u.step !== 'fill') pail.put(um.palms, key, px, py, pz, poseDir, US, um.height, u.pail === 2, an === 'throw' ? heaveAt(u.t + fraction) : -1);
        if (def.siege) drawCrew(u, r, px, py, pz, own, an,near && graded);
        if (u.kind === 'archer') nockFire.held(um, key, unitModel, px, py, pz, poseDir, US, motion.lean + pitch, roll, motion.twist + life1.twist, life1.sway + motion.sway / US, u.id);
        r.f = f; r.poseDir=poseDir;
        if (um.rider) { // the rider sits on the saddle and shoots / swings from it
          const rd = um.rider, sx = um.mount.seatX * US;
          if (an === 'attack') strikePose(riderKey, u.kind, rd.attack, cd, def.cd);
          else still(riderKey);
          const bob = an === 'walk' ? Math.abs(Math.sin(r.stride * Math.PI * 2)) * .03 : 0;
          const snap = (um.snap?.[f] || 0) * (1 - key.mix) + (um.snap?.[key.to] || 0) * key.mix;
          seatAt(seat,sx,(um.mount.seat+bob+snap)*US,0,px,py,pz,r.dir,pitch,roll);
          drawKey(rd,riderKey,own,seat.x,seat.y,seat.z,r.dir,US,0,0,pitch*.45,roll*.45);
        }
        if (u.howdah && uModel.archer) { // archers in the war elephant's howdah: stand on its floor, turn and loose at their target
          const am = lookOf(state, 'archer', u.owner) || uModel.archer, snap = (um.snap && um.snap[f]) || 0, k = US * 0.62; // a head under the dome
          const riders = state.mil.howdah?.[u.id]?.riders;
          // the seats of the two frames being blended, placed with the elephant's own heading, slope and lean (drawKey above)
          const deck = um.howdah, from = (deck?.[f] || deck?.idle)?.seats, to = deck?.[key.to]?.seats || from, mix = key.mix || 0;
          const lean = motion.lean + pitch + (deck ? (deck[f] || deck.idle).tilt * (1 - mix) + (deck[key.to] || deck[f] || deck.idle).tilt * mix : 0);
          for (let j = 0; j < Math.min(HOWDAH_SEATS.length, u.howdah); j++) {
            let ox, oy, oz;
            if (from) { const o = j * 3; ox = from[o] + (to[o] - from[o]) * mix; oy = from[o + 1] + (to[o + 1] - from[o + 1]) * mix; oz = from[o + 2] + (to[o + 2] - from[o + 2]) * mix; oy += (um.snap?.[f] || 0) * (1 - mix) + (um.snap?.[key.to] || 0) * mix; }
            else { [ox, oz] = HOWDAH_SEATS[j]; oy = HOWDAH_Y + snap; }
            seatAt(seat,ox*US,oy*US,oz*US,px,py,pz,poseDir,motion.lean+pitch,roll);
            const rider = riders?.[j], shooting = rider && state.time - (rider.shotAt ?? -9) < UNITS.archer.cd;
            const aim = shooting ? rider.aim : r.dir;
            if (shooting) strikePose(riderKey, 'archer', am.attack, rider.cd - fraction, UNITS.archer.cd);
            else still(riderKey);
            // tilt each archer with the floor: the elephant's pitch and roll, turned into the archer's own facing
            const turn = aim - poseDir, c = Math.cos(turn), sn = Math.sin(turn);
            drawKey(am,riderKey,own,seat.x,seat.y,seat.z,aim,k,0,0,lean*c-roll*sn,lean*sn+roll*c);
            nockFire.held(am, riderKey, unitModel, seat.x, seat.y, seat.z, aim, k, lean*c-roll*sn, lean*sn+roll*c, 0, 0, u.id*5+j);
          }
        }
      } else {
        wantUnit(u.kind);
        const inst = (uInst[u.kind] || uInst.peasant)[own];
        if (an === 'walk') py += Math.abs(Math.sin(clock * 9 + r.phase)) * (BIG[u.kind] ? 0.015 : 0.05);
        else if (an === 'work') sy = 0.9 + 0.1 * Math.abs(Math.sin(clock * 6 + r.phase));
        inst.put(inst.next(), px, py, pz, -r.dir, US, US * sy, US);
      }
      if (an==='work' && u.job && state.buildings.get(u.job)?.type==='blacksmith') life.smith(px,py,pz,r.dir,r,animationTime>0?audio:null);
      if(cart){
        const w=state.buildings.get(u.job);
        const load=u.carrying&&w?wagonFill(w,u.carrying,u.load):0;
        const wagon=wagons.put(u.job,own,px+Math.cos(r.dir)*wagons.ahead,pz+Math.sin(r.dir)*wagons.ahead,r.dir,dt,true,walking?distance:0,
          u.carrying,load,camera.position,lodScale);
        if(walking&&wagon)wheels.roll(state,wagon,'wagon',distance,wagon.x,py,wagon.z,load);
      }else if(u.carrying&&!def.worm){ // a Ramlak carries it in its throat
        if(!um)loadPoint.set(px,py+.6*US,pz);
        const {x,y,z}=loadPoint;
        const ci=goodsBatch(carryP,u.carrying,x,y,z);
        if(ci){
          const base=ci.geom.boundingBox?.min.y||0,scale=.82*US;
          ci.put(ci.next(),x,y-(base+.003)*scale,z,-r.dir+Math.PI/2,scale,scale,scale);
        }else{
          const i=carry.next(),c=_rc[u.carrying]||_rc.wood;
          carry.put(i,x,y+.08,z,-r.dir,1,1,1);carry.color(i,c.r,c.g,c.b);
        }
      }
      const lies = def.worm ? holes.lies(u.id, clock) : 1; // its ovals open as the last of it comes out of the hole
      if (def.worm) { if (lies > 0) { oval(shadowBlobs, px, r.h + .01, pz, r.dir, WORM.shade, lies); oval(discs, px, r.h + .02, pz, r.dir, WORM.team, lies, discCol(state, u.owner)); } }
      else if (!BIG[u.kind] || MARK[u.kind]) groundMark(px, r.h, pz, u.inside ? null : discCol(state, u.owner), MARK[u.kind] || 1, state.time - (u.lastHit ?? -9) < 5 || u.anim === 'attack' ? (cam.dist > 18 ? 1.55 : 1.35) : 1); // a wider ring in a fight, to tell friend from foe
      const sel = selUnits.has(u.id);
      if (sel && lies > 0) { const i = def.worm ? oval(wormRings, px, r.h + .05, pz, r.dir, WORM.picked, lies) : rings.next(), ring = def.worm ? wormRings : rings; if (!def.worm) { const rs = BIG[u.kind] ? 2.6 : 1.25; rings.put(i, px, r.h + 0.04, pz, 0, rs, 1, rs);followGrade(rings,i,px,r.h,pz,rs); } if (u.routUntil) ring.color(i, 1, 0.55, 0.05); else if (u.owner === PLAYER) ring.color(i, 0.45, 1, 0.5); else ring.color(i, 1, 0.4, 0.3); }
      if (!u.tw && !u.inside && (charging(state, u) || holding(state, u))) { // seen by both sides: a yellow ring that beats under a man who charges, a white one under one who holds the line
        const i = rings.next(), c = charging(state, u), rs = (def.mounted ? 1.7 : 1) * (c ? 1 + .14 * Math.sin(clock * 13 + u.id) : 1.05);
        rings.put(i, px, r.h + .045, pz, 0, rs, 1, rs); followGrade(rings, i, px, r.h, pz, rs); if (c) rings.color(i, 1, .86, .22); else rings.color(i, .93, .97, 1);
      }
      if (sel) spades.sign(u, r.x, py + .95, r.y);
      if (sel && def.drum) earshotOf(u, px, pz);
      if (sel && def.ranged) aimFrom(px, pz, unitRange(state, u, def), SIEGE_SHOT[u.kind]?.min);
      else if (drumsOn.length && !def.siege && drumsOn.some((d) => state.team[d.owner] === state.team[u.owner] && (d.x - u.x) ** 2 + (d.y - u.y) ** 2 <= DRUM.range ** 2)) { const i = rings.next(); rings.put(i, px, r.h + .035, pz, 0, .92, 1, .92); followGrade(rings, i, px, r.h, pz, .92); rings.color(i, 1, .8, .3); }
      if (sel || u.hp < u.maxHp) putBar(r.x, py + (BIG[u.kind] || 0.95), r.y, BIG[u.kind] ? 0.9 : 0.5, Math.max(0, u.hp / u.maxHp), u.owner === PLAYER);
    }
    wheels.flush(audio);
    for(const b of state.buildings.values())if(b.wagon&&!state.units.get(b.worker)?.cart){ // at its place beside the workshop
      const {x,y,dir}=b.wagon,own=state.team&&state.team[b.owner]===state.team[PLAYER]?0:1;
      wagons.put(b.id,own,x,y,dir,dt,false,0,b.stow?.res,b.stow?wagonFill(b,b.stow.res,b.stow.n):0,camera.position,lodScale);
    }
    herds.frame(state,dt,state.time,fraction,camera);
    const post = selBuilding && !selGroup && state.buildings.get(selBuilding); // the keep's bowmen and an engine on a bastion
    if (post?.type === 'keep') aimFrom(post.x + post.w / 2, post.y + post.h / 2, keepRange(state, post));
    else if (post?.treb) aimFrom(post.x + post.w / 2, post.y + post.h / 2, TREBUCHET.range, TREBUCHET.min);
    drawReach();
    earshot.end(); drawFallen(state); holes.sinking(state, dt, clock);
    if (uRecs.size !== state.units.size) for (const [id, r] of uRecs) if (r.stamp !== frameNo) uRecs.delete(id);
    for (const b of state.buildings.values()) {
      if (b.hp < b.maxHp || b.id === selBuilding && !selGroup) putBar(b.x + b.w / 2, tallOf(b) + (b.type === 'wall' ? 1.03 : .35), b.y + b.h / 2, 0.5 + b.w * 0.3, Math.max(0, b.hp / b.maxHp), b.owner === PLAYER);
    }
    // idle people gather around the campfire (Stronghold style): drawn from the idle pool, facing the fire
    const cf = state.campfire;
    if (cf) life.circle(cf, Math.max(0, Math.floor((state.pop.idle || 0) - (state.eco?.homing?.size || 0))), US, groundMark);
    { // a mounted trebuchet's two engineers stand on the tower top either side of it, working it after each throw
      const em = uModel.engineer;
      if (em) for (const b of state.buildings.values()) {
        if (!b.treb) continue;
        const aim = b.treb.aim ?? (b.owner === PLAYER ? 0 : Math.PI), own = state.team && state.team[b.owner] === state.team[PLAYER] ? 0 : 1, y = (b.type === 'bastion' ? bastionTop : towerTop) + 0.01;
        if(getProp('trebuchet')?.gear){
          const since=state.time+fraction-(b.treb.fired??-99);
          drawOperators('trebuchet',2,own,b.x+b.w/2,y,b.y+b.h/2,aim,.95*mountScale,0,0,since,reloadOf(state,b.owner,TREBUCHET.cd),0,false,false);
          continue;
        }
        const busy = state.time - (b.treb.fired ?? -99) < TREBUCHET.cd * 0.8;
        for (const side of [1, -1]) {
          const ox = -Math.sin(aim) * side * 0.62, oz = Math.cos(aim) * side * 0.62, f = busy ? em.work[Math.floor(((clock / 1.2 + (side > 0 ? 0 : 0.5) + b.id * 0.13) % 1) * em.work.length)] : 'idle';
          const I = uPick(em, em[f] ? f : 'idle', own, b.x + b.w / 2, y, b.y + b.h / 2); I.put(I.next(), b.x + b.w / 2 + ox - Math.cos(aim) * 0.25, y, b.y + b.h / 2 + oz - Math.sin(aim) * 0.25, -(aim - side * Math.PI / 2), US, US, US);
        }
      }
    }
    fireUpdate(cf); life.end();
    for (const k in uInst) { uInst[k][0].end(); uInst[k][1].end(); }
    eachUnitInst(_uEnd); poses.end(); pail.end(); spades.end(animationTime,!!eye); relics.frame(state,clock,!!eye); ranks.end();wagons.end();regalia.end();
    carry.end(); for (const k in carryP) carryP[k].end(); rings.end(); wormRings.end(); bars.end(); discs.end(); shadowBlobs.end();
    vegetation.end();
  }

  // selected building outline
  // (a frame of four flat bars: the WebGPU renderer has no line loops, and its lines are one pixel wide)
  const selBox = new THREE.Group(), selMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, fog: false, depthTest: false, depthWrite: false, transparent: true, opacity: 0.95 });
  const selBars = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, 1), selMat); m.renderOrder = 15; m.frustumCulled = false; selBox.add(m); return m; });
  selBox.visible = false; scene.add(selBox);
  const groupBars = new Inst(scene, new THREE.BoxGeometry(1, 0.02, 1), selMat, 64, { order: 15, cull: false }); let selGroup = null; // several buildings at once
  function frameGroup(state) {
    groupBars.begin();
    for (const id of selGroup || []) {
      const b = state.buildings.get(id); if (!b) continue; const T = .045, x0 = b.x + .03, y0 = b.y + .03, w = b.w - .06, h = b.h - .06, top = .07 + duneH(b.x + b.w / 2, b.y + b.h / 2);
      for (const [x, z, sx, sz] of [[x0 + w / 2, y0, w + T, T], [x0 + w / 2, y0 + h, w + T, T], [x0, y0 + h / 2, T, h - T], [x0 + w, y0 + h / 2, T, h - T]]) groupBars.put(groupBars.next(), x, top, z, 0, sx, 1, sz);
    }
    groupBars.end();
  }
  function frameBuilding(b) {
    const T = 0.09, x0 = b.x - 0.06, y0 = b.y - 0.06, w = b.w + 0.12, h = b.h + 0.12;
    [[x0 + w / 2, y0, w + T, T], [x0 + w / 2, y0 + h, w + T, T], [x0, y0 + h / 2, T, h - T], [x0 + w, y0 + h / 2, T, h - T]].forEach(([x, z, sx, sz], i) => { selBars[i].position.set(x, 0.07, z); selBars[i].scale.set(sx, 1, sz); });
  }

  // ---------- ghost ----------
  const ghostTiles = new Inst(scene, (() => { const g = new THREE.PlaneGeometry(0.94, 0.94); g.rotateX(-Math.PI / 2); return g; })(),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false, fog: false }), 256, { color: true, order: 5 });
  const ghostBoxes = new Inst(scene, new THREE.BoxGeometry(0.66, 1.2, 0.66), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false, fog: false }), 256, { color: true, order: 6 });
  const ghostMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, color: 0x66ff88, fog: false });
  const ghostMesh = new THREE.Mesh(buildingGeometry('hovel', 0), ghostMat); ghostMesh.visible = false; ghostMesh.renderOrder = 6; scene.add(ghostMesh);
  // g: null | {type, x, y, ok, drag, tiles:[{x,y,ok}]}, or without a type just { tiles, marks: [[x,y]] } on the ground
  const drape = (inst, i, x, y, k = 1) => { inst.M[i * 16 + 1] = k * (duneH(x + .5, y) - duneH(x - .5, y)); inst.M[i * 16 + 9] = k * (duneH(x, y + .5) - duneH(x, y - .5)); }; // tilt a flat tile onto the sand
  const ghostAt = { x: 0, z: 0, dx: 0, dz: 0, box: false }; // the middle of its tiles, and how far from there it is drawn
  function offsetGhost(dx, dz) {
    if (dx === ghostAt.dx && dz === ghostAt.dz) return; ghostAt.dx = dx; ghostAt.dz = dz; placeGhost();
  }
  function placeGhost() {
    const x = ghostAt.x + ghostAt.dx, z = ghostAt.z + ghostAt.dz;
    ghostMesh.position.x = x; ghostMesh.position.z = z;
    if (ghostAt.box) { ghostBoxes.M[12] = x; ghostBoxes.M[14] = z; ghostBoxes.end(); } // the first tile of a line, before it is drawn
  }
  let ghostWaits = null; // a preview whose model is still loading
  function setGhost(g) {
    ghostWaits = null; ghostTiles.begin(); ghostBoxes.begin(); ghostMesh.visible = false; ghostAt.box = !!g?.drag && g.tiles.length === 1;
    if (g) {
      const def = BUILDINGS[g.type]; if (def) { ghostAt.x = g.x + def.w / 2; ghostAt.z = g.y + def.h / 2; }
      for (const t of g.tiles) {
        const i = ghostTiles.next(); ghostTiles.put(i, t.x + 0.5, 0.05 + duneH(t.x + 0.5, t.y + 0.5), t.y + 0.5, 0, 1, 1, 1); drape(ghostTiles, i, t.x + 0.5, t.y + 0.5);
        if (t.ok) ghostTiles.color(i, 0.25, 1, 0.4); else ghostTiles.color(i, 1, 0.22, 0.16);
        if (g.drag) { const j = ghostBoxes.next(); ghostBoxes.put(j, t.x + 0.5, 0.6 + duneH(t.x + 0.5, t.y + 0.5), t.y + 0.5, 0, 1, 1, 1); if (t.ok) ghostBoxes.color(j, 0.4, 1, 0.5); else ghostBoxes.color(j, 1, 0.3, 0.2); }
      }
      for (const [x, y] of g.marks || []) { const i = ghostTiles.next(); ghostTiles.put(i, x, 0.06 + duneH(x, y), y, Math.PI / 4, 1, 1, 1); ghostTiles.color(i, .75, .3, .2); } // sand searched before
      if (!g.drag && g.type) {
        const d = BUILDINGS[g.type], tp = d.needs === 'onTower' ? getProp('trebuchet') : d.needs === 'onCanal' ? stateSeen && getModel(bridgeName(1 + Math.min(2, rlvl(stateSeen, PLAYER, 'roads')), 1, 1)) || getProp('bridge') : null;
        const own = !tp && !hasShape(g.type), md = (own || GATES[g.type]) && ((WALLED.has(g.type) || GATED.has(g.type)) && getModel(wallModel(g.type, masonry(PLAYER))) || getModel(g.type));
        if (own && !md) { wantModel(g.type); ghostWaits = g; }
        ghostMesh.geometry = tp ? tp.geo : md ? md.lods?.[2] || md.geo : buildingGeometry(g.type, PLAYER);
        const cb = d.needs === 'onCanal' && stateSeen && stateSeen.buildings.get(stateSeen.map.occ[g.y * MAP_W + g.x]); // a bridge turns to cross the canal under it
        ghostMesh.position.set(g.x + d.w / 2, d.needs === 'onTower' && tp ? towerTop + 0.02 : 0.02, g.y + d.h / 2);
        ghostMesh.rotation.y = cb && cb.type === 'canal' ? (bridgeAcrossX(stateSeen, cb) ? 0 : Math.PI / 2) : (g.rot || 0) * Math.PI / 2;
        if (GATES[g.type] && stateSeen) { // a gate turns to its wall, and shows how it will go on from the one before it
          const pose = gatePose({ type: g.type, x: g.x, y: g.y, w: d.w, h: d.h, owner: PLAYER }, (x, y) => connAt(stateSeen, x, y, PLAYER), o => construction(o, stateSeen.time) >= 1);
          ghostMesh.rotation.y = pose.turn ? Math.PI / 2 : 0; if (md && g.type === 'gatehouse') ghostMesh.geometry = joinedGate(ghostMesh.geometry, getModel(wallModel(g.type, masonry(PLAYER))) ? masonry(PLAYER) : 1, joinOf(pose)) || (ghostWaits = g, ghostMesh.geometry);
        }
        ghostMat.color.set(g.ok ? 0x66ff88 : 0xff5544); ghostMesh.visible = true;
      }
    }
    ghostTiles.end(); ghostBoxes.end(); if (g?.type) placeGhost();
  }

  // ---------- effects (sprite particles, see render-vfx.js) ----------
  const vfx = createVFX(scene, camera), FX = vfx.fx, nockFire = createNockFire();
  const wheels = wheelEffects(cam,US,tracks,FX);
  vfx.setGround((x, z) => duneH(x, z));
  vfx.particles.setSplash(terrain.water.splash);
  FX.eye.open = (x, z) => x >= 0 && z >= 0 && x < MAP_W && z < MAP_H && !stateSeen?.map.occ[(z | 0) * MAP_W + (x | 0)];
  let budgetMode = '';
  function applyBudget() {
    const mode = budgetMode = particleMode();
    vfx.setTier(mode === 'Off' ? 'off' : mode === 'Few' || lowQ || quality.particles < .6 ? 'low' : quality.particles < 1 ? 'medium' : 'high');
    terrain.setDetail(!lowQ && (profile!=='Low' || detailMode==='max'),
      profile==='Ultra'||profile==='Cinematic'||detailMode==='max');
  }
  const TRADES = { quarry: 'stone', marblequarry: 'marble', ironmine: 'iron', mill: 'flour', woodcutter: 'wood' }; // the smith's sparks: life.smith
  const life = livingCity(scene,Inst,(s,x,z)=>standH(s,x,z)||duneH(x,z),FX,drawKey,uModel);
  const siegeView = createSiegeView(scene, Inst, FX, duneH, wallShape, b => (b.type === 'wall' || GATED.has(b.type)) && (wallsAt.get(b.owner)?.level || 1) > 1);
  // legacy helper: a small dust/colour burst (kept for any caller not yet on a named effect)
  function puff(x, y, z, n, hex, spread, up, life, size) { FX.dust(x, y, z, Math.max(1, Math.round(n / 3)), spread * 0.6, size * 3.5, [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]); }
  // arrows
  const NA = 256, aFrom = new Float32Array(NA * 3), aTo = new Float32Array(NA * 3), aT = new Float32Array(NA), aDur = new Float32Array(NA), aKind = new Uint8Array(NA); // kind 1 = catapult stone, 2 = burning naphtha pot
  const aTarget = new Uint32Array(NA), aDue = new Float64Array(NA), aScale = new Float32Array(NA);
  const aPassed = new Uint8Array(NA); // one audible pass per projectile, even at slow game speeds
  let aN = 0;
  const aWall = new Uint8Array(NA), aWhole = new Uint32Array(NA), aLoosed = new Uint8Array(NA); // what it strikes: 0 the ground or a man, 1 masonry, 2 timber; whose wall; the engine has let go
  const aBurn = new Uint8Array(NA), aLook = new Uint8Array(NA), aHeft = new Float32Array(NA), aBase = new Float32Array(NA * 3);                        // weight of a stone; where its engine stands
  // Arrows left standing in the sand and the walls for a few seconds after a volley.
  const NS = 96, stuck = Array.from({ length: NS }, () => ({ at: -99, x: 0, y: 0, z: 0, tx: 1, ty: 0, tz: 0, wall: 0, burn: 0, look: 0 })); let stuckNext = 0;
  const STAY = 11, BURNS = 4.5; // seconds a stray arrow stays, and how long the tow of a burning one lasts
  function stickArrow(x, y, z, tx, ty, tz, wall, burn = 0, look = 0) {
    const a = stuck[stuckNext++ % (lowQ ? NS >> 2 : NS)]; const w = () => (Math.random() - .5) * .22, deep = (.03 + Math.random() * .06) * (look & 4 ? .4 : 1); tx += w(); ty += w(); tz += w(); const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; // no two stand alike
    a.at = clock; a.x = x + tx * deep; a.y = y + ty * deep; a.z = z + tz * deep; a.tx = tx; a.ty = ty; a.tz = tz; a.wall = wall; a.burn = burn; a.look = look;
  }
  // Shots at a building are aimed at its middle: where do they meet the wall? {x, z, b} or null for open ground.
  const facing = { x: 0, z: 0, b: null };
  function facade(state, fx, fz, tx, tz) {
    const at = (x, z) => x >= 0 && z >= 0 && x < MAP_W && z < MAP_H ? state.map.occ[(z | 0) * MAP_W + (x | 0)] : 0;
    const id = at(tx, tz), b = id && state.buildings.get(id); if (!b || (BUILDING_H[homeModel(b)] || 1) < .45 || BUILDINGS[b.type].passable === 'all') return null;
    const l = Math.hypot(tx - fx, tz - fz) || 1, dx = (tx - fx) / l, dz = (tz - fz) / l; let s = 0;
    while (s < Math.min(l - .3, 5) && at(tx - dx * s, tz - dz * s) === id) s += .06;
    facing.x = tx - dx * s; facing.z = tz - dz * s; facing.b = b; return facing;
  }
  const missiles = createMissiles((geo, mat, far) => new Inst(scene, geo, mat, 64, far ? {} : { cast: true }), arsenalPiece); // near: whole; from high up: a few plates
  let stones = new Inst(scene, new THREE.IcosahedronGeometry(0.13, 0), new THREE.MeshLambertMaterial({ color: 0x8d867b, flatShading: true }), 32, { cast: true });
  const hewn=[],aHewn=new Uint8Array(NA); // cut round, by level of 'boulders'
  function roundStones(level){
    if(hewn[level])return hewn[level];
    const gear=getUnitModel('catapult')?.gear||getUnitModel('trebuchet')?.gear,g=gear?.joinery&&hewnStone(gear,level);
    if(g){hewn[level]=new Inst(scene,g[0],g[1],32,{cast:true,receive:true});hewn[level].begin();}
    return hewn[level];
  }
  let pots = null; // naphtha pots (research): the Tripo jar, tumbling and on fire
  let trailT = 0;
  function stepArrows(state, dt, fraction) {
    missiles.begin(cam.dist < 13 && !lowQ); stones.begin(); for (const S of hewn) S?.begin(); if (pots) pots.begin(); trailT += dt; const trail = trailT > 0.05; if (trail) trailT = 0;
    for (let i = 0; i < aN;) {
      if (aDue[i]) {
        const target = state.units.get(aTarget[i]);
        if (target) {
          aTo[i * 3] = target.x; aTo[i * 3 + 2] = target.y;
          aTo[i * 3 + 1] = unitH(state, target) + (UNITS[target.kind].mounted ? 0.78 : 0.42);
        }
        aT[i] = 1 - (aDue[i] - state.time - fraction) / aDur[i];
      } else aT[i] += dt / aDur[i];
      if (aT[i] >= 1) {
        const ax = aTo[i * 3], ay = aTo[i * 3 + 1], az = aTo[i * 3 + 2], hx = ax - aFrom[i * 3], hz = az - aFrom[i * 3 + 2], hl = Math.hypot(hx, hz) || 1, ux = hx / hl, uz = hz / hl;
        const wall = aWall[i], on = wall ? wall === 2 ? 'wood' : 'stone' : surface(state, ax, az, weatherFx());
        if (ay < .35) terrain.water.splash(ax,az,aKind[i]?.09:.023,aKind[i]?2.1:1);
        if (aKind[i]) {
          if(!eye)impacts.event('impact',ax,az,cam);
          const w = aHeft[i], g = duneH(ax, az), pot = aKind[i]===2;
          audio?.impact(ax,az,ay,on,w,pot);
          FX.boulderImpact(ax, wall ? ay : g, az, w, on, ux, uz, !!wall);
          if (pot && on!=='water') FX.naphthaBurst(ax - ux * .1, wall ? ay : g, az - uz * .1, w);
          if (on !== 'water' && !lowQ) {
            // Fragments rebound from the facade, but follow a stone skidding over the ground.
            const kick = wall ? -1.65 : .8;
            siegeView.breakApart(ax - ux * .15, az - uz * .15, Math.floor(clock * 997) + i,
              on==='wood'?'palisade':'wall', wall ? ay : g+.2, Math.round((wall ? 6 : 4) * w), true,ux*kick,uz*kick);
          }
        } else {
          const pitch = wall ? .12 : .75, len = Math.hypot(1, pitch), dy = duneH(ax, az);
          // Unit contacts (including guards) are reported by landProjectiles.
          if(!aTarget[i])audio?.arrowLand(ax,az,ay,on);
          FX.arrowLand(ax, wall ? ay : dy, az, aTarget[i] ? 'body' : on, ux, uz);
          if (aBurn[i] && (aTarget[i] || on!=='water')) FX.fireArrowLand(ax, wall || aTarget[i] ? ay : dy, az, ux, uz);
          if (wall) stickArrow(ax, ay, az, ux / len, -pitch / len, uz / len, aWhole[i], aBurn[i], aLook[i]);
          else if (on !== 'water' && on !== 'stone' && (!aTarget[i] || Math.random() < .3)) { // some pass the man by and stand in the sand behind him
            const past = aTarget[i] ? .25 + Math.random() * .5 : 0, off = aTarget[i] ? (Math.random() - .5) * .7 : 0, x = ax + ux * past - uz * off, z = az + uz * past + ux * off, steep = .75 + Math.random() * .5, m = Math.hypot(1, steep);
            if (!state.map.occ[(z | 0) * MAP_W + (x | 0)]) stickArrow(x, duneH(x, z), z, ux / m, -steep / m, uz / m, 0, aBurn[i], aLook[i]);
          }
        }
        const l = --aN;
        if (l !== i) {
          for (let k = 0; k < 3; k++) {
            aFrom[i * 3 + k] = aFrom[l * 3 + k];
            aTo[i * 3 + k] = aTo[l * 3 + k];
            aBase[i * 3 + k] = aBase[l * 3 + k];
          }
          aT[i] = aT[l]; aDur[i] = aDur[l]; aHeft[i] = aHeft[l]; aBurn[i] = aBurn[l]; aLook[i] = aLook[l];
          aLoosed[i] = aLoosed[l]; aPassed[i] = aPassed[l]; aWhole[i] = aWhole[l];
          aKind[i] = aKind[l]; aHewn[i] = aHewn[l]; aWall[i] = aWall[l]; aTarget[i] = aTarget[l]; aDue[i] = aDue[l]; aScale[i] = aScale[l];
        }
        continue;
      }
      if (aT[i] < 0) { i++; continue; } // boulder still in the cup: the catapult arm is mid-swing
      const t = aT[i], fx = aFrom[i * 3], fy = aFrom[i * 3 + 1], fz = aFrom[i * 3 + 2], dx = aTo[i * 3] - fx, dy = aTo[i * 3 + 1] - fy, dz = aTo[i * 3 + 2] - fz;
      const len = Math.hypot(dx, dz), arc = aKind[i] ? 1.5 + len * 0.35 : 0.5 + len * 0.16;
      if (aKind[i] && !aLoosed[i]) {
        aLoosed[i]=1;
        audio?.release(fx,fz,fy,aHeft[i]);
        FX.launch(aBase[i*3],aBase[i*3+1],aBase[i*3+2],dx/(len||1),dz/(len||1),aHeft[i]);
      }
      const x = fx + dx * t, y = fy + dy * t + arc * 4 * t * (1 - t), z = fz + dz * t;
      if(!aPassed[i]&&dt>0&&cam.dist<22&&Math.abs(x-cam.x)<6&&Math.abs(z-cam.y)<6){
        // A slow stone can stay in range longer than the volley cooldown.
        // Retry until the mixer accepts it, then let its pitch sweep finish.
        if(audio?.flyby(state,x,y,z,dx/aDur[i],(dy+4*arc*(1-2*t))/aDur[i],dz/aDur[i],!!aKind[i]))aPassed[i]=1;
      }
      const size=aScale[i], tangent=dy+arc*4*(1-2*t);
      const tl=Math.hypot(len,tangent)||1, tx=dx/tl, ty=tangent/tl, tz=dz/tl;
      if (aKind[i] === 2 && pots) { // yaw toward the target, then end over end
        const j = pots.next(), o = j * 16, M = pots.M, L = len || 1, hx = dx / L, hz = dz / L, c = Math.cos(t * 11), s = Math.sin(t * 11);
        M[o] = -hz; M[o + 1] = 0; M[o + 2] = hx; M[o + 4] = hx * s; M[o + 5] = c; M[o + 6] = hz * s; M[o + 8] = -hx * c; M[o + 9] = s; M[o + 10] = -hz * c;
        M[o + 3] = M[o + 7] = M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
        if(size!==1)for(let k=o;k<o+12;k++)M[k]*=size;
        const wick=size===1?.2:.095*size;
        FX.fuse(x+hx*s*wick,y+c*wick,z+hz*s*wick,tx,ty,tz,t*11,trail,aHeft[i]);
        i++;continue;
      }
      if (aKind[i]) {
        const S=aHewn[i]&&roundStones(aHewn[i])||stones,j=S.next();S.put(j,x,y,z,t*9,size,size,size);
        // Keep burning shots recognisable while the jar mesh is loading.
        if(aKind[i]===2)FX.fuse(x,y+.13,z,tx,ty,tz,t*11,trail,aHeft[i]);
        else if(trail)FX.boulderTrail(x,y,z,aHeft[i]);
        i++;continue;
      }
      missiles.put(aLook[i], x, y, z, tx, ty, tz);
      if (aBurn[i]) FX.fireArrow(x, y, z, tx, ty, tz, trail, clock, (fx * 7.3 + fz * 3.1) % 97, 1 - daylight.value, aN); else FX.streak(x - tx * 0.62, y - ty * 0.62, z - tz * 0.62, tx, ty, tz);
      i++;
    }
    for (const a of stuck) {
      const age = clock - a.at; if (age >= STAY || a.wall && !state.buildings.has(a.wall)) continue;
      const gone = Math.max(0, age - STAY + 1.5) * .3; // at last the sand has them
      missiles.put(a.look, a.x + a.tx * gone, a.y + a.ty * gone, a.z + a.tz * gone, a.tx, a.ty, a.tz);
      if (trail && a.burn && age < BURNS) FX.arrowBurns(a.x - a.tx * .16, a.y - a.ty * .16, a.z - a.tz * .16, 1 - age / BURNS);
    }
    missiles.end(); stones.end(); for (const S of hewn) S?.end(); if (pots) pots.end();
  }
  // order markers (shrinking rings)
  const NM = 24, mk = new Float32Array(NM * 5); let mN = 0; // x,y,t,r,g/b packed: x,y,t,kind
  const markers = new Inst(scene, rings.geom, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, fog: false, depthTest: false }), NM, { color: true, order: 12 });
  function marker(x, y, kind) {
    audio?.ui(kind?'attackOrder':'order',.61);
    if (mN >= NM) mN = 0;
    const o = mN++ * 5; mk[o] = x; mk[o + 1] = y; mk[o + 2] = 0; mk[o + 3] = kind;
  }
  function stepMarkers(dt) {
    markers.begin();
    for (let i = 0; i < mN;) {
      const o = i * 5; mk[o + 2] += dt * 2;
      if (mk[o + 2] >= 1) { const l = --mN; if (l !== i) for (let k = 0; k < 5; k++) mk[o + k] = mk[l * 5 + k]; continue; }
      const left = 1 - mk[o + 2], s = (.55 + 1.85 * left * left) * Math.min(1, left * 5), j = markers.next(); // closes fast, settles, then draws shut
      markers.put(j, mk[o], duneH(mk[o], mk[o + 1]) + 0.06, mk[o + 1], 0, s, 1, s); drape(markers, j, mk[o], mk[o + 1], s);
      if (mk[o + 3]) markers.color(j, 1, 0.3, 0.2); else markers.color(j, 0.5, 1, 0.55);
      i++;
    }
    markers.end();
  }

  const shown = { state: null, fx: FX, buckets: bucketLandings(), unit: id => shown.state.units.get(id), building: id => shown.state.buildings.get(id), ground: (x, y) => duneH(x, y),
    at: (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? shown.state.buildings.get(shown.state.map.occ[(y | 0) * MAP_W + (x | 0)]) : null,
    height: (x, y) => standH(shown.state, x, y) || duneH(x, y), foot: u => unitH(shown.state, u), surface: (x, y) => surface(shown.state, x, y, weatherFx()),
    top: tallOf, colour: r => RES_COLOR[r] || 0xffffff, burning: id => !!bRecs.get(id)?.b.fire };
  function handleEvents(state) {
    const evs = state.events; shown.state = state;
    vfx.view(cam,reducedMotion());
    for (let k = 0; k < evs.length; k++) {
      const e = evs[k];
      if(!eye)impacts.event(e.type,e.x,e.y,cam);
      showEvent(shown, e);
      switch (e.type) {
        // what the scene itself does (the effects of every event: effects.js)
        case 'destroyed': case 'demolish': siegeView.destroyed(e, bRecs.get(e.id)); break;
        case 'burrow': case 'erupt': holes.event(e, clock); break;
        case 'relic': relics.event(e, clock); break;
        case 'mine': siegeView.breakApart(e.x, e.y, e.id, 'wall', .55, 22, true); break;
        case 'charge': if (e.target) { if (knocked.size > 200) knocked.clear(); knocked.set(e.target, { at: clock, dir: (e.dir || 0) + Math.PI, k: e.foot ? 1.3 : 2.4 }); } break;
        case 'death': case 'surrender': rememberFall(e); break;
        case 'arrow': case 'boulder': {
          if (aN >= NA || !e.from || !e.to) break;
          const i = aN++, d = Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]); aKind[i] = e.type !== 'boulder' ? 0 : rlvl(state, e.owner, 'naphtha') ? 2 : 1; aHewn[i] = aKind[i] ? rlvl(state, e.owner, 'boulders') : 0;
          aFrom[i * 3] = e.from[0]; aFrom[i * 3 + 1] = standH(state, e.from[0], e.from[1]) + 0.45; aFrom[i * 3 + 2] = e.from[1];
          aTo[i * 3] = e.to[0]; aTo[i * 3 + 1] = standH(state, e.to[0], e.to[1]) + 0.3; aTo[i * 3 + 2] = e.to[1];
          aTarget[i] = e.target || 0; aDue[i] = e.due || 0; aScale[i]=1; aLoosed[i] = aPassed[i] = 0; aHeft[i] = boulderWeight(state, e);
          aT[i] = 0; aDur[i] = e.flight || (aKind[i] ? Math.max(0.6, d / 7) : Math.max(0.18, d / 16));
          const shooter = state.units.get(e.source);
          aBurn[i] = !aKind[i] && shooter?.kind === 'archer' && rlvl(state, shooter.owner, 'firearrows') ? 1 : 0;
          aLook[i] = missileLook(rlvl(state, e.owner ?? shooter?.owner, 'arrows'), shooter?.kind === 'crossbowman', aBurn[i]);
          if (!aKind[i] && shooter) {
            const seat = HOWDAH_SEATS[e.seat];
            const h = seat ? HOWDAH_Y + 0.31 : shooter.kind === 'horsearcher' ? 0.78 : 0.48;
            aFrom[i * 3 + 1] = unitH(state, shooter) + h * US;
            const head = !seat && (lookOf(state, shooter.kind, shooter.owner) || uModel[shooter.kind])?.muzzle, view = uRecs.get(shooter.id);
            if (head) { // from the head of the drawn arrow, so it leaves the bow and not his belt
              const c = Math.cos(shooter.dir) * US, s = Math.sin(shooter.dir) * US;
              if (!shooter.tw && view) { aFrom[i * 3] = view.x; aFrom[i * 3 + 2] = view.y; }
              aFrom[i * 3] += c * head[0] - s * head[2]; aFrom[i * 3 + 1] = unitH(state, shooter) + head[1] * US; aFrom[i * 3 + 2] += s * head[0] + c * head[2];
            }
            if (seat) {
              const c = Math.cos(shooter.dir), s = Math.sin(shooter.dir), L = d || 1, ahead = .26 * US; // ahead: the draw length of a man at two thirds size
              aFrom[i * 3] += (e.to[0] - e.from[0]) / L * ahead; aFrom[i * 3 + 2] += (e.to[1] - e.from[1]) / L * ahead;
              aFrom[i * 3] += (c * seat[0] - s * seat[1]) * US;
              aFrom[i * 3 + 2] += (s * seat[0] + c * seat[1]) * US;
            }
          }
          const wall = e.target ? null : facade(state, e.from[0], e.from[1], e.to[0], e.to[1]);
          aWall[i] = wall ? wallOf(wall.b.type) === 'wood' ? 2 : 1 : 0; aWhole[i] = wall ? wall.b.id : 0;
          if (wall) { aTo[i * 3] = wall.x; aTo[i * 3 + 2] = wall.z; aTo[i * 3 + 1] = Math.min(1.7, BUILDING_H[homeModel(wall.b)] || 1.2) * (aKind[i] ? .55 : .3 + .55 * Math.random()); }
          else if (!e.target) aTo[i * 3 + 1] = standH(state, e.to[0], e.to[1]) || duneH(e.to[0], e.to[1]);
          aBase[i * 3] = e.from[0]; aBase[i * 3 + 1] = standH(state, e.from[0], e.from[1]) || duneH(e.from[0], e.from[1]); aBase[i * 3 + 2] = e.from[1];
          if (aKind[i] && d > 0.01) { // released at the top of the swing: a moment after the shot, from above the catapult's front
            const ux = (e.to[0] - e.from[0]) / d, uy = (e.to[1] - e.from[1]) / d;
            const tower=e.treb&&state.buildings.get(e.treb);
            const machine=tower?getProp('trebuchet')?.gear:getUnitModel(shooter?.kind)?.gear;
            const [forward,height]=machine?releasePoint(machine.kind):[.25,.55];
            const size=tower&&machine?mountScale*.95:US;
            if(machine)aScale[i]=size;
            const dir=tower?.treb?.aim??shooter?.dir??Math.atan2(uy,ux);
            const base=tower?(tower.type==='bastion'?bastionTop:towerTop)+.01:
              shooter?unitH(state,shooter):aFrom[i*3+1];
            aFrom[i*3]+=Math.cos(dir)*forward*size;
            aFrom[i*3+2]+=Math.sin(dir)*forward*size;
            aFrom[i*3+1]=machine?base+height*size:aFrom[i*3+1]+height*size;
            aT[i]=-launchDelay/aDur[i];
          }
          break;
        }
      }
    }
  }

  // ---------- picking ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), _v = new THREE.Vector3();
  let vw = 1, vh = 1;
  function setRay(cx, cy) { const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray; }
  function pickGround(cx, cy) {
    const r = setRay(cx, cy); if (r.direction.y >= -1e-4) return null;
    const t=dunes.top?hitSurface(r.origin,r.direction,duneH,dunes.top):-r.origin.y/r.direction.y;
    return { x:r.origin.x+r.direction.x*t, y:r.origin.z+r.direction.z*t };
  }
  function pickBuilding(state, cx, cy) {
    const r = setRay(cx, cy); if (r.direction.y >= -1e-4) return null;
    const o = r.origin, d = r.direction, t1 = -o.y / d.y;
    for (let t = (4.6 - o.y) / d.y; t <= t1 + 0.05; t += 0.07) {
      const x = Math.floor(o.x + d.x * t), z = Math.floor(o.z + d.z * t), y = o.y + d.y * t;
      if (x < 0 || z < 0 || x >= MAP_W || z >= MAP_H) continue;
      const id = state.map.occ[z * MAP_W + x]; if (!id) continue;
      const b = state.buildings.get(id); if (b && y <= tallOf(b)) return b;
    }
    return null;
  }
  function toScreen(x, h, y, out) { // returns false if behind camera
    _v.set(x, h, y).project(camera); const r = canvas.getBoundingClientRect();
    out.x = r.left + (_v.x * 0.5 + 0.5) * r.width; out.y = r.top + (-_v.y * 0.5 + 0.5) * r.height; return _v.z < 1;
  }
  const _sp = { x: 0, y: 0 };
  function pickUnit(state, cx, cy, filter) {
    let best = null, bd = 1e9; const rad = Math.max(14, 520 / cam.dist);
    for (const u of state.units.values()) {
      if (filter && !filter(u)) continue;
      const r = uRecs.get(u.id), x = r ? r.x : u.x, y = r ? r.y : u.y, h = (r ? r.h : 0) + 0.3;
      if (!toScreen(x, h, y, _sp)) continue;
      const d = Math.hypot(_sp.x - cx, _sp.y - cy) / (BIG[u.kind] ? 2 : 1);
      if (d < rad && d < bd) { bd = d; best = u; }
    }
    return best;
  }
  function unitsInRect(state, x0, y0, x1, y1, filter) {
    const out = []; if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0];
    for (const u of state.units.values()) {
      if (filter && !filter(u)) continue;
      const r = uRecs.get(u.id);
      if (toScreen(r ? r.x : u.x, (r ? r.h : 0) + 0.3, r ? r.y : u.y, _sp) && _sp.x >= x0 && _sp.x <= x1 && _sp.y >= y0 && _sp.y <= y1) out.push(u);
    }
    return out;
  }
  function buildingsInRect(state, x0, y0, x1, y1, filter) { // by the middle of their plots
    const out = []; if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0];
    for (const b of state.buildings.values()) if (filter(b) && toScreen(b.x + b.w / 2, .2, b.y + b.h / 2, _sp) && _sp.x >= x0 && _sp.x <= x1 && _sp.y >= y0 && _sp.y <= y1) out.push(b);
    return out;
  }
  function viewCorners() { // ground points of the 4 viewport corners (for the minimap)
    const r = canvas.getBoundingClientRect(), out = [];
    for (const [fx, fy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) out.push(pickGround(r.left + fx * r.width, r.top + fy * r.height) || { x: cam.x, y: cam.y });
    return out;
  }

  // ---------- frame ----------
  let slowT = 0, lowQ = 0, upT = 0, smokeT = 0; const _sm = new THREE.Vector3();
  applyBudget();
  function reset(state) {
    impacts.reset();
    shown.buckets.clear();
    plumes.clear();
    tracks.reset();
    vegetation.clear();
    for (const rec of bRecs.values()) if (rec.mesh) scene.remove(rec.mesh);
    bRecs.clear(); uRecs.clear(); gatePoses.clear(); halls.clear(); joinRush = 90; bridges.clear(); settleWalls(); wallsAt = new Map(); fallen.length = 0; knocked.clear(); siegeView.clear(); life.clear(); herds.clear(); holes.clear(); vfx.clear(); for (const a of stuck) a.at = -99; aN = 0; mN = 0; mapVersionSeen = -1; stateSeen = state;
    canalSeen='';canalPaintT=0;
    selUnits = new Set(); selBuilding = 0; setGhost(null); shapeGround(state);
    terrain.footprint.paint(bRecs);   // no shade of the last game's houses
  }
  // ---------- goods in store: the stockpile and the granary lie open, and each shows what lies in it and in no other (stores.js) ----------
  const stored = {}; let storedSeen = '';
  function goodsView(state) {
    const all = []; let seen = '';
    for (const b of state.buildings.values()) {
      if (!YARDS[b.type]) continue;
      const rec = bRecs.get(b.id);
      if (!rec?.mesh || !(rec.complete || b.raisedAt == null)) continue; // nothing to see in a store that is still going up
      all.push([b, rec]);
    }
    for (const a of all) {
      const [b, rec] = a, share = shareOf(b.type, b.goods);
      const d = camera.position.distanceTo(rec.mesh.position), level = detailMode === 'max' || d < 15 * lodScale ? 0 : d < 40 * lodScale ? 1 : 2, plain = ultra && level > 0 && d > 22 * lodScale;
      a.push(share, level, plain); seen += plain + b.id + '@' + b.x + ',' + b.y + ',' + (b.rot || 0) + ',' + (b.cells || 1) + ',' + level + JSON.stringify(share);
    }
    if (all.length) seen += !!getStored('wood');
    if (seen === storedSeen) return;
    storedSeen = seen;
    for (const k in stored) stored[k].begin();
    for (const [b, rec, share, yard, plain] of all) {
      const bed = b.cells > 1 ? yardBeds(yardKey(b), YARDS[b.type]) : YARDS[b.type], { floor, pads } = bed, turn = (b.rot || 0) * Math.PI / 2, c = Math.cos(turn), s = Math.sin(turn), { x, y, z } = rec.mesh.position;
      const laid = layOut(b.type, share, bed);
      for (const [n, [good, bay, layer]] of laid.entries()) {
        const own = getStored(good), item = own || getCarry(good); if (!item) continue;
        // under twenty pixels the last one does; the middle one of a tray of dates still has thousands of triangles (Ultra)
        const level = plain && item.lo ? item.tiny ? 3 : 2 : !yard && own?.mid && good === 'dates' && laid[n + 1]?.[1] === bay ? 1 : yard; // of a basket under another one hardly a date is seen
        const k = own ? 1 : 1.4, I = stored[good + level + (own ? '' : '~')] ||= new Inst(scene, [item.geo, item.mid, item.lo, item.tiny][level] || item.geo, item.mat, 32, { cast: true, receive: true });
        const [px, pz] = pads[bay], odd = Math.sin(bay * 7.3 + layer * 2.9 + b.id);
        I.put(I.next(), x + px * c + pz * s, y + floor + layer * RISE[good] * k, z - px * s + pz * c, turn + (layer % 2) * Math.PI / 2 + odd * .035, k, k, k);
      }
    }
    for (const k in stored) stored[k].end();
  }
  // ---------- armoury view (Stronghold): hovering an armoury turns it see-through and shows what is inside ----------
  let hoverStore = 0, ghosted = null; const ghostMats = new Map(), storeInst = {};
  const ghostOf = (m) => { let g = ghostMats.get(m); if (!g) { g = m.clone(); g.transparent = true; g.opacity = 0.22; g.depthWrite = false; ghostMats.set(m, g); } return g; };
  function setSeeThrough(rec, on) {
    if (!rec || !rec.mesh) return;
    crowns.clear(rec.b, on);
    if (Array.isArray(rec.mesh.material)) { const m = rec.mesh.material; m[1] = on ? ghostOf(m[0]) : m[0]; return; } // tower: roof only
    rec.mesh.traverse((o) => { if (!o.isMesh) return; if (on) { o.userData.solid = o.userData.solid || o.material; o.material = ghostOf(o.userData.solid); } else if (o.userData.solid) o.material = o.userData.solid; });
  }
  function storeView(state) {
    for (const k in storeInst) storeInst[k].begin();
    const hb = hoverStore && state.buildings.get(hoverStore), rec = hb && bRecs.get(hb.id);
    if (ghosted && ghosted !== rec) { setSeeThrough(ghosted, false); ghosted = null; }
    if (hb && rec && TOWERS[hb.type]) { // tower: lift the roof so the archers on the platform show
      if (ghosted !== rec) { setSeeThrough(rec, true); ghosted = rec; }
    } else if (hb && rec && STORES[hb.type] && !YARDS[hb.type]) {
      if (ghosted !== rec) { setSeeThrough(rec, true); ghosted = rec; }
      let n = 0; for (const b of state.buildings.values()) if (b.type === hb.type && b.owner === hb.owner) n++;
      const a = (hb.rot || 0) * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), cx = hb.x + hb.w / 2, cz = hb.y + hb.h / 2;
      // one pile per 10 units (this building's share of the total). Every good gets its own patch of the 4x4 floor and
      // stacks only on itself: dates on dates, bread on bread. The stacks grow taller until every good fits its patch.
      const items = [];
      for (const r of STORES[hb.type].goods) {
        const amount = Math.max(0, Math.floor((state.res[r] || 0) / Math.max(1, n))); if (!amount) continue;
        const I=goodsBatch(storeInst,r,cx,0,cz,true);
        if(!I)continue;
        if(!I.geom.boundingBox)I.geom.computeBoundingBox();
        const {min,max}=I.geom.boundingBox;
        // Even a turned bundle must stay inside its own 0.44-tile cell.
        const radius=Math.hypot(Math.max(-min.x,max.x),Math.max(-min.z,max.z));
        items.push({I,p:Math.ceil(amount/10),scale:Math.min(1.25,.214/radius),base:min.y,height:max.y-min.y});
      }
      const total = items.reduce((t, it) => t + it.p, 0);
      if (total > 48) for (const it of items) it.p = Math.max(1, Math.floor(it.p * 48 / total));
      let L = 1; while (L < 8 && items.reduce((t, it) => t + Math.ceil(it.p / L), 0) > 16) L++;
      let cell0 = 0;
      for (const it of items) {
        const cells = Math.min(16 - cell0, Math.ceil(it.p / L)); if (cells <= 0) break;
        for (let j = 0; j < Math.min(it.p, cells * L); j++) {
          const cell = cell0 + (j % cells), layer = Math.floor(j / cells), lx = ((cell % 4) - 1.5) * 0.44, lz = (Math.floor(cell / 4) - 1.5) * 0.44;
          const {scale,height,base}=it;
          it.I.put(it.I.next(),cx+lx*ca+lz*sa,.06+(layer*height-base)*scale,
            cz-lx*sa+lz*ca,a+(cell%3)*.4,scale,scale,scale);
        }
        cell0 += cells;
      }
    } else if (ghosted) { setSeeThrough(ghosted, false); ghosted = null; }
    for (const k in storeInst) storeInst[k].end();
  }

  // ---------- wheat fields (the 12 tiles around each wheat farm's house; growth state lives on the building) ----------
  const crops = {}; let cropMats = null; // stage + distance -> Inst; the pictures arrive a moment after the first frame
  cropMaterials(WIND, (mats) => { cropMats = mats; });
  const fieldSoil = new Inst(scene, soilTile(), terrain.soilMat, 128, { receive: true, order: 1 });
  let fieldYard = null, fieldBank = null; // packed earth under the farmhouse, edge to edge with the fields
  function plant(stage, far, x, z, yaw, y, h, c) {
    const kind = stage === 'hedge' || stage === 'flush' ? 'tea' : 'wheat';
    const I = crops[stage + far] ||= new Inst(scene, cropShapes[stage](far), cropMats[kind], 48, { color: true, cast: stage === 'hedge' || stage === 'wheat', receive: true });
    const j = I.next(); I.put(j, x, y, z, yaw, 1, h, 1); I.color(j, c[0], c[1], c[2]);
  }
  // ---------- date groves: a palm on every field tile; the bunches under the crown swell from green to amber ----------
  let grovePalm = null, groveDates = null;
  // the cypresses in the courts of the monuments and in the gardens, once the building itself stands
  let cypresses = null;
  function courtView() {
    const plant = !cypresses && getProp('cypress');
    if (plant) cypresses = new GroveBatch(scene, Inst, plant);
    if (!cypresses) return;
    cypresses.begin();
    for (const { b, mesh, real, complete } of bRecs.values()) {
      if (!COURT_TREES[b.type] || !mesh || !real || !(complete || b.raisedAt == null)) continue;
      for (const t of courtTrees(b)) { const s = t.h / cypresses.height; cypresses.put(cypresses.next(), t.x, t.y, t.z, t.yaw, s, s, s); }
    }
    cypresses.end();
  }
  const groveBunch = () => { // Fallback bunches for the earlier orchard.
    const parts = []; let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.5, bx = Math.cos(a) * 0.3, bz = Math.sin(a) * 0.3;
      const st = new THREE.CylinderGeometry(0.01, 0.01, 0.34, 4).toNonIndexed(); st.rotateZ(1.0); st.rotateY(-a); st.translate(bx * 0.55, 0.0, bz * 0.55); parts.push(st);
      for (let i = 0; i < 16; i++) { const d = new THREE.IcosahedronGeometry(0.045, 0); d.scale(0.85, 1.35, 0.85); const r = rnd() * 0.08, q = rnd() * 6.283; d.translate(bx + Math.cos(q) * r, -0.04 - rnd() * 0.18 + r * 0.6, bz + Math.sin(q) * r); parts.push(d); }
    }
    for (const g of parts) g.deleteAttribute('uv');
    return mergeGeometries(parts);
  };
  const _dGreen = [0.62, 0.74, 0.2], _dRipe = [0.95, 0.45, 0.08];
  const GROVE_H = 0.68, GROVE_CROWN = 0.5; // grove palms are smaller than wild ones; the bunches hang where the fronds spring from the trunk
  const _gold = [1, 1, 1], _green = [0.56, 0.9, 0.5], _shoot = [0.4, 0.86, 0.34], _stub = [0.96, 0.92, 0.84], _plucked = [0.8, 0.84, 0.82];
  const between = (a, b, t, k = 1) => [(a[0] + (b[0] - a[0]) * t) * k, (a[1] + (b[1] - a[1]) * t) * k, (a[2] + (b[2] - a[2]) * t) * k];
  function fieldsView(state) {
    fieldSoil.begin(); for (const k in crops) crops[k].begin();
    if (!fieldYard && cropMats) fieldYard = new Inst(scene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cropMats.yard, 32, { receive: true, order: 1 });
    if (fieldYard) fieldBank ||= new Inst(scene, bankRing(), cropMats.yard, 32, { receive: true });
    fieldYard?.begin(); fieldBank?.begin();
    if (!grovePalm && getProp('palm')) {
      const pr=getProp('datepalm')||getProp('palm');
      grovePalm=pr.grove?new GroveBatch(scene,Inst,pr):new Inst(scene,pr.geo,pr.mat,96,{cast:true});
      if(!pr.grove)groveDates=new Inst(scene,groveBunch(),new THREE.MeshLambertMaterial({color:0xffffff}),96,{color:true,cast:true});
    }
    if (grovePalm) { grovePalm.begin(); groveDates?.begin(); }
    for (const b of state.buildings.values()) {
      const def = BUILDINGS[b.type]; if (!def || !def.fields || !b.fields) continue;
      if (b.type === 'datefarm') {
        for (let i = 0; i < b.fields.length; i++) {
          const f = b.fields[i], cx = f.x + 0.5 + (hash(f.x, f.y + 7) - 0.5) * 0.16, cz = f.y + 0.5 + (hash(f.y, f.x + 3) - 0.5) * 0.16, g = f.g;
          if (!grovePalm) continue;
          const s = GROVE_H * (0.94 + hash(f.x + 5, f.y) * 0.12), yaw = hash(f.x, f.y) * 6.283;
          grovePalm.put(grovePalm.next(), cx, 0, cz, yaw, s, s, s, g);
          if (!groveDates || g < 0.08) continue; // old asset fallback only
          const k = 0.45 + 0.55 * Math.min(1, g), t = g >= 1 ? 1 : Math.max(0, (g - 0.4) / 0.6) * 0.7, d = groveDates.next();
          groveDates.put(d, cx, 1.85 * s * GROVE_CROWN, cz, yaw, s * k, s * k, s * k);
          groveDates.color(d, _dGreen[0] + (_dRipe[0] - _dGreen[0]) * t, _dGreen[1] + (_dRipe[1] - _dGreen[1]) * t, _dGreen[2] + (_dRipe[2] - _dGreen[2]) * t);
        }
        continue;
      }
      fieldYard?.put(fieldYard.next(), b.x + b.w / 2, 0.016, b.y + b.h / 2, 0, b.w - 2 + 0.04, 1, b.h - 2 + 0.04);
      const turn = (b.rot || 0) % 2 * Math.PI / 2, tea = b.type === 'teafarm'; // the drills run the same way over the whole farm
      const dx = camera.position.x - b.x - b.w / 2, dz = camera.position.z - b.y - b.h / 2, far = detailMode !== 'max' && dx * dx + dz * dz + camera.position.y ** 2 > (24 * lodScale) ** 2;
      if (b.w === 4 && b.h === 4) fieldBank?.put(fieldBank.next(), b.x + 2, 0.012, b.y + 2, 0, 1, 1, 1);
      for (const f of b.fields) {
        const cx = f.x + 0.5, cz = f.y + 0.5, g = Math.min(1, f.g), k = 0.93 + hash(f.x + 11, f.y + 5) * 0.14, yaw = turn + (hash(f.x, f.y + 23) < 0.5 ? Math.PI : 0);
        fieldSoil.put(fieldSoil.next(), cx, 0.025, cz, turn, 1, 1, 1);
        if (!cropMats) continue;
        if (tea) {
          plant('hedge', far, cx, cz, yaw, 0.01, 0.94 + 0.06 * g, between(_plucked, _gold, g, k));
          if (g > 0.25) plant('flush', far, cx, cz, yaw, 0.01 - 0.065 * (1 - (g - 0.25) / 0.75), 1, between(_plucked, _gold, g, k)); // pushes out of the hedge
        } else if (g <= 0.02) plant('stubble', far, cx, cz, yaw, 0.02, 1, between(_stub, _stub, 0, k));
        else if (g < 0.5) plant('shoots', far, cx, cz, yaw, 0.015, 0.18 + 0.82 * g * 2, between(_shoot, _green, g * 2, k));
        else { const t = (g - 0.5) * 2; plant('wheat', far, cx, cz, yaw, 0.012, 0.74 + 0.26 * t, between(_green, _gold, Math.min(1, t * 1.05) ** 1.4, k)); }
      }
    }
    fieldSoil.end(); fieldYard?.end(); fieldBank?.end(); for (const k in crops) crops[k].end();
    if (grovePalm) { grovePalm.end(); groveDates?.end(); }
  }

  function frame(state,dt,perfDt,fraction=0){
    if(developing)return;
    if(eye && photo.pending)photo.draw(()=>renderFrame(state,dt,perfDt,fraction,true),vw,vh,pixelRatio);
    else renderFrame(state,dt,perfDt,fraction,false);
  }
  function renderFrame(state, dt, perfDt, fraction, takingPhoto) { // dt: animation time (0 when paused), perfDt: real frame time
    if (!gpuReady) return; // the GPU device is still being set up (a few frames at start)
    if (state !== stateSeen) reset(state);
    if (state.team) TEAMS = state.team;
    const t0 = performance.now(); clock += dt;
    if (dunes.data) windWay.value.set(...dunes.data.wind); // smoke, dust, flames and rain all go down the map's one wind
    const blown = dunes.shape(state); if (blown) { if (blown === 'map') mapVersionSeen = -1; else floraBuildings = -1; sun.shadow.needsUpdate = true; } // sand cleared for a building moves the plants on it, not the ground's paint
    if (state.mapVersion !== mapVersionSeen) { mapVersionSeen = state.mapVersion; paintTerrain(state); rebuildFlora(state); }
    else if (flora && (state.buildings.size !== floraBuildings || state.map.marble && !flora.marble0 && bareMarble())) rebuildFlora(state); // shrubs clear out of new buildings
    syncBuildings(state);
    syncCanals(state, dt);
    animateParts(state, dt);
    applyCamera(impacts.frame(perfDt,!!eye||dt<=0));
    if (budgetMode !== particleMode()) applyBudget();
    vfx.view(cam, reducedMotion());
    camR.setFromMatrixColumn(camera.matrixWorld, 0); camU.setFromMatrixColumn(camera.matrixWorld, 1);
    if(!takingPhoto)applyPendingRatio();
    const projectedHeight=renderer.domElement.height*(eye?Math.tan(Math.PI/10)/Math.tan(camera.fov*Math.PI/360):1);
    lodScale = Math.max(0.8, Math.min(2.7, projectedHeight / 1080))*quality.lod;
    if(!takingPhoto)terrain.stream(state,cam,projectedHeight*quality.lod,lowQ || (profile==='Low' && detailMode!=='max'),
      detailMode==='max' || profile==='Cinematic',performance.now()/1000);
    if(detailMode==='max'||(!lowQ&&profile!=='Low'&&cam.dist<25*lodScale)){
      loadSurfaces(true);loadInlay(true);
      civic.sharpen();
    }
    updateBuildingLods();
    if (ghostWaits && getModel(ghostWaits.type)) setGhost(ghostWaits);
    for (const rec of bRecs.values()) assembly(rec,state.time);
    crowns.frame(state, eye || cam, detailMode === 'max'); halls.frame(state, gatePoses, dt); prepare(joinRush > 0 ? 12 : 2); if (joinRush > 0) joinRush--;
    bridges.frame(dt, detailMode === 'max'); raiseWalls(state, dt);
    const burning=plumes.frame(state,camera,clock,lowQ?'Low':profile,projectedHeight);
    siegeView.frame(state,dt,plumes.active,audio);
    atmosphere.frame(state,cam,camera,clock,detailMode === 'max' ? Infinity : 18*lodScale,lowQ,profile,sun,burning);
    ultra?.light(sun,skyLight,atmosphere.globe,atmosphere.hour);
    wantGrowth();growth.frame(state,cam,camera,lodScale);post.close(growth.on);
    ultra?.frame(state,cam,camera,lodScale,{*values(){yield* bRecs.values();yield* crowns.records();yield* halls.records();yield* bridges.records();}},wallGrowth?null:Object.assign({},...allWalls().map((kit,i)=>Object.fromEntries(Object.entries(kit).map(([k,v])=>[k+i,v])))),machines.batches);
    houses?.frame(state,eye,dt);if(ultra&&houses?.within)ultra.dials.contact.value=0; // a room has lights of its own: the sun's fine shadows end at its walls
    banners.frame(state,dt,cam,lowQ||profile==='Low',deckOf,k=>k.ark?arkFlag:raised(k)?.standard);
    civic.frame(state, bRecs, camera.position, detailMode === 'max' ? Infinity : 22 * lodScale);
    machines.begin(camera,detailMode==='max'?Infinity:projectedHeight*quality.lod,
      detailMode!=='max'&&(lowQ||profile==='Low'));
    syncTrebuchets(state,Math.min(.0499,fraction));
    syncUnits(state, perfDt, Math.min(.0499, fraction), dt);
    machines.end(); yards.frame(state,dt>0?seatTimber:null);
    tracks.frame(state,cam,dt,lowQ||profile==='Low');
    flowers?.frame(camera,lodScale,!lowQ&&profile!=='Low'&&!growth.on);
    const maximum=detailMode==='max',compact=!maximum&&(lowQ||profile==='Low');
    const treePixels=projectedHeight*(maximum?1.65:quality.lod);
    for(const batch of [palCore,palArm,bridgeI]){
      batch?.lodPick?.(camera.position,maximum?Infinity:PROP_LOD_FAR*lodScale,treePixels);
    }
    const allowance=maximum||takingPhoto?890000:Math.round(375000*quality.lod);
    const fadeTime=takingPhoto||compact?0:perfDt;
    civic.greenery?.frame(camera,treePixels,compact,allowance,scene.fog.far,fadeTime);
    for (const n in flora) {
      if(flora[n] instanceof GroveBatch)flora[n].frame(camera,treePixels,compact,allowance,scene.fog.far,fadeTime);
      // A bare rock's light version strays by less than a pixel at a third of that distance, so Ultra takes it sooner; leaves keep the full one longer.
      else flora[n].lodPick?.(camera.position,maximum?Infinity:PROP_LOD_FAR*lodScale*(ultra&&!flora[n].geom?.attributes.uv?.3:1),projectedHeight*quality.lod);
    }
    smokeT += dt;
    if (smokeT > 0.25) { smokeT = 0;
      for (const rec of bRecs.values()) { // chimney smoke / bath steam while the building is working
        const md = rec.mesh && getModel(rec.mk); if (!md || !md.smoke || !md.smoke.length) continue;
        const b = rec.b, def = BUILDINGS[b.type], busy = b.owner ? true : def.workers ? !!(b.worker && state.units.has(b.worker)) : true;
        if (!busy || b.type === 'bathhouse' && !bathOpen(state, b)) continue; // no steam over a bath without water
        for (const c of md.smoke) {
          _sm.copy(c.at); rec.mesh.localToWorld(_sm);
          if (c.kind === 'steam') { if (Math.random() < 0.6) FX.steam(_sm.x, _sm.y, _sm.z); }
          else if (c.kind === 'wisp') { if (Math.random() < .4) FX.smoke(_sm.x, _sm.y, _sm.z, false, .36); } // a kettle of pitch
          else FX.smoke(_sm.x, _sm.y, _sm.z);
        }
      }
      for (const b of state.buildings.values()) { // buildings on fire, and burning pitch (realm.js)
        if(plumes.active.has(b.id)){
          if(b.fire){
            const height=BUILDING_H[homeModel(b)]||1;
            for(let k=b.w>1?2:1;k--;)if(Math.random()<.8)FX.smoke(b.x+b.w*(.3+Math.random()*.4),height+.7,b.y+b.h*(.3+Math.random()*.4),true,.8+b.w*.22);
            if(Math.random()<.35)FX.embers(b.x+b.w*.5,height*.8,b.y+b.h*.5,1,b.w*.7);
          }
          continue;
        }
        if (b.lit && b.lit <= state.time) { FX.fire(b.x + 0.2 + Math.random() * 0.6, 0.25, b.y + 0.2 + Math.random() * 0.6); FX.fire(b.x + 0.2 + Math.random() * 0.6, 0.35, b.y + 0.2 + Math.random() * 0.6); if (Math.random() < 0.3) FX.smoke(b.x + 0.5, 0.8, b.y + 0.5, true, 0.8); }
        if (b.type === 'blacksmith' && !b.fire && !plumes.active.has(b.id + '/forge') && forging(state, b)) { const h = hearthOf(b); FX.torch(h.x, h.y, h.z); } // small flames where the fluid ones are off or far
        if (!b.fire) continue;
        const H = BUILDING_H[homeModel(b)] || 1; for (let k = 0; k < 1 + b.w; k++) FX.fire(b.x + 0.2 + Math.random() * (b.w - 0.4), H * (0.35 + Math.random() * 0.5), b.y + 0.2 + Math.random() * (b.h - 0.4));
        FX.smoke(b.x + b.w * (0.3 + Math.random() * 0.4), H, b.y + b.h * (0.3 + Math.random() * 0.4), true, 1 + b.w * 0.2);
      }
      for (const u of state.units.values()) if (u.lt) { const r = uRecs.get(u.id); if (r) { const [x, y, z] = torchPos(u, r.f, r.x, r.h, r.y); FX.torch(x, y, z); } }
      if (state.singed > state.time) for (const u of state.units.values()) if (u.singe > state.time && Math.random() < .75) FX.torch(u.x + (Math.random() - .5) * .16, unitH(state, u) + .22 + Math.random() * .2, u.y + (Math.random() - .5) * .16);
      if (state.aflame > state.time) for (const u of state.units.values()) if (u.burn > state.time) FX.fire(u.x, unitH(state,u)+.2, u.y, .7);
      if (state.storm > state.time && weatherFx()) FX.storm(reducedMotion() ? .4 : 1); // sand on the move through the view
      for (const rec of bRecs.values()) { // the last course is laid · men at their trade · pitch burnt into the ground
        const b = rec.b, rising = construction(b, state.time) < 1;
        if (rec.rising && !rising && b.type !== 'road' && b.type !== 'canal') {
          const x=b.x+b.w/2,z=b.y+b.h/2,top=shown.top(b);
          FX.complete(x,z,b.w,b.h,top);
          audio?.complete(x,z,top);
        }
        rec.rising = rising;
        if (b.lit && b.lit <= state.time && !rec.charred) { rec.charred = true; FX.scorch(b.x + .5, b.y + .5, 1.5, 30); }
        const trade = TRADES[b.type], hand = trade && b.worker && state.units.get(b.worker);
        if (hand && hand.anim === 'work' && Math.random() < .45) FX.work(trade, hand.x, unitH(state, hand) + (trade === 'flour' ? .5 : .1), hand.y, hand.dir);
      }
      for (const u of state.units.values()) if (UNITS[u.kind].worm && u.anim === 'work') { const x = u.x + Math.cos(u.dir) * 1.5, z = u.y + Math.sin(u.dir) * 1.5; FX.work('earth', x, duneH(x, z) + .06, z, u.dir + Math.random() * 6.3); if (Math.random() < .3) FX.dust(x, duneH(x, z) + .1, z, 2, .6, .45); }
      for (const b of state.buildings.values()) if (!plumes.active.has(b.id) && b.hp < b.maxHp * 0.5 && Math.random() < 0.6) { // damaged: smoke, and fire once badly hurt
        const x = b.x + 0.2 + Math.random() * (b.w - 0.4), y = (BUILDING_H[homeModel(b)] || 1) * (0.5 + Math.random() * 0.3), z = b.y + 0.2 + Math.random() * (b.h - 0.4);
        FX.smoke(x, y, z, true, 0.8 + b.w * 0.15); if (b.hp < b.maxHp * 0.25) { FX.fire(x, y - 0.1, z); FX.fire(x + 0.15, y - 0.15, z - 0.1); }
      } }
    holes.frame(state, dt, clock);
    stepArrows(state, dt, Math.min(.0499,fraction));
    nockFire.draw(FX, cam, clock, Math.max(.12, 1 - daylight.value), reducedMotion());
    if (!lowQ && profile !== 'Low') { const dark = Math.max(.07, 1 - daylight.value); for (const p of burning) FX.glow(p.x, p.z, p.width * 4.2, p.amount * dark * .3 * (1 + .1 * Math.sin(clock * 11 + p.seed) + .07 * Math.sin(clock * 23))); }
    shown.buckets.step(dt,audio,cam);
    vfx.step(dt, scene.fog, sun, skyLight); stepMarkers(perfDt);
    const sb = !eye && selBuilding && state.buildings.get(selBuilding);
    frameGroup(eye ? { buildings: new Map() } : state);
    if (sb && selGroup) { selBox.visible = false; selMat.color.setHex(0xffe27a); } else if (sb) { selBox.visible = true; frameBuilding(sb); selMat.color.setHex(sb.owner === PLAYER ? 0xffe27a : 0xff7a5a); } else selBox.visible = false;
    if (sb && sb.rally) { // rally flag + dashed line from the building
      rallyFlag.visible = rallyLine.visible = true; rallyFlag.position.set(sb.rally[0], duneH(sb.rally[0], sb.rally[1]), sb.rally[1]);
      flutter(rallyFlag.userData.flag.geometry, clock);
      const P = rallyLine.geometry.attributes.position; P.setXYZ(0, sb.x + sb.w / 2, 0.08, sb.y + sb.h / 2); P.setXYZ(1, sb.rally[0], 0.08, sb.rally[1]); P.needsUpdate = true; rallyLine.computeLineDistances();
    } else rallyFlag.visible = rallyLine.visible = false;
    prevRings.begin();
    if (preview) { for (const [x, y] of preview) { const j = prevRings.next(); prevRings.put(j, x, 0.07 + duneH(x, y), y, 0, 1, 1, 1); drape(prevRings, j, x, y); }
      let cx = 0, cy = 0; for (const [x, y] of preview) { cx += x; cy += y; } cx /= preview.length; cy /= preview.length;
      prevArrow.visible = true; prevArrow.position.set(cx + Math.cos(previewFace) * 0.9, 0.08 + duneH(cx, cy), cy + Math.sin(previewFace) * 0.9); prevArrow.rotation.y = -previewFace - Math.PI / 2;
    } else prevArrow.visible = false;
    prevRings.end();
    discs.mesh.visible=rings.mesh.visible=wormRings.mesh.visible=bars.mesh.visible=markers.mesh.visible=!eye;
    canalWaterTime.value = clock; if (terrain.setTime) terrain.setTime(clock);
    dunes.frame(cam, { weather: weatherFx(), low: !!lowQ || profile === 'Low', wet: state.rainUntil > state.time || state.snowUntil > state.time ? 1 : 0, photo: !!eye });
    storeView(state);
    goodsView(state);
    fieldsView(state);
    courtView();
    cypresses?.frame(camera,treePixels,compact,allowance,scene.fog.far,fadeTime);
    if(grovePalm instanceof GroveBatch)grovePalm.frame(camera,treePixels,compact,allowance,scene.fog.far,fadeTime);
    // shadow map: redrawn every other frame (units' shadows trail by at most one frame), every frame
    // when it is being measured. Redrawing it more often while the game is slow would only slow it further. Between redraws the old map and its matrix stay consistent with each other.
    sun.shadow.needsUpdate = renderer.shadowMap.enabled && (takingPhoto || !!bench || (frameNo & 1) === 0);
    if(cascades && sun.castShadow)cascades.frame(cam.dist,sun.shadow.needsUpdate,ultra&&!takingPhoto&&!bench&&renderer.shadowMap.enabled?frameNo:-1,spare);
    stats.syncMs = performance.now() - t0;
    const r0 = performance.now(); gpuBegin(!takingPhoto && !trial && (resMode === 'auto' || resMode === 'smooth') && (frameNo & 3) === 0);
    // Poses and LODs can change which meshes are live on every frame.
    // Hide them after synchronization, then restore exactly those meshes.
    const hide=bench && STEPS[bench.i].hide;
    const hidden=hide?parts(hide).filter(o=>o?.visible):null;
    if(hidden)for(const o of hidden)o.visible=false;
    paceFrame(takingPhoto);
    try {
      if (pitchI) pitchPool.lay(pitchTiles, ditchOf, state.time);
      // Lake, shadows and view are drawn from the same standing scene: place everything once, not again for each of them.
      scene.updateMatrixWorld();scene.matrixWorldAutoUpdate=false;
      sight.mirror=terrain.water.eye;sight.mask=terrain.water.sight;
      sight.follow(cascades&&sun.castShadow?cascades:null,camera,shine.subVectors(sun.target.position,sun.position));
      terrain.water.paint(renderer,camera,terrain,clock,
        houses?.sealed?0:reflectionSize(quality,cam.dist,lowQ || !terrain.ground.visible,detailMode==='max'),state.navVersion,
        ultra&&!takingPhoto&&!bench&&(frameNo&3)!==3,!!(takingPhoto||bench)); // in Ultra the shadow maps have the other three of four frames (cascades.js)
      drawScene();paceShot();
    } finally {
      scene.matrixWorldAutoUpdate=true;
      if(hidden)for(const o of hidden)o.visible=true;
      gpuEnd();
    }
    stats.renderMs = performance.now() - r0;
    if(!takingPhoto)spare=spareOnly??relief(stats.syncMs+stats.renderMs);
    stats.calls = renderer.info.render.drawCalls; stats.tris = renderer.info.render.triangles;
    if(takingPhoto)return;
    if (bench) benchFrame(perfDt);
    if (trial) return;
    dynRes(perfDt);
    // last resort: shadows off if the game still crawls (under 25 fps for 4 s) with the resolution already at its floor.
    // Single hitches (loading a model, rebuilding the map) and the first seconds after start don't count.
    upT += perfDt;
    if (shadowMode === 'auto' && !bench && upT > 8 && perfDt < 0.25 && !lowQ) {
      slowT = perfDt > 0.04 ? slowT + perfDt : Math.max(0, slowT - perfDt * 0.5);
      if (slowT > 4 && (resMode !== 'auto' && resMode !== 'smooth' || pixelRatio <= (resMode === 'smooth' ? range().lo : resLo()) + 1e-3)) { lowQ = 1; slowT = 0; renderer.shadowMap.enabled = false; sun.castShadow = false; applyBudget(); }
    }
  }
  // ---------- dynamic resolution ('auto') ----------
  // Judged once a second. With the GPU timer (most desktop Chrome / Edge / Firefox): scale toward ~11.5 ms of GPU work
  // per frame (drawn pixels grow with the square of the ratio). Without it: from the frame interval, aiming at 60 fps;
  // each step is checked a second later: a step down that didn't help means the CPU is the limit (undo it, hold 20 s),
  // a step up that made frames late is undone and not tried again for a minute.
  const dyn = { t: 0, n: 0, sum: 0, gpu: [], time: 0, hold: 0, ceil: 9, ceilT: 0, lastUp: -99, probe: null, pending: null };
  const median = (a) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
  // A new pixel ratio resizes the canvas, and resizing clears what is on it: done after the frame was drawn, the screen
  // shows that empty canvas for one frame (a flash). So the change waits and is applied at the start of the next frame,
  // before anything is drawn.
  function setRatio(r) { if (resMode === 'auto') r = Math.min(resHi(), Math.round(r / RES_STEP) * RES_STEP); dyn.pending = Math.abs(r - pixelRatio) < 1e-3 ? null : r; }
  function applyPendingRatio() { if (dyn.pending == null) return; const r = dyn.pending; dyn.pending = null; renderer.setPixelRatio(pixelRatio = r); resize(); }
  function dynRes(perfDt) {
    dyn.time += perfDt;dyn.last = perfDt * 1000;
    if (resMode === 'smooth' && !bench && !document.hidden) { const r = steady.frame(perfDt, pixelRatio, range(), pacer?.on && pacer.waiting > 2); if (r !== null) setRatio(r); return; }
    if (resMode !== 'auto' || bench || perfDt > 0.25 || document.hidden) return;
    dyn.t += perfDt; dyn.n++; dyn.sum += perfDt;
    if (dyn.t < 1) return;
    const f = dyn.sum / dyn.n, g = dyn.gpu.length >= 2 ? median(dyn.gpu) : null;
    dyn.t = 0; dyn.n = 0; dyn.sum = 0; dyn.gpu.length = 0;
    if (dyn.time < 4) return; // let the first seconds (shader compiles, model uploads) settle
    const lo = resLo(), hi = Math.min(resHi(), dyn.ceilT > dyn.time ? dyn.ceil : 9), TARGET = 1 / 60;
    if (pixelRatio > hi + 1e-3) { setRatio(hi); return; } // moved to another screen
    if (g !== null) {
      const want = pixelRatio * Math.sqrt(11.5 / Math.max(0.5, g));
      // a step down blocks steps up for 15 s, and steps up come at most every 5 s: no see-saw between two sizes
      if (want < pixelRatio - RES_STEP * 0.5 && pixelRatio > lo + 1e-3) { setRatio(Math.max(lo, want, pixelRatio - 2 * RES_STEP)); dyn.lastUp = dyn.time + 10; }
      else if (want > pixelRatio + RES_STEP * 1.5 && pixelRatio < hi - 1e-3 && dyn.time - dyn.lastUp > 5) { dyn.lastUp = dyn.time; setRatio(Math.min(hi, pixelRatio + RES_STEP)); }
      return;
    }
    if (dyn.probe) {
      const p = dyn.probe; dyn.probe = null;
      if (p.dir < 0 && f > p.f * 0.96) { setRatio(p.r); dyn.hold = dyn.time + 20; }
      else if (p.dir > 0 && f > Math.max(TARGET, p.f) * 1.12) { setRatio(p.r); dyn.ceil = p.r; dyn.ceilT = dyn.time + 60; }
      return;
    }
    if (dyn.hold > dyn.time) return;
    if (f > TARGET * 1.15 && pixelRatio > lo + 1e-3) { dyn.probe = { dir: -1, r: pixelRatio, f }; setRatio(Math.max(lo, pixelRatio - RES_STEP)); }
    else if (f < TARGET * 1.06 && pixelRatio < hi - 1e-3 && dyn.time - dyn.lastUp > 6) { dyn.lastUp = dyn.time; dyn.probe = { dir: 1, r: pixelRatio, f }; setRatio(Math.min(hi, pixelRatio + RES_STEP)); }
  }
  // ---------- graphics benchmark (Options → Measure graphics) ----------
  // GPU time per frame from the timer-query extension where the browser offers it, CPU time of the render call,
  // draw calls and triangles; each step hides one part of the scene to see what it costs.
  const meter=gpuMeter(renderer);
  let measurements;
  function gpuBegin(sample) {
    renderer.info.reset();
    meter.begin(bench?bench.t>=bench.settle:sample);
  }
  function gpuEnd() {
    // Capture the destination of this query before advancing to the next
    // benchmark step. A late reply must not contaminate the next sample.
    const dest=bench?measurements:null;
    meter.end(ms=>{
      if(kept)ms=cardTime(ms,renderer.backend.timestampQueryPool?.render?.timestamps?.values(),dyn.last);
      stats.gpuMs=ms;
      if(dest){
        const n=++dest.gpuSamples;
        dest.gpuMs=((dest.gpuMs||0)*(n-1)+ms)/n;
      }else{
        if(resMode==='smooth')steady.timed(ms);
        dyn.gpu.push(ms);
        if(dyn.gpu.length>60)dyn.gpu.shift();
      }
    });
  }
  const instOf = (...xs) => xs.flatMap((x) => (!x ? [] : x instanceof Inst ? [x.mesh] : x instanceof ChunkInst || x instanceof GroveBatch ? x.meshes : Array.isArray(x) ? x.flatMap((y) => instOf(y)) : typeof x === 'object' && !x.isObject3D ? Object.values(x).flatMap((y) => instOf(y)) : [x]));
  function parts(group) {
    if(group==='terrain')return [...dunes.meshes,terrain.ground,terrain.skirt,terrain.dio,terrain.cliff,water];
    if(group==='nature')return instOf(palms,rocks,flora);
    if(group==='buildings')return [...bRecs.values()].map(r=>r.mesh).concat(crowns.meshes,halls.meshes,bridges.meshes,civic.meshes,banners.meshes,
      instOf(atmosphere.lamp,atmosphere.glass,atmosphere.halo,walls,arms,palCore,palArm,wallFloor,
        ...allWalls(),storeInst,stored,canalI,bridgeI,fieldSoil,fieldYard,fieldBank,crops,grovePalm,groveDates,cypresses));
    if(group==='people'){
      const units=instOf(uInst,discs,shadowBlobs,carry,carryP,bars,rings,wormRings,markers);
      eachUnitInst(I=>{if(I.n)units.push(I.mesh);});
      for(const I of poses.active)units.push(I.mesh);
      return units.concat(life.meshes,regalia.meshes,ranks.meshes,wagons.meshes,machines.meshes,spades.meshes);
    }
    return [...scene.children.filter(c=>c.userData.vfx),fire,...instOf(...missiles.batches,stones,pots,...hewn),...siegeView.meshes];
  }
  const STEPS = [
    { name: 'Everything, shadows on', shadows: true },
    { name: 'Everything, shadows off', shadows: false },
    { name: 'No ground or water', shadows: false, hide: 'terrain' },
    { name: 'No palms or rocks', shadows: false, hide: 'nature' },
    { name: 'No buildings or walls', shadows: false, hide: 'buildings' },
    { name: 'No people', shadows: false, hide: 'people' },
    { name: 'No effects', shadows: false, hide: 'effects' },
  ];
  let bench = null;
  function benchStep() {
    const st = STEPS[bench.i], prev = STEPS[bench.i - 1]; applyShadows(st.shadows);
    bench.settle = !prev || prev.shadows !== st.shadows ? 2.0 : 0.6; // switching shadows rebuilds the materials' pipelines: let that finish
    bench.t0 = performance.now(); bench.last = bench.t0; bench.t = 0; bench.dts = []; bench.cpu = []; bench.calls = 0; bench.tris = 0;
    measurements={gpuSamples:0,gpuMs:null};
    if (bench.onStep) bench.onStep(bench.i, STEPS.length, st.name);
  }
  function benchFrame() { // wall-clock time, so a throttled (hidden) tab still finishes
    const now = performance.now(), dt = (now - bench.last) / 1000; bench.last = now; bench.t = (now - bench.t0) / 1000;
    if (bench.t < bench.settle) return;                                   // let the new setting settle first
    bench.dts.push(dt * 1000); bench.cpu.push(stats.renderMs + (stats.syncMs || 0)); bench.calls = Math.max(bench.calls, stats.calls); bench.tris = Math.max(bench.tris, stats.tris);
    if (bench.t < bench.settle + 3) return;
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN), st = STEPS[bench.i], ms = avg(bench.dts);
    bench.rows.push(Object.assign(measurements,{ name:st.name, samples:bench.dts.length, ...distribution(bench.dts),
      fps:1000/ms, frameMs:ms, cpuMs:avg(bench.cpu), calls:bench.calls, tris:bench.tris }));
    if (++bench.i < STEPS.length) return benchStep();
    applyShadows(shadowMode === 'off' ? false : shadowMode === 'on' ? true : !lowQ);
    const info = { gpu: backendName(), size: `${renderer.domElement.width}×${renderer.domElement.height}`, pixelRatio, profile, aa, lightPass, gpuTimer:bench.rows.some(row=>row.gpuMs!==null) };
    const done = bench.done, rows = bench.rows.map(row=>({...row})); bench = null; done({ rows, info });
  }
  function resize() {
    vw = canvas.clientWidth || window.innerWidth; vh = canvas.clientHeight || window.innerHeight;
    const ratio = resMode === 'auto' ? Math.min(resHi(), Math.max(resLo(), pixelRatio)) : resMode === 'smooth' ? Math.min(range().hi, Math.max(range().lo, pixelRatio)) : fullRatio();
    if (pixelRatio !== ratio) renderer.setPixelRatio(pixelRatio = ratio);
    renderer.setSize(vw, vh, false); camera.aspect = vw / vh; camera.updateProjectionMatrix();
  }
  resize(); applyCamera();

  return {
    _dbg: { scene, renderer, post, sight, get sun(){return sun;}, get cascades(){return cascades;}, get spare(){return spare;}, set spare(on){spareOnly=on;}, get pacer(){return pacer;}, terrain, vfx, plumes, poses, fallen, siegeView, civic, life, herds, atmosphere, regalia,banners,camera, get flora() { return flora; }, get bRecs() { return bRecs; }, set lodNear(d) { lodNear2 = d * d; }, set lodMid(d) { lodMid2 = d * d; }, get growth(){return growth;}, set propFar(d) { PROP_LOD_FAR = d; } }, // for headless checks
    deviceLost, ready: gpuInit.then(() => resize()),
    /** The land, the first buildings and the units stand ready: what the menu shows behind it, and what a battle begins with. */
    opening:[groundReady,initialModels,initialModels.then(unitsArrived)], get backend() { return backendName(); },
    setOverlay:createOverlay(scene),
    setSound(value){audio=value;},
    setEye(value) {
      eye=value;
      if(!eye){photo.cancel();if(developing)developing.drop=true;}
      resize();applyCamera();
    },
    capture:photo.capture,develop,
    /** Golden light around some men: they have learned something. */
    praise(units){for(const u of units)FX.promoted(u.x,duneH(u.x,u.y),u.y);},
    aimEye(){if(eye)applyCamera();}, // before the arms are laid to it
    hideUnit(id){unseen=id||0;}, palmAt, bundle:()=>getCarry('wood'), footing:(state,x,y)=>standH(state,x,y)||duneH(x,y),
    ownStump(i){if(i!=null)ownStumps.add(i);else if(ownStumps.size){ownStumps.clear();floraBuildings=-1;}},
    keepPalm(state,i){if(i==null){if(wholePalms.size)floraBuildings=-1;wholePalms.clear();}else if(!wholePalms.has(i))wholePalms.set(i,state.map.trees[i]);},
    /** The arms, the axe and the cut of the first-person woodcutter, fetched when somebody first steps into one. */
    cutter(){return cutterView||=again(()=>import('./woodcutter-view.js')).then(m=>m.createCutterView({scene,camera,fx:FX,ground:duneH})).catch(e=>{cutterView=null;throw e;});},
    /** The rooms of the town's buildings, for whoever walks about in it. */
    interiors(){return housesWork||=again(()=>import('./interiors.js')).then(m=>houses=m.createInteriors({renderer,scene,camera,records:bRecs,crowns:{of:b=>[...crowns.of(b),...halls.of(b)]},sun:()=>sun,sky:skyLight,assets:{getProp,getCarry,getStored},loadRelic,ground:(st,x,y)=>standH(st,x,y)||duneH(x,y),deckOf:(st,b)=>standH(st,b.x+b.w/2,b.y+b.h/2)})).catch(e=>{housesWork=null;throw e;});},
    cam, frame, resize, reset, handleEvents, pickGround, pickBuilding, pickUnit, unitsInRect, buildingsInRect, viewCorners, setGhost, offsetGhost, marker,
    wantModel, setSelection(units, buildingId, group = null) { selUnits = units; selBuilding = buildingId || 0; selGroup = group; },
    setHoverStore(id) { hoverStore = id || 0; },
    setPreview(slots, face) { preview = slots && slots.length ? slots : null; previewFace = face || 0; },
    lightOverride: atmosphere.setOverride, trial: trials,
    get scenery() { const d=dunes.data;
      return { ruinSites, cliffSites, duneSites: d ? d.sites.map((q) => { let i = 0; q.h.forEach((h, k) => { if (h > q.h[i]) i = k; }); const [x, y] = world(d.wind, q.s[i] / 256, q.t0 + i * .5); return { x, y, w: q.h[i] / 256 * q.s.length / 14 }; }) : [] }; },
    pan(right, fwd) { cam.x += Math.cos(cam.yaw) * right - Math.sin(cam.yaw) * fwd; cam.y += -Math.sin(cam.yaw) * right - Math.cos(cam.yaw) * fwd; },
    lookAt(x, y) { cam.x = x; cam.y = y; },
    projectGround(x,y,out){return toScreen(x,duneH(x,y)+.12,y,out);},
    toScreen(x, y, h = 0) { // tile coords -> client pixels (play-testing / tutorials)
      const v = new THREE.Vector3(x, h, y).project(camera), r = canvas.getBoundingClientRect();
      return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, visible: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
    },
    stats, get lowQuality() { return !!lowQ && shadowMode === 'auto'; },
    get resolution() { return resMode; }, get pixelRatio() { return pixelRatio; },
    get profile() { return kept?.profile||profile; },
    get fidelity() { return kept?'ultra':'high'; },
    get ultraOptions() { return tuned||savedUltra(); },
    // Why this machine cannot draw Ultra, or '' when it can.
    get ultraBlocked() {
      const b=renderer.backend,i=b?.adapterInfo||b?.adapter?.info||b?.device?.adapterInfo;
      return ultraBlocked({webgpu:!!b?.isWebGPUBackend,software:/swiftshader|llvmpipe|basic render/i.test([i?.vendor,i?.architecture,i?.description].join(' ')),
        textureSize:b?.device?.limits?.maxTextureDimension2D||0,memory:navigator.deviceMemory||8,mobile:/Android|iPhone|iPad/.test(navigator.userAgent)});
    },
    // Resolves with '' once the mode is drawn, or with the reason it could not be. The game never stops for it.
    setFidelity(mode,options=null) {
      return ultraWork=ultraWork.catch(()=>{}).then(async()=>{             // one change that failed must not block the next
        if(mode!=='ultra'){if(kept){await drawCurtain();pacer?.start();}leaveUltra();saveFidelity('high');return '';}
        await gpuInit;
        const reason=this.ultraBlocked;
        if(reason)return reason;
        const next=ultraOptions(options||tuned||savedUltra());
        try{await enterUltra(next);}
        catch(e){console.warn('[Oasis Keep] Ultra Fidelity unavailable, staying in High.',e);leaveUltra();return 'Ultra could not be loaded. High stays on.';}
        saveFidelity('ultra');saveUltra(next);return '';
      });
    },
    get customProfile() {
      return aa!=='Auto'||lightPass!=='Auto'||!profileMatch(quality,{resolution:resMode,shadows:shadowMode,ao:aoMode,grade:gradeOn,detail:detailMode});
    },
    setProfile(name) {
      if(!Object.hasOwn(PROFILES,name))return;
      if(kept){leaveUltra();saveFidelity('high');}                                // a preset belongs to High
      profile=name;
      quality=PROFILES[name];
      try { localStorage.setItem('oasiskeep.profile',profile); } catch {}
      lowQ=0;
      this.setDetail('auto');
      this.setShadows(quality.shadows);
      this.setResolution(quality.resolution);
      this.setGrade(quality.grade);
      this.setAO(quality.ao);
      this.setEffects('Auto','Auto');
    },
    get detail() { return detailMode; },
    setDetail(mode) { detailMode = mode === 'max' ? 'max' : 'auto'; try { localStorage.setItem('oasiskeep.detail', detailMode); } catch (e) { /* storage blocked */ } applyDetail(); applyBudget(); },
    get shadowSize() { return sun.shadow.mapSize.x; },
    get cascadeSizes() { return sun.castShadow?cascades?.sizes||[sun.shadow.mapSize.x]:[]; },
    setResolution(mode) {
      resMode = RESOLUTIONS.includes(mode) ? mode : 'auto'; try { localStorage.setItem('oasiskeep.resmode', resMode); } catch (e) { /* storage blocked */ }
      steady.reset(); slowT = 0; upT = 0; Object.assign(dyn, { hold: 0, ceilT: 0, probe: null, lastUp: -99, time: 0 }); setRatio(fullRatio()); // applied before the next frame is drawn
    },
    get shadows() { return shadowMode; },
    get ao() { return aoMode; },
    get aa(){return aa;},get lightPass(){return lightPass;},
    setEffects(filter,light){
      if(!AA_METHODS.includes(filter)||!LIGHT_PASSES.includes(light))return;
      aa=filter;lightPass=light;post.retry();
      try{
        localStorage.setItem('oasiskeep.aa',filter);localStorage.setItem('oasiskeep.traces',light);
      }catch{}
    },
    setAO(mode) {
      if (!AO_MODES.includes(mode)) return;
      aoMode=mode; post.retry();
      try { localStorage.setItem('oasiskeep.ao',mode); } catch {}
    },
    get grade() { return gradeOn ? 'on' : 'off'; },
    setGrade(on) { gradeOn = !!on; try { localStorage.setItem('oasiskeep.grade', on ? 'on' : 'off'); } catch (e) { /* storage blocked */ } },
    setShadows(mode) {
      shadowMode = mode; try { localStorage.setItem('oasiskeep.shadows', mode); } catch (e) { /* storage blocked */ }
      if (mode !== 'off' && lowQ) { lowQ = 0; slowT = 0; upT = 0; applyBudget(); }
      applyShadows(mode === 'on' || (mode === 'auto' && !lowQ));
    },
    // run the graphics benchmark: onStep(i, n, name) per step, resolves with { rows, info }
    benchmark(onStep) { return new Promise((done) => { bench = { i: 0, rows: [], done, onStep }; benchStep(); }); }, get vfxCount() { return vfx.count; }, vfx,
  };
}
