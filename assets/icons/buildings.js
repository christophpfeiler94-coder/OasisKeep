// The pictures of the building menu: every building as it stands in the game, photographed by tools/render-civic.mjs.
// Named like the models, with hovel2, hovel3 and keep2 for the later levels. The trebuchet uses its portrait in army.js.
const TYPES=['wall','palisade','stairs','tower','watchtower','bastion','gatehouse','greatgate','pitch','killingpit',
  'barracks','mercpost','stables','siegeworks','stockpile','woodcutter','quarry','ironmine','excavator','marblequarry','camelyard',
  'datefarm','wheatfarm','teafarm','goatfarm','fishinghut','granary','mill','bakery','well','canal','bridge','aqueduct','reservoir',
  'hovel','hovel2','hovel3','road','market','chapel','cathedral','chaikhana','bathhouse','garden','dungeon','university','observatory',
  'armoury','fletcher','spearmaker','blacksmith','tannery','shahizinda','bazaar','kalyan','madrasa',
  'ulughbeg','sultanhan','mausoleum','keep','keep2'];
const picture=name=>new URL('./architecture/'+name+'.webp',import.meta.url).href;
export default {...Object.fromEntries(TYPES.map(type=>[type,picture(type)])),ark:picture('arkkeep')};
