// Height of the sand per tile and at tile corners, for what falls on it, shades it or carries sound over it. Dunes have
// rules and a shape of their own (dunes.js); this reads their table. Only recordings from before the dunes still use the
// chart's raw rises: there a flat pad lies beneath occupied plots, and water, rock and farm margins stay at datum.
import { MAP_W as W, MAP_H as H, TERRAIN } from './defs.js';
const stride=W+1;
export const MAX_RISE=2.1;
export const sandHeight=(map,i)=>map.dune?map.dune.h[i]/64:(map.rise?.[i]||0)*.14;
export function heightGrid(map){
  if(map.dune){
    const heights=new Float32Array(stride*(H+1)),h=map.dune.h,at=i=>map.occ[i]?0:h[i];
    for(let y=1;y<H;y++)for(let x=1;x<W;x++){
      const i=y*W+x;
      heights[y*stride+x]=(at(i)+at(i-1)+at(i-W)+at(i-W-1))/256;
    }
    return heights;
  }
  if(!map.rise)return null;
  const heights=new Float32Array(stride*(H+1));
  const free=new Uint8Array(W*H);
  for(let i=0;i<free.length;i++)free[i]=+(map.terrain[i]===TERRAIN.SAND && !map.occ[i]);
  for(let y=1;y<H;y++)for(let x=1;x<W;x++){
    const i=y*W+x,r=map.rise;
    if(free[i]&&free[i-1]&&free[i-W]&&free[i-W-1])
      heights[y*stride+x]=(r[i]+r[i-1]+r[i-W]+r[i-W-1])*MAX_RISE/60;
  }
  // Limit abrupt square steps on the edge of a freshly levelled plot.
  for(let i=stride+1;i<H*stride;i++)if(heights[i])
    heights[i]=Math.min(heights[i],.52+Math.min(heights[i-1],heights[i-stride]));
  for(let i=H*stride-1;i>=stride;i--)if(heights[i])
    heights[i]=Math.min(heights[i],.52+Math.min(heights[i+1],heights[i+stride]));
  return heights;
}
// Use exactly the diagonal split of PlaneGeometry, including the last tile.
export function elevation(grid,x,y){
  if(!grid||x<0||y<0||x>=W||y>=H)return 0;
  const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v,i=v*stride+u;
  const p=grid[i+1],q=grid[i+stride];
  return a+b<=1?grid[i]*(1-a-b)+p*a+q*b:grid[i+stride+1]*(a+b-1)+p*(1-b)+q*(1-a);
}
export function hitSurface(origin,dir,sample,top=MAX_RISE){
  const end=-origin.y/dir.y,begin=Math.max(0,(top+.02-origin.y)/dir.y);
  const gap=t=>origin.y+dir.y*t-sample(origin.x+dir.x*t,origin.z+dir.z*t);
  for(let t=begin;t<end;t+=.15){
    let high=Math.min(end,t+.15);
    if(gap(high)>0)continue;
    let low=t;
    for(let i=0;i<10;i++){
      const mid=(low+high)*.5;
      if(gap(mid)>0)low=mid;else high=mid;
    }
    return high;
  }
  return end;
}
