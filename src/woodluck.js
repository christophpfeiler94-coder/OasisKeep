// What a woodcutter in the player's hands becomes with practice (woodcraft.js). Every piece of wood he cuts himself is experience. A new
// level offers three cards, and so does a treasure palm, which now and then glows among the others; its cards are other ones. How rare a
// card is, is luck, and says how strong it is. The menu is ui-woodcards.js. All of it hangs on state.craft[owner], once he carries (haul):
// level, xp: towards the next one, lv: { arms, ... } how many units of each power he has, wait: ['level', 'palm', ...] choices still to
// come, hand: { id, from, level, cards: [{ k, r }] } the one before him, rolls: how often he may still reroll, gold: the treasure palm,
// + 1, ripe: seconds until the next one, rest and crumb: what was left of the last blow and its wood when they were rounded.
import { hypot } from './dmath.js';
import { PLAYER, TERRAIN, MAP_W } from './defs.js';
import { emit, pushMsg, rand } from './core.js';
import { AXES, TECHNIQUES } from './woodtools.js';

export const RARITY = [
  { key: 'common', label: 'Common', units: 1 }, { key: 'uncommon', label: 'Uncommon', units: 2 }, { key: 'rare', label: 'Rare', units: 3 },
  { key: 'epic', label: 'Epic', units: 5 }, { key: 'legendary', label: 'Legendary', units: 8 },
];
export const ODDS = { level: [50, 28, 14, 6, 2], palm: [28, 32, 23, 12, 5] }; // in a hundred
export const LEVEL = { first: 25, grow: 1.16, crew: 0.01, rolls: 3, more: 5, cards: 3 }; // crew: how much faster all woodcutters fell with each level. more: every so many levels one more reroll
export const GOLD = { first: 25, least: 45, spread: 35, near: 5, far: 17 };             // seconds, and how far from him it stands
export const skipGift = (c) => 10 + 2 * (c?.level || 1);
// from: where the card comes from. most: units it can grow to. The other numbers: what one unit does, to him and (crew) to all his woodcutters
export const POWERS = {
  arms:  { from: 'level', label: 'Strong arms', icon: 'arms', most: 20, per: 0.05, crew: 0.04, hand: (n) => `You swing ${n * 5}% faster`, all: (n) => `Woodcutters fell ${n * 4}% faster` },
  back:  { from: 'level', label: 'Broad back', icon: 'back', most: 20, per: 0.06, carry: 2, crew: 0.5, hand: (n) => `${n * 6}% more wood from every blow, and carry ${n * 2} more`, all: (n, was) => { const m = Math.floor((was + n) / 2) - Math.floor(was / 2); return m ? `Woodcutters carry ${m} more wood a trip` : ''; } },
  feet:  { from: 'level', label: 'Swift feet', icon: 'feet', most: 20, per: 0.03, crew: 0.03, hand: (n) => `You walk ${n * 3}% faster`, all: (n) => `Woodcutters walk ${n * 3}% faster` },
  eye:   { from: 'level', label: 'Keen eye', icon: 'eye', most: 20, per: 0.06, crew: 0.06, hand: (n, was) => `A ${n * 6}% larger mark to aim at${was ? '' : ', and heartwood glints'}`, all: (n) => `Palms grow back ${n * 6}% sooner` },
  wits:  { from: 'level', label: 'Quick learner', icon: 'wits', most: 12, per: 0.08, hand: (n) => `${n * 8}% more experience from everything you cut`, all: () => '' },
  beat:  { from: 'level', label: 'Steady rhythm', icon: 'beat', most: 12, per: 0.01, top: 10, hand: (n) => `Each clean cut in a row adds ${n}% wood, up to ten in a row`, all: () => '' },
  crown: { from: 'level', label: 'Full crowns', icon: 'crown', most: 12, per: 2, hand: (n) => `${n * 2} more wood from every palm that comes down`, all: () => '' },
  steps: { from: 'level', label: 'Sure steps', icon: 'steps', most: 12, per: 1 / 12, hand: (n) => `Wood on your shoulder slows you ${Math.round(n / 0.12)}% less`, all: () => '' },
  shout: { from: 'level', label: 'Foreman', icon: 'shout', most: 12, crew: 0.07, hand: () => 'Your people work harder when you lead them', all: (n) => `Woodcutters fell ${n * 7}% faster` },
  sense: { from: 'level', label: 'Treasure sense', icon: 'sense', most: 12, per: 0.1, hand: (n) => `Treasure palms appear ${n * 10}% sooner`, all: () => '' },
  touch: { from: 'level', label: 'Golden touch', icon: 'touch', most: 12, per: 0.5, hand: (n) => `Lucky marks give ${n * 50}% of a blow more wood`, all: () => '' },
  axe:   { from: 'palm', label: 'Axe', icon: 'axe', most: 20, per: 0.15, crew: 0.04, hand: (n) => `Every axe you hold bites ${n * 15}% deeper`, all: (n) => `Woodcutters fell ${n * 4}% faster` },
  grip:  { from: 'palm', label: 'Better grip', icon: 'grip', most: 12, per: 0.08, hand: (n) => `Clean cuts go another ${n * 8}% deeper`, all: () => '' },
  charm: { from: 'palm', label: 'Lucky charm', icon: 'charm', most: 12, per: 0.01, luck: 0.05, hand: (n) => `Lucky marks come ${Math.round(n / 0.12)}% more often, and cards are more often rare`, all: () => '' },
};
// His ordinary axe has six shapes (woodcutter-axes.js, one0 to one5), each with a name. Four units bring the next one.
export const AXE_NAMES = ['Old Splinter', 'Sandbiter', 'Palm Cleaver', 'Dune Splitter', 'Damascus Serpent', 'Crown of the Oasis'];
export const axeStep = (n) => Math.min(AXE_NAMES.length - 1, Math.ceil(n / 4));
// Cards there is only one of, each of a rarity of its own.
const SINGLE = { two: 2, dual: 3 }, STUDY = [1, 2, 3];
export const units = (c, k) => c?.lv?.[k] || 0;
export const needFor = (level) => { let n = LEVEL.first; for (let i = 1; i < level; i++) n *= LEVEL.grow; return Math.round(n); };
/** How many units this card would add. */
export const cardUnits = (c, card) => POWERS[card.k] ? Math.min(RARITY[card.r].units, POWERS[card.k].most - units(c, card.k)) : 0;
/** What stands on a card. fresh: it brings something he does not have yet. */
export function cardText(c, card) {
  const { k } = card, p = POWERS[k];
  if (p) { const n = cardUnits(c, card), was = units(c, k), step = axeStep(was + n), axe = k === 'axe'; return { label: axe ? AXE_NAMES[step] : p.label, icon: p.icon, fresh: axe ? step > axeStep(was) : !was, was, to: was + n, most: p.most, kind: axe && step > axeStep(was) ? 'New axe' : was ? `Rank ${was} to ${was + n} of ${p.most}` : 'New skill', hand: p.hand(n, was), all: p.all(n, was) }; }
  if (k === 'tech') { const t = TECHNIQUES[c.tech || 0] || TECHNIQUES.at(-1); return { label: t.label, icon: t.icon, fresh: true, kind: 'New technique', hand: t.hand, all: 'Woodcutters fell 8% faster' }; }
  return { label: AXES[k].label, icon: AXES[k].icon, fresh: true, kind: 'New axe', hand: AXES[k].hand, all: 'Woodcutters fell 10% faster' };
}

// ---------- the raffle ----------
function rarity(state, c, from) {
  const luck = POWERS.charm.luck * units(c, 'charm'), w = ODDS[from].map((n, i) => n * (1 + luck * i));
  let x = rand(state) * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; } return 0;
}
function deck(state, c, from) {
  const cards = [], grow = Object.keys(POWERS).filter((k) => POWERS[k].from === from && units(c, k) < POWERS[k].most), one = {};
  if (from === 'palm') { for (const k in SINGLE) if (!c.axes?.[k]) one[k] = SINGLE[k]; if ((c.tech || 0) < TECHNIQUES.length) one.tech = STUDY[c.tech || 0]; }
  while (cards.length < LEVEL.cards) {
    const r = rarity(state, c, from), taken = (k) => cards.some((q) => q.k === k);
    let can = [...grow.filter((k) => !taken(k)), ...Object.keys(one).filter((k) => one[k] === r && !taken(k))];
    if (!can.length) can = Object.keys(one).filter((k) => !taken(k));
    if (!can.length) break;
    const k = can[Math.floor(rand(state) * can.length)]; cards.push({ k, r: one[k] ?? r });
  }
  return cards;
}
/** Lays the next choice before him, if there is one. gift(n): wood for him, where nothing is left to choose from. */
export function deal(state, c, gift) {
  while (!c.hand && c.wait?.length) {
    const from = c.wait.shift(), cards = deck(state, c, from);
    if (cards.length) c.hand = { id: c.dealt = (c.dealt || 0) + 1, from, level: c.level || 1, cards }; else gift(skipGift(c));
  }
}
/** Order 'hone': card0, card1, card2, reroll or skip. null: not one of these. */
export function choose(state, c, k, gift) {
  const n = /^card([0-2])$/.exec(k)?.[1]; if (n === undefined && k !== 'reroll' && k !== 'skip') return null;
  const h = c.hand; if (!h) return { ok: false, reason: 'There is nothing to choose now.' };
  if (k === 'reroll') {
    if (!(c.rolls > 0)) return { ok: false, reason: 'No reroll is left.' };
    c.rolls--; h.cards = deck(state, c, h.from); h.id = c.dealt = c.dealt + 1; return { ok: true };
  }
  const card = h.cards[n]; if (k !== 'skip' && !card) return { ok: false, reason: 'There is no such card.' };
  c.hand = null; if (k === 'skip') gift(skipGift(c)); else take(c, card);
  deal(state, c, gift); return { ok: true, card };
}
function take(c, card) {
  const { k } = card;
  if (POWERS[k]) c.lv[k] = units(c, k) + cardUnits(c, card);
  else if (k === 'tech') c.tech = (c.tech || 0) + 1;
  else { (c.axes ||= {})[k] = 1; c.arm = k; }
}
/** He has cut so much wood with his own hands, or reached a goal. */
export function practise(c, n) {
  c.level ||= 1; c.xp = (c.xp || 0) + n * (1 + POWERS.wits.per * units(c, 'wits'));
  for (let need; c.xp >= (need = needFor(c.level)); ) { c.xp -= need; c.level++; if (c.level % LEVEL.more === 0) c.rolls++; (c.wait ||= []).push('level'); }
}

// ---------- treasure palms ----------
/** Every dt seconds, while he is down there: one of them at a time, not far from him. */
export function ripen(state, c, u, dt) {
  const { terrain, trees } = state.map, good = (i) => terrain[i] === TERRAIN.PALM && trees[i] > 0;
  if (c.gold && !good(c.gold - 1)) c.gold = 0;
  if (c.gold) return;
  c.ripe = (c.ripe ?? GOLD.first) - dt * (1 + POWERS.sense.per * units(c, 'sense')); if (c.ripe > 0) return;
  const all = [], X = Math.floor(u.x), Y = Math.floor(u.y), R = GOLD.far;
  for (let y = Math.max(0, Y - R); y <= Y + R; y++) for (let x = Math.max(0, X - R); x <= X + R && x < MAP_W; x++) { const i = y * MAP_W + x, d = hypot(x - X, y - Y); if (good(i) && d >= GOLD.near && d <= R && c.part?.i !== i && !c.hide?.includes(i)) all.push(i); }
  if (all.length) c.gold = all[Math.floor(rand(state) * all.length)] + 1;
}
/** The palm on tile i has come down, by whichever of his men: was it the treasure palm? */
export function openGold(state, owner, i) {
  const c = state.craft?.[owner]; if (!c?.gold || c.gold !== i + 1) return false;
  c.gold = 0; c.ripe = GOLD.least + rand(state) * GOLD.spread; (c.wait ||= []).push('palm');
  emit(state, { type: 'upgrade', owner, x: i % MAP_W, y: (i / MAP_W) | 0 }); if (owner === PLAYER) pushMsg(state, 'A treasure palm has come down.', 'info');
  return true;
}
export const isGold = (state, owner, i) => state.craft?.[owner]?.gold === i + 1;

export function luckMark(c, put) {
  put(c.level || 0); put(c.xp || 0); put(c.rolls || 0); put(c.gold || 0); put(c.ripe ?? -1); put(c.rest || 0); put(c.crumb || 0); put(c.wait?.length || 0); for (const k in POWERS) put(units(c, k));
  if (c.hand) { put(c.hand.id); for (const q of c.hand.cards) { put(q.r); for (let i = 0; i < q.k.length; i++) put(q.k.charCodeAt(i)); } }
}
