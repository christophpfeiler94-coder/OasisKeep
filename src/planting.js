// What grows and lies on the land, tile by tile: scrub in thickets where a root finds water, reeds in beds, stones that
// have come off the rock beside them. Read from the map and its land cover, so the same map always looks the same.
// Scenery only: the rules never see it, and a building on the tile takes it away.
import { MAP_W as W, MAP_H as H, TERRAIN } from './defs.js';
import { tileHash } from './core.js';
import { lumps, N, FINE, REACH } from './land-cover.js';

const {SAND,FERTILE,WATER,ROCK,PALM}=TERRAIN,TAU=6.283185;
export function reader(cover){                                 // the eight fields at a spot of the map, in tiles and 0..1
  const half=N*N*4,at=(x,y)=>Math.min(N-1,Math.max(0,Math.floor(y*FINE)))*N+Math.min(N-1,Math.max(0,Math.floor(x*FINE)));
  const far=k=>(x,y)=>(cover[at(x,y)*4+k]/255-.5)*REACH,part=k=>(x,y)=>cover[half+at(x,y)*4+k]/255;
  return {green:far(0),rock:far(1),iron:far(2),water:far(3),litter:part(0),gravel:part(1),trodden:part(2),rich:part(3)};
}
// -> [{i,kind,x,z,yaw,s,sy,sink}], i = the tile whose building takes it away
export function plantings(map,cover){
  const t=map.terrain,ore=map.ore,dune=map.dune?.h,F=reader(cover),out=[];
  const at=(x,y)=>x<0||y<0||x>=W||y>=H?-1:t[y*W+x];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x,k=t[i];let n=0;
    const h=j=>tileHash(x*7+j*131+3,y*11+j*57+5);              // as many independent throws as a tile needs
    const put=(kind,s,sy=s,{spread=.8,yaw=h(90+n)*TAU,sink=0}={})=>{
      out.push({i,kind,x:x+.5+(h(60+n)-.5)*spread,z:y+.5+(h(75+n)-.5)*spread,yaw,s,sy,sink});n++;};
    if(k===ROCK){
      if(ore?.[i]||map.marble?.[i])continue;
      // One bed of rock: its blocks lie along the same strike, great ones deep inside, broken ones round the rim.
      const deep=F.rock(x+.5,y+.5),strike=lumps(x/19,y/19,9)*TAU,big=h(1);
      const s=big<.16?.55+h(2)*.25:deep<.6?.78+big*.5:1.02+h(2)*.62;
      put('rock',s,s*(.68+h(3)*.62),{spread:.55,yaw:strike+(h(4)<.5?0:Math.PI)+(h(5)-.5)*.9,sink:.03+.06*s*h(6)});
      if(h(7)<(deep<1.3?.55:.18))put('scree',.7+h(8)*.5,.8+h(9)*.5,{spread:.9});
      continue;
    }
    if(k===WATER){
      let wet=0,land=0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const q=at(x+a,y+b);if(q===WATER)wet++;else if(q>=0)land++;}
      if(!land||!wet)continue;
      const bed=lumps(x/2.9,y/2.9,11),stones=lumps(x/2.3,y/2.3,12);
      if(bed>.52){for(let j=0;j<(bed>.66?2:1);j++)put(h(10+j)<.55?'sedge0':'sedge1',.7+h(14+j)*.58,(.7+h(14+j)*.58)*(.85+.3*h(18+j)),{spread:.86});}
      else if(stones>.6)for(let j=0;j<1+(h(22)<.4);j++){const s=(j?.42:.7)+h(23+j)*.6;put('bank'+Math.min(2,Math.floor(h(26+j)*3)),s,s*(.7+.45*h(29+j)),{spread:.6});}
      if(bed>.4&&bed<.6&&h(32)<.42)put('lotus',.78+.38*h(33),undefined,{spread:.4,sink:-.027});
      continue;
    }
    if(k!==SAND&&k!==FERTILE)continue;
    const cx=x+.5,cz=y+.5,wet=F.water(cx,cz);
    if(k===FERTILE||at(x+1,y)===WATER||at(x-1,y)===WATER||at(x,y+1)===WATER||at(x,y-1)===WATER){
      const thick=lumps(x/3.1,y/3.1,13)+Math.max(0,1.6+wet)*.12;
      if(wet>-1.35&&lumps(x/2.9,y/2.9,11)>.56&&h(34)<.38)put(h(35)<.5?'sedge0':'sedge1',.55+h(36)*.35,undefined,{spread:.8});
      if(thick>.56){for(let j=0;j<(thick>.74?2:1);j++){const s=.72+h(40+j)*.6;put(h(43+j)<.3?'grassstrip':'grass',s,s*(.7+.35*h(46+j)));}}
      continue;
    }
    if(dune&&dune[i]>20)continue;                              // nothing roots in moving sand
    const green=F.green(cx,cz),gravel=F.gravel(cx,cz),rock=F.rock(cx,cz);
    // dry grass hems the oasis
    if(green>-2.2&&h(50)<.58*(1+green/2.2)*Math.max(0,lumps(x/3.3,y/3.3,15)-.28)*1.6){const s=.62+h(51)*.55;put('drygrass',s,s*(.75+h(52)*.4));}
    // scree: dense against the rock, then single stones; shingle in the washes
    // (thinner about the iron, whose rocks lie in rubble of their own)
    if(rock>-2.3){if(h(53)<(.95+rock*.38)*(F.iron(cx,cz)>-2.3?.45:1))put('scree',.65+h(54)*.6+Math.max(0,1+rock)*.25,.7+h(55)*.5);if(rock>-1.3&&h(56)<.3){const s=.24+h(57)*.3;put('rock',s,s*(.6+h(58)*.4),{sink:.05});}}
    else if(gravel>.3&&h(53)<gravel*.34)put('scree',.55+h(54)*.45,.6+h(55)*.4);
    // scrub: thickets on the oasis' margin, in washes and in the lee of dunes and rocks; loners elsewhere
    let lee=0;if(dune)for(let a=-2;a<=2;a+=2)for(let b=-2;b<=2;b+=2){const j=(y+b)*W+x+a;if(x+a>=0&&x+a<W&&y+b>=0&&y+b<H&&dune[j]>30)lee=.12;}
    const root=lumps(x/5.2,y/5.2,14)+Math.max(0,1-Math.abs(green+2)/2.6)*.2+(gravel>.4?.06:0)+(rock>-3?.08:0)+lee;
    const crowd=root>.95?.5:root>.84?.2:root>.7?.035:.007;
    if(h(63)<crowd)for(let j=0;j<(root>.9&&h(64)<.5?3:root>.8&&h(64)<.6?2:1);j++){
      const g=h(65+j),s=(j?.5:.72)+h(68+j)*.62;
      put(g<.42?'scrubpatch':g<.72?'shrub':g<.88?'shrub2':'drygrass',s,s*(.82+h(71+j)*.35),{spread:.9});
    }
  }
  return out;
}

// A handful of broken stones as one small mesh, angular, flat side down: [positions, colours, indices]. far = the few biggest.
export function screeMesh(far=false){
  const pos=[],col=[],idx=[];let seed=71;const r=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  for(let k=0;k<11;k++){
    const d=Math.sqrt(k/11)*.46,a=k*2.4+r(),size=(k===0?.115:.035+.06*r()*r()+(k<4?.03:0)),cx=Math.cos(a)*d,cz=Math.sin(a)*d;
    const sides=k<4?6:5,turn=r()*TAU,tall=size*(.55+r()*.55),tone=.78+r()*.4,warm=r()*.12,first=pos.length/3,skip=far&&k>4;
    const ring=(rad,y,shade)=>{for(let j=0;j<sides;j++){const q=turn+j/sides*TAU+(r()-.5)*.5,m=rad*(.75+r()*.45);
      if(!skip){pos.push(cx+Math.cos(q)*m,y*(.8+r()*.4),cz+Math.sin(q)*m*.82);const v=tone*shade;col.push(v,v*(.93-warm),v*(.86-warm*1.6));}else r();}};
    ring(size*1.08,-.012,.62);ring(size*.72,tall,1);
    if(skip)continue;
    pos.push(cx,tall*1.08,cz);const v=tone*1.06;col.push(v,v*(.93-warm),v*(.86-warm*1.6));
    const top=pos.length/3-1;
    for(let j=0;j<sides;j++){const n=(j+1)%sides,a0=first+j,b0=first+n,a1=a0+sides,b1=b0+sides;idx.push(a0,a1,b0,b0,a1,b1,a1,top,b1);}
  }
  return [pos,col,idx];
}
