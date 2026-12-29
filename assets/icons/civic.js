// Original vector miniatures for the studies of the town.
const sequence=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const paint=(name,c1,c2,c3)=>`<linearGradient id="${name}" x2=".28" y2="1"><stop stop-color="#${c1}"/><stop offset=".46" stop-color="#${c2}"/><stop offset="1" stop-color="#${c3}"/></linearGradient>`;
const palette=[
  ['clay','f9e7bc','d69c5c','a85623'],['sand','fff1cd','e6b570','bc6c34'],
  ['shade','8a4826','ad6436','65331f'],['gold','fff6c1','eab43d','99421e'],
  ['aqua','9bfff2','1bafc1','065073'],['night','398a98','14416a','151f37'],
  ['green','f4ee78','78a63a','43561a'],['steel','ffffe3','a4c6ce','50546c'],
].map(a=>paint(...a)).join('');
function icon(art) {
  const shape=`<svg xmlns="http://www.w3.org/2000/svg" width="384" height="384" viewBox="0 0 160 160"><defs>${palette}</defs><g stroke-linejoin="round" stroke-linecap="round" stroke="#5b321e" stroke-width="1.25">${art}</g></svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(shape);
}
const dial=(art)=>icon(`<circle cx="80" cy="80" r="73" fill="url(#gold)" stroke-width="3"/><circle cx="80" cy="80" r="65" fill="url(#night)" stroke="#823e13" stroke-width="3"/>
  ${sequence(32,i=>`<path d="M80 10l2.4 3-2.4 2-2.4-2Z" fill="#fff1b1" stroke-width=".65" transform="rotate(${11.25*i} 80 80)"/>`)}
  <path d="M80 18l11 30 33-11-12 33 30 10-30 11 12 33-33-12-11 30-10-30-34 12 12-33-30-11 30-10-12-33 34 11Z" fill="#1e5973" stroke="#688794" opacity=".65"/>${art}`);
const hydraulics=dial(`<g transform="translate(80 77)">
 <circle r="44" stroke="#693911" fill="none" stroke-width="14"/>
 <circle r="44" stroke="url(#sand)" fill="none" stroke-width="9"/>
 ${sequence(12,i=>`<g transform="rotate(${30*i})"><path d="M-3 -44h6V0h-6Z" fill="url(#sand)"/><path d="M-10-55l19 2-4 12h-14Z" fill="url(#gold)"/></g>`)}
 <path d="M0-34Q-15-8-22 8a23 23 0 1 0 44 0Q15-9 0-34Z" fill="url(#aqua)" stroke="#fff4ba" stroke-width="4"/>
 <path d="M-13 9q-5 12 8 15" fill="none" stroke="#bcfafa" stroke-width="6"/>
 </g>
 ${sequence(2,i=>`<path d="M31 ${109+11*i}q11-6 24 0t25 0t25 0t24 0" fill="none" stroke="${i?'#62dfe6':'#b8f5e7'}" stroke-width="5"/>`)}`);
const grain=`<path d="M0 37V-30" stroke="#fddc86" stroke-width="4"/><path d="M0-46Q-14-31 0-24Q13-31 0-46Z" fill="url(#gold)"/>
  ${sequence(4,i=>`<path d="M0 ${-10+i*13}q-19-3-16-18Q0 ${-25+i*13} 0 ${-10+i*13}q20-3 16-18Q0 ${-25+i*13} 0 ${-10+i*13}Z" fill="url(#gold)"/>`)}`;
const rotation=dial(`<g transform="translate(80 82)">
 ${sequence(2,i=>`<g transform="rotate(${i*180})"><path d="M-52 -4a52 52 0 0 1 86-35l6-11 9 31-31-5 9-9A42 42 0 0 0-42 -4Z" fill="url(#green)" stroke="#f2d875" stroke-width="1"/></g>`)}
 ${grain}</g>`);
const drill=dial(`<g transform="translate(80 78)">
 ${[-40,40].map(a=>`<g transform="rotate(${a})"><path d="M-3-52h6V62h-6Z" fill="url(#clay)"/><path d="M0-77l-10 28 10 7 10-7Z" fill="url(#steel)" stroke-width="2"/><path d="M0-76v32" stroke="#fff2b5"/><path d="M-7-36H7v6H-7Z" fill="url(#gold)"/></g>`).join('')}
 <path d="M0-40l39 15v31q0 29-39 49Q-39 35-39 6v-31Z" fill="url(#gold)" stroke-width="3"/>
 <path d="M0-30l30 11V5Q30 27 0 45Q-30 27-30 5v-24Z" fill="url(#night)"/>
 <path d="M0-22l6 13 14-1-5 13 9 10-14 3-2 14-8-8-9 8-2-14-13-3 9-10-5-13 14 1Z" fill="url(#gold)"/>
 <circle cy="5" r="8" fill="url(#aqua)"/></g>`);
const wagons=dial(`<g transform="translate(80 84)">
 <path d="M-61-25l27 17" stroke="url(#clay)" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M-66-29l9 7" stroke="#f2d875" stroke-width="5" stroke-linecap="round"/>
 <path d="M-26-16q-5-25 7-28l-4-7h14l-4 7q13 4 8 28ZM8-16q-5-25 7-28l-4-7h14l-4 7q13 4 8 28Z" fill="#e8d6ab" stroke="#8a6434" stroke-width="2"/>
 <path d="M-9-16q-6-31 9-35l-5-8H11l-5 8Q21-47 15-16Z" fill="#f4e6c2" stroke="#8a6434" stroke-width="2"/>
 <path d="M-40-20H44l-6 27H-34Z" fill="url(#clay)" stroke="#5a3518" stroke-width="2"/><path d="M-41-22H46l-2 9H-39Z" fill="url(#night)" stroke="url(#gold)" stroke-width="2"/>
 <path d="M-33 6l-7 34" stroke="url(#clay)" stroke-width="6"/>
 ${sequence(8,i=>`<path d="M0 0V-25" transform="translate(7 14) rotate(${i*45})" stroke="url(#gold)" stroke-width="5"/>`)}
 <circle cx="7" cy="14" r="27" fill="none" stroke="#3a2a1c" stroke-width="8"/><circle cx="7" cy="14" r="25" fill="none" stroke="url(#gold)" stroke-width="5"/>
 <circle cx="7" cy="14" r="7" fill="url(#aqua)" stroke="url(#gold)" stroke-width="3"/></g>`);
const lore=dial(`<g transform="translate(80 80)">
 <path d="M-50-26q12-10 25-4t25 0t25-2t23 4V34q-12-8-24-3t-25 1t-25 1t-24 3Z" fill="url(#sand)" stroke-width="3"/>
 <path d="M-40 20q14-20 27-8t24-10t28-8" fill="none" stroke="#a85623" stroke-width="3" stroke-dasharray="6 5"/>
 <path d="M29-14l12 12m0-12l-12 12" stroke="#a02c18" stroke-width="5" fill="none"/>
 <g transform="rotate(38) translate(-4 -4)"><path d="M-4-46Q8-20 4 14h-8Z" fill="url(#steel)" stroke-width="2.4"/><path d="M-16 12h32v7h-32Z" fill="url(#gold)" stroke-width="2.4"/><path d="M-4 19h8v18h-8Z" fill="url(#clay)" stroke-width="2.4"/><circle cy="42" r="7" fill="url(#aqua)" stroke-width="2.4"/></g></g>`);
export const STUDIES={rotation,hydraulics,drill,wagons,lore};
