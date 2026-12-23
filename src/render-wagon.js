// The peasants' goods wagons (economy.js): one stands beside every workplace that has earned it, with the loads gathered so
// far on its bed, or rolls ahead of the worker who pushes it. The mesh is fetched when the first wagon is needed.
import { loadWorkshop } from './workshop.js';
import { loadJoinery,siegeMaterial } from './render-joinery.js';
import { incline } from './render-poses.js';
import { wagonAhead,wagonFloor,wagonLoads,wagonTrack,wagonWheel } from './wagon.js';

const HAND_OVER=.45;                                         // seconds from its place at the wall into his hands, and back
export function goodsWagons(scene,Inst,{scale,ground,goods}){
  const batches=new Map(),records=new Map();
  let set=null,job=null,frame=0;
  const fetchModel=()=>job||=loadWorkshop('wagon').then(s=>{set=s;loadJoinery();}).catch(e=>console.warn('Goods wagon unavailable',e));
  function part(name,level,side){
    const key=name+level+side;let b=batches.get(key);
    if(!b)batches.set(key,b=new Inst(scene,set[name+level],siegeMaterial(!!side,level===2),16,{cast:true,receive:level<2}));
    return b;
  }
  return {
    begin(){frame++;for(const b of batches.values())b.begin();},
    // id: the workplace it belongs to. x,z,dir: where the axle should be. rolled: distance pushed since the last frame
    put(id,side,x,z,dir,dt,held,rolled,res,fill,eye,near){
      if(!set){fetchModel();return;}
      let r=records.get(id);
      if(!r||r.seen<frame-2)records.set(id,r={x,z,dir,held,dx:0,dz:0,da:0,t:0,spin:0});
      if(r.held!==held){r.held=held;r.t=HAND_OVER;r.dx=r.x-x;r.dz=r.z-z;r.da=Math.atan2(Math.sin(r.dir-dir),Math.cos(r.dir-dir));}
      r.t=Math.max(0,r.t-dt);r.seen=frame;
      const k=r.t/HAND_OVER,s=k*k*(3-2*k);
      r.x=x+r.dx*s;r.z=z+r.dz*s;r.dir=dir+r.da*s;r.spin=(r.spin-rolled/(scale*wagonWheel))%(2*Math.PI);
      const c=Math.cos(r.dir),n=Math.sin(r.dir),h=ground(r.x,r.z),d=.3*scale;
      const pitch=Math.atan2(ground(r.x+c*d,r.z+n*d)-ground(r.x-c*d,r.z-n*d),2*d);
      const away=Math.hypot(eye.x-r.x,eye.y-h,eye.z-r.z)/near,level=away<13?0:away<30?1:2;
      if(level===0)loadJoinery(true);
      const body=part('cart',level,side),i=body.next();
      body.put(i,r.x,h,r.z,-r.dir,scale,scale,scale);incline(body.M,i,pitch);
      const wheel=part('wheel',level,side);
      for(const e of [-1,1]){
        const j=wheel.next(),M=wheel.M,o=j*16,a=r.spin,ca=Math.cos(a)*scale,sa=Math.sin(a)*scale,u=e*wagonTrack*scale;
        // spun about the axle, the hub cap outwards, then turned with the wagon
        const X=[ca,sa,0],Y=[-sa*1,ca,0];
        for(const [q,[px,py]] of [[0,X],[4,Y]]){M[o+q]=px*c;M[o+q+1]=py;M[o+q+2]=px*n;M[o+q+3]=0;}
        M[o+8]=-n*scale*e;M[o+9]=0;M[o+10]=c*scale*e;M[o+11]=0;
        if(e<0){M[o+4]*=-1;M[o+5]*=-1;M[o+6]*=-1;}           // keeps the mirrored wheel's faces outwards
        M[o+12]=r.x-n*u;M[o+13]=h+wagonWheel*scale;M[o+14]=r.z+c*u;M[o+15]=1;
      }
      for(let q=0;res&&q<Math.min(fill,3);q++){
        const [lx,lz,turn,size,up=0]=wagonLoads(res)[q],X=r.x+(c*lx-n*lz)*scale,Z=r.z+(n*lx+c*lz)*scale;
        goods(res,X,h+(wagonFloor+up+Math.tan(pitch)*lx)*scale,Z,turn-r.dir,size*scale);
      }
      return r;
    },
    end(){
      for(const b of batches.values())b.end();
      if(frame%240===0)for(const [id,r] of records)if(r.seen<frame-240)records.delete(id);
    },
    ahead:wagonAhead*scale,
    get meshes(){return [...batches.values()].filter(b=>b.n).map(b=>b.mesh);},
  };
}
