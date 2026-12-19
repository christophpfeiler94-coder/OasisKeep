import * as THREE from 'three/webgpu';
import { Fn, Loop, uv, vec2, vec3, vec4, float, dot, log2, mix, clamp, texture, passTexture, select, uniform } from 'three/tsl';

// Meter in log luminance. Every cell sees the same wide field and a local
// patch. Read last frame's result on the GPU so adaptation never blocks the
// simulation waiting for pixels. The two 12x8 half-float targets alternate.
export class LightMeter extends THREE.Node {
  static get type(){return 'OasisLightMeter';}
  constructor(beauty) {
    super('vec4');
    this.sceneTexture=beauty;
    const target=()=>new THREE.RenderTarget(12,8,{type:THREE.HalfFloatType,depthBuffer:false});
    this.next=target();this.previous=target();
    this.output=passTexture(this,this.next.texture);
    this.history=texture(this.previous.texture);
    this.updateBeforeType=THREE.NodeUpdateType.FRAME;
    this.quad=new THREE.QuadMesh(new THREE.NodeMaterial());
    this.quad.material.name='Eye adaptation';
    this.blend=uniform(new THREE.Vector2());
    this.first=true;
  }
  setup(builder) {
    const source=this.sceneTexture;
    const luma=vec3(.2126,.7152,.0722);
    const value=p=>log2(dot(source.sample(p).rgb,luma).clamp(.004,8));
    this.quad.material.fragmentNode=Fn(()=>{
      const previous=this.history.sample(uv());
      const global=float(0).toVar(),local=float(0).toVar();
      Loop(48,({i})=>{
        const offset=vec2(float(i.mod(8)),float(i).div(8).floor()).add(.5).div(vec2(8,6));
        global.addAssign(value(offset));
        local.addAssign(value(uv().add(offset.sub(.5).mul(.162))));
      });
      const average=global.div(48),patch=local.div(48);
      const target=clamp(float(-2.16).sub(average),-1.6,1.3);
      const micro=clamp(average.sub(patch).mul(.155),-.32,.38);
      const start=previous.a.lessThan(.5);
      const rate=select(target.lessThan(previous.r),this.blend.x,this.blend.y);
      const smooth=select(start,target,mix(previous.r,target,rate));
      return vec4(smooth,micro,average,1);
    })();
    builder.getNodeProperties(this).input=source;
    return this.output;
  }
  updateBefore({renderer,deltaTime}) {
    const dt=Math.max(.001,Math.min(.4,deltaTime||1/60));
    this.blend.value.set(1-Math.exp(-dt*5.7),1-Math.exp(-dt*2.7));
    const saved=THREE.RendererUtils.resetRendererState(renderer);
    try{
      if(this.first){
        renderer.setRenderTarget(this.previous);
        renderer.setClearColor(0,0);
        renderer.clear();
        this.first=false;
      }
      this.output.value=this.next.texture;
      this.history.value=this.previous.texture;
      renderer.setRenderTarget(this.next);
      this.quad.render(renderer);
      const last=this.previous;this.previous=this.next;this.next=last;
    }finally{THREE.RendererUtils.restoreRendererState(renderer,saved);}
  }
  dispose(){
    this.quad.material.dispose();this.previous.dispose();this.next.dispose();
    super.dispose();
  }
}
