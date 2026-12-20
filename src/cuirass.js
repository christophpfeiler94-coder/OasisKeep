// The original bake fused the outline of a second shield to the left
// pauldron. It bridged joints that move in opposite directions during
// the attack. Cut those UV islands, stitch the lining back to the exact
// boundary in each pose, then fit a rigid set of lames to the torso.
import { BufferGeometry,BufferAttribute,Matrix4,Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toolMesh,gearTag } from './forge.js';
import { finishes,finishId } from './surface-library.js';

// Vertex ranges in the shipped 3,857 vertex swordsman. They describe whole
// charts. The sewing pattern below is the clockwise loop of retained copies
// of their shared boundary, followed by its triangles in loop coordinates.
const trim=[[219,256],[277,311],[366,374],[614,640],[821,833],[1013,1038],[1079,1090],
  [1145,1162],[1433,1445],[1465,1489],[1754,1773],[1877,1887],[2013,2016],
  [2202,2238],[2552,2561],[2682,2688],[2758,2766]];
const seam=[2313,2311,2315,1638,1636,1632,1629,560,1092,465,463,467,468,470,
  268,269,258,257,215,340,339,342,346,348,1139,1523,1526,1684,1678,
  1680,1583,1580,2599,2598,2600,2601,2796,2795,2813];
const sewing=[
  0,37,38, 0,2,37, 0,1,2, 2,3,37, 3,35,37, 3,31,35, 3,26,31, 3,5,26, 3,4,5,
  5,14,26, 5,13,14, 5,6,13, 6,8,13, 6,7,8, 8,9,13, 9,12,13, 9,11,12, 9,10,11,
  14,21,26, 14,15,21, 15,20,21, 15,19,20, 15,16,19, 16,17,19, 17,18,19,
  21,24,26, 21,23,24, 21,22,23, 24,25,26, 26,27,31, 27,30,31, 27,28,30,
  28,29,30, 31,32,35, 32,34,35, 32,33,34, 35,36,37
].map(i=>seam[i]);

const point=(p,i)=>new Vector3().fromBufferAttribute(p,i);
function liningUV(p){
  // Separate gores with true lengths in the bind pose. Keep their UVs fixed
  // as the shoulder moves, including on the inside of the arm.
  const uv=new BufferAttribute(new Float32Array(sewing.length*2),2);
  for(let i=0;i<sewing.length;i+=3){
    const origin=point(p,sewing[i]);
    const b=point(p,sewing[i+1]).sub(origin),c=point(p,sewing[i+2]).sub(origin);
    uv.setXY(i+1,b.length()/.108,0);
    const x=c.dot(b.normalize());
    uv.setXY(i+2,x/.108,c.addScaledVector(b,-x).length()/.108);
  }
  return uv;
}
function spine(p){
  const at=i=>point(p,seam[i]);
  const up=at(31).sub(at(4)).add(at(32).sub(at(5))).normalize();
  const across=at(2).sub(at(6)).add(at(35).sub(at(27)));
  const out=up.clone().cross(across).normalize();
  const left=up.clone().cross(out).normalize();
  const centre=at(3).addScaledVector(left,.01).addScaledVector(up,-.006);
  return new Matrix4().makeBasis(left,up,out).setPosition(centre);
}
export function fitCuirass(raw){
  const plate=toolMesh('cuirass');
  if(!plate)return false;
  const idle=raw.idle,n=idle.attributes.position.count;
  if(n!==3857||idle.index?.count!==13848)return false;
  const keep=new Int32Array(n).fill(1),order=[],indices=[];
  for(const [a,b] of trim)keep.fill(-1,a,b);
  for(let i=0;i<n;i++)if(keep[i]!==-1){keep[i]=order.length;order.push(i);}
  for(const i of idle.index.array)if(keep[i]!==-1)indices.push(keep[i]);
  if(indices.length!==idle.index.count-315*3)return false;
  const N=order.length;
  order.push(...sewing);
  for(let i=N;i<order.length;i++)indices.push(i);
  const pattern=liningUV(idle.attributes.position);
  const uv=new BufferAttribute(new Float32Array(order.length*2),2);
  const w=new BufferAttribute(new Float32Array(order.length*4),4);
  for(let i=0;i<N;i++)uv.copyAt(i,idle.attributes.uv,order[i]);
  for(let i=N;i<order.length;i++){
    uv.copyAt(i,pattern,i-N);
    w.setXYZW(i,.087,.075,.061,gearTag+finishId(finishes.mail)+.52);
  }
  const fittedFrames={};
  for(const [name,frame] of Object.entries(raw)){
    const p=frame.attributes.position;
    if(p.count!==n||frame.index?.count!==idle.index.count)return false;
    const g=new BufferGeometry(),pos=new BufferAttribute(new Float32Array(order.length*3),3);
    const bind=spine(p),front=new Vector3().setFromMatrixColumn(bind,2).negate();
    // Two old tabs went over the collar to meet the shield rim. Tuck
    // them under the coif, including their duplicates on the lining.
    for(let i=0;i<order.length;i++){
      const j=order[i];
      if(j===1680||j===2598||j===2600){
        const a=point(p,j).addScaledVector(front,.028);
        pos.setXYZ(i,a.x,a.y,a.z);
      }else pos.copyAt(i,p,j);
    }
    g.setAttribute('position',pos);g.setAttribute('uv',uv);g.setAttribute('_wcol',w);
    g.setIndex(indices);g.computeVertexNormals();
    fittedFrames[name]=mergeGeometries([g,plate.clone().applyMatrix4(bind)]);
  }
  Object.assign(raw,fittedFrames);
  return true;
}
