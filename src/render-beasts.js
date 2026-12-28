// What a Ramlak does to the ground: the sand that heaves over it while it bores, the thrown-up mouths of its tunnels, the furrow its
// belly leaves, and the beast itself on its way down (it is off the map by then, beasts.js) or up.
import * as THREE from 'three';
import { TUNNEL, headOf, mouths } from './beasts.js';
import { samplePose } from './motion.js';
import { tileHash } from './core.js';

const { sin, cos, PI, min, max, exp, hypot, atan2, abs, floor } = Math;
const DOWN = 3.1, UP = 2.9;      // seconds it takes to go under and to come out
const STEP = .1;                 // tiles between two rows of the ridge
const SETTLE = 5;                // seconds in which a fallen tunnel levels out
const ease = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lump = (x, z, k) => .5 * sin(x * 3.1 + k) * cos(z * 2.7 - k) + .3 * sin(x * 7.7 - z * 5.9 + k * 2) + .2 * sin(z * 13 + x * 9 + k);
const GAPE = 1.5; // the mouths are this much wider than the rings below, and half as much higher
const EDGE = 1.1; // tiles from the middle of a mouth to where the ridge begins
const LANES = 15, RINGS = [[1.5, 0], [1.3, .02], [1.12, .075], [.96, .14], [.82, .185], [.72, .19]]; // across the ridge; the rim of a mouth: radius, height
const THROAT = [[.72, .19, .8], [.66, .165, .5], [.6, .14, .27], [.53, .11, .12], [.44, .095, .05], [.32, .09, .015], [.2, .09, .008], [.1, .09, .006], [0, .09, .005]], SPOKES = 48;

// A sheet of sand in the world's own place, in the material of the dunes (render-dunes.js), so it runs into the ground without a seam.
function sheet(scene, rows, cols) {
  const n = rows * cols, g = new THREE.BufferGeometry(), at = (k) => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage), idx = new Uint32Array((rows - 1) * (cols - 1) * 6);
  for (let j = 0, k = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, b = a + cols; idx.set([a, a + 1, b, a + 1, b + 1, b], k); k += 6; }
  g.setAttribute('position', at(3)); g.setAttribute('normal', at(3)); g.setAttribute('dune', at(4)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.Mesh(g); m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m);
  const P = g.attributes.position, D = g.attributes.dune;
  return {
    m, put(i, x, y, z, h) { P.setXYZ(i, x, y, z); D.setXYZW(i, h, 0, 0, h); },
    done(material, used = rows) { m.material = material; m.visible = used > 1; g.setDrawRange(0, max(0, used - 1) * (cols - 1) * 6); g.computeVertexNormals(); P.needsUpdate = D.needsUpdate = g.attributes.normal.needsUpdate = true; g.computeBoundingSphere(); },
    drop() { scene.remove(m); g.dispose(); },
  };
}
export function burrows({ scene, drawKey, uModel, ground, size, fx, sand }) {
  const key = {}, seen = new Map(), diving = [], up = new Map(), dark = new THREE.MeshLambertMaterial({ color: 0xb99872, vertexColors: true, side: THREE.DoubleSide }); let puff = 0, turn = 0;
  // the ridge over the tunnel, highest where the beast is now, cracked open along its back
  function ridge(q, clock, flat) {
    const { t } = q, dx = (t.tx - t.x) / t.len, dz = (t.ty - t.y) / t.len, rows = max(2, min(q.rows, floor((q.dug + .6 - EDGE) / STEP) + 1)), k = t.id * 1.7;
    for (let j = 0; j < q.rows; j++) {
      const s = EDGE + min(j, rows - 1) * STEP, back = q.dug - s, fresh = t.open ? 0 : exp(-max(0, back) / 1.1), end = ease(-.6, .3, back) * ease(EDGE, EDGE + .6, s) * ease(EDGE - .1, EDGE + .5, t.len - s);
      const wide = .78 + .2 * lump(s * .9, k, 1) + .12 * fresh, high = (.15 + .05 * lump(s * 1.3, k, 3) + .24 * fresh) * end * flat, shift = .13 * sin(s * 1.3 + k) + .06 * sin(s * 3.7 - k);
      for (let i = 0; i < LANES; i++) {
        const v = i / (LANES - 1) * 2 - 1, a = v * wide + shift * end, x = t.x + dx * s - dz * a, z = t.y + dz * s + dx * a;
        const crack = exp(-((v + .12 * sin(s * 5 + k)) ** 2) / .012) * max(0, .35 + .4 * sin(s * 2.1 + k * 3)), rough = 1 + .42 * lump(x * 2.2, z * 2.2, k) + (fresh > .2 ? .07 * sin(clock * 19 + s * 9 + i) * fresh : 0);
        const h = high * (1 - v * v) ** 1.6 * rough * (1 - crack); q.ridge.put(j * LANES + i, x, ground(x, z) + h - .016 - .02 * v * v, z, h);
      }
    }
    q.ridge.done(sand(), rows);
  }
  // a mouth: sand thrown out all round, and a throat that goes dark. Nothing can be cut out of the terrain, so all of it stands on it
  function mouth(q, end, open) {
    const m = q.mouths[end] ||= { rim: sheet(scene, RINGS.length, SPOKES + 1), throat: null }; if (abs((m.open ?? -1) - open) < .004 && m.rim.m.material === sand()) return;
    m.open = open; const [x0, z0] = mouths(q.t)[end], k = q.t.id * 2.3 + end * 4, point = (r, h, i) => {
      const a = i % SPOKES / SPOKES * PI * 2, c = cos(a), s = sin(a), l = lump(c * 1.7, s * 1.7, k), R = r * GAPE * (.6 + .4 * open) * (1 + .13 * l), x = x0 + c * R, z = z0 + s * R;
      return [x, h * (1 + GAPE) / 2 * open * (1 + ease(.3, .6, r) * (.5 * l + .25 * lump(x * 4, z * 4, k))), z];
    };
    RINGS.forEach(([r, h], j) => { for (let i = 0; i <= SPOKES; i++) { const [x, y, z] = point(r, h, i); m.rim.put(j * (SPOKES + 1) + SPOKES - i, x, ground(x, z) + y - (j ? .012 : .04), z, y); } }); m.rim.done(sand());
    if (m.throat) { scene.remove(m.throat); m.throat.geometry.dispose(); }
    const p = [], c = [], n = [], W = SPOKES + 1, base = ground(x0, z0);
    THROAT.forEach(([r, h, v], j) => { for (let i = 0; i <= SPOKES; i++) { const [x, y, z] = point(r, h, i); p.push(x, max(ground(x, z), j < 2 ? -9 : base) + y + (j ? .012 : -.012), z); c.push(v, v * (.84 + .16 * v), v * (.7 + .3 * v)); } });
    for (let j = 0; j < THROAT.length - 1; j++) for (let i = 0; i < SPOKES; i++) { const a = j * W + i, b = a + W; n.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(n); g.computeVertexNormals();
    m.throat = new THREE.Mesh(g, dark); m.throat.receiveShadow = true; scene.add(m.throat);
  }
  function drop(q) { q.ridge.drop(); for (const m of q.mouths) if (m) { m.rim.drop(); if (m.throat) { scene.remove(m.throat); m.throat.geometry.dispose(); } } }
  function frame(state, dt, clock) {
    turn++;
    for (const t of state.tunnels || []) {
      let q = seen.get(t.id);
      if (!q || q.t.x !== t.x || q.t.tx !== t.tx || q.t.y !== t.y) { if (q) drop(q); const rows = Math.max(2, Math.ceil((t.len - EDGE - .3) / STEP) + 1); seen.set(t.id, q = { at: t.dug > 1 ? clock - 9 : clock, dug: t.dug, rows, ridge: sheet(scene, rows, LANES), mouths: [] }); }
      q.t = t; q.gone = 0; q.live = state.time; q.dug = max(min(t.dug, q.dug + dt * TUNNEL.speed * 1.5), t.dug - 1); if (t.open) { q.open ||= clock; q.dug = t.len; }
    }
    puff -= dt;
    for (const [id, q] of seen) {
      if (!(state.tunnels || []).includes(q.t)) { q.gone ||= clock; if (clock - q.gone > SETTLE || clock < q.gone) { drop(q); seen.delete(id); continue; } }
      const flat = 1 - ease(0, SETTLE, q.gone ? clock - q.gone : 0), still = q.t.open && !q.gone;
      if (!still || !q.still || turn % 90 === 0) { if ((turn + id) % 2 === 0 || !q.drawn) ridge(q, clock, flat); q.drawn = true; q.still = still; } // it moves only while the beast is under it
      mouth(q, 0, ease(0, 1.1, clock - q.at - .7) * flat); if (q.open) mouth(q, 1, ease(0, .5, clock - q.open) * flat);
      if (puff <= 0 && !q.t.open && !q.gone) { const h = headOf(q.t), y = ground(h.x, h.y) + .22; fx().dust(h.x, y, h.y, 3, .75, .5); fx().work('earth', h.x, y, h.y, clock * 5 % 6.3); }
    }
    if (puff <= 0) puff = .16;
  }
  // drawn with the other beasts, before their batches close (syncUnits)
  function sinking(state, dt, clock) {
    for (let i = diving.length - 1; i >= 0; i--) { // the beast on its way down
      const d = diving[i], at = (clock - d.at) / DOWN, um = uModel.sandworm; if (at >= 1 || at < 0) { diving.splice(i, 1); continue; }
      if (!um?.sets.dive) continue;
      samplePose(key, um.sets.dive, at * (um.sets.dive.length - 1), false); drawKey(um, key, state.team?.[d.owner] === state.team?.[0] ? 0 : 1, d.x, ground(d.x, d.z), d.z, d.dir, size);
      if (dt > 0 && tileHash(floor(clock * 30), i) < .3) fx().dust(d.x + cos(d.dir) * TUNNEL.hole, ground(d.x, d.z) + .15, d.z + sin(d.dir) * TUNNEL.hole, 2, .9, .6);
    }
  }
  function event(e, clock) {
    const c = cos(e.dir) * TUNNEL.hole, s = sin(e.dir) * TUNNEL.hole;
    if (e.type === 'burrow') diving.push({ x: e.x - c, z: e.y - s, dir: e.dir, owner: e.owner, at: clock });
    else up.set(e.id, { x: e.x + c, z: e.y + s, dir: e.dir, at: clock });
  }
  // where a beast that has just come up is drawn, and how far it is out: null when it lies on the sand
  function rising(id, clock, x, z) {
    const r = up.get(id); if (!r) return null;
    const at = (clock - r.at) / UP; if (at >= 1 || at < 0) { up.delete(id); return null; }
    const k = ease(.6, 1, at); return { at, dir: r.dir, x: r.x + (x - r.x) * k, z: r.z + (z - r.z) * k };
  }
  const lies = (id, clock) => { const r = up.get(id); return r ? ease(.62, 1, (clock - r.at) / UP) : 1; }; // how far it has come to lie on the sand, 0 to 1
  // the wavy line its belly presses into the sand (the course of the bends in ramlak.py)
  function furrow(tracks, state, r, x, z, distance) {
    r.drag = (r.drag || 0) + distance; if (r.drag < .13) return; r.drag = 0;
    const f = r.stride * PI * 2, side = .4 * cos(f), a = r.dir + .6 * sin(f); tracks.belly(state, x - sin(r.dir) * side, z + cos(r.dir) * side, a);
  }
  function clear() { for (const q of seen.values()) drop(q); seen.clear(); up.clear(); diving.length = 0; }
  return { frame, sinking, event, rising, lies, furrow, clear };
}
