import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';

import { splits } from './render-quality.js';

export class SunCascades extends CSMShadowNode{
  constructor(sun,camera,sizes){
    super(sun,{cascades:sizes.length,maxFar:96,mode:'custom',lightMargin:42});
    this.main=camera;this.sizes=sizes;this.fade=true;
    this.customSplitsCallback=(n,near,far,out)=>{
      for(const depth of this.planes)out.push(Math.min(1,depth/far));
    };
    this.frame(30,true);
  }
  setup(builder){
    // A lake reflection can trigger the very first material compilation.
    // Always use the main view for the projection and cascade split points.
    if(!this.camera){
      this._init({camera:this.main,renderer:builder.renderer});
      for(const [i,l] of this.lights.entries()){
        const size=this.sizes[i],shadow=l.shadow;
        shadow.mapSize.set(size,size);shadow.autoUpdate=false;
        shadow.camera.far=240;shadow.camera.near=.1;shadow.camera.updateProjectionMatrix();
        shadow.bias=-.00014*(i+1);shadow.normalBias=.021+i*.018;shadow.radius=1.5;
        shadow.needsUpdate=true;
      }
    }
    return super.setup(builder);
  }
  frame(zoom,redraw) {
    const z=Math.min(80,Math.max(3,Math.round(zoom)));
    const key=[z,this.main.aspect,this.main.fov].join();
    const update=this.key!==key;
    if(update){
      this.key=key;this.planes=splits(z,this.sizes.length);this.maxFar=this.planes.at(-1);
      if(this.camera)this.updateFrustums();
    }
    if(update||redraw)for(const l of this.lights)l.shadow.needsUpdate=true;
  }
  release(){
    for(const n of this._shadowNodes)n.dispose();
    this.dispose();
  }
}
