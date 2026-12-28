// One battle between computer lords, as fast as it will run. Prints a line of JSON.
// node tools/balance/war.mjs --seed=1 --diff=normal --lords=4 --policies=1,2,3,4 --map=frontier --mins=60 [--idle] [--teams=0,1,1]
//   default: every seat is a computer lord, seat 0 included (nobody is a bystander, so seats can be compared)
//   --idle: seat 0 is a player who never acts and whose keep cannot fall; the lords' truce with him never ends
import { pathToFileURL } from 'node:url';
import { newGame } from '../../src/game.js';
import { tick } from '../../src/battle.js';
import { setupOf, gameOptions } from '../../src/skirmish.js';
import { UNITS } from '../../src/defs.js';

export function war({ seed = 1, diff = 'normal', lords = 4, policies = [1, 2, 3, 4], map = 'frontier', mins = 60, idle = false, teams, every = 5, watch } = {}) {
  const diffs = Array.isArray(diff) ? diff : Array(idle ? lords - 1 : lords).fill(diff);
  let s;
  if (idle) {
    const su = setupOf({ map, rivals: diffs, policies, ffa: true });
    s = newGame(seed, su.rivals, gameOptions(su));
  } else s = newGame(seed, diffs, { map, humans: [], policies, teams: teams || Array.from({ length: lords }, (_, i) => i) });
  const fell = {}, snaps = [], t0 = Date.now(), seats = s.lords.filter(l => s.ais[l.owner]).map(l => l.owner);
  const soldiers = o => { let n = 0; for (const u of s.units.values()) if (u.owner === o && u.kind !== 'peasant' && !UNITS[u.kind].siege) n++; return n; };
  while (s.time < mins * 60 && !s.over) {
    tick(s); s.events.length = 0;
    if (idle) { for (const a of s.ais) if (a) a.truce = 1e9; const k = s.buildings.get(s.keepId[0]); if (k) k.hp = k.maxHp; }
    for (const l of s.lords) if (l.fallen && fell[l.owner] === undefined) fell[l.owner] = +(s.time / 60).toFixed(1);
    if (idle && seats.filter(o => fell[o] === undefined).length < 2) break;
    if (watch) watch(s);
    if (s.time / 60 >= (snaps.length + 1) * every) snaps.push(seats.map(o => fell[o] !== undefined ? '-' : soldiers(o) + '/' + s.ais[o].attacks).join(' '));
  }
  const left = seats.filter(o => fell[o] === undefined);
  return { seed, map, diff: diffs.join(','), policies: policies.slice(0, seats.length), min: +(s.time / 60).toFixed(1), winner: left.length === 1 ? left[0] : null, left, fell,
    keeps: Object.fromEntries(left.map(o => { const k = s.buildings.get(s.keepId[o]); return [o, Math.round(k.hp) + '/' + k.maxHp]; })), snaps, errors: s.simErrors, wall: Math.round((Date.now() - t0) / 1000), state: s };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = Object.fromEntries(process.argv.slice(2).map(v => { const [k, x = true] = v.replace(/^--/, '').split('='); return [k, x]; }));
  const list = v => typeof v === 'string' ? v.split(',') : undefined;
  const { state, ...out } = war({ seed: +(a.seed || 1), diff: a.diff?.includes?.(',') ? list(a.diff) : a.diff || 'normal', lords: +(a.lords || 4), policies: (list(a.policies) || [1, 2, 3, 4]).map(Number), map: a.map || 'frontier', mins: +(a.mins || 60), idle: !!a.idle, teams: list(a.teams)?.map(Number) });
  console.log(JSON.stringify(out));
}
