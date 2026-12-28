import * as THREE from 'three/webgpu';
import { Fn, If, Loop, uniform, screenUV, vec2, vec4, float, smoothstep, sin, cos, clamp,
  getViewPosition, reference, perspectiveDepthToViewZ, length, normalize } from 'three/tsl';

// The sky pass sets both values from simulated weather. No temporal history
// is needed to reconstruct a heat shimmer after seeking through a replay.
export const hotAir=uniform(new THREE.Vector2());

export function exposurePass(camera,source,depth,vectors,{heat,blur}){
  const size=uniform(new THREE.Vector2(1,1));
  const projection=uniform(camera.projectionMatrixInverse);
  const world=uniform(camera.matrixWorld);
  const z=uv=>perspectiveDepthToViewZ(depth.sample(uv).r,reference('near','float',camera),camera.far).negate();
  // Refraction is strongest when looking a long way through the thin,
  // hot layer touching the ground. It disappears in an overhead view.
  const refract=Fn(([coord])=>{
    const out=coord.toVar();
    If(hotAir.x.greaterThan(.005),()=>{
      const view=getViewPosition(coord,depth.sample(coord).r,projection);
      const ray=normalize(world.mul(vec4(view,0)).xyz);
      const grazing=smoothstep(.03,.46,ray.y.abs()).oneMinus();
      const p=world.mul(vec4(view,1)).xyz;
      const path=smoothstep(8,28,length(view)).mul(grazing);
      const layer=smoothstep(.63,4.35,p.y).oneMinus().mul(hotAir.x);
      const q=coord.mul(vec2(209,102));
      const phase=hotAir.y;
      const thermal=sin(q.x.add(sin(q.y.add(phase.mul(1.7))).mul(2.2)).add(phase));
      const small=cos(q.y.mul(2.24).add(phase.mul(2.31)).add(q.x.mul(.62)));
      const d=vec2(thermal.mul(.36),thermal.add(small.mul(.56)));
      const strength=path.mul(layer).mul(size.y.mul(.00126).min(2.6));
      const probe=clamp(coord.add(d.mul(strength).div(size)),0,1);
      const same=smoothstep(.08,.38,z(probe).sub(view.z.negate()).abs().div(view.z.abs().max(1))).oneMinus();
      out.assign(coord.add(probe.sub(coord).mul(same)));
    });
    return out;
  });
  const shutter=Fn(([coord])=>{
    const value=source.sample(coord).toVar();
    // NDC displacement is twice the UV displacement. Reject cuts, large
    // disocclusions and reassigned instance slots instead of blurring them.
    const delta=vectors.sample(coord).xy.mul(vec2(.5,-.5));
    const speed=length(delta.mul(size));
    If(speed.greaterThan(.75).and(speed.lessThan(size.y.mul(.09))),()=>{
      const radius=delta.mul(float(blur).min(float(13).div(speed)));
      const centre=z(coord),total=float(1).toVar();
      Loop(6,({i})=>{
        const offset=float(i).add(.5).div(6).sub(.5);
        const uv=clamp(coord.add(radius.mul(offset)),0,1);
        const gate=smoothstep(.018,.19,z(uv).sub(centre).abs().div(centre.max(.4))).oneMinus();
        const weight=gate.mul(float(1).sub(offset.abs().mul(.56)));
        value.addAssign(source.sample(uv).mul(weight));total.addAssign(weight);
      });
      value.divAssign(total);
    });
    return value;
  });
  const uv=heat?refract(screenUV):screenUV;
  return {uv,colour:blur?shutter(uv):source.sample(uv),size(w,h){size.value.set(w,h);}};
}
