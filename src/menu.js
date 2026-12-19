import { graphicsChoice, graphicsLabel } from './graphics-api.js';
import { AO_MODES, AA_METHODS, LIGHT_PASSES, PROFILES, RESOLUTIONS } from './render-quality.js';
// Main menu (Stronghold Crusader-style), campaign map + briefings, pause menu, options and the in-game objective tracker.
import { weatherFx, setWeatherFx, LIGHT, lighting, setLighting, SHUTTERS, MIRAGE, shutterMode, mirageMode, motionPrefs } from './fxprefs.js';
import { ACTIONS, keyOf, keyName, nameOf, norm, refuse, bind, unbind, resetKeys, keysChanged } from './keys.js';
import { CHANNELS } from './audio.js';
import { MIXES } from './acoustics.js';
import { IMPACTS,impactMode,smoothing,haptics,setFeedback,pulse } from './feedback.js';
import { LORDS, cleanName, cleanCode } from './net.js';
import { HOUSES, houseId } from './civilizations.js';
import ICONS from '../assets/icons/buildings.js';
import MENU_ART from '../assets/icons/menu.js';
import { makeZip } from './zip.js';
import { attachHonours, elapsed as mmss, victoryStandards } from './ui-honours.js';
import { CAMPAIGN, CAMPAIGNS, selectCampaign, campaignOf, labelIn, missionById, missionIndex, progress, unlocked, nextMission, resetProgress, markDone, newBuildings, objectiveText, objectiveValue, visibleObjectives, mainObjectives, bonusObjectives, maxStars, unlockAll, setUnlockAll } from './campaign.js';
import { MAPS } from './maps.js';
import { LORD_COLORS } from './defs.js';
import { DIFFICULTIES } from './enemy-ai.js';
import { SLOTS, SLOT_LABEL, listSaves, latestSave, deleteSave, exportSave } from './save.js';
import { BUILDINGS, UNITS, PLAYER } from './defs.js';
import { lordName } from './enemy-ai.js';

const $ = (id) => document.getElementById(id);
let dlP = null; const getDownloads = () => (dlP = dlP || (window.claude && window.claude.use ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null)));
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- the campaign map: the same desert the battles are fought on, drawn as an old chart ----------
const OASES = [[14, 58, 3], [24, 44, 2.2], [36, 38, 3.6], [48, 30, 2.4], [40, 16, 4.6], [8, 30, 2], [56, 52, 2.2], [26, 10, 2]];
const ROCKS = [[5, 44, 2.4], [30, 58, 2.4], [58, 34, 2.4], [52, 6, 2.6], [18, 24, 2], [46, 44, 2], [60, 60, 3], [6, 6, 3], [30, 24, 1.8]];
// a cliff line and a dry river drawn across the region (the battle maps' landmarks)
const CLIFF = 'M 4 56 L 12 50 L 20 49 L 26 44';
const RIVER = 'M 70 52 Q 62 50 58 42 T 52 30';
const P = (v) => (v / 64) * 100;
function castle(x, y, col, flag) { // tiny keep glyph with a pennant
  return `<g transform="translate(${x} ${y})"><path d="M-3.2 2.4V-1.6h1.1v-1h1v1h2.2v-1h1v1h1.1v4z" fill="${col}" stroke="#3a2a14" stroke-width=".35"/>
    <path d="M-.9 2.4v-1.6a.9.9 0 0 1 1.8 0v1.6z" fill="#2a1d0e"/><path d="M0 -2.6v-3.2" stroke="#3a2a14" stroke-width=".35"/><path d="M0 -5.8l${flag} .7L0 -4.4z" fill="${col}" stroke="#3a2a14" stroke-width=".25"/></g>`;
}
function mapSVG(sel) {
  if (CAMPAIGN.id === 'persia') return persiaSVG(sel);
  const done = progress().done, ms = CAMPAIGN.missions;
  let s = `<svg viewBox="0 0 100 100" class="chart" role="img" aria-label="Campaign map">
  <defs>
    <radialGradient id="campParch" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#f1dfb2"/><stop offset=".7" stop-color="#e2c68e"/><stop offset="1" stop-color="#b98f55"/></radialGradient>
    <pattern id="hatch" width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0v1.2" stroke="#7a6248" stroke-width=".35"/></pattern>
    <filter id="campRough"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .12  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  </defs>
  <rect width="100" height="100" fill="url(#campParch)"/><rect width="100" height="100" fill="#000" filter="url(#campRough)"/>`;
  for (let i = 0; i < 9; i++) { // dune ridges
    const y = 8 + i * 10.5, o = (i % 3) * 7;
    s += `<path d="M${-5 + o} ${y} q 8 -3.2 16 0 t 16 0 t 16 0 t 16 0 t 16 0 t 16 0 t 16 0" fill="none" stroke="#a5814e" stroke-opacity=".32" stroke-width=".45"/>`;
  }
  for (const [x, y, r] of OASES) s += `<circle cx="${P(x)}" cy="${P(y)}" r="${P(r + 4.2)}" fill="#7f9a4a" fill-opacity=".34"/>`;
  for (const [x, y, r] of OASES) {
    s += `<circle cx="${P(x)}" cy="${P(y)}" r="${P(r)}" fill="#6b9fb0" stroke="#3f6b78" stroke-width=".4"/>`;
    for (let k = 0; k < 5; k++) { const a = k * 1.26 + x, d = P(r + 2.2); s += `<text x="${P(x) + Math.cos(a) * d}" y="${P(y) + Math.sin(a) * d}" class="palm">♣</text>`; }
  }
  for (const [x, y, r] of ROCKS) s += `<circle cx="${P(x)}" cy="${P(y)}" r="${P(r)}" fill="url(#hatch)" stroke="#6b5640" stroke-width=".3" stroke-dasharray=".8 .5"/>`;
  s += `<path d="${CLIFF}" fill="none" stroke="#6b5640" stroke-width="1.6" stroke-dasharray="1.2 .6" stroke-linecap="round"/><path d="${RIVER}" fill="none" stroke="#6b9fb0" stroke-width="1.4" stroke-linecap="round"/>`;
  s += castle(14, 92, '#3e74c8', 1.8) + castle(87, 10, '#c2402f', 1.8) + castle(90, 44, '#2f9e6a', 1.8) + castle(26, 20, '#8a4fc4', -1.8) + castle(84, 74, '#d6962a', 1.8);
  // the road
  for (let i = 1; i < ms.length; i++) {
    const [ax, ay] = ms[i - 1].place, [bx, by] = ms[i].place, mx = (ax + bx) / 2 + (by - ay) * 0.18, my = (ay + by) / 2 - (bx - ax) * 0.18;
    s += `<path d="M${ax} ${ay} Q${mx} ${my} ${bx} ${by}" class="road${done[ms[i - 1].id] ? ' won' : ''}"/>`;
  }
  ms.forEach((m, i) => {
    const [x, y] = m.place, st = done[m.id] ? 'won' : unlocked(m.id) ? 'open' : 'locked';
    s += `<g class="node ${st}${m.id === sel ? ' sel' : ''}" data-m="${m.id}" tabindex="0" role="button" aria-label="Battle ${ROMAN[i]}: ${esc(m.title)} (${st})">
      <circle cx="${x}" cy="${y}" r="5.6" class="halo"/><circle cx="${x}" cy="${y}" r="4.1" class="disc"/>
      <text x="${x}" y="${y + 1.25}" class="num">${st === 'won' ? '✓' : ROMAN[i]}</text>
      <text x="${x}" y="${y + 8.6}" class="cap">${esc(m.title)}</text>${done[m.id] ? `<text x="${x}" y="${y - 5.6}" class="stars">${'★'.repeat(done[m.id].stars || 1)}${'☆'.repeat(Math.max(0, maxStars(m) - (done[m.id].stars || 1)))}</text>` : ''}</g>`;
  });
  s += `<g transform="translate(91 90)" class="rose"><circle r="5.5" fill="none" stroke="#6b5640" stroke-width=".3"/><path d="M0-6.5 1.2-1.2 6.5 0 1.2 1.2 0 6.5-1.2 1.2-6.5 0-1.2-1.2z" fill="#8a6a3e" stroke="#4a3620" stroke-width=".2"/><text y="-7.4" class="lbl">N</text></g>`;
  return s + '</svg>';
}

// ---------- the Persia campaign's map: Mesopotamia to Khorasan as an old chart ----------
// 0–100 both ways: x from 36°E to 66°E, y from 42°N down to 24°N (stretched north–south, as old charts often were)
const GULF = 'M41.7 66.7 C45 69 47 71 49.3 72.2 S55 75.5 60 79 S65 82.5 67.7 83.3 S71 88 72.7 90 S82 93.5 100 95 V100 H58 C59 98.5 61 95 63 92 S66 87.5 67.7 86.7 C65.5 88 62 89.5 58 90 S52.5 92.2 50.7 91.7 S48.5 88 47.6 85.6 S45 80 43.4 76.5 S41 72.5 40 70.6 Z';
const CASPIAN = 'M43 0 H53 C54.5 1.5 56 3 57 5.5 S59.6 9.5 60 11.5 S61.4 16 61 18 S60 22.5 59 24 S57.4 27 56 27.8 S52 28.8 50 28.6 S47 27.8 46 27 S44 24 44 22 S45.2 16 45 14 S43.4 9.5 43.5 7 S43 2 43 0 Z';
const EUPHRATES = 'M8.3 0 C8 8 8.3 14 8.3 19.4 S9 27 10 30.6 S13 36 15 38.9 S19 42.5 21.7 44.4 S26 50 28 52.8 S31.5 58 33.3 61 S36 61.3 38 61';
const TIGRIS = 'M17 0 C18 8 19 18 20 25 S22.5 29.5 23.7 31.7 S24.8 36 25.3 38.9 S27 45 28 48.3 S30.5 52 32.3 54.4 S36 59 38 61';
const SHATT = 'M38 61 L41.7 66.7';
const KARUN = 'M50 46 C47 52 45 56 43.5 60 S42 64 41.7 66.7';
const ZAGROS = [[24, 22], [28, 26], [31.5, 30], [35, 34.5], [41, 44], [44, 48.5], [47, 53], [50, 57.5], [56, 64], [59, 68], [62, 64], [66, 76], [70, 79.5]];
const ALBORZ = [[42, 33], [46, 32.4], [50, 32.4], [54, 32], [58, 31.5], [62, 30.6], [66, 29.8], [70, 28.6]];
const HINDUKUSH = [[86, 22], [90, 24], [94, 26], [98, 28]];
const CITIES = [ // [x, y, name, which side the label goes (0: centred), how far below]
  [41, 54.4, 'Susa', -1, 0], [76, 32.2, 'Nishapur', -1, 0], [86, 24.4, 'Merv', 1, 0], [87.3, 42.8, 'Herat', 0, 3.4],
];
function persiaSVG(sel) {
  const ms = CAMPAIGN.missions, done = progress().done;
  let s = `<svg viewBox="0 0 100 100" class="chart" role="img" aria-label="Campaign map of Persia">
  <defs>
    <radialGradient id="campParch" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#f1dfb2"/><stop offset=".7" stop-color="#e2c68e"/><stop offset="1" stop-color="#b98f55"/></radialGradient>
    <filter id="campRough"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .12  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
    <pattern id="waves" width="4" height="2" patternUnits="userSpaceOnUse"><path d="M0 1.4 q1 -.8 2 0 t2 0" fill="none" stroke="#3f6b78" stroke-opacity=".35" stroke-width=".22"/></pattern>
  </defs>
  <rect width="100" height="100" fill="url(#campParch)"/><rect width="100" height="100" fill="#000" filter="url(#campRough)"/>`;
  // deserts of the plateau, the green of the two rivers
  s += '<ellipse cx="68" cy="44" rx="13" ry="7" fill="#c79a5c" fill-opacity=".16"/><ellipse cx="78" cy="62" rx="9" ry="9" fill="#c79a5c" fill-opacity=".13"/>';
  s += '<path d="M8 22 C12 30 18 38 24 46 S32 57 37 62 L40 64 C36 60 30 54 26 49 S18 40 14 33 S9 26 8 22 Z" fill="#7f9a4a" fill-opacity=".3"/>';
  for (const d of [GULF, CASPIAN]) s += `<path d="${d}" fill="#7fa9b4"/><path d="${d}" fill="url(#waves)" stroke="#3f6b78" stroke-width=".4"/>`;
  for (const d of [EUPHRATES, TIGRIS, SHATT, KARUN]) s += `<path d="${d}" fill="none" stroke="#5c8c9a" stroke-width=".7" stroke-linecap="round"/>`;
  const range = (pts, h) => pts.map(([x, y], k) => { const t = y - h + (k % 2) * 0.5; return `<path d="M${x - 2.1} ${y + 0.8} Q${x - 0.9} ${t + 0.9} ${x} ${t} Q${x + 1} ${t + 1} ${x + 2.1} ${y + 0.8}Z" fill="#a8875a" fill-opacity=".85"/><path d="M${x} ${t} Q${x + 0.7} ${t + 1.4} ${x + 1.2} ${y + 0.6} M${x + 0.45} ${t + 0.7} l.5 .9 M${x + 0.8} ${t + 1.5} l.45 .8" fill="none" stroke="#5e4628" stroke-width=".22" stroke-linecap="round"/>`; }).join('');
  s += range(ZAGROS, 2.4) + range(ALBORZ, 2.2) + range(HINDUKUSH, 2.6);
  const L = (x, y, t, cls = '', size) => `<text x="${x}" y="${y}" class="lbl ${cls}"${size ? ` style="font-size:${size}px"` : ''}>${t}</text>`;
  s += L(52, 18, 'Mare', 'sea', 2.4) + L(52, 20.8, 'Caspium', 'sea', 2.4) + L(64, 88.5, 'Sinus Persicus', 'sea', 2.6);
  s += L(12, 68, 'BABYLONIA', 'reg', 2.4) + L(70, 52, 'Dasht-e Kavir', 'reg', 2.3) + L(80, 68, 'Dasht-e Lut', 'reg', 2.3) + L(67, 61, 'PARS', 'reg', 2.6) + L(48, 29.5, 'MEDIA', 'reg', 2.6) + L(72, 38, 'KHORASAN', 'reg', 2.6) + L(24, 15, 'Tigris', 'riv', 2) + L(92, 15, 'Hindu Kush', 'reg', 2);
  for (const [x, y, n, side, dy] of CITIES) s += `<circle cx="${x}" cy="${y}" r=".7" fill="#5a3d1c"/><text x="${x + side * 1.3}" y="${y + 0.8 + dy}" class="lbl" style="font-size:2.1px;text-anchor:${side > 0 ? 'start' : side < 0 ? 'end' : 'middle'}">${n}</text>`;
  // the road through two thousand years
  for (let i = 1; i < ms.length; i++) {
    const [ax, ay] = ms[i - 1].place, [bx, by] = ms[i].place, [mx, my] = ms[i].via || [(ax + bx) / 2 + (by - ay) * 0.15, (ay + by) / 2 - (bx - ax) * 0.15];
    s += `<path d="M${ax} ${ay} Q${mx} ${my} ${bx} ${by}" class="road${done[ms[i - 1].id] ? ' won' : ' faint'}"/>`;
  }
  ms.forEach((m, i) => {
    const [x, y] = m.place, st = done[m.id] ? 'won' : unlocked(m.id) ? 'open' : 'locked', up = m.lab === 'up', lx = Math.min(87, Math.max(13, x));
    s += `<g class="node ${st}${m.id === sel ? ' sel' : ''}" data-m="${m.id}" tabindex="0" role="button" aria-label="Battle ${ROMAN[i]}: ${esc(m.title)}, ${esc(m.year)} (${st})">
      <circle cx="${x}" cy="${y}" r="5.6" class="halo"/><circle cx="${x}" cy="${y}" r="4.1" class="disc"/>
      <text x="${x}" y="${y + 1.25}" class="num">${st === 'won' ? '✓' : ROMAN[i]}</text>
      <text x="${lx}" y="${up ? y - 8.6 : y + 8.4}" class="cap">${esc(m.title)}</text><text x="${lx}" y="${up ? y - 5.9 : y + 11.1}" class="cap yr">${esc(m.year)}</text>${done[m.id] ? `<text x="${x}" y="${up ? y + 7.4 : y - 5.6}" class="stars">${'★'.repeat(done[m.id].stars || 1)}${'☆'.repeat(Math.max(0, maxStars(m) - (done[m.id].stars || 1)))}</text>` : ''}</g>`;
  });
  s += `<g transform="translate(8 92)" class="rose"><circle r="4.8" fill="none" stroke="#6b5640" stroke-width=".3"/><path d="M0-5.7 1-1 5.7 0 1 1 0 5.7-1 1-5.7 0-1-1z" fill="#8a6a3e" stroke="#4a3620" stroke-width=".2"/><text y="-6.5" class="lbl">N</text></g>`;
  return s + '</svg>';
}

function lordLine(m, L) {
  const a = L.ai, D = { ...(DIFFICULTIES[a.base] || {}), ...a };
  if (L.note) return L.note;
  if (L.ally) return 'Fights at your side.';
  if (D.grace >= 1e8) return 'Watches from his keep and will not march against you.';
  if (L.hold) return 'Biding his time — for now.';
  const mins = Math.max(1, Math.round(D.grace / 60));
  return `First army after about ${mins} minute${mins > 1 ? 's' : ''}, ${D.first} strong, growing by ${D.step} each time${D.siegeFrom <= 4 ? ', with rams and catapults soon after' : ''}.`;
}
function startLine(m) {
  const st = m.start || {}, bits = [];
  const nb = (st.build || []).length; if (nb) bits.push(`${nb} buildings already standing`);
  const sol = st.soldiers ? Object.entries(st.soldiers).map(([k, n]) => `${n} ${UNITS[k].label.toLowerCase()}${n > 1 ? 's' : ''}`) : [];
  if (sol.length) bits.push(sol.join(', '));
  const r = st.res || {}; bits.push(['wood', 'stone', 'gold'].filter((k) => r[k]).map((k) => `${r[k]} ${k}`).join(', '));
  if (st.idle) bits.push(`${st.idle} peasants`);
  return bits.filter(Boolean).join(' · ');
}

export function createMenu(app) {
  const screens = { menu: $('menu'), camp: $('camp'), pause: $('pause'), opts: $('opts'), saves: $('saves'), mp: $('mp') };
  let saveMode = 'load', lastSave = null;
  let current = null, back = null, sel = null;

  // ---------- main menu ----------
  const ITEMS = [
    { id: 'continue', icon: 'tower', label: 'Continue', sub: 'Return to the battle', desc: 'Go back to the battle you left. It is paused where you stopped.' },
    { id: 'load', icon: 'stockpile', label: 'Load Game', sub: 'Pick up a saved battle', desc: 'Go back to a battle you saved, or to the last autosave. The game saves by itself every two minutes and when you close the tab.' },
    { id: 'campaign', icon: 'keep', label: 'Campaign', sub: CAMPAIGNS.map((c) => c.title).join(' · '), desc: CAMPAIGNS.map((c) => `${c.title}: ${c.blurb}`).join(' ') },
    { id: 'skirmish', icon: 'barracks', label: 'Skirmish', sub: 'You against the rival lord', desc: 'A single battle on a fresh map. Choose how fierce the rival lord is, then build, fight and break his keep.' },
    { id: 'online', icon: 'market', label: 'Multiplayer', sub: 'Play with friends', desc: 'Open a lobby and send your friends its code, or join one with the code they give you. Two to four players, against each other or together against the computer.' },
    { id: 'help', icon: 'chapel', label: 'How to Play', sub: 'Controls and first steps', desc: 'The basics of building, feeding your people and commanding soldiers, and every keyboard and mouse control.' },
    { id: 'options', icon: 'mill', label: 'Options', sub: 'Sound, keys and graphics', desc: 'Choose what you hear, change the keyboard controls, set the graphics and manage campaign progress.' },
  ];
  const nav = $('mmNav');
  nav.innerHTML = ITEMS.map((it) => `<button class="mm-item" data-go="${it.id}" id="mm-${it.id}"><span class="medal${MENU_ART[it.id] ? ' art' : ''}"><img alt="" src="${MENU_ART[it.id] || ICONS[it.icon] || ''}"></span><span class="tx"><b>${it.label}</b><small>${esc(it.sub)}</small></span></button>`).join('');
  const descEl = $('mmDesc');
  const setDesc = (t) => { descEl.textContent = t; };
  for (const b of nav.children) {
    const it = ITEMS.find((x) => x.id === b.dataset.go);
    b.addEventListener('mouseenter', () => setDesc(it.desc)); b.addEventListener('focus', () => setDesc(it.desc));
    b.onclick = () => go(it.id);
  }
  function inProgress() { return app.started && !app.ended; }
  function renderMenu() {
    $('mm-continue').classList.toggle('hidden', !inProgress() && !lastSave);
    $('mm-continue').querySelector('small').textContent = inProgress() ? 'Return to the battle' : lastSave ? `Last saved: ${lastSave.title || 'battle'}` : '';
    if (!inProgress()) latestSave().then((m) => { const had = !!lastSave; lastSave = m; if (!!m !== had && current === 'menu') renderMenu(); }).catch(() => {});
    $('mmProgress').textContent = CAMPAIGNS.map((c) => { const done = Object.keys(progress(c).done).length, n = c.missions.length; return done >= n ? `${c.title}: all ${n} battles won` : done ? `${c.title}: ${done} of ${n} battles won` : ''; }).filter(Boolean).join(' · ');
    setDesc(inProgress() ? ITEMS[0].desc : 'Raise a fortress from the sand. Feed your people. Break the rival lord across the dunes.');
  }
  function go(id) {
    app.audio.unlock();
    if (id === 'continue') { if (inProgress()) { hide(); app.resume(); } else if (lastSave) loadSlot(lastSave.slot); }
    else if (id === 'load') { saveMode = 'load'; show('saves', 'menu'); }
    else if (id === 'campaign') { sel = (nextMission() || CAMPAIGN.missions[CAMPAIGN.missions.length - 1]).id; show('camp', 'menu'); }
    else if (id === 'online') { if (inProgress() && app.canSave()) app.save('auto').catch(() => {}); show('mp', 'menu'); }
    else if (id === 'skirmish') { hide(); app.newSkirmish(); }
    else if (id === 'help') { hide(); app.showHelp('menu'); }
    else if (id === 'options') show('opts', 'menu');
  }

  // ---------- campaign map + briefing ----------
  function renderCamp() {
    const box = $('campMap'); box.innerHTML = mapSVG(sel);
    for (const g of box.querySelectorAll('.node')) {
      const pick = () => { sel = g.dataset.m; renderCamp(); };
      g.addEventListener('click', pick); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    }
    const m = missionById(sel), i = missionIndex(sel), done = progress().done[m.id], open = unlocked(m.id);
    $('campTitle').textContent = CAMPAIGN.title; $('campSub').textContent = CAMPAIGN.id === 'persia' ? 'From Cyrus to Shah Abbas · pick a battle' : 'The road to the Red Keep · pick a battle';
    $('brief').innerHTML = `
      <div class="campsw" role="tablist" aria-label="Campaign">${CAMPAIGNS.map((c) => `<button role="tab" data-c="${c.id}" class="${c === CAMPAIGN ? 'on' : ''}" aria-selected="${c === CAMPAIGN}"><b>${esc(c.title)}</b><small>${esc(c.tag || '')}</small></button>`).join('')}</div>
      <button id="showRecord"></button>
      <div class="kicker">Battle ${ROMAN[i]}${m.year ? ' · ' + esc(m.year) : ''} · ${esc(m.kind)}${done ? ' · <span class="won">Won in ' + mmss(done.t) + '</span>' : ''}</div>
      <h2>${esc(m.title)}</h2>
      ${m.story.map((p) => `<p class="story">${esc(p)}</p>`).join('')}
      ${m.history ? `<details class="history"><summary>What really happened</summary><p>${esc(m.history)}</p></details>` : ''}
      <h4>Objectives</h4>
      <ul class="objlist">${mainObjectives(m).filter((o) => !o.phase).map((o) => `<li>${esc(objectiveText(o, m))}</li>`).join('')}${mainObjectives(m).some((o) => o.phase) ? '<li class="more">…more orders will follow in battle</li>' : ''}</ul>
      ${bonusObjectives(m).length ? `<h4>Side goals <span class="stars">${done ? '★'.repeat(done.stars || 1) + '☆'.repeat(Math.max(0, maxStars(m) - (done.stars || 1))) : ''}</span></h4><ul class="objlist bonus">${bonusObjectives(m).map((o) => `<li>${esc(objectiveText(o, m))}</li>`).join('')}</ul>` : ''}
      <h4>Lords on this map · ${esc(MAPS[m.map] ? MAPS[m.map].name : '')}</h4>
      <ul class="lordlist">${m.lords.map((L, k) => `<li><i class="ldot" style="background:${L.color || LORD_COLORS[k + 1]}"></i><b>${esc(L.name)}</b> <span class="${L.ally ? 'ally' : 'foe'}">${L.ally ? 'ally' : 'enemy'}</span><small>${esc(lordLine(m, L))}</small></li>`).join('')}</ul>
      ${newBuildings(m).length ? `<h4>New in this battle</h4><p class="small">${newBuildings(m).map((t) => esc(labelIn(m, t))).join(' · ')}</p>` : ''}${m.names ? `<p class="small era">${Object.entries(m.names).map(([t, n]) => `${esc(BUILDINGS[t] ? labelIn(null, t) : t)} → ${esc(n)}`).join(' · ')} (names of the age)</p>` : ''}
      <h4>You begin with</h4><p class="small">${esc(startLine(m))}</p>
      <div class="actions"><button class="big" id="marchBtn" ${open ? '' : 'disabled'}>${open ? (done ? 'Fight again' : 'March out') : 'Win the battle before it first'}</button>
      <button class="ghostbtn" id="campBack">Main menu</button></div>`;
    $('brief').scrollTop=0;
    attachHonours($('brief'),renderCamp);
    $('marchBtn').onclick = () => { if (!unlocked(m.id)) return; hide(); app.startMission(m.id); };
    $('campBack').onclick = () => show('menu');
    for (const b of $('brief').querySelectorAll('.campsw button')) b.onclick = () => { if (b.dataset.c === CAMPAIGN.id) return; selectCampaign(b.dataset.c); sel = (nextMission() || CAMPAIGN.missions[CAMPAIGN.missions.length - 1]).id; renderCamp(); };
  }

  // ---------- pause ----------
  $('pResume').onclick = () => { hide(); app.resume(); };
  $('pHelp').onclick = () => { hide(); app.showHelp('pause'); };
  $('pRestart').onclick = (e) => { const b = e.currentTarget; if (!b.dataset.armed) { b.dataset.armed = '1'; b.classList.add('danger'); b.textContent = 'Click again: this battle is lost'; return; } hide(); app.retry(); };
  $('pOpts').onclick = () => show('opts', 'pause');
  $('pQuit').onclick = (e) => {
    if (!app.net.playing) { show('menu'); return; }
    const b = e.currentTarget; if (!app.state.over && !b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Click again: your lands are lost'; return; } app.quitOnline();
  };
  function renderPause() {
    app.replay.availability();
    const on = app.net.playing, pq = $('pQuit'); delete pq.dataset.armed; pq.textContent = on ? 'Leave the battle' : 'Quit to main menu';
    for (const id of ['pSave', 'pLoad', 'pRestart']) $(id).classList.toggle('hidden', on);
    if (on) { $('pTitle').textContent = 'Multiplayer'; $('pSub').textContent = 'The battle goes on while this menu is open'; return; }
    const m = app.mission && missionById(app.mission.id);
    $('pTitle').textContent = m ? m.title : 'Skirmish';
    $('pSub').textContent = m ? `Battle ${ROMAN[missionIndex(m.id)]} of ${campaignOf(m).title} · paused` : `Rival lord: ${(DIFFICULTIES[app.diff] || {}).label || ''} · paused`;
    delete $('pRestart').dataset.armed; $('pRestart').classList.remove('danger'); $('pRestart').textContent = m ? 'Restart battle' : 'Restart this map';
  }

  $('pSave').onclick = () => { saveMode = 'save'; show('saves', 'pause'); };
  $('pLoad').onclick = () => { saveMode = 'load'; show('saves', 'pause'); };

  // ---------- saved games ----------
  const when = (t) => { try { return new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } };
  async function loadSlot(slot, file) {
    $('svNote').textContent = 'Loading…';
    try { await app.load(file || slot); hide(); }
    catch (e) { console.warn(e); $('svNote').textContent = `Could not load: ${e.message || e}`; if (current !== 'saves') { saveMode = 'load'; show('saves', 'menu'); $('svNote').textContent = `Could not load: ${e.message || e}`; } }
  }
  async function renderSaves() {
    const saving = saveMode === 'save';
    $('svReplay').classList.toggle('hidden',saving);
    $('svTitle').textContent = saving ? 'Save game' : 'Load game';
    $('svSub').textContent = saving ? 'Pick a slot. The autosave is written by the game every two minutes.' : 'Saved battles in this browser. Download one to keep it safe or move it to another computer.';
    $('svImport').classList.toggle('hidden', saving); $('svNote').textContent = '';
    $('svList').innerHTML = '<div class="svrow empty"><div>Reading saved games…</div></div>';
    let metas = []; try { metas = await listSaves(); } catch (e) { $('svNote').textContent = 'This browser does not allow saving here.'; }
    const by = Object.fromEntries(metas.map((m) => [m.slot, m]));
    const slots = saving ? SLOTS.filter((s) => s !== 'auto') : SLOTS;
    if (current !== 'saves' || (saving ? 'save' : 'load') !== saveMode) return;   // the player moved on meanwhile
    $('svList').innerHTML = slots.map((slot) => {
      const m = by[slot], info = m ? `${esc(m.title || 'Battle')}<small>${when(m.at)} · in battle ${mmss(m.time || 0)} · month ${(m.month || 0) + 1}</small>` : `<span>Empty</span>`;
      const acts = saving ? `<button class="menubtn primary" data-act="save" data-slot="${slot}">${m ? 'Overwrite' : 'Save here'}</button>`
        : m ? `<button class="menubtn primary" data-act="load" data-slot="${slot}">Load</button><button class="menubtn" data-act="file" data-slot="${slot}" title="Download this save as a file">Download</button><button class="menubtn danger" data-act="del" data-slot="${slot}">Delete</button>` : '';
      return `<div class="svrow${m ? '' : ' empty'}"><div><b>${SLOT_LABEL[slot]}</b> · ${info}</div><div class="sva">${acts}</div></div>`;
    }).join('');
    for (const b of $('svList').querySelectorAll('button')) b.onclick = () => slotAction(b, b.dataset.act, b.dataset.slot, by[b.dataset.slot]);
    if (!saving && !metas.length) $('svNote').textContent = 'No saved battles yet.';
  }
  async function slotAction(b, act, slot, m) {
    const arm = (text) => { if (b.dataset.armed) return true; b.dataset.armed = '1'; b.textContent = text; return false; };
    if (act === 'save') {
      if (m && !arm('Click again to overwrite')) return;
      $('svNote').textContent = 'Saving…';
      try { await app.save(slot); await renderSaves(); $('svNote').textContent = `Saved to ${SLOT_LABEL[slot]}.`; } catch (e) { console.warn(e); $('svNote').textContent = `Could not save: ${e.message || e}`; }
    } else if (act === 'load') {
      if (inProgress() && !arm('Click again: unsaved progress is lost')) return;
      loadSlot(slot);
    } else if (act === 'del') {
      if (!arm('Click again to delete')) return;
      await deleteSave(slot); lastSave = null; renderSaves();
    } else if (act === 'file') {
      const blob = await exportSave(slot); if (!blob) return;
      const name = (m.title || 'battle').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
      // claude.ai only lets a page save common file types, so the save travels inside a .zip
      const zip = makeZip([{ name: `oasis-keep-${name}.oksave`, data: new Uint8Array(await blob.arrayBuffer()) }]);
      if (!window.claude) { // a copy served on its own (e.g. from GitHub): an ordinary browser download
        const a = document.createElement('a'); a.href = URL.createObjectURL(zip); a.download = `oasis-keep-${name}.zip`; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000); $('svNote').textContent = 'Downloaded. Load it here with “Load from a file…” (the .zip as it is).'; return;
      }
      const dl = await getDownloads(); if (!dl) { $('svNote').textContent = 'Downloads are not available in this view.'; return; }
      try { await dl.save({ filename: `oasis-keep-${name}.zip`, data: zip }); $('svNote').textContent = 'Downloaded. Load it here with “Load from a file…” (the .zip as it is).'; }
      catch (e) { $('svNote').textContent = e && e.code === 'declined' ? 'Download cancelled.' : 'The download did not work here. Please try again.'; }
    }
  }
  $('svImport').onclick = () => $('svFile').click();
  $('svFile').onchange = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) loadSlot(null, f); };
  $('svBack').onclick = () => show(back || 'menu');

  // ---------- options ----------
  let optTab = 'sound', waiting = null; // waiting: the action whose new key is being pressed
  // ---------- multiplayer lobby (net.js) ----------
  const nick = $('mpName'); try { nick.value = localStorage.getItem('oasiskeep.name') || ''; } catch (e) { /* storage blocked */ }
  const myName = () => { const n = cleanName(nick.value); try { localStorage.setItem('oasiskeep.name', nick.value.trim() ? n : ''); } catch (e) { /* storage blocked */ } return n; };
  const dynasty=$('mpHouse');
  for(const [key,h] of Object.entries(HOUSES))dynasty.add(new Option(h.name,key));
  try{dynasty.value=houseId(localStorage.getItem('oasiskeep.dynasty'));}catch{}
  function showDynasty(){
    const h=HOUSES[dynasty.value];
    $('mpDynasty').textContent=h.summary;
    $('mpDynasty').style.color=h.colour;
  }
  dynasty.onchange=()=>{
    showDynasty();
    try{localStorage.setItem('oasiskeep.dynasty',dynasty.value);}catch{}
  };
  showDynasty();
  $('mpOpen').onclick = () => { app.audio.unlock(); app.net.create(myName(),dynasty.value); };
  const joinNow = () => { app.audio.unlock(); app.net.join($('mpCode').value, myName(),dynasty.value); };
  $('mpJoin').onclick = joinNow; $('mpCode').oninput = (e) => { e.target.value = cleanCode(e.target.value); };
  $('mpCode').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); joinNow(); } };
  $('mpBack').onclick = () => { if (app.net.lobby || app.net.busy) app.net.leave(); else show('menu'); };
  $('mpStart').onclick = () => app.net.start();
  $('mpCopy').onclick = () => { const L = app.net.lobby; if (!L) return; const done = (t) => { $('mpCopy').textContent = t; setTimeout(() => { $('mpCopy').textContent = 'Copy code'; }, 1800); }; try { navigator.clipboard.writeText(L.code).then(() => done('Copied'), () => done('Copy it by hand')); } catch (e) { done('Copy it by hand'); } };
  const mapSel = $('mpMap'); mapSel.innerHTML = Object.entries(MAPS).map(([k, m]) => `<option value="${k}">${esc(m.name)} (up to ${m.rivals + 1})</option>`).join('');
  mapSel.onchange = () => app.net.set({ map: mapSel.value }); $('mpMode').onchange = (e) => app.net.set({ mode: e.target.value }); $('mpSpeed').onchange = (e) => app.net.set({ speed: +e.target.value });
  $('mpLords').onchange = (e) => { const n = +e.target.value, d = $('mpDiff').value; app.net.set({ lords: Array(n).fill(d) }); }; $('mpDiff').onchange = (e) => { const L = app.net.lobby; if (L && L.cfg) app.net.set({ lords: L.cfg.lords.map(() => e.target.value) }); };
  for (const [id, k] of [['mpWonder', 'wonder'], ['mpDesert', 'desert']]) $(id).onchange = (e) => app.net.set({ [k]: e.target.checked });
  let mpKey = '';
  function renderLobby() {
    if (current !== 'mp') return;
    $('mpPath').textContent=app.net.hint;
    const L = app.net.lobby, busy = app.net.busy, c = L && L.cfg, key = JSON.stringify([L, busy, app.net.error, app.net.canStart()]); if (key === mpKey) return; mpKey = key;
    $('mpEntry').classList.toggle('hidden', !!L || busy); $('mpLobby').classList.toggle('hidden', !c); $('mpBack').textContent = L || busy ? 'Leave lobby' : 'Back';
    $('mpNote').textContent = busy ? 'Connecting…' : L && !c ? `Looking for the lobby ${L.code}…` : app.net.error || '';
    if (!c) return;
    $('mpShow').textContent = L.code;
    $('mpPlayers').innerHTML = Array.from({ length: L.slots }, (_, i) => { const p = L.players[i], a = i - L.players.length, d = !p && a < c.lords.length ? c.lords[a] : null; return `<li class="${p || d ? '' : 'empty'}"><i class="ldot" style="background:${p || d ? LORD_COLORS[i] : 'transparent'}"></i><span>${p ? esc(p.name) : d ? 'Computer lord' : 'Free place'}</span><small>${p ? [HOUSES[p.house].name,p.host && 'host', p.me && 'you'].filter(Boolean).join(' · ') : d ? DIFFICULTIES[d].label : ''}</small></li>`; }).join('');
    const room = L.slots - L.players.length; $('mpLords').innerHTML = Array.from({ length: room + 1 }, (_, n) => `<option value="${n}">${n || 'None'}</option>`).join('');
    mapSel.value = c.map; $('mpMode').value = c.mode; $('mpSpeed').value = String(c.speed); $('mpLords').value = String(c.lords.length); if (c.lords[0]) $('mpDiff').value = c.lords[0]; $('mpDiff').classList.toggle('hidden', !c.lords.length); $('mpWonder').checked = c.wonder; $('mpDesert').checked = c.desert;
    for (const x of $('mpSet').querySelectorAll('select,input')) x.disabled = !L.host;
    $('mpStart').classList.toggle('hidden', !L.host); $('mpStart').disabled = !app.net.canStart();
    $('mpHint').textContent = L.host ? (L.players.length < 2 ? 'Give your friend the code. You can start once somebody has joined.' : c.mode === 'coop' && !c.lords.length ? 'Pick a larger map and add a computer lord for co-op.' : c.mode==='coop'?'Alt + click to signal. Add Shift for attack or Ctrl for defense.':'The host can start the battle.') : 'Waiting for the host to start the battle.';
  }
  $('mpDiff').innerHTML = LORDS.map((d) => `<option value="${d}"${d === 'normal' ? ' selected' : ''}>${esc(DIFFICULTIES[d].label)}</option>`).join('');
  function setOptTab(t) {
    optTab = t; stopWaiting();
    for (const b of document.querySelectorAll('#optTabs button')) { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); $('opt-' + b.dataset.t).classList.toggle('hidden', !on); }
    $('oNote').textContent = '';
  }
  for (const b of document.querySelectorAll('#optTabs button')) b.onclick = () => setOptTab(b.dataset.t);
  // sound: a switch and a slider for each group
  for(const mode of MIXES)$('oSpace').add(new Option(mode,mode));
  $('oSpace').onchange=()=>{
    const mode=$('oSpace').value;
    app.audio.setSpatial(mode);
    $('oNote').textContent={
      Speakers:'Stereo with echoes, muffled sounds behind walls and a rotating oasis soundscape.',
      Headphones:'HRTF places nearby sounds around your head. Best with headphones.',
      Simple:'Basic left and right positioning with fewer audio effects.'
    }[mode];
    app.audio.testSpatial();
  };
  $('oListen').onclick=()=>app.audio.testSpatial();
  for (const c in CHANNELS) {
    const [label, about, kind] = CHANNELS[c], row = document.createElement('div'); row.className = 'chrow'; row.dataset.c = c;
    row.innerHTML = `<button class="sw" role="switch" aria-label="${label}"><i></i></button><span class="cl"><b>${label}</b>${about ? `<small>${about}</small>` : ''}</span><input type="range" min="0" max="100" aria-label="${label} volume">`;
    const sw = row.querySelector('.sw'), r = row.querySelector('input');
    sw.onclick = () => { app.audio.setChannel(c, { on: !app.audio.channel(c).on }); renderSound(); app.audio.sample(c); };
    r.oninput = () => { app.audio.setChannel(c, { v: r.value / 100 }); paintRow(row); }; r.onchange = () => { renderSound(); app.audio.sample(c); };
    $(kind === 'voice' ? 'chVoice' : 'chSfx').appendChild(row);
  }
  function paintRow(row) { const ch = app.audio.channel(row.dataset.c), sw = row.querySelector('.sw'); sw.setAttribute('aria-checked', String(ch.on)); row.classList.toggle('off', !ch.on); return ch; }
  function renderSound() {
    $('oSpace').value=app.audio.spatial;
    for (const row of document.querySelectorAll('.chrow')) { const ch = paintRow(row); row.querySelector('input').value = ch.on ? Math.round(ch.v * 100) : 0; }
    const v = app.audio.volumes; $('oSfx').value = Math.round(v.sfx * 100); $('oMusic').value = Math.round(v.music * 100); $('oVoice').value = Math.round(v.voice * 100);
    $('oMute').textContent = app.audio.muted ? 'All sound: off' : 'All sound: on'; $('opt-sound').classList.toggle('muted', app.audio.muted);
  }
  $('oSndReset').onclick = () => { app.audio.resetChannels(); renderSound(); $('oNote').textContent = 'Sound is back to its defaults.'; };
  // keys: click one, then press the new key
  function renderKeys() {
    let g = '', h = '';
    for (const a of ACTIONS) { if (a.group !== g) { h += `${g ? '</div>' : ''}<h4>${a.group}</h4><div class="kgrid">`; g = a.group; } h += `<button class="krow" data-a="${a.id}"><span>${a.label}</span><kbd></kbd></button>`; }
    $('keyList').innerHTML = h + '</div>';
    for (const b of $('keyList').querySelectorAll('.krow')) b.onclick = () => wait(b.dataset.a);
    paintKeyRows();
  }
  function paintKeyRows() {
    for (const b of $('keyList').querySelectorAll('.krow')) { const id = b.dataset.a, w = waiting === id; b.classList.toggle('wait', w); b.classList.toggle('none', !keyOf(id)); b.querySelector('kbd').textContent = w ? 'Press a key…' : keyName(id); }
    $('oKeyReset').disabled = !keysChanged();
  }
  function wait(id) { waiting = waiting === id ? null : id; paintKeyRows(); $('oNote').textContent = waiting ? 'Press the new key. Esc cancels, Backspace leaves it without a key.' : ''; }
  function stopWaiting() { if (waiting) { waiting = null; paintKeyRows(); } }
  addEventListener('keydown', (e) => {
    if (!waiting) return;
    if (['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock'].includes(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    const a = ACTIONS.find((x) => x.id === waiting), note = $('oNote');
    if (e.key === 'Escape') { stopWaiting(); note.textContent = ''; return; }
    if (e.key === 'Backspace') { unbind(a.id); stopWaiting(); note.textContent = `${a.label} has no key now.`; return; }
    const no = refuse(e); if (no) { note.textContent = no + ' Press another one.'; return; }
    const k = norm(e), moved = bind(a.id, k); stopWaiting(); boundAt = k === ' ' ? performance.now() : 0;
    note.textContent = `${a.label}: ${nameOf(k)}.` + moved.map((m) => (m.key ? ` ${m.label} is now ${nameOf(m.key)}.` : ` ${m.label} lost that key and has none now.`)).join('');
  }, true);
  addEventListener('keyup', (e) => { if (swallowUp(e)) e.preventDefault(); }, true);
  const swallowUp = (e) => e.key === ' ' && current === 'opts' && optTab === 'keys' && document.activeElement && document.activeElement.classList.contains('krow') && justBound(); // Space just bound: its release must not click the row again
  let boundAt = 0; const justBound = () => performance.now() - boundAt < 1500;
  $('oKeyReset').onclick = () => { resetKeys(); stopWaiting(); paintKeyRows(); $('oNote').textContent = 'The keys are back to their defaults.'; };
  function renderOpts() {
    $('oImpact').textContent='Impact shake · '+impactMode();
    $('oSmooth').textContent='Smooth camera · '+(smoothing()?'On':'Off');
    $('oHaptic').textContent='Vibration · '+(haptics()?'On':'Off');
    $('oSmooth').setAttribute('aria-pressed',String(smoothing()));
    $('oHaptic').setAttribute('aria-pressed',String(haptics()));
    renderSound(); renderKeys(); setOptTab(optTab);
    $('oUnlock').textContent = `Unlock everything: ${unlockAll() ? 'on' : 'off'}`; $('oUnlock').setAttribute('aria-pressed', String(unlockAll()));
    $('oUnlock').title = 'Opens every campaign battle and every building in every battle';
    $('oReset').textContent = 'Reset progress in both campaigns'; $('oReset').dataset.armed = '';
    for(const button of $('graphicsPresets').children) {
      button.setAttribute('aria-pressed',String(button.dataset.profile===app.R.profile));
    }
    $('presetHelp').textContent=app.R.customProfile?
      'Custom settings based on '+app.R.profile+'. Select a preset to restore its defaults.':PROFILES[app.R.profile].description;
    const sizes=app.R.cascadeSizes;
    $('oDriver').textContent='Renderer · '+graphicsLabel(graphicsChoice())+' · Using '+app.R.backend;
    $('oShadows').textContent = `Shadows · ${app.R.shadows}`+(sizes.length>1?` · ${sizes.length} cascades`:'');
    $('oShadows').title = sizes.length ? 'Shadow maps at '+sizes.join(' + ')+' px' : 'Shadow maps disabled';
    $('oGrade').textContent = `Colour grade: ${app.R.grade}${app.R.grade === 'on' && app.R.lowQuality ? ' (paused while the game runs in low quality)' : ''}`;
    $('oAO').textContent = 'Contact shadows · GTAO · ' + app.R.ao;
    $('oAA').value=app.R.aa;$('oTraces').value=app.R.lightPass;
    $('oMirage').value=mirageMode();$('oShutter').value=shutterMode();
    $('oLight').textContent = 'Lighting · ' + lighting();
    $('oWeather').textContent = `Weather effects: ${weatherFx() ? 'on' : 'off'}`;
    $('oRes').textContent = `Resolution: ${app.R.resolution}`;
    $('oDetail').textContent = `Detail: ${app.R.detail}`;
    $('oNote').textContent = '';
  }
  $('oMusic').oninput = (e) => app.audio.setVolume('music', e.target.value / 100);
  $('oSfx').oninput = (e) => { app.audio.setVolume('sfx', e.target.value / 100); app.audio.ui('clash', 0.6); };
  $('oVoice').onchange = () => app.audio.sample('soldiers');
  $('oVoice').oninput = (e) => app.audio.setVolume('voice', e.target.value / 100);
  $('oMute').onclick = () => { app.audio.unlock(); app.audio.toggleMute(); renderSound(); app.syncMute(); };
  const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  $('oImpact').onclick=()=>{
    if(!reduced())setFeedback({impact:IMPACTS[(IMPACTS.indexOf(impactMode())+1)%IMPACTS.length]});
    renderOpts();
    $('oNote').textContent=reduced()?'Reduced motion is enabled on your device.':'Nearby charges, parries, siege hits and collapses briefly move the view.';
  };
  $('oSmooth').onclick=()=>{
    if(!reduced())setFeedback({ease:!smoothing()});
    renderOpts();
    $('oNote').textContent=reduced()?'Reduced motion is enabled on your device.':'Zoom towards the pointer and look ahead when following soldiers.';
  };
  $('oHaptic').onclick=()=>{
    setFeedback({vibrate:!haptics()});renderOpts();
    $('oNote').textContent=!haptics()?'Vibration is off.':pulse(.63)?'Strong nearby impacts trigger short pulses.':
      'No vibration device detected. This option needs a compatible phone or controller.';
  };
  $('oReset').onclick = (e) => {
    const b = e.currentTarget;
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Click again to erase every won battle'; return; }
    const saved=resetProgress(); renderOpts(); $('oNote').textContent = saved?'Progress and standards in both campaigns erased.':'Reset for this visit. Browser storage is unavailable.';
  };
  $('oUnlock').onclick = () => { setUnlockAll(!unlockAll()); renderOpts(); $('oNote').textContent = unlockAll() ? 'Every battle is open, and every building can be built in every battle.' : 'Battles open one by one again, and each battle has its own buildings.'; };
  for(const [name,settings] of Object.entries(PROFILES)) {
    const b=document.createElement('button');
    b.dataset.profile=name; b.textContent=name; b.title=settings.description;
    b.onclick=()=>{ app.R.setProfile(name); renderOpts(); };
    $('graphicsPresets').append(b);
  }
  for(const [id,modes] of [['oMirage',MIRAGE],['oShutter',SHUTTERS]]){
    const el=$(id);
    for(const mode of modes)el.add(new Option(mode,mode));
    el.onchange=()=>{
      motionPrefs($('oShutter').value,$('oMirage').value);
      renderOpts();
      $('oNote').textContent=id==='oMirage'?
        'Hot air bends distant views near the ground in sunlight. Auto uses Ultra and Cinematic. Requires weather effects.':
        'Moving objects and camera pans use a short exposure. Off keeps every frame sharp. Photos always bypass motion blur.';
    };
  }
  for(const [id,modes] of [['oAA',AA_METHODS],['oTraces',LIGHT_PASSES]]){
    const ctl=$(id);
    for(const value of modes){
      const option=document.createElement('option');
      option.value=value;option.textContent=value==='Both'?'SSGI + SSR':value;ctl.append(option);
    }
    ctl.onchange=()=>{
      app.R.setEffects($('oAA').value,$('oTraces').value);renderOpts();
      const aa={
        Auto:'Uses MSAA for the main view and SMAA with screen traces.',
        MSAA:'Four samples per pixel on geometry edges. Preserves texture detail.',
        SMAA:'Smooths detected edges at the output resolution.',
        FXAA:'Softens edges with a fast filter. Can soften fine textures.',
        TAA:'Combines recent frames using motion vectors to reduce shimmer. Fast movement may leave trails.',
        'FSR 1':'Renders at 75% per side and upscales with edge reconstruction and contrast sharpening.',
        TAAU:'Renders at 75% per side and combines recent frames to reconstruct detail.',
        Off:'Disables edge smoothing in the scene pass.'
      };
      $('oNote').textContent=id==='oAA'?aa[ctl.value]:{
        Auto:'Cinematic traces light and reflections in the visible scene.',
        Off:'Uses sky lighting, local probes when available, and separate lake reflections.',
        SSR:'Traces reflections on glazed, polished and wet surfaces. Offscreen objects can disappear.',
        SSGI:'Adds nearby colour bounce from visible surfaces to the world lighting.',
        Both:'Traces both indirect light and glossy reflections. Demanding on large displays.'
      }[ctl.value];
    };
  }
  $('oAO').onclick = () => {
    app.R.setAO(AO_MODES[(AO_MODES.indexOf(app.R.ao)+1)%AO_MODES.length]); renderOpts();
    $('oNote').textContent='GTAO darkens small crevices and areas where objects meet. Higher settings sample more of the scene.';
  };
  $('oLight').onclick = () => {
    setLighting(LIGHT[(LIGHT.indexOf(lighting())+1)%LIGHT.length]);
    renderOpts();
    $('oNote').textContent = lighting() === 'Cycle' ? 'The sun and moon cross the sky every six minutes at normal speed. Lanterns light up at dusk.' : 'The sky stays at this hour. Your choice only affects your view.';
  };
  $('oWeather').onclick = () => {
    setWeatherFx(!weatherFx());renderOpts();
    $('oNote').textContent=weatherFx()?'Rain, snow, dust and wind are visible.':'The weather still affects the battle. Its visuals and wind sounds are off.';
  };
  $('oGrade').onclick = () => { app.R.setGrade(app.R.grade !== 'on'); renderOpts(); $('oNote').textContent = app.R.grade === 'on' ? 'A warm colour grade and a soft vignette pull the scene together.' : 'Plain colours, no vignette: a little faster on slow machines.'; };
  $('oShadows').onclick = () => { const order = ['auto', 'on', 'off'], cur = app.R.shadows; app.R.setShadows(order[(order.indexOf(cur) + 1) % 3]); renderOpts(); $('oNote').textContent = { auto: 'Shadows are on, and switch off by themselves if the game runs slowly.', on: 'Shadows stay on, even if the game runs slowly.', off: 'Shadows are off.' }[app.R.shadows]; };
  $('oRes').onclick = () => {
    const n=(RESOLUTIONS.indexOf(app.R.resolution)+1)%RESOLUTIONS.length;
    app.R.setResolution(RESOLUTIONS[n]);renderOpts();
    $('oNote').textContent={
      auto:'Resolution adapts to frame time, with up to 2.5× supersampling on high-density screens.',
      native:'Uses the display’s pixel density up to 2×.',
      '1080p':'Limits rendering to the pixel count of a 1920 × 1080 display.',
      '1440p':'Limits rendering to the pixel count of a 2560 × 1440 display.',
      sharp:'Supersamples up to UHD at most 3×. Native resolution takes priority on larger displays.',
    }[app.R.resolution];
  };
  $('oDetail').onclick = () => {
    app.R.setDetail(app.R.detail === 'max' ? 'auto' : 'max'); renderOpts();
    $('oNote').textContent = (app.R.detail === 'max' ? 'Full detail at all distances. For strong graphics cards.'
      : 'Detailed models up close and lighter ones at a distance.')+' '+$('oShadows').title+'.';
  };
  $('oDriver').onclick=()=>{
    const drivers=['auto','webgl','webgpu'];
    const next=drivers[(drivers.indexOf(graphicsChoice())+1)%drivers.length];
    try{
      localStorage.setItem('oasiskeep.gpu',next);renderOpts();
      $('oNote').textContent=graphicsLabel(next)+' takes effect when the game is next opened. Auto prefers hardware WebGPU and uses WebGL 2 on software adapters.';
    }catch{$('oNote').textContent='Preferences cannot be stored in this browser.';}
  };
  // graphics benchmark: about 25 seconds, the menu steps aside so the scene is measured on its own
  $('oBenchBtn').onclick = async () => {
    const pill = $('benchPill'); document.body.classList.add('benching'); pill.classList.remove('hidden');
    const r = await app.R.benchmark((i, n, name) => { pill.textContent = `Measuring graphics ${i + 1}/${n} · ${name}`; });
    document.body.classList.remove('benching'); pill.classList.add('hidden');
    const f = (v, d = 1) => (v == null || isNaN(v) ? '–' : v.toFixed(d)), base = r.rows[0];
    $('oBench').innerHTML = `<table><tr><th>Step</th><th>FPS</th><th>Frame ms</th><th>P95 ms</th><th>CPU ms</th><th>GPU ms</th><th>Draw calls</th><th>Triangles</th></tr>${r.rows.map((x) => `<tr><td>${x.name}</td><td>${f(x.fps, 0)}</td><td>${f(x.frameMs)}</td><td>${f(x.p95)}</td><td>${f(x.cpuMs, 2)}</td><td>${f(x.gpuMs, 2)}</td><td>${x.calls}</td><td>${(x.tris / 1000).toFixed(0)}k</td></tr>`).join('')}</table>
      <small>${r.info.gpu} · ${r.info.size} px (×${f(r.info.pixelRatio,2)})${r.info.gpuTimer ? '' : ' · this browser does not report GPU time'} · ${f(base.missed*100,0)}% of frames above the 60 FPS budget · ${base.samples} frames in the full scene</small>
      <button id="saveBench" type="button">Export measurements</button>`;
    $('saveBench').onclick=()=>{
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));
      link.download='oasis-keep-benchmark.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    };
    $('oBench').classList.remove('hidden');
    try { console.log('OASIS_BENCH ' + JSON.stringify(r)); } catch (e) { /* ignore */ }
  };
  $('oBack').onclick = () => { stopWaiting(); $('oBench').classList.add('hidden'); show(back || 'menu'); };

  $('startBack').onclick = () => { app.ui.showStart(false); show('menu'); };
  $('endMenu').classList.remove('hidden');

  // ---------- show / hide ----------
  function show(name, from) {
    for (const k in screens) screens[k].classList.toggle('hidden', k !== name);
    if (name !== 'opts' && name !== 'saves') back = null; if (from) back = from;
    stopWaiting(); current = name; app.screen = name;
    document.body.classList.toggle('in-menu', name === 'menu' || name === 'camp' || name === 'mp' || ((name === 'opts' || name === 'saves') && back === 'menu'));
    if (app.lord) { app.lord.menu(name === 'menu'); if (name === 'camp') app.lord.campaign(); }
    if (name === 'menu') renderMenu(); else if (name === 'camp') renderCamp(); else if (name === 'pause') renderPause(); else if (name === 'opts') renderOpts(); else if (name === 'saves') renderSaves(); else if (name === 'mp') { mpKey = ''; renderLobby(); }
    const f = screens[name].querySelector('button:not(.hidden):not([disabled])'); if (f) f.focus({ preventScroll: true });
  }
  function hide() { if (app.lord) app.lord.menu(false); for (const k in screens) screens[k].classList.add('hidden'); current = null; app.screen = null; document.body.classList.remove('in-menu'); }
  function escape(k) { // Esc while a menu screen is up (Enter and H are left to the focused button)
    if (k !== 'Escape') return;
    if (current === 'mp') $('mpBack').click();
    else if (current === 'camp' && $('recordBack')) $('recordBack').click();
    else if (current === 'camp') show('menu');
    else if (current === 'opts' || current === 'saves') show(back || 'menu');
    else if (current === 'pause') { hide(); app.resume(); }
    else if (current === 'menu' && inProgress()) { hide(); app.resume(); }
  }

  // ---------- skirmish: the first steps of a new town, and the clock of a proclaimed monument ----------
  const STEPS = [
    ['Build 2 Woodcutters near palms', (n) => n('woodcutter') >= 2], ['Build a Quarry on grey rock', (n) => n('quarry') >= 1], ['Plant 2 farms (green soil) or Goat Farms', (n) => n('datefarm') + n('wheatfarm') + n('goatfarm') + n('fishinghut') >= 2],
    ['Build 2 Hovels for more people', (n) => n('hovel') >= 2], ['Dig a Well: water, and buckets for fires', (n) => n('well') >= 1], ['Build an Armoury and a weapon maker', (n) => n('armoury') && n('spearmaker') + n('fletcher') >= 1], ['Build a Barracks and raise 5 soldiers', (n, s) => n('barracks') && [...s.units.values()].filter((u) => u.owner === PLAYER && u.kind !== 'peasant').length >= 5],
  ];
  let stepsOff = false; try { stepsOff = localStorage.getItem('oasiskeep.steps') === 'off'; } catch (e) { /* storage blocked */ }
  const offSteps = () => { stepsOff = true; try { localStorage.setItem('oasiskeep.steps', 'off'); } catch (e) { /* storage blocked */ } };
  function skirmishHUD(s) {
    const clocks = Object.entries(s.wonders || {}).map(([o, w]) => [+o === PLAYER ? 'Hold your monument' : `Destroy ${lordName(s, +o)}'s monument`, mmss(Math.ceil(w.left)), +o === PLAYER]);
    const count = {}; if (!stepsOff) for (const b of s.buildings.values()) if (b.owner === PLAYER) count[b.type] = (count[b.type] || 0) + 1;
    const done = s.steps || (s.steps = {}); if (!stepsOff) STEPS.forEach(([, f], i) => { if (!done[i] && f((t) => count[t] || 0, s)) done[i] = true; });
    if (!stepsOff && STEPS.every((_, i) => done[i])) offSteps();
    if (stepsOff && !clocks.length) return false;
    const key = 'sk' + JSON.stringify([clocks, stepsOff ? 0 : done, objs.dataset.min]); if (key === objKey) return true; objKey = key;
    const min = objs.dataset.min, next = STEPS.findIndex((_, i) => !done[i]);
    objs.innerHTML = `<button class="oh" title="Show or hide"><span>${clocks.length ? 'Monument victory' : 'First steps'}</span><i>${min ? '▸' : '▾'}</i></button>${min ? '' : `<ul>${clocks.map(([t, c, mine]) => `<li class="${mine ? 'bonus' : 'warnrow'}"><i>◆</i><span>${esc(t)}</span><b>${c}</b></li>`).join('')}${stepsOff ? '' : STEPS.map(([t], i) => `<li class="${done[i] ? 'done' : i === next ? 'bonus' : ''}"><i>${done[i] ? '✔' : '◇'}</i><span>${esc(t)}</span></li>`).join('') + '<li><button class="lk" id="stepsOff">Hide these tips for good</button></li>'}</ul>`}`;
    objs.querySelector('.oh').onclick = () => { objs.dataset.min = objs.dataset.min ? '' : '1'; objKey = ''; updateHUD(); };
    const off = $('stepsOff'); if (off) off.onclick = () => { offSteps(); objKey = ''; updateHUD(); };
    objs.classList.remove('hidden'); document.documentElement.style.setProperty('--objh', objs.offsetHeight + 8 + 'px'); return true;
  }

  // ---------- in-game objective tracker ----------
  const objs = $('objs'); let objKey = '';
  function updateHUD() {
    const s = app.state, ms = s.mission, m = ms && missionById(ms.id);
    if (!m && app.started && skirmishHUD(s)) return;
    if (!m) { objKey = ''; if (!objs.classList.contains('hidden')) { objs.classList.add('hidden'); document.documentElement.style.setProperty('--objh', '0px'); } return; }
    const rows = visibleObjectives(s, m).map((o) => { const [h, n] = objectiveValue(s, o), d = ms.done[o.id], f = ms.failed[o.id]; return [d ? 'done' : f ? 'failed' : o.bonus ? 'bonus' : '', objectiveText(o, m), ['keep', 'fall', 'protect', 'stands'].includes(o.kind) ? '' : `${Math.min(h, n)}/${n}`]; });
    const key = m.id + JSON.stringify(rows) + objs.dataset.min;
    if (key === objKey) return; objKey = key;
    objs.innerHTML = `<button class="oh" title="Show or hide the objectives"><span>Battle ${ROMAN[missionIndex(m.id)]} · ${esc(m.title)}</span><i>${objs.dataset.min ? '▸' : '▾'}</i></button>` +
      (objs.dataset.min ? '' : `<ul>${rows.map(([st, t, c]) => `<li class="${st}"><i>${st === 'done' ? '✔' : st === 'failed' ? '✕' : st === 'bonus' ? '☆' : '◇'}</i><span>${esc(t)}</span><b>${st === 'done' || st === 'failed' ? '' : c}</b></li>`).join('')}</ul>`);
    objs.querySelector('.oh').onclick = () => { objs.dataset.min = objs.dataset.min ? '' : '1'; objKey = ''; updateHUD(); };
    objs.classList.remove('hidden');
    document.documentElement.style.setProperty('--objh', objs.offsetHeight + 8 + 'px');
  }

  // ---------- mission end ----------
  function missionEnd(kind) {
    const s = app.state, m = missionById(s.mission.id), i = missionIndex(m.id), C = campaignOf(m), last = i === C.missions.length - 1;
    selectCampaign(C.id);
    const stars = (s.mission && s.mission.stars) || 1;
    const record=kind==='win'?markDone(m.id,s.time,stars):null;
    const nxt = !last && C.missions[i + 1]; endNextId = nxt ? nxt.id : null;
    const persia = C.id === 'persia';
    $('endTitle').textContent = kind === 'win' ? (last ? (persia ? 'Half the World' : 'The Red Keep Has Fallen') : 'Victory') : 'Defeat';
    $('endSub').textContent = kind === 'win'
      ? (last ? (persia ? 'Herat is Persian again and Isfahan is the jewel of the world. From Cyrus to Shah Abbas, the King of Kings endures.' : 'Lord Varzan’s banner is torn down. From the old keep to the far wells, the oasis flies one banner, and it is blue.') : `${m.title} is won. Word of it travels ${persia ? 'from the Gulf to the Caspian' : 'across the dunes'}.`)
      : (s.loseWhy || 'Your keep has fallen and the sands close over it. Gather what is left and try again.');
    $('endStats').textContent = `Battle ${ROMAN[i]} · ${m.title} · ${mmss(s.time)} · month ${s.month + 1}${kind === 'win' ? ` · ${'★'.repeat(stars)}${'☆'.repeat(Math.max(0, maxStars(m) - stars))}` : ''}`;
    victoryStandards($('endStats'),record);
    for (const id of ['againBtn', 'againSameBtn']) $(id).classList.add('hidden');
    $('endNext').classList.toggle('hidden', !(kind === 'win' && nxt));
    if (nxt) $('endNext').textContent = `Next: ${nxt.title}`;
    $('endRetry').classList.toggle('hidden', kind === 'win');
    $('endCamp').classList.remove('hidden');
    $('end').classList.remove('hidden');
  }
  let endNextId = null;
  $('endNext').onclick = () => { $('end').classList.add('hidden'); sel = endNextId || (nextMission() || {}).id || sel; app.started = false; show('camp'); }; // the battle after the one just won
  $('endRetry').onclick = () => { $('end').classList.add('hidden'); app.retry(); };
  $('endCamp').onclick = () => { $('end').classList.add('hidden'); app.started = false; sel = (nextMission() || missionById(app.mission.id)).id; show('camp'); };
  $('endMenu').onclick = () => { if (app.net.playing) { $('end').classList.add('hidden'); app.quitOnline(); return; } $('end').classList.add('hidden'); app.started = false; show('menu'); };

  return {
    renderLobby, syncSound: () => { if (current === 'opts') renderSound(); }, show, hide, escape, updateHUD, missionEnd, get current() { return current; } };
}
