import { bounceBake } from './bounce.js';
self.onmessage=({data:{type,position,normal,index,extra}})=>{
  const light=bounceBake(position,normal,index,extra);
  self.postMessage({type,light},light.map(a=>a.buffer));
};
