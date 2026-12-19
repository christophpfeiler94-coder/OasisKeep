import { publish } from './meshcraft.mjs';
import { crossing,felled,palisade } from './crossing.mjs';
const workshop={};
for(const level of [0,1,2]){
  workshop['bridge'+level]=crossing(level);
  workshop['palmstump'+level]=felled(level,false);
  workshop['palmlog'+level]=felled(level,true);
  workshop['palCore'+level]=palisade(level,false);
  workshop['palArm'+level]=palisade(level,true);
}
await publish(workshop,'workshop');
