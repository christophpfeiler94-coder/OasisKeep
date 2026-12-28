// The fine shadows where things touch (Ultra Fidelity), traced over the depth buffer towards the sun. three's own tracer lets a wall
// that the sun only grazes shade itself: the ray runs along the wall, and rounding decides, dot by dot, whether it is in front of it
// or behind. Here the ray starts a little off the surface and keeps its true depth on the way, and a face that the sun grazes or does
// not reach takes no such shadow at all: there is no sunlight on it to take away.
import SSSNode from 'three/addons/tsl/display/SSSNode.js';
import { Break, Fn, If, Loop, abs, context, dot, float, fract, getNormalFromDepth, getScreenPosition, getViewPosition, int, interleavedGradientNoise,
  isBackgroundDepth, lightPosition, lightTargetPosition, max, min, mix, perspectiveDepthToViewZ, projectionDepth, rand, screenCoordinate, smoothstep, uv, vec4 } from 'three/tsl';

export const GRAZING=[.06,.26];                                 // cosine between face and sun: no shadow below the first, all of it above the second
export const LIFT=1.5,STEPS=48;                                 // how far off the surface the ray starts, in pixels; the most steps it takes

class ContactNode extends SSSNode{
  static get type(){return 'OasisContactNode';}
  setup(builder){
    const near=this._cameraNear,far=this._cameraFar,project=this._cameraProjectionMatrix,unproject=this._cameraProjectionMatrixInverse,size=this._resolution;
    const depthAt=at=>projectionDepth(this.depthNode.sample(at).r,near,far),viewZ=d=>perspectiveDepthToViewZ(d,near,far);
    this._material.contextNode=context(builder.getSharedContext());
    this._material.fragmentNode=Fn(()=>{
      const at=uv(),depth=depthAt(at).toVar();
      isBackgroundDepth(depth).discard();
      const here=getViewPosition(at,depth,unproject).toVar(),normal=getNormalFromDepth(at,this.depthNode,unproject).toVar();
      const sun=this._cameraViewMatrix.transformDirection(lightPosition(this._mainLight).sub(lightTargetPosition(this._mainLight))).toVar();
      const facing=smoothstep(GRAZING[0],GRAZING[1],dot(normal,sun)).toVar(),shade=float(0).toVar();
      If(facing.greaterThan(0),()=>{
        const pixel=here.z.negate().mul(2).div(project.element(1).element(1).mul(size.y)); // how wide a pixel is out there
        const from=here.add(normal.mul(pixel.mul(LIFT))).toVar();
        // A ray that comes towards the eye ends before it.
        const reach=sun.z.greaterThan(1e-4).select(min(this.maxDistance,from.z.negate().sub(near.mul(1.5)).max(0).div(sun.z.max(1e-4))),this.maxDistance);
        const to=from.add(sun.mul(reach)).toVar();
        const a=getScreenPosition(from,project).mul(size).toVar(),way=getScreenPosition(to,project).mul(size).sub(a).toVar();
        const steps=min(int(max(abs(way.x),abs(way.y)).mul(this.quality)),STEPS).toVar();
        const start=fract(interleavedGradientNoise(screenCoordinate)).add(rand(at)).toVar();
        const zFrom=float(1).div(from.z).toVar(),zTo=float(1).div(to.z).toVar();
        Loop(steps,({i})=>{
          const part=float(i).add(start).div(float(steps)).toVar(),spot=a.add(way.mul(part)).div(size).toVar();
          If(part.greaterThan(1).or(spot.x.lessThan(0)).or(spot.x.greaterThan(1)).or(spot.y.lessThan(0)).or(spot.y.greaterThan(1)),()=>{Break();});
          const ray=float(1).div(mix(zFrom,zTo,part)),behind=viewZ(depthAt(spot)).sub(ray); // 1/z runs evenly across the picture, z does not
          If(behind.greaterThan(0).and(behind.lessThan(this.thickness)),()=>{shade.assign(this.shadowIntensity);Break();});
        });
      });
      return vec4(shade.mul(facing).oneMinus());
    })();
    this._material.needsUpdate=true;
    return this._textureNode;
  }
}
export const contact=(depth,camera,sun)=>new ContactNode(depth,camera,sun);
