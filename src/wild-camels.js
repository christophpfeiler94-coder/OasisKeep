// The camels of the open land. They belong to nobody and touch nothing of the game's rules: every view has its own, they take no
// tile from anyone, and none of this is saved. Small bands wander from pasture to pasture over the whole map, graze, look about,
// and shy away from soldiers who come too close.
import { MAP_W, MAP_H, TERRAIN, UNITS } from './defs.js';
import { tileHash } from './core.js';

const { sin, cos, PI, hypot, atan2 } = Math;
export const WILD = { bands: 5, most: 4, pace: .52, shy: 1.45, near: 3.2 };
const OPEN = new Set([TERRAIN.SAND, TERRAIN.FERTILE, TERRAIN.PALM].filter(t => t !== undefined));
const turn = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * k;
export function roomFor(s, x, y) { // open ground, with a little space round it
  if (x < 2 || y < 2 || x > MAP_W - 2 || y > MAP_H - 2) return false;
  for (const [dx, dy] of [[0, 0], [.55, 0], [-.55, 0], [0, .55], [0, -.55]]) {
    const i = Math.floor(y + dy) * MAP_W + Math.floor(x + dx);
    if (!OPEN.has(s.map.terrain[i]) || s.map.occ[i] || s.map.trees[i] > 0) return false;
  }
  return true;
}
const clear = (s, x, y, X, Y) => { const n = Math.ceil(hypot(X - x, Y - y) * 2); for (let i = 1; i <= n; i++) if (!roomFor(s, x + (X - x) * i / n, y + (Y - y) * i / n)) return false; return true; };

export function wildCamels(seed = 1) {
  let world = null, herd = [], draws = seed, time = 0;
  const rnd = () => tileHash(++draws, seed * 31 + 7);
  function settle(s) {
    herd = []; const homes = [];
    for (let band = 0; band < WILD.bands; band++) {
      let at = null;
      for (let k = 0; k < 90 && !at; k++) { // apart from each other and from every keep
        const x = 5 + rnd() * (MAP_W - 10), y = 5 + rnd() * (MAP_H - 10);
        if (roomFor(s, x, y) && !s.lords.some(l => hypot(l.x - x, l.y - y) < 13) && !homes.some(h => hypot(h[0] - x, h[1] - y) < 22)) at = [x, y];
      }
      if (!at) continue; homes.push(at);
      const size = 2 + Math.floor(rnd() * (WILD.most - 1));
      for (let i = 0; i < size; i++) {
        let x = at[0], y = at[1];
        for (let k = 0; k < 20; k++) { const X = at[0] + (rnd() - .5) * 6, Y = at[1] + (rnd() - .5) * 6; if (roomFor(s, X, Y) && !herd.some(c => hypot(c.x - X, c.y - Y) < 1.3)) { x = X; y = Y; break; } }
        herd.push({ band, lead: i === 0, x, y, dir: rnd() * PI * 2, st: 'graze', t: rnd() * 9, span: 6 + rnd() * 12, stride: rnd() * 3, gait: 0, coat: rnd() < .4 ? 1 : 0, size: i === 0 ? 1.06 : .9 + rnd() * .14, look: rnd() * 9 });
      }
    }
  }
  function goal(s, c, from = null) { // the leader picks new pasture, the rest keep near him
    const lead = herd.find(o => o.band === c.band && o.lead) || c;
    for (let k = 0; k < 14; k++) {
      const far = from ? 5 + rnd() * 5 : c === lead ? 6 + rnd() * 13 : 1.4 + rnd() * 3.2;
      const a = from ? from + (rnd() - .5) * 1.5 : c === lead ? c.dir + (rnd() - .5) * (k < 7 ? 2.4 : 6.3) : rnd() * PI * 2;
      const o = from || c === lead ? c : { x: lead.gx ?? lead.x, y: lead.gy ?? lead.y }, x = o.x + cos(a) * far, y = o.y + sin(a) * far;
      if (clear(s, c.x, c.y, x, y) && !herd.some(q => q !== c && hypot((q.gx ?? q.x) - x, (q.gy ?? q.y) - y) < 1.4)) return [x, y];
    }
    return null;
  }
  function set(c, st, span) { c.st = st; c.t = 0; c.span = span; if (st !== 'walk') c.gx = c.gy = undefined; }
  function rest(c) { set(c, rnd() < .62 ? 'graze' : 'stand', 7 + rnd() * 16); c.look = rnd() * 9; }
  function walk(c, to, pace) { set(c, 'walk', 0); c.x0 = c.x; c.y0 = c.y; [c.gx, c.gy] = to; c.way = hypot(to[0] - c.x, to[1] - c.y); c.pace = pace; c.done = 0; }
  function step(s, dt, seen) {
    if (world !== s) { world = s; draws = seed; settle(s); }
    time += dt; dt = Math.min(dt, .25);
    for (const c of herd) {
      c.t += dt; c.fright = (c.fright || 0) - dt;
      if (c.fright <= 0 && seen?.(c)) { // only those in view look out for soldiers
        c.fright = .6; let near = null, nd = WILD.near;
        for (const u of s.units.values()) if (u.kind !== 'peasant' && UNITS[u.kind]) { const d = hypot(u.x - c.x, u.y - c.y); if (d < nd) { nd = d; near = u; } }
        if (near) { const to = goal(s, c, atan2(c.y - near.y, c.x - near.x)); if (to) { walk(c, to, WILD.pace * WILD.shy); c.fright = 4; } }
      }
      if (c.st !== 'walk') {
        c.gait = Math.max(0, c.gait - dt * 2.4);
        if (!roomFor(s, c.x, c.y)) { // something was built where it stands: it moves off
          const a = rnd() * PI * 2, to = [c.x + cos(a) * 3, c.y + sin(a) * 3]; if (roomFor(s, ...to)) walk(c, to, WILD.pace * WILD.shy); continue;
        }
        const lead = c.lead ? null : herd.find(o => o.band === c.band && o.lead);
        if (c.t > c.span || lead?.st === 'walk' && c.t > 1.5 + (c.look % 3) && hypot(lead.gx - c.x, lead.gy - c.y) > 5) { const to = goal(s, c); if (to) walk(c, to, WILD.pace * (.92 + .16 * rnd())); else rest(c); }
        continue;
      }
      const want = atan2(c.gy - c.y, c.gx - c.x), off = Math.abs(atan2(sin(want - c.dir), cos(want - c.dir))), left = hypot(c.gx - c.x, c.gy - c.y);
      c.dir = turn(c.dir, want, Math.min(1, dt * 1.7));
      const v = c.pace * Math.min(1, .25 + c.t) * Math.min(1, .2 + left * 1.4) * (off > 1 ? .35 : 1);
      const x = c.x + cos(c.dir) * v * dt, y = c.y + sin(c.dir) * v * dt;
      if (left < .16 || c.t > 60) { rest(c); continue; }
      if (!roomFor(s, x, y)) { const to = c.t > .4 && goal(s, c); if (to) walk(c, to, c.pace); else rest(c); continue; }
      c.x = x; c.y = y; c.stride += v * dt; c.gait = Math.min(1, v / (WILD.pace * .8));
    }
  }
  return { step, clear() { world = null; herd = []; }, get herd() { return herd; } };
}
