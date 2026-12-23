// Original vector miniatures. The masonry and mosaic colours follow the
// in-game kit, including its aqueduct voussoirs and four cistern windcatchers.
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
function pillar(x,y,scale=1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M-11 0v-38l12 4v39Z" fill="url(#sand)"/><path d="M1 5v-39l10-6v40Z" fill="url(#shade)"/>
    <path d="M-8 -30v22l6 2v-22zM4-9v-21l4-3v22" fill="#613322"/>
    <path d="M-13-37v-6l14 5v7Z" fill="url(#aqua)"/><path d="M1-31v-7l12-6v7Z" fill="url(#night)"/>
    <path d="M-13-43l14-6 12 5-12 6Z" fill="#ffe5aa"/>
    <path d="M-12 -4v-5l13 5v5Z" fill="#ffdb97"/><path d="M1 1v-5l11-6v6Z" fill="#945127"/>
  </g>`;
}
const townhouse=`<path d="M4 94l73-41 79 32-76 54Z" fill="#63351d" opacity=".35" stroke="none"/>`;
const frontage=`<g transform="matrix(1 .52 0 1 11 76)">
  <rect width="70" height="35" rx="1" fill="url(#clay)"/>
  <rect width="70" height="7" fill="url(#night)"/>
  ${sequence(7,i=>`<path d="M${i*10+5} 1l4 2.5L${i*10+5} 6l-4-2.5Z" stroke="none" fill="${i%2?'#62d2c3':'#f9d39b'}"/>`)}
  ${sequence(5,i=>`<g transform="translate(${5+i*13} 12)"><path d="M0 19V5L4 0l5 4v15Z" fill="#703920"/><path d="M3 19V7l3-3 3 2v13" fill="url(#clay)"/><path d="M5 5l2 3-2 2-2-2Z" fill="#299c9d" stroke="none"/></g>`)}
  <path d="M0 9h70M0 31h70" stroke="#ffedbb" fill="none"/></g>`;
const cistern=icon(`${townhouse}${pillar(80,60,.85)}
  <path d="M8 77L80 37l72 37v38l-71 38-73-37Z" fill="url(#shade)"/>
  <path d="M8 77L80 37l72 37-71 40Z" fill="url(#sand)"/>
  <path d="M23 77L80 46l57 28-56 31Z" fill="url(#aqua)" stroke="#834120" stroke-width="3"/>
  <path d="M30 79l51-27 49 25M49 85l45-24M72 96l44-23" stroke="#a8f4da" opacity=".7" fill="none"/>
  ${frontage}<g transform="translate(162) scale(-1 1)">${frontage}</g>
  <path d="M81 113l71-39v37l-71 38Z" stroke="none" fill="#542721" opacity=".35"/>
  <g fill="url(#gold)"><ellipse cx="80" cy="82" rx="12" ry="5"/><path d="M75 82V62H85V82Q80 86 75 82"/><ellipse cx="80" cy="63" rx="16" ry="7"/><path d="M76 63l4-13 5 13Z"/></g>
  <path d="M66 64q-12-5-17 11m46-11q12-4 16 11m-35-7q-8 3-9 19m19-20q9 2 11 18" fill="none" stroke="#cffff5" stroke-width="3"/>
  ${pillar(16,111,.93)}${pillar(145,110,.93)}${pillar(81,145,1.14)}`);
function arch(x) {
  const stone=(r,i)=>[x+25-r*Math.cos(i*Math.PI/9),62-r*Math.sin(i*Math.PI/9)].map(Math.round).join(' ');
  return `<path d="M${x} 80V29h50v51h-8V62a17 20 0 1 0-34 0v18Z" fill="url(#sand)"/>
    ${sequence(9,i=>`<path d="M${stone(23,i)}L${stone(23,i+1)} ${stone(i===4?15:18,i+1)} ${stone(i===4?15:18,i)}Z" fill="${i===4?'url(#night)':i%2?'#c27936':'#ffe6b5'}"/>`)}
    <path d="M${x+25} 41l3 5-3 3-3-3Z" fill="#fcb838"/>`;
}
const aqueduct=icon(`<path d="M3 103l117-47 38 14-118 72Z" fill="#763c1b" opacity=".3" stroke="none"/>
  <g transform="matrix(.78 .34 0 1 9 2)">${arch(0)}${arch(50)}${arch(100)}</g>
  <g transform="matrix(.78 .34 0 1 28 -6)">
    ${arch(0)}${arch(50)}${arch(100)}
    <path d="M0 32h150v7H0Z" fill="url(#night)"/>
    <path d="M0 32h150v-6H0Z" fill="#ffe7ad"/>
    ${sequence(4,i=>`<g transform="translate(${50*i} 32)"><path d="M-6 4H5v55H-6Z" fill="url(#clay)"/>
      <path d="M-6 4l-20 14v56l20-15Z" fill="url(#shade)"/>
      ${sequence(6,k=>`<path d="M-25 ${24+8*k}l20-14H5" fill="none" stroke="#703d22" opacity=".65"/>`)}
      <path d="M-9 1H8v6H-9ZM-8 54H7v6H-8Z" fill="#fed192"/>
      <path d="M-6 10l5 5 5-5-5-4Z" fill="url(#aqua)"/></g>`)}
    <path d="M-8 27l-21 14h165l22-14Z" fill="#efb566"/>
    <path d="M-6 29l-15 9h152l14-9Z" fill="url(#aqua)"/>
    <path d="M0 33h34m6 0h38m27 0h18" stroke="#e5ffff" stroke-width="2"/>
    <path d="M-28 41h164v7H-28Z" fill="url(#night)"/>
    <path d="M-28 41h164" stroke="#fff0bc" stroke-width="3"/>
    <path d="M136 41l22-14v6l-22 15Z" fill="#965a32"/>
  </g>`);
const grasses=(x,y)=>`<g transform="translate(${x} ${y})" fill="url(#green)" stroke-width=".7">
  <path d="M0 0Q-5-13-14-14Q-2-16 0-6Q1-20 8-24L4-6Q6-13 17-11L5 0Z"/></g>`;
const road=icon(`<path d="M3 102L106 21l51 32-86 85Z" fill="#ae6b35"/><path d="M3 102l68 36 86-85v9l-85 86-69-37Z" fill="url(#shade)"/>
  ${sequence(8,j=>sequence(5,i=>{
    const point=(u,v)=>[3+13.6*u+(103-3.4*u)*v/8,102+7.2*u-(81+.8*u)*v/8].map(n=>n.toFixed(1)).join(' ');
    const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
    const color=i===0||i===4?'url(#sand)':['#dba672','#c78e59','#e1b273','#bf8159'][(i*3+j*i+j*j)%4];
    return `<path d="M${a}L${b} ${c} ${d}Z" fill="${color}"/><path d="M${a}L${d} ${c}" stroke="#fff2b6" stroke-width="1.4" fill="none"/>`;
  }))}
  ${pillar(42,80,.72)}${grasses(26,86)}${grasses(122,99)}${grasses(80,47)}${grasses(140,90)}`);
export const INFRASTRUCTURE={road,aqueduct,reservoir:cistern};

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
export const STUDIES={rotation,hydraulics,drill,wagons};

// Orthographic game models rendered by tools/render-civic.mjs.
for(const type of ['mausoleum','sultanhan','ulughbeg']){
  INFRASTRUCTURE[type]=new URL('./architecture/'+type+'.webp',import.meta.url).href;
}
