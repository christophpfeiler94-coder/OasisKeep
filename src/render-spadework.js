// The sand the diggers move (spadework.js): what lies on the blade, the throw, the hole at their feet and the heap that grows beside
// it; and the sign with the spade over a digger who is selected. Heaps are only drawn. The wind levels them once the man is gone.
import * as THREE from 'three';
import { TERRAIN, MAP_W, MAP_H } from './defs.js';
import { SPADES, SPADE_SIGN, spadeKey, bladeAt, loadOn, beat, heapSize, digging, knows } from './spadework.js';

const MOST = 72, REST = 24, LEVEL = 14;              // heaps at once · seconds one lies untouched · and takes to blow away
const NEAR = 46;                                     // further away nobody sees a spadeful
const STEPS = 24;                                    // the ring of the sign fills in so many steps

// A mound one across from its middle and one high, its foot tucked under the ground, its sand lighter and darker by turns.
function mound(rings, sides, rough) {
  const pos = [0, 1, 0], col = [1, 1, 1], idx = [], bump = (i, j) => Math.sin(i * 12.99 + (j % sides) * 78.23) * 43758.55 % 1;
  for (let i = 1; i <= rings; i++) for (let j = 0; j < sides; j++) {
    const a = (j + i * .5) / sides * Math.PI * 2, q = i / rings, r = q * (1 + rough * (.7 * Math.sin(3 * a + 1) + .45 * Math.sin(5 * a)) + .25 * rough * bump(i, j) * (1 - q)), h = .5 + .5 * Math.cos(Math.PI * q) - .1 * q + rough * .4 * bump(i + 7, j) * q * (1 - q) * 4;
    pos.push(r * Math.cos(a), h, r * Math.sin(a)); const t = .94 + .1 * bump(i + 3, j) + .16 * q * q; col.push(t, t, t);
    const at = 1 + (i - 1) * sides, k = (j + 1) % sides;
    if (i === 1) idx.push(0, at + k, at + j); else idx.push(at - sides + j, at - sides + k, at + j, at - sides + k, at + k, at + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
function shade() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of [[0, .85], [.45, .6], [.8, .16], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
// step: how far the ring has come, 0 to STEPS; -1: without one, for a rival's man
function signTexture(step) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), foe = step < 0;
  const ring = (r, w, colour, share = 1) => { x.beginPath(); x.arc(64, 64, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share); x.lineWidth = w; x.strokeStyle = colour; x.stroke(); };
  x.fillStyle = '#120d08'; x.beginPath(); x.arc(64, 64, 63, 0, 7); x.fill();
  const g = x.createRadialGradient(52, 42, 6, 64, 64, 54); g.addColorStop(0, foe ? '#7d3a2c' : '#2f6d62'); g.addColorStop(1, foe ? '#3f1710' : '#12322c');
  x.fillStyle = g; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.fill();
  if (foe) ring(56, 7, '#e0755a'); else { ring(56, 9, '#4b3b22'); if (step) ring(56, 9, '#ffd36b', step / STEPS); }
  x.fillStyle = '#d9a75f'; x.beginPath(); x.moveTo(26, 92); x.quadraticCurveTo(44, 66, 62, 84); x.quadraticCurveTo(74, 74, 100, 92); x.arc(64, 64, 46, .65, Math.PI - .65); x.fill();
  x.save(); x.translate(26, 20); x.scale(2.95, 2.95); const spade = new Path2D(SPADE_SIGN);
  x.lineJoin = 'round'; x.lineWidth = 2; x.strokeStyle = '#120d08'; x.stroke(spade); x.fillStyle = '#fff1d2'; x.fill(spade); x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ground(x, z): height of the sand · fx(): the particles · sound(name, x, z, y)
export function spadework(scene, Inst, { ground, fx, sound }) {
  // sand from below is darker than what the sun has bleached: that is what tells a fresh heap from the dune it lies on
  const dug = new THREE.MeshStandardMaterial({ color: 0xd0a067, roughness: 1, vertexColors: true });
  const heaps = new Inst(scene, mound(8, 26, .1), dug, 24, { cast: true, receive: true });
  const loads = new Inst(scene, mound(3, 9, .2), dug, 16, { cast: true, receive: true });
  const holes = new Inst(scene, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a2412, map: shade(), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 24, { order: 4 });
  const works = new Map(), signs = [], looks = new Map(), blade = { at: [0, 0, 0], way: [0, 0, 0] };
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  let state = null, clock = 0, dist = 20, scale = 1, shown = 0;

  const look = (step) => { let m = looks.get(step); if (!m) looks.set(step, m = new THREE.SpriteMaterial({ map: signTexture(step), transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); return m; };
  // sand can lie there: not on rock, in water, in a dug channel or under a house
  const bare = (x, z) => {
    const i = Math.floor(z) * MAP_W + Math.floor(x); if (x < 0 || z < 0 || x >= MAP_W || z >= MAP_H) return false;
    const t = state.map.terrain[i], b = state.map.occ[i] && state.buildings.get(state.map.occ[i]);
    return t !== TERRAIN.ROCK && t !== TERRAIN.WATER && (!b || b.type === 'canal' && b.dug < 1);
  };
  const lay = (I, i, x, z) => { // tilted with the slope it lies on, whichever way it is turned
    const M = I.M, o = i * 16, e = .16, gx = (ground(x + e, z) - ground(x - e, z)) / (2 * e), gz = (ground(x, z + e) - ground(x, z - e)) / (2 * e);
    M[o + 1] = M[o] * gx + M[o + 2] * gz; M[o + 9] = M[o + 8] * gx + M[o + 10] * gz;
  };
  function workOf(u, x, z) {
    let w = works.get(u.id);
    if (w && Math.hypot(w.x - x, w.z - z) < .5) return w;
    if (w) works.set('left' + u.id + ':' + w.since, w);             // he has begun elsewhere: the old heap stays
    if (works.size >= MOST) works.delete(works.keys().next().value);
    works.delete(u.id); works.set(u.id, w = { x, z, n: 0, size: 0, since: clock, last: clock, heap: null, hole: null });
    return w;
  }
  return {
    begin(s, now, cam) {
      if (s !== state || now < clock) { state = s; works.clear(); }
      clock = now; dist = cam.dist; scale = Math.max(.42, Math.min(2.2, cam.dist / 22)); shown = 0;
      heaps.begin(); loads.begin(); holes.begin();
    },
    // The place between his frames, or -1 for a man who does not dig with a spade. k: his height as he is drawn.
    turn(u, r, frames, x, y, z, dir, k) {
      const spade = SPADES[u.kind]; if (!spade || frames !== spade.at.length) return -1;
      if (!(clock - r.spadeSeen < .3)) { r.spadeFrom = clock; r.spadeWas = 0; } // every man starts with a fresh spadeful
      r.spadeSeen = clock;
      const key = spadeKey(spade, (clock - r.spadeFrom) / spade.turn), was = r.spadeWas; r.spadeWas = key;
      if (dist > NEAR) return key;
      const c = Math.cos(dir), s = Math.sin(dir), px = (l, a) => x + (c * a + s * l) * k, pz = (l, a) => z + (s * a - c * l) * k;
      bladeAt(spade, key, blade);
      const [l, up, a] = blade.at, bx = px(l, a), by = y + up * k, bz = pz(l, a), now = beat(spade, was, key);
      if (now) {
        const w = workOf(u, x, z), sandy = bare(bx, bz); w.last = clock;
        if (now === 'bite') { w.hole = [bx, bz]; if (sandy) fx().spade('bite', bx, ground(bx, bz) + .03, bz, c, s); sound('spade', bx, bz, y); }
        else if (now === 'lift') fx().spade('lift', bx, by, bz, c, s);
        else {
          const [wl, , wa] = blade.way, far = .33 / k, tx = px(l + wl * far, a + wa * far), tz = pz(l + wl * far, a + wa * far), h = Math.hypot(tx - bx, tz - bz) || 1;
          w.heap ||= [tx, tz]; w.n++;
          fx().spade('toss', bx, by, bz, (tx - bx) / h, (tz - bz) / h, h, ground(tx, tz) + .05 + heapSize(w.n)[1] * .5); sound('spill', tx, tz, y);
        }
      }
      const load = loadOn(spade, key);
      if (load > .02) {
        const [wl, wu, wa] = blade.way; X.set(c * wa + s * wl, wu, s * wa - c * wl); Y.set(0, 1, 0).addScaledVector(X, -X.y).normalize(); Z.crossVectors(X, Y);
        const i = loads.next(), M = loads.M, o = i * 16, q = k * (.55 + .45 * load), sx = .095 * q, sy = .075 * k * load, sz = .062 * q;
        M[o] = X.x * sx; M[o + 1] = X.y * sx; M[o + 2] = X.z * sx; M[o + 3] = 0; M[o + 4] = Y.x * sy; M[o + 5] = Y.y * sy; M[o + 6] = Y.z * sy; M[o + 7] = 0;
        M[o + 8] = Z.x * sz; M[o + 9] = Z.y * sz; M[o + 10] = Z.z * sz; M[o + 11] = 0; M[o + 12] = bx; M[o + 13] = by; M[o + 14] = bz; M[o + 15] = 1;
        if (load > .9 && Math.random() < .3) fx().spade('trickle', bx, by, bz, 0, 0);
      }
      return key;
    },
    // over a man who is selected and digs; top: where his health bar hangs
    sign(u, x, top, z) {
      const job = digging(state, u); if (!job) return;
      let m = signs[shown]; if (!m) { signs[shown] = m = new THREE.Sprite(look(0)); m.renderOrder = 21; m.userData.noMirror = true; m.layers.mask = 1; scene.add(m); }
      shown++; m.material = look(knows(state, u) ? Math.round(job.done * STEPS) : -1); m.visible = true;
      const size = .66 * scale; m.scale.set(size, size, 1); m.position.set(x, top + .09 * scale + size * .5, z);
    },
    end(dt, hidden) {
      for (let i = 0; i < signs.length; i++) signs[i].visible = i < shown && !hidden;
      for (const [id, w] of works) {
        const idle = clock - w.last - REST; if (idle > LEVEL) { works.delete(id); continue; }
        w.size += (w.n - w.size) * Math.min(1, dt * 3); if (dist > NEAR || w.size < .02) continue;
        const left = idle > 0 ? 1 - idle / LEVEL : 1, [r, h] = heapSize(w.size), young = Math.min(1, w.size);
        if (w.heap && bare(...w.heap)) { const [x, z] = w.heap, i = heaps.next(); heaps.put(i, x, ground(x, z) - .012 - .03 * (1 - left), z, w.since * 7, r * young, h * young * left, r * young); lay(heaps, i, x, z); }
        if (w.hole && bare(...w.hole)) { const [x, z] = w.hole, i = holes.next(), q = Math.min(.36, .2 + .03 * w.size) * young * left; holes.put(i, x, ground(x, z) + .008, z, 0, q, 1, q); lay(holes, i, x, z); }
      }
      heaps.end(); loads.end(); holes.end();
    },
    get meshes() { return [heaps, loads, holes].filter((I) => I.n).map((I) => I.mesh); },
    works, signs,
  };
}
