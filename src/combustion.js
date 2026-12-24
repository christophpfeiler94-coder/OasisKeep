import { HEARTH, hearthOf, forging } from './hearth-place.js';
// A 3D flipbook of temperature and soot. Six frames fit along the y
// axis and eight along z so trilinear lookups can stay inside each brick.
export const WIDTH=40, HEIGHT=72, ROW=6, FRAMES=48, FPS=25;
export const VOLUME=[WIDTH,HEIGHT*ROW,WIDTH*(FRAMES/ROW)];
export const BYTES=VOLUME.reduce((n,k)=>n*k,2);
export function offset(x,y,z,f){
  return 2*(x+WIDTH*(y+HEIGHT*(f%ROW+ROW*(z+WIDTH*Math.floor(f/ROW)))));
}
export async function decodePlume(bytes){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const packed=new Uint8Array(await new Response(stream).arrayBuffer());
  if(packed.length!==BYTES)throw Error('Incorrect size of the flame volume.');
  return packed;
}

export const CAPACITY=20;
export function plumeBudget(profile,height){
  // Bound fill cost at photo resolution. Low mode keeps existing cheap
  // flame cards. High and Ultra use the same volume with smaller steps.
  const dense=height>1600;
  switch(profile){
    case 'Low':return null;
    case 'Medium':return {sources:4,slices:12,min:35};
    case 'Cinematic':return {sources:CAPACITY,slices:40,min:14};
    case 'Ultra':return {sources:14,slices:32,min:18};
    default:return {sources:8,slices:dense?22:24,min:23};
  }
}
export function plumeSources(s,heights,ground,project,limit){
  const list=[];
  function source(id,x,y,z,width,smoke,amount,seed=0,building=null,slot=0,reach=0) {
    if(amount<=0)return;
    const screen=project(x,y,z,width);
    if(!screen)return;
    list.push({id,x,y,z,width,smoke,amount:Math.min(1,amount),seed,building,slot,reach,depth:screen.depth,pixels:screen.pixels});
  }
  if(s.campfire){
    const x=s.campfire.x+.5,z=s.campfire.y+.5;
    source('camp',x,ground(x,z)+.051,z,.72,.24,1);
  }
  for(const b of s.buildings.values()){
    const x=b.x+b.w/2,z=b.y+b.h/2;
    if(b.lit&&b.lit<=s.time)source(b.id,x,.022,z,1.33,.68,1,b.id);
    if(b.type==='blacksmith'&&!b.fire&&forging(s,b)){
      const h=hearthOf(b);
      source(b.id+'/forge',h.x,h.y,h.z,HEARTH.width,.10,.62,b.id*.7,null,0,HEARTH.reach); // small, but it lights the whole yard
    }
    if(!b.fire)continue;
    const h=heights[b.type]||1;
    const size=Math.min(2.3,.89+b.w*.33);
    const f=b.fire.left;
    const stage=Math.max(0,Math.min(1,f*.75));
    const a=2.4*b.id;
    source(b.id,x+.12*b.w*Math.cos(a),h*.63,z+.12*b.h*Math.sin(a),size,1.31,stage,b.id,b);
    if(b.w>1)source(b.id,x-.27*b.w*Math.cos(a),h*.38,z-.27*b.h*Math.sin(a),size*.87,.91,stage,b.id+.25,b,1);
  }
  for(const pool of s.mil?.oil||[]){
    source(pool,pool.x,ground(pool.x,pool.y)+.015,pool.y,1.72,.72,(pool.end-s.time)*2,pool.x+pool.y*7);
  }
  if(list.length>limit){
    const priority=p=>p.pixels*(p.id==='camp'?2.26:1);
    list.sort((a,b)=>priority(b)-priority(a));list.length=limit;
  }
  return list.sort((a,b)=>b.depth-a.depth);
}

// A fire takes hold and dies down over a moment, also when it is doused, when the world changes under it or when it only
// just wins or loses its place in the budget. Remembers what is burning by source; `lead` in, `tail` out, in seconds.
export function embers(lead=1.1,tail=.8){
  const known=new Map();
  let world=null,last=0;
  return function kindle(list,s,t,project){
    const fresh=world!==s;
    if(fresh){known.clear();world=s;}
    const dt=Math.max(0,Math.min(.25,t-last));last=t;
    for(const k of known.values())k.live=false;
    for(const p of list){
      const key=p.slot?p.id+'/'+p.slot:p.id;
      let k=known.get(key);
      if(!k){k={level:fresh||p.id==='camp'?1:.12};known.set(key,k);}
      k.live=true;k.level=Math.min(1,k.level+dt/lead);
      k.x=p.x;k.y=p.y;k.z=p.z;k.width=p.width;k.smoke=p.smoke;k.seed=p.seed;k.id=p.id;k.slot=p.slot;k.amount=p.amount;k.reach=p.reach;
      p.amount*=k.level;p.shown=k;
    }
    let ghosts=false;
    for(const [key,k] of known){
      if(k.live)continue;
      k.level-=dt/tail;
      const screen=k.level>0&&k.amount>.05&&list.length<CAPACITY&&project(k.x,k.y,k.z,k.width);
      if(k.level<=0||!screen){known.delete(key);continue;}
      list.push({id:k.id,x:k.x,y:k.y,z:k.z,width:k.width,smoke:k.smoke,amount:k.amount*k.level,seed:k.seed,
        building:null,slot:k.slot,reach:k.reach,depth:screen.depth,pixels:screen.pixels});
      ghosts=true;
    }
    return ghosts?list.sort((a,b)=>b.depth-a.depth):list;
  };
}
