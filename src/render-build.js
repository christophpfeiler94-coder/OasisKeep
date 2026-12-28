import * as THREE from 'three';
import { Fn, uniform, frontFacing, positionWorld, normalWorldGeometry, cameraPosition, cameraViewMatrix, materialNormal,
  vec2, vec3, vec4, float, mix, smoothstep, step, clamp, fract, floor, sin } from 'three/tsl';
import { construction } from './street-life.js';
import { daylight } from './light-field.js';

// Masonry goes up from the ground. A building under construction is its finished mesh, cut by the shader at the height
// the masons have reached. The edge is toothed like freshly laid courses, and the cut looks solid: wherever the camera
// would see the hollow inside of the shell, the pixel shows the brick core at the level of the cut instead. No triangle
// is ever drawn half, nothing is copied, and the finished building goes back to its own material.
const COURSE=.052, CELL=.17;
const reach=uniform(0).onObjectUpdate(({object})=>object.userData.rise??1e3);
const twins=new WeakMap(), finished=new WeakMap();

function siteMaterial(base){
  if(finished.has(base))return base;
  let m=twins.get(base);
  if(m)return m;
  m=base.clone();
  m.side=THREE.DoubleSide;
  const cell=floor(positionWorld.xz.div(CELL));
  const tooth=fract(sin(cell.x.mul(12.9898).add(cell.y.mul(78.233))).mul(43758.5453)).mul(3).floor().mul(COURSE)
    .mul(step(normalWorldGeometry.y.abs(),.6)); // only walls are toothed; a floor or a terrace is laid in one go
  const level=reach.sub(tooth), under=positionWorld.y.lessThan(level);
  m.maskNode=base.maskNode?base.maskNode.and(under):under;
  const day=daylight.mul(.8).add(.12);
  const core=Fn(()=>{
    // where the line of sight crosses the level the wall has reached
    const ray=positionWorld.sub(cameraPosition);
    const t=clamp(reach.sub(COURSE).sub(cameraPosition.y).div(ray.y.min(-.0001)),0,1);
    const p=cameraPosition.add(ray.mul(t)).xz.div(vec2(.21,.105));
    const row=floor(p.y), brick=vec2(p.x.add(row.mod(2).mul(.5)),p.y), id=floor(brick), at=fract(brick);
    const joint=step(.07,at.x).mul(step(at.x,.93)).mul(step(.12,at.y)).mul(step(at.y,.88));
    const shade=fract(sin(id.x.mul(41.3).add(id.y.mul(17.7))).mul(9137.13)).mul(.24).add(.84);
    return mix(vec3(.18,.1,.048),vec3(.36,.205,.095).mul(shade),joint);
  })();
  const fresh=smoothstep(COURSE*1.6,0,level.sub(positionWorld.y)).mul(.2);
  const own=base.colorNode;
  if(own)m.colorNode=Fn(()=>{const c=vec4(own).toVar();return frontFacing.select(vec4(mix(c.rgb,vec3(.66,.53,.36),fresh),c.a),vec4(0,0,0,1));})();
  m.normalNode=frontFacing.select(base.normalNode||materialNormal,cameraViewMatrix.mul(vec4(0,1,0,0)).xyz);
  m.emissiveNode=frontFacing.select(vec3(base.emissiveNode||0),core.mul(day));
  if(base.roughnessNode)m.roughnessNode=frontFacing.select(base.roughnessNode,float(1));
  if(base.metalnessNode)m.metalnessNode=frontFacing.select(base.metalnessNode,float(0));
  twins.set(base,m);finished.set(m,base);
  return m;
}
// The other half of the same cut: what the masons have not taken down yet.
const falls=new WeakMap();
function fallingMaterial(base){
  let m=falls.get(base);
  if(!m){m=base.clone();const over=positionWorld.y.greaterThan(reach);m.maskNode=base.maskNode?base.maskNode.and(over):over;falls.set(base,m);}
  return m;
}
export const rising=siteMaterial, sinking=fallingMaterial;
const wrap=m=>Array.isArray(m)?m.map(siteMaterial):siteMaterial(m);
const unwrap=m=>Array.isArray(m)?m.map(x=>finished.get(x)||x):finished.get(m)||m;
export const finishedMaterial=m=>finished.get(m)||m;
const wrapped=m=>Array.isArray(m)?m.every(x=>finished.has(x)):finished.has(m);

const FOOTING=.1;
export function courseHeight(progress,top){ return FOOTING+(top+COURSE*3-FOOTING)*progress; }
// Sails, wheels, bells and animals arrive last and settle in at their pivot.
export function fitted(progress){ const t=Math.max(0,Math.min(1,(progress-.86)/.13));return t*t*(3-2*t); }

export function assembly(rec,time) {
  if (!rec.mesh || rec.b.raisedAt==null || rec.complete) return;
  const progress=construction(rec.b,time), mesh=rec.mesh, done=progress>=1;
  const size=done?1:fitted(progress);
  for (const {m,sp} of rec.parts) {
    m.visible=size>.01;
    m.scale.setScalar((sp?.size||1)*Math.max(size,.01));
  }
  if (done) {
    mesh.material=unwrap(mesh.material);
    delete mesh.userData.rise; rec.complete=true;
    return;
  }
  const geo=mesh.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  mesh.userData.rise=mesh.position.y+courseHeight(progress,geo.boundingBox.max.y);
  if (!wrapped(mesh.material)) mesh.material=wrap(mesh.material);
}
