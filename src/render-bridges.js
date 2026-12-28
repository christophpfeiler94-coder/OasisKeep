// Bridges of the royal roads. Once a lord's scholars have studied RESEARCH.roads, every bridge of his is laid anew with his roads: at level I in
// travertine, at level II in marble (tools/stonemason/bridge.py). A bridge is a group of neighbouring tiles (render.js); a model spans up to
// three tiles of water with an arch over each, and one or two lanes. Wider groups are laid side by side, longer ones a little stretched.
// The new bridge goes up course by course over the old one, which stays until it is done. Plain bridges are drawn by render.js as before.
import * as THREE from 'three';
import { bridgeModel, bridgeSpans } from './crossing.js';
import { rising, sinking, courseHeight } from './render-build.js';

const WORK = 5;                                                             // seconds the masons need for one
export function bridgeView(scene, { model, want, side, lod, level }) {
  const up = new Map();                                                     // place of a group -> { level, pieces, old, t }
  const place = g => `${g.ax ? 'x' : 'y'}${g.cx},${g.cy},${g.len},${g.wid},${g.owner}`;
  const ready = (g, n) => bridgeSpans(g.len, g.wid).every(s => model(bridgeModel(n, s.long, s.wide)));
  const drop = pieces => { for (const p of pieces || []) scene.remove(p.mesh); };
  // The level a group can be shown at: its lord's as soon as those models are here, until then what it had.
  function standing(g, eye) {
    const due = level(g.owner);
    for (const s of due > 1 ? bridgeSpans(g.len, g.wid) : []) { const name = bridgeModel(due, s.long, s.wide); if (!model(name)) want(name, 1 + (g.cx - eye.x) ** 2 + (g.cy - eye.y) ** 2); }
    const had = up.get(place(g))?.level || 1;
    return due > 1 && ready(g, due) ? due : due > 1 && had <= due ? had : 1;
  }
  function raise(g, n) {
    return bridgeSpans(g.len, g.wid).map(s => {
      const md = model(bridgeModel(n, s.long, s.wide)), mesh = new THREE.Mesh(md.geo, md.mat[side(g.owner)]);
      mesh.position.set(g.cx + (g.ax ? 0 : s.at), 0, g.cy + (g.ax ? s.at : 0)); mesh.rotation.y = g.ax ? 0 : Math.PI / 2; mesh.scale.x = s.stretch;
      mesh.castShadow = mesh.receiveShadow = true; mesh.name = bridgeModel(n, s.long, s.wide); scene.add(mesh);
      return { mesh, md, level: -1 };
    });
  }
  function dress(p, share, falling) {
    const { mesh } = p;
    if (share >= 1) { if (p.own) { mesh.material = p.own; p.own = null; delete mesh.userData.rise; } return; }
    const own = p.own ||= mesh.material.userData.ultraOf || mesh.material;
    mesh.userData.rise = courseHeight(share, p.md.height); mesh.material = (falling ? sinking : rising)(own);
  }
  return {
    // What the picture of the bridges depends on besides the canals: the level each group is shown at, and whether it is still being built.
    signature(groups, eye) { return groups.map(g => standing(g, eye) + (up.get(place(g))?.t < WORK ? '+' : '')).join(''); },
    // Lays all groups; marks those that stand in the new stone (g.stone) and those whose plain bridge is not to be drawn any more (g.hidden).
    lay(groups, eye) {
      const seen = new Set();
      for (const g of groups) {
        const key = place(g), n = standing(g, eye); let c = up.get(key); seen.add(key);
        if (!c) up.set(key, c = { level: 1, pieces: null, old: null, t: WORK, fresh: true });
        if (c.level !== n) {
          drop(c.old); c.old = null;
          const grows = n > c.level && !c.fresh; if (grows) c.old = c.pieces; else drop(c.pieces);
          c.pieces = n > 1 ? raise(g, n) : null; c.plain = grows && c.level === 1; c.level = n; c.t = grows ? 0 : WORK;
          for (const p of c.pieces || []) dress(p, c.t / WORK);
        }
        c.fresh = level(g.owner) > 1 && n < level(g.owner) && c.fresh;      // its models were still on their way when it was first seen: it does not rise, it has been there
        g.stone = n > 1; g.hidden = n > 1 && !(c.plain && c.t < WORK);
      }
      for (const [key, c] of up) if (!seen.has(key)) { drop(c.pieces); drop(c.old); up.delete(key); }
    },
    frame(dt, all) {
      for (const c of up.values()) {
        if (c.t < WORK) {
          c.t = Math.min(WORK, c.t + dt); const share = c.t / WORK;
          for (const p of c.pieces) dress(p, share);
          for (const p of c.old || []) { dress(p, Math.min(.999, share), true); p.mesh.userData.rise = c.pieces[0].mesh.userData.rise ?? 1e3; }
          if (c.t >= WORK) { drop(c.old); c.old = null; }
        }
        for (const p of c.pieces || []) {
          if (all || !p.md.lods) { p.mesh.geometry = p.md.lods?.[0] || p.md.geo; p.level = 0; } else p.mesh.geometry = lod(p.md, p.mesh.position, p);
        }
      }
    },
    names(groups) { return [...new Set(groups.flatMap(g => level(g.owner) > 1 ? bridgeSpans(g.len, g.wid).map(s => bridgeModel(level(g.owner), s.long, s.wide)) : []))]; },
    *records() { for (const c of up.values()) if (c.t >= WORK) for (const p of c.pieces || []) yield { mesh: p.mesh, real: true }; },
    clear() { for (const c of up.values()) { drop(c.pieces); drop(c.old); } up.clear(); },
    get meshes() { return [...up.values()].flatMap(c => [...c.pieces || [], ...c.old || []]).map(p => p.mesh); },
  };
}
