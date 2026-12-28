// Camels at work and at large: the pack camels of the camel yard (economy.js CAMELS) with what they carry in their panniers, the
// goods heaped for them beside a workplace, the youngster walking the trainer's ring, and the wild ones (wild-camels.js).
import * as THREE from 'three';
import { samplePose, still, follow } from './motion.js';
import { wantUnit } from './render-assets.js';
import { CAMELS, ECO, heapLoads, workSpot, WORK_SPOTS } from './economy.js';
import { wildCamels } from './wild-camels.js';

const { sin, cos, PI, hypot, atan2, min, max, floor, exp, tan } = Math;
export const camelStride = { dromedary: .50 * 1.06, packcamel: .62 * 1.06 }; // tiles in one cycle of the walk at size 1 (tools/living/camels.py)
export const camelRing = .5;                                 // radius of the ring in the yard
// The hollows of the two panniers of the pack camel, .50 up: ahead and aside of the middle, as the baskets hang on the model.
export const PANNIERS = [[-.100, .220], [-.070, -.222]];
const FILL = [[.95, .82], [.98, .93], [1, 1]];               // one, two or three workplace loads: how wide and how high they lie
// How the body of the walking pack camel carries them, w the phase of the walk: up, and leaning to one side (Camel.step in tools/living/camels.py).
const heave = w => -.010 + .007 * sin(2 * w - .5), swing = w => .045 * sin(w + .35);
const STACK = new Set(['stone', 'wood', 'wheat', 'iron', 'marble']);
const HEAP = [[-.33, 0], [-.11, 0], [.11, 0], [.33, 0]];     // along the wall, the second row before it or on top

// The rope from the trainer's hands to the youngster's halter: a sagging line of unit length along x.
function halter() {
  const path = new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map(t => new THREE.Vector3(t, -.62 * t * (1 - t), 0)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(path, 10, .011, 5), new THREE.MeshStandardNodeMaterial({ color: 0x8b7146, roughness: 1 }));
  m.visible = false; m.frustumCulled = false; return m;
}
export function camels({ scene, drawKey, uModel, ground, goods, load, logs, size }) {
  const wild = wildCamels(), key = {}, records = new Map(), ropes = []; let tied = 0; let frame = 0, clock = 0, shown = 0;
  const volume = new THREE.Frustum(), vp = new THREE.Matrix4(), ball = new THREE.Sphere();
  const visible = (x, y, z, r) => { ball.center.set(x, y, z); ball.radius = r; return volume.intersectsSphere(ball); };
  const pitchOf = (x, z, dir) => { const c = cos(dir) * .42, n = sin(dir) * .42; return atan2(ground(x + c, z + n) - ground(x - c, z - n), .84); };
  function pose(kind, stride, scale, gait, seedling) { // stride: the way it has come, in tiles
    const model = uModel[kind];
    still(key);
    if (gait > .02) { samplePose(key, model.walk, stride / scale / camelStride[kind] * model.walk.length); if (gait < 1) { if (key.mix > .5) key.from = key.to; key.to = 'idle'; key.mix = 1 - gait; } return; }
    const f = (clock / 7.3 + seedling * .37) % 1, set = model.sets.look, k = floor(clock / 7.3 + seedling * .37) % 3; // a slow look round, then still again
    if (set?.length && f < .5) { key.to = set[k]; const u = min(1, sin(f * 2 * PI) * 1.9); key.mix = u * u * (3 - 2 * u); }
  }
  function draw(kind, coat, x, z, dir, scale, h = ground(x, z), slope = pitchOf(x, z, dir)) {
    drawKey(uModel[kind], key, coat, x, h, z, dir, scale, 0, 0, -slope, 0, 0, .003 * sin(clock * 1.1 + x)); shown++;
  }
  function walk(s, b, dt, now, fraction) { // the camels of one yard, or of one woodcutter
    const own = s.team && s.team[b.owner] === s.team[0] ? 0 : 1, a = 1 - exp(-dt * 5);
    for (const c of b.camels) {
      const id = b.id * 8 + c.n; let r = records.get(id); if (!r) records.set(id, r = { dir: c.dir, stride: 0, gait: 0 });
      r.seen = frame; const d = follow(r, c.x, c.y, now, fraction, dt); r.stride += d; r.gait += ((d > dt * .12 ? 1 : 0) - r.gait) * min(1, dt * 6);
      r.dir += atan2(sin(c.dir - r.dir), cos(c.dir - r.dir)) * a;
      const model = uModel.packcamel; if (!visible(r.x, .5, r.y, 2.4)) continue; if (!model) { wantUnit('packcamel'); continue; }
      const h = ground(r.x, r.y) + (r.lift = (r.lift || 0) + ((c.floorH || 0) - (r.lift || 0)) * min(1, dt * 6)), slope = c.inside ? 0 : pitchOf(r.x, r.y, r.dir);
      pose('packcamel', r.stride, size, r.gait, id); draw('packcamel', own, r.x, r.y, r.dir, size, h, slope);
      if (c.carrying) {
        const w = r.stride / size / camelStride.packcamel * 2 * PI, lean = r.gait * swing(w), up = .5 + r.gait * heave(w), [wide, high] = FILL[min(3, c.full || 1) - 1];
        PANNIERS.forEach(([ahead, aside], i) => load(c.carrying, r.x, h, r.y, r.dir, size, -slope, ahead, up, aside - lean * .3, -lean, id + i * 2.6, wide, high));
      }
    }
  }
  // the wood somebody felled by hand, where it lies (woodcraft.js), and the camels that fetch it (woodcrew.js)
  function felled(s, dt, now, fraction) {
    for (const o in s.craft) {
      const c = s.craft[o]; if (c.train) walk(s, { id: -1 - o, owner: +o, camels: c.train }, dt, now, fraction);
      for (const h of c.heaps || []) if (visible(h.x, .1, h.y, .6)) logs(h.x, h.y, h.n, h.id * 2.4);
    }
  }
  function packs(s, dt, now, fraction) {
    felled(s, dt, now, fraction);
    for (const b of s.buildings.values()) {
      if (b.type === 'camelyard' && b.camels) {
        walk(s, b, dt, now, fraction);
        // the trainer has one more in hand: it goes round him on the rope
        if (b.train > 0 && b.camels.length < CAMELS.most && s.units.get(b.worker)?.inside === b.id) {
          const p = workSpot(b, WORK_SPOTS.camelyard), v = .42 * now, t = v / camelRing, x = p.x + cos(t) * camelRing, z = p.y + sin(t) * camelRing;
          if (visible(x, .5, z, 2)) { if (uModel.dromedary) { pose('dromedary', v, size * .8, 1, 0); draw('dromedary', 0, x, z, t + PI / 2 + .12, size * .8, ground(x, z) + p.h, 0); tie(p, x, z, t + PI / 2 + .12, v); } else wantUnit('dromedary'); }
        }
      } else if (b.pile || b.feed) heap(b);
    }
  }
  function tie(p, x, z, dir, v) {
    let m = ropes[tied]; if (!m) { ropes[tied] = m = halter(); scene.add(m); } tied++;
    const s = size * .8, a = atan2(z - p.y, x - p.x), hx = p.x + cos(a) * .13, hz = p.y + sin(a) * .13, hy = ground(hx, hz) + p.h + .47;
    const nx = x + cos(dir) * .46 * s, nz = z + sin(dir) * .46 * s, ny = ground(nx, nz) + p.h + (.77 + .012 * sin(v / s / camelStride.dromedary * 4 * PI)) * s, w = hypot(nx - hx, nz - hz);
    m.visible = true; m.position.set(hx, hy, hz); m.rotation.set(0, -atan2(nz - hz, nx - hx), atan2(ny - hy, w), 'YXZ'); m.scale.set(hypot(w, ny - hy), .5, 1);
  }
  function heap(b) {
    const p = b.camp, cx = p ? p.x : b.x + b.w / 2, cz = p ? p.y : b.y + b.h + .2; if (!visible(cx, .3, cz, 1.6)) return;
    const X = p?.side || 0, Z = p?.up ?? -1, along = X ? [0, 1] : [1, 0]; let n = 0;
    for (const [q, loads] of [[b.pile, heapLoads(b)], [b.feed, b.feed ? b.feed.n / (ECO[b.type]?.batch || 1) : 0]]) {
      if (!q || !(q.n > 0)) continue;
      const high = STACK.has(q.res);
      for (let i = 0, k = min(8, max(1, Math.round(loads * 2))); i < k && n < 12; i++, n++) {
        const [u] = HEAP[n % 4], row = floor(n / 4), out = .36 - (high ? .1 * (row === 2) : row * .2), h = high && row === 1 ? .1 : 0, j = ((n * 7 + b.id) % 5 - 2) * .012;
        const x = cx + X * (out - .02) + along[0] * (u + (h ? .1 : j)), z = cz + Z * (out - .02) + along[1] * (u + (h ? .1 : j));
        goods(q.res, x, ground(x, z) + h, z, (X ? PI / 2 : 0) + j * 14, .74);
      }
    }
  }
  function free(s, dt) {
    wild.step(s, dt, c => visible(c.x, .5, c.y, 1.5));
    const model = uModel.dromedary;
    for (const c of wild.herd) {
      if (!visible(c.x, .5, c.y, 3)) continue; if (!model) { wantUnit('dromedary'); continue; }
      if (c.st === 'graze' && c.gait < .02) { // down to the scrub, some mouthfuls, up again
        const set = model.sets.lower, chew = model.sets.graze, t = min(c.t, max(0, c.span - c.t)) / 2.4; still(key);
        if (t < 1) { const f = t * t * (3 - 2 * t) * set.length, i = floor(f); key.from = i ? set[i - 1] : 'idle'; key.to = set[min(i, set.length - 1)]; key.mix = f - i; }
        else { const f = c.t * .55 % 2; key.from = chew[0]; key.to = chew[1]; const u = f < 1 ? f : 2 - f; key.mix = u * u * (3 - 2 * u); }
      } else pose('dromedary', c.stride, size * c.size, c.gait, c.look);
      draw('dromedary', c.coat, c.x, c.y, c.dir, size * c.size);
    }
  }
  return {
    frame(s, dt, now, fraction, camera) {
      volume.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
      frame++; clock += dt; shown = tied = 0; packs(s, dt, now, fraction); free(s, dt);
      for (let i = tied; i < ropes.length; i++) ropes[i].visible = false;
      if (frame % 300 === 0) for (const [id, r] of records) if (r.seen < frame - 300) records.delete(id);
    },
    /** Which way the trainer of this yard turns to face the camel on the rope, or null. */
    leads(b, now) { return b.train > 0 && b.camels.length < CAMELS.most ? .42 * now / camelRing + .3 : null; },
    clear() { wild.clear(); records.clear(); }, get shown() { return shown; }, wild,
  };
}
