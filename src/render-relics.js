// The artifacts of the dunes (relics.js) as the player sees them: one that his men dig out comes up from the sand bit by bit, one that
// has just been found rises and turns in the light, and one he left behind lies half buried where it was found. Their models
// (assets/models/relic-*.js, tools/relics) are loaded when the first of a kind comes to light. Only drawn; the rules are in relics.js.
import * as THREE from 'three';
import { PLAYER } from './defs.js';
import { glossySky } from './render-reflections.js';

const SHOW = 6, RISE = 1.1;                             // seconds a found artifact is held up · tiles it rises
const SIZE = { sword: 1.15, shield: .95, horn: .85, cup: .8, sickle: .95, hammer: 1.0, camel: .9, astrolabe: .9 }; // longest side, in tiles
const LEAN = { sword: .35, shield: .5, horn: .3, cup: .3, sickle: .4, hammer: .45, camel: .15, astrolabe: .4 };     // how they lie in the sand

function halo() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, .9], [.25, .42], [.6, .1], [1, 0]]) g.addColorStop(at, `rgba(255,214,130,${a})`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Pure metal shows nothing but what it mirrors. Out here that is mostly the dark ground: a sky to mirror, and a share of its own colour.
function shine(from, bright = 1) {
  const m = new THREE.MeshStandardNodeMaterial({ map: from.map, normalMap: from.normalMap, roughnessMap: from.roughnessMap, metalnessMap: from.metalnessMap, roughness: from.roughness, metalness: from.metalness * .6 });
  m.color.setScalar(bright); m.emissiveMap = from.map; m.emissive.setRGB(.24, .22, .18); // a light of their own, or the side away from the sun is black
   m.normalScale.copy(from.normalScale); m.envNode = glossySky(); return m;
}
// load(kind) -> its scene · ground(x, z): height of the sand · camera: the glow stands behind the piece as seen from there
export function relicView(scene, { load, ground, camera }) {
  const back = new THREE.Vector3(), models = {}, shown = new Map(); let state = null, tex = null;
  const want = (kind) => {
    if (kind in models) return models[kind];
    models[kind] = null;
    load(kind).then((o) => {
      const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), root = new THREE.Group();
      o.position.sub(mid); root.add(o); root.scale.setScalar(SIZE[kind] / Math.max(size.x, size.y, size.z)); root.userData.tall = size.y * root.scale.x;
      o.traverse((m) => { if (m.isMesh) { m.material = shine(m.material, kind === 'sword' ? 1.6 : 1.1); m.castShadow = m.receiveShadow = true; for (const t of [m.material.map, m.material.normalMap]) if (t) t.anisotropy = 4; } });
      models[kind] = root;
    }).catch((e) => console.warn('Artifact unavailable', kind, e));
    return null;
  };
  const make = (kind) => {
    tex ||= halo(); const node = new THREE.Group(), body = want(kind).clone(), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    node.add(body, glow); node.userData = { body, glow, tall: want(kind).userData.tall }; scene.add(node); return node;
  };
  const front = (r) => Math.atan2(camera.position.x - r.x, camera.position.z - r.z) - Math.PI / 2; // the models show their face along X
  const drop = (key) => { const r = shown.get(key); if (r?.node) { scene.remove(r.node); r.node.userData.glow.material.dispose(); } shown.delete(key); };
  return {
    event(e, clock) { // found, or taken in exchange: held up for everyone who may know of it
      if (!e.open && !e.taken || state && !(e.owner === PLAYER || state.team && state.team[e.owner] === state.team[PLAYER])) return;
      drop('up'); shown.set('up', { kind: e.kind, x: e.x, z: e.y, from: clock });
    },
    frame(s, clock, hidden) {
      if (s !== state) { for (const k of [...shown.keys()]) drop(k); state = s; }
      const keep = new Set(), up = shown.get('up');
      if (up) { if (clock - up.from > SHOW || clock < up.from) drop('up'); else keep.add('up'); }
      s.relics?.sites.forEach((q, i) => {
        if (q.gone || !(q.seen & 1 << PLAYER) || !q.open && q.dug < .05) return;
        const key = i + q.kind; keep.add(key); if (!shown.has(key)) shown.set(key, { kind: q.kind, x: q.x + .5, z: q.y + .5, site: q });
        if (up && up.x === q.x + .5 && up.z === q.y + .5) keep.add(key), shown.get(key).wait = true; else shown.get(key).wait = false;
      });
      for (const [key, r] of [...shown]) {
        if (!keep.has(key)) { drop(key); continue; }
        if (!r.node) { if (!want(r.kind)) continue; r.node = make(r.kind); }
        const { body, glow, tall } = r.node.userData, y = ground(r.x, r.z); r.node.visible = !hidden && !r.wait;
        if (key === 'up') {
          const t = clock - r.from, rise = 1 - Math.pow(1 - Math.min(1, t / 1.4), 3), out = Math.min(1, (SHOW - t) / .7);
          r.node.position.set(r.x, y + tall * .5 + rise * RISE, r.z); body.rotation.set(0, front(r) + (t - 1.2) * 1.1, 0); r.node.scale.setScalar(Math.max(.001, out));
          glow.scale.setScalar(2.6 * rise * out + .01); glow.material.opacity = .55 * rise * out;
        } else {
          const dug = r.site.open ? 1 : r.site.dug; r.node.position.set(r.x, y - tall * (.5 - .74 * dug), r.z);
          body.rotation.set(LEAN[r.kind], (r.turn ??= front(r) + .5 * Math.sin(r.x * 7 + r.z * 3)), LEAN[r.kind] * .6); glow.scale.setScalar(1.3); glow.material.opacity = dug * (.16 + .07 * Math.sin(clock * 2));
        }
        glow.position.copy(back.subVectors(r.node.position, camera.position).setLength(.6));
      }
    },
    get size() { return shown.size; }, shown,
  };
}
