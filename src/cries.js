// Battle commands: what a lord shouts to his men in the thick of a fight. A command changes no orders: it lasts a few seconds,
// and each soldier has to get his breath back before he answers the same one again. Pure rules, on the 20 Hz clock; military.js
// moves the men and lands the blows.
//   charge  men on foot and riders run at the nearest enemy; a man's first blow lands harder and staggers whoever takes it
//   volley  bowmen draw, wait for each other and loose together
//   hold    men on foot plant their feet: they step up to an enemy but no further, do not run away, and a charge breaks on them from the front
// Since state.roster 17 rival lords use them too, and a rider's charge staggers. Older recordings play as they did; a save is
// opened to it (openCries). Campaign lords were tuned without commands and give none.
import { UNITS } from './defs.js';
import { stamina } from './tactics.js';
import { atan2 } from './dmath.js';

export const CRIES = {
  charge: { label: 'Charge', cd: 45, last: 6, seek: 10, pace: 1.3, blow: 1.5, run: 1, stagger: .5, push: .32, morale: 10, shock: 8, tire: 12 },
  volley: { label: 'Volley', cd: 22, draw: .8, blow: 2, shock: 12 },
  hold:   { label: 'Hold the line', cd: 45, last: 8, guard: .6, morale: 10, step: 1.3, daze: .9, shock: 12 },
};
const READY = { charge: 'chargeReady', volley: 'volleyReady', hold: 'holdReady' };
export const drilled = state => state.roster >= 17 || !!state.cries;
export function openCries(state) { if (!drilled(state)) state.cries = true; }
export const charging = (state, u) => (u.chargeUntil || 0) > state.time;
export const holding = (state, u) => (u.holdUntil || 0) > state.time;

// is this a command for a man of his kind?
export function answers(kind, cry) {
  const d = UNITS[kind];
  if (!d || !d.dmg || d.siege || d.big || d.engineer || d.dig || d.healer || d.drum) return false;
  return cry === 'volley' ? !!d.ranged : cry === 'hold' ? !d.ranged && !d.mounted : cry === 'charge' && !d.ranged;
}
export const readyAt = (u, cry) => u[READY[cry]] || 0;
const able = (state, u, cry) => u.hp > 0 && !u.routUntil && answers(u.kind, cry) && readyAt(u, cry) <= state.time &&
  (cry !== 'charge' || !u.tw && !u.wl && stamina(u) >= 20) && !(cry === 'hold' && u.tw);

// foe(u, R): the nearest enemy soldier he could fight within R tiles. reach(u): how far he shoots
export function giveCry(state, units, cry, { foe, reach, emit }) {
  const C = CRIES[cry]; if (!C) return { ok: false, reason: 'Unknown command.' };
  const kind = units.filter(u => answers(u.kind, cry));
  if (!kind.length) return { ok: false, reason: cry === 'volley' ? 'Only bowmen can loose a volley.' : 'None of these soldiers can do that.' };
  const ready = kind.filter(u => able(state, u, cry));
  if (!ready.length) return { ok: false, reason: kind.some(u => readyAt(u, cry) <= state.time) ? 'They are too spent for that.' : 'They need a moment before they can do that again.' };
  const men = [];
  for (const u of ready) {
    const t = foe(u, cry === 'charge' ? C.seek : cry === 'volley' ? reach(u) : 12);
    if (!t && cry !== 'hold') continue;
    men.push(u);
    u[READY[cry]] = state.time + C.cd;
    if (cry === 'volley') { u.volley = { id: t.id, due: state.time + C.draw, k: C.blow }; continue; }
    u.morale = Math.min(100, (u.morale ?? 85) + C.morale);
    u.chargeUntil = cry === 'charge' ? state.time + C.last : 0;
    u.holdUntil = cry === 'hold' ? state.time + C.last : 0;
    if (cry === 'charge') { u.tu = t.id; u.run = 0; }
    else { u.path = null; u.pk = 0; u.holdAt = [u.x, u.y]; if (t) u.dir = atan2(t.y - u.y, t.x - u.x); }
  }
  if (!men.length) return { ok: false, reason: cry === 'charge' ? 'No enemy is close enough to charge.' : 'No enemy is within bowshot.' };
  let x = 0, y = 0; for (const u of men) { x += u.x; y += u.y; }
  x /= men.length; y /= men.length;
  if (cry === 'volley') men.reduce((a, b) => (b.x - x) ** 2 + (b.y - y) ** 2 < (a.x - x) ** 2 + (a.y - y) ** 2 ? b : a).volley.lead = 1;
  emit(state, { type: 'cry', cry, x, y, n: men.length, owner: men[0].owner });
  return { ok: true, n: men.length };
}

// ---------- the rival lords ----------
// Twice a second each computer lord looks at his men in the field. He answers a charge first, then looses his bowmen, then
// charges, never two commands within PAUSE seconds, and only for a band of BAND men or more who stand together.
const PAUSE = 7, BAND = 5, NEAR = 8;
export function rivalCries(state, mil, list, tools) {
  if (!drilled(state) || state.mission || (mil.cryT = (mil.cryT || 0) + 1) % 10) return;
  for (const L of state.lords) {
    const ai = state.ais?.[L.owner]; if (!ai || ai.dead || tools.human(L.owner)) continue;
    const skill = ai.diff || state.diff; if (skill === 'easy') continue;
    const said = mil.cried ||= {}; if ((said[L.owner] || 0) > state.time) continue;
    for (const cry of skill === 'hard' ? ['hold', 'volley', 'charge'] : ['volley', 'charge']) {
      const band = gather(state, list, L.owner, cry, tools); if (!band) continue;
      if (giveCry(state, band, cry, tools).ok) { said[L.owner] = state.time + PAUSE; break; }
    }
  }
}
function gather(state, list, owner, cry, { foe, reach }) {
  const men = [];
  for (const u of list) {
    if (u.owner !== owner || u.garr && cry === 'charge' || holding(state, u) || charging(state, u) || !able(state, u, cry)) continue;
    const t = foe(u, cry === 'volley' ? reach(u) : cry === 'charge' ? CRIES.charge.seek - 2 : NEAR); if (!t) continue;
    const d2 = (t.x - u.x) ** 2 + (t.y - u.y) ** 2;
    if (cry === 'charge' && d2 < 4) continue;            // already hand to hand
    if (cry === 'hold' && !(charging(state, t) || UNITS[t.kind].mounted && !UNITS[t.kind].ranged && (t.run || 0) > 1.5)) continue;
    men.push(u);
  }
  if (men.length < BAND) return null;
  for (const a of men) { const band = men.filter(u => (u.x - a.x) ** 2 + (u.y - a.y) ** 2 < NEAR * NEAR); if (band.length >= BAND) return band; }
  return null;
}
