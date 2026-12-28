// The fights a player is in, for his eyes and ears only: who stands where, how the balance leans, what it cost. It reads the
// battle and never touches it. Used by the bar at the top (ui-fray.js), the roar of the melee and the music (audio.js).
import { UNITS, PLAYER } from './defs.js';
import { morale } from './tactics.js';
import { charging } from './cries.js';

const REACH = 13, FRESH = 4, OVER = 5;   // tiles round the middle of a fight that belong to it; seconds a blow counts; seconds of quiet that end it
const soldier = u => u.kind !== 'peasant' && u.hp > 0 && !!UNITS[u.kind].dmg && !UNITS[u.kind].dig;
const engaged = (s, u) => s.time - (u.lastHit ?? -99) < FRESH || u.anim === 'attack' && !UNITS[u.kind].healer;
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export function createFray() {
  let fights = [], last = -1;
  const near = (p, reach = REACH) => { let best = null, bd = reach * reach; for (const f of fights) { const d = d2(f, p); if (d < bd) { bd = d; best = f; } } return best; };
  // tell it of every event; deaths are counted where they happen
  function event(s, e) {
    if (e.type !== 'death' && e.type !== 'surrender' || e.kind === 'peasant') return;
    const f = near(e, REACH + 4); if (!f) return;
    if (e.owner === PLAYER) f.lost++; else if (s.team[e.owner] !== s.team[PLAYER]) f.slain++;
  }
  // a few times a second. Returns the fights that ended since: [{ x, y, lost, slain, won, best }]
  function step(s) {
    if (s.time < last) fights = [];
    last = s.time;
    const men = []; for (const u of s.units.values()) if (soldier(u)) men.push(u);
    for (const f of fights) { f.sx = f.sy = f.n = 0; f.mine = f.foes = f.myHp = f.foeHp = f.myHeart = f.foeHeart = f.rush = 0; f.ids = []; }
    for (const u of men) {
      if (!engaged(s, u)) continue;
      const f = near(u) || (fights.push({ x: u.x, y: u.y, at: s.time, lost: 0, slain: 0, met: false, foe: 0, kills: new Map(), sx: 0, sy: 0, n: 0, mine: 0, foes: 0, myHp: 0, foeHp: 0, myHeart: 0, foeHeart: 0, rush: 0, ids: [] }), fights.at(-1));
      f.sx += u.x; f.sy += u.y; f.n++; f.seen = s.time;
    }
    for (const f of fights) if (f.n) { f.x = f.sx / f.n; f.y = f.sy / f.n; }
    // two fights that have run together are one, with everything that happened in both
    for (let i = 0; i < fights.length; i++) for (let j = fights.length - 1; j > i; j--) {
      const a = fights[i], b = fights[j]; if (d2(a, b) > REACH * REACH) continue;
      const n = a.n + b.n; if (n) { a.x = (a.sx + b.sx) / n; a.y = (a.sy + b.sy) / n; }
      a.sx += b.sx; a.sy += b.sy; a.n = n; a.lost += b.lost; a.slain += b.slain; a.seen = Math.max(a.seen, b.seen); a.met ||= b.met;
      for (const [id, k] of b.kills) if (!a.kills.has(id) || a.kills.get(id).from > k.from) a.kills.set(id, k);
      fights.splice(j, 1);
    }
    for (const u of men) {
      const f = near(u); if (!f) continue;
      if (s.team[u.owner] === s.team[PLAYER]) {
        f.mine++; f.myHp += u.hp; f.myHeart += u.routUntil ? 0 : morale(u);
        if (u.owner === PLAYER) { f.ids.push(u.id); if (!f.kills.has(u.id)) f.kills.set(u.id, { kind: u.kind, from: u.kills || 0, n: 0 }); f.kills.get(u.id).n = (u.kills || 0) - f.kills.get(u.id).from; }
      } else { f.foes++; f.foeHp += u.hp; f.foeHeart += u.routUntil ? 0 : morale(u); f.foe = u.owner; if (charging(s, u)) f.rush++; }
    }
    const ended = [];
    fights = fights.filter(f => {
      f.met ||= f.ids.length > 0 && f.foes > 0;
      if (s.time - f.seen < OVER) return true;
      if (f.met && f.lost + f.slain > 3) {
        const top = [...f.kills.values()].sort((a, b) => b.n - a.n)[0];
        ended.push({ x: f.x, y: f.y, foe: f.foe, lost: f.lost, slain: f.slain, won: !f.foes && f.mine > 0, beaten: !f.mine && f.foes > 0, best: top?.n > 1 ? top : null });
      }
      return false;
    });
    return ended;
  }
  // the fight that matters to someone looking at (x, y): the nearest within sight, else the biggest
  function look(at, sight = 22) {
    let best = null, score = -1;
    for (const f of fights) { if (!f.met || !f.mine || !f.foes) continue; const d = Math.sqrt(d2(f, at)), k = d < sight ? 1e4 - d : f.mine + f.foes; if (k > score) { score = k; best = f; } }
    return best;
  }
  return { event, step, look, get fights() { return fights; }, clear() { fights = []; last = -1; } };
}
export const heart = v => v >= 60 ? 'steady' : v >= 35 ? 'wavering' : 'breaking';
// how loud the melee is where the camera looks: 0 to 1
export function uproar(s, cam) {
  let n = 0;
  for (const u of s.units.values()) if (u.anim === 'attack' && !UNITS[u.kind].ranged && soldier(u)) { const d = Math.sqrt((u.x - cam.x) ** 2 + (u.y - cam.y) ** 2); if (d < 18) n += 1 - d / 18; }
  return n < 1.5 ? 0 : Math.min(1, n / 26) ** .7 * Math.max(0, Math.min(1, (62 - cam.dist) / 44));
}
