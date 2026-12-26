// Coordinates shared by the model builders, the HUD and the game.
// Extents in map tiles, +Z towards the main entrance.
export const precincts={
  bazaar:{},
  madrasa:{
    trees:[[-1.47,-.68,.37,.31],[1.47,-.68,.335,1.15],[-1.47,1.8,.33,.86],[1.47,1.8,.4,-.92]],
    water:[{x:0,y:.305,z:.63,w:1.065,d:1.64,floor:'paved'}],
  },
};
export function fitPart(mesh,part){
  mesh.position.copy(part.pivot);
  if(part.yaw)mesh.rotation.y=part.yaw;
  if(part.size)mesh.scale.setScalar(part.size);
  return mesh;
}
