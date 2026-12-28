// Weapon props glued into the baked soldier pose frames: sword + shield, spear, bow. Peasants get one tool per job
// (axe, sledgehammer, shovel, hammer, knife, sickle, rod, bucket, basket, bread tray, rope) baked into extra frame
// sets named <set>@<tool><i>, which render.js picks per workplace.
// Built in bake space (height 1, feet y=0, facing +Z) from the hand-bone poses in assets/models/hands.js, then
// merged into each frame so the instanced unit meshes stay one draw call per frame.
// The original swatches are retained to recover if the equipment file is missing.
import { gearTag,toolMesh } from './forge.js';
import { fitCuirass } from './cuirass.js';
import { finishId,finishes } from './surface-library.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WEAPON_MESHES } from '../assets/models/weapons.js';

// ---------- Tripo weapons (assets/models/weapons.js) ----------
// Decimated meshes with the Tripo texture baked into sRGB vertex colours, already in hand space (grip at the origin,
// +Y = blade / shaft / limbs). They carry a `_wcol` vertex colour (alpha 1) that the unit material shows in place of its
// texture (render-assets.weaponShader); body and procedural parts get alpha 0. Each kind can have several variants:
// frame <name> holds variant 0, <name>~<i> variant i, and render.js deals them out by unit id.
export const WEAPON_VARIANTS = { swordsman: ['gilded', 'hammered', 'damascus'], spearman: ['gilded_spear'], archer: ['bow'] };
const b64 = (s, T) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
const tripoGeo = {};
function tripoMesh(name, uv) {
  const forged=toolMesh(name);
  if(forged)return forged;
  if (!tripoGeo[name]) {
    const w = WEAPON_MESHES && WEAPON_MESHES[name]; if (!w) return null;
    const p = b64(w.p, Float32Array), c = b64(w.c, Uint8Array), n = p.length / 3, wc = new Float32Array(n * 4), col = new THREE.Color();
    for (let i = 0; i < n; i++) { col.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace); wc.set([col.r, col.g, col.b, 1], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('_wcol', new THREE.BufferAttribute(wc, 4));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(b64(w.i, Uint16Array)), 1)); g.computeVertexNormals();
    tripoGeo[name] = g;
  }
  const g = tripoGeo[name].clone(), n = g.attributes.position.count, a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { a[i * 2] = uv[0]; a[i * 2 + 1] = uv[1]; }
  g.setAttribute('uv', new THREE.BufferAttribute(a, 2));
  return g;
}

// a Tripo weapon on its own (mounted riders hold one): hand space, grip at the origin, its colour in _wcol
export const weaponMesh = (name) => tripoMesh(name, [0.5, 0.5]);

// texel UVs picked from each unit texture (uniform patches): steel, dark iron, wood, leather
const TEX = {
  archer:    { steel: [0.4072, 0.2822], dark: [0.0771, 0.3076], wood: [0.6162, 0.9814], leather: [0.6787, 0.8271] },
  spearman:  { steel: [0.3662, 0.8252], dark: [0.8467, 0.0303], wood: [0.4287, 0.9287], leather: [0.9111, 0.8799] },
  swordsman: { steel: [0.5732, 0.8701], dark: [0.3623, 0.7178], wood: [0.8115, 0.3389], leather: [0.6572, 0.3799] },
  peasant:   { steel: [0.9102, 0.9436], dark: [0.9102, 0.9436], wood: [0.9268, 0.9436], leather: [0.9434, 0.9436], straw: [0.9600, 0.9436], bread: [0.9766, 0.9436] }, // painted on by tools/peasant/paint.py
  slave: {}, 'slave@torch': {}, // what they hold has colours of its own
};

const V = (a, i) => new THREE.Vector3(a[i], a[i + 1], a[i + 2]);
function hand(h) { // wrist, knuckle, elbow, thumb axis, finger axis, palm axis
  return { p: V(h, 0), f: V(h, 3), a: V(h, 6), x: V(h, 9), y: V(h, 12), z: V(h, 15) };
}

// a part: geometry built along +Y, painted one texel, then placed by a basis (side, up, fwd) at an origin
function part(geo, uv) {
  const g = geo.index ? geo : geo; const n = g.attributes.position.count, a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { a[i * 2] = uv[0]; a[i * 2 + 1] = uv[1]; }
  g.setAttribute('uv', new THREE.BufferAttribute(a, 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}
export function place(g, origin, up, side) { // local +Y -> up, local +X -> side (orthogonalised), local +Z = x × y
  const u = up.clone().normalize(), s = side.clone().sub(u.clone().multiplyScalar(side.dot(u))).normalize(), f = new THREE.Vector3().crossVectors(s, u);
  const m = new THREE.Matrix4().makeBasis(s, u, f).setPosition(origin);
  return g.applyMatrix4(m);
}

function sword(c) { // along +Y from the grip centre
  const parts = [];
  parts.push(part(new THREE.BoxGeometry(0.022, 0.1, 0.022).translate(0, 0.0, 0), c.leather)); // grip
  parts.push(part(new THREE.BoxGeometry(0.03, 0.03, 0.03).translate(0, -0.06, 0), c.dark)); // pommel
  parts.push(part(new THREE.BoxGeometry(0.13, 0.022, 0.03).translate(0, 0.06, 0), c.dark)); // crossguard
  const blade = new THREE.CylinderGeometry(0.024, 0.024, 0.4, 4, 1).scale(1, 1, 0.35).translate(0, 0.27, 0);
  parts.push(part(blade, c.steel));
  parts.push(part(new THREE.ConeGeometry(0.024, 0.06, 4).scale(1, 1, 0.35).translate(0, 0.5, 0), c.steel)); // point
  return parts;
}
function chasedMetal(geo, color) {
  const g = part(geo, [0.5, 0.5]);
  const w = new Float32Array(g.attributes.position.count * 4);
  const c = new THREE.Color(color);
  for (let i = 0; i < w.length; i += 4) {
    w[i] = c.r; w[i + 1] = c.g; w[i + 2] = c.b; w[i + 3] = 1;
  }
  g.setAttribute('_wcol', new THREE.BufferAttribute(w, 4));
  return g;
}

let buckler;
function shield(c) { // Persian sipar. Domed steel face and raised brass inlay.
  const forged=toolMesh('shield');
  if(forged)return [forged];
  if (!buckler) {
    const gold = 0xe7b75d, bronze = 0x976031, steel = 0x354351, blue = 0x16636b;
    const ring = (radius, thick, y) => new THREE.TorusGeometry(radius, thick, 4, 24).rotateX(-Math.PI / 2).translate(0, y, 0);
    const pieces = [
      part(new THREE.CylinderGeometry(.131, .131, .018, 24), c.leather),
      chasedMetal(new THREE.SphereGeometry(.131, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .2, 1).translate(0, .006, 0), steel),
      chasedMetal(ring(.13, .007, .005), bronze),
      chasedMetal(ring(.118, .0035, .017), gold),
      chasedMetal(ring(.108, .002, .021), gold),
      chasedMetal(ring(.039, .004, .031), bronze),
      chasedMetal(new THREE.SphereGeometry(.032, 12, 6).scale(1, .68, 1).translate(0, .03, 0), gold),
    ];
    for (let i = 0; i < 8; i++) {
      const petal = new THREE.OctahedronGeometry(1).scale(.016, .006, .043).rotateX(.1).translate(0, .028, .063).rotateY(i * Math.PI / 4);
      pieces.push(chasedMetal(petal, i % 2 ? blue : gold));
      const stud = new THREE.IcosahedronGeometry(.006).translate(0, .023, .094).rotateY((i + .5) * Math.PI / 4);
      pieces.push(chasedMetal(stud, gold));
    }
    for (const p of pieces) withWcol(p);
    buckler = mergeGeometries(pieces.map(g => g.index ? g.toNonIndexed() : g));
    // The surrounding character is indexed. Reuse an identity index here so
    // this small hard-edged ornament remains a single part.
    buckler.setIndex([...Array(buckler.attributes.position.count).keys()]);
  }
  return [buckler.clone()];
}
function spear(c) { // shaft along +Y, grip at 0: 0.32 behind, 0.85 ahead
  return [part(new THREE.CylinderGeometry(0.011, 0.011, 1.17, 6, 1).translate(0, 0.265, 0), c.wood),
    part(new THREE.ConeGeometry(0.026, 0.11, 4).scale(1, 1, 0.45).translate(0, 0.905, 0), c.steel),
    part(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 6, 1).translate(0, 0.84, 0), c.dark)];
}
function bow(c) { // limbs along +Y, belly bulging toward +Z, string on the -Z side
  const R = 0.36, A = 0.95; // arc radius and half-angle: ~0.58 tip to tip, ~0.1 deep
  const arc = new THREE.TorusGeometry(R, 0.012, 4, 14, 2 * A).rotateZ(-A).rotateY(-Math.PI / 2).translate(0, 0, -R + 0.03);
  // the torus lies in the YZ plane centred at z=-R+0.03; its far side (z≈0.03) is the grip
  const tip = R * Math.sin(A), sz = -R + 0.03 + R * Math.cos(A);
  const string = new THREE.CylinderGeometry(0.003, 0.003, tip * 2, 3, 1).translate(0, 0, sz);
  return [part(arc, c.wood), part(new THREE.BoxGeometry(0.026, 0.07, 0.03).translate(0, 0, 0.03), c.leather), part(string, c.leather)];
}

export function bowstring(nock,tip,side,scale=1){
  const segment=tip.clone().sub(nock),len=segment.length(),r=.00212*scale;
  const line=new THREE.CylinderGeometry(r,r,len,5,1,true).translate(0,len/2,0);
  // A constant UV span along the two segments preserves pose
  // correspondence as the nock moves away from the riser.
  const count=line.attributes.position.count,colour=new THREE.BufferAttribute(new Float32Array(count*4),4);
  const uv=line.attributes.uv;
  for(let i=0;i<count;i++){
    uv.setXY(i,uv.getX(i)*.0133/.105,uv.getY(i)*.338/.105);
    colour.setXYZW(i,.56,.388,.166,gearTag+finishId(finishes.rope)+.7);
  }
  line.setAttribute('_wcol',colour);
  return place(line,nock,segment,side);
}
const tmp = new THREE.Vector3();
// What a slave carries is named by his pose outright: the middle of the grip, the way it points and its side.
const shaft = (r, from, to, colour, tip = r) => chasedMetal(new THREE.CylinderGeometry(tip, r, to - from, 7, 1).translate(0, (from + to) / 2, 0), colour);
const HELD = {
  slave: () => { const forged = toolMesh('shovel'); return forged ? [forged] : [shaft(.011, -.08, .48, 0x7a5a38), chasedMetal(B(.11, .16, .012).translate(0, .55, 0), 0x55504a)]; },
  'slave@torch': () => [shaft(.0095, -.075, .125, 0x6b4a2c), shaft(.017, .095, .15, 0x4a3524, .021), shaft(.021, .15, .168, 0x2a1d14, .012)], // the wrapped, charred head; the flame stands on it (TORCH)
};
export const TORCH = .165; // from the grip to where the flame sits
function frameWeapons(kind, name, R, L, c, wpn, h) {
  const out = [];
  if (HELD[kind]) return HELD[kind]().map((p) => place(p, V(h.T, 0), V(h.T, 3), V(h.T, 6)));
  if (kind === 'swordsman') {
    const g = R.p.clone().lerp(R.f, 0.85).addScaledVector(R.z, 0.018);
    let up = R.x.clone(); // blade leaves the fist on the thumb side
    if (!/^attack/.test(name)) up.addScaledVector(R.y, 0.35); // relaxed: tip drops a little toward the fingers
    if (name === 'idle') { up.normalize(); up.x -= .5; up.y -= .42; } // at rest it hangs lower and swings out, so that the guard clears the pouch at his hip. Not on the march: gait.js lifts low gear piece by piece
    const tm = wpn && tripoMesh(wpn, c.steel);
    for (const p of tm ? [tm] : sword(c)) out.push(place(p, g, up, R.y.clone().negate()));
    const sc = L.p.clone().lerp(L.a, 0.35).addScaledVector(L.z, -0.05); // strapped to the outside of the forearm
    for (const p of shield(c)) out.push(place(p, sc, L.z.clone().negate(), L.p.clone().sub(L.a)));
  } else if (kind === 'spearman') {
    const g = R.p.clone().lerp(R.f, 0.85).addScaledVector(R.z, 0.016);
    let up;
    if (/^attack/.test(name)) { // levelled: the shaft runs from the rear (right) hand through the front (left) hand
      const gl = L.p.clone().lerp(L.f, 0.85).addScaledVector(L.z, 0.016); up = gl.sub(g).normalize();
    } else up = new THREE.Vector3(0, 1, 0.12).normalize(); // carried upright, slightly forward
    const tm = wpn && tripoMesh(wpn, c.wood);
    for (const p of tm ? [tm] : spear(c)) out.push(place(p, g, up, tmp.set(1, 0, 0).clone()));
    if (h.B) for (const p of shield(c)) out.push(place(p, V(h.B, 0), V(h.B, 3), V(h.B, 6))); // slung on his back
  } else if (kind === 'archer') {
    const g = L.p.clone().lerp(L.f, 0.8).addScaledVector(L.z, 0.015);
    let limbs = L.x.clone().negate(), belly = L.y.clone(); // left thumb axis is mirrored; limbs leave the fist on the thumb side
    if(name!=='nocked'&&!/^attack/.test(name)){
      // Carry vertically on the outside of the coat. The former horizontal
      // crossbow pose put the lower limb through the archer's shoulder.
      limbs=new THREE.Vector3(.08,1,.34).normalize();
      belly=new THREE.Vector3(.4,0,1);
    }
    const draw = /^attack[234]$/.test(name) || name === 'nocked';
    const side = new THREE.Vector3().crossVectors(limbs, belly).normalize();
    const forward = new THREE.Vector3().crossVectors(side, limbs).normalize();
    const nock = draw ? grip(R) : g.clone().addScaledVector(forward, -0.059);
    const tm = wpn && tripoMesh(wpn, c.wood);
    if (tm) {
      // The model includes an undrawn string. Cut just its thin inner span,
      // retaining the wrapped tips. Split the new string at the drawing hand.
      const p = tm.attributes.position, ix = tm.index.array, kept = [];
      const string = i => p.getZ(i) < -0.051 && Math.abs(p.getY(i)) < 0.26;
      for (let i = 0; i < ix.length; i += 3) {
        if (!string(ix[i]) && !string(ix[i + 1]) && !string(ix[i + 2])) kept.push(ix[i], ix[i + 1], ix[i + 2]);
      }
      tm.setIndex(kept);
      out.push(place(tm, g, limbs, side));
      for (const sign of [-1, 1]) {
        const tip = g.clone().addScaledVector(limbs, sign * 0.307).addScaledVector(forward, -0.057);
        out.push(bowstring(nock,tip,side));
      }
    } else for (const p of bow(c)) out.push(place(p, g, limbs, side));
    // Keep vertex correspondence during the draw. Hide the shaft in the
    // relaxed hand, and use the fully drawn key right up to projectile release.
    const aim = g.clone().sub(nock).normalize();
    const arrow=toolMesh('arrow');
    if(arrow){
      if(!draw)arrow.scale(.0001,.0001,.0001);
      out.push(place(arrow,nock,aim,side));
      return out;
    }
    const shaft = new THREE.CylinderGeometry(0.006, 0.006, 0.53, 6).translate(0, 0.265, 0);
    const tip = new THREE.ConeGeometry(0.016, 0.048, 5).translate(0, 0.554, 0);
    const vane = new THREE.BoxGeometry(0.004, 0.08, 0.032).translate(0, 0.06, 0);
    for (const piece of [part(shaft, c.wood), part(tip, c.steel), part(vane, c.leather)]) {
      if (!draw) piece.scale(0.0001, 0.0001, 0.0001);
      out.push(place(piece, nock, aim, side));
    }
  }
  return out;
}


// ---------- peasant tools ----------
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, n = 6) => new THREE.CylinderGeometry(r, r, h, n, 1);
const TOOLS = {
  axe: (c) => [part(C(0.011, 0.38).translate(0, 0.13, 0), c.wood), part(B(0.07, 0.085, 0.014).translate(0.04, 0.29, 0), c.steel)],
  hammer: (c) => [part(C(0.009, 0.19).translate(0, 0.06, 0), c.wood), part(B(0.075, 0.036, 0.036).translate(0.012, 0.15, 0), c.dark)],
  knife: (c) => [part(B(0.018, 0.05, 0.018).translate(0, 0.0, 0), c.leather), part(B(0.022, 0.08, 0.005).translate(0, 0.065, 0), c.steel)],
  sickle: (c) => [part(C(0.011, 0.1).translate(0, 0.02, 0), c.wood),
    part(new THREE.TorusGeometry(0.075, 0.008, 3, 10, Math.PI * 1.2).rotateZ(-0.2).translate(0.07, 0.07, 0).scale(1, 1, 0.5), c.steel)],
  rod: (c) => [part(new THREE.CylinderGeometry(0.004, 0.011, 0.9, 5, 1).translate(0, 0.4, 0), c.wood), part(C(0.02, 0.025, 8).rotateZ(Math.PI / 2).translate(0, 0.06, 0.02), c.dark)],
};
// two-handed tools along the line through both grips; `head` reaches past the leading hand
const TWO = {
  sledge: (c, L) => [part(C(0.012, L + 0.12).translate(0, (L + 0.12) / 2 - 0.08, 0), c.wood), part(B(0.06, 0.065, 0.12).translate(0, L + 0.04, 0), c.dark)],
  shovel: (c, L) => [part(C(0.011, L + 0.3).translate(0, (L + 0.3) / 2 - 0.08, 0), c.wood), part(B(0.12, 0.15, 0.012).translate(0, L + 0.27, 0), c.dark)],
  rope: (c, L) => [part(new THREE.CylinderGeometry(0.008, 0.008, L + 1.0, 4, 1).translate(0, (L + 1.0) / 2 - 0.45, 0), c.straw)],
};
const grip = (h) => h.p.clone().lerp(h.f, 0.85).addScaledVector(h.z, 0.016);
// The same braided rope passes through both hands. Keep the free ends
// hanging down as they haul. Rotating a single long rod about one palm
// used to miss the other palm by more than the width of the torso.
function pullLine(g,a,b){
  const top=a.y>b.y?a:b,bottom=a.y>b.y?b:a;
  const p=g.attributes.position,q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0);
  const P=new THREE.Vector3(),axis=new THREE.Vector3(),next=new THREE.Vector3();
  const lo=top.clone().setY(1.133),hi=bottom.clone().setY(.012);
  const path=new THREE.CatmullRomCurve3([lo,top,bottom,hi]);
  for(let i=0;i<p.count;i++){
    const t=THREE.MathUtils.clamp((.69-p.getY(i))/1.14,0,1);
    path.getPoint(t,P);
    path.getPoint(Math.min(1,t+.002),next);
    path.getPoint(Math.max(0,t-.002),axis);
    q.setFromUnitVectors(Y,axis.sub(next).normalize());
    next.set(p.getX(i),0,p.getZ(i)).applyQuaternion(q).add(P);
    p.setXYZ(i,next.x,next.y,next.z);
  }
  g.computeVertexNormals();
  return g;
}
function peasantTool(tool, name, R, L, c) {
  const gR = grip(R), gL = grip(L), out = [],forged=toolMesh(tool);
  if (TOOLS[tool]) { // one hand: the handle leaves the fist on the thumb side, the head points the way the knuckles do
    for (const p of forged?[forged]:TOOLS[tool](c)) out.push(place(p, gR, R.x.clone(), R.y.clone()));
    return out;
  }
  if (TWO[tool]) {
    let dir = gL.clone().sub(gR), len = dir.length(); dir.normalize();
    if (tool === 'shovel') { if (dir.y > 0) dir.negate(); }         // the blade goes down into the ground
    else if (tool === 'rope') dir = new THREE.Vector3(0, -1, 0).lerp(dir.y < 0 ? dir : dir.clone().negate(), 0.3).normalize();
    else if (dir.dot(R.x) < 0) dir.negate();                         // the head is where the thumbs point
    const from = dir.dot(gL.clone().sub(gR)) > 0 ? gR : gL, lead = from === gR ? gL : gR, span = lead.clone().sub(from).dot(dir);
    if(forged){
      if(tool==='rope')return [pullLine(forged,gR,gL)];
      // Slide the grips along the haft while preserving the rigid head.
      return [place(forged,from,dir,R.y.clone())];
    }
    for(const p of TWO[tool](c,span))out.push(place(p,from,dir,R.y.clone()));
    return out;
  }
  const mid = gR.clone().add(gL).multiplyScalar(0.5);
  if(forged){
    const up=new THREE.Vector3(0,1,0),side=new THREE.Vector3(1,0,0);
    if(tool==='bucket')return [place(forged,mid.setY(0),up,side)];
    if(tool==='basket')return [place(forged,gL.addScaledVector(up,-.113),up,side)];
    if(tool==='tray')return [place(forged,mid,up,gL.sub(gR).setY(0))];
  }
  if (tool === 'bucket') { // stands on the ground between the knees
    const at = new THREE.Vector3(mid.x, 0.045, mid.z);
    out.push(place(part(new THREE.CylinderGeometry(0.06, 0.05, 0.09, 10, 1, true), c.wood), at, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
    out.push(place(part(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 10, 1), c.dark), at.clone().setY(0.07), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
    out.push(place(part(new THREE.CircleGeometry(0.052, 10).rotateX(-Math.PI / 2), c.straw), at.clone().setY(0.06), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
  } else if (tool === 'basket') { // hangs from the left hand
    const at = gL.clone().add(new THREE.Vector3(0, -0.06, 0));
    out.push(place(part(new THREE.CylinderGeometry(0.06, 0.045, 0.07, 10, 1, true), c.straw), at, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
    out.push(place(part(new THREE.TorusGeometry(0.06, 0.006, 3, 10, Math.PI), c.straw), at.clone().add(new THREE.Vector3(0, 0.035, 0)), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
  } else if (tool === 'tray') { // a board of loaves carried in both hands
    const side = gL.clone().sub(gR).setY(0); if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    const at = mid.clone().add(new THREE.Vector3(0, 0.01, 0));
    out.push(place(part(B(0.2, 0.014, 0.12), c.wood), at, new THREE.Vector3(0, 1, 0), side));
    for (const [x, z] of [[-0.06, -0.025], [0.0, 0.025], [0.06, -0.02]]) out.push(place(part(new THREE.SphereGeometry(0.03, 6, 4).scale(1.3, 0.6, 1).translate(x, 0.02, z), c.bread), at, new THREE.Vector3(0, 1, 0), side));
  }
  return out;
}
// which tool each job animation set carries (render.js JOB_ANIM names the same pairs)
export const PEASANT_TOOLS = [['chop', 'axe'], ['smash', 'sledge'], ['dig', 'shovel'], ['mine', 'hammer'], ['bang', 'hammer'], ['craft', 'knife'],
  ['harvest', 'sickle'], ['fish', 'rod'], ['milk', 'bucket'], ['pick', 'basket'], ['lift', 'tray'], ['rope', 'rope']];
function addPeasantTools(raw, H, c) {
  for (const [set, tool] of PEASANT_TOOLS) {
    for (const name of Object.keys(raw)) {
      const m = new RegExp('^' + set + '(\\d+)$').exec(name); if (!m || !H[name]) continue;
      const parts = peasantTool(tool, name, hand(H[name].R), hand(H[name].L), c); if (!parts.length) continue;
      const g = merge(raw[name], parts); if (g) raw[set + '@' + tool + m[1]] = g;
    }
  }
}
function withWcol(g) { if (!g.attributes._wcol) g.setAttribute('_wcol', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); return g; }
function merge(body, parts) {
  withWcol(body); for (const p of parts) withWcol(p);
  const keep = {}; for (const k of Object.keys(body.attributes)) keep[k] = true;
  for (const p of parts) for (const k of Object.keys(p.attributes)) if (!keep[k]) p.deleteAttribute(k);
  for (const p of parts) if (!p.attributes.normal) p.computeVertexNormals();
  return mergeGeometries([body, ...parts.map((p) => (body.index ? (p.index ? p : null) : p.toNonIndexed()))].filter(Boolean), false);
}

// called by render-assets.prepareUnit with the frames still in bake space (before its +90° turn)
export function addWeapons(kind, raw, hands) {
  const H = hands && hands[kind], c = TEX[kind]; if (!H || !c) return;
  for (const name in raw) if (!raw[name].attributes.normal) raw[name].computeVertexNormals();
  if(kind==='peasant'){
    addPeasantTools(raw,H,c);
    for(const name in raw)withWcol(raw[name]);
    return;
  }
  if(kind==='swordsman')fitCuirass(raw);
  const variants = WEAPON_VARIANTS[kind] || [null];
  if (kind === 'archer' && raw.attack5 && H.attack5) raw.nocked = raw.attack5.clone();
  for (const name of Object.keys(raw)) {
    const h = H[name === 'nocked' ? 'attack5' : name]; if (!h) continue;
    const body = raw[name];
    variants.forEach((wpn, vi) => {
      const parts = frameWeapons(kind, name, hand(h.R), hand(h.L), c, wpn, h); if (!parts.length) return;
      const g = merge(vi ? body.clone() : body, parts); if (g) raw[vi ? name + '~' + vi : name] = g;
    });
  }
  for (const name in raw) withWcol(raw[name]); // frames without a hand pose still need the attribute (WebGL's default would read as alpha 1)
  return variants.length;
}
