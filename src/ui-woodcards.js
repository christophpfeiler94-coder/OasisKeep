// The cards of the woodcutter in the player's hands (rules: woodluck.js): a new level or a treasure palm lays up to three before him.
// They lie open at once; he takes one, asks for others or leaves them for wood.
import { pic } from './wood-icons.js';
import { AXE_NAMES, POWERS, axeStep, RARITY, cardText, skipGift, units } from './woodluck.js';

const $=id=>document.getElementById(id);
/** act(token): sends card0, card1, card2, reroll or skip; answers whether it was accepted. sound(name, volume) */
export function woodCards({act,sound}){
  const box=$('cutterCards'),kind=$('cardsKind'),title=$('cardsTitle'),row=$('cardsRow'),again=$('cardsRoll'),leave=$('cardsSkip'),own=$('cardsOwn'),bold=text=>text.replace(/\d+%?/g,'<s>$&</s>');
  let hand=null,id=0,cards=[],since=0,sent=false; // since: when they were laid down; sent: his answer is on its way
  function show(h,c){
    hand=h;id=h.id;since=performance.now();sent=false;box.hidden=false;box.dataset.from=h.from;kind.textContent=h.from==='palm'?'Treasure palm':`Level ${h.level}`;title.textContent=h.from==='palm'?'Treasure!':'Level up!';
    cards=h.cards.map((q,i)=>{
      const t=cardText(c,q),b=document.createElement('button');b.type='button';b.className='wcard';b.dataset.rarity=RARITY[q.r].key;
      b.innerHTML=`<span class="gleam"></span><span class="edge"><u></u><u></u><u></u><u></u></span><span class="face">${pic(t.icon)}</span><em>${RARITY[q.r].label}</em><b>${t.label}</b><i${t.fresh?' class="new"':''}>${t.kind}</i><hr><p>${bold(t.hand)}</p><span class="foot"><span>${t.all?bold(t.all):'For you alone'}</span></span><kbd>${i+1}</kbd>`;
      b.onclick=()=>pick(i);return b;
    });
    row.replaceChildren(...cards);again.innerHTML=`${pic('dice')} Reroll (${c.rolls||0}) <kbd>R</kbd>`;again.disabled=!(c.rolls>0);leave.innerHTML=`${pic('logs')} Skip for ${skipGift(c)} wood <kbd>X</kbd>`;
    const have=Object.keys(POWERS).filter(k=>units(c,k)>0);own.hidden=!have.length;own.innerHTML='Your skills '+have.map(k=>`<span class="own" title="${k==='axe'?AXE_NAMES[axeStep(units(c,k))]:POWERS[k].label}">${pic(POWERS[k].icon)}<b>${units(c,k)}</b></span>`).join('');
    const best=Math.max(...h.cards.map(q=>q.r));sound(best>2?'chime':'equip',best>2?.6+best*.1:.45);
  }
  // a blow or key press still under way when they come up is not yet his answer
  function send(token){if(!hand||sent||performance.now()-since<300)return;sent=true;if(!act(token,hand))sent=false;}
  const pick=i=>{if(cards[i])send('card'+i);};
  again.onclick=()=>send('reroll');leave.onclick=()=>send('skip');
  return {
    get open(){return !!hand;},get id(){return id;},show,
    hide(){hand=null;cards=[];box.hidden=true;row.replaceChildren();},
    key(k,n){if(n)pick(n-1);else if(k==='r'){if(!again.disabled)send('reroll');}else if(k==='x')send('skip');},
  };
}
