// Artifacts of old kings lie buried in the dunes, one tile each. A lord whose Dune Excavator has learned Artifact Lore (RESEARCH.lore)
// has his Dune Prospectors look for them too: when one surveys the sand over an artifact (marble.js prospect), he digs it out. It helps
// the whole realm of the lord who holds it, and nobody holds more than one. What a lord finds beyond that stays where it was dug out;
// he may exchange the two, and then has to wait before he exchanges again.
//
// layRelics() hides them once, when a battle is made (state.roster 20) or when a save from before them is opened (save.js). Like the
// marble they come from the map, the dunes, the keeps and the seed alone. Computer lords send out no prospectors and hold none.
//   state.relics.sites  [{ x, y, kind, dug, seen, open, gone }]: the tile · 0..1 · a bit for each lord who knows of it · it lies bare ·
//                       it has been taken away
//   state.relics.held   per lord the kind he holds
//   state.relics.next   per lord the time from which he may exchange again
import { MAP_W as W, MAP_H as H, PLAYER, TERRAIN } from './defs.js';
import { idx, pushMsg, emit, rlvl } from './core.js';
import { duneBody } from './dunes.js';
import { reachable, dice } from './marble.js';

// what: the one thing it does, read by relicPower(); n: how much of it
export const RELICS = {
  sword:     { label: 'Sword of Rostam',        what: 'damage', n: .20, gain: '+20% damage', desc: 'All your soldiers deal 20% more damage.' },
  shield:    { label: 'Shield of Khwarezm',     what: 'armour', n: 4,   gain: '+4 armour', desc: 'All your soldiers have 4 more armour.' },
  horn:      { label: 'Horn of the Steppe',     what: 'march',  n: .15, gain: '15% faster armies', desc: 'All your troops march 15% faster.' },
  cup:       { label: 'Cup of Jamshid',         what: 'mend',   n: .01, gain: 'Soldiers heal by themselves', desc: 'Soldiers who have not been hit for 8 seconds win back 1% of their health every second.' },
  sickle:    { label: 'Sickle of Anahita',      what: 'food',   n: .30, gain: '30% faster harvests', desc: 'Farms, fishing huts, mills and bakeries work 30% faster.' },
  hammer:    { label: 'Hammer of Kaveh',        what: 'craft',  n: .25, gain: '25% faster crafts and mines', desc: 'Woodcutters, quarries, mines and weapon makers work 25% faster.' },
  camel:     { label: 'Golden Camel of Merv',   what: 'trade',  n: .10, gain: '10% better prices', desc: 'At the market you buy 10% cheaper and sell for 10% more.' },
  astrolabe: { label: 'Astrolabe of Samarkand', what: 'study',  n: .35, gain: '35% faster studies', desc: 'All your studies and upgrades are finished 35% faster.' },
};
export const RELIC = {
  time: 40,    // seconds one man takes to dig one out
  crew: 3,     // men who can dig at one
  more: 2,     // how many lie anywhere, besides one near every lord
  least: 12,   // tiles from every keep at the least
  ring: 14,    // a lord's own lies at most this much further out than the nearest one could
  apart: 9,    // tiles between two of them
  wait: 240,   // seconds between two exchanges
  calm: 8,     // seconds without a wound before the cup heals
};
const KINDS = Object.keys(RELICS);

export const heldBy = (state, owner) => state.relics?.held[owner] || '';
export const relicPower = (state, owner, what) => { const k = state.relics?.held[owner]; return k && RELICS[k].what === what ? RELICS[k].n : 0; };
export const learned = (state, owner) => !!state.relics && rlvl(state, owner, 'lore') > 0;

export function layRelics(state) {
  const { map } = state, sites = []; state.relics = { sites, held: {}, next: {} }; if (!map.dune) return;
  const land = reachable(state), roll = dice(state, 7001), far = (x, y, l) => Math.sqrt((x - l.x) * (x - l.x) + (y - l.y) * (y - l.y)), spots = [];
  const marble = state.marble?.sites || [];
  for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
    const i = idx(x, y);
    if (!land[i] || map.terrain[i] !== TERRAIN.SAND || map.occ[i] || !duneBody(map, i) || state.lords.some((l) => far(x, y, l) < RELIC.least)) continue;
    if (marble.some((s) => x >= s.x - 1 && x <= s.x + 3 && y >= s.y - 1 && y <= s.y + 3)) continue;
    spots.push([x, y]);
  }
  const kinds = [...KINDS]; let k = 0;
  const hide = (list) => {
    if (!list.length || !kinds.length) return;
    const [x, y] = list[roll(list.length, k++)], [kind] = kinds.splice(roll(kinds.length, k++), 1);
    sites.push({ x, y, kind, dug: 0, seen: 0, open: false, gone: false });
  };
  const free = () => spots.filter(([x, y]) => sites.every((s) => Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) >= RELIC.apart));
  for (const l of state.lords) {
    const list = free(); let least = Infinity; for (const [x, y] of list) least = Math.min(least, far(x, y, l));
    hide(list.filter(([x, y]) => far(x, y, l) <= least + RELIC.ring));
  }
  for (let n = 0; n < RELIC.more; n++) hide(free());
}

// ---------- digging (marble.js prospect) ----------
export const buried = (s) => !s.open && !s.gone;
// The artifacts in a patch of n x n tiles that he has just surveyed: the number of the first still in the sand, counted from 1, or 0.
export function comeUpon(state, owner, x, y, n) {
  if (!learned(state, owner)) return 0;
  let found = 0;
  state.relics.sites.forEach((s, i) => {
    if (s.gone || s.x < x || s.x >= x + n || s.y < y || s.y >= y + n) return;
    s.seen |= 1 << owner;
    if (s.open) take(state, owner, i); else found ||= i + 1; // one that another lord left lying needs no digging
  });
  return found;
}
// dug out: his own from now on, unless he holds one already
export function unearth(state, owner, i) {
  const s = state.relics.sites[i]; s.open = true; s.dug = 1; s.seen |= 1 << owner;
  return take(state, owner, i);
}
function take(state, owner, i) {
  const s = state.relics.sites[i]; if (state.relics.held[owner]) return false;
  state.relics.held[owner] = s.kind; s.gone = true; return true;
}
// those that lie bare and that he knows of: [number, site]
export const lying = (state, owner) => !state.relics ? [] : state.relics.sites.flatMap((s, i) => s.open && !s.gone && s.seen & 1 << owner ? [[i, s]] : []);
export function exchangeInfo(state, i, owner = PLAYER) {
  const s = state.relics?.sites[i]; if (!s || !s.open || s.gone || !(s.seen & 1 << owner)) return { ok: false, reason: 'This artifact is not there any more', wait: 0 };
  const wait = heldBy(state, owner) ? Math.max(0, (state.relics.next[owner] || 0) - state.time) : 0;
  return wait ? { ok: false, reason: 'You exchanged artifacts a short while ago', wait } : { ok: true, wait: 0 };
}
export function exchange(state, i, owner = PLAYER) {
  const r = exchangeInfo(state, i, owner); if (!r.ok) return r;
  const s = state.relics.sites[i], old = heldBy(state, owner);
  state.relics.held[owner] = s.kind;
  if (old) { s.kind = old; state.relics.next[owner] = state.time + RELIC.wait; } else s.gone = true;
  if (owner === PLAYER) pushMsg(state, `You hold the ${RELICS[heldBy(state, owner)].label} now.`, 'good');
  emit(state, { type: 'relic', x: s.x + .5, y: s.y + .5, owner, kind: heldBy(state, owner), taken: true });
  return { ok: true };
}
// for a loaded save
export function validRelics(state) {
  const r = state.relics; if (r === undefined) return true;
  const kind = (k) => typeof k === 'string' && Object.hasOwn(RELICS, k), tile = (v, n) => Number.isInteger(v) && v >= 0 && v < n, table = (o, ok) => !!o && typeof o === 'object' && Object.values(o).every(ok);
  return !!r && Array.isArray(r.sites) && r.sites.length <= 16 && r.sites.every((s) => s && tile(s.x, W) && tile(s.y, H) && kind(s.kind) && s.dug >= 0 && s.dug <= 1 && Number.isInteger(s.seen) && s.seen >= 0) &&
    table(r.held, kind) && table(r.next, Number.isFinite);
}
