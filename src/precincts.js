import { graze,trough } from './herd.js';

// Coordinates shared by the model builders, the HUD and the game.
// Extents in map tiles, +Z towards the main entrance.
export const precincts={
  bazaar:{},
  goatfarm:{basin:trough,livestock:true},
  madrasa:{
    trees:[[-1.47,-.68,.37,.31],[1.47,-.68,.335,1.15],[-1.47,1.8,.33,.86],[1.47,1.8,.4,-.92]],
    basin:[0,.305,.63,1.065,1.64],
  },
};
export function fitPart(mesh,part){
  mesh.position.copy(part.pivot);
  if(part.motion==='graze')graze(mesh.rotation,part.index,0);
  else if(part.yaw)mesh.rotation.y=part.yaw;
  if(part.size)mesh.scale.setScalar(part.size);
  return mesh;
}
