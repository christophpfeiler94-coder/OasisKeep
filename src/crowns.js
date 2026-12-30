// The crowns: what a building's second and third level set on it. Its own model stays as it is, with its people, goods and moving parts,
// and a second one goes up round it and over it, in the travertine (level 2) and the marble (level 3) of the keep's own (tools/crowns/).
// While a level is being built its crown grows course by course with the work, and the one before it is taken down from the foot up.
import * as THREE from 'three';
import { crownModel, crownNext } from './dimensions.js';
import { rising, sinking, courseHeight } from './render-build.js';
import { construction } from './street-life.js';
import { CUTS } from './crown-cuts.js';
import { yardCuts } from './yard-model.js';
import { isGateModel } from './wall-kit.js';

const TURN = Math.PI / 2;
// Where a crown takes the place of a piece of the old building (a roof, an awning, a parapet), that piece goes: every triangle whose middle lies in
// one of the crown's boxes [x0,x1, z0,z1, y0,y1] in tiles from the middle of the plot. The rest of the shape is shared with the untouched one.
const ALL = [[-99, 99, -99, 99, -99, 99]]; // a gate of finer stone is a whole one
const cut = new WeakMap(); // geometry -> { name: the same without those pieces }
export function struck(geo, name) {
  const boxes = name.includes('@') ? yardCuts(name) : isGateModel(name) ? ALL : CUTS[name]; if (!boxes || !geo.index) return geo;
  let by = cut.get(geo); if (!by) cut.set(geo, by = {}); if (by[name]) return by[name];
  const pos = geo.attributes.position, ix = geo.index.array, keep = [], g = new THREE.BufferGeometry();
  const mid = (get, t) => (pos[get](ix[t]) + pos[get](ix[t + 1]) + pos[get](ix[t + 2])) / 3;
  const groups = geo.groups.length ? geo.groups : [{ start: 0, count: ix.length }];
  for (const { start, count, materialIndex } of groups) {
    const from = keep.length, end = Math.min(ix.length, start + count);
    for (let t = start; t < end; t += 3) {
      const x = mid('getX', t), y = mid('getY', t), z = mid('getZ', t);
      if (!boxes.some(b => x > b[0] && x < b[1] && z > b[2] && z < b[3] && y > b[4] && y < b[5])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    }
    if (geo.groups.length) g.addGroup(from, keep.length - from, materialIndex);
  }
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(new THREE.BufferAttribute(ix.constructor.from(keep), 1));
  g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; g.userData.whole = geo;
  return by[name] = g;
}

// What a building wears by its own level: the crown it has, the one it is getting, and the share of the work that is done.
const worn = (b, time) => ({ now: construction(b, time) >= 1 ? crownModel(b) : null, next: crownNext(b), share: b.development ? Math.min(.999, b.development.work / b.development.seconds) : 1 });

// shape(geo, b, name): the same model as it is joined to its neighbours (src/gate-join.js).
// look(b, own): what it shows instead (the gates, whose stone is that of the walls beside them: src/wall-kit.js).
export function crownView(scene, { model, want, side, lod, record, ghost, look = (b, own) => own, shape = geo => geo }) {
  const up = new Map(); // building id -> { b, now, next }, each { name, mesh, md }
  const inside = new Set(); // ids of the buildings somebody looks into
  const drop = c => { if (c) scene.remove(c.mesh); };
  function raise(b, name, distance) {
    const md = model(name); if (!md) { want(name, distance); return null; }
    const mesh = new THREE.Mesh(md.geo, md.mat[side(b.owner)]);
    mesh.position.set(b.x + b.w / 2, 0, b.y + b.h / 2); mesh.rotation.y = (b.rot || 0) * TURN;
    mesh.castShadow = mesh.receiveShadow = true; mesh.name = name; scene.add(mesh);
    return { name, mesh, md, level: -1 };
  }
  // The stage a crown is at: 1 for finished, else the share of its height that stands.
  function dress(c, share, falling) {
    const { mesh, md } = c; if (share < 1 && c.solid) { mesh.material = c.solid; c.solid = null; }
    if (share >= 1) { if (c.own) { mesh.material = c.own; c.own = null; delete mesh.userData.rise; } return; }
    const own = c.own ||= mesh.material.userData.ultraOf || mesh.material;
    mesh.userData.rise = falling ? falling : courseHeight(share, md.height);
    mesh.material = (falling ? sinking : rising)(own);
  }
  function glass(c, on) {
    if (!c || c.own || !!c.solid === on) return;
    if (on) { c.solid = c.mesh.material; c.mesh.material = ghost(c.solid); } else { c.mesh.material = c.solid; c.solid = null; }
  }
  function strike(b, crown, facing) {
    const rec = record(b); if (!rec?.real) return;
    const whole = rec.mesh.geometry.userData.whole || rec.mesh.geometry, geo = crown ? struck(whole, crown.name) : whole;
    if (rec.mesh.geometry !== geo) rec.mesh.geometry = geo;
    rec.mesh.userData.facing = facing;
    return rec.mesh.rotation.y;
  }
  return {
    frame(state, eye, all = false) {
      const { x: ex, y: ey } = eye;
      for (const [id, c] of up) { const b = state.buildings.get(id); if (b !== c.b || b.x !== c.x || b.y !== c.y || b.owner !== c.owner) { drop(c.now); drop(c.next); up.delete(id); } }
      for (const b of state.buildings.values()) {
        const { now, next, share } = look(b, worn(b, state.time)); let c = up.get(b.id);
        if (!now && !next && !c) continue; // a building without any costs nothing
        if (!c) up.set(b.id, c = { b, x: b.x, y: b.y, owner: b.owner, now: null, next: null });
        const far = 1 + (b.x - ex) ** 2 + (b.y - ey) ** 2;
        if (c.next && c.next.name === now) { drop(c.now); c.now = c.next; c.next = null; dress(c.now, 1); } // the work is done
        if (c.now && c.now.name !== now) { drop(c.now); c.now = null; }
        if (c.next && c.next.name !== next) { drop(c.next); c.next = null; }
        if (now && !c.now) c.now = raise(b, now, far);
        if (next && !c.next) c.next = raise(b, next, far);
        if (c.next) dress(c.next, share);
        if (c.now) dress(c.now, c.next ? 0 : 1, c.next && courseHeight(share, c.next.md.height));
        glass(c.now, inside.has(b.id));
        for (const k of [c.now, c.next]) if (k) {
          if (all || !k.md.lods) { k.mesh.geometry = shape(k.md.lods?.[0] || k.md.geo, b, k.name, k.mesh.geometry); k.level = 0; }
          else k.mesh.geometry = shape(lod(k.md, k.mesh.position, k), b, k.name, k.mesh.geometry);
        }
        const turned = strike(b, c.now, (c.now ? b.stage : 1) + (c.next ? share : 0)); // a gate turns with the walls beside it
        if (turned !== undefined) for (const k of [c.now, c.next]) if (k) k.mesh.rotation.y = turned;
      }
    },
    // See-through for whoever looks inside; a crown that arrives or is finished meanwhile follows in the next frame.
    clear(b, on) { if (on) inside.add(b.id); else inside.delete(b.id); glass(up.get(b.id)?.now, on); },
    // As the renderer keeps its own buildings, for whoever goes over their surfaces: those that are finished.
    *records() { for (const { now } of up.values()) if (now && !now.own && !now.solid) yield { mesh: now.mesh, real: true }; },
    of(b) { const now = up.get(b.id)?.now; return now ? [now.mesh] : []; }, // what it wears, finished or not
    height(b) { return up.get(b.id)?.now?.md.height || 0; },
    get meshes() { return [...up.values()].flatMap(c => [c.now, c.next]).filter(Boolean).map(k => k.mesh); },
  };
}
