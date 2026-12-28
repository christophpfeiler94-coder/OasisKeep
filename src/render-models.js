import { BUILDING_H } from './dimensions.js';
export { BUILDING_H };
import { paving } from './architecture.js';
import { cisternPreview } from './cistern-kit.js';
import { aqueductPreview } from './aqueduct-kit.js';
// Procedural low-poly models (merged, vertex-coloured BufferGeometries). Render agent.
import * as THREE from 'three';
import { PLAYER } from './defs.js';

export const TEAM = [0x2f6fd0, 0xc23a2e];
export const TEAM_DARK = [0x1f4a94, 0x8a241c];
export const TOWER_TOP = 2.02;

const C = {
  sand: 0xd9c49a, sandD: 0xb9a078, stone: 0xb8b0a2, stoneD: 0x8d867b, eStone: 0x9c8578, eStoneD: 0x73605a,
  wood: 0x8a5a2b, woodD: 0x5e3b1a, thatch: 0xc9a04a, mud: 0xcfa878, mudD: 0xa9855a, white: 0xf1ead8,
  dark: 0x2a2018, green: 0x4f8a35, greenD: 0x356a2a, soil: 0x6b4a2c, wheat: 0xe0b83a, gold: 0xe6b422,
  iron: 0x70747c, skin: 0xe2b08a, cloth: 0xb89a6a, teal: 0x2f9a8c, orange: 0xd9822b, red: 0xb5362a, straw: 0xd8c070,
};

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(),
  _s = new THREE.Vector3(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _c = new THREE.Color();

// part helpers: y is the BASE of the part
const box = (c, w, h, d, x, y, z, r) => ({ g: new THREE.BoxGeometry(w, h, d), c, p: [x, y + h / 2, z], r });
const cyl = (c, rt, rb, h, x, y, z, seg = 8, r) => ({ g: new THREE.CylinderGeometry(rt, rb, h, seg), c, p: [x, y + h / 2, z], r });
const cone = (c, rad, h, x, y, z, seg = 8, r) => ({ g: new THREE.ConeGeometry(rad, h, seg), c, p: [x, y + h / 2, z], r });
const sph = (c, rad, x, y, z, s) => ({ g: new THREE.SphereGeometry(rad, 8, 6), c, p: [x, y, z], s });
const dome = (c, rad, x, y, z) => ({ g: new THREE.SphereGeometry(rad, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), c, p: [x, y, z] });

export function merge(parts) {
  let n = 0; const gs = [];
  for (const pt of parts) { const g = pt.g.index ? pt.g.toNonIndexed() : pt.g; gs.push(g); n += g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  parts.forEach((pt, k) => {
    const g = gs[k], r = pt.r || [0, 0, 0], s = pt.s || [1, 1, 1];
    _e.set(r[0], r[1], r[2]); _q.setFromEuler(_e); _p.set(pt.p[0], pt.p[1], pt.p[2]); _s.set(s[0], s[1], s[2]);
    _m.compose(_p, _q, _s); _n.getNormalMatrix(_m); _c.set(pt.c);
    const gp = g.attributes.position, gn = g.attributes.normal;
    for (let i = 0; i < gp.count; i++, o += 3) {
      _v.fromBufferAttribute(gp, i).applyMatrix4(_m); pos[o] = _v.x; pos[o + 1] = _v.y; pos[o + 2] = _v.z;
      _v.fromBufferAttribute(gn, i).applyMatrix3(_n).normalize(); nor[o] = _v.x; nor[o + 1] = _v.y; nor[o + 2] = _v.z;
      col[o] = _c.r; col[o + 1] = _c.g; col[o + 2] = _c.b;
    }
    if (g !== pt.g) g.dispose(); pt.g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}

function flag(parts, team, x, y, z, hgt = 0.9) {
  parts.push(cyl(C.woodD, 0.025, 0.025, hgt, x, y, z, 5));
  parts.push(box(team, 0.36, 0.22, 0.03, x + 0.2, y + hgt - 0.26, z));
}
function merlons(parts, c, half, y, n, size = 0.2, hgt = 0.2) {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : -half + (2 * half * i) / (n - 1);
    parts.push(box(c, size, hgt, size, t, y, -half), box(c, size, hgt, size, t, y, half));
    if (i > 0 && i < n - 1) parts.push(box(c, size, hgt, size, -half, y, t), box(c, size, hgt, size, half, y, t));
  }
}
function hut(parts, wallC, roofC, w, h, d, x, z, roofH = 0.4) {
  parts.push(box(wallC, w, h, d, x, 0, z));
  parts.push({ g: new THREE.ConeGeometry(Math.max(w, d) * 0.78, roofH, 4), c: roofC, p: [x, h + roofH / 2, z], r: [0, Math.PI / 4, 0] });
  parts.push(box(C.dark, 0.16, 0.3, 0.02, x, 0, z + d / 2 + 0.005));
}
function shed(parts, wallC, roofC, x, z, team) { // lean-to workshop
  parts.push(box(wallC, 1.1, 0.6, 0.9, x, 0, z));
  parts.push(box(roofC, 1.3, 0.08, 1.1, x, 0.68, z, [0, 0, 0.22]));
  parts.push(box(wallC, 0.08, 0.86, 0.9, x - 0.5, 0, z));
  parts.push(box(C.dark, 0.2, 0.34, 0.02, x + 0.1, 0, z + 0.46));
  parts.push(box(team, 0.3, 0.1, 0.03, x + 0.1, 0.4, z + 0.46));
}

const builders = {
  // Immediate plot-sized previews while the baked masonry streams in.
  mausoleum:()=>[box(C.mud,3.8,.16,3.8,0,0,0),box(C.sandD,3.34,2.38,3.34,0,.16,0),
    cyl(C.mud,1.42,1.62,.29,0,2.54,0,12),dome(C.orange,1.37,0,2.83,0)],
  sultanhan:()=>[box(C.sand,6.94,.13,6.94,0,0,0),box(C.mud,6.72,1.72,2.5,0,.13,-2.14),
    ...[-1,1].flatMap(s=>[box(C.sandD,1.14,1.34,4.27,s*2.83,.13,1.13),box(C.mud,3,1.34,.4,s*1.72,.13,3.13)]),
    box(C.sand,2.1,2.57,.58,0,.13,3.02),box(C.mud,1.1,1.84,1.1,0,.13,.98),dome(C.teal,.47,0,1.97,.98)],
  ulughbeg:()=>[cyl(C.sand,2.92,2.96,.21,0,0,0,16),cyl(C.teal,2.77,2.77,2.42,0,.21,0,24),
    box(C.wood,.61,1.59,.18,0,2.63,-1.7),box(C.gold,.61,.16,3.3,0,3.29,-.23,[.41,0,0])],
  road: () => paving(), aqueduct: aqueductPreview, reservoir: cisternPreview,
  keep(t, td, st, stD) {
    const p = [box(st, 2.7, 1.5, 2.7, 0, 0, 0), box(stD, 2.8, 0.12, 2.8, 0, 1.5, 0)];
    merlons(p, st, 1.28, 1.62, 6, 0.22, 0.22);
    for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) {
      p.push(cyl(st, 0.36, 0.4, 2.1, x, 0, z, 8), cyl(stD, 0.44, 0.4, 0.14, x, 2.1, z, 8), cone(t, 0.44, 0.5, x, 2.24, z, 8));
    }
    p.push(box(st, 1.3, 2.7, 1.3, 0, 0, 0), box(stD, 1.5, 0.14, 1.5, 0, 2.7, 0));
    merlons(p, st, 0.64, 2.84, 3, 0.22, 0.2);
    p.push(box(C.dark, 0.5, 0.75, 0.04, 0, 0, 1.36), box(td, 0.7, 0.12, 0.06, 0, 0.8, 1.36));
    for (const x of [-0.75, 0.75]) p.push(box(t, 0.26, 0.6, 0.03, x, 0.7, 1.37));
    flag(p, t, 0, 2.84, 0, 1.0);
    return p;
  },
  tower(t, td, st, stD) {
    const p = [box(st, 1.6, 1.7, 1.6, 0, 0, 0), box(stD, 1.72, 0.1, 1.72, 0, 0, 0), box(stD, 1.9, 0.26, 1.9, 0, 1.7, 0)];
    merlons(p, st, 0.84, 1.96, 4, 0.24, 0.26);
    p.push(box(C.dark, 0.14, 0.4, 0.03, 0, 0.9, 0.81), box(C.dark, 0.03, 0.4, 0.14, 0.81, 0.9, 0));
    p.push(box(t, 0.5, 0.36, 0.03, 0, 1.2, -0.82), box(t, 0.03, 0.36, 0.5, -0.82, 1.2, 0));
    flag(p, t, -0.78, 1.96, -0.78, 0.9);
    return p;
  },
  gatehouse(t, td, st, stD) { // passage runs along Z by default (walls at +-X)
    const p = [box(st, 0.26, 1.5, 0.84, -0.37, 0, 0), box(st, 0.26, 1.5, 0.84, 0.37, 0, 0), box(st, 1.0, 0.5, 0.84, 0, 1.0, 0),
      box(stD, 1.06, 0.1, 0.9, 0, 1.5, 0), box(C.dark, 0.5, 0.2, 0.7, 0, 0.82, 0), box(C.woodD, 0.48, 0.5, 0.06, 0, 0.5, 0)];
    for (const x of [-0.42, 0, 0.42]) for (const z of [-0.36, 0.36]) p.push(box(st, 0.18, 0.2, 0.16, x, 1.6, z));
    p.push(box(t, 0.3, 0.26, 0.03, 0, 1.14, 0.43), box(t, 0.3, 0.26, 0.03, 0, 1.14, -0.43));
    return p;
  },
  stockpile(t) {
    const p = [box(C.sandD, 1.84, 0.06, 1.84, 0, 0, 0)];
    for (const [x, z] of [[-0.88, -0.88], [0.88, -0.88], [-0.88, 0.88], [0.88, 0.88]]) p.push(box(C.woodD, 0.08, 0.36, 0.08, x, 0, z));
    p.push(box(t, 0.22, 0.14, 0.03, 0.88, 0.36, 0.84));
    return p;
  },
  woodcutter(t) {
    const p = []; hut(p, C.wood, C.thatch, 0.9, 0.5, 0.8, -0.35, -0.3, 0.45);
    for (let i = 0; i < 3; i++) p.push(cyl(C.woodD, 0.08, 0.08, 0.7, 0.5, 0.0, 0.2 + i * 0.18, 6, [0, 0, Math.PI / 2]));
    p.push(cyl(C.wood, 0.08, 0.08, 0.7, 0.5, 0.15, 0.3, 6, [0, 0, Math.PI / 2]), cyl(C.wood, 0.08, 0.08, 0.7, 0.5, 0.15, 0.47, 6, [0, 0, Math.PI / 2]));
    p.push(cyl(C.woodD, 0.14, 0.16, 0.18, -0.4, 0, 0.55, 7), box(C.iron, 0.16, 0.1, 0.03, -0.38, 0.26, 0.55), box(C.wood, 0.03, 0.3, 0.03, -0.44, 0.16, 0.55, [0, 0, -0.5]));
    p.push(box(t, 0.26, 0.1, 0.03, -0.35, 0.36, 0.105));
    return p;
  },
  quarry(t) {
    const p = [box(C.stoneD, 1.7, 0.12, 1.7, 0, 0, 0), box(C.stone, 0.9, 0.34, 0.8, -0.35, 0.12, -0.35), box(C.stone, 0.5, 0.3, 0.5, -0.45, 0.46, -0.4),
      box(C.stoneD, 0.4, 0.3, 0.4, 0.45, 0.12, 0.5), box(C.stone, 0.36, 0.26, 0.36, 0.0, 0.12, 0.55)];
    p.push(cyl(C.woodD, 0.04, 0.05, 1.1, 0.5, 0.12, -0.4, 5), box(C.wood, 0.9, 0.05, 0.05, 0.2, 1.1, -0.4, [0, 0, 0.25]), box(C.dark, 0.02, 0.4, 0.02, -0.2, 0.62, -0.4), box(C.stone, 0.18, 0.16, 0.18, -0.2, 0.46, -0.4));
    p.push(box(t, 0.2, 0.14, 0.03, 0.62, 0.9, -0.4));
    return p;
  },
  marblequarry(t) {
    const p = [box(C.stoneD, 1.8, 0.1, 1.8, 0, 0, 0), box(C.white, 1.2, 0.5, 0.6, -0.2, 0.1, -0.55), box(C.white, 0.7, 0.4, 0.5, -0.4, 0.6, -0.6), box(C.white, 0.34, 0.24, 0.3, 0.32, 0.1, 0.52)];
    p.push(cyl(C.woodD, 0.03, 0.04, 1.0, 0.1, 0.1, 0.5, 5, [0, 0, -0.2]), cyl(C.woodD, 0.03, 0.04, 1.0, 0.55, 0.1, 0.5, 5, [0, 0, 0.2]), box(C.cloth, 0.55, 0.03, 0.45, -0.65, 0.55, 0.56), box(t, 0.18, 0.34, 0.03, -0.7, 0.55, 0.02));
    return p;
  },
  excavator(t) {
    const p = [box(C.sand, 2.8, 0.08, 2.8, 0, 0, 0), box(C.mud, 1.7, 0.9, 1.1, -0.2, 0.08, -0.75), box(C.mudD, 0.7, 0.75, 0.7, -0.2, 0.98, -0.95), box(C.cloth, 0.75, 0.04, 0.6, -0.2, 1.78, -0.95), box(C.dark, 0.26, 0.45, 0.03, -0.4, 0.08, -0.19)];
    p.push(box(C.woodD, 1.0, 0.06, 1.0, 0.65, 0.08, 0.45), box(C.dark, 0.76, 0.03, 0.76, 0.65, 0.13, 0.45));
    for (const s of [-1, 1]) p.push(cyl(C.wood, 0.03, 0.04, 1.1, 0.65 + s * 0.22, 0.1, 0.45, 5, [0, 0, s * 0.35]));
    p.push(box(t, 0.22, 0.5, 0.03, 0.44, 0.6, -0.18));
    return p;
  },
  granary(t) {
    const p = [cyl(C.white, 0.6, 0.66, 0.95, -0.2, 0, -0.15, 10), cone(C.thatch, 0.78, 0.6, -0.2, 0.95, -0.15, 10),
      cyl(C.white, 0.34, 0.38, 0.6, 0.55, 0, 0.5, 8), cone(C.thatch, 0.46, 0.4, 0.55, 0.6, 0.5, 8),
      box(C.dark, 0.2, 0.36, 0.03, -0.2, 0, 0.5)];
    p.push(box(t, 0.3, 0.1, 0.03, -0.2, 0.42, 0.52));
    return p;
  },
  datefarm(t) { // gray-box shed for the middle 2x2 (the grove palms around it are drawn separately)
    const p = [box(C.soil, 1.8, 0.05, 1.8, 0, 0, 0), box(C.straw, 1.2, 0.08, 0.9, -0.1, 0.62, -0.1)];
    for (const [x, z] of [[-0.62, -0.5], [0.42, -0.5], [-0.62, 0.3], [0.42, 0.3]]) p.push(box(C.woodD, 0.07, 0.62, 0.07, x, 0.05, z));
    p.push(cyl(C.wood, 0.16, 0.12, 0.16, -0.2, 0.05, -0.1, 7), sph(C.orange, 0.12, -0.2, 0.2, -0.1, [1, 0.5, 1]), cyl(C.wood, 0.14, 0.11, 0.14, 0.2, 0.05, 0.0, 7), sph(C.orange, 0.11, 0.2, 0.18, 0.0, [1, 0.5, 1]));
    p.push(box(t, 0.2, 0.26, 0.04, 0.55, 0.25, -0.5));
    return p;
  },
  teafarm(t) { // gray-box tea grower's hut for the middle 2x2
    const p = [box(C.soil, 1.8, 0.05, 1.8, 0, 0, 0), box(C.mud, 0.9, 0.55, 0.7, -0.2, 0.05, -0.25), box(C.mudD, 1.0, 0.08, 0.8, -0.2, 0.6, -0.25), box(C.dark, 0.18, 0.3, 0.03, -0.2, 0.05, 0.11)];
    p.push(box(C.wood, 0.5, 0.04, 0.4, 0.5, 0.3, 0.45), box(C.green, 0.44, 0.04, 0.34, 0.5, 0.34, 0.45), cyl(C.straw, 0.12, 0.1, 0.16, 0.15, 0.05, 0.6, 6), box(t, 0.2, 0.2, 0.06, 0.5, 0.3, -0.5));
    return p;
  },
  chaikhana(t) { // gray-box teahouse garden: three carpeted platforms, a pool, the samovar hut and two plane trees
    const p = [box(C.sand, 3.8, 0.06, 3.8, 0, 0, 0)];
    for (const [x, z] of [[-1.0, -0.2], [0.2, -1.1], [-0.4, 1.1]]) p.push(box(C.wood, 1.0, 0.22, 0.8, x, 0.06, z), box(t, 0.9, 0.04, 0.7, x, 0.28, z), box(C.woodD, 0.3, 0.12, 0.25, x, 0.32, z));
    p.push(box(C.teal, 0.5, 0.03, 2.6, 0.55, 0.06, 0.4), box(C.mud, 1.0, 0.9, 1.0, 1.3, 0.06, -1.3), box(C.wood, 1.1, 0.06, 0.5, 1.25, 0.8, -0.65));
    for (const [x, z] of [[-1.3, -1.3], [0.2, 0.1]]) p.push(cyl(C.woodD, 0.08, 0.12, 1.2, x, 0.06, z, 6), sph(C.green, 0.6, x, 1.45, z, [1, 0.7, 1]));
    return p;
  },
  wheatfarm(t) { // gray-box farmhouse for the middle 2x2 (the fields around it are drawn separately)
    const p = [box(C.soil, 1.8, 0.05, 1.8, 0, 0, 0), box(C.mud, 0.9, 0.55, 0.7, -0.2, 0.05, -0.25), box(C.straw, 1.0, 0.1, 0.8, -0.2, 0.6, -0.25), box(C.dark, 0.18, 0.3, 0.03, -0.2, 0.05, 0.11)];
    p.push(cyl(C.straw, 0.14, 0.16, 0.34, 0.55, 0.05, 0.45, 6), cyl(C.straw, 0.12, 0.14, 0.3, 0.25, 0.05, 0.6, 6), box(t, 0.2, 0.2, 0.06, 0.5, 0.3, -0.5));
    return p;
  },
  mill(t) {
    const p = [cyl(C.white, 0.42, 0.6, 1.3, 0, 0, -0.1, 8), cone(C.wood, 0.52, 0.5, 0, 1.3, -0.1, 8), box(C.dark, 0.2, 0.36, 0.03, 0, 0, 0.5)];
    p.push(cyl(C.woodD, 0.05, 0.05, 0.3, 0, 1.1, 0.42, 5, [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 4; i++) p.push({ g: new THREE.BoxGeometry(0.16, 1.5, 0.02), c: i % 2 ? C.cloth : C.sand, p: [0, 1.25, 0.6], r: [0, 0, i * Math.PI / 4 + 0.3] });
    p.push(box(C.cloth, 0.3, 0.2, 0.24, -0.6, 0, 0.55), box(t, 0.26, 0.1, 0.03, 0, 0.42, 0.52));
    return p;
  },
  bakery(t) {
    const p = [box(C.mud, 1.2, 0.7, 1.0, -0.2, 0, -0.2), box(C.mudD, 1.3, 0.08, 1.1, -0.2, 0.7, -0.2), box(C.dark, 0.2, 0.36, 0.03, -0.3, 0, 0.31),
      box(C.stoneD, 0.22, 0.6, 0.22, 0.2, 0.7, -0.5), box(C.dark, 0.14, 0.04, 0.14, 0.2, 1.3, -0.5), dome(C.mudD, 0.34, 0.6, 0, 0.55), box(C.dark, 0.16, 0.14, 0.03, 0.6, 0.02, 0.89)];
    p.push(box(t, 0.5, 0.06, 0.3, -0.3, 0.44, 0.45, [0.4, 0, 0]));
    return p;
  },
  hovel(t) {
    const p = [box(C.mud, 1.4, 0.6, 1.2, 0, 0, 0), box(C.mudD, 1.5, 0.07, 1.3, 0, 0.6, 0), box(C.mud, 0.6, 0.36, 0.6, -0.3, 0.67, -0.2), box(C.mudD, 0.68, 0.06, 0.68, -0.3, 1.03, -0.2),
      box(C.dark, 0.2, 0.36, 0.03, 0.2, 0, 0.61), box(C.dark, 0.14, 0.14, 0.03, -0.35, 0.3, 0.61)];
    p.push(box(t, 0.44, 0.05, 0.3, 0.2, 0.44, 0.74, [0.35, 0, 0]));
    return p;
  },
  chapel(t) {
    const p = [box(C.white, 1.2, 0.8, 1.4, 0, 0, 0), dome(C.white, 0.5, 0, 0.8, -0.1), cyl(C.white, 0.14, 0.16, 1.5, 0.5, 0, 0.58, 7), cone(C.gold, 0.2, 0.34, 0.5, 1.5, 0.58, 7),
      sph(C.gold, 0.07, 0, 1.34, -0.1), box(C.dark, 0.24, 0.42, 0.03, 0, 0, 0.71), box(t, 0.3, 0.12, 0.03, 0, 0.5, 0.72)];
    return p;
  },
  market(t) {
    const p = [box(C.sandD, 1.8, 0.04, 1.8, 0, 0, 0)];
    const stall = (x, z, c1, c2) => {
      for (const [dx, dz] of [[-0.36, -0.28], [0.36, -0.28], [-0.36, 0.28], [0.36, 0.28]]) p.push(box(C.woodD, 0.05, 0.7, 0.05, x + dx, 0, z + dz));
      p.push(box(C.wood, 0.76, 0.26, 0.4, x, 0, z));
      for (let i = 0; i < 4; i++) p.push(box(i % 2 ? c1 : c2, 0.21, 0.05, 0.72, x - 0.315 + i * 0.21, 0.72, z, [0.18, 0, 0]));
      p.push(sph(C.orange, 0.07, x - 0.2, 0.32, z), sph(C.green, 0.07, x, 0.32, z), sph(C.red, 0.07, x + 0.2, 0.32, z));
    };
    stall(-0.42, -0.4, C.teal, C.white); stall(0.42, 0.42, C.orange, C.white);
    p.push(box(C.woodD, 0.3, 0.3, 0.3, 0.55, 0.04, -0.5), box(C.wood, 0.26, 0.24, 0.26, -0.55, 0.04, 0.5), box(t, 0.2, 0.12, 0.03, 0.55, 0.4, -0.5));
    return p;
  },
  barracks(t, td, st, stD) {
    const p = [box(C.sandD, 2.8, 0.04, 2.8, 0, 0, 0), box(st, 2.7, 0.9, 0.9, 0, 0, -0.9), box(stD, 2.8, 0.1, 1.0, 0, 0.9, -0.9),
      box(st, 0.8, 0.8, 1.7, -0.95, 0, 0.4), box(stD, 0.9, 0.1, 1.8, -0.95, 0.8, 0.4)];
    for (let i = 0; i < 5; i++) p.push(box(st, 0.22, 0.18, 0.18, -1.2 + i * 0.6, 1.0, -1.3));
    p.push(box(C.dark, 0.3, 0.5, 0.03, 0.3, 0, -0.44), box(t, 0.5, 0.3, 0.03, 0.9, 0.45, -0.44));
    p.push(cyl(C.woodD, 0.04, 0.04, 0.6, 0.6, 0.04, 0.6, 5), box(C.straw, 0.22, 0.3, 0.12, 0.6, 0.4, 0.6), sph(C.straw, 0.09, 0.6, 0.78, 0.6));
    p.push(box(C.woodD, 0.6, 0.05, 0.05, 0.9, 0.4, 1.1), box(C.woodD, 0.05, 0.4, 0.05, 0.62, 0.04, 1.1), box(C.woodD, 0.05, 0.4, 0.05, 1.18, 0.04, 1.1));
    for (let i = 0; i < 3; i++) p.push(box(C.iron, 0.03, 0.55, 0.03, 0.72 + i * 0.18, 0.04, 1.14, [0.15, 0, 0]));
    flag(p, t, 1.2, 1.0, -1.2, 0.9);
    return p;
  },
  fletcher(t) {
    const p = []; shed(p, C.wood, C.greenD, -0.2, -0.2, t);
    p.push(cyl(C.woodD, 0.03, 0.03, 0.5, 0.62, 0, 0.5, 5), cyl(C.white, 0.24, 0.24, 0.05, 0.62, 0.36, 0.5, 10, [Math.PI / 2, 0, 0]), cyl(C.red, 0.1, 0.1, 0.06, 0.62, 0.5, 0.5, 8, [Math.PI / 2, 0, 0]));
    p.push({ g: new THREE.TorusGeometry(0.2, 0.02, 4, 8, Math.PI), c: C.woodD, p: [-0.6, 0.3, 0.55], r: [0, 0, -Math.PI / 2] });
    return p;
  },
  camelyard(t) {
    const p = [box(C.mud, 0.1, 0.4, 2.8, -1.4, 0, 0), box(C.mud, 2.8, 1.1, 0.1, 0, 0, -1.4), box(C.mud, 1.6, 0.3, 0.1, -0.6, 0, 1.4), box(C.mud, 1, 2, 1.4, 0.95, 0, -0.7), box(C.thatch, 1.9, 0.06, 1.5, -0.5, 1.25, -0.7)];
    for (const x of [-1.3, -0.45, 0.4]) p.push(cyl(C.woodD, 0.04, 0.04, 1.25, x, 0, 0));
    return p;
  },
  tannery(t) {
    const p = []; shed(p, C.mud, C.woodD, -0.3, -0.3, t);
    for (const [x, z, c] of [[0.45, 0.3, 0x7a4a26], [0.45, 0.72, 0x5a3a1c], [0.02, 0.72, 0x9c6235]]) p.push(cyl(C.stoneD, 0.18, 0.18, 0.12, x, 0, z, 12), cyl(c, 0.14, 0.14, 0.02, x, 0.11, z, 12));
    p.push(box(C.woodD, 0.04, 0.6, 0.04, 0.4, 0, -0.5), box(C.woodD, 0.04, 0.6, 0.04, 0.85, 0, -0.5), box(0xa8713f, 0.36, 0.4, 0.02, 0.625, 0.14, -0.5));
    return p;
  },
  spearmaker(t) {
    const p = []; shed(p, C.mud, C.red, -0.2, -0.2, t);
    p.push(box(C.woodD, 0.7, 0.05, 0.05, 0.5, 0.42, 0.55), box(C.woodD, 0.05, 0.42, 0.05, 0.18, 0, 0.55), box(C.woodD, 0.05, 0.42, 0.05, 0.82, 0, 0.55));
    for (let i = 0; i < 4; i++) p.push(cyl(C.wood, 0.018, 0.018, 0.85, 0.26 + i * 0.16, 0, 0.6, 4, [0.12, 0, 0]), cone(C.iron, 0.04, 0.12, 0.26 + i * 0.16, 0.84, 0.65, 4));
    p.push(box(C.iron, 0.3, 0.16, 0.2, -0.6, 0, 0.55));
    return p;
  },
  // ---------- new buildings ----------
  killingpit(t) { // what the owner sees: a reed mat over the pit, stakes peeking through
    const p = [box(C.straw, 0.86, 0.03, 0.86, 0, 0, 0), box(C.thatch, 0.8, 0.012, 0.08, 0, 0.03, -0.2), box(C.thatch, 0.8, 0.012, 0.08, 0, 0.03, 0.2)];
    for (const [x, z] of [[-0.25, -0.25], [0.25, -0.2], [-0.2, 0.25], [0.22, 0.24], [0, 0]]) p.push(cone(C.woodD, 0.03, 0.14, x, 0.02, z, 4));
    p.push(box(t, 0.1, 0.02, 0.1, 0.36, 0.03, 0.36));
    return p;
  },
  ironmine(t) {
    const p = [box(C.stoneD, 1.8, 0.14, 1.8, 0, 0, 0), box(C.stone, 1.2, 0.6, 0.9, -0.2, 0.14, -0.4), box(C.dark, 0.44, 0.42, 0.04, -0.2, 0.14, 0.06)];
    p.push(box(C.woodD, 0.08, 0.5, 0.08, -0.44, 0.14, 0.1), box(C.woodD, 0.08, 0.5, 0.08, 0.04, 0.14, 0.1), box(C.woodD, 0.6, 0.08, 0.1, -0.2, 0.62, 0.1));
    p.push(box(0x6e4a3a, 0.22, 0.16, 0.2, 0.5, 0.14, 0.5), box(0x5a3a2e, 0.18, 0.14, 0.18, 0.62, 0.3, 0.35), box(0x7a5040, 0.2, 0.14, 0.2, 0.3, 0.14, 0.7));
    p.push(box(C.woodD, 0.5, 0.18, 0.32, 0.55, 0.22, -0.45), cyl(C.dark, 0.07, 0.07, 0.04, 0.38, 0.14, -0.3, 8, [Math.PI / 2, 0, 0]), cyl(C.dark, 0.07, 0.07, 0.04, 0.72, 0.14, -0.3, 8, [Math.PI / 2, 0, 0]));
    p.push(box(0x5a3a2e, 0.4, 0.1, 0.24, 0.55, 0.4, -0.45), box(t, 0.24, 0.12, 0.03, -0.2, 0.78, 0.12));
    return p;
  },
  saltpan(t) {
    const p = [box(C.sandD, 1.84, 0.04, 1.84, 0, 0, 0)];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = -0.42 + i * 0.84, z = -0.42 + j * 0.84;
      p.push(box(C.mudD, 0.76, 0.08, 0.76, x, 0.04, z), box(i + j === 1 ? 0xf6f3ea : 0xc8dcdc, 0.66, 0.02, 0.66, x, 0.1, z));
    }
    p.push(cone(0xfbf8f0, 0.16, 0.22, 0.5, 0.12, 0.5, 7), cone(0xf3efe4, 0.12, 0.16, 0.7, 0.12, 0.3, 7), box(C.wood, 0.03, 0.03, 0.6, -0.2, 0.14, 0.1, [0.3, 0.6, 0]));
    p.push(box(C.woodD, 0.05, 0.4, 0.05, -0.86, 0, -0.86), box(t, 0.2, 0.12, 0.02, -0.86, 0.28, -0.84));
    return p;
  },
  goatfarm(t) {
    const p = [box(0xb7a271, 2.8, 0.03, 2.8, 0, 0, 0)];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; p.push(box(C.woodD, 0.06, 0.32, 0.06, Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3)); }
    for (const [x, z, r] of [[1.3, 0, Math.PI / 2], [-1.3, 0, Math.PI / 2], [0, 1.3, 0], [0, -1.3, 0]]) p.push(box(C.wood, 1.8, 0.04, 0.04, x, 0.24, z, [0, r, 0]));
    p.push(box(C.mud, 0.7, 0.45, 0.5, 0.8, 0, 0.85), box(C.thatch, 0.8, 0.06, 0.6, 0.8, 0.45, 0.85, [0.2, 0, 0]), box(t, 0.2, 0.1, 0.02, 0.8, 0.3, 1.11));
    return p;
  },
  fishinghut(t) {
    const p = []; hut(p, C.wood, C.thatch, 0.9, 0.55, 0.8, -0.3, -0.3, 0.45);
    p.push(box(C.woodD, 0.9, 0.05, 0.3, 0.4, 0.2, 0.6), box(C.woodD, 0.05, 0.25, 0.05, 0.1, 0, 0.5), box(C.woodD, 0.05, 0.25, 0.05, 0.8, 0, 0.5));
    p.push(box(C.cloth, 0.5, 0.36, 0.02, 0.5, 0.3, -0.55), box(C.woodD, 0.03, 0.7, 0.03, 0.26, 0, -0.55), box(C.woodD, 0.03, 0.7, 0.03, 0.74, 0, -0.55));
    p.push(box(0x9ab0b8, 0.18, 0.05, 0.06, 0.4, 0.5, -0.53), box(0x9ab0b8, 0.16, 0.05, 0.06, 0.6, 0.42, -0.53));
    p.push(box(C.wood, 0.5, 0.08, 0.18, 0.55, 0.0, 0.0, [0, 0.3, 0]), box(t, 0.24, 0.1, 0.03, -0.3, 0.38, 0.105));
    return p;
  },
  well(t, td, st, stD) {
    const p = [cyl(st, 0.34, 0.36, 0.34, 0, 0, 0, 10), cyl(C.dark, 0.25, 0.25, 0.02, 0, 0.33, 0, 10), cyl(0x3a6a8a, 0.24, 0.24, 0.02, 0, 0.3, 0, 10)];
    p.push(box(C.woodD, 0.05, 0.5, 0.05, -0.3, 0.3, 0), box(C.woodD, 0.05, 0.5, 0.05, 0.3, 0.3, 0), cyl(C.wood, 0.03, 0.03, 0.62, 0, 0.74, 0, 6, [0, 0, Math.PI / 2]));
    p.push(cone(C.thatch, 0.44, 0.26, 0, 0.8, 0, 4, [0, Math.PI / 4, 0]), box(C.wood, 0.1, 0.12, 0.1, 0, 0.5, 0), box(t, 0.12, 0.08, 0.02, 0, 0.12, 0.35));
    return p;
  },
  pitch() { // a ditch of glossy pitch between two low banks
    return [box(0x9a7a4c, 1, 0.05, 1, 0, 0, 0), box(0x120d09, 0.78, 0.065, 0.78, 0, 0, 0), box(0x3a2c20, 0.3, 0.07, 0.16, -0.14, 0.001, 0.1, [0, 0.5, 0]), box(0x2c2119, 0.2, 0.072, 0.1, 0.18, 0.001, -0.16, [0, -0.4, 0])];
  },
  garden(t, td, st) { // charbagh: four beds round a fountain, cypresses at the corners
    const p = [box(0xd8c094, 1.94, 0.05, 1.94, 0, 0, 0)];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      p.push(box(0x5d8a3a, 0.72, 0.09, 0.72, x * 0.52, 0.02, z * 0.52), cyl(C.woodD, 0.03, 0.03, 0.14, x * 0.74, 0.08, z * 0.74, 5), cone(0x2f5f2c, 0.13, 0.92, x * 0.74, 0.18, z * 0.74, 8));
      for (let i = 0; i < 6; i++) p.push(sph(i % 3 ? 0xc2384a : 0xe8a0b0, 0.055, x * (0.28 + (i % 3) * 0.16), 0.15, z * (0.28 + ((i * 2) % 3) * 0.16)));
    }
    p.push(cyl(st, 0.27, 0.29, 0.14, 0, 0.04, 0, 8), cyl(0x46b8c8, 0.22, 0.22, 0.02, 0, 0.17, 0, 8), cyl(st, 0.04, 0.06, 0.26, 0, 0.14, 0, 6), cyl(0x2f9a8c, 0.12, 0.05, 0.06, 0, 0.4, 0, 8), box(t, 0.2, 0.02, 0.2, 0, 0.052, 0.82));
    return p;
  },
  dungeon(t, td, st, stD) { // a squat stone block, an iron-barred pit and a hanging cage
    const p = [box(0xa88d62, 1.94, 0.05, 1.94, 0, 0, 0), box(stD, 1.16, 0.74, 1.2, -0.32, 0.03, -0.26), box(st, 1.26, 0.08, 1.3, -0.32, 0.77, -0.26)];
    for (const x of [-0.78, -0.48, -0.18, 0.12]) p.push(box(st, 0.16, 0.14, 0.16, x, 0.85, 0.3));
    p.push(box(C.dark, 0.32, 0.5, 0.03, -0.32, 0.03, 0.35)); for (let i = 0; i < 4; i++) p.push(box(C.iron, 0.025, 0.5, 0.03, -0.43 + i * 0.075, 0.03, 0.365));
    p.push(box(C.dark, 0.5, 0.03, 0.5, 0.6, 0.04, 0.58)); for (let i = 0; i < 5; i++) p.push(box(C.iron, 0.03, 0.03, 0.54, 0.4 + i * 0.1, 0.07, 0.58));
    p.push(box(C.woodD, 0.07, 1.1, 0.07, 0.8, 0.03, -0.6), box(C.woodD, 0.5, 0.06, 0.06, 0.58, 1.07, -0.6), cyl(C.iron, 0.13, 0.13, 0.03, 0.42, 0.5, -0.6, 8), cyl(C.iron, 0.02, 0.02, 0.26, 0.42, 0.82, -0.6, 4));
    for (let i = 0; i < 6; i++) p.push(cyl(C.iron, 0.012, 0.012, 0.32, 0.42 + Math.cos(i * 1.047) * 0.12, 0.5, -0.6 + Math.sin(i * 1.047) * 0.12, 4));
    p.push(box(td, 0.22, 0.3, 0.02, -0.7, 0.36, 0.35)); return p;
  },
  bathhouse(t, td, st, stD) {
    const p = [box(C.white, 1.6, 0.8, 1.4, 0, 0, -0.1), box(C.mudD, 1.7, 0.08, 1.5, 0, 0.8, -0.1)];
    p.push(dome(C.white, 0.42, -0.35, 0.86, -0.2), dome(C.white, 0.3, 0.4, 0.86, -0.2));
    for (const x of [-0.5, -0.35, -0.2]) p.push(cyl(0xbfe0f0, 0.03, 0.03, 0.02, x, 1.24, -0.2, 6));
    for (const x of [-0.45, 0, 0.45]) p.push(box(C.dark, 0.2, 0.42, 0.03, x, 0, 0.61), dome(C.dark, 0.1, x, 0.42, 0.61));
    p.push(box(0x2f9a8c, 0.6, 0.04, 0.3, 0.3, 0, 0.82), box(t, 0.4, 0.1, 0.03, 0, 0.62, 0.62));
    return p;
  },
  blacksmith(t) {
    const p = []; shed(p, C.stoneD, C.dark, -0.2, -0.2, t);
    p.push(box(C.stone, 0.4, 0.5, 0.4, -0.55, 0, 0.5), box(0xd9581e, 0.2, 0.08, 0.2, -0.55, 0.5, 0.5), box(C.dark, 0.14, 0.5, 0.14, -0.62, 0.56, 0.42));
    p.push(box(C.woodD, 0.22, 0.26, 0.22, 0.45, 0, 0.55), box(C.iron, 0.4, 0.1, 0.16, 0.45, 0.26, 0.55), box(C.iron, 0.12, 0.08, 0.16, 0.66, 0.26, 0.55));
    for (let i = 0; i < 3; i++) p.push(box(0xd8dce4, 0.03, 0.42, 0.012, 0.75 + i * 0.06, 0.0, -0.1, [0, 0, 0.12]));
    return p;
  },
  mercpost(t, td) {
    const p = [box(C.sandD, 1.84, 0.04, 1.84, 0, 0, 0)];
    // a striped desert tent with a weapon rack and banner
    p.push(cone(0xe8dcc0, 0.82, 1.1, -0.1, 0.04, -0.1, 8), cone(td, 0.84, 0.18, -0.1, 0.5, -0.1, 8), cyl(C.woodD, 0.03, 0.03, 1.5, -0.1, 0.04, -0.1, 5));
    p.push(box(C.dark, 0.26, 0.42, 0.03, -0.1, 0.04, 0.62, [0.5, 0, 0]));
    p.push(box(C.woodD, 0.6, 0.05, 0.05, 0.55, 0.45, 0.6), box(C.woodD, 0.05, 0.45, 0.05, 0.27, 0.04, 0.6), box(C.woodD, 0.05, 0.45, 0.05, 0.83, 0.04, 0.6));
    for (let i = 0; i < 3; i++) p.push(box(0xd8dce4, 0.03, 0.5, 0.02, 0.38 + i * 0.16, 0.04, 0.64, [0.15, 0, 0]));
    p.push(box(C.gold, 0.3, 0.2, 0.22, 0.6, 0.04, -0.6), box(C.woodD, 0.32, 0.04, 0.24, 0.6, 0.24, -0.6));
    flag(p, t, -0.82, 0.04, -0.82, 1.4);
    return p;
  },
};

// (buildings) siege workshop and stairs are added to the builders object below
builders.siegeworks = (t, td) => {
  const p = [box(C.sandD, 2.8, 0.04, 2.8, 0, 0, 0), box(C.wood, 1.4, 0.9, 1.0, -0.6, 0.04, -0.75), box(C.thatch, 1.6, 0.08, 1.2, -0.6, 0.94, -0.75, [0.2, 0, 0])];
  p.push(box(C.dark, 0.5, 0.6, 0.03, -0.6, 0.04, -0.24));
  // a half-built catapult and a ram in the yard
  p.push(box(C.wood, 0.9, 0.08, 0.5, 0.6, 0.18, 0.55), box(C.woodD, 0.07, 0.5, 0.07, 0.6, 0.22, 0.34), box(C.woodD, 0.07, 0.5, 0.07, 0.6, 0.22, 0.76), box(C.wood, 0.8, 0.06, 0.06, 0.4, 0.72, 0.55, [0, 0, 0.5]));
  for (const x of [0.3, 0.9]) for (const z of [0.3, 0.8]) p.push(cyl(C.woodD, 0.12, 0.12, 0.05, x, 0.08, z, 8, [Math.PI / 2, 0, 0]));
  p.push(cyl(C.woodD, 0.09, 0.09, 1.1, -0.7, 0.18, 0.75, 7, [0, 0, Math.PI / 2]), cone(C.iron, 0.11, 0.22, -0.05, 0.18, 0.75, 7, [0, 0, -Math.PI / 2]));
  for (let i = 0; i < 4; i++) p.push(cyl(C.wood, 0.06, 0.06, 0.8, 1.05, 0.04 + i * 0.12, -0.9 + (i % 2) * 0.1, 6, [Math.PI / 2, 0, 0]));
  flag(p, t, 1.25, 0.04, -1.25, 1.3);
  return p;
};
builders.canal = () => [ // irrigation canal: earth banks with a strip of water (build menu icon and placement ghost)
  box(0xa47b49, 1, 0.04, 0.9, 0, 0, 0), box(0x5f4426, 1, 0.05, 0.6, 0, 0.001, 0), box(0x46b8c8, 1, 0.06, 0.42, 0, 0.002, 0),
  cyl(0x6b4a2a, 0.03, 0.035, 0.24, -0.42, 0, 0.38, 5), cyl(0x6b4a2a, 0.03, 0.035, 0.24, 0.42, 0, -0.38, 5),
];
builders.bridge = (t) => { // stone footbridge, deck along X over a canal (placeholder until the Tripo model loads)
  const p = [], s = 0xc9a77a, sD = 0xa98a62, cap = 0xe0c497;
  p.push(box(s, 0.62, 0.05, 0.6, 0, 0.09, 0)); // the deck over the channel
  for (const k of [-1, 1]) { p.push(box(sD, 0.36, 0.045, 0.6, k * 0.47, 0.03, 0, [0, 0, k * 0.22])); // ramps down to the banks
    p.push(box(sD, 0.12, 0.13, 0.62, k * 0.34, 0, 0)); } // abutments on the banks
  for (const z of [-0.27, 0.27]) { p.push(box(s, 0.9, 0.1, 0.06, 0, 0.14, z)); p.push(box(cap, 0.92, 0.025, 0.08, 0, 0.24, z)); p.push(box(0x2f9a8c, 0.3, 0.03, 0.065, 0, 0.18, z)); }
  p.push(cyl(0x5e3b1a, 0.012, 0.012, 0.32, 0.43, 0.24, 0.27, 5), box(t, 0.12, 0.07, 0.01, 0.49, 0.48, 0.27));
  return p;
};
builders.stairs = (t, td, st, stD) => { // stone steps rising toward +X (rotated to face the wall)
  const p = [];
  for (let i = 0; i < 5; i++) { p.push(box(i % 2 ? 0xa98057 : 0xb88d60, 0.2, 0.2 * (i + 1), 0.8, -0.4 + i * 0.2, 0, 0)); p.push(box(0xcfa676, 0.2, 0.025, 0.8, -0.4 + i * 0.2, 0.2 * (i + 1), 0)); }
  p.push(box(0x8a6640, 1.0, 0.06, 0.06, 0, 0.0, 0.43), box(0x8a6640, 1.0, 0.06, 0.06, 0, 0.0, -0.43), box(t, 0.12, 0.08, 0.02, -0.4, 0.12, 0.41));
  return p;
};

// Palisade: wooden stakes, instanced like the walls (core cluster + a run of stakes toward each neighbour)
export function palisadeCoreGeometry() {
  const p = [];
  for (const [x, z, h] of [[-0.09, -0.08, 0.95], [0.1, -0.06, 1.0], [-0.06, 0.1, 0.9], [0.08, 0.1, 0.98], [0, 0, 1.05]]) p.push(cyl(C.wood, 0.075, 0.08, h, x, 0, z, 6), cone(C.woodD, 0.075, 0.16, x, h, z, 6));
  return merge(p);
}
export function palisadeArmGeometry() { // spans x in [0,0.5]
  const p = [];
  for (let i = 0; i < 3; i++) { const x = 0.12 + i * 0.15, h = 0.88 + ((i * 37) % 10) / 60; p.push(cyl(i % 2 ? C.wood : 0x7a4e26, 0.07, 0.075, h, x, 0, 0, 6), cone(C.woodD, 0.07, 0.15, x, h, 0, 6)); }
  p.push(box(C.woodD, 0.5, 0.05, 0.05, 0.25, 0.55, 0.08), box(C.woodD, 0.5, 0.05, 0.05, 0.25, 0.25, 0.08));
  return merge(p);
}

const _bcache = new Map();
export const hasShape = (type) => Object.hasOwn(builders, type); // the others come only as a loaded model
export function buildingGeometry(type, owner) {
  const k = type + '|' + owner; let g = _bcache.get(k);
  if (!g) {
    const pl = owner === PLAYER;
    const fn = builders[type] || ((t) => [box(C.mud, 0.8, 0.8, 0.8, 0, 0, 0), box(t, 0.3, 0.1, 0.3, 0, 0.8, 0)]);
    g = merge(fn(TEAM[owner], TEAM_DARK[owner], pl ? C.sand : C.eStone, pl ? C.sandD : C.eStoneD));
    _bcache.set(k, g);
  }
  return g;
}

// Walls: instanced core pillar + arms towards connected neighbours. White-ish so instanceColor tints them.
export function wallCoreGeometry() {
  const p = [box(0xffffff, 0.62, 1.2, 0.62, 0, 0, 0), box(0xd8d8d8, 0.7, 0.08, 0.7, 0, 0, 0)];
  for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) p.push(box(0xffffff, 0.18, 0.2, 0.18, x, 1.2, z));
  return merge(p);
}
export function wallArmGeometry() { // spans x in [0,0.5] from tile centre towards +X
  const p = [box(0xf2f2f2, 0.5, 1.02, 0.44, 0.25, 0, 0), box(0xffffff, 0.2, 0.16, 0.1, 0.4, 1.02, -0.17), box(0xffffff, 0.2, 0.16, 0.1, 0.4, 1.02, 0.17)];
  return merge(p);
}
export const WALL_TINT = [C.sand, C.eStone];

// ---------- units (model faces +X, origin at feet) ----------
const unitBuilders = {
  peasant(t) {
    return [cyl(C.cloth, 0.07, 0.14, 0.32, 0, 0, 0, 7), box(t, 0.2, 0.05, 0.24, 0, 0.14, 0), sph(C.skin, 0.085, 0, 0.4, 0), cone(C.straw, 0.16, 0.08, 0, 0.44, 0, 8)];
  },
  archer(t, td) {
    return [cyl(t, 0.08, 0.13, 0.36, 0, 0, 0, 7), sph(C.skin, 0.085, 0.01, 0.44, 0), cone(td, 0.11, 0.16, -0.01, 0.46, 0, 7),
      { g: new THREE.TorusGeometry(0.2, 0.014, 4, 8, Math.PI), c: C.woodD, p: [0.16, 0.28, 0.1], r: [0, 0, -Math.PI / 2] },
      box(C.white, 0.008, 0.4, 0.008, 0.16, 0.08, 0.1), box(C.wood, 0.06, 0.24, 0.06, -0.1, 0.16, -0.06, [0, 0, 0.3])];
  },
  spearman(t, td) {
    return [cyl(t, 0.09, 0.14, 0.36, 0, 0, 0, 7), sph(C.skin, 0.085, 0, 0.44, 0), dome(C.iron, 0.095, 0, 0.45, 0),
      cyl(C.wood, 0.014, 0.014, 0.8, 0.1, 0.02, 0.15, 4, [0, 0, -0.18]), cone(C.iron, 0.035, 0.12, 0.175, 0.8, 0.15, 4, [0, 0, -0.18]),
      cyl(td, 0.12, 0.12, 0.03, 0.11, 0.14, -0.13, 8, [Math.PI / 2, 0, 0.0]), sph(C.iron, 0.03, 0.11, 0.26, -0.15)];
  },
  swordsman(t, td) {
    return [cyl(C.iron, 0.12, 0.17, 0.4, 0, 0, 0, 7), box(t, 0.3, 0.26, 0.2, 0, 0.1, 0), sph(C.iron, 0.1, 0, 0.49, 0), box(C.dark, 0.06, 0.03, 0.12, 0.085, 0.48, 0),
      cone(t, 0.04, 0.12, 0, 0.58, 0, 5), box(0xd8dce4, 0.035, 0.4, 0.02, 0.14, 0.26, 0.19, [0, 0, -0.35]), box(C.woodD, 0.03, 0.03, 0.12, 0.1, 0.26, 0.19),
      box(td, 0.05, 0.3, 0.24, 0.14, 0.1, -0.16), box(C.gold, 0.06, 0.08, 0.08, 0.15, 0.22, -0.16)];
  },
  catapult(t, td) { // faces +X: throwing arm cocked back over the frame
    const p = [box(C.wood, 1.1, 0.1, 0.62, 0, 0.16, 0), box(C.woodD, 0.08, 0.6, 0.08, 0.05, 0.22, -0.26), box(C.woodD, 0.08, 0.6, 0.08, 0.05, 0.22, 0.26),
      cyl(C.woodD, 0.05, 0.05, 0.6, 0.05, 0.78, 0, 6, [Math.PI / 2, 0, 0]), box(C.wood, 0.95, 0.07, 0.07, -0.25, 0.86, 0, [0, 0, 0.55]),
      dome(C.wood, 0.11, -0.62, 1.0, 0), sph(C.stone, 0.09, -0.62, 1.07, 0), box(C.iron, 0.24, 0.24, 0.26, 0.4, 0.26, 0), box(td, 0.5, 0.04, 0.5, -0.3, 0.27, 0)];
    for (const x of [-0.4, 0.4]) for (const z of [-0.33, 0.33]) p.push(cyl(C.woodD, 0.15, 0.15, 0.06, x, 0.07, z, 8, [Math.PI / 2, 0, 0]));
    p.push(box(t, 0.18, 0.12, 0.02, 0.05, 0.62, 0.3));
    return p;
  },
  // the war elephant (stand-in until the rigged model arrives): grey hide, a caparison in team colours, tusks and a
  // wooden howdah with its canopy; about 1.4 long and 1.35 tall
  warelephant(t, td) {
    const hide = 0x8f8a86, hideD = 0x6f6a66, ivory = 0xf3ead2;
    const p = [sph(hide, 0.42, -0.02, 0.66, 0, [1.35, 0.9, 0.82]),                       // body
      box(t, 0.54, 0.3, 0.74, -0.06, 0.6, 0), box(td, 0.56, 0.05, 0.76, -0.06, 0.58, 0), box(C.gold, 0.08, 0.31, 0.75, -0.06, 0.6, 0), // caparison, hem, gold band
      sph(hide, 0.25, 0.52, 0.82, 0, [1, 1.05, 0.95]),                                   // head
      sph(hideD, 0.2, 0.46, 0.84, 0.2, [0.35, 1.2, 1]), sph(hideD, 0.2, 0.46, 0.84, -0.2, [0.35, 1.2, 1]), // ears
      cyl(hide, 0.07, 0.045, 0.34, 0.72, 0.52, 0, 7, [0, 0, 0.25]), cyl(hide, 0.045, 0.035, 0.28, 0.78, 0.26, 0, 6, [0, 0, -0.15]), // trunk
      cone(ivory, 0.03, 0.3, 0.76, 0.56, 0.1, 6, [0, 0, -1.9]), cone(ivory, 0.03, 0.3, 0.76, 0.56, -0.1, 6, [0, 0, -1.9]), // tusks
      cyl(hide, 0.02, 0.01, 0.3, -0.6, 0.42, 0, 4, [0, 0, -0.5]),                       // tail
      box(C.woodD, 0.5, 0.06, 0.5, -0.08, 1.02, 0), box(C.wood, 0.46, 0.18, 0.46, -0.08, 1.07, 0), // howdah
      dome(td, 0.25, -0.08, 1.4, 0), cyl(C.woodD, 0.016, 0.016, 0.16, -0.08, 1.25, 0, 4), cone(C.gold, 0.03, 0.1, -0.08, 1.63, 0, 6),
      sph(C.skin, 0.07, 0.36, 1.04, 0), cyl(C.white, 0.075, 0.07, 0.06, 0.36, 1.08, 0, 7)]; // the mahout on its neck, turbaned
    for (let i = 0; i < 4; i++) p.push(cyl(C.woodD, 0.012, 0.012, 0.26, -0.08 + (i & 1 ? 0.2 : -0.2), 1.25, i & 2 ? 0.2 : -0.2, 4)); // canopy posts
    for (const x of [-0.32, 0.3]) for (const z of [-0.19, 0.19]) p.push(cyl(hide, 0.095, 0.11, 0.48, x, 0, z, 8), cyl(ivory, 0.11, 0.115, 0.03, x, 0, z, 8));
    return p;
  },
  ram(t, td) {
    const p = [box(C.wood, 1.2, 0.1, 0.56, 0, 0.14, 0), cyl(C.woodD, 0.1, 0.1, 1.5, 0.1, 0.3, 0, 7, [0, 0, Math.PI / 2]), cone(C.iron, 0.13, 0.26, 0.98, 0.27, 0, 7, [0, 0, -Math.PI / 2]),
      box(td, 1.0, 0.05, 0.42, -0.05, 0.62, -0.17, [0.75, 0, 0]), box(t, 1.0, 0.05, 0.42, -0.05, 0.62, 0.17, [-0.75, 0, 0])];
    for (const x of [-0.42, 0.42]) for (const z of [-0.3, 0.3]) {
      p.push(cyl(C.woodD, 0.16, 0.16, 0.07, x, 0.08, z, 8, [Math.PI / 2, 0, 0]), box(C.woodD, 0.05, 0.56, 0.05, x, 0.2, z * 0.86));
    }
    return p;
  },
};
const _ucache = new Map();
export function unitGeometry(kind, owner) {
  const k = kind + '|' + owner; let g = _ucache.get(k);
  if (!g) { g = merge((unitBuilders[kind] || unitBuilders.peasant)(TEAM[owner], TEAM_DARK[owner])); _ucache.set(k, g); }
  return g;
}

export function palmGeometry() {
  const p = [cyl(0x8a6a3c, 0.05, 0.085, 0.5, 0, 0, 0, 5), cyl(0x7b5c33, 0.045, 0.055, 0.5, 0.03, 0.48, 0, 5, [0, 0, -0.08]), cyl(0x8a6a3c, 0.04, 0.047, 0.4, 0.08, 0.94, 0, 5, [0, 0, -0.14])];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    p.push({ g: new THREE.BoxGeometry(0.62, 0.02, 0.17), c: i % 2 ? 0x3f8f3a : 0x57a544, p: [0.12 + c * 0.3, 1.3, s * 0.3], r: [0, -a, -0.38] });
    p.push({ g: new THREE.BoxGeometry(0.3, 0.02, 0.12), c: i % 2 ? 0x347a30 : 0x4a9438, p: [0.12 + c * 0.66, 1.1, s * 0.66], r: [0, -a, -1.0] });
  }
  p.push(sph(0x6a4a22, 0.07, 0.12, 1.3, 0));
  return merge(p);
}
export function rockGeometry() {
  const d = (c, r, x, y, z, s) => ({ g: new THREE.DodecahedronGeometry(r, 0), c, p: [x, y, z], r: [x * 3, z * 5, 0.4], s });
  return merge([d(0x9a8f80, 0.42, -0.08, 0.2, 0.05, [1, 0.8, 1]), d(0x857a6c, 0.28, 0.3, 0.14, -0.22, [1, 0.9, 1]), d(0xa69b8c, 0.2, 0.2, 0.1, 0.3, [1.1, 0.8, 1])]);
}
