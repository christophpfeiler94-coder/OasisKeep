import { homeModel } from './homes.js';
import { MAP_W as W, MAP_H as H } from './defs.js';
import { heightGrid, elevation } from './elevation.js';

// Analytic accumulation, including the thaw, can be sampled at arbitrary
// replay and photo-mode times without a second weather simulation.
const sat=x=>Math.max(0,Math.min(1,x));
export function snowAt(s,show=true){
  const now=s.time,start=s.snowStart,stop=s.snowUntil;
  if(!show||!Number.isFinite(start)||!(stop>start)||now<start)return {sky:0,depth:0};
  const rain=s.rainUntil>stop?Math.min(Math.max(0,now-stop),24):0;
  const flakes=sat((stop-now)/6);
  const thaw=sat(1-(Math.max(now-stop,0)+rain*2.7)/79);
  const settled=sat((Math.min(stop,now)-start)/22);
  return {sky:flakes,depth:thaw*settled};
}

// 1/32 tile per step, enough for the tallest minaret. The particle shader
// samples this height field at the horizontal position of a falling drop.
export function precipitationMap(data,s,heights){
  const grid=heightGrid(s.map);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x,b=s.buildings.get(s.map.occ[i]);
    let h=elevation(grid,x+.5,y+.5);
    if(b)h=Math.max(h,(heights[b.ark?'ark':homeModel(b)]||0)*.81);
    data[i]=Math.round(32*Math.min(255/32,h));
  }
  return data;
}
