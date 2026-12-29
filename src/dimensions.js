// Which model a keep wears: the first, the travertine one of its second level once it has its 5x5 plot (keep-plot.js), the Ark Citadel.
export const keepModel = b => b.ark ? 'arkkeep' : b.stage > 1 && b.w > 3 ? 'keep2' : 'keep';
// The Stone Mason's buildings: their second and third level stand in the stone of the keep's own (tools/stonemason/).
export const STONEWORK = new Set(['armoury', 'barracks', 'university', 'observatory', 'mill', 'bakery', 'wheatfarm']);
export const stoneModel = b => b.stage > 1 && STONEWORK.has(b.type) ? b.type + Math.min(3, b.stage) : b.type;
// Every other building keeps its model and gets a crown on its second and third level (src/crowns.js, tools/crowns/). That of a yard
// of joined stockpiles is laid out to its size: crown-stockpile2@3x2 (src/yard-model.js).
export const CROWNED = new Set((
  'tower watchtower bastion greatgate stockpile woodcutter quarry ironmine excavator marblequarry camelyard granary datefarm teafarm goatfarm ' +
  'fishinghut chapel garden dungeon reservoir chaikhana cathedral bathhouse market shahizinda bazaar kalyan madrasa mausoleum sultanhan ' +
  'ulughbeg fletcher tannery spearmaker blacksmith mercpost stables siegeworks').split(' '));
// How many plots of 2 x 2 tiles a joined yard is wide and deep, seen from its own front.
export const yardSize = b => { const odd = (b.rot || 0) % 2, w = b.w / 2, h = b.h / 2; return `@${odd ? h : w}x${odd ? w : h}`; };
const crowned = (b, level) => level > 1 && CROWNED.has(b.type) ? 'crown-' + b.type + Math.min(3, level) + (b.cells > 1 ? yardSize(b) : '') : null;
export const crownModel = b => crowned(b, b.stage || 1);
export const crownNext = b => b.development ? crowned(b, b.development.next) : null;
// visual heights (tile units) used for picking, hp bars and garrison placement
export const BUILDING_H = {
  mausoleum:4.19,sultanhan:3.08,ulughbeg:4.29,
  keep: 3.38, keep2: 3.7, wall: 1.4, tower: 2.3, watchtower: 4.2, bastion: 2.5, gatehouse: 1.8, greatgate: 1.8, armoury: 2.4, stockpile: 0.6, woodcutter: 1.1, quarry: 1.2, granary: 1.6,
  datefarm: 1.0, wheatfarm: 0.8, teafarm: 0.6, chaikhana: 1.6, mill: 1.95, bakery: 1.2, hovel: 1.07, hovel2: 1.75, hovel3: 2.2, chapel: 1.9, market: 1.24, barracks: 2.2, tannery: 1.0,
  fletcher: 1.2, spearmaker: 1.33, palisade: .81, killingpit: 0.2, ironmine: 1.3, excavator: 1.9, marblequarry: 1.6, saltpan: 0.6, goatfarm: 1.64, camelyard: 1.7, fishinghut: 1.5,
  road: .05, aqueduct: 1.56, reservoir: 1.62, well: 0.9, canal: 0.1, pitch: 0.08, garden: 1.45, dungeon: 1.1, bathhouse: 1.6, blacksmith: 1.4, mercpost: 1.8, siegeworks: 1.99, stairs: 1.0, stables: 1.5, bazaar: 4.6, shahizinda: 3.6, ark: 2.0, kalyan: 8.0, madrasa: 6.15, observatory: 2.4, cathedral: 5.1, university: 3.5,
  armoury2: 2.4, armoury3: 2.4, barracks2: 2.9, barracks3: 2.9, university2: 3.5, university3: 3.5, observatory2: 3.3, observatory3: 3.3,
  mill2: 2.3, mill3: 2.7, bakery2: 1.35, bakery3: 1.6, wheatfarm2: 1.75, wheatfarm3: 1.95,
};
