// Content switches from the Oasis Keep Wiki control panel. Claude writes this file from the
// decisions stored in the wiki; edit there, not here. Declined content stays in the code but the
// game leaves it out: buildings drop from the build menu, units can't be recruited and don't come
// in raids, animation sets fall back to idle/walk, props aren't drawn (or fall back to a plain palm).
export const DECLINED = {
  buildings: ['palisade'],
  units: ['sandworm'], // the Ramlak and its tunnels: off for now (28 December 2026). Take it and 'spice' out again to bring both back
  anims: [],   // "unit.set", e.g. "peasant.chop"
  props: [],
  goods: ['spice'],
};
export const declined = (kind, id) => DECLINED[kind].includes(id);
