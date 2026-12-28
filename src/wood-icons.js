// The painted pictures of the first-person woodcutter: assets/ui/woodcraft.webp, eight in a row. Made by tools/woodcutter/pictures.mjs.
export const ICONS = [
  'arms', 'back', 'feet', 'eye', 'wits', 'beat', 'crown', 'steps',
  'shout', 'sense', 'touch', 'axe', 'grip', 'charm', 'wedge', 'fell',
  'rush', 'two', 'dual', 'star', 'frame', 'spade', 'heartwood', 'iron',
  'logs', 'alone', 'crew', 'camel', 'swift', 'strong', 'gold', 'dice',
];
const at = (name) => { const i = ICONS.indexOf(name); return `${(i % 8) / 7 * 100}% ${Math.floor(i / 8) / 3 * 100}%`; };
/** A picture as part of a line of HTML. It is as large as 1em times --pic (theme.css .woodPic). */
export const pic = (name) => `<span class="woodPic" aria-hidden="true" style="background-position:${at(name)}"></span>`;
