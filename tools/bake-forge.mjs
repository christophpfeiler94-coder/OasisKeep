import { Bench,publish } from './meshcraft.mjs';
import { weapons } from './forge.mjs';
const meshes={};
for(const [id,build] of Object.entries(weapons)){
  const g=new Bench(['tray','basket'].includes(id)?1:0,1759);
  build(g);
  meshes[id]=g;
}
await publish(meshes,'forge');
