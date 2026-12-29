// The ear follows the focus of the map camera. A listener at the real
// camera would be dozens of tiles up and couldn't hear the town below.
import { homeModel } from './homes.js';
import { sandHeight } from './elevation.js';
import { BUILDING_H, keepModel } from './dimensions.js';
import { TERRAIN, MAP_W as W, MAP_H as H, GATES } from './defs.js';
import { snowAt } from './snow.js';
import { moisture } from './fxprefs.js';

const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi));
const tile=(x,y)=>x<0||x>=W||y<0||y>=H?-1:(y|0)*W+(x|0);
const open={road:1,stairs:1,canal:1,aqueduct:1,stockpile:1,killingpit:1,garden:1,woodcutter:1,pitch:1,
  datefarm:1,wheatfarm:1,teafarm:1,saltpan:1,goatfarm:1,camelyard:1,well:1};
const paved={stairs:1,watchtower:1,tower:1,bastion:1,keep:1,wall:1,road:1,...GATES};
export const MIXES=['Speakers','Headphones','Simple'];
export function surface(s,x,y,weather=true){
  const i=tile(x,y),b=s.buildings.get(s.map.occ[i]);
  if(b?.bridge||b?.paved)return 'stone';
  if(s.map.terrain[i]===TERRAIN.WATER || (b?.type==='canal'&&b.dug>=1))return 'water';
  if(b?.type==='palisade')return 'wood';
  if(snowAt(s,weather).depth>.21&&!paved[b?.type])return 'snow';
  if(paved[b?.type]||s.map.terrain[i]===TERRAIN.ROCK)return 'stone';
  if(moisture(s.time,s.rainUntil,weather)>.51)return 'mud';
  return s.map.terrain[i]===TERRAIN.FERTILE||s.map.terrain[i]===TERRAIN.PALM?'grass':'sand';
}

function roof(b){
  if(!b||open[b.type])return 0;
  return BUILDING_H[b.ark?'ark':b.type==='keep'?keepModel(b):homeModel(b)]||1.2;
}
export function obstruction(s,c,x,y,h=.44){
  const dx=x-c.x,dy=y-c.y,n=Math.min(128,Math.ceil(Math.hypot(dx,dy)*2.5));
  const map=s.map,a=tile(c.x,c.y),z=tile(x,y),house=map.occ[a],source=map.occ[z];
  // Ignore the buildings holding the sound source and the listener.
  // Distinct intervening structures each muffle the direct path once.
  const ear=.62+Math.min(.88,c.dist*.029)+sandHeight(map,a);
  let previous=a,id=0,energy=1;
  for(let i=1;i<n;i++){
    const t=i/n,k=tile(c.x+dx*t,c.y+dy*t);
    if(k<0||k===previous)continue;
    previous=k;
    const block=map.occ[k],level=ear+(h-ear)*t;
    if(!block){
      if(sandHeight(map,k)>level+.14)energy=Math.min(energy,.45);
      continue;
    }
    if(block===house||block===source||block===id)continue;
    id=block;
    const b=s.buildings.get(block),above=roof(b)-level;
    if(above>-.22)energy*=1-clamp(.19+above*.52,0,.68)*(GATES[b.type]?.24:1);
    if(energy<.11)break;
  }
  return 1-energy;
}
export function localPoint(cam,x,y,h=.44){
  const dx=x-cam.x,dy=y-cam.y,cs=Math.cos(cam.yaw),sn=Math.sin(cam.yaw);
  return [dx*cs-dy*sn,h-.66,dx*sn+dy*cs-1.6];
}
export function soundPath(s,cam,x,y,h,mode,room,range=1){
  const d=Math.hypot(x-cam.x,y-cam.y),radius=(10+.75*cam.dist)*range;
  if(!(d<radius))return null;
  const advanced=mode!=='Simple',loss=advanced?obstruction(s,cam,x,y,h):0;
  const [side,up,back]=localPoint(cam,x,y,h);
  const gain=(1-d/radius)**1.3*Math.min(1,26/(cam.dist+4))*(1-loss*.67);
  const pan=clamp(side/(advanced?Math.max(4,d+1.5):radius),-.86,.86);
  return {gain,pan,mode,room:advanced?room:0,loss,cutoff:18000*Math.exp(-loss*3.35-d*.016),
    position:[side,up,back]};
}
// Radial speed in tiles per second, positive on approach. One tile is
// about three metres. Limit the shift for fast-forwarded battle replays.
export function doppler(closing){return 343/(343-clamp(closing*3,-62,62));}

export function approach(cam,x,y,z,vx,vy,vz){
  const dx=cam.x-x,dy=.66-y,dz=cam.y-z;
  return (dx*vx+dy*vy+dz*vz)/Math.max(.15,Math.hypot(dx,dy,dz));
}

// Horizontal and vertical first-order Ambisonics, ACN ordering and SN3D
// normalisation. Each layer stores the weighted directions of nearby tiles.
// World forward is -Z and left is -X. Sum before rotating the sound field.
function add(a,dx,dz,h,weight){
  const v=weight/Math.max(.001,Math.hypot(dx,dz,h));
  a[0]+=weight;a[1]-=dx*v;a[2]+=h*v;a[3]-=dz*v;
}
export function decode(yaw,pitch){
  const c=Math.cos(yaw),s=Math.sin(yaw),p=Math.cos(pitch),v=Math.sin(pitch);
  return [1,-1].map(k=>[.66,.25*s*p+k*.48*c,-.25*v,.25*c*p-k*.48*s]);
}
export function surroundings(s,c){
  const water=[0,0,0,0],leaves=[0,0,0,0],street=[0,0,0,0];
  const cx=Math.floor(c.x),cy=Math.floor(c.y);
  let density=0;
  for(let y=Math.max(0,cy-8);y<=Math.min(H-1,cy+8);y++)
    for(let x=Math.max(0,cx-8);x<=Math.min(W-1,cx+8);x++){
      const dx=x+.5-c.x,dz=y+.5-c.y,d=dx*dx+dz*dz;
      if(d>=72)continue;
      const i=y*W+x,t=s.map.terrain[i],b=s.buildings.get(s.map.occ[i]);
      const w=(1-d/72)/(1+d*.35);
      if(t===TERRAIN.WATER||b?.type==='reservoir'||(b?.type==='canal'&&b.dug>=1))
        add(water,dx,dz,-.62,w);
      if(t===TERRAIN.PALM||b?.type==='datefarm'||b?.type==='garden')
        add(leaves,dx,dz,1.3,w);
      if(!b)continue;
      const height=roof(b);
      if(height>.6)density+=w*Math.min(1,height/1.35);
      if(b.type==='market'||b.type==='bazaar'||b.type==='chaikhana'||b.type==='bathhouse')
        add(street,dx,dz,.04,w);
    }
  for(const field of [water,leaves,street]){
    const gain=Math.min(1,14/(3+c.dist))/Math.max(4,field[0]);
    for(let i=0;i<4;i++)field[i]*=gain;
  }
  return {room:clamp((density-.65)/9),water,leaves,street};
}
