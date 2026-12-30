import { SPADE_SIGN, diggingText } from './spadework.js';
import { groupPanels } from './ui-group.js';
import { crewGains } from './ui-woodcutter.js';
import { relicPanels } from './ui-relics.js';
import { yardPanels } from './ui-yards.js';
import { homeModel, homeName, isHome } from './homes.js';
import { housing } from './water.js';
import { HOUSES, houseOf, regimentOf } from './civilizations.js';
import { STUDIES } from '../assets/icons/civic.js';
import { createMap } from './ui-map.js';
import { tileColor } from './atlas.js';
import { rulesEditor } from './ui-mods.js';
import { embassy } from './ui-diplomacy.js';
import { townPanels, branches, trend } from './ui-town.js';
import { season } from './town.js';
import { SAPPER, DEFENCES, RAMPART, defensiveSite, breachStage, ammunition } from './siege.js';
import { defend, setSapper, supply, answer } from './orders.js';
import { morale, stamina, rankOf, RANKS } from './tactics.js';
import { weatherFx } from './fxprefs.js';
import { canalStatus, fillsIn, FILL_HINT } from './irrigation.js';
import { declined } from './config.js';
// DOM HUD: top bar, build menu, panels, feed, minimap, overlays. Render agent.
import { hasteOn, highRange, placesOn } from './towers.js';
import { BUILDINGS, UNITS, RESOURCES, LATE_RESOURCES, PRICES, PLAYER, TERRAIN, MAP_W, MAP_H, MERC_COST, SIEGE_COST, FOODS, STORES, LORD_COLORS, TREBUCHET, TOWERS, TREB_MOUNTS, SIEGE_CREW, TREB_CREW, RESEARCH, ARK_KEEP, WEAPONS } from './defs.js';
// what each troop is good for (the counter triangle in defs.js DAMAGE_VS)
const UNIT_TIPS = { sandworm: 'unarmed · digs spice out of the dunes round its post by itself and brings it to the granary · right-click dunes further off to send it there, on Stand Ground it waits · Tunnel: it bores a way under walls for your men on foot. Towers, gates, rock and water stop it', prospector: 'unarmed · surveys the dunes round his post by himself and digs out the marble he finds · Dig: you choose the dune he digs in · on Stand Ground he waits', engineer: 'crews engines or raises ladders and digs mines at enemy walls. Choose a method, then right-click a fortification.', slave: 'digs irrigation canals near where you post him · right-click an enemy canal: he fills it in, and only slaves can · right-click an enemy wooden building: he runs there with a torch, sets it on fire and goes on to the next', archer: 'arrows fly through light armour: beats horse archers and unarmoured men · no match for blades up close, so give him a front line', crossbowman: 'one heavy bolt at a time: goes through the plate of swordsmen, halberdiers and Immortals · slow to load, so keep a front line between him and spears or riders', spearman: 'beats archers, riders, war elephants and siege engines · no match for plate', swordsman: 'beats spearmen, halberdiers and archers · loses to crossbow bolts and riders', hakim: 'heals the most wounded soldiers near him · keep him behind the line', dervish: 'whirls when friends are hurt: heals everyone around him a little and they take 15% less damage for a few seconds · unarmed', halberdier: 'stops riders and war elephants · loses to swordsmen and crossbow bolts', immortal: 'the royal guard, man for man the strongest on foot: locks shields and breaks charges · the ten thousand: when one falls, another takes his place at your barracks 40 seconds later for 30 gold and an idle peasant · needs the Ark Citadel', drummer: 'unarmed · stands and drums by himself when your soldiers within 6 tiles fight or march: they deal 20% more damage and keep their nerve · a second drum adds nothing · keep him behind the line', horsearcher: 'rides away from blades between shots · beats slow foot soldiers, loses to archers and camel knights', camelknight: 'rides down bowmen, horse archers and swordsmen · keep it away from spears and halberds', warelephant: 'tramples formations and batters gates · arrows barely scratch it · pikes and halberds bring it down · needs the Ark Citadel', ram: 'breaks gates and walls · crew of 4 engineers', catapult: 'smashes walls from afar, or right-click soldiers to shoot at them · crew of 2 engineers', siegetower: 'foot soldiers climb over the wall it docks on, once its bridge is down (6 s) · crew of 4 engineers', trebuchet: 'out-ranges towers, smashes walls and shoots at soldiers you right-click · crew of 3 engineers' };
import { YARDS, heldIn } from './stores.js';
import { keepModel } from './dimensions.js';
import { storeCap, storeUsed, capOf, lordColor, canPlace, barred, rlvl, isHuman, buildingsOf } from './core.js';
import { COMMANDS, frayBar } from './ui-fray.js';
import { cancelQueue, removeBuilding, setTax, setRations, trade, recruit, setStance, setFormation, stopUnits, disband, mountTrebuchet, unloadHowdahs, setTrebTarget, orderPack, startResearch, cancelResearch, upgradeKeep, setProduct, repair, repairAll, proclaim, lightPitch, sendCaravan } from './orders.js';
import * as eco from './economy.js';
import { tradePrice, getPopularityBreakdown } from './economy.js';
import { getWaveInfo, FORMATIONS, STANCES, RALLY_BUILDINGS, engineersOf, siegeBuilds, openPlaces, HOWDAH } from './military.js';
import { TUNNEL, SPICE, elephantHome, trained, wormsOf } from './beasts.js';
import { rareTools } from './ui-woodtools.js';
import { pic } from './wood-icons.js';
import { researchInfo, arkInfo, hasArk, roman, studySpeed, RESEARCH_SITES, seatOf, studiesAt, studyOf, forged } from './research.js';
import { getAIInfo, DIFFICULTIES, lordName } from './enemy-ai.js';
import { skirmishMaps } from './maps.js';
import { workshop } from './ui-workshop.js';
import { repairInfo, damaged, wonderInfo, WONDER, ROUTES, CARAVAN_MAX, routeGold, roadOf } from './realm.js';
import { traitOf, TRAITS } from './enemy-ai.js';
import {
  buildMenu, menuPlace, costEntries, affordable, missing, fmtTime, countWorkers, mood, canDemolish, unitSummary, requirementText, siteText, barText,
  TAX_LABELS, RATION_LABELS, SPEEDS, isSoldier,
} from './ui-logic.js';
import { fillKeys, keyName } from './keys.js';
import { statCard, blowText, armourText } from './ui-warfare.js';
import ICONS from '../assets/icons/buildings.js';
import RESEARCH_ART from '../assets/icons/research.js'; // painted pictures of the studies
import UNIT_ART from '../assets/icons/army.js';

const $ = (id) => document.getElementById(id);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const svg = (inner, s = 16, cls = '') => `<svg${cls && ` class="${cls}"`} width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true">${inner}</svg>`;
const ICON = {
  wood: svg('<rect x="1" y="5" width="13" height="6" rx="3" fill="#8a5a2b"/><circle cx="12" cy="8" r="2.6" fill="#c99a5a"/><circle cx="12" cy="8" r="1" fill="#8a5a2b"/>'),
  stone: svg('<path d="M2 12 L3 6 L7 3 L12 4 L14 9 L12 13 Z" fill="#b8b0a2"/><path d="M7 3 L8 8 L14 9 M8 8 L3 6" stroke="#857d70" fill="none"/>'),
  wheat: svg('<path d="M8 15 V5" stroke="#c99a2a" stroke-width="1.4"/><g fill="#e8c040"><ellipse cx="8" cy="3" rx="1.6" ry="2.4"/><ellipse cx="5.4" cy="6" rx="1.4" ry="2.2" transform="rotate(-30 5.4 6)"/><ellipse cx="10.6" cy="6" rx="1.4" ry="2.2" transform="rotate(30 10.6 6)"/><ellipse cx="5.4" cy="9.6" rx="1.3" ry="2" transform="rotate(-30 5.4 9.6)"/><ellipse cx="10.6" cy="9.6" rx="1.3" ry="2" transform="rotate(30 10.6 9.6)"/></g>'),
  flour: svg('<path d="M4 5 Q3 14 5 14 H11 Q13 14 12 5 Z" fill="#f1ead8"/><path d="M5 5 L6 2 H10 L11 5 Z" fill="#d8cdb0"/><path d="M5 5 H11" stroke="#a89468"/>'),
  bread: svg('<ellipse cx="8" cy="9" rx="6.5" ry="4.2" fill="#c98a4a"/><path d="M5 7.4 L6.4 10 M8 6.8 L9.2 9.6 M11 7.4 L12 9.6" stroke="#f0cf9a" stroke-width="1.1"/>'),
  dates: svg('<path d="M8 2 Q9 5 6 7 M8 2 Q8 6 10.5 8" stroke="#6a8a3a" fill="none"/><ellipse cx="5.4" cy="9.4" rx="2.3" ry="3.1" fill="#8a2f2a"/><ellipse cx="10.6" cy="10.6" rx="2.3" ry="3.1" fill="#a43a2e"/>'),
  tea: svg('<path d="M3 7 H11 V10 Q11 14 7 14 Q3 14 3 10 Z" fill="#e8dcc0"/><path d="M11 8 Q14 8 13.4 10.4 Q12.8 12 11 11.6" stroke="#e8dcc0" stroke-width="1.2" fill="none"/><path d="M3.4 9 H10.6" stroke="#2f6fd0" stroke-width="1.2"/><path d="M6 1.6 Q9.6 1.4 9.4 5.2 Q5.6 5.6 6 1.6 Z" fill="#5e9a3a"/><path d="M6.4 2 L9 5" stroke="#3f6e24" stroke-width=".6"/>'),
  gold: svg('<circle cx="8" cy="8" r="6" fill="#e6b422"/><circle cx="8" cy="8" r="3.6" fill="none" stroke="#a87a10" stroke-width="1.2"/>'),
  bows: svg('<path d="M4 2 Q14 8 4 14" stroke="#8a5a2b" stroke-width="1.6" fill="none"/><path d="M4 2 V14" stroke="#e8dcc0" stroke-width=".8"/><path d="M2 8 H12" stroke="#c9b68c" stroke-width="1"/>'),
  crossbows: svg('<path d="M8 3 V15" stroke="#8a5a2b" stroke-width="2"/><path d="M1.6 7 Q8 0.6 14.4 7" stroke="#3f5fa8" stroke-width="1.7" fill="none"/><path d="M1.6 7 L8 9.4 L14.4 7" stroke="#e8dcc0" stroke-width=".8" fill="none"/><path d="M8 1 V8" stroke="#c9b68c" stroke-width=".9"/>'),
  leather: svg('<path d="M4 2 L6 3.4 H10 L12 2 L13.6 4 L12 6.4 V10 L14 13 L11.6 14 L10 12.6 H6 L4.4 14 L2 13 L4 10 V6.4 L2.4 4 Z" fill="#b07a45"/><path d="M8 4.4 V11.6" stroke="#8a5629" stroke-width=".8"/>'),
  armour: svg('<path d="M5 2 L2 4 L3.2 7 L4.4 6.6 L4 14 H12 L11.6 6.6 L12.8 7 L14 4 L11 2 Q8 4.6 5 2 Z" fill="#96602f"/><path d="M4.4 7.6 H11.6 M4.2 10 H11.8 M4.1 12.2 H11.9" stroke="#e2c79a" stroke-width=".8" stroke-dasharray="1.2 .8"/>'),
  marble: svg('<path d="M2 6.4 L7 3 L14 5.2 L14 10.6 L8.6 14 L2 11.6 Z" fill="#f3f1ec"/><path d="M2 6.4 L8.6 8.6 L14 5.2 M8.6 8.6 V14" stroke="#b9b6b2" stroke-width=".9" fill="none"/><path d="M3.6 9 L6.4 10.8 M10.4 9.6 L12.6 8.6" stroke="#8f9299" stroke-width=".7"/>'),
  spice: svg('<path d="M2.4 7.4 H13.6 L12 13.2 Q8 14.8 4 13.2 Z" fill="#8a5a34"/><path d="M3.2 7.4 L8 1.8 L12.8 7.4 Z" fill="#d9861f"/><path d="M8 1.8 L12.8 7.4 H8.6 Z" fill="#b5521a"/><path d="M3 9.6 H13" stroke="#d9b27a" stroke-width=".9"/>'),
  spears: svg('<path d="M2 14 L11 5" stroke="#8a5a2b" stroke-width="1.5"/><path d="M14 2 L9.4 4.2 L11.8 6.6 Z" fill="#aab0ba"/>'),
  swords: svg('<path d="M12.6 2 L4.6 10" stroke="#d8dce4" stroke-width="2"/><path d="M3 9 L7 13" stroke="#c9a04a" stroke-width="1.6"/><path d="M4.2 11.8 L2 14" stroke="#6a4a2a" stroke-width="1.8"/>'),
  iron: svg('<path d="M2 11 L4 6 H12 L14 11 Z" fill="#6f7680"/><path d="M4 6 H12" stroke="#a8b0ba"/><path d="M5 9 H11" stroke="#555b63"/>'),
  salt: svg('<path d="M3 13 L8 4 L13 13 Z" fill="#f4f1e8"/><path d="M8 4 L10 13" stroke="#cfc8b6"/><path d="M2 13 H14" stroke="#b8ae96" stroke-width="1.2"/>'),
  cheese: svg('<path d="M2 12 L14 12 L14 7 L4 4 Z" fill="#f0c84a"/><path d="M2 12 L4 4" stroke="#c9a030"/><circle cx="8" cy="9" r="1.1" fill="#c9a030"/><circle cx="11.5" cy="10" r=".8" fill="#c9a030"/>'),
  fish: svg('<path d="M2 8 Q7 3 11 8 Q7 13 2 8 Z" fill="#8fb0c0"/><path d="M11 8 L14.5 5 V11 Z" fill="#6f90a0"/><circle cx="4.6" cy="7.4" r=".8" fill="#24343c"/>'),
  pop: svg('<circle cx="8" cy="5" r="2.8" fill="#e2b08a"/><path d="M2.6 14 Q3 9 8 9 Q13 9 13.4 14 Z" fill="#c9b68c"/>'),
  month: svg('<circle cx="8" cy="8" r="4" fill="#f0cf7a"/><g stroke="#f0cf7a" stroke-width="1.3"><path d="M8 0.6 V2.6 M8 13.4 V15.4 M0.6 8 H2.6 M13.4 8 H15.4 M2.8 2.8 L4.2 4.2 M11.8 11.8 L13.2 13.2 M2.8 13.2 L4.2 11.8 M11.8 4.2 L13.2 2.8"/></g>'),
  wave: svg('<path d="M3 13 L12 4" stroke="#c9b68c" stroke-width="1.6"/><path d="M13 13 L4 4" stroke="#c9b68c" stroke-width="1.6"/><path d="M11 2 L14 2 L14 5 Z M5 2 L2 2 L2 5 Z" fill="#e0584a"/>'),
};
// Each drawing names itself (gi-wood, gi-happy), so a style can show painted art in the same box.
for (const k of Object.keys(ICON)) ICON[k] = ICON[k].replace('<svg', `<svg class="gi gi-${k}"`);
const MOOD_COL = { happy: '#8fd16a', ok: '#d9d05a', unhappy: '#f0a04a', angry: '#ef6a52' };
function face(m, s = 20) {
  const mouth = { happy: 'M5 9.5 Q8 13 11 9.5', ok: 'M5.2 10.4 Q8 11.6 10.8 10.4', unhappy: 'M5.4 11 H10.6', angry: 'M5 11.8 Q8 8.8 11 11.8' }[m];
  return svg(`<circle cx="8" cy="8" r="7" fill="${MOOD_COL[m]}" stroke="#2a1b08"/><circle cx="5.6" cy="6.4" r="1" fill="#2a1b08"/><circle cx="10.4" cy="6.4" r="1" fill="#2a1b08"/><path d="${mouth}" stroke="#2a1b08" stroke-width="1.2" fill="none" stroke-linecap="round"/>`, s, `gi gi-${m}`);
}
const costHTML = (cost, res) => {
  const e = costEntries(cost); if (!e.length) return '<span class="cost">Free</span>';
  return e.map(([k, v]) => `<span class="cost${res && (res[k] || 0) < v ? ' no' : ''}">${ICON[k] ? svg(ICON[k].replace(/^<svg[^>]*>|<\/svg>$/g, ''), 12, `gi gi-${k}`) : k}${v}</span>`).join('');
};
const signed = (v) => `<span class="num ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${v > 0 ? '+' : ''}${Math.round(v * 10) / 10}</span>`;

export function createUI(app) {
  const S = () => app.state;
  // Every icon is available on the first frame. Do not resize or read
  // back the player's drawing buffer to make thumbnails during a battle.
  const thumbs = {buildings:{...ICONS,trebuchet:UNIT_ART.trebuchet},units:UNIT_ART};
  for (const src of Object.values(ICONS)) new Image().src = src; // fetched now, so that no tab of the menu opens empty
  const thumb = (kind, id) => { const url=thumbs[kind][id]; return url ? `<img alt="" src="${url}">` : ''; };

  // ---------- toasts / feed / banner ----------
  const live = []; // {el, until}
  let lastToast = '', lastToastT = 0;
  function toast(text, kind = 'bad', ms = 2400) {
    const now = performance.now(); if (!text || (text === lastToast && now - lastToastT < 900)) return;
    lastToast = text; lastToastT = now;
    const e = el('div', 'toast ' + kind); e.textContent = text; $('toasts').appendChild(e); live.push({ el: e, until: now + ms });
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  }
  let lastMsg = null;
  function pumpMessages() {
    const msgs = S().messages; if (!msgs.length) return;
    let i = msgs.lastIndexOf(lastMsg); if (lastMsg && i < 0) i = Math.max(-1, msgs.length - 4);
    for (i++; i < msgs.length; i++) {
      const m = msgs[i], e = el('div', 'msg ' + (m.kind || 'info'), '<i></i>'); e.firstChild.textContent = m.who ? m.who.name : 'Advisor'; if (m.who) e.style.borderColor = e.firstChild.style.color = lordColor(S(), m.who.owner); e.appendChild(document.createTextNode(m.text));
      $('feed').appendChild(e); live.push({ el: e, until: performance.now() + 11000 });
    }
    lastMsg = msgs[msgs.length - 1];
    while ($('feed').children.length > 6) $('feed').firstChild.remove();
  }
  function expire() {
    const now = performance.now();
    for (let i = live.length - 1; i >= 0; i--) {
      const l = live[i];
      if (now > l.until + 900 || !l.el.isConnected) { l.el.remove(); live.splice(i, 1); } else if (now > l.until) l.el.classList.add('old');
    }
    if (bannerUntil && now > bannerUntil) { $('banner').classList.remove('on'); bannerUntil = 0; }
  }
  let bannerUntil = 0;
  function banner(text) { $('banner').textContent = text; $('banner').classList.add('on'); bannerUntil = performance.now() + 4200; }

  for (const node of document.querySelectorAll('[data-unit]')) if (declined('units', node.dataset.unit)) node.remove(); // help about what is switched off

  // ---------- top bar ----------
  const resEls = {}, cache = {};
  for (const r of RESOURCES) {
    const c = el('div', 'chip', `${ICON[r] || ''}<b>0</b>`); c.title = r[0].toUpperCase() + r.slice(1);
    $('res').appendChild(c); resEls[r] = { chip: c, num: c.querySelector('b'), v: null, late: LATE_RESOURCES.includes(r), seen: false };
    if (resEls[r].late) c.style.display = 'none';
  }
  SPEEDS.forEach((s) => {
    const b = el('button', '', s === 0 ? '❚❚' : s + '×'); b.dataset.ktitle = s === 0 ? 'Pause ({pause})' : `Speed ${s}× ({speed${s}})`;
    b.dataset.s = s; b.onclick = () => app.setSpeed(s); $('speed').appendChild(b);
  });
  $('helpBtn').onclick = () => app.showHelp();
  const showRealm = which => { app.realmOpen=which; app.select(null,0); };
  const court=embassy(app,el,toast,showRealm);
  $('moodBtn').onclick = () => showRealm(app.realmOpen !== true);
  function setHTML(key, node, html) { if (cache[key] !== html) { cache[key] = html; node.innerHTML = html; } }
  function updateTop() {
    const s = S(), res = s.res;
    for (const r of RESOURCES) {
      const e = resEls[r], v = Math.floor(res[r] || 0);
      if (e.late && !e.seen && v > 0) { e.seen = true; e.chip.style.display = ''; }
      if (e.v !== v) { if (e.v !== null && v > e.v) { e.chip.classList.remove('flash'); void e.chip.offsetWidth; e.chip.classList.add('flash'); } e.v = v; e.num.textContent = v; }
    }
    const w = countWorkers(s), p = s.pop, total = p.idle + w;
    setHTML('pop', $('pop'), `${ICON.pop}<b class="num">${total}/${p.max}</b><small>${p.idle} idle · ${w} working</small>`);
    $('pop').title = `Population ${total} of ${p.max} housing: ${p.idle} idle + ${w} working`;
    const th = $('top').offsetHeight; if (cache.th !== th) { cache.th = th; document.documentElement.style.setProperty('--top', th + 'px'); }
    const pv = Math.round(p.popularity), m = mood(pv);
    setHTML('mood', $('moodBtn'), `${face(m)}<b class="num" style="color:${MOOD_COL[m]}">${pv}</b>`);
    relics.top();
    setHTML('month', $('month'), `${ICON.month}<span>${season(s)} <b class="num">${s.month + 1}</b></span>`);
    // the rival lord: how big his army is, and whether it is coming
    let wi = null, ai = null; try { wi = getWaveInfo(s); ai = getAIInfo(s); } catch (e) { /* not ready */ }
    let txt = 'No rival sighted', soon = false, tip = '';
    const foes = (s.ais || []).filter((a) => a && !a.dead && s.team[a.owner] !== s.team[PLAYER]);
    if (foes.length > 1 || (foes.length === 1 && foes[0] !== s.ai)) { // several lords: who is coming, and how strong each one is
      const infos = foes.map((a) => getAIInfo(s, a));
      let field = 0; for (const u of s.units.values()) if (u.wave && u.tko === PLAYER && u.owner !== PLAYER) field++;
      const massing = foes.find((a) => a.status === 'massing' && a.target === PLAYER);
      if (field) { txt = `Enemy attacking · <b class="num">${field}</b>`; soon = true; }
      else if (massing) { txt = `${lordName(s, massing.owner).split(' ').pop()} attacks in <b class="num">${fmtTime(Math.max(0, massing.massingAt - s.time))}</b>`; soon = true; }
      else txt = infos.map((i) => `<i class="ldot" style="background:${lordColor(s, i.owner)}"></i><b class="num">${i.home}</b>`).join(' ');
      tip = infos.map((i) => `${i.name} (${i.difficulty}): ${i.home} soldiers at home, ${i.field} in the field, ${i.workers} workers.`).join('\n');
      ai = null;
    }
    if (s.humans) { // online: the other players and how many soldiers each has
      const n = {}; for (const u of s.units.values()) if (u.kind !== 'peasant') n[u.owner] = (n[u.owner] || 0) + 1;
      const ps = s.lords.filter((L) => L.owner !== PLAYER && !L.fallen);
      if (!soon) txt = ps.map((L) => `<i class="ldot" style="background:${lordColor(s, L.owner)}"></i><b class="num">${n[L.owner] || 0}</b>`).join(' ') || 'No rivals left';
      tip = ps.map((L) => `${lordName(s, L.owner)} (${s.team[L.owner] === s.team[PLAYER] ? 'ally' : 'enemy'}): ${n[L.owner] || 0} soldiers`).join('\n'); ai = null;
    }
    if (ai) {
      tip = `The rival lord (${ai.difficulty}) has ${ai.buildings} working buildings, ${ai.workers} workers (${ai.killed} killed) and ${ai.home} soldiers${ai.siege ? ` and ${ai.siege} siege engine${ai.siege > 1 ? 's' : ''}` : ''} at his gate. He attacks once about ${ai.target} are ready.`;
      if (ai.field) { txt = `Enemy attacking · <b class="num">${ai.field}</b>`; soon = true; }
      else if (wi && wi.massingIn != null) { txt = `Attack #${ai.attacks + 1} in <b class="num">${fmtTime(wi.massingIn)}</b>`; soon = true; }
      else if (ai.status === 'defending') txt = 'Rival defends his town';
      else txt = `Rival army <b class="num">${ai.home}/${ai.target}</b>`;
      if (((DIFFICULTIES[s.diff] || {}).grace || 0) >= 1e8 && !ai.field) { // campaign: a rival who only watches
        txt = `Rival watches · <b class="num">${ai.home}</b> men`; tip = `${lordName(s, ai.owner)} keeps ${ai.home} soldiers at home. He will not march against you in this battle.`;
      }
    }
    setHTML('wave', $('wave'), `${ICON.wave}<span>${txt}</span>`);
    if ($('wave').title !== tip) $('wave').title = tip;
    $('wave').classList.toggle('soon', soon);
    for (const b of $('speed').children) { b.classList.toggle('on', +b.dataset.s === (app.net.playing ? app.net.speed : app.speed)); b.classList.toggle('hidden', app.net.playing && b.dataset.s === '4'); }
  }

  // ---------- build menu ----------
  // pictures of every building in the open category above a row of named category shields. What a campaign battle does not
  // allow yet stays out of the menu, and so does a category with nothing to offer.
  const menu = buildMenu(), itemEls = new Map(); let tab = 'industry';
  const catOf = (id) => menu.find((c) => c.id === id);
  // category symbols for the shields (Stronghold Crusader style: an engraved emblem, not a picture). 24x24, gold fill
  const SYM_WHEAT = '<path d="M11.3 21V10h1.4v11z"/><path d="M12 2c1.6 1.4 1.6 3.8 0 5.2-1.6-1.4-1.6-3.8 0-5.2zM7.6 4.6c2 .2 3.6 2 3.4 4.1-2-.2-3.6-2-3.4-4.1zm8.8 0c.2 2.1-1.4 3.9-3.4 4.1-.2-2.1 1.4-3.9 3.4-4.1zM6.6 9.4c2 .1 3.7 1.8 3.7 3.9-2-.1-3.7-1.8-3.7-3.9zm10.8 0c0 2.1-1.7 3.8-3.7 3.9 0-2.1 1.7-3.8 3.7-3.9zM8 14.6c1.6.4 2.9 1.6 3.2 3.2-1.6-.4-2.9-1.6-3.2-3.2zm8 0c-.3 1.6-1.6 2.8-3.2 3.2.3-1.6 1.6-2.8 3.2-3.2z"/>';
  const SYM = {
    castle: '<path d="M4 21V9h2V6h2v3h2V6h4v3h2V6h2v3h2v12h-6v-5a2 2 0 0 0-4 0v5z"/><path d="M11 2h1.6l2.4 1.2-2.4 1.2V6H11z"/>',
    industry: '<path d="M14.5 3.2c2.6-.6 5 .6 6.3 2.6-1.8-.8-3.6-.8-5 0z"/><path d="M15.2 5.4l1.4 1.4L6 17.4l-1.4-1.4z"/><path d="M3.6 6.2l3-3 2.3 2.3-.9.9 2.8 2.8-1.4 1.4L6.6 7.8l-.8.8z"/><path d="M10.6 13l1.4-1.4 7.8 7.8-1.4 1.4z"/>',
    farms: '<path d="M11.3 21V10h1.4v11z"/><path d="M12 2c1.6 1.4 1.6 3.8 0 5.2-1.6-1.4-1.6-3.8 0-5.2zM7.6 4.6c2 .2 3.6 2 3.4 4.1-2-.2-3.6-2-3.4-4.1zm8.8 0c.2 2.1-1.4 3.9-3.4 4.1-.2-2.1 1.4-3.9 3.4-4.1zM6.6 9.4c2 .1 3.7 1.8 3.7 3.9-2-.1-3.7-1.8-3.7-3.9zm10.8 0c0 2.1-1.7 3.8-3.7 3.9 0-2.1 1.7-3.8 3.7-3.9zM8 14.6c1.6.4 2.9 1.6 3.2 3.2-1.6-.4-2.9-1.6-3.2-3.2zm8 0c-.3 1.6-1.6 2.8-3.2 3.2.3-1.6 1.6-2.8 3.2-3.2z"/>',
    town: '<path d="M12 3l9 7.5-1.3 1.5L18 10.6V21h-4.5v-6h-3v6H6V10.6L4.3 12 3 10.5z"/><path d="M15.5 4h2v3.2l-2-1.7z"/>',
    army: '<path d="M4 3l9.2 9.2-1.4 1.4L2.6 4.4V3z"/><path d="M20 3h1.4v1.4l-9.2 9.2-1.4-1.4z"/><path d="M5.5 14.2l1.4-1.4 4.3 4.3-1.4 1.4-1.3-1.3-2.3 2.3-1.4-1.4 2.3-2.3z"/><path d="M18.5 14.2l-1.4-1.4-4.3 4.3 1.4 1.4 1.3-1.3 2.3 2.3 1.4-1.4-2.3-2.3z"/>',
    food: SYM_WHEAT, // farms and food processing share the Food shield: the sheaf reads best
    culture: '<path d="M2 5.2c3.4-1.3 6.6-1 9.3.9v13.2c-2.7-1.7-5.9-2-9.3-.8z"/><path d="M22 5.2c-3.4-1.3-6.6-1-9.3.9v13.2c2.7-1.7 5.9-2 9.3-.8z"/>',
    monuments: '<path d="M16.9 2.4h1.2l.7 2.2h.7v1.5h-.4L20 21h-4.6l.8-14.9h-.4V4.6h.7z"/><path d="M2.5 21v-7.6h12V21h-3.8v-3.2a2.2 2.2 0 0 0-4.4 0V21z"/><path d="M3.6 12.6c0-3.2 2.3-5.3 4.4-5.9V5.2h1v1.5c2.1.6 4.4 2.7 4.4 5.9z"/>',
    demolish: '<path d="M13.6 2.8l7.6 7.6-2.1 2.1-2.4-2.4-9.3 9.3a1.6 1.6 0 0 1-2.3-2.3l9.3-9.3-2.9-2.9z"/><path d="M2.8 12.4l4-4 1.5 1.5-4 4z"/>',
  };
  const sym = (k) => `<svg class="sym sym-${k}" viewBox="0 0 24 24" aria-hidden="true">${SYM[k] || SYM.castle}</svg>`;
  const itemsOf = (c) => { const home = houseOf(S(), PLAYER), allow = S().allow; return c.items.filter((k) => (!BUILDINGS[k].house || home.site === k) && (!allow || allow.has(k))); };
  const curItems = () => itemsOf(catOf(tab));
  const openTab = (id) => { tab = id; renderTabs(); renderItems(); };
  const pic = (type) => { const u = thumbs.buildings && thumbs.buildings[type]; return u ? `<img alt="" src="${u}">` : thumb('buildings', type); };
  function renderTabs() {
    const t = $('tabs'); t.innerHTML = '';
    if (!curItems().length) tab = (menu.find((c) => itemsOf(c).length) || menu[0]).id;
    menu.forEach((c, i) => {
      if (!itemsOf(c).length) return; // the others keep their numbers
      const b = el('button', 'shield' + (c.id === tab ? ' on' : ''), `${sym(c.id)}<span>${c.label}</span>`), key = `Shift + ${i + 1}`;
      b.title = `${c.label} (${key})`; b.setAttribute('aria-pressed', c.id === tab);
      b.onclick = () => openTab(c.id);
      b.onmouseenter = () => info(c.label, app.input?.touch ? '' : key); b.onmouseleave = () => info();
      t.appendChild(b);
    });
    t.appendChild(el('div', 'g'));
    const d = el('button', 'shield demo', sym('demolish') + '<span>Demolish</span>'); d.id = 'demoBtn'; d.dataset.ktitle = 'Demolish ({demolish})';
    d.onclick = () => app.setMode(app.mode.kind === 'demolish' ? { kind: 'select' } : { kind: 'demolish' });
    d.onmouseenter = () => info('Demolish', 'Tear down one of your buildings; drag across walls.'); d.onmouseleave = () => info(); t.appendChild(d);
    syncMode();
  }
  function renderItems() {
    const box = $('items'); box.innerHTML = ''; itemEls.clear();
    curItems().forEach((type, i) => {
      const d = BUILDINGS[type], hk = i < 9 ? `<i class="hk">${i + 1}</i>` : '';
      const b = el('button', 'item', `${hk}${pic(type)}<span>${d.label}</span><div class="cs"></div>`);
      b.dataset.type = type; b.setAttribute('aria-label', d.label);
      b.onclick = () => { const bar = barred(S(), type); if (bar) { toast(bar); return; } app.setMode(app.mode.kind === 'build' && app.mode.type === type ? { kind: 'select' } : { kind: 'build', type }); };
      b.onmouseenter = () => { if(!app.input?.touch)showTip(b, type); info(d.label, barred(S(), type) || siteText(d)); }; b.onmouseleave = () => { hideTip(); info(); };
      box.appendChild(b); itemEls.set(type, { b, cs: b.querySelector('.cs'), key: '' });
    });
    updateItems(); syncMode(); info();
  }
  // the caption line: what the pointer is over and where it goes, else the building being placed, else what to do
  function info(title, text, cost) {
    const bi = $('binfo'); if (!bi) return;
    if (!title) {
      const m = app.mode, d = m.kind === 'build' && BUILDINGS[m.type];
      if (d) { title = d.label; cost = d.cost; text = siteText(d); }
      else text = app.input?.touch ? 'Pick a building, then tap the map' : 'Pick a building, then click the map';
    }
    bi.innerHTML = `${title ? `<b>${title}</b>` : ''}${cost ? `<span class="cs">${costHTML(cost, S().res)}</span>` : ''}${text ? `<span>${text}</span>` : ''}`;
  }
  // keyboard: 1-9 pick the n-th building of the open tab (same as clicking it); Shift+1-9 or Tab / Shift+Tab switch tabs
  function buildHotkey(n) {
    const type = curItems()[n - 1], e = type && itemEls.get(type);
    if (!e) return false; e.b.scrollIntoView({block:'nearest',inline:'nearest'}); e.b.click(); return true;
  }
  function selectTab(n) { // Shift+1..9: open the n-th category
    const c = menu[n - 1]; if (!c) return false;
    if (!itemsOf(c).length) { toast(`${c.label}: not yet available in this battle`); return true; }
    if (c.id !== tab) openTab(c.id); return true;
  }
  function cycleTab(dir) {
    const open = menu.filter((c) => c.id === tab || itemsOf(c).length), i = open.findIndex((c) => c.id === tab);
    openTab(open[(i + dir + open.length) % open.length].id);
  }
  function updateItems() {
    const res = S().res;
    for (const [type, e] of itemEls) {
      const d = BUILDINGS[type], ok = affordable(res, d.cost), bar = barText(d, barred(S(), type)), html = bar ? `<em>${bar}</em>` : costHTML(d.cost, res);
      if (e.key !== html) { e.key = html; e.cs.innerHTML = html; }
      e.b.classList.toggle('off', !ok); e.b.classList.toggle('barred', !!bar);
    }
  }
  function syncMode(follow) {
    const m = app.mode;
    for (const [type, e] of itemEls) e.b.classList.toggle('on', m.kind === 'build' && m.type === type);
    const d = $('demoBtn'); if (d) d.classList.toggle('on', m.kind === 'demolish');
    if (follow === true && m.kind === 'build') { const at = menuPlace(menu, m.type); if (at && at !== tab) openTab(at); }
    if (follow === true) info();
    if(app.input?.touch){
      setHint(m.kind==='demolish'?'Tap a building to inspect it first.':m.kind==='bore'?'Tap where the Ramlak should come up.':m.kind==='dig'?'Tap the dune where they should dig.':m.kind==='amove'?'Tap a destination to march and fight.':m.kind==='follow'?'Tap the unit they should follow. Camera keeps them in view instead.':
        m.kind==='build'?(BUILDINGS[m.type].drag?'Drag a route, then tap Place.':'Tap to preview, then tap Place.'):'',false);
    }else setHint(m.kind === 'demolish' ? 'Demolish: click one of your buildings (drag across walls). Right-click or Esc to stop.' : m.kind === 'bore' ? 'Tunnel: right-click where the Ramlak should come up. Towers, gates, rock and water block the way. Left-click or Esc to cancel.' : m.kind === 'dig' ? 'Dig: right-click the dune where they should dig. Left-click or Esc to cancel.' : m.kind === 'amove' ? 'Attack-move: right-click where to march — they fight every enemy on the way. Right-click an enemy to attack him. Left-click or Esc to cancel.' : m.kind === 'follow' ? fillKeys('Follow: right-click the unit they should follow. Left-click or Esc to cancel.') : '', false);
  }
  function showTip(anchor, type) {
    const d = BUILDINGS[type], t = $('tip'), req = requirementText(d), miss = missing(S().res, d.cost), bar = barred(S(), type);
    const hk = curItems().indexOf(type) + 1;
    t.innerHTML = `<b>${d.label}</b>${hk > 0 && hk < 10 ? ` <kbd class="tipkey">${hk}</kbd>` : ''}<p>${d.desc || ''}</p><div>${costHTML(d.cost, S().res)}</div>${req.length ? '<ul>' + req.map((r) => `<li>${r}</li>`).join('') + '</ul>' : ''}${bar ? `<p class="neg">${bar}</p>` : miss.length ? `<p class="neg">Missing: ${miss.join(', ')}</p>` : ''}`;
    t.classList.remove('hidden');
    const r = anchor.getBoundingClientRect(), w = t.offsetWidth, hgt = t.offsetHeight;
    t.style.left = Math.max(6, Math.min(window.innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px'; t.style.top = Math.max(6, r.top - hgt - 8) + 'px';
  }
  function hideTip() { $('tip').classList.add('hidden'); }
  // hover tooltip over a granary / stockpile: what lies in this very one, and in all of its kind together
  function storeTip(b, x, y) {
    const t = $('tip');
    if (!b) { if (t.dataset.store) { delete t.dataset.store; hideTip(); } return; }
    const st = STORES[b.type], s = S(), cap = storeCap(s, b.type), used = storeUsed(s, b.type);
    const own = YARDS[b.type] ? b.goods || {} : s.res, many = YARDS[b.type] && cap > capOf(s, b) + 1, held = many ? Math.floor(heldIn(b) + 1e-6) : used, full = many ? Math.round(capOf(s, b)) : cap;
    const rows = st.goods.filter((r) => (own[r] || 0) >= 1).map((r) => `<li>${ICON[r] || ''} ${r[0].toUpperCase() + r.slice(1)}: <b class="num">${Math.floor(own[r] + 1e-6)}</b></li>`).join('');
    t.innerHTML = `<b>${b.cells > 1 ? `Storage yard · ${b.cells} stockpiles` : BUILDINGS[b.type].label}</b><p>${held} / ${full} ${many ? 'here' : 'stored'}${held >= full ? ' — <span class="neg">full</span>' : ''}${many ? `<br>${used} / ${cap} in all of them` : ''}</p>${rows ? '<ul class="store">' + rows + '</ul>' : '<p>Empty</p>'}`;
    t.dataset.store = '1'; t.classList.remove('hidden');
    const w = t.offsetWidth, hgt = t.offsetHeight;
    t.style.left = Math.max(6, Math.min(window.innerWidth - w - 6, x + 16)) + 'px'; t.style.top = Math.max(6, Math.min(window.innerHeight - hgt - 6, y + 16)) + 'px';
  }
  function setHint(text, bad) { const h = $('hint'); if (cache.hint === text + bad) return; cache.hint = text + bad; h.textContent = text; h.classList.toggle('hidden', !text); h.classList.toggle('bad', !!bad); }

  // ---------- side panel ----------
  let panelRefresh = null, panelKey = '';
  const hpRow = () => { const r = el('div', '', '<div class="hp"><i></i></div><div class="row"><span class="g">Condition</span><span class="num"></span></div>'); return { node: r, bar: r.querySelector('i'), txt: r.querySelector('.num') }; };
  function setHp(h, hp, max) { const f = Math.max(0, Math.min(1, hp / max)); h.bar.style.width = f * 100 + '%'; h.bar.style.background = f > 0.5 ? 'var(--good)' : f > 0.25 ? 'var(--warn)' : 'var(--bad)'; h.txt.textContent = `${Math.max(0, Math.ceil(hp))} / ${max}`; }

  const towns = townPanels({ app, el, toast, updateTop, costHTML, thumb, ICON }), yards = yardPanels({ app, el, toast, thumb, ICON }), relics = relicPanels({ app, el, toast, fmtTime }), groups = groupPanels({ app, el, toast, updateTop, costHTML, thumb, yards });
  function realmSection(p) {
    const s = S();
    p.appendChild(el('h4', '', 'General tax rate'));
    const tl = el('div', 'row', '<span class="g"></span><span class="num"></span>'), tr = el('input'); tr.type = 'range'; tr.min = -2; tr.max = 3; tr.step = 1; tr.value = s.pop.tax;
    tr.oninput = () => { setTax(S(), +tr.value); refresh(); }; p.append(tr, tl);
    const ledger = towns.households(p);
    p.appendChild(el('h4', '', 'Rations'));
    const rl = el('div', 'row', '<span class="g"></span><span class="num"></span>'), rr = el('input'); rr.type = 'range'; rr.min = 0; rr.max = 3; rr.step = 1; rr.value = s.pop.rations;
    rr.oninput = () => { setRations(S(), +rr.value); refresh(); }; p.append(rr, rl);
    p.appendChild(el('h4', '', 'Popularity each month'));
    const bd = el('div'); p.appendChild(bd);
    const foot = el('p'); p.appendChild(foot);
    let key = '';
    function refresh() {
      const st = S(), pop = st.pop; ledger();
      if (document.activeElement !== tr) tr.value = pop.tax; if (document.activeElement !== rr) rr.value = pop.rations;
      const E = eco.ECO || {}, lab = E.taxLabel && E.taxLabel[pop.tax], tg = eco.taxIncome(st);
      tl.firstChild.textContent = pop.levies ? 'By occupation' : lab ? lab[0].toUpperCase() + lab.slice(1) : TAX_LABELS[pop.tax] ?? 'Tax ' + pop.tax;
      tl.lastChild.textContent = tg === null ? (pop.tax > 0 ? 'income' : pop.tax < 0 ? 'costs gold' : '') : `${tg > 0 ? '+' : ''}${tg} gold / month`;
      rl.firstChild.textContent = RATION_LABELS[pop.rations] ?? 'Rations ' + pop.rations; rl.lastChild.textContent = `${FOODS.reduce((a, f) => a + Math.floor(st.res[f] || 0), 0)} food`;
      let rows = [], sum = 0; try { rows = getPopularityBreakdown(st) || []; } catch (e) { rows = []; }
      let html = '';
      for (const r of rows) { sum += +r.value || 0; html += `<div class="row"><span class="g">${String(r.label).replace(/[<>&]/g, '')}</span>${signed(+r.value || 0)}</div>`; }
      html += `<div class="row" style="border-top:1px solid var(--line);padding-top:3px"><b class="g">Total</b><b>${signed(sum)}</b></div>`;
      if (html !== key) { key = html; bd.innerHTML = html; }
      const pv = Math.round(pop.popularity);
      foot.textContent = pv >= 50 ? (pop.idle + countWorkers(st) >= pop.max ? 'Housing is full — build hovels to grow.' : 'People are arriving while popularity stays at 50 or more.') : 'Below 50 your people start to leave.';
    }
    return refresh;
  }
  // the market: trade in lots of 5, 25 or 100, or everything at once (sell all you hold / buy all you can afford).
  // Shift-click trades five times the chosen lot.
  let marketLot = 5;
  const LOTS = [[5, '5'], [25, '25'], [100, '100'], [0, 'All']];
  function marketSection(p) {
    p.appendChild(el('h4', '', 'Trade'));
    const caravan = towns.visitor(p);
    const lot = el('div', 'mklot', '<span>Lot</span><span class="seg"></span><small>shift-click: ×5</small>'), seg = lot.querySelector('.seg');
    for (const [n, label] of LOTS) { const b = el('button', n === marketLot ? 'on' : '', label); b.dataset.n = n; b.onclick = () => { marketLot = n; for (const o of seg.children) o.classList.toggle('on', +o.dataset.n === n); refresh(); }; seg.appendChild(b); }
    p.appendChild(lot);
    const deal = el('div', 'note', ''); p.appendChild(deal);
    const t = el('table', 'mk'), rows = [];
    t.appendChild(el('tr', 'mkh', '<td></td><td></td><td class="num" style="text-align:right">Have</td><td>Buy</td><td>Sell</td>'));
    // how much a click trades: the lot (x5 with shift), cut down to what you can pay for / hold / store, in fives
    const amounts = (s, r, shift) => {
      const pr = tradePrice(s, r), res = s.res, want = marketLot ? marketLot * (shift ? 5 : 1) : Infinity;
      let canBuy = Math.floor((res.gold || 0) / pr[0]) * 5;
      const st = Object.keys(STORES).find((k) => STORES[k].goods.includes(r)), cap = st ? storeCap(s, st) : 0;
      if (st && (cap || WEAPONS.includes(r))) canBuy = Math.min(canBuy, Math.max(0, Math.floor((cap - storeUsed(s, st)) / 5) * 5)); // only what the stockpile, granary or armoury still holds
      const canSell = Math.floor((res[r] || 0) / 5) * 5;
      return { pr, buy: Math.min(want, canBuy), sell: Math.min(want, canSell), want };
    };
    for (const r in PRICES) {
      const tr = el('tr', '', `<td>${ICON[r] || ''}</td><td>${r[0].toUpperCase() + r.slice(1)}<small class="priceTrend"></small></td><td class="num" style="text-align:right"></td><td></td><td></td>`);
      const buy = el('button', 'btn', ''), sell = el('button', 'btn', '');
      const go = (dir, e) => {
        const a = amounts(S(), r, e && e.shiftKey), amt = dir > 0 ? a.buy : -a.sell;
        let res;
        const st = Object.keys(STORES).find((k) => STORES[k].goods.includes(r));
        if (!amt) res = { ok: false, reason: dir > 0 ? ((S().res.gold || 0) >= a.pr[0] ? (WEAPONS.includes(r) && !storeCap(S(), 'armoury') ? 'Build an armoury to store weapons' : `The ${st} is full`) : 'Not enough gold') : 'Not enough ' + r };
        else { try { res = trade(S(), r, amt); } catch (err) { res = { ok: false, reason: 'Trade failed' }; } }
        if (!res || !res.ok) toast((res && res.reason) || 'Cannot trade');
        else if (Math.abs(amt) > 5) toast(`${dir > 0 ? 'Bought' : 'Sold'} ${Math.abs(amt)} ${r} for ${Math.abs(amt) / 5 * a.pr[dir > 0 ? 0 : 1]} gold`, 'info');
        refresh(); updateTop();
      };
      buy.onclick = (e) => go(1, e); sell.onclick = (e) => go(-1, e);
      tr.children[3].appendChild(buy); tr.children[4].appendChild(sell); t.appendChild(tr); rows.push({ r, have: tr.children[2], change: tr.querySelector('.priceTrend'), buy, sell });
    }
    p.appendChild(t);
    function refresh() {
      const s = S(), res = s.res, dome = [...s.buildings.values()].some((b) => b.owner === PLAYER && b.type === 'bazaar');
      caravan();
      deal.textContent = dome ? 'Trading Domes: buying 20% cheaper, selling for 25% more.' : '';
      for (const x of rows) {
        const a = amounts(s, x.r, false), b = a.buy || Math.min(a.want, 5), sl = a.sell || Math.min(a.want, 5);
        const bh = `<b>${b}</b><small>${b / 5 * a.pr[0]}g</small>`, sh = `<b>${sl}</b><small>${sl / 5 * a.pr[1]}g</small>`;
        if (x.bh !== bh) { x.bh = bh; x.buy.innerHTML = bh; } if (x.sh !== sh) { x.sh = sh; x.sell.innerHTML = sh; }
        x.buy.title = `${a.pr[0]} gold per 5`; x.sell.title = `${a.pr[1]} gold per 5`;
        const delta = trend(s, x.r);
        x.change.textContent = delta;
        x.change.title = 'Local demand and seasonal price movement';
        x.have.textContent = Math.floor(res[x.r] || 0); x.buy.classList.toggle('off', !a.buy); x.sell.classList.toggle('off', !a.sell);
      }
    }
    return refresh;
  }
  function barracksSection(p, merc = false) { // merc: true (mercenary post) or 'siege' (siege workshop)
    const siege = merc === 'siege';
    p.appendChild(el('h4', '', siege ? 'Build siege engines' : merc ? 'Hire mercenaries' : 'Recruit'));
    const rows = [];
    const costOf = (k) => (siege ? SIEGE_COST[k] : merc ? MERC_COST[k] : UNITS[k].cost);
    for (const k in UNITS) {
      const d = UNITS[k];
      if (siege ? !SIEGE_COST[k] : d.siege || d.stables || d.prospect || d.worm || (!merc && d.cathedral) || (merc ? !MERC_COST[k] : !costEntries(d.cost).length)) continue; // slaves have no barracks cost, only a mercenary price
      if (declined('units', k)) continue;
      const info = siege ? `${d.hp} hp · ${d.bdmg} dmg vs buildings · ${d.ranged ? 'range ' + d.range : 'melee'}` : `${d.hp} hp · ${blowText(k)} · ${d.ranged ? 'range ' + d.range : 'melee'}`;
      const b = el('button', 'btn wide', `${thumb('units', k)}<span class="g"><b>${merc && !siege && k !== 'slave' ? 'Mercenary ' + d.label.toLowerCase() : d.label}</b><small>${info}</small><span class="cs"></span></span>`);
      b.onclick = () => { let r; try { r = recruit(S(), k, merc, app.sel.building); } catch (e) { r = { ok: false, reason: 'Cannot recruit' }; } if (!r || !r.ok) toast((r && r.reason) || 'Cannot recruit'); refresh(); updateTop(); };
      p.appendChild(b); rows.push({ k, b, cs: b.querySelector('.cs'), key: '' });
    }
    const foot = el('p'); p.appendChild(foot);
    const rh = el('p'); p.appendChild(rh);
    function refresh() {
      const s = S(), cb = s.buildings.get(app.sel.building);
      rh.innerHTML = cb && cb.rally ? '⚑ New units march to the rally flag. <b>Right-click</b> the map to move it.' : '⚑ <b>Right-click</b> the map to set a rally point for new units.';
      for (const x of rows) { const c = costOf(x.k), html = costHTML(c, s.res); if (html !== x.key) { x.key = html; x.cs.innerHTML = html; } x.b.classList.toggle('off', !affordable(s.res, c) || s.pop.idle < 1 || (UNITS[x.k].ark && !hasArk(s, PLAYER))); }
      foot.textContent = s.pop.idle > 0 ? `${s.pop.idle} idle peasant${s.pop.idle === 1 ? '' : 's'} ready to enlist.` : 'No idle peasants — recruits come from your idle population.';
    }
    return refresh;
  }

  // what a tower does for the men on it, and how many have found a place (towers.js)
  function postsNote(p, b) {
    const note = el('p'); p.appendChild(note);
    return () => {
      const s = S(), cur = s.buildings.get(b.id); if (!cur) return;
      const most = placesOn(s, cur), haste = hasteOn(s, cur); let n = 0; for (const u of s.units.values()) if (u.tw === b.id && u.kind !== 'peasant') n++;
      note.innerHTML = `Soldiers on top: <b class="num">${n}</b> / ${most}<br>Bowmen shoot <b class="num">${highRange(s, cur)}</b> tiles further` + (haste ? ` and <b class="num">${Math.round(haste * 100)}%</b> faster (arrow store)` : '') + '.<br>Select soldiers and right-click here to send them up.';
    };
  }
  // upgrades bought from a selected building's panel (Stronghold style): the round bastion can mount a trebuchet
  function upgradeSection(p, b) {
    p.appendChild(el('h4', '', 'Upgrades'));
    const d = BUILDINGS.trebuchet, T = TREBUCHET;
    const btn = el('button', 'btn wide', `${thumb('buildings', 'trebuchet')}<span class="g"><b>${d.label}</b><small>Hurls boulders ${T.min}–${T.range} tiles · deadly to siege engines · worked by ${TREB_CREW} engineers</small><span class="cs"></span></span>`);
    btn.onclick = () => {
      const cur = S().buildings.get(b.id); if (!cur || cur.treb) return;
      const chk = canPlace(S(), 'trebuchet', cur.x, cur.y, PLAYER);
      if (!chk.ok) { toast(chk.reason || 'Cannot build the trebuchet'); return; }
      const r = mountTrebuchet(S(), cur, PLAYER); if (!r.ok) { toast(r.reason); return; }
      updateTop(); refresh();
    };
    const done = el('p', '', '<b>Trebuchet mounted</b> — it fires on its own at attackers in range. Right-click an enemy, a building or the ground to choose its target.');
    const free = el('button', 'btn wide hidden', '<span class="g"><b>Free fire</b><small>Forget the chosen target: the crew picks its own again</small></span>');
    free.onclick = () => { const cur = S().buildings.get(b.id); if (cur) setTrebTarget(S(), cur, null); refresh(); };
    p.appendChild(btn); p.appendChild(done); p.appendChild(free); let key = '';
    function refresh() {
      const s = S(), cur = s.buildings.get(b.id); if (!cur) return;
      btn.classList.toggle('hidden', !!cur.treb); done.classList.toggle('hidden', !cur.treb);
      free.classList.toggle('hidden', !(cur.treb && cur.treb.target));
      const html = costHTML(d.cost, s.res); if (html !== key) { key = html; btn.querySelector('.cs').innerHTML = html; }
      btn.classList.toggle('off', !affordable(s.res, d.cost) || engineersOf(s, PLAYER).length < TREB_CREW || (s.allow && !s.allow.has('trebuchet')));
    }
    refresh(); return refresh;
  }
  // the keep's own upgrade: the Ark Citadel (research.js upgradeKeep)
  function arkSection(p) {
    const d = BUILDINGS.ark;
    p.appendChild(el('h4', '', 'Upgrade'));
    const btn = el('button', 'btn wide', `${thumb('buildings', 'ark')}<span class="g"><b>${d.label}</b><small>+${ARK_KEEP.hp} health · bowmen reach 9 tiles · unlocks research tier III</small><span class="cs"></span></span>`);
    btn.onclick = () => { const r = upgradeKeep(S(), PLAYER); if (!r.ok) { toast(r.reason || 'Cannot upgrade the keep'); return; } updateTop(); renderPanel(); };
    const done = el('p', '', '<b>Your keep is the Ark Citadel.</b> Its garrison shoots at every enemy within 9 tiles.');
    p.appendChild(btn); p.appendChild(done); let key = '';
    return () => {
      const s = S(), i = arkInfo(s, PLAYER);
      btn.classList.toggle('hidden', !!i.done); done.classList.toggle('hidden', !i.done);
      const html = costHTML(i.cost || d.cost, s.res); if (html !== key) { key = html; btn.querySelector('.cs').innerHTML = html; }
      btn.classList.toggle('off', !i.ok);
    };
  }
  // research, Warcraft 3 style: one study at a time per building, each line levelled up one step after another (research.js
  // says which building studies what)
  const studyArt = k => k === 'astronomy' && !forged(S()) ? RESEARCH_ART.starcharts : STUDIES[k] || RESEARCH_ART[k] || RESEARCH_ART[RESEARCH[k]?.requires] || RESEARCH_ART.masonry;
  function researchSection(p, b) {
    const seat = seatOf(S(), b), craft = seat === 'blacksmith' || seat === 'fletcher' || seat === 'spearmaker' || seat === 'siegeworks'; p.appendChild(el('h4', '', craft ? 'Upgrades' : 'Research'));
    const cur = el('div', 'rescur'); p.appendChild(cur);
    const who = RESEARCH_SITES[seat], known = new Set(studiesAt(S(), b));
    let branch = '';
    const keys = [...new Set([...branches.keys(), ...Object.keys(RESEARCH)])];
    const rows = keys.filter((k) => known.has(k)).map((k) => {
      const R = studyOf(S(), k), area = branches.get(k) || 'Studies';
      if (branch !== area) { branch = area; p.appendChild(el('h4', '', area)); }
      const btn = el('button', 'btn wide res', `<img class="ric" src="${studyArt(k)}" alt=""><span class="g"><b><span class="rn"></span> <span class="lv"></span></b><small>${R.desc}</small><span class="cs"></span><small class="why"></small></span>`);
      btn.onclick = () => { const r = startResearch(S(), S().buildings.get(b.id), k, PLAYER); if (!r.ok) { toast(r.reason || 'Cannot research that'); return; } updateTop(); refresh(); };
      p.appendChild(btn); return { k, btn, rn: btn.querySelector('.rn'), lv: btn.querySelector('.lv'), cs: btn.querySelector('.cs'), why: btn.querySelector('.why'), key: '' };
    });
    let curKey = '';
    function refresh() {
      const s = S(), ob = s.buildings.get(b.id); if (!ob) return;
      const rk = ob.res ? ob.res.k : '';
      if (rk !== curKey) {
        curKey = rk;
        cur.innerHTML = rk ? `<div class="row"><img class="ric" src="${studyArt(rk)}" alt=""><span class="g">${craft ? 'At work on' : 'Studying'} <b>${studyOf(s, rk).label} ${roman(rlvl(s, PLAYER, rk) + 1)}</b></span><span class="num rt"></span></div><div class="hp"><i style="background:var(--good)"></i></div><button class="btn rescancel">Cancel (refund)</button>`
          : `<p>The ${who} have ${craft ? 'no upgrade in hand. Pick one' : 'nothing to study. Pick a study'} below.</p>`;
        const c = cur.querySelector('.rescancel'); if (c) c.onclick = () => { cancelResearch(S(), S().buildings.get(b.id)); updateTop(); refresh(); };
      }
      if (ob.res) { cur.querySelector('i').style.width = (ob.res.t / ob.res.T * 100) + '%'; cur.querySelector('.rt').textContent = fmtTime((ob.res.T - ob.res.t) / studySpeed(s, ob)); }
      for (const r of rows) {
        const i = researchInfo(s, ob, r.k, PLAYER), R = studyOf(s, r.k), max = i.level >= R.levels;
        r.rn.textContent = R.label; r.lv.textContent = max ? `${roman(i.level)} — done` : `${roman(i.next)} / ${roman(R.levels)}`;
        const html = max ? '' : costHTML(i.cost, s.res) + ` · ${fmtTime(i.time / studySpeed(s, ob))}`; if (html !== r.key) { r.key = html; r.cs.innerHTML = html; }
        const why = !max && !i.ok && i.reason !== 'Not enough resources' ? i.reason : ''; if (r.why.textContent !== why) r.why.textContent = why;
        r.btn.classList.toggle('off', !i.ok); r.btn.classList.toggle('done', max); r.btn.classList.toggle('active', !!(ob.res && ob.res.k === r.k));
      }
    }
    refresh(); return refresh;
  }
  // repairs (realm.js): this building, and from the keep everything that is damaged
  function repairSection(p, b) {
    const box = el('div'), one = el('button', 'btn wide', '<span class="g"><b>Repair</b><small></small></span><span class="cs"></span>'), all = b.type === 'keep' ? el('button', 'btn wide', '<span class="g"><b>Repair everything</b><small></small></span>') : null;
    one.onclick = () => { const r = repair(S(), S().buildings.get(b.id)); if (!r.ok && r.reason) toast(r.reason); updateTop(); refresh(); };
    if (all) all.onclick = () => { const r = repairAll(S()); toast(r.n ? `Masons sent to ${r.n} building${r.n === 1 ? '' : 's'}${r.left ? `, ${r.left} must wait` : ''}` : 'Nothing can be repaired right now', r.n ? 'info' : 'bad'); updateTop(); refresh(); };
    box.append(one); if (all) box.append(all); p.appendChild(box); let key = '';
    function refresh() {
      const s = S(), cur = s.buildings.get(b.id); if (!cur) return;
      const i = repairInfo(s, cur); one.classList.toggle('hidden', !!i.done);
      if (!i.done) { const html = i.mending ? '' : costHTML(i.cost, s.res); if (html !== key) { key = html; one.querySelector('.cs').innerHTML = html; } const t = i.reason || 'Half price for what is missing'; if (one.querySelector('small').textContent !== t) one.querySelector('small').textContent = t; one.classList.toggle('off', !i.ok); }
      if (all) { const n = damaged(s).length; all.classList.toggle('hidden', !n); all.querySelector('small').textContent = `${n} damaged, castle first`; }
    }
    return refresh;
  }
  // the monument victory (realm.js WONDER)
  function wonderSection(p) {
    p.appendChild(el('h4', '', 'Monument victory'));
    const btn = el('button', 'btn wide', '<span class="g"><b>Proclaim the Pearl of the Silk Road</b><small></small><span class="cs"></span></span>'), note = el('p'); p.append(btn, note);
    btn.onclick = () => { const r = proclaim(S()); if (!r.ok) { toast(r.reason); return; } updateTop(); refresh(); }; let key = '';
    function refresh() {
      const s = S(), i = wonderInfo(s), html = costHTML(i.cost, s.res); if (html !== key) { key = html; btn.querySelector('.cs').innerHTML = html; }
      btn.classList.toggle('hidden', i.left !== null); btn.classList.toggle('off', !i.ok); btn.querySelector('small').textContent = i.ok || i.reason === 'Not enough resources' ? 'Every rival will march on you' : i.reason;
      note.textContent = i.left !== null ? `Proclaimed. Hold this monument for ${fmtTime(i.left)} more and you win.` : `Then hold the monument for ${fmtTime(WONDER.time)} and the war is won.`;
    }
    return refresh;
  }
  // Silk Road caravans from the market (realm.js ROUTES)
  let carRes = 'wood', carTo = 'bukhara';
  function caravanSection(p) {
    p.appendChild(el('h4', '', 'Send a caravan'));
    const goods = Object.keys(PRICES).filter((r) => !WEAPONS.includes(r)), row = el('div', 'row'), a = el('select'), b = el('select'); row.append(a, b);
    a.setAttribute('aria-label', 'Goods'); b.setAttribute('aria-label', 'Destination');
    a.innerHTML = goods.map((r) => `<option value="${r}">${r[0].toUpperCase() + r.slice(1)}</option>`).join(''); b.innerHTML = Object.entries(ROUTES).map(([k, r]) => `<option value="${k}">${r.label}, ${+roadOf(S(), k).months.toFixed(1)} months</option>`).join('');
    a.value = carRes; b.value = carTo; a.onchange = () => { carRes = a.value; refresh(); }; b.onchange = () => { carTo = b.value; refresh(); };
    const go = el('button', 'btn wide', '<span class="g"><b></b><small></small></span>'), road = el('p'); p.append(row, go, road);
    const load = () => Math.min(CARAVAN_MAX, Math.floor((S().res[carRes] || 0) / 5) * 5);
    go.onclick = () => { const r = sendCaravan(S(), carRes, load(), carTo); if (!r.ok) toast(r.reason); else toast('The caravan sets out', 'info'); updateTop(); refresh(); };
    function refresh() {
      const s = S(), n = load(), R = roadOf(s, carTo); go.classList.toggle('off', n < 5);
      go.querySelector('b').textContent = n >= 5 ? `Send ${n} ${carRes} for ${routeGold(carRes, n, carTo)} gold` : `No ${carRes} to send`; go.querySelector('small').textContent = `${Math.round((R.gain - 1) * 100)}% above the base price · ${Math.round(R.risk * 100)}% chance of robbers · up to ${CARAVAN_MAX}`;
      road.textContent = (s.caravans || []).map((c) => `${c.n} ${c.res} to ${ROUTES[c.to].label}: back in ${fmtTime(c.back - s.time)}`).join(' · ');
    }
    return refresh;
  }
  function rallyNote(p) {
    const rh = el('p'); p.appendChild(rh);
    return () => { const cb = S().buildings.get(app.sel.building); rh.innerHTML = cb && cb.rally ? '⚑ New units march to the rally flag. <b>Right-click</b> the map to move it.' : '⚑ <b>Right-click</b> the map to set a rally point for new units.'; };
  }
  function fortSection(p, b, own) {
    const row = el('div', 'row siege-actions'), note = el('p');
    const actions = [];
    if (own && defensiveSite(b)) {
      for (const [action, cfg] of Object.entries(DEFENCES)) {
        const button = el('button', 'btn', cfg.label);
        button.title = action === 'oil' ? 'Defenders burn nearby attackers and break ladders. Costs 2 wood and 8 gold.'
          : 'Two or more archers on nearby ramparts concentrate fire. Costs 1 wood.';
        button.onclick = () => {
          const result = defend(S(), b.id, action);
          if (!result?.ok) toast(result?.reason);
          refresh();
        };
        actions.push([button, action, cfg.label]);
        row.appendChild(button);
      }
    }
    const refill = el('button', 'btn');
    refill.onclick = () => { const result = supply(S(), [b.id]); if (!result?.ok) toast(result?.reason); refresh(); };
    row.appendChild(refill); p.append(note, row);
    function refresh() {
      const s = S(), cur = s.buildings.get(b.id); if (!cur) return;
      const tags = [];
      if (RAMPART(cur)) tags.push(['Sound masonry', 'Cracked', 'Near collapse'][breachStage(cur)]);
      if (cur.sap) tags.push(SAPPER[cur.sap.mode].label + ' ' + Math.floor(100 * cur.sap.work / SAPPER[cur.sap.mode].seconds) + '%');
      if (cur.ladder) tags.push('Ladder · ' + Math.ceil(cur.ladder.expires - s.time) + 's');
      if (cur.dock) tags.push('Siege tower attached');
      if (own && cur.treb) tags.push(ammoLabel(s, [cur]));
      note.textContent = tags.join(' · '); note.classList.toggle('hidden', !tags.length);
      for (const [button, action, label] of actions) {
        const wait = Math.ceil((cur[action + 'Ready'] || 0) - s.time);
        button.disabled = wait > 0;
        button.textContent = wait > 0 ? label + ' ' + wait + 's' : label;
      }
      const ammo = ammunition(cur);
      refill.classList.toggle('hidden', !own || !cur.treb || !!cur.delivery || ammo.left >= ammo.cap);
      refill.textContent = 'Refill · ' + Math.ceil((ammo.cap - ammo.left) / 2) + ' stone';
      row.classList.toggle('hidden', !own || !defensiveSite(cur));
    }
    return refresh;
  }
  function ammoLabel(state, group) {
    let count = 0, cap = 0, eta = Infinity;
    for (const u of group) {
      const ammo = ammunition(u);
      count += ammo.left; cap += ammo.cap;
      if (u.delivery) eta = Math.min(eta, u.delivery - state.time);
    }
    return cap ? 'Stones ' + count + '/' + cap + (eta < Infinity ? ' · Cart ' + Math.ceil(eta) + 's' : '') : '';
  }
  function renderPanel() {
    const p = $('panel'), s = S(), sel = app.sel; p.innerHTML = ''; panelRefresh = null;
    const close = el('button', 'x', '×'); close.title = 'Close'; close.onclick = () => { app.realmOpen = false; app.select(null, 0); renderPanel(); };
    const refreshers = [];
    const b = sel.building && s.buildings.get(sel.building);
    if (sel.group) { refreshers.push(groups.group(p, sel.group)); }
    else if (sel.units.size) {
      const us = []; for (const id of sel.units) { const u = s.units.get(id); if (u) us.push(u); }
      if (us.length && us[0].owner === PLAYER && us.every(isSoldier)) { // orders are in the combat bar; here, what these soldiers are worth in a fight
        const c = app.input?.touch && us.length > 1 ? null : statCard(S, () => app.sel.units, thumb); if (!c) { // a phone keeps the field in view while an army is led
          p.classList.add('hidden'); return; }
        p.append(close, c.node); p.classList.remove('hidden'); panelRefresh = c.refresh; panelRefresh(); return;
      }
      if (us.length) {
        const own = us[0].owner === PLAYER, sum = unitSummary(us);
        const tag = `<span class="tag${own ? '' : ' enemy'}">${own ? 'Yours' : 'Enemy'}</span>`, c = statCard(S, () => app.sel.units, thumb, us.length === 1 ? ' ' + tag : '');
        if (!c || us.length > 1) p.appendChild(el('h3', '', `${us.length === 1 ? sum[0].label : us.length + ' units'} ${tag}`));
        if (c) { p.appendChild(c.node); refreshers.push(c.refresh); }
        const rows = c && us.length === 1 ? [] : sum.map((g) => { const r = el('div', 'row', `${thumb('units', g.kind)}<div class="g"><div><b>${g.label}</b> × <span class="num c"></span></div><div class="hp"><i></i></div></div>`); p.appendChild(r); return { kind: g.kind, c: r.querySelector('.c'), bar: r.querySelector('i') }; });
        p.appendChild(el('p', '', own && us.some(isSoldier) ? 'Right-click ground to move, an enemy to attack. G: attack-move · T: stop · H: hold ground. Stand archers on a tower to garrison it.' : own ? 'Peasants work on their own — give them buildings to staff.' : 'Select your soldiers and right-click this unit to attack it.'));
        refreshers.push(() => {
          const cur = []; for (const id of app.sel.units) { const u = S().units.get(id); if (u) cur.push(u); }
          const m = unitSummary(cur); for (const r of rows) { const g = m.find((x) => x.kind === r.kind); r.c.textContent = g ? g.count : 0; r.bar.style.width = (g ? (g.hp / g.maxHp) * 100 : 0) + '%'; }
        });
      }
    } else if (b) {
      const d = b.type === 'keep' && b.ark ? { ...BUILDINGS.keep, label: BUILDINGS.ark.label, desc: 'Your lord\'s seat, raised into the Ark Citadel. Lose it and the game is over.' } : isHome(b) ? { ...BUILDINGS.hovel, label: homeName(b), desc: `Houses ${housing(b)} people.` } : BUILDINGS[b.type], own = b.owner === PLAYER;
      p.appendChild(el('h3', '', `${thumb('buildings', b.type !== 'keep' ? homeModel(b) : b.ark ? 'ark' : keepModel(b)).replace('<img', '<img style="width:38px;height:38px"')}${b.type === 'stockpile' ? yards.title(b) : d.label} <span class="tag${own ? '' : ' enemy'}">${own ? 'Yours' : 'Enemy'}</span>`));
      p.appendChild(el('p', '', d.desc || ''));
      const hp = hpRow(); p.appendChild(hp.node);
      let wl = null; if (own && d.workers) { wl = el('p'); p.appendChild(wl); }
      if (own && b.type === 'woodcutter') { // step into him (ui-woodcutter.js)
        const go = el('button', 'btn stepIn', `${pic('axe')} Play as this woodcutter`), all = el('p'); go.onclick = () => { const cur = S().buildings.get(b.id); if (cur) app.woodcutter.open(cur); };
        if (!app.replay?.active) p.appendChild(go); p.appendChild(all);
        refreshers.push(() => { const cur = S().buildings.get(b.id); if (!cur) return; const why = app.woodcutter.refusal(cur), got = crewGains(S()); go.disabled = !!why; go.title = why || 'Fell palms with your own hands and earn better tools for all your woodcutters';
          all.textContent = got.length ? `What you learned by hand: all your woodcutters ${got}.` : 'Chop by hand to earn better axes and skills for all your woodcutters.'; });
      }
      refreshers.push(() => {
        const cur = S().buildings.get(b.id); if (!cur) return; setHp(hp, cur.hp, cur.maxHp);
        if (wl) wl.textContent = cur.worker && S().units.has(cur.worker) ? 'A worker is on the job.' : S().pop.idle > 0 ? 'A peasant is on the way…' : 'Waiting for a worker — no idle peasants.';
      });
      if (own && b.type === 'excavator' && S().relics) refreshers.push(relics.section(p));
      if (RAMPART(b) || b.type === 'keep') refreshers.push(fortSection(p, b, own));
      if (own && b.type === 'stockpile') refreshers.push(yards.single(p, b));
      if (own) refreshers.push(repairSection(p, b), towns.site(p, b));
      if (own && b.type === 'pitch') { const x = el('button', 'btn danger', 'Light it now'); x.onclick = () => { const cur = S().buildings.get(b.id); if (cur) lightPitch(S(), cur); }; p.appendChild(x); }
      if (own && BUILDINGS[b.type].monument && S().opts && S().opts.wonder) refreshers.push(wonderSection(p));
      if (own && (b.type === 'keep' || b.type === 'granary')) refreshers.push(realmSection(p));
      if (own && b.type === 'keep' && !declined('buildings', 'ark')) refreshers.push(arkSection(p));
      if (own && eco.PRODUCTS[b.type]) refreshers.push(productSection(p, b));
      if (own && b.type === 'blacksmith') refreshers.push(rareTools(app, el, p));
      if (own && studiesAt(S(), b).length) refreshers.push(researchSection(p, b));
      if (own && (b.type === 'market' || b.type === 'bazaar')) { refreshers.push(marketSection(p)); refreshers.push(caravanSection(p)); }
      if (own && (b.type === 'barracks' || b.type === 'mercpost' || b.type === 'siegeworks' || b.type === 'stables' || b.type === 'cathedral' || b.type === 'excavator' || b.type === 'camelyard')) refreshers.push(rallyNote(p)); // recruiting itself happens in the bar at the bottom
      if (own && TOWERS[b.type]) refreshers.push(postsNote(p, b));
      if (own && TREB_MOUNTS[b.type] && !declined('buildings', 'trebuchet')) refreshers.push(upgradeSection(p, b));
      if (own && b.type === 'chaikhana') { const cs = el('p'); p.appendChild(cs); refreshers.push(() => { const s = S(), cur = s.buildings.get(b.id); if (!cur) return; const t = eco.teaInfo(s); cs.innerHTML = `Tea in the urns: <b class="num">${Math.floor(cur.tea || 0)}</b> / ${eco.ECO.chaikhana.cap}<br>Your chaikhanas serve <b class="num">${t.served}</b> of ${s.pop.total || 0} people (${Math.round(t.cover * 100)}%): <b class="num">+${t.value}</b> popularity a month.`; }); }
      if (own && b.type === 'camelyard') { const cs = el('p'); p.appendChild(cs); refreshers.push(() => { const s = S(), cur = s.buildings.get(b.id); if (!cur) return; const n = cur.camels?.length || 0, out = (cur.camels || []).filter((c) => !c.inside).length, most = eco.CAMELS.most; let wait = 0; for (const o of s.buildings.values()) if (o.owner === cur.owner && o.pile?.n > 0) wait++;
        cs.innerHTML = `Pack camels: <b class="num">${n}</b> / ${most}` + (out ? `, <b class="num">${out}</b> on the way` : '') + (n < most ? `<br>In training: <b class="num">${Math.round(Math.min(1, (cur.train || 0) / eco.CAMELS.train) * 100)}%</b>` : '') + `<br>Workplaces with goods to fetch: <b class="num">${wait}</b>` + (trained(s) && !declined('units', 'sandworm') ? `<br>Ramlaks: <b class="num">${wormsOf(s, PLAYER)}</b> / ${SPICE.each * buildingsOf(s, PLAYER, 'camelyard').length}` : ''); }); }
      if (own && BUILDINGS[b.type].fields) { const cs = el('p'); p.appendChild(cs); const what = { datefarm: 'palms heavy with ripe dates', wheatfarm: 'fields of ripe wheat', teafarm: 'tea rows ready to pluck' }[b.type] || 'fields ripe'; refreshers.push(() => { const cur = S().buildings.get(b.id); if (!cur || !cur.fields) return; const r = cur.fields.filter((f) => f.g >= 1).length; cs.innerHTML = `<b class="num">${r}</b> / ${cur.fields.length} ${what}`; }); }
      if (b.type === 'canal') { const cs = el('p'); p.appendChild(cs); refreshers.push(() => { const cur = S().buildings.get(b.id); if (cur) cs.innerHTML = '<b>' + canalStatus(cur) + '</b>'; }); }
      if (!own) p.appendChild(el('p', '', fillsIn(S(), b) ? 'Nobody can cross this canal and no weapon can close it. Select slaves and right-click it: they fill it in.' : 'Select your soldiers and right-click this building to attack it.'));
      if (canDemolish(b)) { const x = el('button', 'btn danger', fillsIn(S(), b) ? b.refill ? 'Leave it open' : 'Fill it in' : 'Demolish'); x.style.marginTop = '8px'; x.onclick = () => { if (!S().buildings.has(b.id)) return; if (fillsIn(S(), b)) app.ui.toast(b.refill ? 'The canal stays open' : FILL_HINT, 'info'); if (app.confirmDemolish && !app.confirmDemolish(b)) return; removeBuilding(S(), b.id); app.select(null, 0); }; p.appendChild(x); }
    } else if (app.realmOpen === 'envoys' && !s.mission) {
      refreshers.push(court.panel(p));
    } else if (app.realmOpen) {
      p.appendChild(el('h3', '', 'Your realm'));
      p.appendChild(el('p', '', 'Happy people stay and pay. Unhappy people pack their camels.'));
      refreshers.push(realmSection(p));
    } else { p.classList.add('hidden'); return; }
    p.appendChild(close); p.classList.remove('hidden');
    panelRefresh = () => { for (const f of refreshers) f(); }; panelRefresh();
  }
  // a workshop that can make more than one thing: the fletcher's bows or crossbows
  function productSection(p, b) {
    p.appendChild(el('h4', '', 'Make')); const row = el('div', 'row'); p.appendChild(row);
    const btns = Object.keys(eco.PRODUCTS[b.type]).map((k) => {
      const x = el('button', 'btn', `${ICON[k] || ''} ${k[0].toUpperCase() + k.slice(1)}`); x.dataset.make = k;
      x.onclick = () => { const cur = S().buildings.get(b.id); if (!cur) return; const r = setProduct(S(), cur, k); if (r.ok) toast(`This ${BUILDINGS[b.type].label.toLowerCase()} makes ${k} now.`, 'info'); else toast(r.reason); };
      row.appendChild(x); return [k, x];
    });
    const note = el('p'); p.appendChild(note);
    return () => {
      const cur = S().buildings.get(b.id); if (!cur) return; const c = eco.jobOf(cur);
      for (const [k, x] of btns) { x.classList.toggle('on', c.out === k); x.setAttribute('aria-pressed', c.out === k); }
      note.textContent = `${c.inPer} ${c.in} each.` + (c.out === 'crossbows' ? ' A crossbowman also needs leather armour from a tannery.' : '');
    };
  }
  // ---------- combat bar (replaces the build menu while your soldiers are selected) ----------
  const SI = { // small line icons
    aggr: '<path d="M4 20 L16 8 M14 6 L18 10 M12 4 L20 12" stroke="currentColor" stroke-width="2" fill="none"/><path d="M5 13 L11 19" stroke="currentColor" stroke-width="2"/>',
    def: '<path d="M12 3 L20 6 V12 Q20 18 12 21 Q4 18 4 12 V6 Z" stroke="currentColor" stroke-width="2" fill="none"/>',
    hold: '<path d="M7 21 V5 M7 5 H18 L15 9 L18 13 H7" stroke="currentColor" stroke-width="2" fill="none"/>',
    shield: '<path d="M3 5L12 2L21 5V11Q21 17 12 22Q3 17 3 11Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 5V18Q18 14 18 10V7Z" fill="currentColor"/>',
    pike: '<path d="M4 22L8 9M9 22L13 9M14 22L18 9" stroke="currentColor" stroke-width="2"/><path d="M5 10L10 2L11 10 M10 10L15 2L16 10 M15 10L20 2L21 10" fill="currentColor"/>',
    supply: '<path d="M2 5H5L7 16H19L22 7H6M7 12H20M12 7V16M16 7V16" stroke="currentColor" stroke-width="1.7" fill="none"/><circle cx="9" cy="19" r="2" fill="currentColor"/><circle cx="18" cy="19" r="2" fill="currentColor"/>',
    ladder: '<path d="M4 22L10 2M14 22L20 2M9 5H19M8 9H18M6 14H16M5 18H15" stroke="currentColor" stroke-width="2" fill="none"/>',
    tunnel: '<path d="M3 21V12Q3 3 12 3T21 12V21H16V12Q16 8 12 8T8 12V21ZM5 7L9 10M12 3V8M19 7L15 10M3 16H8M16 16H21" stroke="currentColor" stroke-width="1.7" fill="none"/>',
    horn: '<path d="M3 15Q12 15 18 4L22 14Q16 20 3 18Z M6 18L6 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    line: '<g fill="currentColor">' + [0, 1, 2, 3, 4].map((i) => `<rect x="${2 + i * 4.2}" y="9" width="3" height="3"/><rect x="${2 + i * 4.2}" y="14" width="3" height="3"/>`).join('') + '</g>',
    deep: '<g fill="currentColor">' + [0, 1, 2, 3, 4].map((i) => `<rect x="8" y="${2 + i * 4.2}" width="3" height="3"/><rect x="13" y="${2 + i * 4.2}" width="3" height="3"/>`).join('') + '</g>',
    square: '<g fill="currentColor">' + [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => `<rect x="${5 + c * 5}" y="${5 + r * 5}" width="3.4" height="3.4"/>`)).join('') + '</g>',
    wedge: '<g fill="currentColor"><rect x="10.3" y="4" width="3.4" height="3.4"/><rect x="7.3" y="9" width="3.4" height="3.4"/><rect x="13.3" y="9" width="3.4" height="3.4"/><rect x="4.3" y="14" width="3.4" height="3.4"/><rect x="10.3" y="14" width="3.4" height="3.4"/><rect x="16.3" y="14" width="3.4" height="3.4"/></g>',
    loose: '<g fill="currentColor"><rect x="2" y="5" width="3" height="3"/><rect x="11" y="4" width="3" height="3"/><rect x="19" y="6" width="3" height="3"/><rect x="6" y="15" width="3" height="3"/><rect x="15" y="16" width="3" height="3"/></g>',
    bore: '<path d="M2 8h20" stroke="currentColor" stroke-width="2"/><path d="M5 8c0 13 14 13 14 0" fill="none" stroke="currentColor" stroke-width="3"/><path d="M16 6l3-4 3 4z" fill="currentColor"/>',
    dig: `<path d="${SPADE_SIGN}" fill="currentColor"/>`,
    follow: '<circle cx="7" cy="5" r="2.6" fill="currentColor"/><path d="M4 10h6v6H9v5H5v-5H4z" fill="currentColor"/><path d="M13 13h8m-3.5-3.5L21 13l-3.5 3.5" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1.5" stroke="currentColor" stroke-width="2" fill="none"/>',
    disband: '<path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" stroke-width="2"/>',
    unload: '<path d="M12 3 V15 M7 10 L12 15 L17 10" stroke="currentColor" stroke-width="2" fill="none"/><path d="M4 20 H20" stroke="currentColor" stroke-width="2"/>',
  };
  const ic = (k) => `<svg class="si si-${k}" viewBox="0 0 24 24" aria-hidden="true">${SI[k]}</svg>`;
  const fray = frayBar(app, { toast, fillKeys });
  let combatKey = '', combatRefresh = null, battleTab='Army';
  function ownSoldiers() { const out = []; for (const id of app.sel.units) { const u = S().units.get(id); if (u && u.owner === PLAYER && isSoldier(u)) out.push(u); } return out; }
  function renderCombat() {
    const box = $('combat'), us = ownSoldiers();
    const show = us.length > 0 && (app.mode.kind === 'select' || app.mode.kind === 'amove' || app.mode.kind === 'follow' || app.mode.kind === 'bore' || app.mode.kind === 'dig'); // the orders stay in sight while one is aimed
    $('build').classList.toggle('hidden', show); box.classList.toggle('hidden', !show);
    if (!show) { combatKey = ''; combatRefresh = null; return; }
    const sum = unitSummary(us), key = sum.map((g) => g.kind).join(',') + '|' + us.length;
    if (key === combatKey && combatRefresh) { combatRefresh(); return; }
    combatKey = key; box.innerHTML = '';
    const ids = () => ownSoldiers().map((u) => u.id);
    // portraits
    const g1 = el('div', 'cg'); g1.appendChild(el('h5', '', `Army · ${us.length}`)); const r1 = el('div', 'row2'); g1.appendChild(r1);
    const ports = sum.map((g) => { const b = el('button', 'ub', `${thumb('units', g.kind)}<b class="num">× ${g.count}</b><div class="hp"><i></i></div>`); b.title = `${g.label} — click to select only these, Shift-click to leave them out`;
      b.onclick = (e) => app.select(ownSoldiers().filter((u) => (u.kind === g.kind) !== e.shiftKey).map((u) => u.id), 0); r1.appendChild(b); return { kind: g.kind, n: b.querySelector('b'), bar: b.querySelector('i') }; });
    const readiness = el('div', 'readiness', ['Morale', 'Stamina'].map((n) => `<div class="meter"><span>${n}</span><div class="hp"><i></i></div><b class="num"></b></div>`).join('') + '<p></p>');
    const meters = [...readiness.querySelectorAll('.meter')], note = readiness.querySelector('p');
    g1.appendChild(readiness);
    const digs = el('div', 'digs hidden', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SPADE_SIGN}"/></svg><span></span>`); g1.appendChild(digs);
    // stances
    const g2 = el('div', 'cg stances'); g2.appendChild(el('h5', '', 'Stance')); const r2 = el('div', 'row2'); g2.appendChild(r2);
    const stB = Object.entries(STANCES).map(([k, label]) => { const b = el('button', 'ob', `${ic(k)}<span>${label}</span>`); b.title = { aggr: 'Chase enemies far from the post', def: 'Answer threats nearby, then return', hold: 'Never leave the spot — fight what comes into reach' }[k]; b.onclick = () => { setStance(S(), ids(), k); refresh(); }; r2.appendChild(b); return [k, b]; });
    // formations
    const g3 = el('div', 'cg formations'); g3.appendChild(el('h5', '', 'Formation')); const r3 = el('div', 'row2'); g3.appendChild(r3);
    const front = app.input?.touch ? 'Hold and drag to set the front.' : 'Right-drag to set the front.', fmTip = el('p', 'fmTip'); let fmOver = '', fmOn = '';
    const fmSay = () => { const f = FORMATIONS[fmOver || fmOn], html = f ? `<b>${f.label}</b> ${f.tip.split(/ — |\. /)[0].replace(/\.$/, '')}.` : front; if (fmTip.innerHTML !== html) fmTip.innerHTML = html; };
    const fmB = Object.entries(FORMATIONS).map(([k, f]) => { const b = el('button', 'ob', `${ic(k)}<span>${f.label}</span>`); b.title = `${f.tip}${/[.]$/.test(f.tip) ? '' : '.'} ${front}`; b.onclick = () => { setFormation(S(), ids(), k); app.reform(k); refresh(); };
      b.onmouseenter = () => { fmOver = k; fmSay(); }; b.onmouseleave = () => { fmOver = ''; fmSay(); }; r3.appendChild(b); return [k, b]; });
    r3.appendChild(fmTip);
    // actions
    const g4 = el('div', 'cg orders'); const cap = (id) => `<kbd data-key="${id}" aria-hidden="true">${keyName(id)}</kbd>`; g4.appendChild(el('h5', '', 'Orders')); const r4 = el('div', 'row2'); g4.appendChild(r4);
    const amv = el('button', 'ob', `${ic('aggr')}<span>Attack-move</span>${cap('amove')}`); amv.title = fillKeys('Attack-move ({amove}), then right-click: they march there and fight every enemy on the way'); amv.onclick = () => app.setMode({ kind: app.mode.kind === 'amove' ? 'select' : 'amove' });
    const stop = el('button', 'ob', `${ic('stop')}<span>Stop</span>${cap('stop')}`); stop.title = fillKeys('Halt where they stand ({stop})'); stop.onclick = () => stopUnits(S(), ids());
    const dis = el('button', 'ob danger', `${ic('disband')}<span>Disband</span>`); dis.title = 'Send them home as peasants (weapons are lost)';
    let sure = -1e9; // disbanding cannot be undone: the first click asks, a second one within 4 s sends them home
    dis.onclick = () => { if (performance.now() - sure > 4000) { sure = performance.now(); refresh(); setTimeout(() => { if (dis.isConnected) refresh(); }, 4050); return; }
      const { n, crew } = disband(S(), ids()); app.select(null, 0); toast(`${n} soldier${n === 1 ? '' : 's'} went home${crew ? ` · ${crew} engineer${crew === 1 ? '' : 's'} climbed down from the engines` : ''}`, 'info'); };
    // war elephants: archers in the howdah climb down
    const unl = el('button', 'ob', `${ic('unload')}<span>Climb down</span>`); unl.title = 'The archers in the howdah climb down. Right-click one of your war elephants with archers selected to send up to 3 aboard';
    unl.onclick = () => { const s = S(); const n = unloadHowdahs(s, ids().filter((id) => (s.units.get(id) || {}).kind === 'warelephant')); toast(n ? `${n} archer${n === 1 ? '' : 's'} climbed down` : 'No archers in the howdah', 'info'); refresh(); };
    // trebuchets travel packed on their wagon and must be set up to throw (Age of Empires): they switch by themselves when
    // ordered to move or when a target is in reach; this button does it by hand
    const pk = el('button', 'ob', `${ic('unload')}<span>Set up</span>`); pk.title = 'Trebuchet: set it up to throw (it cannot move then) or pack it onto its wagon to travel. Takes 4 seconds; it also happens by itself when you order a move or an attack';
    pk.onclick = () => { const s = S(), tr = ids().map((id) => s.units.get(id)).filter((u) => u && UNITS[u.kind] && UNITS[u.kind].pack); if (!tr.length) return;
      const pack = tr.some((u) => (u.packT > 0 ? !u.packTo : !u.packed)); orderPack(s, tr.map((u) => u.id), pack); toast(pack ? 'Packing up the trebuchet' : 'Setting up the trebuchet', 'info'); refresh(); };
    const cries = COMMANDS.map((c) => fray.button(c, 'ob'));
    const refill = el('button', 'ob', ic('supply') + '<span>Resupply</span>');
    refill.onclick = () => { const result = supply(S(), ids()); if (!result?.ok) toast(result?.reason); refresh(); };
    const tools = ['ladder', 'tunnel'].map(mode => {
      const cfg = SAPPER[mode], button = el('button', 'ob', ic(mode) + '<span>' + cfg.label + '</span>');
      button.title = (mode === 'ladder' ? 'Right-click an enemy wall for a 45-second infantry crossing.' : 'Right-click an enemy fortification to dig under it and collapse its foundations.')
        + ' Costs ' + cfg.wood + ' wood. Takes ' + cfg.seconds + 's for one engineer. Click again to fight.';
      button.onclick = () => {
        const next = button.classList.contains('on') ? 'attack' : mode;
        const result = setSapper(S(), ids(), next);
        if (!result?.ok) toast(result?.reason);
        else if (next !== 'attack') toast(cfg.label + ' · Right-click an enemy wall.', 'info');
        refresh();
      };
      return { button, mode };
    });
    const follow=el('button','ob',ic('follow')+'<span>Follow</span>'+cap('follow'));
    follow.title=fillKeys('Follow ({follow}), then right-click one of your units or an ally: they march behind him, guard him and stay with him until another order. With Shift the key makes the camera follow them');
    follow.onclick=()=>app.input.aimFollow();
    const bore=el('button','ob',ic('bore')+'<span>Tunnel</span>');
    bore.title='Send a Ramlak under the ground: press this, then right-click where it should come up, up to '+TUNNEL.reach+' tiles off. The tunnel stays open for '+TUNNEL.open+' seconds; right-click one of its mouths to send men on foot through';
    bore.onclick=()=>app.input.aimBore();
    const spade=el('button','ob',ic('dig')+'<span>Dig</span>');
    spade.title='Choose where your Dune Prospectors dig: press this, then right-click a dune. Green sand is new, red sand they have searched already';
    spade.onclick=()=>app.input.aimDig();
    const clearRoute=el('button','ob',ic('stop')+'<span>Clear route</span>');
    clearRoute.title=fillKeys('Cancel future orders, keep marching to the current target ({unqueue})');
    clearRoute.onclick=()=>{cancelQueue(S(),ids());refresh();};
    r4.append(amv, stop, ...cries, bore, spade, follow, clearRoute, unl, pk, refill, ...tools.map(t => t.button), dis);
    const grp = el('div', 'grp'); g4.appendChild(grp);
    g1.classList.add('army'); box.append(g1, el('div', 'sep'), g2, el('div', 'sep'), g3, el('div', 'sep'), g4);
    // On touch displays each group gets its own horizontal strip. Keep the
    // current group open when one of the selected soldiers dies or boards.
    const tabs=el('div','battleTabs');
    const groups={Army:g1,Stance:g2,Formation:g3,Orders:g4};
    function showTab(label){
      battleTab=label;
      for(const [name,group] of Object.entries(groups))group.classList.toggle('chosen',name===label);
      for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===label));
    }
    for(const name of Object.keys(groups)){
      const b=el('button','',name);
      b.onclick=()=>showTab(name);
      tabs.append(b);
    }
    box.append(tabs);showTab(battleTab);
    function refresh() {
      const cur = ownSoldiers(); const m = unitSummary(cur);
      const aiming=app.mode.kind==='follow',heels=cur.length>0&&cur.every(u=>u.escort),leads=new Set(cur.map(u=>u.escort).filter(Boolean));
      follow.classList.toggle('on',aiming||heels);
      follow.setAttribute('aria-pressed',String(aiming||heels));
      for (const p of ports) { const g = m.find((x) => x.kind === p.kind); p.n.textContent = '× ' + (g ? g.count : 0); p.bar.style.width = (g ? (g.hp / g.maxHp) * 100 : 0) + '%'; }
      const troops = cur.filter(u => !UNITS[u.kind].siege);
      const n = troops.length, broken = troops.filter(u => u.routUntil).length;
      const avg = f => Math.round(troops.reduce((v, u) => v + f(u), 0) / Math.max(1, n));
      meters.forEach((m, i) => { const v = n ? avg(i ? stamina : morale) : 0; m.classList.toggle('hidden', !n); m.classList.toggle('low', v < 35); m.querySelector('i').style.width = v + '%'; m.querySelector('b').textContent = v; });
      let words = [!n ? 'Siege crew' : broken ? `${broken} routing` : n === 1 ? RANKS[rankOf(troops[0])].title : ''];
      readiness.title = n === 1 ? `${Math.floor(troops[0].xp || 0)} XP · ${troops[0].kills || 0} kills. Each promotion improves weapon damage and armour.` : 'Form ranks and rest away from enemies to recover morale and stamina.';
      readiness.classList.toggle('shaken', !!broken || avg(morale) < 35);
      const engines = cur.filter(u => ammunition(u).cap);
      if (engines.length) {
        words.push(ammoLabel(S(), engines));
        let price = 0;
        for (const u of engines) { const a = ammunition(u); if (!u.delivery) price += Math.ceil((a.cap - a.left) / 2); }
        refill.title = 'Request a cart for ' + price + ' stone. Idle engines also collect one stone every 6s within five tiles of a depot.';
        refill.disabled = !price;
      }
      const count=S().mil.pendingOrders?.filter(job=>job.owner===PLAYER&&job.ids.some(id=>app.sel.units.has(id))).length||0;
      clearRoute.classList.toggle('hidden',!count);
      if(count)words.push(count+' queued');
      if(leads.size){const l=S().units.get([...leads][0]);if(l)words.push(leads.size>1?'Following '+leads.size+' units':'Following the '+UNITS[l.kind].label.toLowerCase());}
      const dug = diggingText(S(), cur); digs.classList.toggle('hidden', !dug); if (dug && digs.lastChild.textContent !== dug) digs.lastChild.textContent = dug;
      words = words.filter(Boolean).join(' · '); if (note.textContent !== words) note.textContent = words;
      amv.classList.toggle('on', app.mode.kind === 'amove'); amv.setAttribute('aria-pressed', String(app.mode.kind === 'amove'));
      dis.querySelector('span').textContent = performance.now() - sure < 4000 ? 'Sure?' : 'Disband'; dis.classList.toggle('sure', performance.now() - sure < 4000);
      bore.classList.toggle('hidden', !cur.some(u => u.kind === 'sandworm')); bore.classList.toggle('on', app.mode.kind === 'bore'); bore.setAttribute('aria-pressed', String(app.mode.kind === 'bore'));
      spade.classList.toggle('hidden', !S().marble || !cur.some(u => UNITS[u.kind].prospect)); spade.classList.toggle('on', app.mode.kind === 'dig'); spade.setAttribute('aria-pressed', String(app.mode.kind === 'dig'));
      refill.classList.toggle('hidden', !engines.length);
      for (const { button, mode } of tools) {
        const engineers = troops.filter(u => u.kind === 'engineer' && !u.sj);
        button.classList.toggle('hidden', !engineers.length);
        button.classList.toggle('on', engineers.length > 0 && engineers.every(u => u.sapper === mode));
      }
      fray.dress(cries, troops);
      const st = cur.length && cur.every((u) => (u.stance || 'def') === (cur[0].stance || 'def')) ? cur[0].stance || 'def' : '';
      for (const [k, b] of stB) b.classList.toggle('on', k === st);
      const fm = cur.length && cur.every((u) => (u.form || 'square') === (cur[0].form || 'square')) ? cur[0].form || 'square' : '';
      for (const [k, b] of fmB) { b.classList.toggle('on', k === fm); b.setAttribute('aria-pressed', String(k === fm)); }
      fmOn = fm; fmSay();
      const gn = app.groupOf ? app.groupOf(cur.map((u) => u.id)) : 0;
      const els = cur.filter((u) => u.kind === 'warelephant'), aboard = els.reduce((n, u) => n + (u.howdah || 0), 0);
      unl.classList.toggle('hidden', !els.length); unl.classList.toggle('off', !aboard);
      unl.querySelector('span').textContent = aboard ? `Climb down (${aboard})` : `Howdah 0/${HOWDAH.max * els.length}`;
      const trs = cur.filter((u) => UNITS[u.kind] && UNITS[u.kind].pack), busy = trs.some((u) => u.packT > 0), up = trs.some((u) => (u.packT > 0 ? !u.packTo : !u.packed));
      pk.classList.toggle('hidden', !trs.length); pk.querySelector('span').textContent = busy ? (up ? 'Packing…' : 'Setting up…') : up ? 'Pack up' : 'Set up';
      grp.innerHTML = gn ? `Group <b>${gn}</b> · press Alt + ${gn} to select` : 'Ctrl + 1–9 makes a group';
    }
    combatRefresh = refresh; refresh();
  }

  // ---------- recruitment bar (Stronghold style; replaces the build menu while a recruiting building is selected) ----------
  const REC_HOMES = { barracks: { title: 'Barracks', src: false }, mercpost: { title: 'Mercenary Post', src: true }, siegeworks: { title: 'Siege Workshop', src: 'siege' }, stables: { title: 'Royal Stables', src: 'stables' }, cathedral: { title: 'Cathedral', src: 'cathedral' }, excavator: { title: 'Dune Excavator', src: 'excavator' }, camelyard: { title: 'Animal Trainer', src: 'camelyard' } };
  let recKey = '', recRefresh = null;
  function recBuilding() { const s = S(), b = app.sel.building && !app.sel.group && s.buildings.get(app.sel.building); return b && b.owner === PLAYER && REC_HOMES[b.type] && !app.sel.units.size && app.mode.kind === 'select' ? b : null; }
  function renderRecruit() {
    const box = $('recruit'), b = recBuilding();
    if (!b) { box.classList.add('hidden'); recKey = ''; recRefresh = null; return; }
    $('build').classList.add('hidden'); box.classList.remove('hidden');
    const key = b.id + ':' + b.type;
    if (key === recKey && recRefresh) { recRefresh(); return; }
    recKey = key; box.innerHTML = '';
    const home = REC_HOMES[b.type], src = home.src, siege = src === 'siege', merc = src === true;
    const costOf = (k) => (siege ? SIEGE_COST[k] : merc ? MERC_COST[k] : UNITS[k].cost);
    const stab = src === 'stables', cath = src === 'cathedral', dig = src === 'excavator', yard = src === 'camelyard', beast = (k) => k === 'sandworm' || k === 'warelephant' && elephantHome(S()) === 'camelyard';
    const kinds = Object.keys(UNITS).filter((k) => { const d = UNITS[k]; if (declined('units', k)) return false; if (yard || beast(k)) return yard && beast(k) && trained(S()); return siege ? !!SIEGE_COST[k] : !d.siege && (merc ? !!MERC_COST[k] : !!d.stables === stab && !!d.cathedral === cath && !!d.prospect === dig && costEntries(d.cost).length > 0); });
    const goods = []; for (const k of kinds) for (const r in costOf(k)) if (r !== 'gold' && !goods.includes(r)) goods.push(r);
    const nameOf = k=>regimentOf(S(),PLAYER,k)?.troop ||
      (merc && k !== 'slave' ? 'Mercenary ' + UNITS[k].label.toLowerCase() : UNITS[k].label);
    const ico = (r, z) => (ICON[r] ? svg(ICON[r].replace(/^<svg[^>]*>|<\/svg>$/g, ''), z, `gi gi-${r}`) : '');
    const wall = el('div', 'wall'); box.appendChild(wall);
    const rh = el('div', 'rh', `<span class="t">${home.title}</span><span class="info"></span><span class="chip pe">${ICON.pop}<span></span></span><span class="chip go">${ICON.gold}<span></span></span><span class="chip flag"><span class="fl">${svg('<path d="M4 15V2" stroke="#fff" stroke-width="1.8"/><path d="M4.5 2.5h8l-2.2 2.5 2.2 2.5h-8z" fill="#fff"/>', 10)}</span><span></span></span>`);
    const x = el('button', 'x', '×'); x.title = 'Close'; x.onclick = () => app.select(null, 0); rh.appendChild(x);
    wall.appendChild(rh);
    const info = rh.querySelector('.info'), peEl = rh.querySelector('.pe span'), goEl = rh.querySelector('.go span'), flag = rh.querySelector('.flag');
    const row = el('div', 'row'); wall.appendChild(row);
    let hov = null, msg = '', msgT = 0;
    const niches = kinds.map((k) => {
      const n = el('button', 'niche', `${thumb('units', k).replace('<img', `<img class="${UNITS[k].siege ? 'sq' : 'pt'}"`)}<span class="n"></span><span class="band"></span><span class="nm">${UNITS[k].label}</span><span class="cs"></span>`);
      n.title = `${nameOf(k)} — click to recruit, Shift+click for 5`;
      n.onmouseenter = () => { hov = k; refresh(true); }; n.onmouseleave = () => { if (hov === k) hov = null; refresh(true); };
      n.onclick = (e) => {
        const want = e.shiftKey ? 5 : 1; let got = 0, reason = '';
        for (let i = 0; i < want; i++) { let r; try { r = recruit(S(), k, src, b.id); } catch (err) { r = { ok: false, reason: 'Cannot recruit' }; } if (!r || !r.ok) { reason = (r && r.reason) || 'Cannot recruit'; break; } got++; }
        const fx = got ? 'pulse' : 'deny'; n.classList.remove('pulse', 'deny'); void n.offsetWidth; n.classList.add(fx);
        if (!got) toast(reason); else if (got < want) toast(`${got} recruited — ${reason.toLowerCase()}`, 'info');
        msg = got ? `${got} ${nameOf(k).toLowerCase()}${got > 1 ? 's' : ''} ${siege && UNITS[k].siege ? 'ordered — the engineers walk over and build ' + (got > 1 ? 'them' : 'it') : 'recruited'}.` : reason; msgT = S().time;
        refresh(true); updateTop();
      };
      row.appendChild(n); return { k, n, cnt: n.querySelector('.n'), cs: n.querySelector('.cs'), key: '' };
    });
    const arm = el('div', 'arm'); wall.appendChild(arm);
    const slots = goods.map((r) => { const d = el('div', 'slot', `${ico(r, 28)}<b></b>`); d.title = r[0].toUpperCase() + r.slice(1) + ' in store'; arm.appendChild(d); return { r, d, n: d.querySelector('b') }; });
    arm.appendChild(el('span', 'note', yard ? 'Pack camels are raised by the trainer himself, up to three.' + (declined('units', 'sandworm') ? '' : ' A Ramlak digs spice round its post, and tunnels where you send it.') : dig ? 'Prospectors survey the dunes round their post by themselves. Right-click the dunes with this house selected to plant a flag: new men start there.' : merc ? 'Mercenaries are paid in gold alone — no weapons needed.' : siege ? 'Train engineers first: every engine needs a crew of them, who ride with it.' : 'Weapons come from your armoury. Build a fletcher, spearmaker or blacksmith to make more. Crossbowmen need a crossbow (a fletcher set to crossbows) and leather armour (goat farm and tannery).'));
    let infoKey = '';
    function refresh() {
      const s = S(), cur = s.buildings.get(b.id); if (!cur) { app.select(null, 0); return; }
      const res = s.res, idle = s.pop.idle;
      const engs = siege ? engineersOf(s, PLAYER).length : 0;
      peEl.textContent = siege ? `${idle} idle · ${engs} engineer${engs === 1 ? '' : 's'}` : `${idle} idle`; goEl.textContent = Math.floor(res.gold || 0);
      flag.classList.toggle('on', !!cur.rally); flag.lastChild.textContent = cur.rally ? 'Rally flag set' : 'No rally flag';
      flag.title = cur.rally ? 'New troops march to the flag. Right-click the map to move it.' : 'Right-click the map to plant a rally flag for new troops.';
      const counts = {}; for (const u of s.units.values()) if (u.owner === PLAYER) counts[u.kind] = (counts[u.kind] || 0) + 1;
      for (const x of niches) {
        const c = costOf(x.k), crew = siege ? SIEGE_CREW[x.k] || 0 : 0, ok = affordable(res, c) && (crew ? engs >= crew : idle > 0) && (!UNITS[x.k].ark || hasArk(s, PLAYER));
        x.n.classList.toggle('off', !ok);
        const html = costEntries(c).map(([r, v]) => `<span class="${(res[r] || 0) < v ? 'no' : ''}">${ico(r, 11)}${v}</span>`).join('');
        if (html !== x.key) { x.key = html; x.cs.innerHTML = html; }
        const k = counts[x.k] || 0; x.cnt.textContent = '×' + k; x.cnt.classList.toggle('on', k > 0);
      }
      const need = hov ? costOf(hov) : {};
      for (const sl of slots) { const v = Math.floor(res[sl.r] || 0); sl.n.textContent = v; sl.d.classList.toggle('zero', !v); sl.d.classList.toggle('need', !!need[sl.r] && v < need[sl.r]); sl.d.classList.toggle('hl', !!need[sl.r] && v >= need[sl.r]); }
      if (msg && s.time - msgT > 4) msg = '';
      let h;
      if (hov) {
        const special=regimentOf(s,PLAYER,hov);
        const d={...UNITS[hov]}, c = costOf(hov);
        d.hp+=special?.bonusHealth||0;
        if(special?.kind==='horsearcher')d.speed=+(d.speed*1.12).toFixed(2);
        const crew = siege ? SIEGE_CREW[hov] || 0 : 0;
        const chips = costEntries(c).map(([r, v]) => `<span class="cost${(res[r] || 0) < v ? ' no' : ''}">${ico(r, 13)}${v}</span>`).join('') + (crew ? `<span class="cost${engs < crew ? ' no' : ''}">${ico('pop', 13)}${crew} engineers</span>` : `<span class="cost${idle < 1 ? ' no' : ''}">${ico('pop', 13)}1</span>`);
        const pay = '', tip = special?' · '+special.summary:UNIT_TIPS[hov] ? ` · ${UNIT_TIPS[hov]}` : '';
        const st = siege && d.siege ? `<span class="st">HP <i>${d.hp}</i> · ${d.dock ? 'docks on walls' : 'vs walls <i>' + d.bdmg + '</i>'} · ${d.ranged ? 'range <i>' + d.range + '</i>' : 'melee'}${pay}${tip}</span>` : `<span class="st">HP <i>${d.hp}</i> · <i>${blowText(hov)}</i> · armour <i>${armourText(hov)}</i> · ${d.ranged ? 'range <i>' + d.range + '</i>' : 'melee'} · speed <i>${d.speed}</i>${pay}${tip}</span>`;
        const open = UNITS[hov].renewed ? openPlaces(s, PLAYER) : 0;
        h = `<b>${nameOf(hov)}</b>${chips}${open ? `<span class="st"><i>${open}</i> to be replaced</span>` : ''}${st}${msg ? `<span>${msg}</span>` : ''}`;
      } else h = msg || (siege ? ((jobs) => jobs.length ? `Building: ${jobs.map((j) => UNITS[j.kind].label + (j.crew.length < j.need ? ` (waiting for ${j.need - j.crew.length} engineer${j.need - j.crew.length > 1 ? 's' : ''})` : j.t > 0 ? ` ${Math.round(Math.min(1, j.t / 7) * 100)}%` : ' (crew on the way)')).join(' · ')}` : engs ? `${engs} engineer${engs === 1 ? '' : 's'} ready to crew an engine.` : 'Train engineers first — every engine needs a crew.')(siegeBuilds(s, b.id)) : idle < 1 ? 'No idle peasants — recruits come from your idle population.' : src === 'camelyard' ? 'Click a beast to train it. It takes one idle peasant.' : 'Click a soldier to recruit him · Shift+click for five.');
      if (h !== infoKey) { infoKey = h; info.innerHTML = h; }
    }
    recRefresh = refresh; refresh();
  }
  function selectionChanged() { if (app.sel.units.size || app.sel.building) app.realmOpen = false; renderPanel(); renderCombat(); renderRecruit(); }

  const atlas=createMap(app);

  // ---------- overlays ----------
  $('startBtn').onclick = () => app.start();
  $('newMapBtn').onclick = () => { app.restart((Math.random() * 1e9) | 0, true); drawPreview(); $('startNote').textContent = 'The dunes have shifted.'; };
  $('againBtn').onclick = () => app.restart((Math.random() * 1e9) | 0);
  $('againSameBtn').onclick = () => app.restart(app.seed);
  // skirmish setup (only before the game has begun: the lords are set up with the map)
  const DIFF_IDS = Object.values(DIFFICULTIES).filter((d) => !d.campaign).map((d) => d.id);
  $('applySeed').onclick=()=>{
    if(!$('landSeed').reportValidity())return;
    app.restart($('landSeed').valueAsNumber,true);drawPreview();
    $('startNote').textContent='Seed applied.';
  };
  $('landSeed').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();$('applySeed').click();}};
  $('editLand').onclick=()=>workshop(app,chart=>{
    const sk=app.skirmish;
    const rivals=chart.slots.slice(1).map((_,i)=>sk.rivals[i]||sk.rivals.at(-1));
    app.setSkirmish({map:'workshop',chart,rivals},chart.seed);
    renderDiff();$('startNote').textContent='Your map is ready.';
  });
  $('editRules').onclick=()=>rulesEditor(app.skirmish.mod,pic,mod=>{
    app.setSkirmish({mod});renderDiff();
    $('startNote').textContent=mod?'Rules applied.':'Standard rules restored.';
  });
  function renderDiff() {
    const sk = app.skirmish, box = $('mapPick'); if (!box) return;
    const MAPS=skirmishMaps(sk.chart);
    $('ruleNote').textContent=sk.mod?sk.mod.name:'Standard';
    $('ruleNote').title=sk.mod?.description||'';
    box.innerHTML = Object.entries(MAPS).map(([id, m]) => `<button class="mapc${id === sk.map ? ' on' : ''}" data-m="${id}" aria-pressed="${id === sk.map}"><b>${m.name}</b><small>Up to ${m.rivals} rival${m.rivals > 1 ? 's' : ''}</small></button>`).join('');
    for (const b of box.children) b.onclick = () => { app.setSkirmish({ map: b.dataset.m }); renderDiff(); };
    const M = MAPS[sk.map]; $('mapNote').textContent = M.blurb;
    const dynasty=(seat=0)=>{
      const options=Object.entries(HOUSES).map(([id,tr])=>`<option value="${id}" ${sk.houses[seat]===id?'selected':''}>${tr.name}</option>`);
      return `<select data-house="${seat}" aria-label="${seat?'Dynasty for rival '+seat:'Your dynasty'}">${options.join('')}</select>`;
    };
    const home=houseOf(S(),PLAYER);
    const badge=home.site||'keep';
    $('dynasty').innerHTML=`<div class="seal">${pic(badge)}</div><div class="dynastyHead"><b>${home.title}</b>${dynasty()}</div>
      <small>${home.summary} ${home.benefit||''}</small>`;
    $('dynasty').style.setProperty('--seal',home.colour);
    const rv = $('rivalPick');
    const traits = i => {
      const t=traitOf({owner:i+1, policy:sk.policies[i]});
      const options=Object.entries(TRAITS).map(([id,tr])=>`<option value="${id}" ${t===tr?'selected':''}>${tr.title}</option>`);
      return `<select data-trait="${i}" aria-label="Strategy for rival ${i+1}">${options.join('')}</select><small>${t.blurb}</small>`;
    };
    rv.innerHTML = sk.rivals.map((d, i) => `<div class="rival"><i class="ldot" style="background:${LORD_COLORS[i + 1]}"></i><span class="nm">${lordName(S(), i + 1)}${dynasty(i+1)}${traits(i)}</span><span class="seg">${DIFF_IDS.map((id) => `<button data-i="${i}" data-d="${id}" class="${id === d ? 'on' : ''}" aria-pressed="${id === d}" title="${DIFFICULTIES[id].blurb}">${DIFFICULTIES[id].label}</button>`).join('')}</span>${i ? `<button class="x" data-rm="${i}" aria-label="Remove this rival">✕</button>` : '<span class="x"></span>'}</div>`).join('')
      + (sk.rivals.length < M.rivals ? `<button class="addr" id="addRival">+ Add a rival lord</button>` : '');
    for(const input of $('diffRow').querySelectorAll('[data-house]'))input.onchange=()=>{
      const houses=sk.houses.slice(),i=+input.dataset.house;
      houses[i]=input.value;
      app.setSkirmish({houses});renderDiff();
      $('diffRow').querySelector(`[data-house="${i}"]`).focus({preventScroll:true});
    };
    for (const b of rv.querySelectorAll('[data-trait]')) b.onchange=()=>{
      const policies=sk.policies.slice(); policies[+b.dataset.trait]=+b.value;
      app.setSkirmish({policies}); renderDiff();
    };
    for (const b of rv.querySelectorAll('.seg button')) b.onclick = () => { const r = sk.rivals.slice(); r[+b.dataset.i] = b.dataset.d; if (+b.dataset.i === 0) app.diff = b.dataset.d; app.setSkirmish({ rivals: r }); renderDiff(); };
    for (const b of rv.querySelectorAll('[data-rm]')) b.onclick = () => { const r = sk.rivals.slice(); r.splice(+b.dataset.rm, 1); const policies=sk.policies.slice(); policies.splice(+b.dataset.rm,1); const houses=sk.houses.slice(); houses.splice(+b.dataset.rm+1,1); app.setSkirmish({rivals:r,policies,houses}); renderDiff(); };
    const add = $('addRival'); if (add) add.onclick = () => { app.setSkirmish({ rivals: sk.rivals.concat(sk.rivals[sk.rivals.length - 1]) }); renderDiff(); };
    const ffa = $('ffaBox'); ffa.checked = !!sk.ffa; ffa.disabled = sk.rivals.length < 2; $('ffaRow').classList.toggle('dim', sk.rivals.length < 2);
    ffa.onchange = () => { app.setSkirmish({ ffa: ffa.checked }); renderDiff(); };
    for (const [id, k] of [['wonderBox', 'wonder'], ['desertBox', 'desert']]) { const c = $(id); c.checked = sk[k] !== false; c.onchange = () => app.setSkirmish({ [k]: c.checked }); }
    drawPreview();
  }
  function drawPreview() { // the chosen map from above, with each lord's keep
    const c = $('mapPrev'); if (!c) return; const g = c.getContext('2d'), s = S(), k = c.width / MAP_W;
    $('landSeed').value=app.seed;
    if(s.mapId==='frontier')$('mapNote').textContent=s.mapName+' · Change the seed for another landscape.';
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) { g.fillStyle = tileColor(s.map, y * MAP_W + x); g.fillRect(x * k, y * k, k + 0.5, k + 0.5); }
    for (const L of s.lords) { g.fillStyle = lordColor(s, L.owner); g.strokeStyle = '#1a1208'; g.lineWidth = k; g.beginPath(); g.arc((L.x + 1.5) * k, (L.y + 1.5) * k, 3.2*k, 0, 6.283); g.fill(); g.stroke(); }
  }
  // How to Play in tabs
  for (const b of document.querySelectorAll('#helpTabs button')) b.onclick = () => { for (const o of document.querySelectorAll('#helpTabs button')) { const on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-selected', String(on)); $('help-' + o.dataset.t).classList.toggle('hidden', !on); } };
  function showStart(show, resume) { // resume: the help card; otherwise the skirmish setup
    const card = $('start'); card.classList.toggle('hidden', !show); card.classList.toggle('setup', !resume);
    $('startBtn').textContent = resume ? 'Resume' : 'Begin the battle'; $('newMapBtn').classList.toggle('hidden', !!resume);
    $('startTitle').textContent = resume ? 'Oasis Keep' : 'Skirmish';
    $('startSub').textContent = resume ? 'Raise a fortress from the sand. Feed your people. Break the rival lords across the dunes.' : 'Pick a map and your rivals. Up to three lords can stand against you, together or each for himself.';
    $('diffRow').classList.toggle('hidden', !!resume); if (show) { $('startNote').textContent = ''; if (!resume) renderDiff(); }
    const sb = $('startBack'); if (sb) sb.classList.toggle('hidden', !!resume);
  }
  function showEnd(kind) {
    const e = $('end'); if (!kind) { e.classList.add('hidden'); return; }
    const s = S();
    $('endTitle').textContent = kind === 'win' ? 'Victory' : 'Defeat';
    $('endSub').textContent = s.endWhy || (kind === 'win' ? 'The red keep lies in ruins. The oasis is yours.' : 'Your keep has fallen and the sands close over it.');
    $('endStats').textContent = `${(DIFFICULTIES[s.diff] || {}).label || ''} · Month ${s.month + 1} · ${fmtTime(s.time)} played · ${s.pop.idle + countWorkers(s)} people · ${s.buildings.size} buildings standing`;
    for (const id of ['againBtn', 'againSameBtn']) $(id).classList.toggle('hidden', app.net.playing);
    if (s.humans && !s.endWhy) $('endSub').textContent = kind === 'win' ? 'Every enemy keep lies in ruins. The oasis is yours.' : 'Your banner comes down and the sands close over your keep.';
    for (const id of ['endNext', 'endRetry', 'endCamp']) $(id).classList.add('hidden');
    e.classList.remove('hidden');
  }

  // ---------- public ----------
  function reset() {
    atlas.reset();
    tab = 'industry'; // a new town starts with woodcutters, not walls
    app.warnRout = 0; lastMsg = null; $('feed').innerHTML = ''; $('toasts').innerHTML = ''; live.length = 0; app.realmOpen = false;
    for (const k in cache) delete cache[k]; for (const e of Object.values(resEls)) { e.v=null; e.seen=false; if(e.late)e.chip.style.display='none'; }
    renderTabs(); renderItems(); renderPanel(); showEnd(null); fray.reset(); relics.reset(); update();
  }
  // a rival lord's letter (realm.js): pay or refuse
  let askKey = null;
  function renderAsk() {
    const a = S().ask, box = $('ask'); $('storm').classList.toggle('on', S().storm > S().time && weatherFx());
    if (!a) { if (askKey) { askKey = null; box.classList.add('hidden'); } return; }
    if (askKey !== a) {
      askKey = a; box.innerHTML = '<b></b><p></p><div class="row"><button class="btn yes"></button><button class="btn no"></button><span class="num g"></span></div>'; box.style.borderColor = lordColor(S(), a.from);
      box.querySelector('b').textContent = `A letter from ${lordName(S(), a.from)}`; box.querySelector('p').textContent = a.text;
      for (const [c, y] of [['.yes', true], ['.no', false]]) { const b = box.querySelector(c); b.textContent = y ? a.yes : a.no; b.onclick = () => { const r = answer(S(), y); if (!r.ok && r.reason) toast(r.reason); updateTop(); renderAsk(); }; }
      box.classList.remove('hidden');
    }
    box.querySelector('.num').textContent = fmtTime(a.until - S().time);
  }
  function update() { renderAsk(); court.update(); updateTop(); updateItems(); pumpMessages(); expire(); if (panelRefresh) panelRefresh(); renderCombat(); renderRecruit(); fray.update(); atlas.draw(); }
  function handleEvents(events) {
    fray.events(events); relics.events(events);
    const broken = events.filter(e => (e.type === 'surrender' || e.type === 'rout') && e.owner === PLAYER);
    if (broken.length && S().time >= (app.warnRout || 0)) {
      app.warnRout = S().time + 8;
      toast(broken.some(e => e.type === 'surrender') ? 'Surrounded troops surrendered' : 'Our line is breaking. Sound the horn: Rally.', 'warn');
    }
    for (let i = 0; i < events.length; i++) { const e = events[i]; if (e.type === 'wave') banner(e.owner && S().lords.length > 2 ? `${lordName(S(), e.owner)} is on the march` : e.number ? `Enemy attack ${e.number} is on the march` : 'The enemy is on the march'); else if (e.type === 'story') banner(e.text); }
  }
  renderTabs(); renderItems();
  return { atlas, fray, update, reset, toast, banner, handleEvents, selectionChanged, buildHotkey, selectTab, cycleTab, modeChanged: () => { syncMode(true); renderCombat(); renderRecruit(); }, setHint, showStart, showEnd, hideTip, storeTip, setFps(t) { $('fps').textContent = t; } };
}
