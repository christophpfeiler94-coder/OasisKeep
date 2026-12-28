// A table of numbers in a shader that never changes, such as which stone each building wears. By default the engine sends such a
// table to the graphics card again for every object it draws, in every pass: about a thousand times a frame in a city. In a group
// of its own that has no beat it goes there once per shader.
import { uniformArray, sharedUniformGroup } from 'three/tsl';

const fixed=sharedUniformGroup('fixed',2);
export const fixedTable=(rows,type)=>uniformArray(rows,type).setGroup(fixed);
