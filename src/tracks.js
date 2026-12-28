// A bounded queue of contacts in world space. Keep the local texture
// stable as the camera moves. Rasterise only the visible patch at 48
// samples per tile, enough to resolve the heel and toe at close zoom.
import { TERRAIN, MAP_W } from './defs.js';
import { surface } from './acoustics.js';
import { weatherFx } from './fxprefs.js';

export const TRACK_SCALE=48, TRACK_RES=512;
const HALF=TRACK_RES/(2*TRACK_SCALE),CAP=1536;
const material={sand:.79,snow:1,mud:1,grass:.45};
const clamp=x=>Math.max(0,Math.min(1,x));

export function makeTracks(){
  const ring=Array.from({length:CAP},()=>({})),dirty=new Uint32Array(TRACK_RES*TRACK_RES);
  let head=0,count=0,stamped=0,real=0,pending=false,next=0;
  let left=NaN,top=NaN,enabled=false;
  function push(x,y,cs,sn,shape,weight,time){
    const t=ring[head];
    t.x=x;t.y=y;t.c=cs;t.s=sn;t.shape=shape;t.weight=weight;t.at=time;
    head=(head+1)%CAP;count=Math.min(count+1,CAP);pending=true;
  }
  function rut(x,y,cs,sn,ground){
    const w=material[ground];
    if(enabled&&w)push(x,y,cs,sn,3,w,real);
  }
  function belly(s,x,y,dir){
    const w=enabled&&s.map.terrain[Math.floor(y)*MAP_W+Math.floor(x)]!==TERRAIN.WATER&&material[surface(s,x,y,weatherFx())];
    if(w)push(x,y,Math.cos(dir),Math.sin(dir),4,w,real);
  }
  function contact(s,x,y,dir,foot,kind){
    if(!enabled)return;
    const i=Math.floor(y)*MAP_W+Math.floor(x);
    if(s.map.terrain[i]===TERRAIN.WATER)return;
    const ground=surface(s,x,y,weatherFx()),w=material[ground];
    if(!w)return;
    const cs=Math.cos(dir),sn=Math.sin(dir);
    if(kind==='hoof'||kind==='elephant'){
      const side=(foot?-1:1)*(kind==='hoof'?.135:.185),shape=kind==='hoof'?1:2;
      for(const gap of [-.237,.237])
        push(x-sn*side+cs*gap,y+cs*side+sn*gap,cs,sn,shape,w,real);
    }else{
      const side=foot?-.069:.069;
      push(x-sn*side+cs*.065,y+cs*side+sn*.065,cs,sn,0,w,real);
    }
  }
  function stamp(data,t,age){
    const x=(t.x-left)*TRACK_SCALE,y=(t.y-top)*TRACK_SCALE;
    if(x<-21||y<-21||x>TRACK_RES+21||y>TRACK_RES+21)return;
    const power=clamp(1-age/16)*t.weight;
    if(power<.013)return;
    const r=[6,5,7,9,21][t.shape];
    for(let j=Math.max(0,Math.floor(y)-r);j<Math.min(TRACK_RES,y+r);j++){
      for(let i=Math.max(0,Math.floor(x)-r);i<Math.min(TRACK_RES,x+r);i++){
        const a=(i+.5-x)/TRACK_SCALE,b=(j+.5-y)/TRACK_SCALE;
        const u=t.c*a+t.s*b,v=t.c*b-t.s*a;
        let d;
        switch(t.shape){
          case 0: // heel, narrow instep and round toe
            d=Math.min(((u-.035)/.06)**2+(v/.04)**2,((u+.046)/.032)**2+(v/.033)**2);break;
          case 1: // open horseshoe
            d=(u/.066)**2+(v/.056)**2;
            if(u<0&&Math.abs(v)<.021)d=Math.max(1.7,d);break;
          case 2:d=(u/.114)**2+(v/.102)**2;break;
          case 4:d=(Math.max(0,Math.abs(u)-.10)/.07)**2+(v/.24)**4;break; // the belly of a Ramlak: a flat trough with steep sides
          default:d=(Math.max(0,Math.abs(u)-.103)/.037)**2+(v/.046)**2;
        }
        if(d>2.42)continue;
        const k=(j*TRACK_RES+i)*4+2;
        const depth=Math.round(255*power*clamp((1.38-d)*1.32));
        const rim=Math.round(255*power*clamp(1-Math.abs(1.45-d)*1.47));
        if(!depth&&!rim)continue;
        if(!data[k]&&!data[k+1])dirty[stamped++]=k;
        data[k]=Math.max(data[k],depth);data[k+1]=Math.max(data[k+1],rim);
      }
    }
  }
  function clean(data){
    for(let i=0;i<stamped;i++){const k=dirty[i];data[k]=data[k+1]=0;}
    stamped=0;
  }
  function reset(data){
    clean(data);head=count=real=next=0;left=top=NaN;pending=enabled=false;
  }
  function update(data,s,cam,dt,limited){
    const wet=weatherFx()&&s.rainUntil>s.time;
    const windy=weatherFx()&&s.storm>s.time;
    const snow=weatherFx()&&s.snowUntil>s.time;
    real+=dt*(windy?7:wet?3.4:snow?1.7:1);
    while(count&&real-ring[(head-count+CAP)%CAP].at>=16)count--;
    const was=enabled;
    enabled=!limited&&cam.dist<24;
    if(!enabled){
      if(!was||!stamped)return false;
      clean(data);return true;
    }
    const relocate=!was||Math.abs(cam.x-left-HALF)>1.25||Math.abs(cam.y-top-HALF)>1.25;
    if(!relocate&&(!count&&!stamped||real<next&&!pending))return false;
    if(!relocate&&pending&&real<next-.14)return false;
    if(relocate){left=Math.round(cam.x)-HALF;top=Math.round(cam.y)-HALF;}
    next=real+.23;pending=false;
    const wasMarked=stamped>0;
    clean(data);
    for(let i=0;i<count;i++){
      const mark=ring[(head-i-1+CAP)%CAP];stamp(data,mark,real-mark.at);
    }
    return !!stamped||wasMarked;
  }
  return {belly,contact,rut,reset,update,get left(){return left;},get top(){return top;},
    get size(){return count;},get marks(){return stamped;}};
}
