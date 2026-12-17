// The native fragment functions take the same arguments on both backends.
// XY holds the surface slope and Z the wave crest. The high frequency ripples
// fade out in screen space before they can break up into distant white dots.
import * as THREE from 'three';
import { Fn, glslFn, wgslFn, uniform, positionWorld, cameraPosition, screenUV, texture,
  vec3, float, mix, clamp, smoothstep, length, normalize, dot, sin, dFdx, dFdy, max } from 'three/tsl';
import { MAP_W, MAP_H } from './defs.js';
import { rainAmount } from './building-detail.js';

const wavesGL = glslFn(`
vec3 oasisWaves(vec2 p, float t, float fine) {
  vec3 a = vec3(dot(p,vec2(4.5,2.1)), dot(p,vec2(-3.2,7.8)), dot(p,vec2(1.7,-2.4))) + vec3(1.5,-1.2,0.82)*t;
  vec3 b = vec3(21.3*p.x+6.6*p.y, 13.8*p.y-10.7*p.x, 23.5*p.y+7.0*p.x) + t*vec3(2.7,-2.0,1.9) + 1.8*sin(a.yzx);
  vec3 largeWave = cos(a);
  vec3 smallWave = fine*cos(b);
  vec2 slope = largeWave.xy*0.058 + largeWave.zz*vec2(0.041,-0.032) + 0.036*smallWave.xy + 0.014*smallWave.zz;
  return vec3(slope, 0.5 + 0.22*sin(a.x) + 0.17*sin(a.z) + 0.11*smallWave.y);
}
`);
const wavesGPU = wgslFn(`
fn oasisWaves(p: vec2<f32>, t: f32, fine: f32) -> vec3<f32> {
  let a = vec3<f32>(dot(p,vec2<f32>(4.5,2.1)), dot(p,vec2<f32>(-3.2,7.8)), dot(p,vec2<f32>(1.7,-2.4))) + vec3<f32>(1.5,-1.2,0.82)*t;
  let b = vec3<f32>(21.3*p.x+6.6*p.y, 13.8*p.y-10.7*p.x, 23.5*p.y+7.0*p.x) + t*vec3<f32>(2.7,-2.0,1.9) + 1.8*sin(a.yzx);
  let largeWave = cos(a);
  let smallWave = fine*cos(b);
  let slope = largeWave.xy*0.058 + largeWave.zz*vec2<f32>(0.041,-0.032) + 0.036*smallWave.xy + 0.014*smallWave.zz;
  return vec3<f32>(slope, 0.5 + 0.22*sin(a.x) + 0.17*sin(a.z) + 0.11*smallWave.y);
}
`);
export const waves = Fn(([p,t,fine],{ renderer }) => (renderer.backend.isWebGPUBackend ? wavesGPU : wavesGL)(p,t,fine));
export const lightDirection = uniform(new THREE.Vector3(-30,32,20).normalize());

export function createWater(scene, time) {
  const view = new THREE.PerspectiveCamera();
  const target = new THREE.RenderTarget(4,4,{ depthBuffer:true, samples:0, minFilter:THREE.LinearFilter });
  target.texture.name = 'Oasis reflection';
  const reflection = uniform(0);
  const surface = (bed, shore, variation) => {
    const p = positionWorld.xz, V = normalize(cameraPosition.sub(positionWorld));
    const fine = smoothstep(.015,.095,max(length(dFdx(p)),length(dFdy(p)))).oneMinus();
    const wave = waves(p,time,fine);
    const slope = wave.xy.mul(rainAmount.mul(.7).add(1));
    const normal = normalize(vec3(slope.x,1,slope.y));
    const facing = clamp(dot(normal,V),0,1);
    const fresnel = facing.oneMinus().pow(4);
    const half = normalize(lightDirection.add(V));
    const sun = max(dot(normal,half),0);
    const sparkle = sun.pow(360).mul(.87).add(sun.pow(48).mul(.09));
    const sky = mix(vec3(.15,.43,.57),vec3(.85,.76,.55),fresnel);
    const offset = slope.mul(.038).mul(fine.mul(.58).add(.42));
    const mirrored = texture(target.texture,clamp(screenUV.flipX().add(offset),.002,.998)).rgb;
    const reflected = mix(sky, mirrored, reflection);
    const shallow = smoothstep(.33,.90,shore).oneMinus();
    const colour = mix(bed.mul(vec3(.88,1.02,1.09)), vec3(.045,.38,.35), .26);
    const pool = mix(colour, reflected, fresnel.mul(.45).add(.23)).mul(wave.z.mul(.1).add(.96));
    const edge = shore.sub(.47).sub(variation.sub(.5).mul(.15)).sub(wave.z.mul(.103));
    const foam = smoothstep(0,.083,edge.abs()).oneMinus().mul(wave.z.mul(.46).add(.16));
    const swell = sin(shore.mul(34).sub(time.mul(2.5)).add(wave.z)).mul(.045).mul(shallow);
    return mix(pool,vec3(.83,.94,.79),foam.add(swell)).add(vec3(1,.91,.66).mul(sparkle));
  };
  const tiles = [], point = new THREE.Vector3();
  function track(mask) {
    tiles.length = 0;
    for (let y=0;y<MAP_H;y+=4) for (let x=0;x<MAP_W;x+=4) {
      let wet = false;
      for (let j=0;j<4 && !wet;j++) for (let i=0;i<4;i++) if (mask[4*((y+j)*MAP_W+x+i)+3] > 170) { wet=true; break; }
      if (wet) tiles.push(new THREE.Sphere(new THREE.Vector3(x+2,0,y+2),3));
    }
  }
  const clipped = new THREE.Frustum(), vp = new THREE.Matrix4();
  let stamp = -1, prev = '', seen, init = false, failed = false, captures = 0;
  function paint(renderer, camera, terrain, now, pixels, revision) {
    reflection.value = 0;
    if (failed) return;
    if (!init) { renderer.initRenderTarget(target); init = true; }
    if (!pixels || !tiles.length) return;
    clipped.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
    if (!tiles.some(sphere => clipped.intersectsSphere(sphere))) return;
    const width = Math.min(pixels,renderer.domElement.width);
    const height = Math.max(1,Math.round(width/camera.aspect));
    // At rest update the reflected poses at 10 Hz. Movement and building
    // placement invalidate immediately, so reflections remain registered.
    const k = [width,height,...camera.position,...camera.quaternion].join(',');
    if (prev === k && seen === revision && now >= stamp && now-stamp < .1) { reflection.value = 1; return; }
    prev=k; seen=revision; stamp=now;
    target.setSize(width,height);
    view.copy(camera,false); view.position.y *= -1;
    camera.getWorldDirection(point); point.y *= -1;
    view.up.set(0,-1,0); view.lookAt(point.add(view.position)); view.updateMatrixWorld();
    const hidden = [], old = renderer.getRenderTarget();
    // Exclude the sampling material, diorama below the water plane and flat
    // interface markers. Buildings, trees, siege engines and people reflect.
    for (const mesh of scene.children) if (mesh.visible && (mesh === terrain.ground || mesh === terrain.skirt ||
      mesh === terrain.dio || mesh === terrain.cliff || mesh.material?.depthTest === false || mesh.userData.noMirror)) {
      mesh.visible = false; hidden.push(mesh);
    }
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene,view);
      reflection.value = 1; captures++;
    } catch (e) {
      failed = true; console.warn('Using sky reflection',e);
    } finally {
      renderer.setRenderTarget(old);
      for (const m of hidden) m.visible = true;
    }
  }
  return { surface, paint, track, target, get captures() { return captures; } };
}
