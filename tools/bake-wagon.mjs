import { publish } from './meshcraft.mjs';
import { Mill } from './mill.mjs';
import { wagonParts } from './wagon.mjs';
const meshes={};
for(const [name,build] of Object.entries(wagonParts))for(let level=0;level<3;level++){
  const g=new Mill(level,20771);build(g);meshes[name+level]=g;
}
await publish(meshes,'wagon');
