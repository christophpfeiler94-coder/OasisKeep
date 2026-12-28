import { publish } from './meshcraft.mjs';
import { Mill } from './mill.mjs';
import { siegeGear } from './arsenal-siege.mjs';
const meshes={};
for(const [name,build] of Object.entries(siegeGear))for(let level=0;level<3;level++){const g=new Mill(level,24071);build(g);meshes[name+level]=g;}
await publish(meshes,'siege-gear');
