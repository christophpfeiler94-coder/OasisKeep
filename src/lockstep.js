// Lockstep: every computer runs the whole battle and only orders travel. Time is cut into turns of TURN ms. An order given now
// takes effect a few turns later (the delay D), and a turn runs only once the orders of every player for it have arrived.
// What is sent is one small object per player, always complete (never a difference), so a lost or late message does no harm:
//   f: my turns before f are final · q: their orders, as far as somebody may still need them · a: how far I have each other
//   player's turns · D: my delay · h: [turn, fingerprint] · m: what I last had of a missing player · d: players dropped
import { validPacket } from './wire.js';
export const TURN = 200, ROOM = 3000; // ms · bytes of orders in one message (the channel carries 4 KiB)
const CHECK = 25; // turns between fingerprints

export function createLockstep({ seat, seats, put, run, hash, now, onDesync }) {
  const others = seats.filter((k) => k !== seat), inn = {}, gone = {}, q = new Map(), pend = [], sentAt = new Map(), hist = new Map(), miss = {}, drops = [];
  const announced=new Set();
  for (const k of others) inn[k] = { f: 0, q: new Map(), raw: [], D: 3, a: 0, t: now(), m: {} };
  let turn = 0, front = 0, D = 3, rtt = 250, mark = null, last = '', broken = false, left = false;
  const active = (k, t = turn) => !(gone[k] <= t);
  const size = (v) => new TextEncoder().encode(JSON.stringify(v)).length;

  function publish() {
    let low = turn; for (const k of others) if (active(k)) low = Math.min(low, inn[k].a);
    for (const t of [...q.keys()]) if (t < low) q.delete(t);
    const g = { f: front, D, a: Object.fromEntries(others.map((k) => [k, inn[k].f])), q: [...q].filter(([, o]) => o.length) };
    if (mark) g.h = mark; if (Object.keys(miss).length) g.m = miss; if (drops.length) g.d = drops;
    const s = JSON.stringify(g); if (s !== last) { last = s; put(g); }
  }
  function extend() { // make my turns final up to turn + D; new orders go into the last of them
    let room = ROOM - size([...q]) - size(miss);
    while (front < turn + D) {
      const o = []; if (front === turn + D - 1) while (pend.length) { const n = size(pend[0]) + 8; if (n > room && (o.length || room < ROOM * 0.9)) break; room -= n; o.push(pend.shift()); }
      q.set(front, o); front++; sentAt.set(front, now());
    }
    for (const t of sentAt.keys()) if (t < front - 60) sentAt.delete(t);
  }
  const ready = () => !broken && !left && front > turn && others.every((k) => !active(k) || inn[k].f > turn);
  function exec() {
    const list = [];
    for (const k of seats) {
      if (gone[k] === turn&&!announced.has(k)) {list.push([k,['bye']]);announced.add(k);}
      if (!active(k)) continue;
      const o = k === seat ? q.get(turn) || [] : inn[k].q.get(turn) || []; for (const x of o) { list.push([k, x]); if (x && x[0] === 'bye') { announced.add(k);gone[k] = turn + 1; left = left || k === seat; break; } }
      if (k !== seat) inn[k].q.delete(turn);
    }
    run(turn, list);
  }
  function next() { // the turn's simulation has run: on to the next one
    turn++;
    if (turn % CHECK === 0) { const v = hash(); hist.set(turn, v); mark = [turn, v]; for (const t of hist.keys()) if (t < turn - CHECK * 8) hist.delete(t); compare(); }
    extend(); publish();
  }
  function compare() { for (const k of others) { const h = inn[k].h; if (active(k) && h && hist.has(h[0]) && hist.get(h[0]) !== h[1] && !broken) { broken = true; onDesync(k, h[0]); } } }
  function learn(p, list) { for (const e of list) if (e[0] >= turn && e[0] <= turn+64 && !p.q.has(e[0])) p.q.set(e[0], e[1]); }
  function recv(k, g) {
    const p = inn[k]; if (!p || !validPacket(g) || g.f>turn+64 || g.f < p.f && !g.d) return;
    if (gone[k] === undefined) { if (g.f > p.f) { learn(p, g.q); p.f = g.f; p.raw = g.q; p.t = now(); delete miss[k]; } }
    p.D = Math.max(1, Math.min(12, g.D | 0)); p.h = Array.isArray(g.h) ? g.h : p.h; p.m = g.m || {};
    const a = g.a && g.a[seat]; if (a > p.a) { p.a = a; const s = sentAt.get(a); if (s) { const r = Math.min(1500, now() - s); rtt += (r - rtt) * (r < rtt ? 0.3 : 0.15); } }
    for (const d of Array.isArray(g.d) ? g.d : []) applyDrop(d);
    D = Math.max(2, Math.min(8, Math.ceil((rtt / 2 + 60) / TURN) + 1));
    compare(); publish();
  }
  function applyDrop([k, f, list]) {
    if (gone[k] !== undefined || !seats.includes(k) || !Number.isInteger(f) || f>turn+64) return;
    if (k === seat) { left = true; onDesync(k, -1); return; } // the others went on without me
    learn(inn[k], list); inn[k].f = f; gone[k] = Math.max(f, turn); delete miss[k]; drops.push([k, f, list || []]);
  }
  extend(); publish();
  return {
    push: (o) => { pend.push(o); }, recv, ready, exec, next,
    get turn() { return turn; }, get delay() { return D; }, get rtt() { return rtt; }, get broken() { return broken; }, get left() { return left; },
    active: (k) => active(k),
    // how many turns the quickest of the others is ahead of me
    behind: () => { let b = 0; for (const k of others) if (active(k)) b = Math.max(b, inn[k].f - inn[k].D - turn); return b; },
    waitingFor: () => others.filter((k) => active(k) && inn[k].f <= turn),
    silent: (k) => now() - inn[k].t,
    // a player who is not there any more: tell the others what I last had from him
    lost(k) { if (!active(k) || miss[k]) return; miss[k] = [inn[k].f, (inn[k].raw || []).filter((e) => e[0] >= turn)]; publish(); },
    // go on without him, decided by one player (here: the lists of everybody still present). False: not everyone has answered yet
    drop(k, present) {
      let best = miss[k] || null; if (!best) return false;
      for (const o of present) if (o !== seat && o !== k && active(o)) { const m = inn[o].m && inn[o].m[k]; if (!m) return false; if (m[0] > best[0]) best = m; }
      applyDrop([k, best[0], best[1]]); publish(); return true;
    },
    bye() { pend.length=0; q.set(front, [['bye']]); front++; publish(); }, // No pending orders after resignation.
  };
}
