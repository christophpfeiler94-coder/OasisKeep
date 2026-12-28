// What moves at the aqueducts: the water wheels in the oasis and the canals, and the chains of clay pots over wells and cisterns.
// All of one kind are a single instanced mesh; the clock of the cloth turns them, so they stop while the game is paused.
import * as THREE from 'three';
import { merge } from './render-models.js';
import { shelterBake } from './occlusion.js';
import { scanId } from './scan-library.js';
import { SETS, MARBLE } from './ark-marble.js';
import { civicNames } from './civic-names.js';
import { wheel, drum, jar, STUFF, WHEEL, LIFT, BRICK, LIME, BED, WOOD, OLD, CLAY, CORD, LAPIS, TURQUOISE } from './aqueduct-kit.js';

// The parts as one shape, with the scan of every part and the shade it stands in.
export function clad(parts) {
  const kinds = parts.map(p => STUFF[p.c]), counts = parts.map(p => (p.g.index || p.g.attributes.position).count), geo = merge(parts), a = geo.attributes, n = a.position.count;
  const scan = new Float32Array(4 * n), mask = shelterBake(a.position.array, a.normal.array, Uint32Array.from({ length: n }, (_, i) => i));
  let at = 0; counts.forEach((count, k) => { const [name, tone, glazed] = kinds[k]; for (const end = at + count; at < end; at++) scan.set([scanId[name], tone * (parts[k].tone || 1), 0, glazed], 4 * at); });
  geo.setAttribute('_scan', new THREE.BufferAttribute(scan, 4)); geo.setAttribute('_shelter', new THREE.BufferAttribute(Float32Array.from(mask, x => x / 255), 1));
  return geo;
}

// The same parts in the stone of the keep's second level (2, travertine) or third (3, marble): _tile holds the place on the sheets of
// ark-marble.js, or of civic-materials.js for what is not stone. One tile is 10 of the masons' units (tools/ark/ark.py).
const ROWS = { inlay: [162, 290], cope: [302, 414], vine: [426, 626], stars: [638, 798], cable: [810, 874] };
const SLABS = [[.122, .470, .008, .184], [.486, .826, .008, .184], [.168, .448, .672, .854], [.462, .734, .672, .854]]; // clear of the joints
const OTHER = { [LIME]: ['lime_coat', 1.6], [BED]: ['lime_coat', 1.6], [WOOD]: ['new_timber', 2], [OLD]: ['oldwood', 2], [CLAY]: ['terracotta', 3], [CORD]: ['burlap', 6] };
const BOND = 10 * Math.SQRT2, ASHLAR = 10 / 11;
export function stoneClad(parts, level) {
  const sheets = SETS[level > 2 ? 'ark' : 'honey'].layers, layer = name => MARBLE + sheets.indexOf(name), counts = parts.map(p => (p.g.index || p.g.attributes.position).count);
  const geo = merge(parts), P = geo.attributes.position.array, n = P.length / 3, tile = new Float32Array(4 * n), mask = shelterBake(P, geo.attributes.normal.array, Uint32Array.from({ length: n }, (_, i) => i));
  let from = 0;
  parts.forEach((p, k) => {
    const to = from + counts[k], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = from; i < to; i++) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], P[3 * i + a]); hi[a] = Math.max(hi[a], P[3 * i + a]); }
    const size = hi.map((v, a) => v - lo[a]), [big, mid, small] = [...size].sort((a, b) => b - a), long = size.indexOf(big), other = OTHER[p.c], glazed = p.c === LAPIS || p.c === TURQUOISE;
    const band = p.band?.[level - 2] || (!other && !glazed && p.c !== BRICK && big > .36 && mid < .2 && 'cope'), slab = SLABS[k % SLABS.length];
    for (let i = from; i < to; i += 3) {
      const v = a => [0, 1, 2].map(j => P[3 * i + 3 * j + a]), e = [0, 1, 2].map(a => v(a)[1] - v(a)[0]), f = [0, 1, 2].map(a => v(a)[2] - v(a)[0]);
      const N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]].map(Math.abs), out = N.indexOf(Math.max(...N));
      const [A, B] = out === 0 ? [2, 1] : out === 1 ? [0, 2] : [0, 1];                                   // along and up the face
      for (let j = i; j < i + 3; j++) {
        const at = a => P[3 * j + a], put = (u, w, m, rough = .4) => tile.set([u, w, m, rough], 4 * j);
        if (p.skin === 'medal') put(.5 + (at(A) - (lo[A] + hi[A]) / 2) / size[A] * (out === 2 ? .92 : .1), .5 - (at(B) - (lo[B] + hi[B]) / 2) / size[B] * (out === 2 ? .92 : .1), layer('medal'), .25);
        else if (p.skin === 'dome') {
          const cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2, mean = Math.atan2(v(2).reduce((a, b) => a + b) / 3 - cz, v(0).reduce((a, b) => a + b) / 3 - cx); let a = Math.atan2(at(2) - cz, at(0) - cx);
          if (Math.hypot(at(2) - cz, at(0) - cx) < 1e-4) a = mean; a = mean + Math.atan2(Math.sin(a - mean), Math.cos(a - mean));
          put(a * 2 / Math.PI, .99 - .97 * (at(1) - lo[1]) / size[1], layer('dome'), .2);
        } else if (other) put(at(A) * other[1], -at(B) * other[1], civicNames.indexOf(other[0]), .85);
        else if (glazed) put(.5 + (at(A) - lo[A]) * .2, .2 + (at(B) - lo[B]) * .2, layer('dome'), .2);
        else if (band && out !== long) {
          const [top, foot] = ROWS[band], q = A === long ? B : A, high = p.band ? size[q] : Math.max(size[q], .062), turn = Math.max(1, Math.round(4 * (foot - top) / 1024 / high)) / 4;
          put(at(long) * turn, (foot - 2 - (foot - top - 4) * (at(q) - lo[q]) / Math.max(size[q], 1e-6)) / 1024, layer('trims'), .35);
        } else if (p.c === BRICK && mid > .1) put(at(A) * BOND, -at(B) * BOND, layer('bond'), .35);
        else if (mid > .19 && small > .05) put(at(A) * ASHLAR + k * .137, -at(B) * ASHLAR + k * .291, layer('ashlar'), .35);
        else { const fit = Math.min(ASHLAR, (slab[1] - slab[0]) / size[A], (slab[3] - slab[2]) / size[B]); put(slab[0] + (at(A) - lo[A]) * fit, slab[3] - (at(B) - lo[B]) * fit, layer('ashlar'), .35); }
      }
    }
    from = to;
  });
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(2 * n), 2)); geo.setAttribute('_tile', new THREE.BufferAttribute(tile, 4)); geo.setAttribute('_shelter', new THREE.BufferAttribute(Float32Array.from(mask, x => x / 255), 1));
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
