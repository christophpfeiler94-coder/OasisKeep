// The moving water of the date grove (tools/civic/datefarm.py, whose measures are repeated here, 10 units a tile): a tank lined with
// turquoise, the ribbon that falls from its lip, the runnel round the yard and the basins being watered. x to the right, y up, z to the front.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, cameraPosition, positionWorld, uv, float, vec2, vec3, mix, smoothstep, length, abs, normalize } from 'three/tsl';
import { civicWater, fountainGeometry } from './render-fountain.js';
import { waves, liquid, dielectric, waterNormal, viewNormal } from './render-water.js';
import { daylight } from './light-field.js';
import { runnelLine, RUNNEL, POOLS } from './runnel-line.js';

const { loop: LOOP, half: HALF, level: LEVEL, pool: POOL_LEVEL, reach: POOL } = RUNNEL;
const FALL = { x: -9.92, y: 1.47, z: 6.75, run: .98 };
const TANK = { x: -7.1, z: 6.75, w: 3.36, d: 3.46, y: 1.56 };

// flow: how far the water has come, its place across (-1 to 1), foam under the fall, and whether it runs (1) or stands (0).
function runnel() {
  const line = runnelLine(), pos = [], flow = [], index = [], n = line.length;
  let start = 0; line.forEach(([x, z], i) => { if (Math.hypot(x + LOOP, z - FALL.z) < Math.hypot(line[start][0] + LOOP, line[start][1] - FALL.z)) start = i; });
  const step = i => Math.hypot(line[(i + 1) % n][0] - line[i % n][0], line[(i + 1) % n][1] - line[i % n][1]), run = new Array(n).fill(Infinity);
  for (const way of [1, -1]) { let d = 0; for (let k = 0; k < n; k++) { const i = (start + way * k + n * 2) % n; run[i] = Math.min(run[i], d); d += step(way > 0 ? i : (i + n - 1) % n); } }
  for (let i = 0; i <= n; i++) {
    const [x, z, ox, oz] = line[i % n], foam = Math.max(0, 1 - Math.hypot(x + LOOP, z - FALL.z) / 2.1);
    for (const v of [-1, -.5, 0, .5, 1]) { pos.push(x + ox * HALF * v, LEVEL, z + oz * HALF * v); flow.push(run[i % n], v, foam, 1); }
    if (i < n) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; index.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  return shape(pos, flow, index);
}
function basin([x, z]) {
  const pos = [x, POOL_LEVEL, z], flow = [0, 0, 0, 0], index = [];
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 10; pos.push(x + POOL * Math.cos(a), POOL_LEVEL, z + POOL * Math.sin(a)); flow.push(0, 1, 0, 0);
    index.push(0, 1 + (i + 1) % 20, 1 + i);
  }
  return shape(pos, flow, index);
}
function shape(pos, flow, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('_flow', new THREE.Float32BufferAttribute(flow, 4));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}
// A hand's depth of water over silt: brown where one looks into it, sky where one looks along it.
function silty(clock) {
  const mat = liquid(), p = positionWorld, d = cameraPosition.sub(p), V = normalize(d), flow = attribute('_flow', 'vec4');
  const close = smoothstep(4, 22, length(d)).oneMinus(), across = abs(flow.y);
  const q = waves(p.xz.mul(3.4), clock.mul(mix(.7, 1.5, flow.w)), close);
  const run = waves(vec2(flow.x.mul(1.5).sub(clock.mul(1.7)), flow.y.mul(1.1)), clock.mul(.8), close), drift = run.z.sub(.5).mul(2).mul(flow.w); // carried along by the water
  const slope = q.xy.mul(mix(.55, 1.25, flow.w)).add(run.xy.mul(flow.w).mul(.5));
  const N = waterNormal(slope), f = dielectric(N, V), churn = smoothstep(.12, .85, flow.z.add(drift.mul(.22)).add(q.z.sub(.5).mul(.5)).mul(flow.z.min(1)));
  const bed = mix(vec3(.040, .046, .030), vec3(.120, .092, .054), across.mul(across)).mul(q.z.mul(.9).add(.55));
  mat.transparent = true; mat.depthWrite = false;
  mat.normalNode = viewNormal(N);
  mat.colorNode = mix(bed, vec3(.70, .76, .70), churn).mul(f.oneMinus());
  mat.emissiveNode = mix(vec3(.12, .33, .48), vec3(.80, .79, .68), V.y.oneMinus()).mul(f.add(.012)).mul(daylight.mul(.91).add(.09));
  mat.opacityNode = smoothstep(.74, 1, across).oneMinus().mul(.86).max(churn.mul(.8));
  return mat;
}
// The ribbon from the lip: glassy, with threads of white that are drawn out as it falls.
function falling(clock) {
  const mat = liquid(), along = uv().y, thread = waves(vec2(uv().x.mul(5), along.mul(3.2).sub(clock.mul(5.5))), clock, float(1)).z.sub(.32).mul(1.9).clamp(0, 1).mul(along.mul(.75).add(.25));
  mat.side = THREE.DoubleSide; mat.transparent = true; mat.depthWrite = false;
  mat.colorNode = mix(vec3(.16, .40, .44), vec3(.80, .90, .88), thread); mat.opacityNode = thread.mul(.38).add(.46); mat.emissiveNode = vec3(.15, .24, .22).mul(daylight).mul(thread.mul(.8).add(.2));
  return mat;
}
export function groveWater(k, clock) {
  const part = (node, geo, mat) => ({ node, pivot: new THREE.Vector3(), geo: geo.scale(k, k, k), mat: [mat, mat], shadow: false });
  const { x, y, z, w, d } = TANK, sheet = new THREE.PlaneGeometry(w, d, 1, 1).rotateX(-Math.PI / 2).translate(x, y, z);
  const chute = new THREE.PlaneGeometry(1.5, .32, 1, 1).rotateX(-Math.PI / 2).rotateZ(.045).translate(-9.2, y - .035, FALL.z);
  const fall = fountainGeometry().scale(-FALL.run / .23, FALL.y - LEVEL, 11).translate(FALL.x, LEVEL, FALL.z);
  return [part('tank', mergeGeometries([sheet, chute]), civicWater(clock, false)), part('fall', fall, falling(clock)),
    part('runnel', mergeGeometries([runnel(), ...POOLS.map(basin)]), silty(clock))];
}
