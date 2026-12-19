// A sand rise is cosmetic, like the wind-blown dunes. Grade a flat pad
// beneath occupied plots and keep water, rock and farm margins at datum.
import { MAP_W as W, MAP_H as H, TERRAIN } from './defs.js';
const stride=W+1;
export const MAX_RISE=2.1;
export function heightGrid(map){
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
export function hitSurface(origin,dir,sample){
  const end=-origin.y/dir.y,begin=Math.max(0,(MAX_RISE+.02-origin.y)/dir.y);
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
