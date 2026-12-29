// Woodcraft: the player steps into one of his woodcutters, fells palms with his own hands and spends the wood he has cut on
// better tools and skills. Every woodcutter of his house works with them from then on, until the battle is over.
// This is the simulation's half; the view through his eyes is ui-woodcutter.js. Everything a player does here goes through
// orders.js (lead, stride, hew, hone), so recordings and online battles carry it like any other order.
// state.craft[owner] = { wood: cut by hand and not spent, cut: in all, felled, lv: { axe, arms, ... }, run: clean cuts in a row,
// flaw: the palm that last took a poor blow, + 1, task: which of TASKS he is at, got: how far in it,
// luck: until when a lucky mark waits, way: the mastery he chose,
// haul: the wood stays where it fell until somebody brings it to the stockpile (battles in which he stepped in before that: absent),
// part: { i, n } what the palm he is at has given so far, heaps: [{ id, x, y, n }] felled wood on the ground, help: 1 a crew, 2 camels too,
// train: the camels (woodcrew.js), and what woodtools.js and woodluck.js add }. Since he carries, wood buys only help: he grows by
// practice and picks cards (woodluck.js); lv then counts units of POWERS and not levels of SKILLS. It is there only once
// somebody has stepped into a woodcutter, so battles from before this play on unchanged.
import { atan2, hypot } from './dmath.js';
import { PLAYER, TERRAIN, UNITS, MAP_W } from './defs.js';
import { idx, tileCost, trunkAt, storeCap, storeUsed, setTerrain, emit, freeTileNear, rand } from './core.js';
import { ECO, setSt } from './economy.js';
import { putIn, roomIn } from './stores.js';
import { axeOf, earn, hideFinds, loadTimes, openPalm, rushing, TECH, technique, toolMark, toolPace, has, TOOLS } from './woodtools.js';
import { callCrew, HELP, leaveCrew } from './woodcrew.js';
import { choose, deal, LEVEL, luckMark, POWERS, practise, ripen, units } from './woodluck.js';

export const CRAFT = {
  stride: 1.05,       // how he walks when the player leads him: times a peasant's pace
  body: 0.13,         // how wide he is, for walls and trunks
  trunk: 0.13,        // how thick a palm is at his height
  reach: 0.44,        // from him to the middle of the trunk
  swing: 0.95,        // seconds from one blow to the next, with the first axe
  carry: 30, more: 6,  // wood on his own shoulder, and more with each level of a broad back
  through: 10,        // the widest house he can have walked through
  laden: 0.8,         // how he walks under it
  hand: 1.0,          // how near a heap must lie to be taken up, and the stockpile to be reached
  clean: 1.5,         // a blow on the mark goes this much deeper
  crown: 6,           // wood from the crown, when the palm comes down
  forget: 30,         // seconds without a word from the player before he goes back to his own work
};
// cost: in wood cut by hand. hand: what a level does in the player's hands, crew: what it does for all his woodcutters
export const SKILLS = {
  axe:  { label: 'Better axe', icon: 'axe', cost: [20, 45, 90, 170, 300], names: ['Worn axe', 'Iron axe', 'Steel axe', 'Broad axe', 'Damascus axe', "Master's axe"],
    bite: [3, 4, 5, 6, 8, 12], crew: 0.2, hand: 'Bites deeper', all: 'Woodcutters fell 20% faster', both: 'Bites deeper. Crew fells 20% faster' },
  arms: { label: 'Strong arms', icon: 'arms', cost: [25, 50, 95, 165, 280], per: 0.14, crew: 0.1, hand: 'Swing 14% faster', all: 'Woodcutters fell 10% faster', both: 'Swing 14% faster. Crew fells 10% faster' },
  back: { label: 'Broad back', icon: 'back', cost: [25, 55, 110, 200, 340], per: 0.2, crew: 2, hand: '20% more wood from every blow, and carry 6 more', all: 'Woodcutters carry 2 more wood a trip', both: '20% more wood, carry 6 more. Crew carries 2 more' },
  feet: { label: 'Swift feet', icon: 'feet', cost: [15, 35, 70, 125, 210], per: 0.08, crew: 0.08, hand: 'Walk 8% faster', all: 'Woodcutters walk 8% faster', both: 'You and your crew walk 8% faster' },
  eye:  { label: 'Keen eye', icon: 'eye', cost: [20, 40, 80, 140, 230], per: 0.22, crew: 0.15, hand: 'A larger mark to aim at', all: 'Palms your men fell grow back 15% sooner', both: 'Larger mark, rare palms glint. Palms regrow 15% sooner' },
};
export const TOP = 5;
// Clean cuts in a row: every third one adds a piece of wood to each further blow, up to four. A poor blow ends the row.
export const STREAK = { step: 3, most: 4 };
export const streakBonus = (run) => Math.min(STREAK.most, Math.floor((run || 0) / STREAK.step));
// Small goals, one after the other. of: what counts. gift: wood to spend here. After the last one he chooses what his crew masters.
export const TASKS = [
  { of: 'run', n: 4, gift: 10, text: 'Make 4 clean cuts in a row' },
  { of: 'felled', n: 3, gift: 20, text: 'Fell 3 palms' },
  { of: 'pure', n: 1, gift: 25, text: 'Fell a palm with clean cuts only' },
  { of: 'wood', n: 200, gift: 40, text: 'Cut 200 wood' },
  { of: 'run', n: 12, gift: 60, text: 'Make 12 clean cuts in a row' },
  { of: 'pure', n: 5, gift: 0, text: 'Fell 5 palms with clean cuts only' },
];
// One of these for good, once every goal is reached.
export const MASTERY = {
  swift:  { label: 'Swift crew', icon: 'swift', pace: 0.4, load: 0, all: 'Woodcutters fell 40% faster' },
  strong: { label: 'Strong crew', icon: 'strong', pace: 0, load: 4, all: 'Woodcutters carry 4 more wood a trip' },
};
export const masteryOf = (state, owner = PLAYER) => MASTERY[state.craft?.[owner]?.way] || null;
// Now and then a clean cut leaves a lucky mark: a clean cut on it in time gives that many times the wood of the blow.
export const LUCK = { chance: 0.12, seconds: 8, times: 4 };
export const lucky = (state, owner = PLAYER) => (state.craft?.[owner]?.luck || 0) > state.time;
// The bench opens bit by bit: how much wood he must have cut in all before he can learn it.
export const OPENS = { axe: 0, feet: 0, arms: 30, back: 80, eye: 150 };
export const isOpen = (state, k, owner = PLAYER) => (state.craft?.[owner]?.cut || 0) >= OPENS[k];
export const mastered = (state, owner = PLAYER) => (state.craft?.[owner]?.task || 0) >= TASKS.length;
/** The goal he is at, or null when all are reached. */
export const taskOf = (state, owner = PLAYER) => { const c = craftOf(state, owner), t = c && TASKS[c.task || 0]; return t ? { ...t, got: Math.min(t.n, c.got || 0) } : null; };
function progress(c, now) { // now: what this blow gave, by what counts
  const t = TASKS[c.task || 0]; if (!t) return null;
  c.got = t.of === 'run' ? now.run : (c.got || 0) + now[t.of];
  if (c.got < t.n) return null;
  c.task = (c.task || 0) + 1; c.got = 0; if (c.haul) practise(c, t.gift); else c.wood += t.gift; return t;
}
const level = (state, owner, k) => state.craft?.[owner]?.lv[k] || 0;
export const craftLevel = level;
export const craftOf = (state, owner = PLAYER) => state.craft?.[owner] || null;
export const nextCost = (state, k, owner = PLAYER) => SKILLS[k].cost[level(state, owner, k)] ?? null;

// ---------- what every woodcutter of the house has from it (economy.js) ----------
const luckOf = (state, owner) => { const c = state.craft?.[owner]; return c?.haul ? c : null; }; // he grows by cards
export const crewPace = (state, owner) => luckOf(state, owner) ? 1 + POWERS.axe.crew * level(state, owner, 'axe') + POWERS.arms.crew * level(state, owner, 'arms') + POWERS.shout.crew * level(state, owner, 'shout') + LEVEL.crew * ((state.craft[owner].level || 1) - 1) + (masteryOf(state, owner)?.pace || 0) + toolPace(state.craft[owner])
  : state.craft ? 1 + SKILLS.axe.crew * level(state, owner, 'axe') + SKILLS.arms.crew * level(state, owner, 'arms') + (masteryOf(state, owner)?.pace || 0) + toolPace(state.craft[owner]) : 1;
export const crewLoad = (state, owner) => state.craft ? Math.floor((luckOf(state, owner) ? POWERS : SKILLS).back.crew * level(state, owner, 'back')) + (masteryOf(state, owner)?.load || 0) : 0; // on top of an ordinary load; a carrying frame then doubles the whole (crewHaul)
export const crewHaul = (state, owner, n) => (n + crewLoad(state, owner)) * loadTimes(state.craft?.[owner]);
export const walkGain = (state, owner) => (luckOf(state, owner) ? POWERS : SKILLS).feet.crew * level(state, owner, 'feet');
export const growGain = (state, owner) => (luckOf(state, owner) ? POWERS : SKILLS).eye.crew * level(state, owner, 'eye');
export const crewStride = (state, u) => state.craft && level(state, u.owner, 'feet') && state.buildings.get(u.job)?.type === 'woodcutter' ? 1 + walkGain(state, u.owner) : 1;
export const regrowth = (state, owner) => state.craft ? (1 + growGain(state, owner)) * (has(state.craft[owner], 'spade') ? TOOLS.spade.times : 1) : 1;

// ---------- what the player has from it ----------
export const bite = (state, owner = PLAYER) => luckOf(state, owner) ? SKILLS.axe.bite[0] * (1 + POWERS.axe.per * level(state, owner, 'axe')) * (axeOf(state.craft[owner])?.depth || 1) : Math.max(1, Math.round(SKILLS.axe.bite[level(state, owner, 'axe')] * (axeOf(state.craft?.[owner])?.depth || 1)));
export const swingTime = (state, owner = PLAYER) => CRAFT.swing * (axeOf(state.craft?.[owner])?.time || 1) / (1 + (luckOf(state, owner) ? POWERS : SKILLS).arms.per * level(state, owner, 'arms')) / (rushing(state, state.craft?.[owner]) ? TECH.quick : 1);
export const ledSpeed = (state, owner = PLAYER) => UNITS.peasant.speed * CRAFT.stride * (1 + (luckOf(state, owner) ? POWERS : SKILLS).feet.per * level(state, owner, 'feet'));
export const carryMost = (state, owner = PLAYER) => (CRAFT.carry + (luckOf(state, owner) ? POWERS.back.carry : CRAFT.more) * level(state, owner, 'back')) * loadTimes(state.craft?.[owner]);
/** How he walks with wood on his shoulder. */
export const ladenPace = (state, owner = PLAYER) => CRAFT.laden + (1 - CRAFT.laden) * POWERS.steps.per * units(luckOf(state, owner), 'steps');
/** How deep a blow at the palm on tile i would go now, and by which technique. */
export const blowOf = (state, i, clean, owner = PLAYER) => {
  const c = state.craft?.[owner], left = state.map.trees[i], grown = !!luckOf(state, owner), full = bite(state, owner) * (clean ? CRAFT.clean + (grown ? POWERS.grip.per * units(c, 'grip') : 0) : 1) + (grown ? c.rest || 0 : 0);
  const whole = grown ? Math.max(1, Math.floor(full + 1e-9)) : Math.round(full), o = technique(c, whole, left, clean, (c?.run || 0) + 1); // a palm holds whole pieces: what is over goes to the next blow
  o.rest = grown ? Math.max(0, full - whole) : 0; o.deep = Math.min(left, o.deep); return o;
};
export const markSize = (state, owner = PLAYER) => 1 + (luckOf(state, owner) ? POWERS : SKILLS).eye.per * level(state, owner, 'eye');

const woodcutter = (state, id) => {
  const u = state.units.get(id), b = u?.job ? state.buildings.get(u.job) : null;
  return u && u.owner === PLAYER && u.kind === 'peasant' && u.hp > 0 && b?.type === 'woodcutter' && b.worker === u.id ? u : null;
};
/** The woodcutter the player may step into at this hut, or null while he is on his way there or in danger. */
export const readyCutter = (state, b) => { const u = b?.type === 'woodcutter' && b.owner === PLAYER && b.worker ? woodcutter(state, b.worker) : null; return u && !u.fleeing && u.st !== 'douse' && u.st !== 'arrive' ? u : null; };

/** One step with walls, water and trunks in the way: slides along them. Both the simulation and the player's own view use it. */
export function pace(state, x, y, dx, dy, owner) {
  const r = CRAFT.body, free = (px, py) => tileCost(state, Math.floor(px), Math.floor(py), owner) > 0;
  const open = (px, py) => free(px - r, py - r) && free(px + r, py - r) && free(px - r, py + r) && free(px + r, py + r);
  const stuck = !open(x, y); // something was built where he stands: let him out
  let nx = x + dx, ny = y + dy;
  if (!stuck && !open(nx, ny)) { if (open(nx, y)) ny = y; else if (open(x, ny)) nx = x; else { nx = x; ny = y; } }
  if (nx < r || ny < r || nx > MAP_W - r || !Number.isFinite(nx + ny)) return [x, y];
  const need = CRAFT.trunk + r;
  for (let ty = Math.floor(ny) - 1; ty <= Math.floor(ny) + 1; ty++) for (let tx = Math.floor(nx) - 1; tx <= Math.floor(nx) + 1; tx++) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || state.map.terrain[idx(tx, ty)] !== TERRAIN.PALM) continue;
    const [px, py] = trunkAt(tx, ty), ex = nx - px, ey = ny - py, d = hypot(ex, ey);
    if (d >= need) continue;
    const qx = d > 1e-6 ? px + ex / d * need : px + need, qy = d > 1e-6 ? py + ey / d * need : py;
    if (stuck || open(qx, qy)) { nx = qx; ny = qy; } else return [x, y];
  }
  return [nx, ny];
}

// ---------- orders ----------
export function lead(state, id, on) {
  if (!on) { const u = state.units.get(id); if (u?.led && u.owner === PLAYER) release(state, u); return { ok: true }; }
  const u = woodcutter(state, id);
  if (!u || !readyCutter(state, state.buildings.get(u.job))) return { ok: false, reason: 'This woodcutter cannot follow you now.' };
  for (const o of state.units.values()) if (o.led && o.owner === PLAYER && o !== u) release(state, o);
  delete u.aid; u.fleeing = false;
  if (u.inside || u.entering) { if (u.door) [u.x, u.y] = u.door; u.inside = 0; u.entering = false; }
  if (!tileCost(state, Math.floor(u.x), Math.floor(u.y), PLAYER)) { const p = freeTileNear(state, u.x, u.y); if (p) [u.x, u.y] = p; }
  u.cart = 0; u.floorH = 0; u.wait = 0; setSt(u, 'led'); u.tree = -1; u.anim = 'idle';
  u.led = { x: u.x, y: u.y, dir: u.dir || 0, t: 0, blow: 0 };
  state.craft ||= {}; state.craft[PLAYER] ||= { wood: 0, cut: 0, felled: 0, lv: {} };
  if (on >= 2) { const c = state.craft[PLAYER]; c.haul = 1; c.heaps ||= []; c.level ||= 1; c.rolls ??= LEVEL.rolls; if (u.load > 0) u.mine = 1; if (on === 3) c.loot = 1; } // recordings from before the carrying say 1, from before heartwood in treasure palms 2
  return { ok: true };
}
function release(state, u) { // back to his own work; what he had on his shoulder he takes to the store
  delete u.led; u.anim = 'idle'; u.tree = -1;
  const c = state.craft?.[u.owner]; if (c?.haul) { leaveCrew(state, c, u); return; }
  setSt(u, u.load > 0 ? 'haul' : 'start');
}
export function stride(state, id, x, y, dir) {
  const u = woodcutter(state, id); if (!u?.led) return;
  const d = hypot(x - u.x, y - u.y), far = d > 3 ? 3 / d : 1; // never further than a few steps at once
  u.led.x = u.x + (x - u.x) * far; u.led.y = u.y + (y - u.y) * far; u.led.dir = dir; u.led.t = 0;
}
/** He has walked through a house and come out on another side. The battle does not know its rooms: it has let him wait before the door, and now he is where the player is. */
export function through(state, id, x, y) {
  const u = woodcutter(state, id); if (!u?.led || hypot(x - u.x, y - u.y) > CRAFT.through || !(tileCost(state, Math.floor(x), Math.floor(y), PLAYER) > 0)) return;
  u.x = u.led.x = x; u.y = u.led.y = y; u.led.t = 0;
}
/** One blow at the palm on tile i. clean: the edge met the mark. Answers how much wood it gave and whether the palm came down. */
export function hew(state, id, i, clean) {
  const u = woodcutter(state, id), L = u?.led; if (!L) return { ok: false };
  if (L && u.load > 0 && state.craft[PLAYER].haul) return { ok: false, reason: 'laden' };
  if (!(state.map.terrain[i] === TERRAIN.PALM && state.map.trees[i] > 0)) return { ok: false, reason: 'gone' };
  const [px, py] = trunkAt(i % MAP_W, (i / MAP_W) | 0);
  if (Math.min(hypot(u.x - px, u.y - py), hypot(L.x - px, L.y - py)) > CRAFT.reach + 0.25) return { ok: false, reason: 'far' };
  if (state.time < L.blow - 1e-6) return { ok: false, reason: 'soon' };
  L.blow = state.time + swingTime(state) * 0.75; L.t = 0; L.dir = atan2(py - u.y, px - u.x); L.work = 0.6;
  const c = state.craft[PLAYER], trees = state.map.trees, { deep, art, rest } = blowOf(state, i, clean); if (c.haul) c.rest = rest;
  trees[i] -= deep; const felled = trees[i] <= 0;
  const hit = !!clean && lucky(state); // the lucky mark is used up, or a new one may come
  if (hit) c.luck = 0; else if (clean && !lucky(state) && rand(state) < LUCK.chance + (c.haul ? POWERS.charm.per * units(c, 'charm') : 0)) c.luck = state.time + LUCK.seconds;
  c.run = clean ? (c.run || 0) + 1 : 0; if (!clean) c.flaw = i + 1;
  const pure = felled && c.flaw !== i + 1 ? 1 : 0; if (felled && !pure) c.flaw = 0;
  let cut = (deep + (felled ? CRAFT.crown + (c.haul ? POWERS.crown.per * units(c, 'crown') : 0) : 0)) * (1 + (c.haul ? POWERS.beat.per * units(c, 'beat') * Math.min(POWERS.beat.top, c.run) : 0) + (c.haul ? POWERS : SKILLS).back.per * level(state, PLAYER, 'back')); if (c.haul) { cut += c.crumb || 0; c.crumb = cut - Math.floor(cut + 1e-9); if (c.crumb < 0) c.crumb = 0; }
  const wood = (c.haul ? Math.floor(cut + 1e-9) : Math.round(cut)) + streakBonus(c.run) + (hit ? Math.floor(deep * (LUCK.times - 1 + (c.haul ? POWERS.touch.per * units(c, 'touch') : 0)) + 1e-9) : 0);
  if (felled) {
    setTerrain(state, i % MAP_W, (i / MAP_W) | 0, TERRAIN.SAND); c.felled++; openPalm(state, PLAYER, i); if (c.tech > 2) c.rush = state.time + TECH.rush;
    (state.palms ||= []).push([i, state.time + ECO.palmRegrow / regrowth(state, PLAYER) * (0.85 + rand(state) * 0.3)]);
    emit(state, { type: 'timber', x: px, y: py, owner: PLAYER });
  }
  if (c.haul) return { ok: true, wood, kept: wood, felled, left: trees[i], ...fallen(state, c, u, i, wood, felled, { run: c.run, felled: felled ? 1 : 0, pure, wood }), run: c.run, lucky: hit, art };
  c.wood += wood; c.cut += wood; const done = progress(c, { run: c.run, felled: felled ? 1 : 0, pure, wood });
  // the wood goes to the stockpile, as far as there is room; what he learned from it is his in any case
  const room = Math.max(0, storeCap(state, 'stockpile') - storeUsed(state, 'stockpile')), kept = Math.min(wood, Math.floor(room));
  if (kept > 0) {
    state.res.wood = (state.res.wood || 0) + kept; if (state.eco) state.eco.produced.wood = (state.eco.produced.wood || 0) + kept;
    let best = null, bd = 1e9;
    for (const b of state.buildings.values()) if (b.owner === PLAYER && b.type === 'stockpile') { const d = hypot(b.x - u.x, b.y - u.y) + (roomIn(state, b) >= kept ? 0 : 1000); if (d < bd) { bd = d; best = b; } }
    if (best) putIn(best, 'wood', kept);
  }
  return { ok: true, wood, kept, felled, left: trees[i], run: c.run, done, lucky: hit };
}
// ---------- the way to the stockpile ----------
// What the blows gave stays with the palm until it comes down, then it lies at its foot.
function fallen(state, c, u, i, wood, felled, now) {
  c.cut += wood; if (c.part && c.part.i !== i) dropPart(state, c, u);
  c.part ||= { i, n: 0 }; c.part.n += wood; if (felled) dropPart(state, c, u);
  practise(c, wood); const done = progress(c, now); deal(state, c, gives(state, c, u)); return { done };
}
const gives = (state, c, u) => (n) => { if (u) layDown(state, c, u.x, u.y, n); else c.wood += n; }; // wood as a gift lies at his feet
export function dropPart(state, c, u) {
  const p = c.part; if (!p) return; c.part = null;
  const [px, py] = trunkAt(p.i % MAP_W, (p.i / MAP_W) | 0), dx = u.x - px, dy = u.y - py, d = hypot(dx, dy) || 1, near = d < 1.2;
  // beside the stump, a step to his right; where that is no ground to stand on, at his feet
  const x = px + (near ? -dy / d * 0.42 + dx / d * 0.12 : 0.4), y = py + (near ? dx / d * 0.42 + dy / d * 0.12 : 0);
  if (tileCost(state, Math.floor(x), Math.floor(y), u.owner) > 0) layDown(state, c, x, y, p.n); else layDown(state, c, u.x, u.y, p.n);
}
export function layDown(state, c, x, y, n) {
  if (!(n > 0)) return;
  let to = null, most = 0.7; for (const h of c.heaps) { const d = hypot(h.x - x, h.y - y); if (d < most) { most = d; to = h; } }
  if (!to && c.heaps.length >= 40) to = c.heaps[0];
  if (to) to.n += n; else c.heaps.push({ id: c.last = (c.last || 0) + 1, x, y, n });
}
export function takeUp(c, h, n) { h.n -= n; if (h.n < 1e-6) c.heaps.splice(c.heaps.indexOf(h), 1); return n; }
/** The heap he can bend down to, or null. */
export function heapNear(c, x, y, far = CRAFT.hand) { let best = null; for (const h of c?.heaps || []) { const d = hypot(h.x - x, h.y - y); if (d < far) { far = d; best = h; } } return best; }
/** on: takes wood on his shoulder; else puts it down. */
export function lift(state, id, on) {
  const u = woodcutter(state, id), c = state.craft?.[PLAYER]; if (!u?.led || !c?.haul) return { ok: false };
  if (!on) { if (!(u.load > 0)) return { ok: false }; layDown(state, c, u.x, u.y, u.load); u.load = 0; u.carrying = null; delete u.mine; return { ok: true }; }
  const room = carryMost(state) - (u.load || 0), h = heapNear(c, u.x, u.y, CRAFT.hand + 0.25) || heapNear(c, u.led.x, u.led.y, CRAFT.hand + 0.25);
  if (!h) return { ok: false, reason: 'far' }; if (room < 1) return { ok: false, reason: 'full' };
  const n = takeUp(c, h, Math.min(h.n, room)); u.load = (u.load || 0) + n; u.carrying = 'wood'; u.mine = 1; return { ok: true, n };
}
/** The stockpile nearest to him, and how far its edge is. */
export function storeNear(state, x, y, owner = PLAYER) {
  let best = null, d = 1e9;
  for (const b of state.buildings.values()) if (b.owner === owner && b.type === 'stockpile') { const e = hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)); if (e < d) { d = e; best = b; } }
  return best && { b: best, d };
}
// He walks up to it with wood on his shoulder: stored as far as there is room, but he learns from all of it.
function unload(state, u, c) {
  const at = storeNear(state, u.x, u.y, u.owner); if (!at || at.d > CRAFT.hand * 0.6) return;
  const n = u.load, kept = Math.min(n, Math.max(0, Math.floor(storeCap(state, 'stockpile') - storeUsed(state, 'stockpile'))));
  if (kept > 0) { state.res.wood = (state.res.wood || 0) + kept; if (state.eco) state.eco.produced.wood = (state.eco.produced.wood || 0) + kept; putIn(at.b, 'wood', kept); }
  emit(state, { type: 'deliver', res: 'wood', x: u.x, y: u.y });
  learnFrom(state, u.owner, n); c.own = (c.own || 0) + n; c.lost = (c.lost || 0) + n - kept; u.load = 0; u.carrying = null; delete u.mine;
}
/** Wood he felled has reached the stockpile, on whoever's back: his to spend on the bench. */
export function learnFrom(state, owner, n) { const c = state.craft?.[owner]; if (c) { c.wood += n; c.home = (c.home || 0) + n; } }

export function hone(state, k) {
  const c = craftOf(state);
  if (c?.haul && k === 'help') {
    const h = HELP[(c.help || 0) + 1]; if (!h) return { ok: false, reason: 'You have all the help there is.' };
    if (c.cut < h.opens) return { ok: false, reason: `Cut ${h.opens - c.cut} more wood first.` };
    if (c.wood < h.cost) return { ok: false, reason: `Bring in ${Math.ceil(h.cost - c.wood)} more wood first.` };
    c.wood -= h.cost; c.help = (c.help || 0) + 1; return { ok: true, level: c.help };
  }
  if (c?.haul) { let u = null; for (const o of state.units.values()) if (o.led && o.owner === PLAYER) u = o; const r = choose(state, c, k, gives(state, c, u)) || earn(state, c, k); if (r) return r; }
  if (c && Object.hasOwn(MASTERY, k)) {
    if (!mastered(state) || c.way) return { ok: false, reason: c.way ? 'You have chosen already.' : 'Reach every goal first.' };
    c.way = k; return { ok: true };
  }
  const cost = !c?.haul && Object.hasOwn(SKILLS, k) ? nextCost(state, k) : null;
  if (!c || cost === null) return { ok: false, reason: 'Nothing more to learn here.' };
  if (!isOpen(state, k)) return { ok: false, reason: `Cut ${OPENS[k] - c.cut} more wood to learn this.` };
  if (c.wood < cost) return { ok: false, reason: `${c.haul ? 'Bring in' : 'Cut'} ${Math.ceil(cost - c.wood)} more wood first.` };
  c.wood -= cost; c.lv[k] = level(state, PLAYER, k) + 1;
  return { ok: true, level: c.lv[k] };
}

// ---------- every tick, for the one the player leads (economy.js) ----------
export function stepLed(state, u, dt) {
  const L = u.led; L.t += dt;
  if (L.t > CRAFT.forget) { release(state, u); return; } // the player is gone: a closed window, a battle loaded again
  const c = state.craft?.[u.owner]; if (c?.haul) { if (u.load > 0) unload(state, u, c); if (c.help) callCrew(state, c, u, dt); c.hunt = (c.hunt || 0) - dt; if (c.hunt <= 0) { c.hunt = 2; hideFinds(state, c, u); ripen(state, c, u, 2); deal(state, c, gives(state, c, u)); } }
  const dx = L.x - u.x, dy = L.y - u.y, d = hypot(dx, dy), most = ledSpeed(state, u.owner) * 1.15 * dt;
  u.dir = L.dir; if (L.work > 0) L.work -= dt;
  if (d > 0.01) {
    const s = Math.min(1, most / d), [x, y] = pace(state, u.x, u.y, dx * s, dy * s, u.owner);
    const went = hypot(x - u.x, y - u.y); u.x = x; u.y = y;
    u.anim = L.work > 0 ? 'work' : went > most * 0.2 ? 'walk' : 'idle';
  } else u.anim = L.work > 0 ? 'work' : 'idle';
}
/** For the checksum that keeps online battles together. */
export function craftMark(state, put) {
  for (const o of Object.keys(state.craft || {})) { const c = state.craft[o]; put(+o); put(c.wood); put(c.cut); put(c.felled); put(c.run || 0); put(c.flaw || 0); put(c.task || 0); put(c.got || 0); put(c.luck || 0); put(Object.keys(MASTERY).indexOf(c.way)); for (const k of Object.keys(SKILLS)) put(c.lv[k] || 0);
    if (c.haul) { toolMark(c, put); luckMark(c, put); put(c.help || 0); put(c.home || 0); put(c.part ? c.part.n + c.part.i * 1e3 : -1); for (const h of c.heaps) { put(h.id); put(h.n); put(h.x * 1e4); put(h.y * 1e4); } for (const m of c.train || []) { put(m.x * 1e4); put(m.y * 1e4); put(m.load); } } }
}
