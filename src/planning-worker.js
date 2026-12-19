import { solveBatch } from './planning.js';

let world;
self.onmessage=({data})=>{
  if(data.world)world=data.world;
  const result=solveBatch(world,data);
  self.postMessage(result,result.maps.map(([,map])=>map.buffer));
};
