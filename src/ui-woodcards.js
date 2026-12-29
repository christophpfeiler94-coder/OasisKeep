// The cards of the woodcutter in the player's hands (rules: woodluck.js): a new level or a treasure palm lays up to three before him.
// Their rarity spins like a raffle and stops, one card after the other; then he takes one, asks for others or leaves them for wood.
import { pic } from './wood-icons.js';
import { POWERS, RARITY, cardText, skipGift, units } from './woodluck.js';

const $=id=>document.getElementById(id);
/** act(token): sends card0, card1, card2, reroll or skip; answers whether it was accepted. sound(name, volume) */
export function woodCards({act,sound}){
  const box=$('cutterCards'),kind=$('cardsKind'),title=$('cardsTitle'),row=$('cardsRow'),again=$('cardsRoll'),leave=$('cardsSkip'),own=$('cardsOwn'),bold=text=>text.replace(/\d+%?/g,'<s>$&</s>'),still=matchMedia('(prefers-reduced-motion:reduce)');
  let hand=null,id=0,cards=[],spin=0,sent=false; // spin: seconds since they were laid down; sent: his answer is on its way
  const stopAt=i=>.65+i*.4;
  function face(card,r,landed){const f=card.el;f.dataset.rarity=RARITY[r].key;card.tag.textContent=RARITY[r].label;f.classList.toggle('spin',!landed);}
  function land(card){card.done=true;face(card,card.r,true);card.el.classList.add('land');sound(card.r>2?'chime':'equip',card.r>2?.6+card.r*.1:.4);}
  function show(h,c){
    hand=h;id=h.id;spin=0;sent=false;box.hidden=false;box.dataset.from=h.from;kind.textContent=h.from==='palm'?'Treasure palm':`Level ${h.level}`;title.textContent=h.from==='palm'?'Treasure!':'Level up!';
    cards=h.cards.map((q,i)=>{
      const t=cardText(c,q),b=document.createElement('button');b.type='button';b.className='wcard';
      b.innerHTML=`<span class="gleam"></span><span class="edge"><u></u><u></u><u></u><u></u></span><span class="face">${pic(t.icon)}</span><em></em><b>${t.label}</b><i${t.was?'':' class="new"'}>${t.was?`Rank ${t.was} to ${t.to} of ${t.most}`:t.kind==='New'?'New skill':t.kind}</i><hr><p>${bold(t.hand)}</p><span class="foot"><span>${t.all?bold(t.all):'For you alone'}</span></span><kbd>${i+1}</kbd>`;
      b.onclick=()=>pick(i);const card={el:b,tag:b.querySelector('em'),r:q.r,done:false,turn:0,at:(q.r+i+2)%RARITY.length};face(card,card.at,false);return card;
    });
    row.replaceChildren(...cards.map(q=>q.el));again.innerHTML=`${pic('dice')} Reroll (${c.rolls||0}) <kbd>R</kbd>`;again.disabled=!(c.rolls>0);leave.innerHTML=`${pic('logs')} Skip for ${skipGift(c)} wood <kbd>X</kbd>`;
    const have=Object.keys(POWERS).filter(k=>units(c,k)>0);own.hidden=!have.length;own.innerHTML='Your skills '+have.map(k=>`<span class="own" title="${POWERS[k].label}">${pic(POWERS[k].icon)}<b>${units(c,k)}</b></span>`).join('');
    sound('whoosh',.35);if(still.matches)settle();
  }
  function settle(){for(const q of cards)if(!q.done)land(q);}
  const ready=()=>cards.every(q=>q.done);
  function send(token){if(!hand||sent)return;if(!ready()){settle();return;}sent=true;if(!act(token,hand))sent=false;} // the first press only stops the wheel
  const pick=i=>{if(cards[i])send('card'+i);};
  again.onclick=()=>send('reroll');leave.onclick=()=>send('skip');
  return {
    get open(){return !!hand;},get id(){return id;},get ready(){return ready();},show,
    hide(){hand=null;cards=[];box.hidden=true;row.replaceChildren();},
    frame(dt){
      if(!hand)return;spin+=dt;
      cards.forEach((q,i)=>{if(q.done)return;if(spin>=stopAt(i)){land(q);return;}q.turn-=dt;if(q.turn<=0){q.turn=.05+.11*(spin/stopAt(i))**2;q.at=(q.at+1)%RARITY.length;face(q,q.at,false);if(i===cards.findIndex(o=>!o.done))sound('click',.16);}});
    },
    key(k,n){if(n)pick(n-1);else if(k==='r'){if(!again.disabled)send('reroll');}else if(k==='x')send('skip');},
  };
}
