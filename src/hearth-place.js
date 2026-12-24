// A smith at the anvil works the fire up within seconds; left alone the coals keep under their ash, without a smith they go out.
export function stoke(level,working,manned,dt){
  const goal=working?1:manned?.42:0,rate=goal>level?.45:working||manned?.07:.12;
  return goal>level?Math.min(goal,level+rate*dt):Math.max(goal,level-rate*dt);
}

// Where the flames stand and how far they shine, in tiles from the middle of the plot (tools/civic/blacksmith.py).
export const HEARTH={x:.215,y:.405,z:-.455,width:.25,reach:1.15};
export function hearthOf(b){
  const a=(b.rot||0)*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
  return {x:b.x+b.w/2+HEARTH.x*c+HEARTH.z*s,y:HEARTH.y,z:b.y+b.h/2+HEARTH.z*c-HEARTH.x*s};
}
export const forging=(s,b)=>b.owner?true:s.units.get(b.worker)?.anim==='work';
