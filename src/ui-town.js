import { isRoad } from './paving.js';
import { sitePhase } from './civilizations.js';
// Town records are projections of the fixed-step simulation. An open panel
// must never change a price, run a census or change multiplayer state.
import { BUILDINGS, PLAYER, WEAPONS, STORES, MONTH_SECONDS, KEEP2 } from './defs.js';
import { workSpeed, ECO, jobOf } from './economy.js';
import { storeCap, storeUsed } from './core.js';
import { season, merchant, commerceRate, taxes, CLASSES, LEVELS, canDevelop,
  developmentInfo, stageOf, climate, societyOf } from './town.js';
import { HOMES, NEEDS, asked, has, homeLevel, homeName, isHome, monthsLeft, wellKept } from './homes.js';
import { streamed, WANTS_STREAM } from './running-water.js';
import { streamAt, roadNear, pressureAt, waterFor, housing, tankCapacity, WATER_NEED, CONDUITS } from './water.js';
import { irrigatedAt, FARMS } from './irrigation.js';
import { setLevy, setTax, acceptMerchant, develop } from './orders.js';

// The pictures on the Develop button (assets/ui/develop.webp, eight in a row): every building has its own.
const EMBLEMS = ('hovel chapel reservoir garden dungeon chaikhana cathedral university bathhouse market granary datefarm teafarm wheatfarm goatfarm fishinghut '
  + 'mill bakery stockpile woodcutter quarry ironmine camelyard armoury barracks fletcher tannery spearmaker blacksmith mercpost stables siegeworks '
  + 'observatory keep tower watchtower bastion greatgate mausoleum sultanhan ulughbeg shahizinda bazaar kalyan madrasa ark yard excavator marblequarry house').split(' ');
export const emblemOf = b => { const i = EMBLEMS.indexOf((b.cells || 1) > 1 ? 'yard' : b.type); return i < 0 ? EMBLEMS.length - 1 : i; };
const pct = n => Math.round(n * 100) + '%';
const row = (title, value) => `<div class="row"><span class="g">${title}</span><b class="num">${value}</b></div>`;
const cache = (e, html) => { if (html !== e._last) { e.innerHTML = html; e._last = html; } };
const groups = [
  ['Bows', ['arrows', 'astronomy', 'firearrows']],
  ['Spears', ['spearheads', 'shafts', 'buttspikes']],
  ['Blades & armour', ['blades', 'armour', 'drill']],
  ['Shot', ['naphtha', 'boulders', 'winches']],
  ['Frames & wheels', ['frames', 'axles']],
  ['Harvest', ['farming', 'rotation', 'vaults']],
  ['Water & roads', ['hydraulics', 'roads', 'wagons', 'starcharts']],
  ['Buildings', ['masonry', 'stores', 'racks']],
  ['Artifacts', ['lore']],
  ['Craft, trade & healing', ['tools', 'trade', 'medicine']],
];
export const branches = new Map(groups.flatMap(([label, keys]) => keys.map(k => [k, label])));
export function sitePreview(s, type, x, y) {
  const { w, h, workers, housing } = BUILDINGS[type];
  if (!workers && !housing && !WATER_NEED[type] && !canDevelop({ type, w, h })) return '';
  const b = { x, y, w, h, type, owner: PLAYER, road: roadNear(s, x, y, w, h), pressure: 0 };
  b.irrigated = irrigatedAt(s, b);
  for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) b.pressure = Math.max(b.pressure, pressureAt(s, PLAYER, i, j));
  const parts = [b.road ? 'Road linked' : 'No road'];
  if (WATER_NEED[type] || housing) parts.push(b.pressure ? 'Pressure ' + b.pressure + '%' : 'Dry');
  if (streamed(s) && (WANTS_STREAM.has(type) || isHome(b))) parts.push(streamAt(s, type, x, y, w, h) ? 'Running water' : type === 'bathhouse' ? 'No aqueduct or cistern beside it' : 'No running water');
  if (FARMS.has(type)) parts.push(b.irrigated ? 'Irrigated' : 'No canal');
  if (workers && ECO[type]?.time) parts.push('Est. work ' + pct(workSpeed(s, b)));
  return parts.join(' · ') + ' · ';
}

function traits(report, home = false) {
  const fields = home ? ['health', 'education', 'wealth'] : ['diet', 'health', 'education', 'wealth'];
  return '<div class="traits">' + fields.map(key => {
    const n = report[key];
    return `<div><span>${key}</span><i><b style="width:${n}%"></b></i><strong>${n}</strong></div>`;
  }).join('') + '</div>';
}
const DRY = {
  bathhouse: 'The baths stay shut. Lead an aqueduct from an oasis against any wall, or build a cistern on that line beside it.',
  garden: 'The beds are dry and please nobody. Bring an aqueduct from an oasis within 4 tiles, or a cistern on that line within 9.',
  aqueduct: 'This line has no water from an oasis. Wells give drinking water, but not enough for baths, gardens and fine homes.',
  reservoir: 'No water from an oasis has come in yet. Join it to an aqueduct from an oasis, a river or a wet canal.',
};
const goodsList = dict => Object.entries(dict || {}).map(([k, v]) => Math.floor(v) + ' ' + k).join(', ') || 'none';
function cityWater(w) {
  if (!w) return '';
  return row('Drinking water', pct(w.domestic)) + row('Supply / demand', Math.round(w.supply) + ' / ' + Math.round(w.demand)) +
    (w.imported ? row('Convoy imports', Math.round(w.imported)) : '') +
    (w.exported ? row('Convoy exports', Math.round(w.exported)) : '') +
    (w.reserves ? row('Water stored', Math.round(w.stored) + ' / ' + w.reserves) : '') +
    (w.coverage < .99 ? `<p>${pct(w.coverage)} of demand met. Add a well near dry homes or extend a fed aqueduct.</p>` : '');
}
const LINES = [
  ['wheatfarm', 'mill', 'bakery', 'granary'], ['datefarm', 'granary'], ['goatfarm', 'granary'], ['fishinghut', 'granary'],
  ['teafarm', 'chaikhana'], ['ironmine', 'blacksmith', 'armoury'], ['woodcutter', 'fletcher', 'armoury'],
  ['woodcutter', 'spearmaker', 'armoury'], ['goatfarm', 'tannery', 'armoury'], ['quarry', 'stockpile'], ['excavator', 'marblequarry', 'stockpile'], ['camelyard', 'granary', 'hovel'],
];

// A home's level, what it needs for the next one, and what it is about to lose.
function homeStatus(b, state) {
  const n = homeLevel(b), job = b.development, left = monthsLeft(b), goal = Math.min(3, n + 1);
  let html = row(homeName(b) + ' · ' + n + '/3', b.road ? 'Road linked' : 'No road');
  if (job) html += `<p class="homeWork"><i><b style="width:${pct(Math.min(1, job.work / job.seconds))}"></b></i>${b.fire || b.hp < b.maxHp / 2 ? 'Building work is paused' : 'Being built up into a ' + HOMES[n]}</p>`;
  else if (b.needs == null) html += '<p>The family settles in. Its needs are counted at the end of the month.</p>';
  else if (left) html += `<p class="homeWarn">Without what is missing it falls to a ${HOMES[n - 2] || HOMES[0]} in ${left} month${left > 1 ? 's' : ''}.</p>`;
  else html += `<p>${n === 3 ? 'The finest home in town. Keep it supplied.' : wellKept(b, goal) ? 'All it asks for is there. Building work starts soon.' : `Rises to a ${HOMES[n]} by itself once it has:`}</p>`;
  if (b.needs == null) return html;
  return html + '<ul class="needs">' + NEEDS.map((need, i) => need.level > goal || !asked(state, need) ? '' :
    `<li class="${has(b, i) ? 'met' : 'miss'}"><b>${need.label}</b>${has(b, i) ? '' : `<small>${need.hint}</small>`}</li>`).join('') + '</ul>';
}
function homeLedger(report) {
  if (!report || !report.levels.some(Boolean)) return '';
  const short = NEEDS.filter(need => report.missing[need.key]).sort((a, b) => report.missing[b.key] - report.missing[a.key]).slice(0, 3);
  return HOMES.map((name, i) => row(name + 's', report.levels[i])).join('') +
    (short.length ? `<p>Homes wait for · ${short.map(need => need.label.toLowerCase() + ' (' + report.missing[need.key] + ')').join(', ')}</p>` : '');
}

export function townPanels({ app, el, toast, updateTop, costHTML, thumb, ICON }) {
  const S = () => app.state;
  function households(p) {
    const report = el('div', 'townReport'), taxesBox = el('details', 'subpanel', '<summary>Set rates by occupation</summary>');
    p.append(taxesBox, report);
    const levies = Object.entries(CLASSES).map(([group, label]) => {
      const field = el('label', 'occupation', `<span class="row"><span class="g">${label} <b class="num"></b></span><small></small></span><input type="range" min="-2" max="3" step="1">`);
      const input = field.querySelector('input');
      input.oninput = () => { const r = setLevy(S(), group, +input.value); if (!r.ok) toast(r.reason); refresh(); };
      taxesBox.append(field);
      return { input, group, title: field.querySelector('small'), count: field.querySelector('b') };
    });
    const flat = el('button', 'btn wide', 'Apply the general rate to all');
    flat.onclick = () => { setTax(S(), S().pop.tax); refresh(); };
    taxesBox.append(flat, el('p', '', 'Gifts also go to idle residents at the general rate. Changing the general rate clears all overrides.'));
    function refresh() {
      const s = S(), pop = s.pop, budget = taxes(s, ECO), reportData = societyOf(s), m = s.eco.lastMonth;
      for (const { input, group, title, count } of levies) {
        const rate = pop.levies?.[group] ?? pop.tax;
        if (document.activeElement !== input) input.value = rate;
        count.textContent = budget.counts[group]; title.textContent = ECO.taxLabel[rate];
      }
      flat.disabled = !pop.levies;
      cache(report, `<h4>${season(s)} · Town ledger</h4>` + cityWater(waterFor(s)) +
        (reportData ? row('Quality of life', reportData.quality + ' / 100') + traits(reportData)
          : '<p>The first census closes at the end of the month.</p>') +
        homeLedger(s.eco.homes) +
        (m ? `<p>Last month · Ate ${m.ate} food<br>Lost to spoilage · ${goodsList(m.spoiled)}<br>Produced · ${goodsList(m.produced)}</p>` : ''));
    }
    return refresh;
  }

  function visitor(p) {
    const button = el('button', 'btn wide merchant');
    const text = el('p'); p.append(button, text);
    let shownTurn;
    button.onclick = () => {
      const r = acceptMerchant(S(), shownTurn);
      if (!r.ok) toast(r.reason); else if (r.gold) toast('Caravan paid ' + r.gold + ' gold', 'good');
      refresh(); updateTop();
    };
    function refresh() {
      const s = S(), m = merchant(s);
      shownTurn = m.turn;
      const left = Math.ceil((2 - (s.month % 2)) * MONTH_SECONDS - s.eco.monthT);
      const amount = Math.floor(s.res[m.wants] || 0);
      button.disabled = m.sold;
      button.classList.toggle('off', m.sold || amount < m.qty);
      cache(button, `${ICON[m.wants] || ''}<span class="g"><b>${m.name} caravan</b><small>${m.sold ? 'Contract fulfilled' : 'Sell ' + m.qty + ' ' + m.wants + ' for ' + m.gold + ' gold'}</small></span><b>${left}s</b>`);
      text.textContent = 'Discount on ' + m.offer + ' · High demand for ' + m.wants +
        '. Buying drives prices up. Selling lowers them.' + (s.eco.tradePacts ? ' A trade agreement improves your rates.' : '');
    }
    return refresh;
  }

  function chain(p, b) {
    const lines = LINES.filter(line => line.includes(b.type) || b.type === 'stockpile' && line.some(k => ECO[k]?.dest === 'stockpile'));
    if (!lines.length) return () => {};
    const panel = el('details', 'subpanel', '<summary>Production routes</summary>'); p.append(panel);
    panel.open = lines.length === 1;
    const steps = [];
    // what a stop sends down this route: the goat farm sends hides to the tannery, the fletcher whatever he is set to make
    const goodsOf = (k, line) => line.includes('tannery') && ECO[k]?.hides ? ECO[k].hides.out : k === b.type ? jobOf(S().buildings.get(b.id) || b)?.out : ECO[k]?.out;
    for (const line of lines) {
      const group = el('div', 'chain'); panel.append(group);
      for (const k of line) {
        if (group.childElementCount) group.append(el('span', '', '›'));
        const label = BUILDINGS[k].label;
        const btn = el('button', 'routeStop', thumb('buildings', k) + '<span>' + (goodsOf(k, line) || label) + '</span><b></b>');
        const step = { k, line, label, btn, name: btn.querySelector('span'), qty: btn.querySelector('b') }; steps.push(step);
        btn.onclick = () => {
          if (!step.nearest) { toast('Build a ' + label + ' to complete this route.', 'info'); return; }
          const dest = step.nearest;
          app.R.lookAt(dest.x + dest.w / 2, dest.y + dest.h / 2);
          app.select(null, dest.id);
        };
        group.append(btn);
      }
    }
    const note = el('p'); panel.append(note);
    return () => {
      if (!panel.open) return;
      const s = S();
      for (const step of steps) {
        const { k, line, label, btn, name, qty } = step;
        let n = 0, nearest = null, dist = Infinity;
        for (const candidate of s.buildings.values()) if (candidate.owner === PLAYER && candidate.type === k) {
          n++;
          const d = (candidate.x - b.x) ** 2 + (candidate.y - b.y) ** 2;
          if (d < dist) { nearest = candidate; dist = d; }
        }
        step.nearest = nearest;
        btn.classList.toggle('missing', !nearest);
        btn.classList.toggle('here', nearest?.id === b.id);
        btn.title = label + (nearest ? ' · ' + n + ' built' : ' needed');
        const product = goodsOf(k, line);
        if (name.textContent !== (product || label)) name.textContent = product || label;
        qty.textContent = !n ? 'Needed' : product ? Math.floor(s.res[product] || 0) : STORES[k] ? storeUsed(s, k) + '/' + storeCap(s, k) : '×' + n;
      }
      const c = jobOf(s.buildings.get(b.id) || b);
      const txt = c?.in && c.out ? `${c.inPer} ${c.in} → ${c.outPer} ${c.out} per batch unit. ` : '';
      const dest = WEAPONS.includes(c?.out) ? 'armoury' : c?.dest;
      note.textContent = txt + (dest ? 'Deliver to ' + BUILDINGS[dest].label + '. ' : '') + 'Select a stop to visit it. Numbers show goods in store.';
    };
  }

  function site(p, b) {
    const box = el('div', 'siteStatus'), button = el('button', 'btn wide develop');
    const mark = emblemOf(b); button.style.setProperty('--ex', mark % 8 / 7 * 100 + '%'); button.style.setProperty('--ey', (mark >> 3) / 6 * 100 + '%');
    p.append(box);
    if (canDevelop(b)) p.append(button);
    const routes = chain(p, b);
    button.onclick = () => { const r = develop(S(), b.id); if (!r.ok) toast(r.reason); updateTop(); refresh(); };
    function refresh() {
      const s = S(), cur = s.buildings.get(b.id); if (!cur) return;
      const d = BUILDINGS[cur.type], job = cur.development;
      const n = stageOf(cur), w = waterFor(s);
      let html = '';
      button.hidden=cur.works<1;
      if(cur.works<1){
        const {stage,seconds}=sitePhase(cur);
        html+=row(stage,pct(cur.works))+row('Dedication',seconds?seconds+' seconds':'Repair first');
        html+=row('Road',cur.road?'+25%':'No link')+row('Water',cur.pressure>=50?'+15%':'Needs 50% pressure');
        cache(box,html);return;
      }
      if(cur.type==='sultanhan')html+=row('Caravan toll', (cur.road?6:3)+' gold in '+Math.ceil(10-(cur.toll||0))+'s');
      if(cur.works===1)html+=row('Monument','Dedicated');
      if (isHome(cur)) html += homeStatus(cur, S());
      if (canDevelop(cur)) html += row(LEVELS[n - 1] + ' · ' + n + '/3', cur.road ? 'Road linked' : 'No road');
      if (isRoad(cur)) html += row('Depot connection', cur.road ? 'Linked' : 'Missing');
      if (WATER_NEED[cur.type] || housing(cur) || CONDUITS.has(cur.type)) {
        html += row('Water pressure', (cur.pressure || 0) + '%');
        if (streamed(s) && (WANTS_STREAM.has(cur.type) || CONDUITS.has(cur.type) && cur.type !== 'well')) html += row('Running water', cur.running ? 'Flowing' : 'None') + (cur.running ? '' : `<p>${DRY[cur.type]}</p>`);
        if (cur.type === 'reservoir') html += row('Tank', Math.floor(cur.stored || 0) + ' / ' + tankCapacity(cur));
        if (CONDUITS.has(cur.type)) html += cityWater(w);
      }
      if (STORES[cur.type]) html += row('Total in stores', storeUsed(s, cur.type) + ' / ' + storeCap(s, cur.type));
      if (housing(cur) && cur.quality != null) html += row(housing(cur) + ' beds · Quality', cur.quality + ' / 100') + traits(cur, true);
      if (d.workers && ECO[cur.type]?.time) {
        const rate = workSpeed(s, cur), factor = climate(s, cur);
        html += row('Work rate', pct(rate));
        if (factor !== 1) html += row(season(s) + ' yield', pct(factor));
        if (FARMS.has(cur.type)) html += row('Irrigation', cur.irrigated ? 'Canal +40%' : 'No canal');
      }
      cache(box, html); routes();
      if (!canDevelop(cur)) { button.hidden = true; return; }
      const info = developmentInfo(s, cur);
      button.disabled = !!job || info.complete;
      button.classList.toggle('off', !info.ok && !job && !info.complete);
      const over = job?.waits ? 'Waiting for room' : job ? 'Building ' + pct(job.work / job.seconds) : info.complete ? 'Fully developed' : 'Develop to', title = LEVELS[job ? job.next - 1 : info.complete ? n - 1 : n];
      const caption = job?.waits ? `Finished, but the keep needs a clear ${KEEP2.size}x${KEEP2.size} plot. Clear the ground around it.` : job ? cur.fire || cur.hp < cur.maxHp / 2 ? 'Paused for repairs' : Math.ceil(job.seconds - job.work) + ' seconds left'
        : info.complete ? cur.type === 'keep' ? info.reason : 'The finest of its kind in town.' : info.benefit + '<br>+15% base health' + (info.reason ? `<em>${info.reason}</em>` : '');
      button.classList.toggle('busy', !!job); button.classList.toggle('done', !!info.complete); button.style.setProperty('--done', job ? Math.min(1, job.work / job.seconds).toFixed(3) : 0);
      const stages = `<i class="stages" aria-hidden="true">${LEVELS.map((_, i) => `<i class="${i < n ? 'on' : i === n && !info.complete ? 'next' : ''}"></i>`).join('')}</i>`;
      cache(button, `<span class="emblem" aria-hidden="true">${stages}</span><span class="g"><i class="over">${over}</i><b>${title}</b>${job ? '<i class="bar"><i></i></i>' : ''}<small>${caption}</small>` + (job || !info.cost ? '' : '<span class="price">' + costHTML(info.cost, s.res) + '</span>') + '</span>');
    }
    return refresh;
  }
  return { households, visitor, site };
}
export function trend(s, key) {
  const n = Math.round((commerceRate(s, key) - 1) * 100);
  return n === 0 ? '' : (n > 0 ? '+' : '') + n + '%';
}
