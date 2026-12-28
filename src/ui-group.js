// The panel for several buildings selected at once: what they are, and one button that raises all of them by a level.
import { BUILDINGS } from './defs.js';
import { developmentPlan, stageOf } from './town.js';
import { developAll } from './orders.js';
import { emblemOf } from './ui-town.js';

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function groupPanels({ app, el, toast, updateTop, costHTML, thumb, yards }) {
  const S = () => app.state;
  const alive = ids => ids.map(id => S().buildings.get(id)).filter(Boolean);
  const cache = (node, html) => { if (node._last !== html) { node._last = html; node.innerHTML = html; } };

  // one row for each kind of building; a click keeps only that kind
  function kinds(p, ids) {
    const types = new Map();
    for (const b of alive(ids)) { if (!types.has(b.type)) types.set(b.type, []); types.get(b.type).push(b.id); }
    const rows = [...types].sort((a, b) => b[1].length - a[1].length).map(([type, own]) => {
      const row = el('button', 'btn wide kind', `${thumb('buildings', type)}<span class="g"><b>${BUILDINGS[type].label} × ${own.length}</b><small></small></span>`);
      row.title = 'Select only these';
      row.onclick = () => { const left = alive(own).map(b => b.id); if (left.length) app.select(null, left[0], false, left); };
      p.appendChild(row); return { own, note: row.querySelector('small') };
    });
    return () => {
      for (const { own, note } of rows) {
        const levels = [0, 0, 0]; for (const b of alive(own)) levels[stageOf(b) - 1]++;
        cache(note, levels.map((n, i) => n ? `${n} at level ${i + 1}` : '').filter(Boolean).join(' · '));
      }
    };
  }

  function upgrade(p, ids) {
    const button = el('button', 'btn wide develop'), note = el('p'); button.id = 'developAll'; p.append(button, note);
    button.onclick = () => {
      const r = developAll(S(), ids);
      toast(r.ok ? `Building work starts on ${many(r.n, 'building')}` : r.reason, r.ok ? 'info' : 'bad');
      updateTop(); refresh();
    };
    function refresh() {
      const s = S(), plan = developmentPlan(s, ids), ready = plan.go.length + plan.wait.length;
      const lead = s.buildings.get(plan.go[0] ?? plan.wait[0] ?? ids[0]);
      if (lead) { const mark = emblemOf(lead); button.style.setProperty('--ex', mark % 8 / 7 * 100 + '%'); button.style.setProperty('--ey', (mark >> 3) / 6 * 100 + '%'); }
      button.disabled = !ready; button.classList.toggle('off', !plan.go.length);
      const title = !ready ? 'Nothing to upgrade now' : !plan.go.length ? `Upgrade ${many(ready, 'building')}` : plan.wait.length ? `Upgrade ${plan.go.length} of ${ready}` : `Upgrade ${ready === 1 ? '1 building' : `all ${ready}`}`;
      const small = !ready ? '' : !plan.go.length ? '<em>Not enough resources.</em>' : plan.wait.length ? `<em>Enough for ${plan.go.length}, the lowest levels first.</em>` : '';
      cache(button, `<span class="emblem" aria-hidden="true"></span><span class="g"><i class="over">One level each</i><b>${title}</b><small>${small}</small>`
        + (ready ? `<span class="price">${costHTML(plan.go.length ? plan.cost : plan.waitCost, s.res)}</span>` : '') + '</span>');
      const rest = [];
      if ((plan.waitCost.marble || 0) > (s.res.marble || 0) - (plan.cost.marble || 0)) rest.push('Level 3 needs marble. Find it with a Dune Excavator or buy it at a market.');
      if (plan.busy) rest.push(`${plan.busy} being built up`);
      if (plan.done) rest.push(`${plan.done} fully developed`);
      for (const [reason, n] of Object.entries(plan.held)) rest.push(`${n} waiting: ${reason}`);
      cache(note, rest.join('<br>')); note.classList.toggle('hidden', !rest.length);
    }
    return refresh;
  }

  function group(p, ids) {
    const list = alive(ids), parts = [], yard = list.every(b => b.type === 'stockpile');
    if (yard) parts.push(yards.group(p, ids));
    else {
      p.append(el('h3', '', `${many(list.length, 'building')} <span class="tag">Yours</span>`),
        el('p', '', app.input?.touch ? 'Tap a kind to keep only those.' : 'Click a kind to keep only those. <b>Shift</b> + click a building on the map to add it or take it out.'));
    }
    parts.push(upgrade(p, ids)); // above the list, so that a long one never pushes it out of sight
    if (!yard) parts.push(kinds(p, ids));
    return () => { for (const f of parts) f(); };
  }
  return { group };
}
