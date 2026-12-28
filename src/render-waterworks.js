// What moves at the aqueducts: the water wheels in the oasis and the canals, and the chains of clay pots over wells and cisterns.
// All of one kind are a single instanced mesh; the clock of the cloth turns them, so they stop while the game is paused.
import * as THREE from 'three';
import { merge } from './render-models.js';
import { shelterBake } from './occlusion.js';
import { scanId } from './scan-library.js';
import { wheel, drum, jar, STUFF, WHEEL, LIFT } from './aqueduct-kit.js';

// The parts as one shape, with the scan of every part and the shade it stands in.
export function clad(parts) {
  const kinds = parts.map(p => STUFF[p.c]), counts = parts.map(p => (p.g.index || p.g.attributes.position).count), geo = merge(parts), a = geo.attributes, n = a.position.count;
  const scan = new Float32Array(4 * n), mask = shelterBake(a.position.array, a.normal.array, Uint32Array.from({ length: n }, (_, i) => i));
  let at = 0; counts.forEach((count, k) => { const [name, tone, glazed] = kinds[k]; for (const end = at + count; at < end; at++) scan.set([scanId[name], tone, 0, glazed], 4 * at); });
  geo.setAttribute('_scan', new THREE.BufferAttribute(scan, 4)); geo.setAttribute('_shelter', new THREE.BufferAttribute(Float32Array.from(mask, x => x / 255), 1));
  return geo;
}

const PACE = .5, STEP = .092;             // of the wheel's turning, in radians a second; from one pot to the next, in tiles
// Where a chain that hangs from a drum of radius r down to `foot` has its point s, and which way it is going there: [z, y, angle about x].
export function along(s, drop, r = LIFT.r) {
  const bend = Math.PI * r, all = 2 * (drop + bend); s = ((s % all) + all) % all;
  if (s < drop) return [r, s, 0];                                                                 // up, the pots full
  if (s < drop + bend) { const a = (s - drop) / r; return [r * Math.cos(a), drop + r * Math.sin(a), -a]; } // over the drum
  if (s < 2 * drop + bend) return [-r, 2 * drop + bend - s, -Math.PI];                            // down, mouth first
  const a = (s - 2 * drop - bend) / r; return [-r * Math.cos(a), -r * Math.sin(a), -Math.PI - a];
}

export function createLifts(scene, clock, mat) {
  const sets = {}, wheels = [], chains = [], M = new THREE.Matrix4(), T = new THREE.Matrix4(), X = new THREE.Matrix4(); let moved = true, last = NaN;
  function set(key, parts, count) {
    let s = sets[key]; if (!s && !count) return null;
    if (!s) { const near = clad(parts(false)), far = clad(parts(true)); s = sets[key] = { near, far, mesh: null }; }
    if (!s.mesh || s.mesh.instanceMatrix.count < count) {
      if (s.mesh) { scene.remove(s.mesh); s.mesh.dispose(); }
      const m = s.mesh = new THREE.InstancedMesh(s.near, mat, Math.max(4, Math.ceil(count * 1.5))); m.castShadow = m.receiveShadow = true; m.name = 'Waterworks'; m.boundingSphere = new THREE.Sphere(); scene.add(m);
    }
    s.mesh.count = count; s.mesh.visible = count > 0; return s.mesh;
  }
  const ring = (mesh, list, r) => { if (!list.length) return; const box = new THREE.Box3(); for (const c of list) box.expandByPoint(new THREE.Vector3(c.x, .5, c.z)); box.getBoundingSphere(mesh.boundingSphere); mesh.boundingSphere.radius += r; };
  const stand = c => M.makeRotationY(c.yaw).setPosition(c.x, c.y, c.z);
  const turned = angle => T.multiplyMatrices(M, X.makeRotationX(angle));
  let wheelMesh, drumMesh, jarMesh;
  return {
    begin() { wheels.length = chains.length = 0; },
    // Neighbours do not turn in step: each starts at an angle of its own.
    wheel(x, z, yaw, on) { wheels.push({ x, y: WHEEL.y, z, yaw, on, from: x * 1.7 + z * 2.3 }); },
    chain(x, z, yaw, foot, on) { const drop = LIFT.y - foot - LIFT.r; chains.push({ x, y: LIFT.y, z, yaw, on, foot: foot + LIFT.r, drop, from: x * .31 + z * .53, pots: Math.round(2 * (drop + Math.PI * LIFT.r) / STEP) }); },
    end() {
      wheelMesh = set('wheel', wheel, wheels.length); drumMesh = set('drum', drum, chains.length); jarMesh = set('jar', jar, chains.reduce((n, c) => n + c.pots, 0));
      ring(wheelMesh, wheels, 1); ring(drumMesh, chains, 1); ring(jarMesh, chains, 1); moved = true;
    },
    frame(eye, range) {
      const t = clock.value, still = !moved && t === last; last = t;
      for (const [key, list] of [['wheel', wheels], ['drum', chains], ['jar', chains]]) if (sets[key]?.mesh) {
        const { mesh, near, far } = sets[key], close = list.some(c => Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) < range), geo = close ? near : far;
        if (mesh.geometry !== geo) mesh.geometry = geo;
      }
      if (still || !wheels.length && !chains.length) return;
      if (wheels.length) { wheels.forEach((c, i) => { stand(c); wheelMesh.setMatrixAt(i, turned(c.from - (c.on ? t * PACE : 0))); }); wheelMesh.instanceMatrix.needsUpdate = true; }
      if (chains.length && (moved || chains.some(c => c.on))) {
        let n = 0;
        chains.forEach((c, i) => {
          const pace = c.on ? t * PACE : 0, all = 2 * (c.drop + Math.PI * LIFT.r); stand(c); drumMesh.setMatrixAt(i, turned(c.from - pace));
          for (let k = 0; k < c.pots; k++) {
            const [z, y, a] = along(c.from + pace * LIFT.r + k * all / c.pots, c.drop); turned(a);
            // turned about the pot's own middle, then moved to its place on the chain
            const e = T.elements, s = Math.sin(c.yaw), q = Math.cos(c.yaw); e[12] = c.x + z * s; e[13] = c.foot + y; e[14] = c.z + z * q; jarMesh.setMatrixAt(n++, T);
          }
        });
        drumMesh.instanceMatrix.needsUpdate = jarMesh.instanceMatrix.needsUpdate = true;
      }
      moved = false;
    },
    get meshes() { return Object.values(sets).map(s => s.mesh).filter(Boolean); },
  };
}
