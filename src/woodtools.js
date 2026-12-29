// What a woodcutter in the player's hands can find besides the powers of woodluck.js: other axes, techniques with the axe, and the rare
// finds from which the smith makes the best tools there are. Rules only; seen in woodcutter-view.js, drawn as cards from treasure palms (woodluck.js), forged
// at the Blacksmith (ui-woodtools.js). All of it hangs on state.craft[owner]:
// axes: { two, dual } what he owns, arm: which he holds (absent: his first axe), tech: how many techniques he knows, rush: until when a
// felled palm drives him on, loot: treasure palms may hold heartwood too (absent: battles in which he stepped in before that), hide: the palms with heartwood in them, found: { wood, iron } in all, tools: { star, frame, spade } forged.
import { hypot } from './dmath.js';
import { PLAYER, TERRAIN, MAP_W } from './defs.js';
import { pushMsg, rand, emit } from './core.js';
import { openGold } from './woodluck.js';

// time: how long a swing takes, depth: how far it goes in, both times his first axe. crew: how much faster all woodcutters fell with one
export const AXES = {
  two:  { label: 'Two-handed axe', icon: 'two', time: 1.7, depth: 2.2, crew: 0.1, hand: 'Slow, but cuts more than twice as deep' },
  dual: { label: 'Twin axes', icon: 'dual', time: 0.5, depth: 0.62, crew: 0.1, hand: 'One in each hand, twice as fast' },
};
// One after the other. crew: how much faster all woodcutters fell with each
export const TECHNIQUES = [
  { label: 'Wedge cut', icon: 'wedge', hand: 'Every third clean cut in a row goes twice as deep' },
  { label: 'Felling cut', icon: 'fell', hand: 'A clean cut brings down a palm that is nearly through' },
  { label: 'Second wind', icon: 'rush', hand: 'Swing 40% faster for 6 seconds after a palm falls' },
];
export const TECH = { every: 3, deep: 2, last: 6, rush: 6, quick: 1.4, crew: 0.08 };
// most: so many of each in a battle, far: how far from him they hide, gold: how likely a treasure palm holds heartwood besides its cards, iron: how likely a load of iron holds some
export const FINDS = { most: 3, far: 34, gold: 0.05, iron: 0.15 };
export const TOOLS = {
  star:  { label: 'Star axe', icon: 'star', pace: 0.5, hand: 'Every third clean cut in a row fells the palm at once. All woodcutters fell 50% faster.' },
  frame: { label: 'Carrying frame', icon: 'frame', times: 2, hand: 'You, your crew and the camels carry twice as much.' },
  spade: { label: 'Golden spade', icon: 'spade', times: 2, hand: 'Felled palms grow back twice as fast.' },
};

export const has = (c, tool) => !!c?.tools?.[tool];
export const axeOf = (c) => AXES[c?.arm] || null;
export const rushing = (state, c) => (c?.rush || 0) > state.time;
/** Pieces of heartwood ('wood') or star iron ('iron') he has and not yet used. */
export const spare = (c, what) => (c?.found?.[what] || 0) - Object.keys(c?.tools || {}).length;
export const toolPace = (c) => (c?.axes ? Object.keys(c.axes).length * AXES.two.crew : 0) + (c?.tech || 0) * TECH.crew + (has(c, 'star') ? TOOLS.star.pace : 0);
export const loadTimes = (c) => has(c, 'frame') ? TOOLS.frame.times : 1;

/** What a technique makes of a blow. deep: how far it would go, left: what holds the palm, run: clean cuts in a row with this one. */
export function technique(c, deep, left, clean, run) {
  if (!clean || !c?.haul) return { deep, art: '' };
  const third = run % TECH.every === 0;
  if (third && has(c, 'star')) return { deep: left, art: 'star' };
  let art = ''; if (third && c.tech > 0) { deep *= TECH.deep; art = 'wedge'; }
  if (c.tech > 1 && left - deep > 0 && left - deep <= TECH.last) { deep = left; art = 'fell'; }
  return { deep, art };
}
/** Whether his next clean cut will be a strong one. */
export const charged = (c) => !!c?.haul && (c.tech > 0 || has(c, 'star')) && ((c.run || 0) + 1) % TECH.every === 0;

// ---------- the finds ----------
/** Now and then, while he is down there: is there heartwood in as many palms as are still to be found? */
export function hideFinds(state, c, u) {
  const { terrain, trees } = state.map, want = FINDS.most - (c.found?.wood || 0), good = (i) => terrain[i] === TERRAIN.PALM && trees[i] > 0;
  c.hide = (c.hide || []).filter(good).slice(0, want); if (c.hide.length >= want) return;
  const all = [], X = Math.floor(u.x), Y = Math.floor(u.y), R = FINDS.far;
  for (let y = Math.max(0, Y - R); y <= Y + R; y++) for (let x = Math.max(0, X - R); x <= X + R && x < MAP_W; x++) { const i = y * MAP_W + x; if (good(i) && hypot(x - X, y - Y) > 3 && !c.hide.includes(i)) all.push(i); }
  while (c.hide.length < want && all.length) c.hide.push(all.splice(Math.floor(rand(state) * all.length), 1)[0]);
}
function find(state, owner, c, what, x, y, text) {
  c.found ||= {}; c.found[what] = (c.found[what] || 0) + 1;
  emit(state, { type: 'upgrade', owner, x, y }); if (owner === PLAYER) pushMsg(state, `${text} (${c.found[what]} of ${FINDS.most})`, 'info');
}
/** The palm on tile i has come down, by whichever of his men. */
export function openPalm(state, owner, i) {
  const gold = openGold(state, owner, i), c = state.craft?.[owner], left = FINDS.most - (c?.found?.wood || 0);
  if (gold && c.loot && left > 0 && rand(state) < FINDS.gold) {
    if (c.hide) c.hide = c.hide.slice(0, left - 1); // one palm fewer hides some, so that it stays at three
    find(state, owner, c, 'wood', i % MAP_W, (i / MAP_W) | 0, 'Heartwood! The treasure palm held a piece of rare wood.'); return true;
  }
  const n = c?.hide ? c.hide.indexOf(i) : -1; if (n < 0) return false;
  c.hide.splice(n, 1); find(state, owner, c, 'wood', i % MAP_W, (i / MAP_W) | 0, 'Heartwood! A palm hid a piece of rare wood.'); return true;
}
/** A load of ore leaves the iron mine. */
export function siftOre(state, owner, b) {
  const c = state.craft?.[owner]; if (!c?.haul || (c.found?.iron || 0) >= FINDS.most || rand(state) >= FINDS.iron) return;
  find(state, owner, c, 'iron', b.x, b.y, 'Star iron! Your miners struck a rare metal.');
}

// ---------- to forge and to hold them (order 'hone', woodcraft.js) ----------
export function smithReady(state) { for (const b of state.buildings.values()) if (b.owner === PLAYER && b.type === 'blacksmith' && b.worker) return true; return false; }
/** Why this tool cannot be forged now, or ''. */
export function forgeBar(state, c, k) {
  if (has(c, k)) return 'Forged';
  if (spare(c, 'wood') < 1) return 'Needs a piece of heartwood';
  if (spare(c, 'iron') < 1) return 'Needs a lump of star iron';
  return smithReady(state) ? '' : 'Needs a smith at work in a Blacksmith';
}
export function earn(state, c, k) { // null: not one of these
  if (Object.hasOwn(AXES, k)) { // found once, then taken up and laid aside at will
    if (!c.axes?.[k]) return { ok: false, reason: 'A treasure palm may hold this axe.' };
    if (c.arm === k) delete c.arm; else c.arm = k; return { ok: true };
  }
  if (Object.hasOwn(TOOLS, k)) {
    const why = forgeBar(state, c, k); if (why) return { ok: false, reason: why + '.' };
    (c.tools ||= {})[k] = 1; emit(state, { type: 'upgrade', owner: PLAYER }); pushMsg(state, `Your smith has forged the ${TOOLS[k].label}.`, 'info'); return { ok: true };
  }
  return null;
}
export function toolMark(c, put) { put(c.tech || 0); put(Object.keys(AXES).indexOf(c.arm)); put(c.rush || 0); for (const k in AXES) put(c.axes?.[k] || 0); for (const k in TOOLS) put(has(c, k) ? 1 : 0); put(c.found?.wood || 0); put(c.found?.iron || 0); for (const i of c.hide || []) put(i); if (c.loot) put(1); }
