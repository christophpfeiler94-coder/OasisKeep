// The rare tools at the Blacksmith: made from heartwood, which some palms hide, and star iron from the iron mine (woodtools.js).
import { pic } from './wood-icons.js';
import { FINDS, TOOLS, forgeBar, has, spare } from './woodtools.js';
import { craftOf } from './woodcraft.js';
import { honeSkill } from './orders.js';

export function rareTools(app, el, p) {
  const S = () => app.state; p.appendChild(el('h4', '', 'Rare tools')); const note = el('p'); p.appendChild(note);
  const rows = Object.entries(TOOLS).map(([k, d]) => {
    const b = el('button', 'btn wide', `<span class="g"><b>${pic(d.icon)} ${d.label}</b><small>${d.hand}</small><small class="why"></small></span>`);
    b.onclick = () => { const r = honeSkill(S(), k); if (!r.ok) app.ui.toast(r.reason); refresh(); };
    p.appendChild(b); return { k, b, why: b.querySelector('.why') };
  });
  let shown = '';
  function refresh() {
    const s = S(), c = craftOf(s), on = !!c?.haul, wood = on ? spare(c, 'wood') : 0, iron = on ? spare(c, 'iron') : 0;
    const text = on ? `You have ${wood} heartwood and ${iron} star iron. One of each makes a tool. ${FINDS.most} palms hide heartwood, a treasure palm holds some now and then, and your iron mines strike star iron.`
      : 'Made from heartwood and star iron. Play as a woodcutter to start looking for them.';
    if (text !== shown) note.textContent = shown = text;
    for (const r of rows) {
      const done = on && has(c, r.k), why = !on || done ? '' : forgeBar(s, c, r.k), line = done ? 'Forged' : why || (on ? 'One heartwood, one star iron' : '');
      r.b.classList.toggle('hidden', !on); r.b.classList.toggle('off', !!why); r.b.classList.toggle('done', done); if (r.why.textContent !== line) r.why.textContent = line;
    }
  }
  refresh(); return refresh;
}
