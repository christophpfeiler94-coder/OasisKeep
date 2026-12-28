// Hand-made maps. Every map is drawn on a 64 x 64 core (the coordinates below) and lists keep slots: slot 0 is the player, slots 1.. are the
// rival lords in the order they join. Each slot has its own oasis soil, palms and stone close by; the richest
// ground lies between the lords, where they meet. gen() draws the terrain with the small toolkit below.
import { cos, hypot, sin } from './dmath.js';
import { MAP_W, MAP_H, MAP_MARGIN, TERRAIN } from './defs.js';
import { rand, idx, inBounds } from './core.js';
import { frontier } from './frontier.js';
import { decodeChart, installChart } from './cartography.js';
import { partVeins } from './veins.js';

const { SAND, FERTILE, WATER, ROCK, PALM } = TERRAIN;

// O: where the map's own (0,0) sits in the world. The map definitions are written for the 64 x 64 core; the kit
// shifts everything by O so the core lands in the middle of the bigger world. Coordinates may run into the margin.
const CORE = 64;
function kit(state, O = 0) {
  const t = state.map.terrain;
  const inBounds = (x, y) => inWorld(x + O, y + O);
  const set = (x, y, v) => { if (inBounds(x, y)) t[idx(x + O, y + O)] = v; };
  const get = (x, y) => (inBounds(x, y) ? t[idx(x + O, y + O)] : -1);
  const K = {
    set, get,
    blob(cx, cy, r, v, jitter = 0.35) {
      for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
        if (!inBounds(x, y)) continue;
        const d = hypot(x - cx, y - cy) + (rand(state) - 0.5) * r * jitter;
        if (d <= r) set(x, y, v);
      }
    },
    oasis(cx, cy, r, soil = 4.5) { K.blob(cx, cy, r + soil, FERTILE); K.blob(cx, cy, r, WATER, 0.2); K.palmsAround(cx, cy, r, 24); },
    palmsAround(cx, cy, r, n = 24, p = 0.55) {
      for (let i = 0; i < n; i++) {
        const a = rand(state) * 6.283, d = r + 1 + rand(state) * 5.5, x = Math.round(cx + cos(a) * d), y = Math.round(cy + sin(a) * d);
        const v = get(x, y); if (v === SAND || v === FERTILE) if (rand(state) < p) set(x, y, PALM);
      }
    },
    grove(cx, cy, n = 10, spread = 6) {
      for (let i = 0; i < n; i++) { const x = cx + Math.round((rand(state) - 0.5) * spread), y = cy + Math.round((rand(state) - 0.5) * spread); if (get(x, y) === SAND) set(x, y, PALM); }
    },
    // a thick line (polyline) of one terrain; gaps: [[x,y,r]] spots left open (fords, passes)
    line(pts, w, v, gaps = [], wobble = 0.6) {
      pts = O ? extendEnds(pts, O) : pts; // a river or cliff that leaves the core runs on to the edge of the world
      for (let s = 0; s < pts.length - 1; s++) {
        const [ax, ay] = pts[s], [bx, by] = pts[s + 1], L = hypot(bx - ax, by - ay);
        for (let i = 0; i <= L * 2; i++) {
          const f = i / (L * 2), cx = ax + (bx - ax) * f, cy = ay + (by - ay) * f, r = w / 2 + (rand(state) - 0.5) * wobble;
          for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
            if (hypot(x + 0.5 - cx, y + 0.5 - cy) > r) continue;
            if (gaps.some(([gx, gy, gr]) => hypot(x + 0.5 - gx, y + 0.5 - gy) <= gr)) continue;
            set(x, y, v);
          }
        }
      }
    },
    // soft fertile banks along water
    banks(w = 3, p = 0.85) {
      const out = [];
      for (let y = -O; y < MAP_H - O; y++) for (let x = -O; x < MAP_W - O; x++) {
        if (get(x, y) !== SAND) continue;
        let near = false; for (let dy = -w; dy <= w && !near; dy++) for (let dx = -w; dx <= w; dx++) if (hypot(dx, dy) <= w && get(x + dx, y + dy) === WATER) { near = true; break; }
        if (near && rand(state) < p) out.push([x, y]);
      }
      for (const [x, y] of out) set(x, y, FERTILE);
    },
    rocks(list) { for (const [x, y, r] of list) K.blob(x, y, r, ROCK); },
    clear(x0, y0, x1, y1, v = SAND) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); },
  };
  return K;
}

const inWorld = (x, y) => inBounds(x, y);
// first/last point of a polyline on or past the core's border: push it on outward to the world's edge
function extendEnds(pts, O) {
  const out = pts.map((p) => p.slice()), ext = (p, q) => { // p = end point, q = its neighbour
    const onEdge = p[0] <= 0 || p[1] <= 0 || p[0] >= CORE || p[1] >= CORE; if (!onEdge) return p;
    const dx = p[0] - q[0], dy = p[1] - q[1], L = hypot(dx, dy) || 1; return [p[0] + (dx / L) * (O + 2), p[1] + (dy / L) * (O + 2)];
  };
  out[0] = ext(out[0], out[1]); out[out.length - 1] = ext(out[out.length - 1], out[out.length - 2]);
  return out;
}

// keep top-left corners; the area around each is cleared for the castle
export const MAPS = {
  'twin-oases': {
    name: 'Twin Oases', rivals: 1, blurb: 'The classic duel: two keeps across open dunes, a great oasis in the middle.',
    slots: [[10, 50], [51, 11]],
    roads: [[[14, 47], [16, 18], [48, 15]]], wadis: [[[64, 38], [44, 50], [36, 64]], [[0, 14], [14, 10], [22, 0]]],
    gen(K) {
      for (const [x, y, r] of [[21, 43, 3.2], [43, 21, 3.2], [32, 32, 4], [10, 20, 2.2], [54, 44, 2.2]]) K.oasis(x, y, r);
      K.rocks([[5, 40, 2.4], [24, 57, 2.4], [58, 24, 2.4], [40, 6, 2.4], [20, 26, 2], [45, 38, 2], [58, 58, 3], [5, 5, 3]]);
      for (const [x, y] of [[16, 56], [5, 47], [57, 6], [47, 4], [30, 12], [34, 52], [8, 30], [56, 34]]) K.grove(x, y);
    },
  },
  'four-wells': {
    name: 'Four Wells', rivals: 3, blurb: 'Four lords, four corners, one great well in the middle. Whoever holds the centre feeds the most mouths.',
    slots: [[9, 51], [52, 10], [9, 10], [52, 51]],
    roads: [[[13, 49], [32, 32], [52, 15]], [[13, 13], [32, 32], [53, 49]]],
    wadis: [[[0, 32], [16, 30], [26, 33]], [[64, 32], [48, 34], [38, 31]]],
    gen(K) {
      K.oasis(32, 32, 5.2, 5.5);                                                     // the great well
      for (const [x, y] of [[21, 44], [44, 21], [20, 20], [43, 43]]) K.oasis(x, y, 2.0, 3.6); // one home well per lord
      K.rocks([[3, 40, 2.4], [40, 3, 2.4], [3, 23, 2.4], [60, 40, 2.4], [23, 3, 2.2], [40, 60, 2.2], [23, 60, 2.4], [60, 23, 2.2]]);
      K.rocks([[32, 15, 1.8], [32, 49, 1.8], [15, 32, 1.8], [49, 32, 1.8]]);            // contested stone between neighbours
      for (const [x, y] of [[4, 58], [58, 4], [4, 4], [58, 58], [26, 52], [52, 26], [12, 26], [38, 12], [26, 12], [38, 52], [52, 38], [12, 38]]) K.grove(x, y, 9, 6);
    },
  },
  'dry-river': {
    name: 'The Dry River', rivals: 3, blurb: 'A green river splits the desert. Three fords cross it; whoever holds them holds the war.',
    slots: [[8, 49], [52, 12], [52, 49], [8, 12]],
    roads: [[[12, 47], [30, 40], [50, 16]], [[12, 47], [33, 54], [52, 52]]],
    wadis: [[[0, 30], [10, 32], [18, 28]]],
    gen(K) {
      const river = [[27, -1], [26, 10], [31, 21], [29, 32], [34, 43], [32, 54], [36, 65]];
      K.line(river, 4.2, WATER, [[30.5, 21, 2.6], [31, 38.5, 2.6], [33.5, 54, 2.6]], 0.8);
      K.banks(3, 0.8);
      for (const [x, y] of [[17, 40], [43, 20], [44, 42], [17, 21]]) K.oasis(x, y, 1.6, 3.2);
      K.rocks([[3, 38, 2.4], [60, 24, 2.4], [60, 38, 2.4], [3, 24, 2.2], [17, 59, 2.2], [46, 3, 2.2], [46, 60, 2.2], [17, 3, 2.2]]);
      for (const [x, y] of [[4, 57], [60, 4], [60, 58], [4, 4], [20, 30], [41, 32], [22, 52], [40, 10]]) K.grove(x, y, 9, 6);
      K.palmsAround(29, 32, 3, 60, 0.35);
    },
  },
  'canyon': {
    name: 'Canyon of Kings', rivals: 2, blurb: 'Red cliffs cut the desert into valleys. Three narrow passes lead north; a few towers can hold them all day.',
    slots: [[29, 52], [29, 8], [53, 30]],
    roads: [[[31, 49], [24, 30], [31, 13]], [[34, 50], [44, 42], [53, 34]]],
    wadis: [[[0, 46], [12, 44], [20, 47]]],
    gen(K) {
      K.line([[-1, 21], [14, 23], [26, 20], [40, 22], [65, 19]], 3.2, ROCK, [[9, 22.5, 2.2], [33, 21, 2.2]]);        // northern cliff, two passes
      K.line([[-1, 41], [12, 39], [24, 43], [38, 40], [47, 39]], 3.2, ROCK, [[19, 41.5, 2.2]]);                        // southern cliff, one pass
      K.line([[47, 39], [47, 47], [44, 58], [45, 65]], 3, ROCK, [[46.5, 48.5, 2.3]]);                                     // eastern spur
      K.oasis(22, 31, 3, 4.5); K.oasis(44, 30, 2.2, 3.5);                               // the middle valley
      K.oasis(16, 55, 2.0, 3.6); K.oasis(43, 10, 2.0, 3.6); K.oasis(58, 50, 1.8, 3.2);  // home wells
      K.rocks([[5, 30, 2.4], [58, 10, 2.2], [40, 56, 2], [6, 56, 2.2], [20, 8, 2.2], [56, 40, 1.8], [32, 31, 1.6]]);
      for (const [x, y] of [[8, 48], [52, 56], [56, 4], [12, 6], [12, 31], [36, 30], [58, 24], [22, 58]]) K.grove(x, y, 9, 6);
    },
  },
  'salt-lake': {
    name: 'Salt Lake', rivals: 3, blurb: 'A wide lake fills the middle of the map. Every army must march around the shore, and every shore is green.',
    slots: [[29, 53], [29, 7], [6, 29], [53, 29]],
    roads: [[[30, 51], [12, 48], [9, 33]], [[33, 51], [52, 48], [54, 33]], [[30, 12], [12, 15], [9, 28]], [[33, 12], [52, 15], [54, 28]]],
    wadis: [],
    gen(K) {
      K.blob(32, 32, 14.5, FERTILE, 0.25); K.blob(32, 32, 10, WATER, 0.18); K.blob(32, 32, 2.2, FERTILE, 0.2); K.set(32, 32, PALM); // lake, banks, a palm islet
      K.palmsAround(32, 32, 10, 70, 0.45);
      for (const [x, y] of [[14, 48], [50, 48], [14, 15], [50, 15]]) K.grove(x, y, 12, 7);
      K.rocks([[18, 57, 2.4], [45, 58, 2.2], [18, 6, 2.2], [45, 5, 2.4], [5, 18, 2.2], [5, 45, 2.4], [58, 18, 2.4], [58, 45, 2.2]]);
      for (const [x, y] of [[38, 57], [24, 5], [4, 38], [59, 25]]) K.oasis(x, y, 1.4, 2.8);
    },
  },
  'highland-pass': {
    name: 'Highland Pass', rivals: 1, blurb: 'A long rock wall splits the land. One pass, and a long road around through the southern sands.',
    slots: [[10, 48], [50, 12]],
    roads: [[[14, 46], [31, 30], [50, 17]]],
    wadis: [[[30, 64], [42, 52], [64, 50]]],
    gen(K) {
      K.line([[-1, 54], [12, 38], [26, 34], [37, 24], [46, 12], [52, -1]], 4.2, ROCK, [[31, 29.5, 2.6]], 0.9);
      K.oasis(20, 54, 2.4, 4); K.oasis(46, 22, 2.4, 4); K.oasis(48, 48, 3.4, 5); K.oasis(14, 14, 2.6, 4);
      K.rocks([[4, 38, 2.4], [26, 58, 2.2], [58, 28, 2.4], [36, 6, 2.2], [56, 58, 2.6], [24, 22, 2]]);
      for (const [x, y] of [[4, 58], [58, 6], [56, 36], [38, 44], [24, 44], [8, 26]]) K.grove(x, y, 10, 6);
    },
  },
};
// move the map definitions into world coordinates (slots, roads, wadis); gen() still draws in core coordinates
for (const M of Object.values(MAPS)) {
  const sh = ([x, y]) => [x + MAP_MARGIN, y + MAP_MARGIN];
  M.slots = M.slots.map(sh);
  M.roads = (M.roads || []).map((r) => r.map(sh));
  const wadis = [];
  for (const w of M.wadis || []) { // a dry stream bed that starts at the core's border keeps running out to the edge
    wadis.push(w.map(sh));
    for (const [e, n] of [[w[0], w[1]], [w[w.length - 1], w[w.length - 2]]]) {
      const [p] = extendEnds([e, n], MAP_MARGIN); if (p === e || (p[0] === e[0] && p[1] === e[1])) continue;
      const a = sh(p), b = sh(e); wadis.push([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b]);
    }
  }
  M.wadis = wadis;
}
MAPS.frontier={name:'Uncharted',rivals:3,blurb:'A new valley for each seed. Its rivers, mountain passes and starting positions follow the land.'};
export const DEFAULT_MAP = 'twin-oases';
const authored={name:'Workshop',blurb:'Hand-painted terrain and keep positions.',roads:[],wadis:[]};
export const mapDef = (id) => id==='workshop'?authored:Object.hasOwn(MAPS,id)?MAPS[id]:MAPS[DEFAULT_MAP];
export function battleMap(opts,seed) {
  const id=opts.map==='workshop'||Object.hasOwn(MAPS,opts.map)?opts.map:DEFAULT_MAP;
  const d=id==='frontier'?frontier(seed,opts.lords,-1,opts.veins!==false):id==='workshop'?decodeChart(opts.chart):null;
  const slots=d?d.slots:MAPS[id].slots;
  return {id,d,slots};
}
export function skirmishMaps(chart){
  return chart ? {...MAPS,workshop:{...authored,name:chart.name,rivals:chart.slots.length-1}} : MAPS;
}

// Draw a map into state.map, then clear the ground around the keeps that will stand on it.
// veins: iron in outcrops of its own (veins.js); false only for recordings from before (replay.js).
export function genMapInto(state, id, nLords, veins = true) {
  if(id==='frontier'){installChart(frontier(state.seed,nLords,-1,veins),state.map);return;}
  const M = mapDef(id), K = kit(state), { terrain, trees } = state.map;
  terrain.fill(SAND);
  M.gen(kit(state, MAP_MARGIN));
  fillMargin(state, K);
  for (const [x, y] of M.slots.slice(0, nLords)) K.clear(Math.max(0, x - 7), Math.max(0, y - 6), Math.min(MAP_W - 1, x + 9), Math.min(MAP_H - 1, y + 9));
  for (const slot of M.slots.slice(0, nLords)) homeGarden(state, slot);
  const seams = placeOre(state);
  if (veins) partVeins({ terrain, ore: state.map.ore, seams, slots: M.slots.slice(0, nLords), roads: M.roads });
  for (let i = 0; i < terrain.length; i++) trees[i] = terrain[i] === PALM ? 24 : 0;
}
// Every lord starts with oasis soil within reach of his keep: a green patch with room for four 4x4 farms, laid on the nearest
// open ground outside the castle's plot (on the side that already has most green, so it joins an oasis where there is one).
const GARDEN = { w: 9, h: 9, r0: 9, r1: 17 };
function homeGarden(state, [kx, ky]) {
  const { terrain } = state.map, cx = kx + 1.5, cy = ky + 1.5, G = GARDEN; let best = null, bs = -1e9;
  for (let y = Math.max(1, ky - 24); y <= Math.min(MAP_H - G.h - 1, ky + 24); y++) for (let x = Math.max(1, kx - 24); x <= Math.min(MAP_W - G.w - 1, kx + 24); x++) {
    if (x < kx + 10 && x + G.w > kx - 7 && y < ky + 10 && y + G.h > ky - 6) continue;         // the cleared castle plot
    const d = hypot(x + G.w / 2 - cx, y + G.h / 2 - cy); if (d < G.r0 || d > G.r1) continue;
    let bad = 0, green = 0, palms = 0;
    for (let yy = y; yy < y + G.h; yy++) for (let xx = x; xx < x + G.w; xx++) { const t = terrain[idx(xx, yy)]; if (t === WATER || t === ROCK) bad++; else if (t === FERTILE) green++; else if (t === PALM) palms++; }
    const s = green * 0.12 - bad * 2 - palms * 0.25 - d; if (s > bs) { bs = s; best = [x, y]; }
  }
  if (!best) return;
  for (let yy = best[1] - 1; yy <= best[1] + G.h; yy++) for (let xx = best[0] - 1; xx <= best[0] + G.w; xx++) {
    if (!inBounds(xx, yy)) continue; const t = terrain[idx(xx, yy)]; if (t === WATER || t === ROCK) continue;
    const rim = xx < best[0] || yy < best[1] || xx >= best[0] + G.w || yy >= best[1] + G.h;
    if (!rim || (t === SAND && (xx * 7 + yy * 13) % 3 === 0)) terrain[idx(xx, yy)] = FERTILE;   // a ragged rim, no ruler-straight edge
  }
}

// No seat may be much poorer than the others (state.roster 16; game.js opts.balance, never a map somebody painted). Within SEAT.reach tiles
// of his keep every lord finds at least SEAT.farms places for a farm and SEAT.mines for an iron mine, and no less than SEAT.share of
// what the best seat has. Where the land gives less, a plot of soil or a small vein is laid on the nearest open sand. No dice:
// everything else on the map, and all that is drawn later, stays as it was.
export const SEAT = { reach: 24, farms: 5, mines: 2, share: 0.6 };
export function evenSeats({ terrain, ore }, slots, roads = []) {
  const at = (x, y) => inBounds(x, y) ? terrain[idx(x, y)] : -1, mid = (x, y, n, [kx, ky]) => hypot(x + n / 2 - kx - 1.5, y + n / 2 - ky - 1.5);
  // how many squares of n x n tiles fit side by side within reach of a keep; good(i): the tile will do
  const places = ([kx, ky], n, good) => {
    const used = new Set(), R = SEAT.reach; let sum = 0;
    for (let y = ky - R; y <= ky + R; y++) for (let x = kx - R; x <= kx + R; x++) {
      if (mid(x, y, n, [kx, ky]) > R) continue;
      const own = []; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) if (inBounds(x + a, y + b)) own.push(idx(x + a, y + b));
      if (own.length < n * n || own.some((i) => used.has(i) || !good(i))) continue;
      for (const i of own) used.add(i); sum++;
    }
    return sum;
  };
  const lay = (slot, n, rim, ok, put) => { // on the nearest n x n tiles of open ground with nothing in the way for rim tiles around
    const R = SEAT.reach, [kx, ky] = slot; let best = null, bd = 1e9;
    for (let y = ky - R; y <= ky + R; y++) for (let x = kx - R; x <= kx + R; x++) {
      const d = mid(x, y, n, slot); if (d > R - 1 || d >= bd) continue;
      if (slots.some(([a, b]) => x + n > a - 9 && x < a + 12 && y + n > b - 8 && y < b + 12)) continue; // the castles' own ground
      if (slots.some((o) => o !== slot && mid(x, y, n, o) < d + 3)) continue;                               // nearer to him than to anybody else
      let free = true;
      for (let b = y - rim; b < y + n + rim && free; b++) for (let a = x - rim; a < x + n + rim; a++) if (!ok(at(a, b), a >= x && b >= y && a < x + n && b < y + n)) { free = false; break; }
      if (!free || roads.some((r) => r.some(([ax, ay], i) => i && nearLine(x + n / 2, y + n / 2, r[i - 1], [ax, ay]) < n / 2 + 1.5))) continue;
      bd = d; best = [x, y];
    }
    if (best) for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) put(idx(best[0] + a, best[1] + b));
    return !!best;
  };
  const level = (n, least, good, add) => {
    const have = slots.map((s) => places(s, n, good)), want = Math.max(least, Math.ceil(Math.max(...have) * SEAT.share));
    slots.forEach((s, i) => { for (let k = have[i]; k < want && k < have[i] + 4; k++) if (!add(s)) break; });
  };
  level(2, SEAT.mines, (i) => ore[i], (s) => lay(s, 2, 2, (t) => t === SAND || t === PALM || t === FERTILE, (i) => { terrain[i] = ROCK; ore[i] = 1; })); // two free tiles round it: it never closes a way
  level(4, SEAT.farms, (i) => terrain[i] === FERTILE, (s) => lay(s, 4, 0, (t) => t === SAND, (i) => { terrain[i] = FERTILE; }));
}
function nearLine(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
  return hypot(x - ax - dx * t, y - ay - dy * t);
}

// The desert ring around the core: land to expand into. A jittered grid over the whole ring (one spot per ~11 x 11 tiles)
// gets palm groves on patches of green, stone outcrops (each has an iron vein near it, see placeOre) and now and then a small
// spring-fed oasis; the rest stays open sand with loose palms and scrub. The grid covers all four sides alike, so no
// lord gains much from it; only open sand is drawn on, and a spot right at the core's border is skipped, so whatever a
// map already puts there stays as it is (its rivers and cliffs run on through the ring to the edge, see K.line).
function fillMargin(state, K) {
  const M = MAP_MARGIN, sand = (x, y) => K.get(x, y) === SAND, inRing = (x, y) => x < M || y < M || x >= MAP_W - M || y >= MAP_H - M;
  const coreGap = (x, y) => Math.max(M - 3 - x, x - (MAP_W - M + 2), M - 3 - y, y - (MAP_H - M + 2)); // > 0: at least 3 tiles out of the core
  const clearAround = (cx, cy, r) => { for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) { const v = K.get(xx, yy); if (v === WATER || v === ROCK || v === -1) return false; } return true; };
  const grove = (cx, cy) => {
    const r = 1.6 + rand(state) * 1.6;
    for (let yy = cy - 4; yy <= cy + 4; yy++) for (let xx = cx - 4; xx <= cx + 4; xx++)
      if (inRing(xx, yy) && sand(xx, yy) && hypot(xx - cx, yy - cy) + (rand(state) - 0.5) * 1.2 <= r) K.set(xx, yy, FERTILE);
    for (let k = 0; k < 10; k++) { const xx = cx + Math.round((rand(state) - 0.5) * 7), yy = cy + Math.round((rand(state) - 0.5) * 7); if (inRing(xx, yy) && (sand(xx, yy) || K.get(xx, yy) === FERTILE) && rand(state) < 0.75) K.set(xx, yy, PALM); }
  };
  const outcrop = (cx, cy) => {
    if (!clearAround(cx, cy, 4)) return;
    const r = 1.8 + rand(state) * 0.9;
    for (let yy = cy - 4; yy <= cy + 4; yy++) for (let xx = cx - 4; xx <= cx + 4; xx++)
      if (inRing(xx, yy) && K.get(xx, yy) !== -1 && hypot(xx - cx, yy - cy) + (rand(state) - 0.5) * 0.7 <= r) K.set(xx, yy, ROCK);
  };
  const spring = (cx, cy) => { // a small oasis: a pool, green soil round it, palms
    const r = 1.3 + rand(state) * 0.8; if (!clearAround(cx, cy, Math.ceil(r + 4))) return;
    K.blob(cx, cy, r + 2.6, FERTILE); K.blob(cx, cy, r, WATER, 0.2); K.palmsAround(cx, cy, r, 14, 0.6);
  };
  const S = 11;
  for (let gy = S / 2; gy < MAP_H; gy += S) for (let gx = S / 2; gx < MAP_W; gx += S) {
    const x = Math.round(gx + (rand(state) - 0.5) * S * 0.6), y = Math.round(gy + (rand(state) - 0.5) * S * 0.6), roll = rand(state);
    if (!inRing(x, y) || coreGap(x, y) <= 0 || x < 2 || y < 2 || x > MAP_W - 3 || y > MAP_H - 3) continue;
    if (roll < 0.42) grove(x, y);
    else if (roll < 0.58) outcrop(x, y);
    else if (roll < 0.66 && coreGap(x, y) > 4) spring(x, y);
  }
  // loose palms and scrub-trees scattered through the ring
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (inRing(x, y) && sand(x, y) && rand(state) < 0.016) K.set(x, y, PALM);
}

// The iron seams: a 3x3 (or, in small outcrops, 2x2) patch of rock tiles inside each rock field that an iron mine
// (2x2, every tile on ore) can stand on. The patch sits as deep in the field as it can while still touching open
// ground on one side, because the miners need a free tile next to the mine. Bigger fields (cliffs) get more patches.
// partVeins (veins.js) then moves each of them out of the stone. -> the tiles of every patch
function placeOre(state) {
  const { terrain } = state.map, ore = state.map.ore || (state.map.ore = new Uint8Array(MAP_W * MAP_H));
  ore.fill(0); const seams = [];
  const rock = (x, y) => inBounds(x, y) && terrain[idx(x, y)] === ROCK;
  const open = (x, y) => inBounds(x, y) && terrain[idx(x, y)] !== ROCK && terrain[idx(x, y)] !== WATER;
  const seen = new Uint8Array(MAP_W * MAP_H);
  for (let sy = 0; sy < MAP_H; sy++) for (let sx = 0; sx < MAP_W; sx++) {
    if (!rock(sx, sy) || seen[idx(sx, sy)]) continue;
    const comp = [], stack = [[sx, sy]]; seen[idx(sx, sy)] = 1;          // one rock field (4-connected)
    while (stack.length) {
      const [x, y] = stack.pop(); comp.push([x, y]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (rock(nx, ny) && !seen[idx(nx, ny)]) { seen[idx(nx, ny)] = 1; stack.push([nx, ny]); } }
    }
    if (comp.length < 8) continue;
    const want = 1 + Math.floor(comp.length / 70), picked = [];
    for (const n of [3, 2]) {
      while (picked.length < want) {
        let best = null, bestS = -1;
        for (const [x, y] of comp) {
          let ok = true; for (let dy = 0; dy < n && ok; dy++) for (let dx = 0; dx < n; dx++) if (!rock(x + dx, y + dy) || ore[idx(x + dx, y + dy)]) { ok = false; break; }
          if (!ok || picked.some(([px, py]) => hypot(px - x, py - y) < 10)) continue;
          let free = 0; for (let dy = -1; dy <= n; dy++) for (let dx = -1; dx <= n; dx++) if ((dx < 0 || dy < 0 || dx >= n || dy >= n) && open(x + dx, y + dy)) free++;
          if (!free) continue;                                                // miners could not reach it
          let deep = 0; for (let dy = -2; dy < n + 2; dy++) for (let dx = -2; dx < n + 2; dx++) if (rock(x + dx, y + dy)) deep++;
          const s = deep * 10 - free + ((x * 7 + y * 13) % 5) * 0.1;          // deep inside, but reachable
          if (s > bestS) { bestS = s; best = [x, y]; }
        }
        if (!best) break;
        picked.push(best); const seam = []; for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) { const i = idx(best[0] + dx, best[1] + dy); ore[i] = 1; seam.push(i); } seams.push(seam);
      }
      if (picked.length) break;
    }
  }
  return seams;
}
