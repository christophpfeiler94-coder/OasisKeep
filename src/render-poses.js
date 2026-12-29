// Neighbouring keys share triangle and UV layouts. Each draw references their
// existing GPU buffers and adds one vec4 per soldier, even for the 55k-vertex
// elephant. No copies of the vertex arrays and no per-soldier skeleton updates.
import * as THREE from 'three/webgpu';
import { standIn, standInOf } from './ultra/pace.js';
import { attribute, positionLocal, normalLocal, vec2, vec3, mix, smoothstep, sin, cos, normalize } from 'three/tsl';

const deform = (Material,type) => class extends Material {
  static get type() { return type; }
  setupPosition(builder) {
    // Deformation is in bind space. Let the normal Three path apply the
    // individual world matrices afterwards on both WebGPU and WebGL 2.
    const phase = attribute('_pose', 'vec4');
    const p = mix(positionLocal, attribute('_nextPosition', 'vec3'), phase.x).toVar();
    const n = mix(normalLocal, attribute('_nextNormal', 'vec3'), phase.x).toVar();
    const chest = smoothstep(.16, .37, p.y);
    const waist = chest.mul(phase.y);
    const c = cos(waist), s = sin(waist);
    // Standing keys carry their local floor plane in phase.z. Resolve
    // the ankle height before the upper-body twist. A shortening shin
    // and thigh bend at the knee, leaving the hips and hands stable.
    const code = phase.z.negate().sub(1).max(0).toVar();
    const high = code.div(2048).floor().toVar();
    const grade = vec2(high, code.sub(high.mul(2048))).sub(1024).div(1024)
      .mul(code.greaterThan(0).select(1,0)).toVar();
    const dh = p.xz.dot(grade).clamp(-.13,.13).toVar();
    const hip = smoothstep(.032,.306,p.y);
    const flex = dh.max(0).mul(dh.negate().add(.56)).sqrt().mul(.36)
      .mul(smoothstep(.047,.16,p.y)).mul(smoothstep(.16,.29,p.y).oneMinus());
    const knee = phase.z.max(0).mul(smoothstep(.03, .19, p.y));
    const duck = knee.mul(smoothstep(.14, .3, p.y));
    const stride = phase.w.mul(smoothstep(.19, .45, p.y));
    positionLocal.assign(vec3(
      p.x.mul(c).sub(p.z.mul(s)).add(knee.mul(.095)).sub(duck.mul(.145)).add(stride).add(flex),
      p.y.sub(duck.mul(.145)).add(dh.mul(hip.oneMinus())),
      p.z.mul(c).add(p.x.mul(s))
    ));
    const foot = grade.mul(n.y).mul(hip.oneMinus());
    normalLocal.assign(normalize(vec3(n.x.mul(c).sub(n.z.mul(s)).sub(foot.x), n.y, n.z.mul(c).add(n.x.mul(s)).sub(foot.y))));
    return super.setupPosition(builder);
  }
};
const PoseMaterial=deform(THREE.MeshLambertNodeMaterial,'OasisPoseMaterial');
const Armoured=deform(THREE.MeshStandardNodeMaterial,'OasisArmouredPose');

const materials = new WeakMap();
function posed(base) {
  let m = materials.get(base);
  if (!m) {
    m = (base.isMeshStandardNodeMaterial ? new Armoured() : new PoseMaterial()).copy(base);
    materials.set(base, m);
    const other = standInOf(base); if (other) standIn(m, posed(other), !base.positionNode);
  }
  return m;
}

// Never interpolate unrelated topologies, including a job change in the
// middle of a tool swing. The hand bakes retain their original UV order.
export function compatible(a, b) {
  if (!a || !b || !a.attributes.normal || !b.attributes.normal) return false;
  if (a.attributes.position.count !== b.attributes.position.count) return false;
  const u = a.attributes.uv, v = b.attributes.uv;
  if (u === v) return true;
  if (!u || !v) return false;
  for (let i = 0; i < u.count; i++) {
    if (Math.abs(u.getX(i) - v.getX(i)) + Math.abs(u.getY(i) - v.getY(i)) > .0005) return false;
  }
  return true;
}

export function pairedGeometry(a, b, capacity) {
  const geo = new THREE.BufferGeometry();
  for (const name in a.attributes) geo.setAttribute(name, a.attributes[name]);
  geo.setIndex(a.index);
  geo.setAttribute('_nextPosition', b.attributes.position);
  geo.setAttribute('_nextNormal', b.attributes.normal);
  const values = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  geo.setAttribute('_pose', values);
  if (!a.boundingSphere) a.computeBoundingSphere();
  if (!b.boundingSphere) b.computeBoundingSphere();
  geo.boundingSphere = a.boundingSphere.clone().union(b.boundingSphere);
  geo.boundingSphere.radius += .2;
  return geo;
}

export function createPosePool(scene, Inst) {
  const active = new Set();
  function begin() {
    for (const batch of active) {
      batch.begin();
      batch.mesh.visible = false;
    }
    active.clear();
  }
  function submit(a, b, weight, twist, knee, stride) {
    if (!b || (a === b && !twist && !knee && !stride)) return [a, a.next()];
    const map = a.transitions ||= new Map();
    let batch = map.get(b);
    if (batch === undefined) {
      batch = compatible(a.geom, b.geom) ? new Inst(scene, pairedGeometry(a.geom, b.geom, 16), posed(a.mat), 16, { cast: true, receive: !!a.mesh?.receiveShadow }) : null;
      map.set(b, batch);
    }
    if (!batch) return [a, a.next()];
    const i = batch.next();
    batch.geom.attributes._pose.setXYZW(i, weight, twist || 0, knee || 0, stride || 0);
    active.add(batch);
    return [batch, i];
  }
  function end() {
    for (const batch of active) {
      batch.end();
      batch.mesh.visible = true;
      batch.geom.attributes._pose.needsUpdate = true;
    }
  }
  // An instance and the blends that start from it leave for good.
  function drop(I) {
    for (const b of I.transitions?.values() || []) if (b) { active.delete(b); scene.remove(b.mesh); b.geom.dispose(); b.mesh.dispose(); }
    scene.remove(I.mesh); I.mesh.dispose(); I.geom.dispose();
  }
  return { begin, submit, end, active, drop };
}

// Roll and pitch about the feet after the instance's heading. The body and
// weapon remain rigidly aligned as the legs settle. Model forward is +X.
export function incline(m, i, pitch, roll = 0) {
  if (!pitch && !roll) return;
  const o = 16 * i, c = Math.cos(pitch), s = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  for (let k = o; k < o + 3; k++) {
    const x = m[k], y = m[k + 4], z = m[k + 8];
    const up = y * c - x * s;
    m[k] = x * c + y * s;
    m[k + 4] = up * cr + z * sr;
    m[k + 8] = z * cr - up * sr;
  }
}
