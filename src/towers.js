// Three towers, three uses (state.roster 21). Until then they differed by a tile of range and by their size only.
//  - the watchtower stands highest: its two lookouts shoot furthest, but there is no room for more on the balcony
//  - the tower is the middle one, and has an arrow store: bowmen up there never wait for arrows and shoot faster
//  - the round bastion is the lowest, and the strongest: nine men and the trebuchet (defs.js TREB_MOUNTS)
// posts: how many soldiers one order can send up, and how many stay there; whoever finds it full waits at the foot. range: tiles added for bowmen.
// haste: how much faster they shoot. Recordings from before play on without it; a save learns it when it is opened (save.js).

export const POSTS = {
  watchtower: { posts: 2, range: 5, haste: 0 },
  tower:      { posts: 4, range: 3, haste: .25 },
  bastion:    { posts: 9, range: 2, haste: 0 },
};
const HIGH = 3, LOOKOUT = 4; // what a keep's terrace adds, and what every tower did before; the watchtower had one more

export const posted = (state) => state.roster >= 21 || !!state.posts;
export const openPosts = (state) => { state.posts = true; };
const rules = (state, b) => (posted(state) ? POSTS[b.type] : null);

export const highRange = (state, b) => rules(state, b)?.range ?? (b.type === 'watchtower' ? LOOKOUT : HIGH);
/** How many soldiers have a place up there. */
export const placesOn = (state, b) => rules(state, b)?.posts ?? b.w * b.h;
export const hasteOn = (state, b) => rules(state, b)?.haste || 0;
/** Seconds between two shots or blows of this soldier: def.cd, less for a bowman beside an arrow store. */
export function paceOf(state, u, def) {
  if (!def.ranged || def.siege || !u.tw) return def.cd;
  const b = state.buildings.get(u.tw), haste = b ? hasteOn(state, b) : 0;
  return haste ? def.cd / (1 + haste) : def.cd;
}
/** The free places as tiles [x, y], for soldiers who are not among `ids` (a set): those posted there and those on their way keep theirs. */
export function freePlaces(state, b, ids) {
  const busy = new Set(), out = []; // u.ord 1: on his way (military.js MOVE)
  let n = placesOn(state, b);
  for (const u of state.units.values()) {
    if (u.owner !== b.owner || u.kind === 'peasant' || u.hp <= 0 || ids?.has(u.id)) continue;
    const [x, y] = u.ord === 1 ? [u.dx, u.dy] : [u.hx ?? u.x, u.hy ?? u.y], tx = Math.floor(x), ty = Math.floor(y);
    if (tx >= b.x && ty >= b.y && tx < b.x + b.w && ty < b.y + b.h) { n--; busy.add(tx + ',' + ty); }
  }
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (!busy.has(x + ',' + y)) out.push([x, y]);
  // fewer places than tiles: the men stand opposite each other
  if (placesOn(state, b) < b.w * b.h) out.sort((p, q) => (p[0] - b.x + p[1] - b.y) % 2 - (q[0] - b.x + q[1] - b.y) % 2);
  return out.slice(0, Math.max(0, n));
}
