// Marks of experience on a soldier's helmet: a brass finial (Seasoned), a dyed horsehair tail (Veteran), a longer tail with
// two heron feathers (Royal guard). They use the equipment material, so brass, hair and feather catch the light, rain and
// lamps as shields and swords do, and the blue dye turns red for a rival. A soldier faces +X, the origin is his helmet's crown.
import * as T from 'three';
import { workshopMaterial } from './render-workshop.js';
import { finishes,finishId } from './surface-library.js';

const TAU=Math.PI*2,TEAM=32;                                 // a layer number from 32 up takes the owner's colour
const brass=[0xd9a552,finishes.steel,.36,.62],worn=[0xa57c45,finishes.steel,.52,.5],
  hair=[0x203663,TEAM+finishId(finishes.fur),.78,0],cord=[0x7a5a30,finishId(finishes.rope),.8,0],
  down=[0xd9ccb0,finishId(finishes.feather),.74,0],quill=[0x4b3a2a,finishId(finishes.feather),.7,0];

function builder(){
  const pos=[],uv=[],paint=[],finish=[],index=[],c=new T.Color();
  // rows of points, each closed on itself: rings of a turned piece or of a swept strand
  function skin(rows,look,wide=1,long=1){
    const start=pos.length/3,n=rows[0].length;
    rows.forEach((row,j)=>{
      const [hex,layer,rough,metal]=typeof look==='function'?look(j/(rows.length-1)):look;c.set(hex);
      for(let i=0;i<=n;i++){
        pos.push(...row[i%n]);uv.push(i/n*wide,j/(rows.length-1)*long);
        paint.push(c.r,c.g,c.b);finish.push(layer/255,rough,metal,1);
      }
    });
    for(let j=0;j+1<rows.length;j++)for(let i=0;i<n;i++){
      const a=start+j*(n+1)+i,b=a+n+1;index.push(a,b,a+1,a+1,b,b+1);
    }
  }
  return {
    turned(profile,look,n=12){                               // [radius, height] pairs from the foot up
      skin(profile.map(([r,y])=>Array.from({length:n},(_,i)=>[r*Math.cos(i/n*TAU),y,-r*Math.sin(i/n*TAU)])),look,.5,.5);
    },
    // a strand along at(t); half its width across, half its thickness along the bend
    strand(at,width,thick,look,steps=8,n=5,twist=0){
      const rows=[],p=new T.Vector3(),q=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3();
      for(let j=0;j<=steps;j++){
        const t=j/steps;at(Math.max(0,t-.02),p);at(Math.min(1,t+.02),q);
        const along=q.sub(p).normalize();at(t,p);
        side.set(Math.sin(twist),0,Math.cos(twist)).addScaledVector(along,-along.dot(side)).normalize();
        up.crossVectors(along,side).normalize();
        const w=width(t),h=thick(t);
        rows.push(Array.from({length:n},(_,i)=>{
          const a=i/n*TAU,s=-Math.cos(a)*w,k=Math.sin(a)*h;
          return [p.x+side.x*s+up.x*k,p.y+side.y*s+up.y*k,p.z+side.z*s+up.z*k];
        }));
      }
      skin(rows,look,.25,1);
    },
    done(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setAttribute('_paint',new T.Float32BufferAttribute(paint,3));g.setAttribute('_finish',new T.Float32BufferAttribute(finish,4));
      g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();return g;
    },
  };
}
// The hair leaves the holder upright, bows over and hangs behind the helmet.
function tail(b,length,strands){
  for(let i=0;i<strands;i++){
    const a=i*2.4,r=Math.sqrt((i+.5)/strands),z=r*Math.sin(a),x=r*Math.cos(a),l=length*(1-.16*r+.05*Math.cos(i*5.1));
    b.strand((t,p)=>p.set(.004*x-l*(.62*t*t+.1*t)-.009*x*t,l*(.62*t-.98*t*t)+.006*x*t,.004*z+.02*z*Math.sqrt(t)),
      t=>.0068*(1-.2*t)*Math.min(1,(1-t)*3.2+.08),t=>.0044*Math.min(1,(1-t)*3+.08),hair,7,4);
  }
}
export function insigniaGeometry(part){
  const b=builder();
  if(part==='finial'){
    b.turned([[.0285,-.030],[.0295,-.026],[.0265,-.019],[.0195,-.007],[.012,.003],[.0085,.012]],worn);
    b.turned([[.0085,.011],[.0125,.015],[.0135,.019],[.011,.024],[.006,.029],[.0038,.037],[.0012,.052],[0,.054]],brass);
  }else if(part==='holder'){
    b.turned([[.0285,-.030],[.0295,-.026],[.0265,-.019],[.0195,-.007],[.0125,.003],[.009,.012]],worn);
    b.turned([[.009,.011],[.0135,.015],[.0135,.019],[.0085,.023],[.0075,.031],[.0105,.035],[.0095,.037],[0,.036]],brass);
  }else{
    const royal=part==='royal';
    b.turned([[.0082,-.004],[.0098,-.001],[.0098,.005],[.0082,.008],[0,.009]],cord,8);
    tail(b,royal?.175:.155,royal?15:13);
    if(royal)for(const z of [-1,1])b.strand((t,p)=>p.set(.004-.012*t-.055*t*t*t,.118*t-.02*t*t*t,z*(.003+.017*t)),
      t=>t<.16?.0016:.0135*Math.sin(Math.PI*Math.min(1,(t-.1)/.93))**.6*(.86+.14*Math.cos(t*62))+.0006,
      t=>.0024*(1-t)+.0006,t=>t<.2?quill:down,20,6,z*.5);
  }
  return b.done();
}

export function insignia(scene,Inst){
  const batches=new Map(),frame=new T.Matrix4(),step=new T.Matrix4();
  function put(part,side){
    const key=part+side;
    if(!batches.has(key))batches.set(key,new Inst(scene,insigniaGeometry(part),workshopMaterial({rival:!!side}),16,{cast:true,receive:true}));
    const b=batches.get(key),i=b.next();
    frame.toArray(b.M,16*i);
  }
  return {
    // helmet: the crown's frame; lift: room for a dynasty's own headgear; wind: a slow nod of the plume, in radians
    put(level,side,helmet,lift,wind){
      frame.copy(helmet).multiply(step.makeTranslation(0,lift,0));
      put(level===1?'finial':'holder',side);
      if(level===1)return;
      frame.multiply(step.makeTranslation(0,.035,0)).multiply(step.makeRotationZ(wind));
      put(level===2?'tail':'royal',side);
    },
    begin(){for(const b of batches.values())b.begin();},
    end(){for(const b of batches.values())b.end();},
    get meshes(){return [...batches.values()].map(b=>b.mesh);},
  };
}
