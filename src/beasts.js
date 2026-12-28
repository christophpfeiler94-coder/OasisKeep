// The beasts of the Animal Trainer (the camel yard of older battles): war elephants, pack camels (economy.js) and the Ramlak, the
// blind burrower of the deep sand. This file holds what is the Ramlak's own: the spice it digs for, and its tunnels.
//
// Spice. Caravans have crossed these dunes for a thousand years and lost loads in every storm: saffron, cinnamon, cardamom and
// sumac, sealed in jars under the sand. A Ramlak smells them. It works the ground round its post cell by cell and carries what it
// finds to the granary. A cell that has been worked needs time before the wind lays bare something new; plain sand gives less
// than a dune, but it always gives something, so nobody can run out of ground.
//
// Tunnels. Sent under a wall, a Ramlak leaves the map (state.units) and bores in a straight line to where it was told to come up.
// The sand heaves over it, so whoever stands above can see it come and strike at it; near a foe's buildings his watch gives the
// alarm. Then both mouths stand open for a while and men on foot can go through, one after the other, either way. Rock, water and
// the deep footings of towers, gates and keeps stop it. Enemy soldiers who hold a mouth bring it down.
//
// Battles from before it (recordings below state.roster 14) have no state.beasts, and nothing here applies to them; a save is
// brought up to date when it is opened (openBeasts, save.js).
//   state.beasts   { worked: per cell of CELL x CELL tiles, until when it is spent }
//   state.tunnels  [{ id, owner, x, y, tx, ty, len, dug, open, until, worm, men: [{ u, to, at }], next: [a, b], siege: [a, b], alarm }]
import { MAP_W as W, MAP_H as H, TERRAIN, PLAYER, UNITS, BUILDINGS } from './defs.js';
import { idx, inBounds, buildingAt, tileCost, foe, isHuman, asHuman, humansOf, pushMsg, emit, storeCap, storeUsed } from './core.js';
import { duneBody } from './dunes.js';
import { atan2, cos, hypot, sin } from './dmath.js';
import { declined } from './config.js';

export const SPICE = {
  cell: 4,        // side of a worked cell, in tiles
  reach: 30,      // tiles from its post it goes by itself
  time: 13,       // seconds at one cell
  dune: 5,        // what a cell gives, on a dune
  sand: 3,        //   and on plain sand
  rest: 200,      // seconds before it gives again
  prefer: 12,     // tiles it goes further for a dune
  home: .25,      // what a merchant's house uses in a month
  serves: 40,     // people a rival's Animal Trainer brings spice for
  worth: 60,      // gold for five loads, paid back where it is switched off
  each: 2,        // Ramlaks an Animal Trainer has room for
};
export const TUNNEL = {
  least: 4, reach: 40, // tiles, from the beast to where it comes up
  speed: .75,     // tiles a second it bores
  open: 90,       // seconds both mouths stay open
  room: 24,       // men in it at a time
  gap: .4,        // seconds between two men at one mouth
  walk: .8,       // of a man's pace on open ground
  mouth: 1.4,     // tiles from which he climbs in
  keep: 7,        // no way up nearer to a foe's keep than this
  heard: 9,       // tiles from a foe's building at which his watch hears it
  strike: 1.4,    // tiles from the heave at which soldiers can hurt it
  blow: 9,        // health a second each of them costs it
  turn: .35,      // share of its health at which it turns back
  fall: 6,        // seconds enemy soldiers must hold a mouth to bring it down
  hole: 2.9,      // tiles from its middle to the hole it goes into or has come out of (tools/living/ramlak.py)
  hurt: .3,       // health the men inside lose when it falls in
};
const C = SPICE.cell, CW = Math.ceil(W / C), CH = Math.ceil(H / C);
const far = (ax, ay, bx, by) => hypot(ax - bx, ay - by);
const say = (state, owner, text, kind) => { if (owner === PLAYER) pushMsg(state, text, kind); };

// ---------- which rules a battle has ----------
const trainer = (state) => !state.allow || state.allow.has('camelyard');
export const trained = (state) => !!state.beasts && trainer(state);           // elephants and Ramlaks come from the Animal Trainer
export const spiced = (state) => trained(state) && !declined('units', 'sandworm') && !declined('buildings', 'camelyard'); // merchants' houses ask for spice
export const elephantHome = (state) => (trained(state) ? 'camelyard' : 'stables');
export function layBeasts(state) { state.beasts = { worked: new Float64Array(CW * CH) }; }
// A battle from before the Ramlak: its merchants' houses find some spice in the stores, enough to train one before it runs out.
export function openBeasts(state) {
  layBeasts(state);
  if (!spiced(state)) return;
  for (const o of humansOf(state)) {
    let fine = 0; for (const b of state.buildings.values()) if (b.owner === o && b.type === 'hovel' && b.stage === 3) fine++;
    if (fine) asHuman(state, o, () => { state.res.spice = (state.res.spice || 0) + 5 + Math.ceil(fine * SPICE.home * 12); });
  }
}
export function wormsOf(state, owner) {
  let n = 0; for (const u of state.units.values()) if (u.owner === owner && u.kind === 'sandworm' && u.hp > 0) n++;
  for (const t of state.tunnels || []) if (t.owner === owner && t.worm) n++;
  return n;
}

// ---------- spice ----------
// the deepest sand of a cell that nothing stands on: { x, y, dune }, or null where there is none
function ground(state, c) {
  const { map } = state, x0 = c % CW * C, y0 = Math.floor(c / CW) * C; let best = -1, top = -1;
  for (let y = y0; y < Math.min(H - 1, y0 + C); y++) for (let x = x0; x < Math.min(W - 1, x0 + C); x++) {
    const i = idx(x, y); if (!x || !y || map.occ[i] || map.terrain[i] !== TERRAIN.SAND) continue;
    const h = duneBody(map, i) ? 1 + map.dune.h[i] : 0; if (h > top) { top = h; best = i; }
  }
  return best < 0 ? null : { x: best % W + .5, y: Math.floor(best / W) + .5, dune: top > 0 };
}
function choose(state, u) {
  const { worked } = state.beasts, taken = new Set(), r = Math.ceil(SPICE.reach / C), cx = Math.floor(u.hx / C), cy = Math.floor(u.hy / C);
  for (const o of state.units.values()) if (o !== u && o.hc && o.kind === 'sandworm') taken.add(o.hc);
  let best = 0, bd = Infinity;
  for (let y = Math.max(0, cy - r); y <= Math.min(CH - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(CW - 1, cx + r); x++) {
    const c = y * CW + x; if (worked[c] > state.time || taken.has(c + 1)) continue;
    const mx = (x + .5) * C, my = (y + .5) * C, post = far(u.hx, u.hy, mx, my); if (post > SPICE.reach) continue;
    const d = far(u.x, u.y, mx, my) * .5 + post; if (d >= bd) continue;
    const g = ground(state, c); if (!g) continue;
    const cost = d + (g.dune ? 0 : SPICE.prefer); if (cost < bd) { bd = cost; best = c + 1; }
  }
  return best;
}
const roomFor = (state, owner) => !isHuman(state, owner) || asHuman(state, owner, () => storeUsed(state, 'granary') < storeCap(state, 'granary'));
function nearestStore(state, u) {
  let best = null, bd = Infinity;
  for (const b of state.buildings.values()) if (b.type === 'granary' && b.owner === u.owner) { const d = far(u.x, u.y, b.x + b.w / 2, b.y + b.h / 2); if (d < bd) { bd = d; best = b; } }
  return best;
}
// What it does for the next dt seconds while it holds its post (military.js): null (nothing), { x, y, go, key, near } while it has to
// get there, or { x, y } while it digs. `found`: it has just come up with spice; `store`: it has just brought it home; `full`: nowhere to put it.
export function harvest(state, u, dt) {
  if (!state.beasts) return null;
  if (u.load > 0 && !u.hc) {
    const b = nearestStore(state, u);
    if (!b) return u.hw === 1 ? null : (u.hw = 1, { full: 'store' });
    const x = Math.max(b.x - .4, Math.min(b.x + b.w + .4, u.x)), y = Math.max(b.y - .4, Math.min(b.y + b.h + .4, u.y));
    if (far(u.x, u.y, x, y) > 1.1) return { x: b.x + b.w / 2, y: b.y + b.h / 2, go: true, near: true, key: 9300000 + b.id };
    if (!roomFor(state, u.owner)) return u.hw === 2 ? null : (u.hw = 2, { full: 'room' });
    const n = u.load; u.load = 0; u.carrying = null; u.hw = 0;
    if (isHuman(state, u.owner)) asHuman(state, u.owner, () => { state.res.spice = (state.res.spice || 0) + n; if (state.eco?.produced) state.eco.produced.spice = (state.eco.produced.spice || 0) + n; });
    return { x: u.x, y: u.y, store: n };
  }
  if (!u.hc) {
    u.hw = Math.min(0, u.hw || 0) + dt; if (u.hw < 0) return null;
    u.hc = choose(state, u); u.ht = 0; u.hw = 0; if (!u.hc) { u.hw = -2; return null; }
  }
  const c = u.hc - 1, g = state.beasts.worked[c] > state.time ? null : ground(state, c);
  if (!g) { u.hc = 0; return null; }
  if (far(u.x, u.y, g.x, g.y) > .7) return { x: g.x, y: g.y, go: true, key: 9200000 + u.hc };
  u.ht = (u.ht || 0) + dt;
  if (u.ht < SPICE.time) return { x: g.x, y: g.y };
  state.beasts.worked[c] = state.time + SPICE.rest; u.hc = 0; u.ht = 0;
  u.load = g.dune ? SPICE.dune : SPICE.sand; u.carrying = 'spice';
  return { x: g.x, y: g.y, found: u.load };
}
// it cannot get there: that cell is left alone for a while
export function giveUpCell(state, u) { if (u.hc) state.beasts.worked[u.hc - 1] = state.time + 60; else u.hw = 1; u.hc = 0; u.ht = 0; }
export const dropCell = (u) => { u.hc = 0; u.ht = 0; u.hw = 0; }; // new orders; what it carries it keeps

// ---------- tunnels ----------
const DEEP = { keep: 1, tower: 1, watchtower: 1, bastion: 1, gatehouse: 1, greatgate: 1 }; // footings that go down to the rock
const NO = (reason) => ({ ok: false, reason });
export const mouths = (t) => [[t.x, t.y], [t.tx, t.ty]];
export const headOf = (t) => { const k = t.len ? t.dug / t.len : 1; return { x: t.x + (t.tx - t.x) * k, y: t.y + (t.ty - t.y) * k }; };
const bare = (state, x, y) => inBounds(x, y) && !state.map.occ[idx(x, y)] && (state.map.terrain[idx(x, y)] === TERRAIN.SAND || state.map.terrain[idx(x, y)] === TERRAIN.FERTILE);
// can a tunnel be driven from (x, y) to (tx, ty)? { ok, len, reason }. The UI asks it while the player aims.
export function tunnelInfo(state, owner, x, y, tx, ty) {
  if (!state.beasts) return NO('Not known in this battle');
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) return NO('Choose where it comes up');
  tx = Math.floor(tx) + .5; ty = Math.floor(ty) + .5; const len = far(x, y, tx, ty);
  if (!bare(state, Math.floor(tx), Math.floor(ty))) return NO('It can only come up through open sand or soil');
  if (len < TUNNEL.least) return NO('Too near: it needs a few tiles to go down');
  if (len > TUNNEL.reach) return NO(`Too far: a tunnel can be ${TUNNEL.reach} tiles long`);
  for (const L of state.lords) if (foe(state, owner, L.owner)) {
    const k = state.buildings.get(state.keepId[L.owner]);
    if (k && hypot(Math.max(k.x - tx, 0, tx - k.x - k.w), Math.max(k.y - ty, 0, ty - k.y - k.h)) < TUNNEL.keep) return NO('Too near the keep: its foundations fill the ground');
  }
  for (const t of state.tunnels || []) for (const [a, b] of mouths(t)) if (far(a, b, tx, ty) < 2) return NO('There is a tunnel there already');
  const n = Math.ceil(len * 4);
  for (let i = 1; i <= n; i++) {
    const a = Math.floor(x + (tx - x) * i / n), b = Math.floor(y + (ty - y) * i / n), t = state.map.terrain[idx(a, b)];
    if (t === TERRAIN.ROCK) return NO('Solid rock lies in the way');
    if (t === TERRAIN.WATER) return NO('Water would flood the tunnel');
    const h = buildingAt(state, a, b); if (!h) continue;
    if (DEEP[h.type] && foe(state, owner, h.owner)) return NO(`The deep footings of a ${BUILDINGS[h.type].label.toLowerCase()} lie in the way`);
    if (h.type === 'canal' && h.dug >= 1 || h.type === 'reservoir') return NO('Water would flood the tunnel');
  }
  return { ok: true, len, x: tx, y: ty };
}
const diggers = (state, ids) => ids.map((id) => state.units.get(id)).filter((u) => u && u.kind === 'sandworm' && u.hp > 0 && !u.routUntil);
// which of these beasts would dig: the one that is nearest to the spot and has a way
export function bestDigger(state, ids, x, y) {
  let best = null, info = NO('Select a Ramlak'), bd = Infinity;
  for (const u of diggers(state, ids)) {
    const i = tunnelInfo(state, u.owner, u.x, u.y, x, y); if (i.ok ? i.len < bd : !best) info = i;
    if (i.ok && i.len < bd) { bd = i.len; best = u; }
  }
  return { ...info, worm: best };
}
export function orderBurrow(state, ids, x, y, clear) {
  const i = bestDigger(state, ids, x, y), u = i.worm; if (!u) return NO(i.reason);
  clear(u); state.units.delete(u.id); u.path = null; u.anim = 'idle';
  const d = atan2(i.y - u.y, i.x - u.x), hx = u.x + cos(d) * TUNNEL.hole, hy = u.y + sin(d) * TUNNEL.hole, ahead = bare(state, Math.floor(hx), Math.floor(hy));
  u.dir = d; const x0 = ahead ? hx : u.x, y0 = ahead ? hy : u.y;
  state.beasts.seq = (state.beasts.seq || 0) + 1;
  (state.tunnels ||= []).push({ id: state.beasts.seq, owner: u.owner, x: x0, y: y0, tx: i.x, ty: i.y, len: far(x0, y0, i.x, i.y), dug: 0, open: false, until: 0, worm: u, men: [], next: [0, 0], siege: [0, 0], alarm: 0 });
  emit(state, { type: 'burrow', x: x0, y: y0, owner: u.owner, id: u.id, dir: d });
  return { ok: true, id: state.beasts.seq, worm: u.id, time: i.len / TUNNEL.speed };
}
export const canCrawl = (u) => { const d = UNITS[u.kind]; return u.kind !== 'peasant' && !d.siege && !d.mounted && !d.big; };
export function tunnelAt(state, x, y, r = 1.2) { // the open mouth nearest to a point: { t, end }
  let best = null, bd = r;
  for (const t of state.tunnels || []) if (t.open) mouths(t).forEach(([a, b], end) => { const d = far(a, b, x, y); if (d < bd) { bd = d; best = { t, end }; } });
  return best;
}
export const mouthOn = (state, x, y) => !!state.tunnels && state.tunnels.some((t) => t.open && mouths(t).some(([a, b]) => Math.floor(a) === x && Math.floor(b) === y)); // nobody builds on it
// send men through: move(state, ids, x, y) walks them there
export function orderCrawl(state, ids, id, end, move) {
  const t = (state.tunnels || []).find((q) => q.id === id); if (!t || !t.open) return NO('That tunnel has fallen in');
  const go = ids.map((q) => state.units.get(q)).filter((u) => u && u.owner === t.owner && canCrawl(u)); if (!go.length) return NO('Only your men on foot fit into the tunnel');
  const [x, y] = mouths(t)[end ? 1 : 0]; move(state, go.map((u) => u.id), x, y);
  for (const u of go) { u.tn = t.id; u.te = end ? 1 : 0; u.dx = x; u.dy = y; }
  return { ok: true, n: go.length, left: ids.length - go.length, ids: go.map((u) => u.id) };
}
// a place to stand beside a mouth, a little further on for each man
function landing(state, t, end, u, k) {
  const [x, y] = mouths(t)[end];
  for (let i = 0; i < 24; i++) {
    const a = (k + i) * 2.39996, r = .7 + .16 * ((k + i) % 12), px = x + cos(a) * r, py = y + sin(a) * r;
    if (inBounds(Math.floor(px), Math.floor(py)) && tileCost(state, Math.floor(px), Math.floor(py), u.owner) > 0) return [px, py];
  }
  return [x, y];
}
// the beast comes up and out over the sand: straight on if there is room, else to a side, else it stays on the hole
function emerge(state, t, end, hold) {
  const u = t.worm, [x, y] = mouths(t)[end], on = atan2(t.ty - t.y, t.tx - t.x) + (end ? 0 : Math.PI); t.worm = null;
  const free = (a) => [.5, 1, 1.5, 2.2, 2.9].every((r) => { const px = Math.floor(x + cos(a) * r), py = Math.floor(y + sin(a) * r); return inBounds(px, py) && tileCost(state, px, py, u.owner) > 0; });
  const turn = [0, .7, -.7, 1.5, -1.5, 2.3, -2.3, 3.1].find((q) => free(on + q)), d = on + (turn || 0), far = turn === undefined ? 0 : TUNNEL.hole;
  surface(state, u, x + cos(d) * far, y + sin(d) * far, hold); u.dir = d; u.hw = -4; // it rests before it looks for spice
  emit(state, { type: 'erupt', x, y, id: u.id, dir: d, owner: u.owner });
}
function surface(state, u, x, y, hold) { u.x = x; u.y = y; u.path = null; u.tn = 0; state.units.set(u.id, u); hold(u); }
// it falls in: whoever is inside digs himself out where he went in, hurt
function collapse(state, t, hold, text) {
  t.gone = true;
  t.men.forEach((m, k) => { const [x, y] = landing(state, t, 1 - m.to, m.u, k); m.u.hp = Math.max(1, m.u.hp - m.u.maxHp * TUNNEL.hurt); m.u.lastHit = state.time; surface(state, m.u, x, y, hold); });
  t.men = [];
  mouths(t).forEach(([x, y]) => emit(state, { type: 'cavein', x, y, owner: t.owner }));
  if (text) say(state, t.owner, text, 'bad');
}
const fights = (u) => UNITS[u.kind].dmg > 0 && !UNITS[u.kind].siege && u.kind !== 'peasant' && u.hp > 0 && !u.routUntil && !u.tw && !u.wl;
function count(state, x, y, r, test) { let n = 0; for (const u of state.units.values()) if (far(u.x, u.y, x, y) <= r && test(u)) n++; return n; }
function alarm(state, t, x, y) { // whose watch hears it?
  for (const b of state.buildings.values()) {
    if (t.alarm >> b.owner & 1 || !foe(state, t.owner, b.owner) || b.type === 'road' || b.type === 'canal') continue;
    if (far(x, y, b.x + b.w / 2, b.y + b.h / 2) > TUNNEL.heard) continue;
    t.alarm |= 1 << b.owner;
    say(state, b.owner, 'The ground is heaving: a Ramlak is tunnelling towards your walls! Soldiers who stand over it can drive it back.', 'bad');
    emit(state, { type: 'rumble', x, y, owner: b.owner });
  }
}
// hold(u): he stands where he is, without orders (military.js)
export function stepTunnels(state, dt, hold) {
  const list = state.tunnels; if (!list?.length) return;
  for (const t of list) {
    if (!state.buildings.has(state.keepId[t.owner])) { t.gone = true; continue; } // a fallen lord's beasts and men scatter
    if (!t.open) {
      t.dug = Math.min(t.len, t.dug + TUNNEL.speed * dt); const h = headOf(t); t.worm.x = h.x; t.worm.y = h.y;
      alarm(state, t, h.x, h.y);
      const n = count(state, h.x, h.y, TUNNEL.strike, (u) => foe(state, t.owner, u.owner) && fights(u));
      if (n) { t.worm.hp -= Math.min(6, n) * TUNNEL.blow * dt; t.worm.lastHit = state.time; }
      const blocked = t.dug >= t.len && !bare(state, Math.floor(t.tx), Math.floor(t.ty));
      if (blocked || t.worm.hp < t.worm.maxHp * TUNNEL.turn) {
        t.worm.hp = Math.max(1, t.worm.hp); emerge(state, t, 0, hold);
        collapse(state, t, hold, blocked ? 'Your Ramlak found the way up built over and has turned back.' : 'Your Ramlak was wounded underground and has turned back.');
        for (const L of state.lords) if (!blocked && foe(state, t.owner, L.owner) && t.alarm >> L.owner & 1) say(state, L.owner, 'The beast under your walls has been driven back.', 'good');
        continue;
      }
      if (t.dug < t.len) continue;
      t.open = true; t.until = state.time + TUNNEL.open; emerge(state, t, 1, hold);
      say(state, t.owner, `The tunnel is open for ${TUNNEL.open} seconds. Right-click a mouth to send men on foot through it.`, 'good');
      for (const L of state.lords) if (t.alarm >> L.owner & 1) say(state, L.owner, 'A tunnel has opened behind your lines! Soldiers who hold its mouth will bring it down.', 'bad');
      continue;
    }
    for (const u of [...state.units.values()]) { // those who have reached the mouth climb in
      if (u.tn !== t.id || u.hp <= 0) continue;
      const [x, y] = mouths(t)[u.te];
      if (u.board || u.ord !== 1 && far(u.x, u.y, x, y) > TUNNEL.mouth * 1.6) { u.tn = 0; continue; } // he was given other orders, or could not get there
      if (far(u.x, u.y, x, y) > TUNNEL.mouth || state.time < t.next[u.te] || t.men.length >= TUNNEL.room) continue;
      t.next[u.te] = state.time + TUNNEL.gap; hold(u); u.tn = 0; state.units.delete(u.id);
      t.men.push({ u, to: 1 - u.te, at: state.time + t.len / (UNITS[u.kind].speed * TUNNEL.walk) });
      emit(state, { type: 'crawl', x, y, owner: t.owner, in: true });
    }
    t.men = t.men.filter((m) => {
      if (m.at > state.time) return true;
      const [x, y] = landing(state, t, m.to, m.u, m.u.id % 12); surface(state, m.u, x, y, hold);
      emit(state, { type: 'crawl', x, y, owner: t.owner }); return false;
    });
    let down = false;
    mouths(t).forEach(([x, y], end) => {
      const foes = count(state, x, y, 1.9, (u) => foe(state, t.owner, u.owner) && fights(u)), own = foes ? count(state, x, y, 2.6, (u) => !foe(state, t.owner, u.owner) && fights(u)) : 0;
      t.siege[end] = foes > own ? t.siege[end] + dt : Math.max(0, t.siege[end] - dt); if (t.siege[end] >= TUNNEL.fall) down = true;
    });
    if (down) { collapse(state, t, hold, 'The enemy has brought your tunnel down.'); for (const L of state.lords) if (foe(state, t.owner, L.owner) && t.alarm >> L.owner & 1) say(state, L.owner, 'The enemy tunnel has fallen in.', 'good'); }
    else if (state.time >= t.until && !t.men.length) collapse(state, t, hold, 'Your tunnel has fallen in.');
    else if (state.time >= t.until) t.next = [Infinity, Infinity]; // the last ones come out, nobody else goes in
  }
  state.tunnels = list.filter((t) => !t.gone);
}
// All tunnels of a lord are shut at once, unhurt. Returns how many beasts were still below.
export function closeTunnels(state, owner, hold) {
  let n = 0;
  for (const t of state.tunnels || []) if (t.owner === owner) {
    if (t.worm) n++;
    t.men.forEach((m, k) => { const [x, y] = landing(state, t, m.to, m.u, k); surface(state, m.u, x, y, hold); });
  }
  if (state.tunnels) state.tunnels = state.tunnels.filter((t) => t.owner !== owner);
  for (const u of state.units.values()) if (u.owner === owner && u.tn) u.tn = 0;
  return n;
}
export const leftBeasts = (state) => declined('units', 'sandworm') && !!(state.tunnels?.length || [...state.units.values()].some((u) => u.kind === 'sandworm') || humansOf(state).some((o) => asHuman(state, o, () => state.res.spice > 0)));
// where a computer lord should send his guards: tunnels he has heard, and the mouths that stand open
export const threats = (state, owner) => (state.tunnels || []).filter((t) => t.alarm >> owner & 1 && foe(state, owner, t.owner)).map((t) => (t.open ? { x: t.tx, y: t.ty } : headOf(t)));

// for a loaded save
export function validBeasts(state) {
  const { beasts: b, tunnels: l } = state, at = (v, m) => Number.isFinite(v) && v >= 0 && v < m;
  if (b !== undefined && !(b && b.worked instanceof Float64Array && b.worked.length === CW * CH && (b.seq === undefined || Number.isInteger(b.seq)))) return false;
  const man = (u, t) => !!u && Number.isInteger(u.id) && !state.units.has(u.id) && u.owner === t.owner && typeof u.kind === 'string' && Object.hasOwn(UNITS, u.kind) && Number.isFinite(u.hp) && Number.isFinite(u.maxHp);
  return l === undefined || !!b && Array.isArray(l) && l.length <= 64 && l.every((t) => t && Number.isInteger(t.id) && !!state.lords[t.owner] && at(t.x, W) && at(t.tx, W) && at(t.y, H) && at(t.ty, H) &&
    t.len > 0 && t.dug >= 0 && Number.isInteger(t.alarm) && Array.isArray(t.next) && t.next.length === 2 && Array.isArray(t.siege) && t.siege.length === 2 &&
    (t.open ? !t.worm : man(t.worm, t) && t.worm.kind === 'sandworm') && Array.isArray(t.men) && t.men.length <= TUNNEL.room && t.men.every((m) => m && (m.to === 0 || m.to === 1) && Number.isFinite(m.at) && man(m.u, t)));
}
