// The artifact a lord holds (relics.js): a badge in the bar at the top, a card that comes up for a moment when his men have dug one out,
// and in the panel of a Dune Excavator all that they have found, for him to choose the one that helps his realm.
import { PLAYER } from './defs.js';
import { RELICS, heldBy, learned, lying, exchangeInfo } from './relics.js';
import { exchangeRelic } from './orders.js';

export const relicArt = (kind) => `assets/ui/relics/${kind}.webp`;
const SHOW = 2800, FADE = 260; // milliseconds the card of a find stands · and takes to go (theme.css)
const picture = (kind) => `<img class="ric" src="${relicArt(kind)}" alt="">`;

export function relicPanels({ app, el, toast, fmtTime }) {
  const S = () => app.state, badge = document.getElementById('relicBtn'); let seen = null;
  badge.onclick = () => { const b = [...S().buildings.values()].find((q) => q.type === 'excavator' && q.owner === PLAYER); if (b) app.select(null, b.id); else toast('Build a Dune Excavator to choose between artifacts', 'info'); };
  function top() {
    const kind = heldBy(S(), PLAYER); if (kind === seen) return; seen = kind;
    badge.classList.toggle('hidden', !kind); if (!kind) return;
    const R = RELICS[kind]; badge.innerHTML = `<img src="${relicArt(kind)}" alt=""><small>${R.gain}</small>`; badge.title = `${R.label}: ${R.desc}`; badge.setAttribute('aria-label', badge.title);
  }
  // ---------- the card of a find: it takes no clicks, so nothing in a battle has to wait for it ----------
  const card = el('div', 'hidden'), finds = []; card.id = 'relicFound'; card.setAttribute('role', 'status'); document.getElementById('hud').append(card); let timer = 0;
  function next() {
    const kind = finds.shift(); clearTimeout(timer); card.classList.remove('going'); card.classList.toggle('hidden', !kind); if (!kind) return;
    const R = RELICS[kind], mine = heldBy(S(), PLAYER) === kind;
    card.innerHTML = `<div class="find"><small>Artifact found</small><img src="${relicArt(kind)}" alt=""><h2>${R.label}</h2><b>${R.gain}</b><p>${mine ? 'It helps your whole realm from now on.' : 'You use another one already. Choose between them at your Dune Excavator.'}</p></div>`;
    timer = setTimeout(() => { card.classList.add('going'); timer = setTimeout(next, FADE); }, SHOW);
  }
  function events(list) {
    for (const e of list) if (e.type === 'relic' && e.open && e.owner === PLAYER) { finds.push(e.kind); if (card.classList.contains('hidden')) next(); }
  }
  function reset() { finds.length = 0; next(); }
  // ---------- the choice ----------
  function section(p) {
    p.appendChild(el('h4', '', 'Artifacts')); const box = el('div', 'relics'); p.appendChild(box); let key = null, others = [], wait = null;
    return () => {
      const s = S(), kind = heldBy(s, PLAYER), rest = lying(s, PLAYER), now = [learned(s, PLAYER), kind, ...rest.map(([i, q]) => i + q.kind)].join();
      if (now !== key) {
        key = now; box.replaceChildren(); others = [];
        const found = rest.map(([i, q]) => [q.kind, i]); if (kind) found.push([kind, -1]);
        const order = Object.keys(RELICS); found.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])); // each keeps its place whichever is chosen
        box.append(el('p', '', rest.length ? 'Choose the one that helps your realm:' : kind ? 'This one helps your realm. When your men dig out another, you can choose between them here.'
          : learned(s, PLAYER) ? 'You have none yet. Send your prospectors to the dunes: one lies not far from every keep.' : 'Artifacts of forgotten kings lie under the dunes. Study Artifact Lore, and your prospectors will find them.'));
        for (const [k, i] of found) {
          const mine = i < 0, b = el('button', 'btn wide' + (mine ? ' on' : ''), `${picture(k)}<span class="g"><b>${RELICS[k].label}</b><small>${RELICS[k].desc}</small><small class="use">${mine ? '✓ In use' : 'Choose'}</small></span>`);
          b.dataset.relic = k; b.setAttribute('aria-pressed', mine); box.append(b); if (mine) continue;
          b.onclick = () => { const r = exchangeRelic(S(), i); if (!r?.ok) toast(r?.wait ? `You can choose again in ${fmtTime(r.wait)}` : r?.reason || 'Not possible', 'info'); }; others.push([b, i]);
        }
        wait = el('p', 'wait'); box.append(wait);
      }
      let left = 0; for (const [b, i] of others) { const r = exchangeInfo(s, i); left = Math.max(left, r.wait); b.classList.toggle('off', !r.ok); }
      const text = left ? `You can choose again in ${fmtTime(left)}` : ''; if (wait.textContent !== text) wait.textContent = text;
    };
  }
  return { top, section, events, reset };
}
