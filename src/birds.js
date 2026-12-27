// The birds in the air (tools/living/birds.py): rock doves that wheel over the town in one flock, beating their wings in bursts and
// gliding between them on raised wings, and a pair of steppe eagles that circle high above the keep and hardly ever beat theirs.
import { tileHash } from './core.js';

const TAU=Math.PI*2;
// beats a second; how many in one burst; the seconds from one burst to the next; how far they lean into a turn
const WAYS={
  dove:{rate:4.6,burst:11,every:3.7,lean:.21},
  eagle:{rate:1.35,burst:3,every:15,lean:.52},
};
// each dove's place in the flock: behind the first (in radians of the round), outwards, upwards; and its coat
export const flock=[[0,0,0,0],[.13,.42,.10,0],[.17,-.38,-.09,1],[.29,.05,.20,0],[.33,.72,-.05,0],[.41,-.55,.13,0],[.50,.24,-.14,1]];
export const pair=[{phase:0,up:0,size:1},{phase:2.7,up:.9,size:.9}];

function dovePlace(p,i,t){
  const [back,out,up]=flock[i],a=t*.74-back,r=out+.12*Math.sin(t*1.1+i*2.3);
  p.x=(4.6+r+.5*Math.sin(a*.37))*Math.cos(a);p.z=(3.8+r+.5*Math.cos(a*.29))*Math.sin(a);
  p.y=5.2+.42*Math.sin(a*1.31)+up+.07*Math.sin(t*1.7+i*1.9);
}
function eaglePlace(p,i,t){
  const {phase,up}=pair[i],a=t*.36+phase,r=5.6+.9*Math.sin(t*.053+phase);
  p.x=4*Math.cos(t*.029+phase)+r*Math.cos(a);p.z=4*Math.sin(t*.037+phase)+r*Math.sin(a);
  p.y=8.3+up+.5*Math.sin(t*.11+phase);
}
const at={x:0,y:0,z:0},was={x:0,y:0,z:0},next={x:0,y:0,z:0},H=.04;
// Bird i of its kind at time t. out: place about the middle of its round, heading, climb and lean; key: its pose.
export function flyAt(out,key,kind,i,t){
  const place=kind==='dove'?dovePlace:eaglePlace,{rate,burst,every,lean}=WAYS[kind];
  place(was,i,t-H);place(at,i,t);place(next,i,t+H);
  const x0=at.x-was.x,z0=at.z-was.z,x1=next.x-at.x,z1=next.z-at.z,run=Math.hypot(x1,z1);
  out.dx=at.x;out.dz=at.z;out.y=at.y;
  out.dir=Math.atan2(z0+z1,x0+x1);
  out.climb=Math.atan2(next.y-was.y,Math.hypot(x0+x1,z0+z1));
  const turn=Math.atan2(x0*z1-z0*x1,x0*x1+z0*z1)/H;
  out.roll=Math.atan(turn*run/H*lean);
  // every burst begins and ends in the glide, so the wings never jump
  const T=every*(1+.17*tileHash(i,61)),s=(t/T+tileHash(i,67))%1*T,f=s*rate*8,all=burst*8;
  if(f<all){
    const k=Math.floor(f);
    key.from=k?'flap'+k%8:'glide0';key.to=k===all-1?'glide0':'flap'+(k+1)%8;key.mix=f-k;
  }else{
    const u=(s-all/rate/8)/(T-all/rate/8);
    key.from='glide0';key.to='glide1';key.mix=Math.sin(Math.PI*u)**2*(.75+.25*Math.sin(TAU*u*2));
  }
  return out;
}
