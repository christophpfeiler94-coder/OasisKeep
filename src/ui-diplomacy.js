import { PLAYER } from './defs.js';
import { alive, ally, isHuman } from './core.js';
import { lordName, traitOf } from './enemy-ai.js';
import { ENVOYS, envoyInfo, compact } from './diplomacy.js';
import { respond, sendEnvoy } from './orders.js';

export function embassy(app, el, toast, toggle) {
  const button = document.getElementById('envoyBtn');
  const remaining = end => Math.max(0, Math.ceil(end-app.state.time))+'s';
  let last=0;
  button.onclick = () => toggle(app.realmOpen!=='envoys'?'envoys':false);
  function update() {
    const s=app.state, pending=s.envoys?.filter(p=>p.to===PLAYER) || [];
    button.classList.toggle('hidden',!!s.mission);
    if (pending.length && pending[0].id!==last) {
      last=pending[0].id;
      toast(lordName(s,pending[0].from)+' has sent an envoy. Open Diplomacy to reply.','info',7000);
    }
    button.classList.toggle('waiting',!!pending.length);
    button.querySelector('small').textContent = pending.length || 'Diplomacy';
  }
  function panel(p) {
    const s=app.state;
    const select=el('select'); select.setAttribute('aria-label','Other lord');
    const first=s.envoys?.find(e=>e.to===PLAYER)?.from;
    for (const l of s.lords) if (l.owner!==PLAYER && alive(s,l.owner)) {
      const o=el('option'); o.value=l.owner; o.textContent=lordName(s,l.owner); select.append(o);
      if (first===l.owner) o.selected=true;
    }
    const about=el('p'), relation=el('div','row'), inbox=el('div','inbox');
    p.append(el('h3','','Diplomacy'),select,relation,about,inbox);
    const actions=Object.entries(ENVOYS).map(([kind,t])=>{
      const btn=el('button','btn wide',`<span class="g"><b>${t.label}</b><small>${t.text}</small><small class="reason"></small></span><b>${t.gold}g</b>`);
      p.append(btn);
      btn.onclick=()=>{
        const result=sendEnvoy(app.state,+select.value,kind);
        if (!result.ok) toast(result.reason);
        refresh();
      };
      return { kind,btn,reason:btn.querySelector('.reason') };
    });
    let inboxKey='';
    function refresh() {
      const s=app.state, to=+select.value, friend=ally(s,PLAYER,to), truce=compact(s,PLAYER,to,'tribute');
      const info=s.ais?.[to] ? traitOf(s.ais[to]) : null;
      about.textContent=info ? info.title+' · '+info.blurb : 'Human player · Treaties take effect when accepted.';
      relation.textContent=!alive(s,to)?'Fallen' : friend?'Ally · Shared victory':truce?'Truce · '+remaining(truce.end):'At war';
      const offer=s.envoys?.find(e=>e.to===PLAYER && e.from===to);
      const waiting=s.envoys?.find(e=>e.from===PLAYER && e.to===to);
      const key=[to,offer?.id,waiting?.id].join('|');
      if (inboxKey!==key) {
        inboxKey=key; inbox.replaceChildren();
        if (offer) {
          const t=ENVOYS[offer.kind], text = {
            water:'Your wells will supply their keep with up to 10 spare measures per month. They pay you 45 gold.',
            tribute:'They pay you 120 gold. Both armies must cease fire.',
            alliance:'They pay you 160 gold and you join their team permanently.',
            trade:'They pay the trade fee. Both towns can earn market income.'
          }[offer.kind];
          inbox.append(el('b','',t.label),el('p','',text),el('small'));
          for (const yes of [true,false]) {
            const reply=el('button','btn',yes?'Accept':'Decline');
            reply.onclick=()=>{ const result=respond(s,offer.id,yes); if (!result.ok) toast(result.reason); refresh(); };
            inbox.append(reply);
          }
        } else if (waiting) inbox.append(el('b','','Awaiting a reply'),el('small'));
      }
      if (offer || waiting) inbox.querySelector('small').textContent=' · '+remaining((offer||waiting).expires);
      for (const {kind,btn,reason} of actions) {
        const t=ENVOYS[kind], deal=compact(s,PLAYER,to,kind), result=envoyInfo(s,to,kind);
        btn.classList.toggle('hidden',friend ? kind==='alliance'||kind==='tribute' : kind==='aid');
        btn.disabled=!!deal || !result.ok || !!(waiting || offer) && kind!=='aid';
        btn.classList.toggle('off',btn.disabled && !deal);
        reason.textContent=deal ? 'Active · '+remaining(deal.end) : result.reason || (t.months?'Duration · '+t.months+' months':'');
      }
    }
    select.onchange=refresh;
    return refresh;
  }
  return { update, panel };
}
