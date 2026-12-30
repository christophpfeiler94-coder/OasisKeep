// Standing on several floors. A place is asked for everything one can stand on there: the ground, a floor, a step of a stair, a wall-walk,
// a deck. Of these a man takes the highest his feet can reach, and only where all of him finds a hold: so he climbs a stair, stops at
// an open edge and never falls. Ladders are ways of their own (ride). Everything here is plain arithmetic, in tiles.
import { BODY, fromDoor, outward } from './house-walk.js';

export const SLAB=.06,STEP=.2,DROP=.25,HEAD=.46;  // how thick a floor is, how high he steps, how far he steps down, and what must be free above his feet
const inside=(r,x,z)=>x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/** A stair in the box x0,x1,z0,z1 that rises along way (quarter turns from +z), and the hole it needs in the floor above: { x0,x1,z0,z1,way,y0,y1, hole:[x0,x1,z0,z1] } */
export function stair(x0,x1,z0,z1,way,y0,y1,head=.62){
  const [ox,oz]=outward(way),len=ox?x1-x0:z1-z0,t=clamp((y1-SLAB-head-y0)/(y1-y0),0,.8)*len;
  const hole=ox>0?[x0+t,x1,z0,z1]:ox<0?[x0,x1-t,z0,z1]:oz>0?[x0,x1,z0+t,z1]:[x0,x1,z0,z1-t];
  return {x0,x1,z0,z1,way,y0,y1,hole};
}
/** How high the stair is under this place, or null beside it. */
export function stairHeight(s,x,z){
  if(!inside([s.x0,s.x1,s.z0,s.z1],x,z))return null;const [ox,oz]=outward(s.way),t=ox>0?(x-s.x0)/(s.x1-s.x0):ox<0?(s.x1-x)/(s.x1-s.x0):oz>0?(z-s.z0)/(s.z1-s.z0):(s.z1-z)/(s.z1-s.z0);
  return s.y0+(s.y1-s.y0)*Math.min(1,t*1.02+.03);
}
/** A ladder: he stands at x,z facing way and climbs from y0 to y1, then steps off forward. half: of its hatch. */
export const ladder=(x,z,way,y0,y1,half=.11)=>({x,z,way,y0,y1,half,off:half+BODY+.03,hole:[x-half,x+half,z-half,z+half]});
export const onFloor=(f,x,z)=>f.rects.some(r=>inside(r,x,z))&&!(f.holes||[]).some(r=>inside(r,x,z));

/** Everything to stand on at one place inside. walk: { room, floor, top, doors, boxes (x0,y0,z0,x1,y1,z1), up:{ floors:[{y,rects,holes}], stairs } } */
export function heights(walk,x,z,open=()=>1){
  const out=[],up=walk.up||{},r=walk.room,floors=up.floors||[];
  if(x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1)out.push({h:walk.floor});
  for(const f of floors)if(onFloor(f,x,z))out.push({h:f.y});
  for(const s of up.stairs||[]){const h=stairHeight(s,x,z);if(h!==null)out.push({h,stair:s});}
  walk.doors.forEach((d,i)=>{if(open(i)<=.55)return;const [u,v]=fromDoor(d,x,z);if(Math.abs(u)<=d.half&&v<=.2&&v>=-d.deep-.02)out.push({h:d.y,roof:v>-d.deep?d.roof:Infinity,door:true});});
  return out.filter(q=>{
    let roof=q.roof??walk.top??Infinity;
    for(const f of floors)if(f.y>q.h+.3&&onFloor(f,x,z))roof=Math.min(roof,f.y-SLAB);
    for(const s of up.stairs||[]){if(q.stair===s)continue;const h=stairHeight(s,x,z);if(h!==null&&h>q.h+STEP)roof=Math.min(roof,h-.05);}
    q.roof=roof;return roof-q.h>=HEAD&&!(walk.boxes||[]).some(b=>x>b[0]&&x<b[3]&&z>b[2]&&z<b[5]&&b[1]<q.h+HEAD&&b[4]>q.h+.055);
  });
}
/** May he stand at x,y? at(x,y) lists what is there: [{h,roof}]. feet: where they are, hop: how high he has jumped. Answers { h, roof } or null. */
export function stand(at,x,y,feet,hop=0,body=BODY){
  const pick=(px,py)=>{let best=null;for(const q of at(px,py))if(q.h<=feet+hop+STEP&&q.h>=feet-DROP&&(!best||q.h>best.h))best=q;return best;};
  const mid=pick(x,y);if(!mid)return null;let roof=mid.roof??Infinity;
  for(let k=0;k<8;k++){const a=k*Math.PI/4,q=pick(x+Math.cos(a)*body,y+Math.sin(a)*body);if(!q||Math.abs(q.h-mid.h)>STEP+.05)return null;roof=Math.min(roof,q.roof??Infinity);}
  return {h:mid.h,roof};
}

// ---------- ladders ----------
/** Is this ladder within his reach, from its foot or from its head? Answers { at: how far along it he takes hold, way: 1 up, -1 down, d: how far off he is } or null. */
export function reach(p,x,y,feet,arm=.34){
  const low=Math.abs(feet-p.h0)<.2,top=Math.abs(feet-p.h1)<.2;if(!low&&!top)return null;
  const from=low?0:Math.min(p.lean||0,p.off),to=low?.04:p.off,[wx,wy]=p.way,t=clamp((x-p.x)*wx+(y-p.y)*wy,from,to),d=Math.hypot(x-p.x-wx*t,y-p.y-wy*t);
  return d>arm?null:low?{at:.002,way:1,d}:{at:length(p)-.002,way:-1,d};
}
/** Does he take hold of this ladder? p: { x,y, way:[x,y], h0,h1, off, flat } in the open country. dx,dy: the way he pushes. Answers how far along it he is, or null. */
export function grasp(p,x,y,dx,dy,feet){
  const go=Math.hypot(dx,dy);if(go<1e-6)return null;const [wx,wy]=p.way,rx=x-p.x,ry=y-p.y,along=rx*wx+ry*wy,side=Math.abs(rx*wy-ry*wx),push=(dx*wx+dy*wy)/go;
  if(side>.13)return null;
  if(push>.45&&along>-.17&&along<.07&&Math.abs(feet-p.h0)<.17)return .002;
  if(push<-.45&&along>(p.flat?p.off-.07:.05)&&along<p.off+.09&&Math.abs(feet-p.h1)<.17)return length(p)-.002;
  return null;
}
export const length=p=>(p.flat?0:p.h1-p.h0)+p.off;
/** Where he is, s along the ladder. */
export function onLadder(p,s){
  const up=p.flat?0:p.h1-p.h0,on=Math.max(0,s-up);
  return {x:p.x+p.way[0]*on,y:p.y+p.way[1]*on,h:p.flat?p.h0+(p.h1-p.h0)*clamp(s/p.off,0,1):p.h0+clamp(s,0,up)};
}
