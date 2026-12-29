// The artifact a lord holds (relics.js): a badge in the bar at the top, and in the panel of a Dune Excavator what it does and which
// others lie in the sand to be exchanged for it.
import { PLAYER } from './defs.js';
import { RELICS, heldBy, learned, lying, exchangeInfo } from './relics.js';
import { exchangeRelic } from './orders.js';

export const relicArt = (kind) => `assets/ui/relics/${kind}.webp`;
const picture = (kind) => `<img class="ric" src="${relicArt(kind)}" alt="">`;

export function relicPanels({ app, el, toast, fmtTime }) {
  const S = () => app.state, badge = document.getElementById('relicBtn'); let seen = null;
  badge.onclick = () => { const b = [...S().buildings.values()].find((q) => q.type === 'excavator' && q.owner === PLAYER); if (b) app.select(null, b.id); else toast('Build a Dune Excavator to exchange artifacts', 'info'); };
  function top() {
    const kind = heldBy(S(), PLAYER); if (kind === seen) return; seen = kind;
    badge.classList.toggle('hidden', !kind); if (!kind) return;
    const R = RELICS[kind]; badge.innerHTML = `<img src="${relicArt(kind)}" alt=""><small>${R.gain}</small>`; badge.title = `${R.label}: ${R.desc}`; badge.setAttribute('aria-label', badge.title);
  }
  function section(p) {
    p.appendChild(el('h4', '', 'Artifact')); const box = el('div', 'relics'); p.appendChild(box); let key = null, waits = [];
    return () => {
      const s = S(), kind = heldBy(s, PLAYER), rest = lying(s, PLAYER), now = [learned(s, PLAYER), kind, ...rest.map(([i, q]) => i + q.kind)].join();
      if (now !== key) {
        key = now; box.replaceChildren(); waits = [];
        box.append(kind ? el('div', 'row held', `${picture(kind)}<span class="g"><b>${RELICS[kind].label}</b><br>${RELICS[kind].desc}</span>`)
          : el('p', '', learned(s, PLAYER) ? 'You hold none yet. Send your prospectors to the dunes: one lies not far from every keep.' : 'Artifacts of forgotten kings lie under the dunes. Study Artifact Lore, and your prospectors will find them.'));
        if (rest.length) box.append(el('p', '', kind ? 'You can hold only one. These lie where your men dug them out:' : 'These lie where your men dug them out:'));
        for (const [i, q] of rest) {
          const b = el('button', 'btn wide', `${picture(q.kind)}<span class="g"><b>${kind ? 'Exchange for' : 'Take'} the ${RELICS[q.kind].label}</b><small>${RELICS[q.kind].desc}</small><small class="why"></small></span>`); b.dataset.relic = q.kind;
          b.onclick = () => { const r = exchangeRelic(S(), i); if (!r?.ok) toast(r?.wait ? `You can exchange again in ${fmtTime(r.wait)}` : r?.reason || 'Not possible'); }; box.append(b); waits.push([b, i]);
        }
      }
      for (const [b, i] of waits) { const r = exchangeInfo(s, i), why = r.wait ? `Again in ${fmtTime(r.wait)}` : ''; b.classList.toggle('off', !r.ok); const w = b.querySelector('.why'); if (w.textContent !== why) w.textContent = why; }
    };
  }
  return { top, section };
}
