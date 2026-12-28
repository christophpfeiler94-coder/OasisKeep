// The panel for joining stockpiles (yards.js): several selected at once, one with neighbours, or a yard that can be taken apart.
import { BUILDINGS, STORES, PLAYER } from './defs.js';
import { capOf, storeCap, storeUsed } from './core.js';
import { heldIn } from './stores.js';
import { joinInfo, neighbours, cellsOf } from './yards.js';
import { joinStores, splitStore } from './orders.js';

export function yardPanels({ app, el, toast, thumb, ICON }) {
  const S = () => app.state, n = v => Math.floor(v + 1e-6);
  const alive = ids => ids.map(id => S().buildings.get(id)).filter(b => b && b.type === 'stockpile' && b.owner === PLAYER);
  const goodsLine = list => {
    const sum = {}; for (const b of list) for (const r in b.goods) sum[r] = (sum[r] || 0) + b.goods[r];
    return STORES.stockpile.goods.filter(r => n(sum[r] || 0) >= 1).map(r => `<span class="chipG">${ICON[r] || ''} <b class="num">${n(sum[r])}</b></span>`).join(' ') || 'Empty';
  };
  function unify(ids) {
    const r = joinStores(S(), ids);
    if (!r.ok) { toast(r.reason); return; }
    const first = Math.min(...ids); toast('Your stockpiles are one yard now', 'info'); app.select(null, first);
  }
  // several stockpiles selected
  function group(p, ids) {
    const list = alive(ids), cells = list.reduce((k, b) => k + cellsOf(b), 0);
    p.appendChild(el('h3', '', `${thumb('buildings', 'stockpile').replace('<img', '<img style="width:38px;height:38px"')}${list.length} stockpiles <span class="tag">Yours</span>`));
    p.appendChild(el('p', '', 'Stockpiles that stand side by side and fill a rectangle can become one yard: one wall round them all, one store, one building to repair, improve or defend.'));
    const held = el('p'), goods = el('p'), btn = el('button', 'btn wide', '<span class="g"><b>Unify</b><small></small></span>'); btn.id = 'unify';
    btn.onclick = () => unify(alive(ids).map(b => b.id));
    p.append(held, goods, btn);
    return () => {
      const now = alive(ids), i = joinInfo(S(), now.map(b => b.id)), room = Math.round(now.reduce((k, b) => k + capOf(S(), b), 0));
      held.innerHTML = `<b class="num">${n(now.reduce((k, b) => k + heldIn(b), 0))}</b> / <span class="num">${room}</span> stored`; goods.innerHTML = goodsLine(now);
      btn.classList.toggle('off', !i.ok); btn.querySelector('small').textContent = i.ok ? `One yard of ${i.plot.w} × ${i.plot.h} tiles, room for ${room}` : i.reason;
      btn.querySelector('b').textContent = `Unify ${now.length === list.length && cells === list.length ? `these ${list.length}` : 'them'}`;
    };
  }
  // one stockpile, or a yard, selected
  function single(p, b) {
    const held = el('p'), goods = el('p'), join = el('button', 'btn wide', '<span class="g"><b></b><small></small></span>'), apart = el('button', 'btn wide', '<span class="g"><b>Split up again</b><small></small></span>');
    join.id = 'unifyNear'; apart.id = 'splitYard'; let near = null;
    join.onclick = () => { if (near) unify(near); };
    join.onmouseenter = () => { if (near) app.R.setSelection(app.sel.units, app.sel.building, near); };
    join.onmouseleave = () => app.R.setSelection(app.sel.units, app.sel.building, app.sel.group);
    apart.onclick = () => { const r = splitStore(S(), b.id); if (r.ok) { toast('The yard is separate stockpiles again', 'info'); app.select(null, b.id); } else toast(r.reason); };
    if (cellsOf(b) > 1) p.append(el('p', '', `<b>${b.cells} stockpiles</b> joined into one.`));
    p.append(held, goods, join, apart);
    return () => {
      const cur = S().buildings.get(b.id); if (!cur) return; const cap = Math.round(capOf(S(), cur)), all = storeCap(S(), 'stockpile');
      held.innerHTML = `<b class="num">${n(heldIn(cur))}</b> / <span class="num">${cap}</span> stored here${all > cap + 1 ? `, <span class="num">${storeUsed(S(), 'stockpile')} / ${all}</span> in all` : ''}`; goods.innerHTML = goodsLine([cur]);
      near = S().roster >= 7 && !cur.fire && !cur.development ? neighbours(S(), cur) : null;
      const later = !near && S().roster >= 7 ? neighbours(S(), cur, PLAYER, true) : null; // side by side, but not alike yet
      join.classList.toggle('hidden', !near && !later); join.classList.toggle('off', !near); apart.classList.toggle('hidden', cellsOf(cur) < 2);
      if (near) { const i = joinInfo(S(), near); join.querySelector('b').textContent = `Unify with ${near.length - 1} neighbour${near.length > 2 ? 's' : ''}`; join.querySelector('small').textContent = `One yard of ${i.plot.w} × ${i.plot.h} tiles, room for ${Math.round(i.cells * cap / cellsOf(cur))}`; }
      else if (later) { join.querySelector('b').textContent = `Unify with ${later.length - 1} neighbour${later.length > 2 ? 's' : ''}`; join.querySelector('small').textContent = joinInfo(S(), later).reason; }
      if (cellsOf(cur) > 1) apart.querySelector('small').textContent = `Back into ${cur.cells} stockpiles, goods shared out`;
    };
  }
  return { group, single, title: b => cellsOf(b) > 1 ? 'Storage yard' : BUILDINGS[b.type].label };
}
