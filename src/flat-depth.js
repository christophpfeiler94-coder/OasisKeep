// The depth of a picture drawn with several samples a pixel holds all of them, and every reading of it goes past them. The ambient
// shading alone reads it more than thirty times a point. One copy with a single sample a pixel, the one those readings took anyway,
// serves them all: the picture stays the same.
import * as THREE from 'three/webgpu';
import { passTexture, uv, vec4 } from 'three/tsl';

const size=new THREE.Vector2();
export class FlatDepth extends THREE.Node{
  static get type(){return 'OasisFlatDepth';}
  constructor(depth,scale=1){
    super('float');
    this.depth=depth;this.scale=scale;this.updateBeforeType=THREE.NodeUpdateType.FRAME;
    const t=this.target=new THREE.RenderTarget(1,1,{format:THREE.RedFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
    t.texture.name='Flat depth';t.depthTexture=new THREE.DepthTexture(1,1);
    const mat=this.material=new THREE.NodeMaterial();mat.name='Flat depth';mat.depthFunc=THREE.AlwaysDepth;
    this.quad=new THREE.QuadMesh(mat);this.quad.name='Flat depth';this.state=undefined;
    this.output=passTexture(this,t.depthTexture);
  }
  getTextureNode(){return this.output;}
  setup(){
    this.material.depthNode=this.depth.sample(uv()).r;this.material.fragmentNode=vec4(0);this.material.needsUpdate=true;
    return this.output;
  }
  updateBefore({renderer}){
    this.state=THREE.RendererUtils.resetRendererState(renderer,this.state);
    renderer.getDrawingBufferSize(size);
    this.target.setSize(Math.floor(size.width*this.scale),Math.floor(size.height*this.scale));
    renderer.setRenderTarget(this.target);this.quad.render(renderer);
    THREE.RendererUtils.restoreRendererState(renderer,this.state);
  }
  dispose(){super.dispose();this.target.depthTexture.dispose();this.target.dispose();this.material.dispose();}
}
