import * as THREE from 'three';
import { Fn, uniform, attribute, varying, texture, float, vec2, vec3, vec4, uv,
  cameraViewMatrix, cameraProjectionMatrix, smoothstep, sin, cos, mix, positionGeometry, length } from 'three/tsl';
import { MAP_W, MAP_H } from './defs.js';
import { tileHash } from './core.js';
import { precipitationMap } from './snow.js';
import { windWay } from './light-field.js';

// One quad buffer for both kinds of precipitation. Particle positions are
// evaluated on the GPU. Wrapping a world grid around the camera keeps
// particles stationary in world space while the player pans and zooms.
const MAX=28672;
export function precipitation(scene,heights){
  const geo=new THREE.InstancedBufferGeometry();
  const seed=new Float32Array(MAX*4);
  for(let i=0;i<MAX;i++)for(let j=0;j<4;j++)seed[4*i+j]=tileHash(2147+i,j+219);
  const corners=new THREE.PlaneGeometry(1,1);
  geo.setAttribute('position',corners.attributes.position);
  geo.setAttribute('uv',corners.attributes.uv);
  geo.setAttribute('weatherSeed',new THREE.InstancedBufferAttribute(seed,4));
  geo.setIndex(corners.index);geo.instanceCount=0;
  const roof=new THREE.DataTexture(new Uint8Array(MAP_W*MAP_H),MAP_W,MAP_H,THREE.RedFormat);
  roof.needsUpdate=true;
  const mat=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false});
  const centre=uniform(new THREE.Vector2()),snow=uniform(0),phase=uniform(0),power=uniform(0);
  const tint=uniform(new THREE.Color()),spread=uniform(1);
  const vertex=Fn(()=>{
    const r=attribute('weatherSeed','vec4'),time=phase;
    const ring=r.w.mul(3).floor();
    const span=ring.mul(ring).mul(15).add(ring.mul(7)).add(18);
    const variant=r.w.mul(3).fract(),a=r.x.mul(92).add(time.mul(r.y.add(1.63)));
    const speed=mix(r.x.mul(3.1).add(9.2),variant.mul(.74).add(.82),snow);
    const fall=r.z.add(time.mul(speed).div(10)).fract();
    const h=fall.oneMinus().mul(10);
    const breeze=windWay.mul(time.mul(.59)).add(vec2(sin(a).mul(.21),cos(a.mul(.76)).mul(.27)));
    const motion=mix(windWay.mul(time.mul(1.78)),breeze,snow);
    const offset=r.xy.add(motion.sub(centre).div(span)).add(.5).fract().sub(.5);
    const xz=offset.mul(span).add(centre);
    const sample=texture(roof,xz.div(vec2(MAP_W,MAP_H))).level(0).r.mul(255/32);
    const edge=smoothstep(.35,.50,offset.abs().x.max(offset.abs().y)).oneMinus();
    const vertical=smoothstep(sample,sample.add(.31),h).mul(smoothstep(0,.085,fall));
    const centreView=cameraViewMatrix.mul(vec4(xz.x,h,xz.y,1));
    const depth=centreView.z.negate();
    const dim=smoothstep(.8,2.1,depth).mul(edge).mul(vertical);
    const size=variant.mul(.7).add(.55).mul(spread);
    const flake=positionGeometry.xy.mul(size.mul(.025));
    // Project the wind-driven drop direction onto the camera plane.
    const delta=cameraViewMatrix.mul(vec4(-.18,1,-.052,0)).xy;
    const trail=delta.mul(positionGeometry.y.mul(.18)).add(vec2(delta.y,delta.x.negate())
      .mul(positionGeometry.x.mul(.008))).mul(size);
    const pos=centreView.xy.add(mix(trail,flake,snow));
    return vec4(pos,centreView.z,dim.mul(variant.mul(.5).add(.46)));
  })();
  mat.vertexNode=cameraProjectionMatrix.mul(vec4(vertex.xyz,1));
  const alpha=varying(vertex.w);
  const d=length(uv().sub(.5));
  mat.colorNode=vec4(tint,alpha.mul(power).mul(smoothstep(.03,.5,d).oneMinus()));
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name='Rain and snow';mesh.frustumCulled=false;mesh.visible=false;
  mesh.userData.noMirror=true;mesh.userData.vfx=true;mesh.renderOrder=6;scene.add(mesh);
  let prev=null,version=-1;
  return {mesh,frame(s,cam,t,wet,flakes,light,quality){
    mesh.visible=wet+flakes>.005;
    if(!mesh.visible)return;
    if(prev!==s||version!==s.navVersion){
      precipitationMap(roof.image.data,s,heights);roof.needsUpdate=true;prev=s;version=s.navVersion;
    }
    const frost=flakes>0;
    phase.value=t;snow.value=Number(frost);power.value=frost?flakes*.83:wet*.7;
    tint.value.setRGB(...(frost?[.95,.98,1]:[.54,.72,.92])).multiplyScalar(.24+.87*light);
    centre.value.set(cam.x,cam.y);
    spread.value=Math.max(.77,Math.min(4.5,cam.dist*.105));
    geo.instanceCount=Math.floor(MAX*(quality==='Low'?.18:quality==='Medium'?.48:1)*(frost?1:.53));
  }};
}
