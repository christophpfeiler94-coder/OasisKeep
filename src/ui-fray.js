// The bar over a fight: both sides' strength and courage, the three battle commands and Rally one touch away, a warning when
// the enemy charges, and a few words when it is over. What it shows comes from fray.js.
import { PLAYER, UNITS } from './defs.js';
import { lordName } from './enemy-ai.js';
import { createFray, heart } from './fray.js';
import { CRIES, answers, readyAt } from './cries.js';
import { battleCry, soundHorn } from './orders.js';
import { keyName } from './keys.js';

const line = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const COMMANDS = [
  { id: 'charge', key: 'charge', name: 'Charge', icon: line('M3 12H15M11 6L18 12L11 18M3 7H7M3 17H7M21 5V19'), tip: 'Charge ({charge}): men on foot and riders run at the enemy. The first blow lands half again as hard and staggers him. Breaks on men who hold the line.' },
  { id: 'volley', key: 'volley', name: 'Volley', icon: line('M4 20L12 12M4 13L9 8M11 20L16 15M12 12V8M12 12H8M9 8V4M9 8H5M16 15V11M16 15H12M20 4V8'), tip: 'Volley ({volley}): bowmen wait for each other and loose together. Each arrow does double damage and shakes whoever it hits.' },
  { id: 'hold', key: 'brace', name: 'Hold', icon: line('M4 5L8 4L12 5V12Q12 17 8 19Q4 17 4 12ZM12 5L16 4L20 5V12Q20 17 16 19Q12 17 12 12'), tip: 'Hold the line ({brace}): for 8 seconds men on foot stand fast, take 40% less from the front and break any charge that runs into them.' },
  { id: 'rally', key: 'rally', name: 'Rally', icon: line('M3 15Q12 15 18 4L22 14Q16 20 3 18ZM6 18V21'), tip: 'Rally ({rally}): sound the horn. Restores courage and stops a rout.' },
];
const ready = (u, id) => id === 'rally' ? (UNITS[u.kind].siege ? null : u.hornReady || 0) : answers(u.kind, id) ? readyAt(u, id) : null;
// seconds until the first of these men can do it again; null if none of them ever can
export function waitFor(state, units, id) {
  let best = null; for (const u of units) { const t = ready(u, id); if (t != null && (best === null || t < best)) best = t; }
  return best === null ? null : Math.max(0, best - state.time);
}

export function frayBar(app, { toast, fillKeys }) {
  const S = () => app.state, fray = createFray(), host = document.getElementById('hud') || document.body;
  const box = document.createElement('div'); box.id = 'fray'; box.className = 'hidden';
  box.innerHTML = `<button class="scale" type="button"><span class="side mine"><b class="num"></b><small></small></span><span class="beam"><i></i></span><span class="side foe"><b class="num"></b><small></small></span></button><p class="call" role="status"></p><div class="cries"></div>`;
  host.append(box);
  const scale = box.querySelector('.scale'), beam = box.querySelector('.beam i'), call = box.querySelector('.call'), row = box.querySelector('.cries');
  const mine = box.querySelector('.mine'), foe = box.querySelector('.foe');
  let now = null, shout = '', shoutUntil = 0;
  // the selected soldiers, or without any the men in the fight on show
  const picked = () => { const out = []; for (const id of app.sel.units) { const u = S().units.get(id); if (u && u.owner === PLAYER && u.kind !== 'peasant') out.push(u); } return out; };
  const men = () => { const sel = picked(); return sel.length ? sel : (now?.ids || []).map(id => S().units.get(id)).filter(Boolean); };
  function give(id) {
    if (app.replay?.active) return;
    const us = men(); if (!us.length) { toast('Select soldiers first.', 'info'); return; }
    const ids = us.map(u => u.id), r = id === 'rally' ? soundHorn(S(), ids) : battleCry(S(), ids, id);
    if (r?.ok === false) toast(r.reason, 'info'); else if (id !== 'rally') app.audio.ack('attack');
    paint(true); app.ui?.selectionChanged();
  }
  function button(c, cls = 'cry') {
    const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.dataset.cry = c.id;
    b.innerHTML = `${c.icon}<span class="num">${c.name}</span><kbd data-key="${c.key}" aria-hidden="true">${keyName(c.key)}</kbd><i class="wait"></i>`;
    b.title = fillKeys(c.tip); b.onclick = () => give(c.id); return b;
  }
  // shows on a set of buttons what these men can do now
  function dress(buttons, units) {
    for (const b of buttons) {
      const id = b.dataset.cry, left = waitFor(S(), units, id), cd = CRIES[id]?.cd || 60, name = COMMANDS.find(c => c.id === id).name;
      b.classList.toggle('hidden', left === null); b.disabled = !(left <= 0);
      b.querySelector('.wait').style.transform = `scaleX(${left ? Math.min(1, left / cd) : 0})`;
      const t = left > 0 ? `${Math.ceil(left)} s` : name, s = b.querySelector('span'); if (s.textContent !== t) s.textContent = t;
      b.classList.toggle('urge', id === 'hold' && left === 0 && !!now?.rush);
    }
  }
  const own = COMMANDS.map(c => button(c)); row.append(...own);
  scale.onclick = () => { if (now) { app.input?.stopFollowing(); app.R.lookAt(now.x, now.y); } };
  function paint() {
    const f = now; box.classList.toggle('hidden', !f); document.body.classList.toggle('fighting', !!f);
    if (!f) return;
    const far = Math.hypot(f.x - app.R.cam.x, f.y - app.R.cam.y) > 22;
    const set = (n, t) => { if (n.textContent !== t) n.textContent = t; };
    set(mine.querySelector('b'), String(f.mine)); set(foe.querySelector('b'), String(f.foes));
    const a = f.mine ? heart(f.myHeart / f.mine) : 'gone', b = f.foes ? heart(f.foeHeart / f.foes) : 'gone';
    set(mine.querySelector('small'), `Your men · ${a}`); mine.dataset.heart = a;
    set(foe.querySelector('small'), `${lordName(S(), f.foe)} · ${b}`); foe.dataset.heart = b;
    beam.style.width = Math.round(100 * f.myHp / Math.max(1, f.myHp + f.foeHp)) + '%';
    scale.title = far ? 'Go to this fight' : 'Strength and courage of both sides';
    set(call, S().time < shoutUntil ? shout : far ? 'Your men are fighting. Click to go there.' : '');
    call.classList.toggle('alarm', S().time < shoutUntil);
    const inPanel = app.sel.units.size > 0 && !app.input?.touch && !document.getElementById('combat')?.classList.contains('hidden'); // the same buttons, right there
    row.classList.toggle('hidden', inPanel); if (!inPanel) dress(own, men());
  }
  function update() {
    const s = S(), ended = fray.step(s);
    now = s.over ? null : fray.look(app.R.cam); app.audio.fight?.(now ? now.mine + now.foes : 0);
    for (const e of ended) {
      const cost = `${e.slain} of the enemy fell, ${e.lost} of yours.`, hero = e.best ? ` Your best man, ${UNITS[e.best.kind].label.toLowerCase()}, killed ${e.best.n}.` : '';
      toast((e.won ? 'The field is yours. ' : e.beaten ? 'The field is lost. ' : 'The fight is over. ') + cost + hero, e.beaten ? 'bad' : e.won ? 'good' : 'info', 7000);
      if (e.won) app.audio.cheer?.(e.x, e.y);
    }
    paint();
  }
  function events(list) {
    for (const e of list) {
      fray.event(S(), e);
      if (e.type !== 'cry' || S().team[e.owner] === S().team[PLAYER] || !now || Math.hypot(e.x - now.x, e.y - now.y) > 18) continue;
      const who = lordName(S(), e.owner), key = keyName('brace');
      shout = e.cry === 'charge' ? `${who}'s men charge! Hold the line (${key})` : e.cry === 'volley' ? `${who}'s bowmen draw together` : `${who}'s men hold the line. Do not charge them head on`;
      shoutUntil = S().time + 3.5;
    }
  }
  return { update, events, give, button, dress, get fighting() { return !!now; }, reset() { fray.clear(); now = null; shoutUntil = 0; paint(); } };
}
