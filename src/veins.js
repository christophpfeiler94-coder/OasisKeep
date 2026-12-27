// Iron lies in outcrops of its own, a few tiles from the stone field it was found in. The map makers first choose the seams inside the
// rock (placeOre in maps.js, the deposits of frontier.js); partVeins then turns each seam back into plain stone and lets the iron break
// the surface on the nearest open sand its miners could have walked to. Only for battles from state.roster 11 on: older saves and
// recordings keep iron and stone together. All of it is whole numbers, so every player's machine finds the same places.
import { MAP_W as W, MAP_H as H, TERRAIN as T } from './defs.js';

export const VEIN={size:3,rock:3,water:2,road:3,apart:7,reach:34,home:18};
// tiles: across, clear of stone, of water, of a road and of the next vein; how far to look; a lord's own iron stays this near his keep
const inside=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
// Squared distance from a point to the pieces of a line of points.
function offRoad(x,y,[[ax,ay],[bx,by]]){
  const dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L)):0,u=x-ax-dx*t,v=y-ay-dy*t;return u*u+v*v;
}
// terrain, ore: the map, changed in place. seams: lists of tiles. slots: the keeps, whose ground stays clear. -> how many found a place
export function partVeins({terrain,ore,seams,slots,roads=[]}){
  const lines=roads.flatMap(r=>r.slice(1).map((p,i)=>[r[i],p])),placed=[],open=i=>terrain[i]!==T.WATER&&terrain[i]!==T.ROCK;
  const near=(x,y,n,d,k)=>{for(let b=y-d;b<y+n+d;b++)for(let a=x-d;a<x+n+d;a++)if(inside(a,b)&&terrain[b*W+a]===k)return true;return false;};
  const fits=(x,y,n,easy,home)=>{
    if(x<3||y<3||x+n>W-3||y+n>H-3)return false;
    if(home&&(x<home[0]-VEIN.home||y<home[1]-VEIN.home||x+n>home[0]+VEIN.home||y+n>home[1]+VEIN.home))return false;
    for(let b=y;b<y+n;b++)for(let a=x;a<x+n;a++){const i=b*W+a,t=terrain[i];if(t!==T.SAND&&!(easy&&t===T.PALM))return false;}
    if(near(x,y,n,VEIN.rock-easy,T.ROCK)||near(x,y,n,VEIN.water,T.WATER))return false;       // two free tiles all round it at the least, so it never closes a way
    if(slots.some(([kx,ky])=>x+n>kx-9&&x<kx+12&&y+n>ky-8&&y<ky+12))return false;               // the castle's own ground
    const cx=x+n/2,cy=y+n/2;
    if(placed.some(([a,b])=>Math.max(Math.abs(a-cx),Math.abs(b-cy))<VEIN.apart))return false;
    return !lines.some(l=>offRoad(cx,cy,l)<VEIN.road*VEIN.road);
  };
  for(const seam of seams)for(const i of seam)ore[i]=0;
  for(const seam of seams){
    // From the open ground beside the seam outwards, a step at a time.
    const far=new Int16Array(W*H).fill(-1),queue=[];
    const step=(x,y,d)=>{if(!inside(x,y))return;const i=y*W+x;if(far[i]<0&&open(i)){far[i]=d;queue.push(i);}};
    for(const i of seam)for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)step(i%W+a,(i/W|0)+b,0);
    for(let k=0;k<queue.length;k++){const i=queue[k],x=i%W,y=i/W|0,d=far[i]+1;if(d>VEIN.reach)break;step(x+1,y,d);step(x-1,y,d);step(x,y+1,d);step(x,y-1,d);}
    let at=null;
    const home=slots.find(([x,y])=>seam.every(i=>Math.abs(i%W-x)<=VEIN.home&&Math.abs((i/W|0)-y)<=VEIN.home)),ways=[[VEIN.size,0],[VEIN.size,1],[2,1]];
    for(const [n,easy,own] of home?[...ways.map(w=>[...w,home]),...ways]:ways){
      const r=n>>1;for(const i of queue){const x=i%W-r,y=(i/W|0)-r;if(fits(x,y,n,easy,own)){at=[x,y,n];break;}}
      if(at)break;
    }
    if(!at){for(const i of seam)ore[i]=1;continue;}                                              // no room anywhere near: it stays in the rock
    const [x,y,n]=at;placed.push([x+n/2,y+n/2]);
    for(let b=y;b<y+n;b++)for(let a=x;a<x+n;a++){terrain[b*W+a]=T.ROCK;ore[b*W+a]=1;}
  }
  return placed.length;
}
