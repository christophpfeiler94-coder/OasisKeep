import { Bench,publish } from './meshcraft.mjs';
import { machineParts } from './engines.mjs';
const meshes={};
for(const [name,build] of Object.entries(machineParts)){
  for(let level=0;level<3;level++){
    const g=new Bench(level,17356);
    build(g);
    meshes[name+level]=g;
  }
}
await publish(meshes,'engines');
