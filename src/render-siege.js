import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BUILDINGS, GATES, TOWERS } from './defs.js';
import { breachStage, RAMPART, SAPPER } from './siege.js';
import { tileHash } from './core.js';
import { BUILDING_H } from './dimensions.js';

const LAID = { road: 1, canal: 1, pitch: 1, killingpit: 1 }; // flat on the ground: nothing to come down

function woodwork(ladder) {
  const parts = [];
  function timber(x, y, z, w, h, d, colour, angle = 0) {
    const g = new T.BoxGeometry(w, h, d).rotateZ(angle).translate(x, y, z);
    const c = new T.Color(colour), arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) c.toArray(arr, i);
    g.setAttribute('color', new T.BufferAttribute(arr, 3));
    parts.push(g);
  }
  if (ladder) {
    // Tall side rails stand out from the wall at the foot.
    for (const z of [-.14, .14]) {
      timber(.41, .66, z, .044, 1.49, .043, 0x784124, .34);
      for (let k = 0; k < 10; k++) timber(.62 - .046 * k, .085 + .13 * k, z, .056, .031, .056, 0xb99d69, .34);
    }
    for (let k = 0; k < 10; k++) timber(.62 - .046 * k, .085 + .13 * k, 0, .034, .032, .37, 0xc98e51, .34);
  } else {
    timber(.245, .138, 0, .05, .28, .34, 0x251810);
    for (const z of [-.18, .18]) {
      timber(.32, .15, z, .087, .32, .064, 0x774627);
      timber(.41, .13, z, .055, .39, .041, 0xb4814b, .65);
    }
    timber(.31, .315, 0, .11, .073, .49, 0x81542f);
  }
  return mergeGeometries(parts);
}

function puddle() { // oil soaking into the sand: runs out in uneven tongues, no drawn edge
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) / n * 2 - 1, y = (j + .5) / n * 2 - 1, a = Math.atan2(y, x), at = (j * n + i) * 4;
    const rim = .74 + .07 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 7 + 2) + .035 * Math.sin(a * 13), k = Math.max(0, Math.min(1, (rim - Math.hypot(x, y)) / .2));
    data[at] = 36; data[at + 1] = 16; data[at + 2] = 8; data[at + 3] = Math.round(255 * k * k * (3 - 2 * k));
  }
  const map = new T.DataTexture(data, n, n); map.colorSpace = T.SRGBColorSpace; map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true; return map;
}

export function createSiegeView(scene, Inst, fx, ground, wallShape, fine = () => false) { // fine: whether a building stands in the pale stone of the upper levels
  const stone = new T.MeshLambertMaterial({ color: 0xffffff });
  const wood = new T.MeshLambertMaterial({ vertexColors: true });
  const chunks = new Inst(scene, new RoundedBoxGeometry(1, 1, 1, 1, .1), stone, 192, { color: true, cast: true, receive: true });
  const clods = new Inst(scene, new T.DodecahedronGeometry(1, 0), stone, 64, { color: true, cast: true });
  const ladders = new Inst(scene, woodwork(true), wood, 12, { cast: true, receive: true });
  const shoring = new Inst(scene, woodwork(false), wood, 12, { cast: true });
  const pools = new Inst(scene, new T.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2),
    new T.MeshLambertMaterial({ map: puddle(), opacity: .85, transparent: true, depthWrite: false }), 8);
  const debris = [], falling = [], q = new T.Quaternion(), matrix = new T.Matrix4(), rotation = new T.Euler();
  const pos = new T.Vector3(), dims = new T.Vector3(), colour = new T.Color();
  const batches = [chunks, clods, ladders, shoring, pools];
  let burning = 0;
  function block(x, y, z, yaw, pitch, roll, w, h, d, wood, value, pale) {
    const i = chunks.next();
    q.setFromEuler(rotation.set(pitch, yaw, roll, 'YXZ'));
    matrix.compose(pos.set(x, y, z), q, dims.set(w, h, d)).toArray(chunks.M, i * 16);
    colour.setHex(wood ? 0x805133 : pale ? 0xdcc9ab : 0xb89263).multiplyScalar(value);
    chunks.color(i, colour.r, colour.g, colour.b);
  }
  function breakApart(x, z, id, type, h, count, blast = false, kickX = 0, kickZ = 0) {
    const timber = type === 'palisade' || !!GATES[type];
    const width = blast ? .31 : (BUILDINGS[type]?.w || 1) * .6;
    const floor = ground(x,z);
    for (let k = 0; k < count; k++) {
      const r = n => tileHash(id + k * 31, 57 * k + n * 341);
      const a = r(1) * Math.PI * 2, speed = (.3 + r(2) * 1.7) * (blast ? 1.8 : 1);
      const w = .1 + r(5) * .19;
      if (debris.length >= 320) debris.shift();
      debris.push({ x: x + (r(4) - .5) * width, z: z + (r(3) - .5) * width,
        y: blast ? Math.max(floor + .12, h + (r(6) - .5) * .25) : floor + .2 + h * r(6),
        vx: speed * Math.cos(a) + kickX, vz: speed * Math.sin(a) + kickZ, vy: (blast ? 2 : 0) + r(7) * 1.8,
        w: timber ? w * 1.75 : w, h: w * (timber ? .3 : .53), d: w * (timber ? .34 : .7),
        yaw: a, spin: (r(8) - .5) * (timber ? 13 : 7), shade: .64 + r(9) * .62,
        t: 0, bounced: 0, timber, age: 7 + r(11) * 4 });
    }
  }
  function destroyed(e, rec) {
    const { x, y: z, id, btype: type } = e;
    const razed = e.type !== 'demolish', width = BUILDINGS[type]?.w || 1;
    const isTower = TOWERS[type] || type === 'keep', fort = RAMPART({ type }) || type === 'keep';
    if (!fort && (width < 2 || LAID[type])) return;
    const h = isTower ? 2.8 : fort ? 1.2 : Math.max(.7, (BUILDING_H[type] || 1.2) * .8);
    if (razed || !fort) breakApart(x, z, id, type, h, !razed ? 3 * width : isTower ? 42 : fort ? 14 : 8 * width);
    if (!rec?.mesh || width < 2 || falling.length >= 8) return;
    // Keep the real roof and masonry visible during the first half second.
    const shell = rec.mesh.clone(false);
    scene.add(shell);
    falling.push({ shell, t: 0, h: isTower ? h : rec.mesh.geometry.boundingBox?.max.y || h, dir: (id % 2 ? 1 : -1) * (isTower ? .18 : razed ? .1 : .03) });
  }
  function scars(b, stage, state) {
    const x = b.x + b.w * .5, z = b.y + b.h * .5;
    if (b.type === 'wall' && stage === 2) {
      // The surviving edge stones on the otherwise open parapet.
      const alongZ = wallShape(state, b).ns;
      for (let i = 0; i < 3; i++) {
        const d = (i - 1) * .33;
        if (tileHash(b.id, i) < .25) continue;
        block(x + (alongZ ? 0 : d), 1.087, z + (alongZ ? d : 0), (alongZ ? 1.57 : 0) + .1 * i,
          .1 * i, .06, .23, .097, .33, false, .82, fine(b));
      }
    }
    for (let i = 0; i < stage * 6; i++) {
      const angle = tileHash(b.id, i + 21) * Math.PI * 2;
      const d = .38 + .29 * tileHash(i, b.id), w = .07 + .115 * tileHash(i + 1, b.id);
      block(x + Math.cos(angle) * d * b.w, .045, z + Math.sin(angle) * d * b.h, angle, .17, angle * .27,
        w, w * .53, w * .72, b.type === 'palisade', .55 + d * .52, fine(b));
    }
  }
  function site(b) {
    const job = b.ladder || b.sap, progress = b.ladder ? 1 : Math.min(1, job.work / SAPPER[job.mode].seconds);
    const yaw = Math.atan2(-job.dy, job.dx), x = b.x + b.w / 2, z = b.y + b.h / 2;
    const reach = Math.hypot(job.dx, job.dy);
    if (!b.ladder && job.mode === 'tunnel') {
      shoring.put(shoring.next(), x + Math.cos(yaw) * (reach - .45), 0, z - Math.sin(yaw) * (reach - .45), yaw, 1, .5 + progress * .5, 1);
      for (let k = 0; k < 3 + progress * 10; k++) {
        const i = clods.next(), off = .28 + tileHash(b.id, k) * .32, size = .066 + .09 * tileHash(k, b.id);
        const angle = -yaw + (k % 2 ? .8 : -.8);
        clods.put(i, x + job.dx * .76 + Math.cos(angle) * off, .039, z + job.dy * .76 + Math.sin(angle) * off, k, size, size * .72, size);
        clods.color(i, .34, .18, .073);
      }
    } else {
      ladders.put(ladders.next(), x, 0, z, yaw, 1, (.13 + .87 * progress) * (b.type === 'palisade' ? .76 : 1), 1);
    }
  }
  function frame(state, dt, plumes, audio) {
    for (const batch of batches) batch.begin();
    for (const b of state.buildings.values()) {
      if (b.sap || b.ladder) site(b);
      if (RAMPART(b) && b.hp <= b.maxHp * .65) scars(b, breachStage(b), state);
    }
    burning -= dt;
    for (const pool of state.mil.oil || []) {
      const t = Math.min(1, pool.end - state.time);
      pools.put(pools.next(), pool.x, ground(pool.x, pool.y) + .014, pool.y, 0, t * 1.24, 1, t * 1.08);
      if (burning <= 0&&!plumes?.has(pool)) for (let k = 0; k < 5; k++) {
        const a = k * 1.26 + state.time;
        fx.fire(pool.x + .7 * Math.cos(a), .15, pool.y + .7 * Math.sin(a));
      }
    }
    if (burning <= 0) burning = .14;
    for (let i = falling.length - 1; i >= 0; i--) {
      const f = falling[i], m = f.shell;
      f.t += dt;
      const t = Math.min(1, f.t / (.6 + .16 * f.h)); // the taller, the longer it takes
      m.position.y = -t * t * f.h;
      m.rotation.z = t * t * f.dir;
      m.scale.y = 1 - .63 * t * t;
      if (t >= 1) {
        fx.dust(m.position.x, .28, m.position.z, 7, 1.45, .6);
        scene.remove(m); falling.splice(i, 1);
      }
    }
    let keep = 0;
    for (const p of debris) {
      p.t += dt;
      if (p.t >= p.age) continue;
      debris[keep++] = p;
      if (p.bounced < 3 && dt > 0) {
        const steps = Math.max(1, Math.ceil(dt * 40)), step = dt / steps;
        for (let j = 0; j < steps; j++) {
          p.x += p.vx * step; p.z += p.vz * step;
          p.vy -= 9.81 * step; p.y += p.vy * step;
          const floor = Math.max(0, ground(p.x, p.z)) + p.h * .5;
          if (p.y <= floor) {
            p.y = floor; p.vy *= -.32; p.vx *= .61; p.vz *= .61; p.bounced++;
            if (p.bounced === 1 && p.w > .2) {
              fx.dust(p.x, floor, p.z, 1, .52, .22);
              audio?.debris(p.x,p.z,floor,p.timber);
            }
            if (p.bounced >= 3) break;
          }
        }
      }
      const factor = p.bounced < 3 ? p.t * p.spin : 0;
      block(p.x, p.y - Math.max(0, p.t - p.age + 1) * .23, p.z, p.yaw, factor, factor * .65,
        p.w, p.h, p.d, p.timber, p.shade);
    }
    debris.length = keep;
    for (const batch of batches) { batch.end(); batch.mesh.visible = batch.n > 0; }
  }
  function clear() {
    for (const f of falling) scene.remove(f.shell);
    falling.length = 0; debris.length = 0; burning = 0;
  }
  return { frame, destroyed, breakApart, clear, debris,
    get meshes(){return [...falling.map(f=>f.shell),...batches.map(b=>b.mesh)];} };
}
