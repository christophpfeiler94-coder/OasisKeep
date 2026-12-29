// The oasis's own water in anything a mason can build: tanks, pools, troughs, wells and jars. Waves, the bending of light, the
// colour that depth takes away, the net of sunlight on the bed and the sky on the surface are those of render-water.js. The bed is
// not: every basin brings its own floor. Lengths are in tiles, and the world's position does it all, so sheets may lie at any
// height, be merged and be turned.
import * as THREE from 'three';
import { attribute, cameraPosition, positionWorld, modelWorldMatrix, uv, vec2, vec3, vec4, float, mix, clamp, smoothstep, length, normalize,
  max, min, exp, sin, cos, atan, dot, refract, reflect, dFdx, dFdy, mat2 } from 'three/tsl';
import { waves, liquid, dielectric, waterNormal, viewNormal, waterField, lightDirection } from './render-water.js';
import { daylight, lamplight } from './light-field.js';
import { rainAmount } from './building-detail.js';
import { civicLayer, civicPreview, civicDetail } from './civic-materials.js';
import { fountainGeometry } from './render-fountain.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// What lies under the water: pictures of the shared set (tools/civic/layers.json) laid over the world, `size` tiles a repeat.
const laid = (n, size, tint) => q => civicLayer(n, q.div(size)).mul(vec3(...tint));
// Silt gathers in drifts, more of it the higher `much`.
const silted = (bed, much) => q => {
  const drift = waterField().sample(q.mul(.19)).r.mul(.6).add(waterField().sample(q.yx.mul(.43)).g.mul(.4));
  return mix(bed(q), civicLayer(66, q.div(.8)).mul(vec3(.80, .74, .60)), smoothstep(.62 - much * .3, .78 - much * .3, drift).mul(.85));
};
export const FLOORS = {
  stone: silted(laid(67, .5, [.84, .80, .74]), .35),   // laid field stones, for a farmer's tank
  paved: silted(laid(48, .62, [.95, .92, .86]), .12),  // squared slabs, for the pool of a great court
  lime: silted(laid(104, .8, [.60, .55, .45]), .25),   // burnt lime gone dark with age, for troughs, channels and cisterns
  glazed: laid(50, .62, [.92, .84, .82]),              // small turquoise tiles, no two of one tone, for fountains and gardens
  dark: () => vec3(.055, .045, .032),                  // no light comes back from it: a well, a pail
};

// A level sheet for basinWater: round ({ r, n }), w by d, or whatever a `rim` of points [x, z] encloses, turned by `turn`. `shore` is the
// distance to the kerb: it runs evenly from the rim to the middle, so a handful of triangles carry it. `uv` is the place in the basin. All in tiles.
export function basinSheet({ r, n = 24, rim, w, d, turn = 0 }) {
  const pos = [], shore = [], index = [], c = Math.cos(turn), s = Math.sin(turn), put = (x, z, far) => { pos.push(x * c - z * s, 0, x * s + z * c); shore.push(far); };
  if (r) rim = Array.from({ length: n }, (_, i) => [r * Math.cos(2 * Math.PI * i / n), r * Math.sin(2 * Math.PI * i / n)]);
  if (rim) {
    const m = rim.length, side = ([x, z], [u, v]) => Math.abs(x * v - z * u) / Math.hypot(u - x, v - z);
    put(0, 0, Math.min(...rim.map((p, i) => side(p, rim[(i + 1) % m]))));
    rim.forEach(([x, z], i) => { put(x, z, 0); index.push(0, 1 + (i + 1) % m, 1 + i); });
  } else {
    const m = Math.min(w, d) / 2, x = w / 2, z = d / 2;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { put(i * x, j * z, 0); put(i * (x - m), j * (z - m), m); }
    for (let i = 0; i < 8; i += 2) { const j = (i + 2) % 8; index.push(i, i + 1, j, j, i + 1, j + 1); }
  }
  const g = new THREE.BufferGeometry(), at = shore.flatMap((_, i) => [pos[3 * i], pos[3 * i + 2]]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => +(i % 3 === 1)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at, 2)); g.setAttribute('shore', new THREE.Float32BufferAttribute(shore, 1)); g.setIndex(index);
  return g;
}

// floor: (q) => colour of the bed at the world's point q (x, z) that the bent ray reaches. depth: of the water. silt: 0 clear as in a palace,
// 1 as brown as a ditch. jets: { r, n, turn } n jets strike the water on a circle round the middle of the basin, r a number or a node. shore: false
// for sheets without that attribute. flow: true where the sheet's attribute `flow` says which way the water runs, in tiles a second (channelSheet).
export function basinWater(clock, { floor, depth = .12, silt = 0, jets, shore = true, flow = false } = {}) {
  const mat = liquid(), p = positionWorld.xz, V = normalize(cameraPosition.sub(positionWorld)), field = waterField(), rot = mat2(.8, -.6, .6, .8);
  const footprint = max(length(dFdx(p)), length(dFdy(p))), fine = smoothstep(.006, .05, footprint).oneMinus();
  // the waves of the open water are longer than a tank: the same ones, smaller
  const q = flow ? p.sub(attribute('flow', 'vec2').mul(clock)) : p;                        // the ripples are carried along, the bed stays
  const wave = waves(q.mul(2.3), clock.mul(1.35), fine), warped = q.add(wave.xy.mul(.09));
  const a = field.sample(warped.mul(.93).sub(clock.mul(vec2(.031, .012)))), b = field.sample(rot.mul(warped).mul(1.57).add(clock.mul(vec2(.022, -.043))));
  let slope = wave.xy.mul(.62).add(a.rg.sub(.5).add(rot.mul(b.rg.sub(.5)).mul(.72)).mul(.15).mul(fine)), beaten = float(0);
  const kerb = shore ? attribute('shore', 'float') : float(1);
  if (jets) { // rings run out from the foot of every jet; one is worked out and turned round the circle
    const l = uv(), step = 2 * Math.PI / jets.n, at = atan(l.y, l.x).sub(jets.turn || 0), k = at.div(step).round().mul(step).add(jets.turn || 0);
    const off = l.sub(vec2(cos(k), sin(k)).mul(jets.r)), d = length(off).max(.001), ring = sin(d.mul(96).sub(clock.mul(11))).mul(smoothstep(.24, .02, d)).mul(fine);
    slope = slope.add(modelWorldMatrix.mul(vec4(off.x, 0, off.y, 0)).xz.div(d).mul(ring).mul(.13));
    const foam = Math.min(.055, .3 * (jets.r >= 0 ? jets.r : 1)); // smaller in a small basin
    beaten = smoothstep(foam, foam * .15, d.add(a.a.sub(.5).mul(foam * .55)));
  }
  const N = waterNormal(slope), f = dielectric(N, V), R = reflect(V.negate(), N), ray = refract(V.negate(), N, float(1 / 1.333));
  const path = float(depth).div(max(.6, ray.y.negate())), bed = p.add(ray.xz.mul(path)).sub(slope.mul(.05));
  // Red goes first and blue stays in clear water; silt swallows the blue instead. A basin is shallow, so its water counts for more than the oasis's.
  const take = mix(vec3(-2.40, -1.27, -.94), vec3(-1.9, -2.3, -3.4), silt), through = exp(take.mul(path.add(depth * .73)).mul(1.9 + 1.6 * silt));
  const light = (flow ? bed.sub(p).add(q) : bed).add(lightDirection.xz.mul(depth * .55)).add(wave.xy.mul(.16));
  const net = field.sample(light.mul(.62).add(clock.mul(vec2(.034, .016)))).b.add(field.sample(rot.mul(light).mul(.53).sub(clock.mul(vec2(.023, .018)))).b).sub(.57)
    .mul(.95 * (1 - .75 * silt)).mul(daylight).mul(rainAmount.mul(.85).oneMinus()).mul(fine.mul(.8).add(.2));
  const wall = smoothstep(-.02, .5 * depth + .02, kerb).mul(.42).add(.58);                 // the sides keep the sky off the bed
  const lit = floor(bed).mul(vec3(.80, .88, .90)).mul(net.add(.92)).mul(wall);
  const body = mix(mix(vec3(.020, .165, .185), vec3(.045, .285, .262), Math.exp(-1.3 * depth)), vec3(.105, .088, .052), silt);
  const wetline = smoothstep(.012, .002, kerb.sub(wave.z.sub(.5).mul(.006)));                 // where it laps at the kerb
  mat.normalNode = viewNormal(N);
  mat.colorNode = mix(mix(body, lit, through).mul(wetline.mul(.35).oneMinus()), vec3(.74, .84, .80), beaten.mul(.8)).mul(f.oneMinus());
  const sky = mix(vec3(.81, .75, .60), vec3(.098, .39, .66), smoothstep(.06, .78, R.y)).mul(mix(vec3(.045, .1, .22), vec3(1), daylight));
  mat.emissiveNode = sky.mul(f).add(lamplight().mul(.25));
  const dx = dFdx(N), dy = dFdy(N);
  mat.roughnessNode = clamp(float(.132).add(min(.12, dot(dx, dx).add(dot(dy, dy)).mul(.38))).add(fine.oneMinus().mul(.135)).add(rainAmount.mul(.086)).add(beaten.mul(.25)), .11, .53);
  return mat;
}

// Water falling free, from a lip or a jet: glassy, with threads of white that are drawn out on the way.
export function fallingWater(clock) {
  const mat = liquid(), along = uv().y, thread = waves(vec2(uv().x.mul(5), along.mul(3.2).sub(clock.mul(5.5))), clock, float(1)).z.sub(.32).mul(1.9).clamp(0, 1).mul(along.mul(.75).add(.25));
  mat.side = THREE.DoubleSide; mat.transparent = true; mat.depthWrite = false;
  mat.colorNode = mix(vec3(.16, .40, .44), vec3(.80, .90, .88), thread); mat.opacityNode = thread.mul(.38).add(.46); mat.emissiveNode = vec3(.15, .24, .22).mul(daylight).mul(thread.mul(.8).add(.2));
  return mat;
}

// One tile's worth of channel, its water running toward [x, z].
export function channelSheet([x, z], pace = .32) {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  g.setAttribute('flow', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [x * pace, z * pace]).flat(), 2));
  return g;
}
// Water that leaves a spout along +x and falls: 1 wide, 1 out and 1 down, to be stretched. It has a body, and draws together on the way.
export function spoutFall() {
  const pos = [], v = [], index = [], n = 8, m = 10;
  for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
    const t = i / m, a = Math.PI * j / n, slim = 1 - .34 * t;
    pos.push(t + .16 * Math.sin(a) * slim, -t * t + .02 * Math.sin(a) * (1 - t), -.5 * Math.cos(a) * slim); v.push(j / n * .6, t);
    if (i < m && j < n) { const u = i * (n + 1) + j; index.push(u, u + n + 1, u + 1, u + 1, u + n + 1, u + n + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(v, 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
// Foam and rings where falling water strikes: a sheet that lies just above the water, uv from -1 to 1 round the place.
export const splashSheet = () => { const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2 - 1, u.getY(i) * 2 - 1); return g; };
export function splashWater(clock) {
  const mat = liquid(), l = uv(), d = length(l), churn = waterField().sample(positionWorld.xz.mul(2.6).add(clock.mul(vec2(.21, -.17)))).a.sub(.5).add(waterField().sample(positionWorld.zx.mul(4.1).sub(clock.mul(vec2(.13, .24)))).a.sub(.5));
  const foam = smoothstep(.5, .12, d.add(churn.mul(.75))), rings = smoothstep(.55, 1, sin(d.mul(26).sub(clock.mul(9)).add(churn.mul(2)))).mul(smoothstep(1, .3, d)).mul(.3);
  mat.transparent = true; mat.depthWrite = false; mat.roughness = .5;
  mat.colorNode = vec3(.80, .88, .85); mat.opacityNode = foam.mul(.82).max(rings).mul(smoothstep(1, .8, d)); mat.emissiveNode = vec3(.09, .11, .11).mul(daylight);
  return mat;
}

// The water of a building: a list of basins in the measures of its model, k its scale in the game. A basin is { x, y, z } and a shape as in
// basinSheet, with floor (a name in FLOORS or a function), depth and silt. bowl { y, r } is a raised bowl in its middle, from which `jets` jets
// arch over its lip and come down `reach` from the middle. Basins that are alike share one mesh and one material.
// falls: sheets of water { x, y, z, w wide } that leave a lip and come down `drop` lower and `run` further on, toward z unless turned (turn, about
// the vertical); bow lifts them off a slope they glide down, else they drop freely. They share the jets' mesh.
export function fallSheet({ w, run, drop, bow, turn = 0 }, k) {
  const g = new THREE.PlaneGeometry(1, 1, 4, 8), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const across = p.getX(i), t = .5 - p.getY(i);                              // from the lip (0) to the foot (1)
    p.setXYZ(i, across * w * k, (bow === undefined ? -drop * t * t : -drop * t) * k, (run * t) * k);
    if (bow) { const l = Math.hypot(run, drop); p.setY(i, p.getY(i) + bow * run / l * k); p.setZ(i, p.getZ(i) + bow * drop / l * k); }
    u.setXY(i, (across + .5) * Math.max(.6, w), t);
  }
  g.computeVertexNormals(); return g.rotateY(turn);
}
export function basinShapes(list, k, falls = []) {
  const alike = new Map(), arcs = [], [o] = list, place = (g, b, y) => g.translate((b.x - o.x) * k, (y - o.y) * k, (b.z - o.z) * k);
  const size = b => ({ ...b, r: b.r && b.r * k, rim: b.rim?.map(([x, z]) => [x * k, z * k]), w: b.w * k, d: b.d * k });
  for (const b of list) {
    const { floor = 'lime', depth = .12 / k, silt = 0, bowl, jets = 0, reach = 0 } = b, key = [floor, depth, silt, jets, reach].join();
    if (!alike.has(key)) alike.set(key, { sheets: [], look: { floor: FLOORS[floor] || floor, depth: depth * k, silt, jets: jets && { r: reach * k, n: jets, turn: -Math.PI / jets } } });
    const { sheets } = alike.get(key); sheets.push(place(basinSheet(size(b)), b, b.y));
    if (bowl) { const g = place(basinSheet({ r: bowl.r * k }), b, bowl.y); g.attributes.uv.array.fill(9); sheets.push(g); } // out of the reach of the jets' rings
    for (let i = 0; i < jets; i++) {
      // up out of the spout, over the bowl's lip and down: two halves of one parabola
      const top = bowl.y + .115 / k, rise = .065 / k;
      const down = fountainGeometry().scale(reach / .23 * .72 * k, (top - b.y) * k, .55 * 1.5), up = fountainGeometry().scale(-reach / .23 * .28 * k, rise * k, .55 * 1.5);
      down.translate(reach * .28 * k, 0, 0); up.translate(reach * .28 * k, (top - rise - b.y) * k, 0);
      for (const g of [up, down]) arcs.push(place(g.rotateY(2 * Math.PI * (i + .5) / jets), b, b.y));
    }
  }
  for (const f of falls) arcs.push(place(fallSheet(f, k), f, f.y));
  return { at: new THREE.Vector3(o.x, o.y, o.z).multiplyScalar(k), sheets: [...alike.values()].map(({ sheets, look }) => ({ geo: mergeGeometries(sheets), look })), jets: arcs.length ? mergeGeometries(arcs) : null };
}
export function basinParts(list, k, clock, falls) {
  civicPreview(); civicDetail();
  const { at, sheets, jets } = basinShapes(list, k, falls), part = (node, geo, mat) => ({ node, pivot: at.clone(), geo, mat: [mat, mat], shadow: false });
  return [...sheets.map(({ geo, look }, i) => part('water' + i, geo, basinWater(clock, look))), ...jets ? [part('jets', jets, fallingWater(clock))] : []];
}
