// Are the dunes fair? Every hand-made map, every campaign battle and many frontier seeds: how much building ground each
// keep keeps, whether anything valuable is buried, whether the lords still reach each other at the old pace, and that no
// rim of dunes grows along the border. node tools/check-dunes.mjs [seeds per map] (default 24). Exits 1 on a violation.
import { pathToFileURL } from 'node:url';
import { createGame, canPlace, findPath } from '../src/core.js';
import { MAPS } from '../src/maps.js';
import { CAMPAIGNS, createMissionGame, applyNames } from '../src/campaign.js';
import { MAP_W as W, MAP_H as H, TERRAIN } from '../src/defs.js';
import { duneBody, duneCost } from '../src/dunes.js';

const time=(s,path,gait)=>{ // what a walk takes on this map, in flat tiles
  let t=0,[x,y]=path.from,i=y*W+x;
  for(const [px,py] of path){const nx=px|0,ny=py|0,j=ny*W+nx,run=nx!==x&&ny!==y?1.414:1;
    t+=run*(s.map.dune?duneCost(s.map.dune,i,j,run,gait):1)*(s.map.terrain[j]===TERRAIN.PALM?1.3:1);x=nx;y=ny;i=j;}
  return t;
};
function walk(s,a,b,gait=0){
  const from=[a.x+1,a.y+5],p=findPath(s,...from,b.x+1,b.y+5,{owner:-1,gait});
  if(p){p.from=from;return time(s,p,gait);}
  return Infinity;
}
function sites(s,l,size,r){ // places for a size x size building within r tiles of the keep (stockpile stands for any 3x3, ...)
  let n=0;
  const free=(x,y)=>{const i=y*W+x,t=s.map.terrain[i];return x>=0&&y>=0&&x<W&&y<H&&!s.map.occ[i]&&t!==TERRAIN.WATER&&t!==TERRAIN.ROCK&&!duneBody(s.map,i);};
  for(let y=l.y+1-r;y<=l.y+1+r;y++)for(let x=l.x+1-r;x<=l.x+1+r;x++){
    let ok=true;for(let b=0;ok&&b<size;b++)for(let a=0;a<size;a++)if(!free(x+a,y+b)){ok=false;break;}
    n+=ok;
  }
  return n;
}
export function audit(label,after,before){
  const bad=[],d=after.map.dune,row={label,body:0,near12:1,near18:1,near24:1,plots24:1,spread:0,way:1,ram:1,rim:0};
  let rim=0,rimBody=0;
  for(let i=0;i<W*H;i++){
    const x=i%W,y=(i/W)|0,edge=Math.min(x,y,W-1-x,H-1-y)<10,body=duneBody(after.map,i);
    if(edge)rim++;
    if(body){row.body++;if(edge)rimBody++;}
    if(d.h[i]&&(after.map.terrain[i]!==TERRAIN.SAND||after.map.ore[i]))bad.push('sand over '+x+','+y);
    if(d.h[i]&&edge&&Math.min(x,y,W-1-x,H-1-y)<3)bad.push('dune at the border '+x+','+y);
  }
  row.rim=rimBody/rim/Math.max(.001,row.body/(W*H));row.body/=W*H;
  const share=[];
  for(const l of after.lords){
    for(const [k,size,r] of [['near12',1,12],['near18',1,18],['near24',1,24],['plots24',4,24]]){
      const q=sites(after,l,size,r)/Math.max(1,sites(before,l,size,r));
      row[k]=Math.min(row[k],q);
      if(k==='near24')share.push(q);
    }
    for(const o of after.lords)if(o.owner>l.owner){
      const plain=walk(before,l,o),now=walk(after,l,o),ram=walk(after,l,o,3);
      if(!Number.isFinite(plain))continue;
      row.way=Math.max(row.way,now/plain);row.ram=Math.max(row.ram,ram/plain);
    }
  }
  row.spread=Math.max(...share)-Math.min(...share);
  if(row.near12<1)bad.push('dune on the first building ground');
  if(row.near18<.97)bad.push('too little ground within 18');
  if(row.near24<.93)bad.push('too little ground within 24');
  if(row.plots24<.78)bad.push('too few 4x4 plots within 24');
  if(row.spread>.08)bad.push('uneven between the lords');
  if(row.way>1.01)bad.push('the way between two lords grew longer');
  if(row.ram>1.01)bad.push('engines have no bare way');
  if(rimBody>.15*rim)bad.push('a rim of dunes');
  if(row.body>.17)bad.push('too many dunes');
  return {row,bad};
}
export function* cases(seeds){
  for(const id of Object.keys(MAPS))for(let k=0;k<seeds;k++){
    const seed=1234+k*7919,opts={map:id,lords:id==='frontier'?2+k%3:MAPS[id].rivals+1};
    yield [id+' '+seed,createGame(seed,opts),createGame(seed,{...opts,dunes:false})];
  }
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const seeds=+process.argv[2]||24,all={};let wrong=0;
  const take=(key,label,a,b)=>{
    const {row,bad}=audit(label,a,b),g=all[key]||={battles:0,body:0,bodyMax:0,near12:1,near18:1,near24:1,plots24:1,spread:0,way:1,ram:1,rim:0};
    g.battles++;g.body+=row.body;g.bodyMax=Math.max(g.bodyMax,row.body);g.rim+=row.rim;
    for(const k of ['near12','near18','near24','plots24'])g[k]=Math.min(g[k],row[k]);
    for(const k of ['spread','way','ram'])g[k]=Math.max(g[k],row[k]);
    if(bad.length){wrong++;console.log('  !',label,[...new Set(bad)].slice(0,4).join('; '));}
  };
  for(const [label,a,b] of cases(seeds))take(label.split(' ')[0],label,a,b);
  for(const c of CAMPAIGNS)for(const m of c.missions){
    const a=createMissionGame(m,{replay:true,all:false}),b=createMissionGame(m,{replay:true,all:false,dunes:false});
    // the armies and castles a mission starts with must all have found their places
    const count=s=>[...s.buildings.values()].filter(q=>q.type!=='wall').length;
    if(count(a)<count(b)){wrong++;console.log('  !',m.id,'starts with',count(a),'of',count(b),'buildings');}
    take('campaigns',m.id,a,b);
  }
  applyNames(null);
  const pc=v=>(100*v).toFixed(1)+'%';
  console.table(Object.fromEntries(Object.entries(all).map(([k,g])=>[k,{battles:g.battles,'under dunes':pc(g.body/g.battles),most:pc(g.bodyMax),
    'ground r12':pc(g.near12),'r18':pc(g.near18),'r24':pc(g.near24),'4x4 plots r24':pc(g.plots24),'lords differ':pc(g.spread),
    'way between lords':g.way.toFixed(3),'for engines':g.ram.toFixed(3),'rim density':(g.rim/g.battles).toFixed(2)}])));
  console.log(wrong?wrong+' battles break a rule':'All fair.');
  process.exitCode=wrong?1:0;
}
