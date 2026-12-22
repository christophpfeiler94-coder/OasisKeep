// A chart is a finite grid of terrain symbols and up to four keep corners.
// No URLs, markup, executable rules or per-tile objects cross this boundary.
import { MAP_W as W, MAP_H as H, TERRAIN as T } from './defs.js';
import { RISE } from './dunes.js';

export const ORE=5, TOOLS=['Sand','Soil','Water','Stone','Palms','Iron','Raise','Lower','Level'];
export const CHART_BYTES=48*1024;
const CELLS=W*H, symbols='.fwrpiABCDEFGHIJKLMNO';
const index=(x,y)=>y*W+x;
const inside=(x,y)=>x>=0 && y>=0 && x<W && y<H;
const open=k=>k!==T.WATER && k!==T.ROCK && k!==ORE;
export const mapName=s=>typeof s==='string' && /^[\p{L}\p{M}\p{N} .’'()-]{1,42}$/u.test(s.trim())?s.trim():'';
export const integerSeed=v=>Number.isSafeInteger(v) && v>=0 && v<=0xffffffff;
export function blankChart(name='New valley',seed=1,slots=[[28,96],[96,28]]) {
  return {name,seed,slots:slots.map(([x,y])=>[x,y]),tiles:new Uint8Array(CELLS),rise:new Uint8Array(CELLS)};
}
export function chartOf(s,name,seed) {
  const d=blankChart(name,seed,s.lords.map(l=>[l.x,l.y]));
  d.tiles.set(s.map.terrain);
  if(s.map.rise)d.rise.set(s.map.rise);
  for(let i=0;i<CELLS;i++) if(s.map.ore[i])d.tiles[i]=ORE;
  return d;
}
// Opening a battlefield in the workshop: its dunes become raised sand there, to repaint, lower or level.
export function traceDunes(d,map){
  if(map.dune)for(let i=0;i<CELLS;i++){
    const h=map.dune.h[i]/64;
    if(h<.2||d.tiles[i]!==T.SAND||protectedSite(d,i%W,Math.floor(i/W)))continue;
    let r=1;while(r<15&&RISE[r]<h)r++;
    d.rise[i]=Math.max(d.rise[i],r);
  }
  return d;
}
export function copyChart(d){
  const copy=blankChart(d.name,d.seed,d.slots);
  copy.tiles.set(d.tiles);copy.rise.set(d.rise);
  return copy;
}
export function installChart(d,map) {
  for(let i=0;i<CELLS;i++) {
    const k=d.tiles[i];
    map.terrain[i]=k===ORE?T.ROCK:k;
    map.ore[i]=+(k===ORE);map.trees[i]=k===T.PALM?24:0;
  }
  if(d.rise.some(Boolean))map.rise=d.rise.slice();
}
export function slotProblem(slots) {
  if(!Array.isArray(slots) || slots.length<2 || slots.length>4)return 'Choose two to four keeps.';
  for(let i=0;i<slots.length;i++){
    const p=slots[i];
    if(!Array.isArray(p) || p.length!==2 || !p.every(Number.isInteger))return 'Invalid keep coordinates.';
    const [x,y]=p;
    if(x<8 || y<7 || x>W-11 || y>H-11)return 'Keep '+(i+1)+' needs more room at the edge.';
    for(let j=0;j<i;j++){
      const [a,b]=slots[j];
      if(Math.max(Math.abs(x-a),Math.abs(y-b))<19)return 'Keeps '+(j+1)+' and '+(i+1)+' are too close.';
    }
  }
  return '';
}
export const protectedSite=(d,x,y)=>d.slots.some(([a,b])=>x>=a-7 && y>=b-6 && x<=a+9 && y<=b+9);
export function moveKeep(d,i,x,y) {
  if(!Number.isInteger(i) || i<0 || i>d.slots.length)return 'Unknown keep.';
  const slots=d.slots.slice();slots[i]=[x,y];
  const issue=slotProblem(slots);if(issue)return issue;
  d.slots=slots;
  for(let b=y-6;b<=y+9;b++)for(let a=x-7;a<=x+9;a++) {
    const n=index(a,b);if(d.tiles[n]!==T.FERTILE)d.tiles[n]=T.SAND;
    d.rise[n]=0;
  }
  return '';
}
// Apply the strongest sample at each point, not just the first (usually
// the outer edge). A fast diagonal drag and a slow one leave the same ridge.
export function brush(d,tool,cx,cy,radius,seen=new Map()) {
  if(!Number.isInteger(tool)||!TOOLS[tool]||!Number.isInteger(radius)||radius<0||radius>16)return;
  for(let y=cy-radius;y<=cy+radius;y++)for(let x=cx-radius;x<=cx+radius;x++){
    const dist=(x-cx)*(x-cx)+(y-cy)*(y-cy);
    if(!inside(x,y) || dist>radius*radius+.25)continue;
    const i=index(x,y);
    const safe=protectedSite(d,x,y);
    if(safe && tool>1)continue;
    if(tool<=ORE){d.tiles[i]=tool;d.rise[i]=0;continue;}
    if(d.tiles[i]!==T.SAND)continue;
    const weight=radius<2?3:Math.max(1,Math.round(4-3*dist/(radius*radius)));
    const increment=weight-(seen.get(i)||0);
    if(increment<=0)continue;
    seen.set(i,weight);
    d.rise[i]=tool===8?0:Math.min(15,Math.max(0,d.rise[i]+(tool===6?increment:-increment)));
  }
}
function routes(d){
  const q=new Uint16Array(CELLS),reached=new Uint8Array(CELLS);
  let length=0;
  const visit=i=>{if(!reached[i] && open(d.tiles[i])){reached[i]=1;q[length++]=i;}};
  const fire=([x,y])=>index(x+1,y+5);
  visit(fire(d.slots[0]));
  for(let k=0;k<length;k++){
    const i=q[k],x=i%W;
    if(i>=W)visit(i-W);
    if(i<CELLS-W)visit(i+W);
    if(x)visit(i-1);
    if(x<W-1)visit(i+1);
  }
  return d.slots.map(slot=>!!reached[fire(slot)]);
}
export function survey(d) {
  const errors=[],warnings=[];
  const fail=text=>({errors:[text],warnings});
  const issue=slotProblem(d.slots);if(issue)return fail(issue);
  if(!mapName(d.name))errors.push('Use 1–42 letters, spaces, digits or simple punctuation for the name.');
  if(!integerSeed(d.seed))errors.push('Enter a seed between 0 and 4294967295.');
  for(let i=0;i<d.slots.length;i++){
    const [x,y]=d.slots[i];
    for(let b=y-6;b<=y+9;b++)for(let a=x-7;a<=x+9;a++) {
      const n=index(a,b);
      if(d.tiles[n]>1 || d.rise[n])return fail('Keep '+(i+1)+' needs a clear foundation.');
    }
    const count=[0,0,0,0,0,0];
    for(let b=Math.max(0,y-18);b<=Math.min(H-1,y+18);b++)
      for(let a=Math.max(0,x-18);a<=Math.min(W-1,x+18);a++)count[d.tiles[index(a,b)]]++;
    const scarce=['','soil','water','stone','palms','iron'].filter((label,k)=>label && count[k]<[0,16,2,4,6,4][k]);
    if(scarce.length)warnings.push('Keep '+(i+1)+' lacks nearby '+scarce.join(', ')+'.');
  }
  routes(d).forEach((connected,i)=>{
    if(!connected)errors.push('Keep '+(i+1)+' is cut off. Paint an open land route to keep 1.');
  });
  return {errors,warnings};
}
export function encodeChart(d) {
  const rows=[];
  for(let y=0;y<H;y++){
    let row='';
    for(let x=0;x<W;x++){
      const i=index(x,y);row+=symbols[d.rise[i]?ORE+d.rise[i]:d.tiles[i]];
    }
    rows.push(row);
  }
  return {format:'oasiskeep.map',version:1,name:d.name.trim(),seed:d.seed,slots:d.slots.map(p=>p.slice()),rows};
}
export function decodeChart(file){
  if(typeof file==='string'){
    if(file.length>CHART_BYTES)throw Error('Map exceeds the 48 KB limit.');
    try{file=JSON.parse(file);}catch{throw Error('Choose a valid Oasis Keep map JSON file.');}
  }
  if(file?.format!=='oasiskeep.map'||file.version!==1)throw Error('Unsupported map format.');
  const issue=slotProblem(file.slots);if(issue)throw Error(issue);
  if(!Array.isArray(file.rows)||file.rows.length!==H)throw Error('Expected '+H+' map rows.');
  const d=blankChart(mapName(file.name),file.seed,file.slots);
  if(!integerSeed(file.seed))throw Error('Invalid map seed.');
  let i=0;
  for(const row of file.rows){
    if(typeof row!=='string'||row.length!==W)throw Error('Invalid row width.');
    for(let j=0;j<W;j++,i++){
      const t=symbols.indexOf(row[j]);
      if(t<0)throw Error('Unknown tile at '+j+', '+Math.floor(i/W)+'.');
      if(t>ORE)d.rise[i]=t-ORE;else d.tiles[i]=t;
    }
  }
  const {errors}=survey(d);if(errors.length)throw Error(errors[0]);
  return d;
}
