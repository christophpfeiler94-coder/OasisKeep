import * as THREE from 'three';
import { Fn,If,clamp,vec2,vec3,select,mix,texture,uniform,float } from 'three/tsl';
import { loadAgain } from './fetch-again.js';
import { PROBE_SIDE as size, PROBE_STRIDE as stride, PROBE_STEPS as levels,
  PROBE_MIN,PROBE_MAX } from './probe-layout.js';

// GGX-prefiltered radiance, indexed by reflected direction and material
// roughness. The sky's diffuse term already comes from the rotating SH probe.
const turns=uniform(new THREE.Vector4(0,1,0,1));
const tint=uniform(new THREE.Vector3(1,1,1));
const mixDay=uniform(1);
// How much of the sky's sheen rough surfaces lose. In the game it stands for light from all around; a photograph collects that (darkroom.js).
export const dull=uniform(0);
export function rotateReflections({day,warm,azimuth},time,haze){
  const stars=time*.0002*2*Math.PI;
  turns.value.set(Math.sin(azimuth),Math.cos(azimuth),Math.sin(stars),Math.cos(stars));
  tint.value.set(1+.1*warm,1-.08*warm,1-.27*warm).multiplyScalar(haze);
  mixDay.value=day;
}
let probe,loaded;
function sampler(){
  if(!probe){
    const t=new THREE.DataTexture(new Uint8Array([57,54,49,255]),1,1);
    t.needsUpdate=true;
    probe=texture(t);
    probe.mergeable=false;
    const url=new URL('../assets/materials/sky-gloss.webp',import.meta.url);
    loaded=loadAgain(new THREE.TextureLoader(),url.href).then(atlas=>{
      atlas.generateMipmaps=false;
      atlas.minFilter=atlas.magFilter=THREE.LinearFilter;
      atlas.flipY=false;atlas.needsUpdate=true;
      probe.value=atlas;t.dispose();
    }).catch(()=>console.warn('Using a neutral specular environment'));
  }
  return probe;
}
export function reflectionsReady(){sampler();return loaded;}

export function glossySky(){
  const env=sampler();
  return Fn(builder=>{
    const level=builder.context.getTextureLevel();
    if(level.isConstNode&&level.value===1)return vec3(0);
    const v=builder.context.getUV().toVar();
    const k=clamp(level.sub(PROBE_MIN).div(PROBE_MAX-PROBE_MIN),0,1).mul(levels-1);
    const first=k.floor().min(levels-2);
    function sample(direction,index){
      const xy=direction.div(direction.abs().dot(vec2(1)).add(v.y.abs()));
      const sign=vec2(select(xy.x.lessThan(0),-1,1),select(xy.y.lessThan(0),-1,1));
      const disk=select(v.y.lessThan(0),xy.yx.abs().oneMinus().mul(sign),xy);
      const uv=disk.mul(.5).add(.5).mul(size).add(1).div(stride)
        .add(vec2(index,first)).div(vec2(2,levels));
      const a=env.sample(uv).level(0).rgb;
      const b=env.sample(uv.add(vec2(0,1/levels))).level(0).rgb;
      return mix(a.mul(a),b.mul(b),k.sub(first)).mul(4);
    }
    const sun=vec2(v.x.mul(turns.y).sub(v.z.mul(turns.x)),v.z.mul(turns.y).add(v.x.mul(turns.x)));
    const stars=vec2(v.x.mul(turns.w).add(v.z.mul(turns.z)),v.z.mul(turns.w).sub(v.x.mul(turns.z)));
    const radiance=vec3(0).toVar();                                         // by day the stars are not read, by night not the sun
    If(mixDay.lessThan(1),()=>{radiance.addAssign(sample(stars,1).mul(mixDay.oneMinus()));});
    If(mixDay.greaterThan(0),()=>{radiance.addAssign(sample(sun,0).mul(mixDay));});
    return radiance.mul(tint).mul(float(1).sub(level.mul(.26))).mul(float(1).sub(level.mul(level).min(1).mul(dull)));
  })();
}
