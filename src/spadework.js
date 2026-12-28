// One spadeful of sand, for the men who dig: the Dune Prospector and the slave. Only pictures and sound: the rules of digging are in
// marble.js, irrigation.js and military.js, and nothing here touches them.
// Places are in a man's own height: left of him, up, ahead.
import { UNITS, PLAYER } from './defs.js';
import { DIG } from './marble.js';

// turn: seconds for one spadeful · at: when each of his frames work0, work1 ... is reached, as a share of it · blade: middle of the
// blade and the way the shaft points, frame by frame · bite, lift, toss: the frame in which the blade goes in, comes up full, and lets go
export const SPADES = {
  // the middle of the blade follows from the shovel's row in assets/models/hands.js (tests/spadework.test.mjs compares them)
  prospector: { turn: 2.7, at: [0, .10, .25, .41, .57, .69, .77, .89], bite: 1.5, lift: 3.1, toss: 5.75, blade: [
    [[.019, .077, .320], [.118, -.954, .276]], [[.020, .019, .316], [.111, -.959, .262]], [[.020, -.044, .313], [.112, -.964, .243]],
    [[.023, .020, .547], [.177, -.688, .704]], [[.066, .282, .687], [.239, -.371, .897]], [[.392, .510, .587], [.711, -.092, .697]],
    [[.592, .677, .393], [.928, .081, .363]], [[.318, .328, .566], [.594, -.513, .620]]] },
  slave: { turn: 1.9, at: [0, .16, .36, .56, .74, .88], bite: .8, lift: 2.2, toss: 3.9, blade: [
    [[-.042, .210, .336], [-.162, -.942, .294]], [[-.041, .081, .358], [-.170, -.945, .279]], [[-.038, .105, .323], [-.208, -.868, .451]],
    [[-.050, .269, .413], [-.280, -.741, .611]], [[-.208, .430, .346], [-.682, -.551, .481]], [[-.149, .321, .329], [-.442, -.816, .374]]] },
};
const mod = (x, n) => ((x % n) + n) % n;

// Where he is between his frames when the share u of a spadeful is done. The push, the lift and the throw have each their own pace.
export function spadeKey(spade, u) {
  const { at } = spade, n = at.length; u = mod(u, 1);
  let i = n - 1; while (at[i] > u) i--;
  return i + (u - at[i]) / ((i + 1 < n ? at[i + 1] : 1) - at[i]);
}
// The blade at that moment: out.at its middle, out.way the direction of the shaft.
export function bladeAt(spade, key, out) {
  const n = spade.blade.length, i = Math.floor(mod(key, n)), k = mod(key, n) - i, a = spade.blade[i], b = spade.blade[(i + 1) % n];
  for (let d = 0; d < 3; d++) { out.at[d] = a[0][d] + (b[0][d] - a[0][d]) * k; out.way[d] = a[1][d] + (b[1][d] - a[1][d]) * k; }
  const l = Math.hypot(...out.way) || 1; for (let d = 0; d < 3; d++) out.way[d] /= l;
  return out;
}
// How much sand lies on it, 0 to 1.
export function loadOn(spade, key) {
  if (key < spade.lift - .5 || key > spade.toss + .25) return 0;
  return Math.max(0, Math.min(1, (key - spade.lift + .5) / .6, (spade.toss + .25 - key) / .3));
}
// What happened between two moments of the same spadeful: 'bite', 'lift', 'toss' or null.
export function beat(spade, was, now) {
  if (now < was) return null;
  for (const name of ['bite', 'lift', 'toss']) if (was < spade[name] && now >= spade[name]) return name;
  return null;
}
// How large the heap is after n spadefuls, as wide as high things are drawn (tiles across from the middle, tiles high).
export const heapSize = (n) => { const r = Math.min(.48, .15 + .07 * Math.sqrt(n)); return [r, r * .58]; };

// What a man digs at this moment, for the sign over his head and the line below his portrait: null, or
// { what: 'marble' | 'relic' | 'search' | 'canal' | 'fill', done: 0..1 }.
export function digging(state, u) {
  const def = UNITS[u.kind]; if (!def || u.anim !== 'work' || u.hp <= 0) return null;
  if (def.prospect && state.marble) {
    const r = u.pr ? state.relics?.sites[u.pr - 1] : null; if (r) return { what: 'relic', done: Math.min(1, r.dug) };
    const s = u.ps ? state.marble.sites[u.ps - 1] : null;
    if (s) return { what: 'marble', done: Math.min(1, s.dug) };
    return u.pc ? { what: 'search', done: Math.min(1, (u.pt || 0) / DIG.survey) } : null;
  }
  const f = def.dig && (u.ob || !u.dg) ? state.buildings.get(u.ob || u.rf) : null; // earth back into a dug canal: his lord's, or a rival's he was sent against
  if (f?.type === 'canal' && f.dug >= 1) return { what: 'fill', done: Math.max(0, Math.min(1, f.fill || 0)) };
  const b = def.dig && u.dg && !u.ob ? state.buildings.get(u.dg) : null;
  return b?.type === 'canal' ? { what: 'canal', done: Math.max(0, Math.min(1, b.dug || 0)) } : null;
}
export const DIG_LABEL = { marble: 'Digging out marble', relic: 'Digging out an artifact', search: 'Searching the sand', canal: 'Digging a canal', fill: 'Filling in a canal' };
// Which way he turns to dig: that is all one to the rules, so he does it where the player sees his spade, not his back. Three in a crew
// stand at three angles. null: he does not dig, or faces the canal he fills in.
export const digFacing = (state, u) => { const job = digging(state, u); return job && job.what !== 'fill' ? 1.57 + [-.75, .1, .85][u.id % 3] : null; };
// The same in words for the men chosen; '' when none of them digs.
export function diggingText(state, men) {
  const jobs = men.map((u) => digging(state, u)).filter(Boolean); if (!jobs.length) return '';
  if (men.length === 1) return `${DIG_LABEL[jobs[0].what]} · ${Math.floor(jobs[0].done * 100)}%`;
  return `${jobs.length} of ${men.length} digging`;
}
// Only a lord's own side sees how far the work has come.
export const knows = (state, u) => u.owner === PLAYER || !!state.team && state.team[u.owner] === state.team[PLAYER];

// The spade of the sign, on a field of 24 by 24.
export const SPADE_SIGN = 'M15.4 2.2 21.8 8.6 20.2 10.2 17.8 7.8 12.7 12.9 14.6 14.8Q12.6 20.8 3.2 20.8 3.2 11.4 9.2 9.4L11.1 11.3 16.2 6.2 13.8 3.8Z';
