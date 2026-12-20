import { Bench,publish } from './meshcraft.mjs';
import { madrasa } from './madrasa.mjs';
import { precincts } from '../src/precincts.js';
import { bazaar } from './bazaar.mjs';
import { goatfarm } from './dairy.mjs';
const builders={madrasa,bazaar,goatfarm};
const types=process.argv.length>2?process.argv.slice(2):Object.keys(builders);
for(const type of types){
  if(!Object.hasOwn(precincts,type)||!Object.hasOwn(builders,type))throw Error('Missing design '+type);
  const elements={};
  for(let i=0;i<3;i++){
    const g=new Bench(i,466);
    builders[type](g,elements);
    elements[type+i]=g;
  }
  await publish(elements,type);
}
