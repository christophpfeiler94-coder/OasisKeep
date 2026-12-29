// An archer who has learned fire arrows holds a burning one while he draws. The arrow and its tow are part of his posed figure
// (outfits.js); where the tow is in each pose is read off its glowing corners once, and the flame is set there every frame.
import { gearTag, EMBER } from './forge.js';
import { seatAt } from './grounding.js';

const spots=new WeakMap();
// Middle of the tow in a pose, and how much of it there is: the arrow of a hand that holds none is shrunk to nothing.
export function towOf(geometry){
  let spot=spots.get(geometry);if(spot!==undefined)return spot;
  const {position:p,_wcol:w}=geometry.attributes,at=[0,0,0],lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];let n=0;
  if(w)for(let i=0;i<w.count;i++){
    const a=w.getW(i);if(a<gearTag||Math.floor(a-gearTag)%32!==EMBER)continue;
    n++;for(let k=0;k<3;k++){const v=p.getComponent(i,k);at[k]+=v;lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);}
  }
  spot=n?{x:at[0]/n,y:at[1]/n,z:at[2]/n,size:Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])}:null;
  spots.set(geometry,spot);return spot;
}
export const FULL=.03, REACH=30, MOST=34; // size of a whole tow in heads of a man; how far away the flame is still drawn; flames a frame
export function createNockFire(){
  const fires=[];let used=0,last=0;const at={x:0,y:0,z:0};
  return {
    // After the figure: the same two poses, place and turns. model(kind): the set of poses behind it.
    held(um,key,model,x,y,z,dir,scale,lean,roll,twist,sway,seed){
      const frames=model(um.kind)?.frames,a=frames?.[key.from];if(!a)return;
      const p=towOf(a);if(!p)return;
      const q=key.mix>0&&frames[key.to]?towOf(frames[key.to])||p:p,m=q===p?0:key.mix;
      const size=p.size+(q.size-p.size)*m,big=Math.min(1,size/FULL);if(big<.3)return;
      // the trunk turns and leans as the pose shader has it (render-poses.js)
      const px=p.x+(q.x-p.x)*m,pz=p.z+(q.z-p.z)*m,c=Math.cos(twist),s=Math.sin(twist);
      seatAt(at,(px*c-pz*s+sway)*scale,(p.y+(q.y-p.y)*m)*scale,(pz*c+px*s)*scale,x,y,z,dir,lean,roll);
      const f=fires[used]||(fires[used]={});used++;
      f.x=at.x;f.y=at.y;f.z=at.z;f.big=big*scale;f.seed=seed%97;f.far=0;
    },
    draw(fx,cam,clock,dark,calm){
      const n=used,near=cam.dist<REACH;used=0;if(!n||!near)return;
      let list=fires;
      if(n>MOST){ // a whole line of archers: those in the middle of the view
        for(let i=0;i<n;i++)fires[i].far=Math.hypot(fires[i].x-cam.x,fires[i].z-cam.y);
        list=fires.slice(0,n).sort((a,b)=>a.far-b.far);
      }
      const spark=!calm&&clock-last>.09;if(spark)last=clock;
      for(let i=0;i<Math.min(n,MOST);i++){
        const f=list[i];if(!fx.near(f.x,f.z))continue;
        fx.nockFire(f.x,f.y,f.z,f.big,clock,f.seed,dark,calm);
        if(spark&&(i+Math.floor(clock*11))%5===0)fx.nockSpark(f.x,f.y,f.z);
      }
    },
    get count(){return used;}
  };
}
