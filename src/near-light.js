import * as THREE from 'three/webgpu';
import { If } from 'three/tsl';

// A lamp or a fire that lights a few tiles. Every lit pixel of the picture asks every light, wherever it stands and by day as well,
// so a pixel out of reach, or a lamp that is out, skips the whole calculation. The light it gives is that of a plain PointLight.
class NearNode extends THREE.PointLightNode{
  static get type(){return 'OasisNearNode';}
  setupDirect(builder){
    const lights=builder.lightsNode,to=this.getLightVector(builder),reach=this.cutoffDistanceNode;
    If(to.dot(to).lessThan(reach.mul(reach)).and(this.colorNode.r.add(this.colorNode.g).add(this.colorNode.b).greaterThan(0)),()=>{
      lights.setupDirectLight(builder,this,super.setupDirect(builder));
    });
  }
}
export class NearLight extends THREE.PointLight {}
NearLight.registerNode(NearNode);
