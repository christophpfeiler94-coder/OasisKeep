// The bucket of a man who runs to a fire (bucket-chain.js): in his right hand on the way, before him in both hands as he throws.
// It hangs from the hand of the pose he is drawn in, so it swings with his arm, and it stays upright.
import * as T from 'three';
import { incline } from './render-poses.js';
import { FIRE } from './realm.js';

export const PAIL={size:1.35,handle:.147,waist:.055,brim:.082};  // how much larger than life, and heights in its own mesh
const WATER=[.30,.42,.44],DARK=[.075,.05,.03];
const LEAVES=2.6;                                                 // the frame of the throw in which the water leaves the bucket
// where he is in the five frames of the throw, t seconds after he began it: the water flies when the simulation says so
export const heaveAt=t=>t<FIRE.swing?Math.max(0,t)/FIRE.swing*LEAVES:Math.min(4,LEAVES+(t-FIRE.swing)/.4*(4-LEAVES));
const TILT=[0,.45,-.3,-1.35,-1.5];                                // the mouth towards him, then away, over the fire
export const tiltAt=at=>{const i=Math.min(3,Math.floor(at));return TILT[i]+(TILT[i+1]-TILT[i])*(at-i);};
// The palms of frame a blended into those of b, in the body's own frame: x ahead, y up, z to his right.
export function palmOf(palms,key,side,out){
  const a=(palms[key.from]||palms.idle)[side],b=key.mix>0?(palms[key.to]||palms.idle)[side]:a,m=key.mix||0;
  return out.set(a[0]+(b[0]-a[0])*m,a[1]+(b[1]-a[1])*m,a[2]+(b[2]-a[2])*m);
}
export function pails(scene,Inst){
  const R=new T.Vector3(),L=new T.Vector3();
  const lid=new T.CircleGeometry(.0535,12).rotateX(-Math.PI/2).translate(0,PAIL.brim,0);
  const water=new Inst(scene,lid,new T.MeshStandardMaterial({roughness:.12,metalness:0}),16,{color:true});
  let wood=null;
  return {
    // geo: the bucket of the peasants' tools, mat: what they are drawn with
    fit(geo,mat){if(!wood&&geo){geo.computeBoundingSphere();wood=new Inst(scene,geo,mat,16,{cast:true,receive:true});}},
    get ready(){return !!wood;},
    begin(){wood?.begin();water.begin();},
    // k: his size, height: that of his body; tossing: where he is in the throw, or -1
    put(palms,key,x,y,z,dir,k,height,full,tossing){
      if(!wood||!palms)return;
      const s=k*height*PAIL.size,c=Math.cos(dir),n=Math.sin(dir);
      palmOf(palms,key,'R',R);
      let tilt=0,drop=PAIL.handle*s;
      if(tossing>=0){R.add(palmOf(palms,key,'L',L)).multiplyScalar(.5);tilt=tiltAt(tossing);drop=PAIL.waist*s;}
      // it turns about the hands, not about its foot
      const ahead=R.x*k+drop*Math.sin(tilt),side=R.z*k,px=x+ahead*c-side*n,pz=z+ahead*n+side*c,py=y+R.y*k-drop*Math.cos(tilt);
      for(const I of [wood,water]){const i=I.next();I.put(i,px,py,pz,-dir,s,s,s);if(tilt)incline(I.M,i,tilt,0);if(I===water)I.color(i,...full?WATER:DARK);}
    },
    end(){wood?.end();water.end();},
  };
}
