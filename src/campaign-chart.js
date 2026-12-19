// Two manuscript charts. The artwork is independent of the playable maps.
// The route, stars and selectable seals share each battle's coordinates.
import { CAMPAIGN, ROMAN, progress, unlocked, maxStars } from './campaign.js';

// ---------- the Persia campaign's map: Mesopotamia to Khorasan as an old chart ----------
// 0–100 both ways: x from 36°E to 66°E, y from 42°N down to 24°N (stretched north–south, as old charts often were)
const GULF = 'M41.7 66.7 C45 69 47 71 49.3 72.2 S55 75.5 60 79 S65 82.5 67.7 83.3 S71 88 72.7 90 S82 93.5 100 95 V100 H58 C59 98.5 61 95 63 92 S66 87.5 67.7 86.7 C65.5 88 62 89.5 58 90 S52.5 92.2 50.7 91.7 S48.5 88 47.6 85.6 S45 80 43.4 76.5 S41 72.5 40 70.6 Z';
const CASPIAN = 'M43 0 H53 C54.5 1.5 56 3 57 5.5 S59.6 9.5 60 11.5 S61.4 16 61 18 S60 22.5 59 24 S57.4 27 56 27.8 S52 28.8 50 28.6 S47 27.8 46 27 S44 24 44 22 S45.2 16 45 14 S43.4 9.5 43.5 7 S43 2 43 0 Z';
const EUPHRATES = 'M8.3 0 C8 8 8.3 14 8.3 19.4 S9 27 10 30.6 S13 36 15 38.9 S19 42.5 21.7 44.4 S26 50 28 52.8 S31.5 58 33.3 61 S36 61.3 38 61';
const TIGRIS = 'M17 0 C18 8 19 18 20 25 S22.5 29.5 23.7 31.7 S24.8 36 25.3 38.9 S27 45 28 48.3 S30.5 52 32.3 54.4 S36 59 38 61';
const SHATT = 'M38 61 L41.7 66.7';
const KARUN = 'M50 46 C47 52 45 56 43.5 60 S42 64 41.7 66.7';
const ZAGROS = [[24, 22], [28, 26], [31.5, 30], [35, 34.5], [41, 44], [44, 48.5], [47, 53], [50, 57.5], [56, 64], [59, 68], [62, 64], [66, 76], [70, 79.5]];
const ALBORZ = [[42, 33], [46, 32.4], [50, 32.4], [54, 32], [58, 31.5], [62, 30.6], [66, 29.8], [70, 28.6]];
const HINDUKUSH = [[86, 22], [90, 24], [94, 26], [95, 29]];
const CITIES = [ // [x, y, name, which side the label goes (0: centred), how far below]
  [41, 54.4, 'Susa', -1, 0], [76, 32.2, 'Nishapur', -1, 0], [86, 24.4, 'Merv', -1, 0], [87.3, 42.8, 'Herat', 0, 3.4],
];

// Captions are placed on a clear side of the road. They use the same local
// coordinates as the seals so distances survive resizing and browser zoom.
const CAPTIONS={
  m1:[26,93],m2:[19,71],m3:[34,59],m4:[78,47],
  m5:[78,35],m6:[31,32],m7:[72,6.8],
  p1:[65,78.6],p2:[15,59.7],p3:[31,31.9],p4:[38,74],p5:[17,42.3],
  p6:[19,9.3],p7:[82,17.2],p8:[56,57.8]
};
const unit=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const group=(x,y,k,body)=>`<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
function ink(){
  return `<defs>
    <radialGradient id="campParch" cx=".49" cy=".45" r=".7">
      <stop stop-color="#f9e6ba"/><stop offset=".7" stop-color="#e7c68a"/><stop offset="1" stop-color="#b78446"/>
    </radialGradient>
    <linearGradient id="campGold" x2="0" y2="1">
      <stop stop-color="#fff5c3"/><stop offset=".28" stop-color="#e3b45e"/>
      <stop offset=".54" stop-color="#f8db82"/><stop offset="1" stop-color="#966124"/>
    </linearGradient>
    <linearGradient id="campLake" x2=".2" y2="1">
      <stop stop-color="#519593"/><stop offset="1" stop-color="#9fc6b2"/>
    </linearGradient>
    <pattern id="campWaves" width="3" height="1.25" patternUnits="userSpaceOnUse">
      <path d="M0 .8q.75 -.63 1.5 0t1.5 0" fill="none" stroke="#1b5b69" stroke-opacity=".48" stroke-width=".13"/>
    </pattern>
    <g id="campPalm" stroke-linecap="round">
      <path d="M-.5 0 Q.14 -1.35 0 -3" fill="none" stroke="#764416" stroke-width=".38"/>
      <path d="M-1.6 0 Q0 -.55 1 0 M-.8 -.05l-.5 -.65" fill="none" stroke="#644413" stroke-width=".18"/>
      <path d="M0 -3 Q-1 -5 -2 -3.4 Q-1.2 -3.8 0 -2.94 Q-2.3 -3.37 -2.25 -1.9 Q-1.8 -2.7 0 -2.82
        Q-1.25 -2.4 -1 -1.43 Q-.36 -2.59 0 -2.67 Q1.6 -2.61 2 -1.8 Q2 -3 0 -3 Q1.46 -3.72 2 -3.3 Q1.31 -4.5 .18 -3.25 Q.6 -4.53 -.02 -4.75 Q-.46 -4.3 0 -3Z"
        fill="#346349" stroke="#244734" stroke-width=".086"/>
      <path d="M.12 -2.7l.64 .37 .26 .7" fill="none" stroke="#8c4417" stroke-width=".26"/>
    </g>
    <g id="campPeak" stroke="#7b4a2c" stroke-width=".13" stroke-linejoin="round">
      <path d="M-3.8 .5 Q-2 -.8 -1.5 -1.75 L-.14 -3.63 .32 -3.02 1 -2.84 1.7 -1.32 3.4 .3 Q1.12 -.04 .25 .34 L-1 .08Z" fill="#c9995d"/>
      <path d="M-3 .2 L-.13 -3.59 -.21 -2.1 1 .18 -.1 -.36 -1.1 .12 -1 -.75Z" fill="#f3d9a3" stroke="none"/>
      <path d="M-2.7 .12 L-1.34 -1.23 M1.8 -.42 L.54 -2.06 M2.32 -.22 L1.51 -1.17 M1.02 -.78 L.04 -2.65 M-.1 -.58 L-.75 -1.05" fill="none"/>
    </g>
    <g id="campDunes" fill="none" stroke="#a07948" stroke-linecap="round" stroke-width=".16">
      <path d="M-6 .1 Q-3 -.14 -1 -1.3 Q1 -.06 5 -.12 M-3 .34q3 -1.1 6 0 M-1 -1.3 l.55 .41 -1 .11 M1.5 -1 Q3 -2 5 -1 M3 -1.2q.4 .33 2 .55"/>
    </g>
    <path id="campStar" d="M0 -1 .28 -.34 .94 -.3 .44 .16 .59 .81 0 .44 -.59 .81 -.44 .16 -.94 -.3 -.28 -.34Z"/>
  </defs>`;
}
const glyph=(id,x,y,s=1)=>group(x,y,s,`<use href="#camp${id}"/>`);
const decoration=(id,spots)=>spots.map(([x,y,s])=>glyph(id,x,y,s)).join('');
function fortress(x,y,r,colour){
  const tower=`<path fill="#f7d79d" d="M-1.18 0v-4h-.25v-1.2h.56v.53h.58v-.53h.59v.53h.58v-.53h.56v1.2h-.26v4Z"/>
    <path fill="#b69562" d="M.53 -.1v-3.84h.5V-.1Z" stroke="none"/>
    <path d="M-1.22 -4h2.44M-.88 -.67h1m.02 -2.59v1.06M-.96 -1.49h.54" fill="none"/>`;
  return group(x,y,r,`<g stroke="#542f1d" stroke-width=".17" stroke-linejoin="round">
    <path d="M-5 .3 Q-2.5 -.53 0 0 Q4.8 -.38 5.2 .4 L.42 .9Z" fill="#9e7034" stroke="none"/>
    <path d="M0 -6.19v-5.86 M-.27 -11.53l.27 -.82 .27 .82Z" fill="url(#campGold)"/>
    <path d="M.09 -11.53c1 -1.2 2.45 1.11 4.33 .05l-.94 1.1 .58 .86C2.53 -8.73 1 -10.51 .09 -9.61Z" fill="${colour}"/>
    <path d="M-2.5 -.16v-5.56h5V-.16" fill="#eac388"/>
    <path d="M-2.45 -5.57Q-3 -6.97 -1 -7.96L0 -8.64 1 -7.96Q3 -6.97 2.45 -5.57Z" fill="${colour}"/>
    <path d="M-2.32 -5.97Q-2.36 -7.18 -.18 -8.33M-1.22 -5.9Q-1.22 -7.32 0 -8.4" stroke="#ffedb388" fill="none"/>
    <path d="M-2.6 -5.72h5.2v.6h-5.2Z" fill="url(#campGold)"/>
    <path d="M-1.37 -.01v-2.94Q-1.36 -3.89 0 -4.34Q1.36 -3.89 1.37 -2.94V0Z" fill="${colour}"/>
    <path d="M-.82 0v-2.39Q-.8 -3 0 -3.38Q.84 -3 .82 -2.39V0Z" fill="#42241a"/>
    ${group(-3.24,0,1,tower)}${group(3.24,0,1,tower)}
  </g>`);
}
function water(d){
  return `<path d="${d}" fill="url(#campLake)" stroke="#48685e" stroke-width=".24"/><path d="${d}" fill="url(#campWaves)"/>`;
}
function pool(x,y,r){
  const edge='M-6 0Q-5.12 -1.7 -3 -1.7 Q-2 -3 2 -2.65 Q4 -2.6 5 -1 Q7 1.6 4 2.1 Q2.32 3 0 2.9 Q-2.28 2.3 -2.7 2.43Q-6.97 1.6 -6 0Z';
  return group(x,y,r,`<path d="${edge}" fill="#818f4b" stroke="#97a95d" stroke-width="1" opacity=".54" transform="scale(1.3 1.6)"/>
    ${water(edge)}
    ${decoration('Palm',[[-6.3,-1.12,.9],[-4,-1.8,.66],[3,-2,.95],[5.3,-.74,.56],[6.71,.9,.8],[-4.2,3.54,.48]])}`);
}
function compass(x,y){
  return group(x,y,1,`<circle r="5.9" fill="#e1c38a" stroke="#674522" stroke-width=".2"/>
    <circle r="5.33" fill="none" stroke="#6b411f" stroke-width=".3" stroke-dasharray=".11 .45"/>
    ${unit(8,i=>`<g transform="rotate(${i*45}) scale(${i%2?.61:1})" stroke="#422b18" stroke-width=".12">
      <path d="M0 -7L1.52 0L0 1.65Z" fill="#305756"/><path d="M0 -7L-1.52 0L0 1.65Z" fill="#fbecb2"/></g>`)}
    <circle r="1.03" fill="url(#campGold)" stroke="#623f21" stroke-width=".24"/>
    <text class="lbl" y="-7.6">N</text>`);
}
function desert(){
  const dunes=[[9,22,.95],[54,8],[42,14,.63],[52,17],[83,24],[26,37,1.3],[6,49,.7],[42,49],[29,52,.71],
    [92,65],[68,70],[61,83],[71,92,1.5],[84,79],[6,73,.8],[50,88,.8],[16,8],[5,68,.65],[9,27,.56]];
  const mountain=[[9,8,.74],[12,11],[6,13,.83],[14,14],[10,17,1.32],[49,8],[52,9,.71],
    [8,55],[11,58],[7,60,1.26],[14,61,.64],[5,64,.77],[94,39],[90,41,.79],[94,43],
    [45,82],[39,84,.75],[43,86,1.18],[39,87],[45,89,.63],[49,92],[51,95,.77],[54,94,.6]];
  return `${decoration('Dunes',dunes)}
    <path d="M70 53 Q82 59 74 75 T58 99M70.5 52 Q83 59 75 76 T59 99" stroke="#517b7c" fill="none" stroke-width=".2" stroke-dasharray="1 .36"/>
    <path d="M3 83 Q6 72 12 70L14 66 27 62 M4 84 Q6 73 13 71L15 67 27 63" stroke="#8c6438" fill="none" stroke-width=".29"/>
    ${decoration('Peak',mountain)}
    ${pool(26,12,1.02)}${pool(13,40,1.06)}${pool(54,22,.76)}${pool(46,45,1.13)}
    ${pool(78,56,1.06)}${pool(26,79,.73)}${pool(55,75,1.03)}${pool(89,75,.72)}
    ${fortress(10,92,1.12,'#1d5778')}${fortress(87,19,1.22,'#9b3422')}
    ${fortress(32,23,.66,'#783962')}${fortress(92,53,.69,'#2d6553')}
    ${fortress(81,72,.72,'#b77528')}
    ${compass(89,89)}`;
}

function persia(){
  const label=(x,y,text,cls='reg',size=2.2)=>`<text x="${x}" y="${y}" class="lbl ${cls}" style="font-size:${size}px">${text}</text>`;
  return `<path d="M8 22 C12 30 18 38 24 46 S32 57 37 62 L40 64 C36 60 30 54 26 49 S18 40 14 33 S9 26 8 22Z" fill="#78924b" opacity=".34"/>
    ${water(GULF)}${water(CASPIAN)}
    ${[EUPHRATES,TIGRIS,SHATT,KARUN].map(d=>`<path d="${d}" fill="none" stroke="#457577" stroke-width=".47"/>`).join('')}
    ${decoration('Dunes',[[8,75],[23,83],[32,89,1.2],[15,69,.65],[65,43],[85,65,.8],[90,69],[80,55],[76,12],[30,11,.7]])}
    ${decoration('Peak',[...ZAGROS,...ALBORZ,...HINDUKUSH].map(([x,y],i)=>[x,y,.61+(i%3)*.153]))}
    ${label(52,17,'Mare','sea',2.4)}${label(52,19.9,'Caspium','sea',2.4)}
    ${label(61,88.6,'Sinus Persicus','sea',2.5)}${label(17,67,'BABYLONIA')}
    ${label(72,49.5,'Dasht-e Kavir')}${label(81,61,'Dasht-e Lut')}${label(50,27,'MEDIA')}
    ${label(69,37.9,'KHORASAN')}${label(24,16,'Tigris','riv',2)}${label(85,10,'Hindu Kush')}
    ${CITIES.map(([x,y,n,side,dy])=>`<circle cx="${x}" cy="${y}" r=".53" fill="#5a3d1c"/>
      <text x="${x+side*1.3}" y="${y+.8+dy}" class="lbl" style="font-size:1.9px;text-anchor:${side>0?'start':side<0?'end':'middle'}">${n}</text>`).join('')}
    ${compass(11,89)}`;
}

function border(){
  return `<g stroke="#845727" stroke-width=".14" fill="none">
    <rect x="1.1" y="1.1" width="97.8" height="97.8"/><rect x="2.2" y="2.2" width="95.6" height="95.6"/>
    <rect x="1.64" y="1.64" width="96.72" height="96.72" stroke-dasharray=".4 .83" stroke-width=".4"/>
    ${unit(4,i=>`<g transform="rotate(${i*90} 50 50)"><path d="M.8 .8h8.3l-2 1.8H4.4V4.4H2.6v2.7L.8 9Z" fill="#416659"/>
      <path d="M1.3 1.3h6.4l-.91 .82H2.12v4.67l-.82 .91Z" fill="#ecce89" stroke="none"/>
      <path d="M4.6 4.6l.82 -1.55 .67 1.55 1.55 .66 -1.55 .68 -.67 1.56L4.6 5.94l-1.55 -.68Z" fill="#ab562c"/></g>`)}
    </g>`;
}
function route(missions,done){
  return missions.slice(1).map((m,i)=>{
    const a=missions[i],[ax,ay]=a.place,[x,y]=m.place;
    const [u,v]=m.via||[(ax+x)/2+(y-ay)*.16,(ay+y)/2-(x-ax)*.16];
    const d=`M${ax} ${ay} Q${u} ${v} ${x} ${y}`;
    return `<path d="${d}" class="road${done[a.id]?' won':''}"/>`;
  }).join('');
}
function seal(m,i,sel,score){
  const [x,y]=m.place,[tx,ty]=CAPTIONS[m.id];
  const st=score?'won':unlocked(m.id)?'open':'locked';
  const info=`Battle ${ROMAN[i]} · ${m.title}${m.year?', '+m.year:''} · ${st}${score?', '+score.stars+' stars':''}`;
  return `<g class="node ${st}${m.id===sel?' sel':''}" data-m="${m.id}" tabindex="0" role="button" aria-pressed="${m.id===sel}" aria-label="${info}">
    <title>${info}</title>
    ${group(x,y,1,`<circle r="5.9" fill="transparent"/><circle r="5.31" class="halo"/>
      <circle r="4.65" cy=".2" fill="#6c3c1f"/><circle r="4.57" fill="url(#campGold)" stroke="#785021" stroke-width=".16"/>
      <circle r="4.23" stroke="#5d3c21" stroke-width=".27" stroke-dasharray=".14 .45" fill="none"/>
      <circle r="3.89" class="disc"/><circle r="3.6" stroke="#ffe2a288" stroke-width=".095" fill="none"/>
      <text y="${score ? .49 : 1.05}" class="num">${ROMAN[i]}</text>
      ${score?unit(maxStars(m),k=>`<use href="#campStar" class="gem" fill="${k<score.stars?'#ffd780':'none'}" stroke="#ffe8a6" stroke-width=".16" transform="translate(${(k-1)*1.78} ${k===1?2.16:1.75}) scale(.78)"/>`):''}`)}
    <text x="${tx}" y="${ty}" class="cap">${m.title}</text>
    ${m.year?`<text x="${tx}" y="${ty+2.52}" class="cap yr">${m.year}</text>`:''}
  </g>`;
}
export function mapSVG(sel){
  const {done}=progress(),ms=CAMPAIGN.missions;
  return `<svg viewBox="0 0 100 100" class="chart" role="group" aria-label="${CAMPAIGN.title} battles">
    ${ink()}<g aria-hidden="true" pointer-events="none">
    <rect width="100" height="100" fill="url(#campParch)"/>
    ${CAMPAIGN.id==='persia'?persia():desert()}
    <image href="./assets/materials/parchment.webp" width="100" height="100" opacity=".17"/>
    ${route(ms,done)}${border()}</g>
    ${ms.map((m,i)=>seal(m,i,sel,done[m.id])).join('')}</svg>`;
}
