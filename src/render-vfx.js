// Sprite particle effects: one instanced draw call of camera-facing (or ground-flat) textured quads.
// Sprites: Kenney Particle Pack (CC0) packed into a 4x4 atlas (assets/vfx/atlas.js):
//   0-7 smoke puffs · 8 smoke ring · 9 soft dot · 10-12 debris chunks · 13 sparkle · 14 streak · 15 fire
import * as THREE from 'three';
import { Fn, uniform, texture, attribute, varying, positionGeometry, uv, cameraViewMatrix, cameraProjectionMatrix, vec2, vec3, vec4, float, sin, cos, mod, floor, select, smoothstep, mix, Discard, If } from 'three/tsl';
import ATLAS from '../assets/vfx/atlas.js';
import { windForce } from './light-field.js';

const N = 2400;
const WIND_X = 0.22, WIND_Z = 0.1;           // gentle desert breeze, tiles/s
const SAND = [0.86, 0.74, 0.55], SAND_DK = [0.62, 0.5, 0.36], STONE = [0.72, 0.68, 0.6];

export function createVFX(scene, camera) {
  // ---- particle state ----
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const life = new Float32Array(N), max = new Float32Array(N), s0 = new Float32Array(N), s1 = new Float32Array(N);
  const rot = new Float32Array(N), rotV = new Float32Array(N), a0 = new Float32Array(N), frame = new Uint8Array(N), flat = new Uint8Array(N);
  const grav = new Float32Array(N), drag = new Float32Array(N), wind = new Float32Array(N), fadeIn = new Float32Array(N);
  let n = 0, budget = 1;

  // ---- GPU side ----
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const iPos = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const iCol = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const iMisc = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); // size, rot, frame, flat
  geo.setAttribute('iPos', iPos); geo.setAttribute('iCol', iCol); geo.setAttribute('iMisc', iMisc);
  geo.instanceCount = 0;
  const tex = new THREE.TextureLoader().load(ATLAS); tex.colorSpace = THREE.SRGBColorSpace;
  // TSL node material (WebGPU / WebGL 2): each instance is a quad, turned by iMisc.y and sized by iMisc.x, either facing the
  // camera or lying flat on the ground (iMisc.w), its sprite picked from the 4x4 atlas by iMisc.z; fog as the scene's.
  const fogColor = uniform(new THREE.Color()), fogNear = uniform(1), fogFar = uniform(1000);
  const iPosN = attribute('iPos', 'vec3'), iColN = attribute('iCol', 'vec4'), iMiscN = attribute('iMisc', 'vec4');
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }); // ground-flat rings face down: both sides
  const viewPos = Fn(() => {
    const c = cos(iMiscN.y), s = sin(iMiscN.y), pg = positionGeometry;
    const p = vec2(pg.x.mul(c).sub(pg.y.mul(s)), pg.x.mul(s).add(pg.y.mul(c))).mul(iMiscN.x);
    const flatMv = cameraViewMatrix.mul(vec4(iPosN.add(vec3(p.x, 0.0, p.y)), 1.0));   // lying on the ground (impact rings)
    const faceMv = cameraViewMatrix.mul(vec4(iPosN, 1.0)).add(vec4(p, 0.0, 0.0));      // facing the camera
    return select(iMiscN.w.greaterThan(0.5), flatMv, faceMv);
  })();
  mat.vertexNode = cameraProjectionMatrix.mul(viewPos);
  const fogDepth = varying(viewPos.z.negate()), vCol = varying(iColN);
  const cell = vec2(mod(iMiscN.z, 4.0), floor(iMiscN.z.div(4.0)));
  const vUv = varying(vec2(cell.x.add(uv().x), float(3.0).sub(cell.y).add(uv().y)).div(4.0));
  const spr = texture(tex, vUv);
  mat.colorNode = Fn(() => {
    const a = spr.a.mul(vCol.a);
    If(a.lessThan(0.01), () => { Discard(); });
    return vec4(mix(vCol.rgb.mul(spr.rgb), fogColor, smoothstep(fogNear, fogFar, fogDepth)), a); // mix() spelled out: x.mix(a, b) means mix(a, b, x) in TSL, which turned every colour inside out
  })();
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.userData.vfx = true; scene.add(mesh);

  // ---- spawning ----
  const R = Math.random;
  function spawn(x, y, z, o) {
    if (n >= N || (!o.keep && R() > budget)) return -1; // keep: the one sprite an effect cannot do without
    const i = n++;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = o.vx || 0; vel[i * 3 + 1] = o.vy || 0; vel[i * 3 + 2] = o.vz || 0;
    life[i] = max[i] = o.life; s0[i] = o.s0; s1[i] = o.s1 == null ? o.s0 : o.s1;
    rot[i] = o.rot == null ? R() * 6.283 : o.rot; rotV[i] = o.rotV || 0; a0[i] = o.a;
    frame[i] = o.frame; flat[i] = o.flat ? 1 : 0; grav[i] = o.grav || 0; drag[i] = o.drag || 0; wind[i] = o.wind || 0; fadeIn[i] = o.fadeIn || 0;
    const c = o.col, j = 0.88 + R() * 0.24;
    col[i * 3] = c[0] * j; col[i * 3 + 1] = c[1] * j; col[i * 3 + 2] = c[2] * j;
    return i;
  }
  const puffFrame = (dense) => (dense ? 4 + ((R() * 4) | 0) : (R() * 6) | 0);
  const hex3 = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

  const fx = {
    // rising chimney smoke (dark = burning building)
    smoke(x, y, z, dark = false, big = 1) {
      spawn(x, y, z, { frame: puffFrame(dark), life: (dark ? 2.8 : 3.6) * (0.8 + R() * 0.4), s0: 0.22 * big, s1: (dark ? 1.5 : 1.25) * big, a: dark ? 0.8 : 0.62, fadeIn: 0.12,
        vx: (R() - 0.5) * 0.08, vy: 0.5 + R() * 0.25, vz: (R() - 0.5) * 0.08, wind: 1, drag: 0.3, rotV: (R() - 0.5) * 0.6, col: dark ? [0.24, 0.21, 0.18] : [0.84, 0.79, 0.72] });
    },
    steam(x, y, z) {
      spawn(x, y, z, { frame: puffFrame(false), life: 1.6 + R() * 0.6, s0: 0.16, s1: 0.85, a: 0.55, fadeIn: 0.1, vy: 0.35 + R() * 0.15, wind: 0.8, drag: 0.4, rotV: (R() - 0.5) * 0.8, col: [1, 0.98, 0.95] });
    },
    torch(x, y, z) { // the small flame on a hand torch
      for (let k = 0; k < 2; k++) spawn(x, y, z, { frame: 15, life: 0.36 + R() * 0.16, s0: 0.34, s1: 0.16, a: 1, vy: 0.16 + R() * 0.12, wind: 0.1, rotV: (R() - 0.5) * 2, col: [2.4, 1.2, 0.35] });
    },
    fire(x, y, z) {
      spawn(x, y, z, { frame: 15, life: 0.5 + R() * 0.3, s0: 1.0, s1: 0.35, a: 1, vy: 1.1 + R() * 0.5, wind: 0.3, rotV: (R() - 0.5) * 2, col: [2.4, 1.2, 0.35] });
    },
    // a cloud of sand kicked up around a point
    dust(x, y, z, count = 6, spread = 1, size = 0.5, col = SAND) {
      for (let k = 0; k < count; k++) {
        const a = R() * 6.283, s = (0.3 + R() * 0.7) * spread;
        spawn(x + Math.cos(a) * 0.08, y, z + Math.sin(a) * 0.08, { frame: puffFrame(R() < 0.5), life: 1.0 + R() * 0.9, s0: size * 0.45, s1: size * (1.2 + R() * 0.6), a: 0.75, fadeIn: 0.05,
          vx: Math.cos(a) * s, vy: 0.25 + R() * 0.5 * spread, vz: Math.sin(a) * s, drag: 2.2, wind: 0.5, rotV: (R() - 0.5) * 1.2, col });
      }
    },
    // stone / wood chips thrown out
    debris(x, y, z, count = 6, speed = 2.5, col = STONE) {
      for (let k = 0; k < count; k++) {
        const a = R() * 6.283, s = speed * (0.4 + R() * 0.8);
        spawn(x, y, z, { frame: 10 + ((R() * 3) | 0), life: 0.7 + R() * 0.5, s0: 0.3 + R() * 0.15, a: 1, vx: Math.cos(a) * s, vy: 1.6 + R() * 2.2, vz: Math.sin(a) * s, grav: 9, rotV: (R() - 0.5) * 8, col });
      }
    },
    sparks(x, y, z, count = 4) {
      for (let k = 0; k < count; k++) {
        const a = R() * 6.283, s = 1 + R() * 1.6;
        spawn(x, y, z, { frame: 13, life: 0.2 + R() * 0.15, s0: 0.38, s1: 0.1, a: 1, vx: Math.cos(a) * s, vy: 0.6 + R() * 1.4, vz: Math.sin(a) * s, grav: 5, col: [1.7, 1.45, 1.0] });
      }
    },
    // dust ring rolling out over the ground
    ring(x, z, size = 1.6, col = SAND) {
      spawn(x, 0.06, z, { frame: 8, flat: true, life: 0.85, s0: size * 0.3, s1: size * 1.3, a: 0.9, rotV: (R() - 0.5) * 0.6, col });
    },
    // little coloured puff (goods delivered, small events)
    dot(x, y, z, hex, count = 3) {
      const c = hex3(hex);
      for (let k = 0; k < count; k++) spawn(x, y, z, { frame: 9, life: 0.55 + R() * 0.3, s0: 0.22, s1: 0.08, a: 1, vx: (R() - 0.5) * 0.5, vy: 1 + R() * 0.8, vz: (R() - 0.5) * 0.5, grav: 3, col: c });
    },
    // short fading streak drawn along a screen-space direction (arrows in flight)
    streak(x, y, z, dx, dy, dz) {
      _a.set(x, y, z).project(camera); _b.set(x + dx, y + dy, z + dz).project(camera);
      const r = Math.atan2(_b.y - _a.y, (_b.x - _a.x) * camera.aspect) - Math.PI / 2;
      spawn(x, y, z, { frame: 14, life: 0.14, s0: 0.6, s1: 0.4, a: 0.7, rot: r, col: [1, 0.97, 0.9] });
    },
    // healing: sparkles only (no glows or clouds) - green and gold motes drifting up and turning round the soldier
    healMote(x, y, z) {
      for (let k = 0; k < 9; k++) {
        const a = R() * 6.283, r = 0.1 + R() * 0.14;
        spawn(x + Math.cos(a) * r, y + 0.15 + R() * 0.4, z + Math.sin(a) * r, { keep: k < 4 ? 1 : 0, frame: 13, life: 1.0 + R() * 0.5, s0: 0.3, s1: 0.06, a: 1, fadeIn: 0.08,
          vx: -Math.sin(a) * 0.3, vy: 0.5 + R() * 0.45, vz: Math.cos(a) * 0.3, drag: 0.8, rotV: (R() - 0.5) * 3, col: R() < 0.55 ? [0.35, 1.0, 0.5] : [1.0, 0.82, 0.3] });
      }
    },
    // the healer at work: a golden glint in his hands
    tend(x, y, z) {
      spawn(x, y + 0.42, z, { keep: 1, frame: 13, life: 0.5, s0: 0.45, s1: 0.12, a: 1, rotV: 3, col: [1.0, 0.85, 0.35] });
    },
    // the dervish's whirl: sparks spiral off him and a ring of sparkles runs out over the ground toward the edge of his reach
    whirl(x, y, z, reach) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * 6.283 + R() * 0.3, h = 0.15 + R() * 0.55, sp = 1.3 + R() * 0.9;
        spawn(x + Math.cos(a) * 0.25, y + h, z + Math.sin(a) * 0.25, { keep: k % 2, frame: 13, life: 0.9 + R() * 0.4, s0: 0.32, s1: 0.06, a: 1,
          vx: (Math.cos(a) * 0.6 - Math.sin(a)) * sp, vy: 0.3 + R() * 0.4, vz: (Math.sin(a) * 0.6 + Math.cos(a)) * sp, drag: 1.6, rotV: 4, col: k % 3 ? [1.0, 0.8, 0.25] : [0.35, 1.0, 0.5] });
      }
      for (let k = 0; k < 28; k++) { // low sparkles racing outward along the ground
        const a = (k / 28) * 6.283, sp = reach / 1.0;
        spawn(x + Math.cos(a) * 0.3, y + 0.08, z + Math.sin(a) * 0.3, { keep: k % 2, frame: 13, life: 0.95, s0: 0.24, s1: 0.1, a: 1,
          vx: Math.cos(a) * sp, vy: 0.05, vz: Math.sin(a) * sp, drag: 0.9, rotV: 3, col: k % 2 ? [1.0, 0.8, 0.25] : [0.35, 1.0, 0.5] });
      }
    },
    // ---- composites ----
    boulderImpact(x, z) {
      fx.ring(x, z, 2.2); fx.dust(x, 0.15, z, 9, 1.6, 0.9); fx.debris(x, 0.2, z, 8, 2.8); fx.sparks(x, 0.3, z, 3);
    },
    naphthaBurst(x, y, z) { for (let k = 0; k < 8; k++) { const a = k * 0.785, r = k % 2 ? 0.55 : 0.25; fx.fire(x + Math.cos(a) * r, y, z + Math.sin(a) * r); } fx.sparks(x, y + 0.2, z, 8); fx.smoke(x, y + 0.6, z, true, 1.1); },
    boulderTrail(x, y, z) {
      spawn(x, y, z, { frame: puffFrame(false), life: 0.6, s0: 0.2, s1: 0.55, a: 0.5, wind: 0.5, drag: 1, col: SAND_DK });
    },
    arrowLand(x, y, z, onStone) {
      if (onStone) { fx.sparks(x, y, z, 2); fx.debris(x, y, z, 2, 1.2); } else fx.dust(x, 0.06, z, 2, 0.4, 0.25);
    },
    collapse(x, z, h = 1) {
      fx.ring(x, z, 3.2); fx.dust(x, 0.3, z, 14, 2.6, 1.4); fx.dust(x, 0.6 * h, z, 8, 1.4, 1.1, STONE);
      fx.debris(x, 0.5 * h, z, 12, 3.2); for (let k = 0; k < 4; k++) fx.smoke(x + (R() - 0.5), 0.6 * h, z + (R() - 0.5), true, 1.4);
    },
    construct(x, z) { fx.dust(x, 0.1, z, 6, 1.4, 0.6); fx.ring(x, z, 1.4); },
    meleeHit(x, y, z) { fx.sparks(x, y, z, 2); fx.dust(x, 0.06, z, 1, 0.4, 0.22); },
    death(x, z) { fx.dust(x, 0.08, z, 3, 0.6, 0.35); },
  };
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();

  function step(dt, fog) {
    if (fog) { fogColor.value.copy(fog.color); fogNear.value = fog.near; fogFar.value = fog.far; }
    const P = iPos.array, C = iCol.array, M = iMisc.array;
    const wx = WIND_X * windForce.value, wz = WIND_Z * windForce.value; // smoke leans with the same gusts as trees and flags
    let m = 0;
    for (let i = 0; i < n;) {
      life[i] -= dt;
      if (life[i] <= 0) { // swap-remove
        const l = --n;
        if (l !== i) {
          for (let k = 0; k < 3; k++) { pos[i * 3 + k] = pos[l * 3 + k]; vel[i * 3 + k] = vel[l * 3 + k]; col[i * 3 + k] = col[l * 3 + k]; }
          life[i] = life[l]; max[i] = max[l]; s0[i] = s0[l]; s1[i] = s1[l]; rot[i] = rot[l]; rotV[i] = rotV[l]; a0[i] = a0[l];
          frame[i] = frame[l]; flat[i] = flat[l]; grav[i] = grav[l]; drag[i] = drag[l]; wind[i] = wind[l]; fadeIn[i] = fadeIn[l];
        }
        continue;
      }
      const k3 = i * 3, dk = Math.max(0, 1 - drag[i] * dt);
      vel[k3 + 1] -= grav[i] * dt; vel[k3] *= dk; vel[k3 + 1] *= grav[i] ? 1 : dk; vel[k3 + 2] *= dk;
      pos[k3] += (vel[k3] + wx * wind[i]) * dt; pos[k3 + 1] += vel[k3 + 1] * dt; pos[k3 + 2] += (vel[k3 + 2] + wz * wind[i]) * dt;
      if (grav[i] && pos[k3 + 1] < 0.04) { pos[k3 + 1] = 0.04; vel[k3 + 1] *= -0.25; vel[k3] *= 0.5; vel[k3 + 2] *= 0.5; }
      rot[i] += rotV[i] * dt;
      const t = 1 - life[i] / max[i];                                         // 0 -> 1 over the life
      const fade = Math.min(1, fadeIn[i] > 0 ? t / fadeIn[i] : 1) * (1 - t * t);
      const size = s0[i] + (s1[i] - s0[i]) * (1 - (1 - t) * (1 - t));          // ease-out growth
      P[m * 3] = pos[k3]; P[m * 3 + 1] = pos[k3 + 1]; P[m * 3 + 2] = pos[k3 + 2];
      C[m * 4] = col[k3]; C[m * 4 + 1] = col[k3 + 1]; C[m * 4 + 2] = col[k3 + 2]; C[m * 4 + 3] = a0[i] * fade;
      M[m * 4] = size; M[m * 4 + 1] = rot[i]; M[m * 4 + 2] = frame[i]; M[m * 4 + 3] = flat[i];
      m++; i++;
    }
    geo.instanceCount = m;
    iPos.needsUpdate = iCol.needsUpdate = iMisc.needsUpdate = true;
  }
  return {
    fx, step, spawn, // spawn: for headless checks
    setBudget(b) { budget = b; },        // low-quality mode: spawn only this share of particles
    clear() { n = 0; geo.instanceCount = 0; },
    get count() { return n; },
  };
}
