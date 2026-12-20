import { Box3,Matrix4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { articulate } from './engines.js';

// Rotate about the wheel or arm axle after reflecting the far side by
// half a turn. Stretch is only used on the line drawn between two pins.
export function hinge(matrix,x,y,z,angle=0,stretch=1,reverse=false){
  const c=Math.cos(angle),s=Math.sin(angle),d=reverse?-1:1;
  return matrix.set(c*d*stretch,-s,0,x, s*d*stretch,c,0,y, 0,0,d,z, 0,0,0,1);
}

export function inspectGear(kind,set){
  if(kind==='catapult'||kind==='trebuchet'){
    for(let n=0;n<3;n++)if(!set['flask'+n])throw Error('Missing siege ammunition');
  }
  const bounds=new Box3(),part=new Box3(),m=new Matrix4();
  articulate(kind,-1,8,0,0,(id,...pose)=>{
    for(let n=0;n<3;n++)if(!set[id+n])throw Error('Missing siege component '+id+n);
    bounds.union(part.copy(set[id+0].boundingBox).applyMatrix4(hinge(m,...pose)));
  });
  return {kind,set,bounds};
}

// Only LOD previews, placement and the diagnostic studio need a combined
// geometry. In play every moving part uses the original indexed buffers.
export function snapshot(gear,level=0,t=-1,spin=0,dock=0,cd=8){
  const parts=[],m=new Matrix4();
  articulate(gear.kind,t,cd,spin,dock,(id,...pose)=>{
    parts.push(gear.set[id+level].clone().applyMatrix4(hinge(m,...pose)));
  });
  const result=mergeGeometries(parts);
  result.computeBoundingBox();result.computeBoundingSphere();
  return result;
}
export function assemblyStats(gear){
  const count=[0,0,0];
  articulate(gear.kind,-1,8,0,0,id=>{
    for(let n=0;n<3;n++)count[n]+=gear.set[id+n].index.count/3;
  });
  return count;
}
