// What the ground looks like between and around the tiles: read from the map, never written back to it. The rules know a tile
// as sand or soil; the picture needs to know how far it is to the oasis, to the rock face or to the shore, where stones
// have washed together and where people walk. Eight soft fields at half a tile, for the ground's shader and the planting.
// Pure arithmetic on the map (no Three, no camera), so tests and tools can ask the same questions.
import { MAP_W, MAP_H, TERRAIN } from './defs.js';

export const FINE=2, N=MAP_W*FINE, REACH=8;                    // samples a tile · samples a side · a distance runs +-REACH/2 tiles
const {SAND,FERTILE,WATER,ROCK,PALM}=TERRAIN;
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
const step=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const hash=(x,y)=>{let h=(x*374761393+y*668265263)|0;h=(h^(h>>>13))*1274126177|0;return ((h^(h>>>16))>>>0)/4294967296;};
export function lumps(x,y,salt=0){                             // value noise, 0..1
  const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v,p=a*a*(3-2*a),q=b*b*(3-2*b),h=(i,j)=>hash(u+i+salt*57,v+j+salt*131);
  return (h(0,0)*(1-p)+h(1,0)*p)*(1-q)+(h(0,1)*(1-p)+h(1,1)*p)*q;
}

// exact Euclidean distance to the nearest set cell, in cells (Felzenszwalb, rows then columns)
const FAR=1e7;
function lower(f,d,v,z,n){
  let k=0;v[0]=0;z[0]=-FAR;z[1]=FAR;
  for(let q=1;q<n;q++){
    let s;
    do{const r=v[k];s=(f[q]+q*q-f[r]-r*r)/(2*(q-r));}while(s<=z[k]&&--k>-1);
    k++;v[k]=q;z[k]=s;z[k+1]=FAR;
  }
  k=0;
  for(let q=0;q<n;q++){while(z[k+1]<q)k++;const r=v[k];d[q]=(q-r)*(q-r)+f[r];}
}
export function distances(inside){
  const g=new Float32Array(N*N),f=new Float32Array(N),d=new Float32Array(N),v=new Int32Array(N),z=new Float32Array(N+1);
  for(let y=0;y<N;y++){
    for(let x=0;x<N;x++)f[x]=inside[y*N+x]?0:FAR;
    lower(f,d,v,z,N);g.set(d,y*N);
  }
  for(let x=0;x<N;x++){
    for(let y=0;y<N;y++)f[y]=Math.min(FAR,g[y*N+x]);
    lower(f,d,v,z,N);
    for(let y=0;y<N;y++)g[y*N+x]=Math.sqrt(d[y]);
  }
  return g;
}
export function soften(a,r,times=1){                           // box blur, edges held
  const t=new Float32Array(N*N),w=2*r+1;
  for(let k=0;k<times;k++)for(const [from,to,sx,sy] of [[a,t,1,N],[t,a,N,1]])for(let y=0;y<N;y++){
    const o=y*sy,first=from[o],last=from[o+(N-1)*sx];let s=first*(r+1);
    for(let i=1;i<=r;i++)s+=from[o+i*sx];
    for(let x=0;x<N;x++){to[o+x*sx]=s/w;s+=(x+r+1<N?from[o+(x+r+1)*sx]:last)-(x>=r?from[o+(x-r)*sx]:first);}
  }
  return a;
}
// signed distance in tiles, positive inside; corners rounded, so a staircase of tiles reads as one line
const kept=new Map();                                          // rock and water hardly ever change: keep the last answer of each kind
function border(kind,test,round=1){
  const mask=new Uint8Array(MAP_W*MAP_H);for(let k=0;k<mask.length;k++)mask[k]=+!!test(k);
  const old=kept.get(kind);if(old&&old.mask.every((v,k)=>v===mask[k]))return old.out;
  const out=measure(mask,round);kept.set(kind,{mask,out});return out;
}
function measure(mask,round){
  const own=new Uint8Array(N*N),rest=new Uint8Array(N*N);let any=false,all=true;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x,k=(y/FINE|0)*MAP_W+(x/FINE|0),on=!!mask[k];own[i]=+on;rest[i]=+!on;any||=on;all&&=on;
  }
  const out=new Float32Array(N*N);
  if(!any||all)return out.fill(any?REACH:-REACH);
  const a=distances(own),b=distances(rest);
  for(let i=0;i<out.length;i++)out[i]=((b[i]?b[i]-.5:0)-(a[i]?a[i]-.5:0))/FINE;
  return round?soften(out,round):out;
}
// The same unevenness every time: worked out once, at five sizes.
let grain=null;
const uneven=()=>grain||=[[9,1],[3.1,2],[1.7,3],[1.3,4],[4.3,5]].map(([size,salt])=>Float32Array.from({length:N*N},(_,i)=>lumps((i%N+.5)/FINE/size,((i/N|0)+.5)/FINE/size,salt)));
const signed=d=>Math.round(255*clamp(.5+d/REACH));

// a quadratic curve as points about half a tile apart
const curve=([a,c,b])=>Array.from({length:161},(_,i)=>{const t=i/160,u=1-t;return [0,1].map(k=>u*u*a[k]+2*u*t*c[k]+t*t*b[k]);});
function stroke(field,points,width,weight=1){                  // the strongest coat wins, so crossings don't pile up
  for(const [px,py,k=1] of points){
    const cx=px*FINE,cy=py*FINE,r=width*FINE+1;
    for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(N-1,cy+r);y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(N-1,cx+r);x++){
      const v=weight*k*step(width*FINE+.6,width*FINE*.25,Math.hypot(x+.5-cx,y+.5-cy)),i=y*N+x;
      if(v>field[i])field[i]=v;
    }
  }
}

// Layer one: signed distance to the green land, the rock, the iron and the water. Layer two: leaf litter under the palms,
// gravel, trodden earth (left empty: see tread), and how rich the grass is.
export function landCover(map,{roads=[],wadis=[]}={}){
  const t=map.terrain,ore=map.ore||new Uint8Array(t.length),dune=map.dune?.h,out=new Uint8Array(N*N*8),half=N*N*4;
  const near=(k,want)=>{const x=k%MAP_W,y=k/MAP_W|0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const a=x+i,b=y+j;if(a>=0&&b>=0&&a<MAP_W&&b<MAP_H&&t[b*MAP_W+a]===want)return true;}return false;};
  const green=border('green',k=>t[k]===FERTILE||t[k]===WATER||t[k]===PALM&&near(k,FERTILE)),rock=border('rock',k=>t[k]===ROCK),
    iron=border('iron',k=>!!ore[k],0),water=border('water',k=>t[k]===WATER);
  const palms=new Float32Array(N*N),wash=new Float32Array(N*N),height=new Float32Array(N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=(y/FINE|0)*MAP_W+(x/FINE|0);palms[y*N+x]=+(t[k]===PALM);height[y*N+x]=dune?dune[k]/64:0;}
  soften(palms,1,2);soften(height,2,2);
  for(const w of wadis)stroke(wash,curve(w),1.5);
  const [vast,broad,mid,small,patch]=uneven();
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x,o=i*4;
    out[o]=signed(green[i]);out[o+1]=signed(rock[i]);out[o+2]=signed(iron[i]);out[o+3]=signed(water[i]);
    // Wind strips the flats between dunes down to their stones; rock sheds scree downhill; a flood leaves shingle in a wash.
    const flats=step(.56,.8,vast[i]*.7+broad[i]*.3)*.75;
    const scree=step(-2.6,-.3,rock[i]+(mid[i]-.5)*1.6);
    const bare=step(.35,.05,height[i])*step(.4,-1.2,green[i]);
    const gravel=Math.max(flats*bare,scree*.95,wash[i]*(.45+.55*small[i]));
    const q=half+o;
    out[q]=255*clamp(palms[i]*1.5);out[q+1]=255*clamp(gravel);out[q+2]=0;
    out[q+3]=255*clamp(.5+step(-7,-.5,water[i])*.42+(patch[i]-.5)*.75);
  }
  return out;
}

// Where people walk, the ground is bare: from every door the easiest way to the keep. Ways that meet run on together, so a
// town grows a few trodden streets and thin trails out to its farms and quarries. Visual only.
const QUIET=new Set(['wall','palisade','canal','road','pitch','killingpit','aqueduct','bridge']);
export const wearsGround=b=>!QUIET.has(b.type);
export function wear(state,owner){
  const field=new Float32Array(N*N),{terrain:t,occ,dune}=state.map,mine=[...state.buildings.values()].filter(b=>b.owner===owner&&wearsGround(b));
  for(const b of mine)apron(field,b);
  const keep=mine.find(b=>b.type==='keep'||b.ark);
  if(keep&&mine.length>1){
    const shut=k=>{const b=occ[k]&&state.buildings.get(occ[k]);return t[k]===WATER||t[k]===ROCK||!!b&&(wearsGround(b)||b.type==='wall'||b.type==='palisade');};
    const from=flood(keep,shut,dune),trips=new Uint16Array(MAP_W*MAP_H);
    for(const b of mine){
      if(b===keep)continue;
      let k=-1,best=70;                                        // his door: the free tile of the rim that is nearest to the keep, if it is not a day's walk away
      for(let y=b.y-1;y<=b.y+b.h;y++)for(let x=b.x-1;x<=b.x+b.w;x++){
        if(x<0||y<0||x>=MAP_W||y>=MAP_H)continue;const i=y*MAP_W+x;if(from.cost[i]<best){best=from.cost[i];k=i;}
      }
      if(k<0)continue;
      let way=[[b.x+b.w/2,b.y+b.h/2]];
      for(let i=k;i>=0;i=from.back[i]){trips[i]++;way.push([i%MAP_W+.5,(i/MAP_W|0)+.5]);}
      for(let r=0;r<3;r++)way=way.map((p,i)=>i&&i<way.length-1?[0,1].map(d=>(way[i-1][d]+2*p[d]+way[i+1][d])/4):p);
      const dense=[];
      for(let i=1;i<way.length;i++){const [a,b]=[way[i-1],way[i]],busy=.5+.12*Math.min(4,trips[Math.floor(b[1])*MAP_W+Math.floor(b[0])]);
        for(const f of [0,.5])dense.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,busy]);}
      stroke(field,dense,.62);
    }
  }
  return soften(field,1);
}
export function tread(cover,fields){                           // every lord's ways into the third channel of layer two
  const half=N*N*4+2;
  for(let i=0;i<N*N;i++){let v=0;for(const f of fields)if(f[i]>v)v=f[i];cover[half+i*4]=255*clamp(v);}
}
function apron(field,b){                                       // trampled ground all round a house
  for(let y=Math.max(0,(b.y-1)*FINE);y<Math.min(N,(b.y+b.h+1)*FINE);y++)for(let x=Math.max(0,(b.x-1)*FINE);x<Math.min(N,(b.x+b.w+1)*FINE);x++){
    const u=(x+.5)/FINE,v=(y+.5)/FINE,d=Math.hypot(Math.max(b.x-u,0,u-b.x-b.w),Math.max(b.y-v,0,v-b.y-b.h)),i=y*N+x;
    field[i]=Math.max(field[i],.62*step(1.05,.1,d));
  }
}
function flood(keep,shut,dune){                                // Dijkstra with buckets; each tile is a little easier or harder, so no way is ruler-straight
  const n=MAP_W*MAP_H,cost=new Float32Array(n).fill(Infinity),back=new Int32Array(n).fill(-1),done=new Uint8Array(n),buckets=[];
  const push=(i,c)=>{(buckets[Math.floor(c*2)]||=[]).push(i);};
  for(let y=keep.y-1;y<=keep.y+keep.h;y++)for(let x=keep.x-1;x<=keep.x+keep.w;x++){
    if(x<0||y<0||x>=MAP_W||y>=MAP_H)continue;const i=y*MAP_W+x;if(shut(i))continue;cost[i]=0;push(i,0);
  }
  for(let q=0;q<buckets.length&&q<150;q++){const list=buckets[q];if(!list)continue;
    for(let j=0;j<list.length;j++){
      const i=list[j];if(done[i])continue;done[i]=1;const x=i%MAP_W,y=i/MAP_W|0;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const a=x+dx,b=y+dy;if(!dx&&!dy||a<0||b<0||a>=MAP_W||b>=MAP_H)continue;
        const k=b*MAP_W+a;if(done[k]||shut(k)||dx&&dy&&(shut(y*MAP_W+a)||shut(b*MAP_W+x)))continue;
        const c=cost[i]+(dx&&dy?1.42:1)*(.8+.7*hash(a+7,b+3)+(dune?.h[k]>8?1.5:0));
        if(c<cost[k]){cost[k]=c;back[k]=i;push(k,c);}
      }
    }
  }
  return {cost,back};
}
