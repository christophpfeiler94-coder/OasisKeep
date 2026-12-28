// Woodcraft: the player steps into one of his woodcutters, fells palms with his own hands and spends the wood he has cut on
// better tools and skills. Every woodcutter of his house works with them from then on, until the battle is over.
// This is the simulation's half; the view through his eyes is ui-woodcutter.js. Everything a player does here goes through
// orders.js (lead, stride, hew, hone), so recordings and online battles carry it like any other order.
// state.craft[owner] = { wood: cut by hand and not spent, cut: in all, felled, lv: { axe, arms, ... }, run: clean cuts in a row,
// flaw: the palm that last took a poor blow, + 1, task: which of TASKS he is at, got: how far in it,
// luck: until when a lucky mark waits, way: the mastery he chose }. It is there only once
// somebody has stepped into a woodcutter, so battles from before this play on unchanged.
import { atan2, hypot } from './dmath.js';
import { PLAYER, TERRAIN, UNITS, MAP_W } from './defs.js';
import { idx, tileCost, trunkAt, storeCap, storeUsed, setTerrain, emit, freeTileNear, rand } from './core.js';
import { ECO, setSt } from './economy.js';
import { putIn, roomIn } from './stores.js';

export const CRAFT = {
  stride: 1.05,       // how he walks when the player leads him: times a peasant's pace
  body: 0.13,         // how wide he is, for walls and trunks
  trunk: 0.13,        // how thick a palm is at his height
  reach: 0.44,        // from him to the middle of the trunk
  swing: 0.95,        // seconds from one blow to the next, with the first axe
  clean: 1.5,         // a blow on the mark goes this much deeper
  crown: 6,           // wood from the crown, when the palm comes down
  forget: 30,         // seconds without a word from the player before he goes back to his own work
};
// cost: in wood cut by hand. hand: what a level does in the player's hands, crew: what it does for all his woodcutters
export const SKILLS = {
  axe:  { label: 'Better axe', icon: '🪓', cost: [20, 45, 90, 170, 300], names: ['Worn axe', 'Iron axe', 'Steel axe', 'Broad axe', 'Damascus axe', "Master's axe"],
    bite: [3, 4, 5, 6, 8, 12], crew: 0.2, hand: 'Bites deeper', all: 'Woodcutters fell 20% faster' },
  arms: { label: 'Strong arms', icon: '💪', cost: [25, 50, 95, 165, 280], per: 0.14, crew: 0.1, hand: 'Swing 14% faster', all: 'Woodcutters fell 10% faster' },
  back: { label: 'Broad back', icon: '🎒', cost: [25, 55, 110, 200, 340], per: 0.2, crew: 2, hand: '20% more wood from every blow', all: 'Woodcutters carry 2 more wood a trip' },
  feet: { label: 'Swift feet', icon: '🥾', cost: [15, 35, 70, 125, 210], per: 0.08, crew: 0.08, hand: 'Walk 8% faster', all: 'Woodcutters walk 8% faster' },
  eye:  { label: 'Keen eye', icon: '🎯', cost: [20, 40, 80, 140, 230], per: 0.22, crew: 0.15, hand: 'A larger mark to aim at', all: 'Palms your men fell grow back 15% sooner' },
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
  swift:  { label: 'Swift crew', icon: '⚡', pace: 0.4, load: 0, all: 'Woodcutters fell 40% faster' },
  strong: { label: 'Strong crew', icon: '🐂', pace: 0, load: 4, all: 'Woodcutters carry 4 more wood a trip' },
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
  c.task = (c.task || 0) + 1; c.got = 0; c.wood += t.gift; return t;
}
const level = (state, owner, k) => state.craft?.[owner]?.lv[k] || 0;
export const craftLevel = level;
export const craftOf = (state, owner = PLAYER) => state.craft?.[owner] || null;
export const nextCost = (state, k, owner = PLAYER) => SKILLS[k].cost[level(state, owner, k)] ?? null;

// ---------- what every woodcutter of the house has from it (economy.js) ----------
export const crewPace = (state, owner) => state.craft ? 1 + SKILLS.axe.crew * level(state, owner, 'axe') + SKILLS.arms.crew * level(state, owner, 'arms') + (masteryOf(state, owner)?.pace || 0) : 1;
export const crewLoad = (state, owner) => state.craft ? SKILLS.back.crew * level(state, owner, 'back') + (masteryOf(state, owner)?.load || 0) : 0;
export const crewStride = (state, u) => state.craft && level(state, u.owner, 'feet') && state.buildings.get(u.job)?.type === 'woodcutter' ? 1 + SKILLS.feet.crew * level(state, u.owner, 'feet') : 1;
export const regrowth = (state, owner) => state.craft ? 1 + SKILLS.eye.crew * level(state, owner, 'eye') : 1;

// ---------- what the player has from it ----------
export const bite = (state, owner = PLAYER) => SKILLS.axe.bite[level(state, owner, 'axe')];
export const swingTime = (state, owner = PLAYER) => CRAFT.swing / (1 + SKILLS.arms.per * level(state, owner, 'arms'));
export const ledSpeed = (state, owner = PLAYER) => UNITS.peasant.speed * CRAFT.stride * (1 + SKILLS.feet.per * level(state, owner, 'feet'));
export const markSize = (state, owner = PLAYER) => 1 + SKILLS.eye.per * level(state, owner, 'eye');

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
  if (!on) { const u = state.units.get(id); if (u?.led && u.owner === PLAYER) release(u); return { ok: true }; }
  const u = woodcutter(state, id);
  if (!u || !readyCutter(state, state.buildings.get(u.job))) return { ok: false, reason: 'This woodcutter cannot follow you now.' };
  for (const o of state.units.values()) if (o.led && o.owner === PLAYER && o !== u) release(o);
  if (u.inside || u.entering) { if (u.door) [u.x, u.y] = u.door; u.inside = 0; u.entering = false; }
  if (!tileCost(state, Math.floor(u.x), Math.floor(u.y), PLAYER)) { const p = freeTileNear(state, u.x, u.y); if (p) [u.x, u.y] = p; }
  u.cart = 0; u.floorH = 0; u.wait = 0; setSt(u, 'led'); u.tree = -1; u.anim = 'idle';
  u.led = { x: u.x, y: u.y, dir: u.dir || 0, t: 0, blow: 0 };
  state.craft ||= {}; state.craft[PLAYER] ||= { wood: 0, cut: 0, felled: 0, lv: {} };
  return { ok: true };
}
function release(u) { // back to his own work; what he had on his shoulder he takes to the store
  delete u.led; u.anim = 'idle'; u.tree = -1; setSt(u, u.load > 0 ? 'haul' : 'start');
}
export function stride(state, id, x, y, dir) {
  const u = woodcutter(state, id); if (!u?.led) return;
  const d = hypot(x - u.x, y - u.y), far = d > 3 ? 3 / d : 1; // never further than a few steps at once
  u.led.x = u.x + (x - u.x) * far; u.led.y = u.y + (y - u.y) * far; u.led.dir = dir; u.led.t = 0;
}
/** One blow at the palm on tile i. clean: the edge met the mark. Answers how much wood it gave and whether the palm came down. */
export function hew(state, id, i, clean) {
  const u = woodcutter(state, id), L = u?.led; if (!L) return { ok: false };
  if (!(state.map.terrain[i] === TERRAIN.PALM && state.map.trees[i] > 0)) return { ok: false, reason: 'gone' };
  const [px, py] = trunkAt(i % MAP_W, (i / MAP_W) | 0);
  if (Math.min(hypot(u.x - px, u.y - py), hypot(L.x - px, L.y - py)) > CRAFT.reach + 0.25) return { ok: false, reason: 'far' };
  if (state.time < L.blow - 1e-6) return { ok: false, reason: 'soon' };
  L.blow = state.time + swingTime(state) * 0.75; L.t = 0; L.dir = atan2(py - u.y, px - u.x); L.work = 0.6;
  const c = state.craft[PLAYER], trees = state.map.trees, deep = Math.min(trees[i], Math.round(bite(state) * (clean ? CRAFT.clean : 1)));
  trees[i] -= deep; const felled = trees[i] <= 0;
  const hit = !!clean && lucky(state); // the lucky mark is used up, or a new one may come
  if (hit) c.luck = 0; else if (clean && !lucky(state) && rand(state) < LUCK.chance) c.luck = state.time + LUCK.seconds;
  c.run = clean ? (c.run || 0) + 1 : 0; if (!clean) c.flaw = i + 1;
  const pure = felled && c.flaw !== i + 1 ? 1 : 0; if (felled && !pure) c.flaw = 0;
  const wood = Math.round((deep + (felled ? CRAFT.crown : 0)) * (1 + SKILLS.back.per * level(state, PLAYER, 'back'))) + streakBonus(c.run) + (hit ? deep * (LUCK.times - 1) : 0);
  if (felled) {
    setTerrain(state, i % MAP_W, (i / MAP_W) | 0, TERRAIN.SAND); c.felled++;
    (state.palms ||= []).push([i, state.time + ECO.palmRegrow / regrowth(state, PLAYER) * (0.85 + rand(state) * 0.3)]);
    emit(state, { type: 'timber', x: px, y: py, owner: PLAYER });
  }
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
export function hone(state, k) {
  const c = craftOf(state);
  if (c && Object.hasOwn(MASTERY, k)) {
    if (!mastered(state) || c.way) return { ok: false, reason: c.way ? 'You have chosen already.' : 'Reach every goal first.' };
    c.way = k; return { ok: true };
  }
  const cost = Object.hasOwn(SKILLS, k) ? nextCost(state, k) : null;
  if (!c || cost === null) return { ok: false, reason: 'Nothing more to learn here.' };
  if (!isOpen(state, k)) return { ok: false, reason: `Cut ${OPENS[k] - c.cut} more wood to learn this.` };
  if (c.wood < cost) return { ok: false, reason: `Cut ${cost - c.wood} more wood first.` };
  c.wood -= cost; c.lv[k] = level(state, PLAYER, k) + 1;
  return { ok: true, level: c.lv[k] };
}

// ---------- every tick, for the one the player leads (economy.js) ----------
export function stepLed(state, u, dt) {
  const L = u.led; L.t += dt;
  if (L.t > CRAFT.forget) { release(u); return; } // the player is gone: a closed window, a battle loaded again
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
  for (const o of Object.keys(state.craft || {})) { const c = state.craft[o]; put(+o); put(c.wood); put(c.cut); put(c.felled); put(c.run || 0); put(c.flaw || 0); put(c.task || 0); put(c.got || 0); put(c.luck || 0); put(Object.keys(MASTERY).indexOf(c.way)); for (const k of Object.keys(SKILLS)) put(c.lv[k] || 0); }
}
