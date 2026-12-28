import { Bench,publish } from './meshcraft.mjs';
import { arsenal } from './arsenal.mjs';
const meshes={};
for(const [id,build] of Object.entries(arsenal)){const g=new Bench(0,1759);build(g);meshes[id]=g;}
await publish(meshes,'arsenal');
