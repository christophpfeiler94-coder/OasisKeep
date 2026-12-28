// The walls under a crown (crowns.js) are faced in its stone: earth, brick and sandstone of the building's own paint turn to honey travertine on the
// second level and to marble on the third, course by course as they were. Glaze, cloth, timber, fruit and leaves keep their colour.
// It hangs on the mesh (userData.facing: 1 as built, 2, 3, or on the way between), so one material serves all levels.
import { Fn, select, uniform, vec3, float, dot, max, min, mix, smoothstep, pow, clamp } from 'three/tsl';
import { civicNames } from './civic-names.js';
import { civicLayerAt } from './civic-materials.js';
import { fixedTable } from './fixed-table.js';

const facing = uniform(1).onObjectUpdate(({ object }) => object.userData.facing ?? 1);
const HONEY = vec3(1.2, .96, .69), MARBLE = vec3(1.09, .99, .83); // the mean of either stone at luminance 1

// Where a building is made of the shared layers it is known what every spot is: only masonry and plaster are faced, never boards, rock or soil.
const MASONRY = new Set('blocks limestone brick masonry masonry_light sandstone_light paving clay limewash stucco stucco_dark fieldstone hewn yard_wall yard_cope yard_floor lime_coat straw_clay pebble_court'.split(' '));
const walls = fixedTable(civicNames.map(n => +MASONRY.has(n)), 'float');

// The layers above those are a landmark's own bricks (ark-marble.js): walls as well.
export const layeredWall = () => select(civicLayerAt.lessThan(civicNames.length), walls.element(civicLayerAt.min(civicNames.length - 1)), float(1));
export const faced = (colour, wall = float(1)) => Fn(() => {
  const c = vec3(colour).toVar(), l = dot(c, vec3(.3, .59, .11)), top = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b));
  const chroma = top.sub(low).div(top.max(.02)), hue = c.g.sub(c.b).div(c.r.sub(c.b).max(.004)); // 0 red, 1 yellow
  const earth = smoothstep(.0, .07, hue).mul(smoothstep(1.12, .98, hue)).mul(smoothstep(-.004, .012, c.r.sub(c.b)));
  const mask = max(earth, smoothstep(.16, .06, chroma)).mul(smoothstep(.93, .80, chroma)).mul(smoothstep(.035, .11, l)).mul(wall);
  const two = clamp(facing.sub(1), 0, 1), three = clamp(facing.sub(2), 0, 1);
  const stone = mix(HONEY.mul(.44), MARBLE.mul(.60), three).mul(pow(l.div(.30).max(.001), float(.72))).min(.86);
  return mix(c, stone, mask.mul(two).mul(.92));
})();
