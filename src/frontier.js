// Seeded skirmish maps. Terrain RNG is independent from the battle stream.
// Keep the arithmetic deterministic on different engines for online matches.
import { sin, cos, hypot } from './dmath.js';
import { MAP_W as W, MAP_H as H, TERRAIN } from './defs.js';
import { blankChart, ORE, moveKeep, survey } from './cartography.js';
import { partVeins } from './veins.js';

const {SAND,FERTILE,WATER,ROCK,PALM}=TERRAIN;
export const REGIONS=['River bend','Mountain lake','High valleys','Seven springs'];
const mix=(a,b,t)=>a+(b-a)*t, smooth=t=>t*t*(3-2*t);
const hash=(x,y,n)=>{
  let h=n^Math.imul(x,0x651e57b3)^Math.imul(y,0x14b5985d);
  h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
};
function noise(x,y,n){
  const u=Math.floor(x),v=Math.floor(y),a=smooth(x-u),b=smooth(y-v);
  return mix(mix(hash(u,v,n),hash(u+1,v,n),a),mix(hash(u,v+1,n),hash(u+1,v+1,n),a),b)-.5;
}
// veins: iron in outcrops of its own; false only for recordings from before.
export function frontier(seed,count=2,region=-1,veins=true) {
  seed=seed>>>0;
  let counter=1;
  const sample=()=>hash(counter++,2473,seed);
  const biome=region>=0 && REGIONS[region]?region:Math.floor(hash(193,7,seed)*4);
  const angle=.08+sample()*1.41,ca=cos(angle),sa=sin(angle);
  const d=blankChart(REGIONS[biome]+' '+seed,seed,[]),tiles=d.tiles;
  const set=(x,y,t)=>{if(x>=0&&y>=0&&x<W&&y<H)tiles[y*W+x]=t;};
  const pools=Array.from({length:7},(_,i)=>{
    const a=sample()*.65+i*1.047,r=i===6?0:24+sample()*24;
    return [cos(a)*r,sin(a)*r,3+sample()*6];
  });
  const phase=sample()*6.28,offset=sample()*9-4;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++) {
    // Warp each drainage basin in two axes. Erosion noise breaks up long banks.
    const warp=noise(x/18,y/18,seed)*9+noise(x/5,y/5,seed+7)*2.1;
    const dx=x-63.5,dy=y-63.5;
    const u=dx*ca+dy*sa+warp, v=dy*ca-dx*sa+noise(x/16,y/16,seed+63)*8;
    const relief=.62*noise(u/15,v/10,seed+25)+.27*noise(x/6,y/6,seed+27)+.11*noise(x/2,y/2,seed+29);
    const channel=u+sin(v*.093+phase)*8+offset;
    let shore;
    if(biome===0)shore=Math.abs(channel)-3.5-relief*6;
    if(biome===1)shore=hypot(u*.78,v*1.12)-17-relief*10;
    if(biome===2)shore=Math.abs(v+sin(u*.082)*6)-2.5;
    if(biome===3){shore=100;for(const [a,b,r] of pools)shore=Math.min(shore,hypot(u-a,v-b)-r);}
    const ridge=biome===2?Math.abs(sin(channel*.112+phase))*.23-.074:0;
    const density=relief+ridge,wet=shore<3.6+noise(x/9,y/9,seed+31)*6 || relief<-.21;
    const ground=shore<0?WATER:shore>2 && density>.19?ROCK:wet?FERTILE:SAND;
    const tree=hash(x,y,seed+400);
    if(ground===FERTILE && tree<.147 || ground===SAND && tree<.007)set(x,y,PALM);
    else set(x,y,ground);
    if(ground===SAND && !d.tiles[y*W+x] && shore>7 && relief>.046){
      d.rise[y*W+x]=Math.min(11,Math.floor((relief-.046)*68));
    }
  }
  // Deposits have a full 2 x 2 exposed face for an iron mine.
  for(let y=2;y<H-3;y+=2)for(let x=2;x<W-3;x+=2) {
    const n=y*W+x;
    if(tiles[n]!==ROCK || tiles[n+1]!==ROCK || tiles[n+W]!==ROCK || tiles[n+W+1]!==ROCK)continue;
    if(tiles[n-1]===ROCK && tiles[n+2]===ROCK && tiles[n-W]===ROCK && tiles[n+2*W]===ROCK)continue;
    if(sample()<.22)tiles[n]=tiles[n+1]=tiles[n+W]=tiles[n+W+1]=ORE;
  }
  // Spread the seats around the basin. Four-player order puts the duel
  // opponents across the map, so removing the last two remains playable.
  const n=Math.max(2,Math.min(4,count|0)),start=1.94+sample()*.89;
  const corners=Array.from({length:n},(_,i)=>{
    const a=start+6.283185307179586*(n===4?[0,2,1,3][i]:i)/n,r=35+sample()*6;
    return [Math.round(62+r*cos(a)),Math.round(62+r*sin(a))];
  });
  d.slots=corners;
  for(let i=0;i<n;i++) {
    const [x,y]=corners[i],sx=x<62?-1:1,sy=y<62?-1:1;
    const paint=(a,b,t)=>{
      const xx=x+1+sx*a,yy=y+1+sy*b;
      set(xx,yy,t);d.rise[yy*W+xx]=0;
    };
    // Small springs, a grove, a working quarry and two pairs of farm sites.
    // These face away from the routes to the contested centre.
    for(let b=-15;b<=16;b++)for(let a=-14;a<=17;a++){
      if(a*a+b*b<205+sample()*55)paint(a,b,SAND);
    }
    for(let b=-6;b<=6;b++)for(let a=9;a<=17;a++){
      if(Math.abs(b)<=4 || sample()<.55)paint(a,b,FERTILE);
    }
    for(let b=-5;b<=6;b++)for(let a=16;a<=21;a++){
      if(hypot(a-19,b*.68)<=2.24+sample()*.55)paint(a,b,WATER);
      else if(a>17 && sample()<.65)paint(a,b,PALM);
    }
    for(let b=10;b<=15;b++)for(let a=-12;a<=1;a++){
      if(hypot(a+5,(b-12)*2)<6+sample()*2)paint(a,b,sample()<.56?PALM:FERTILE);
    }
    for(let b=10;b<=15;b++)for(let a=3;a<=14;a++){
      if(a>=5 && a<=12 && b>=11 && b<=14 || sample()<.43)paint(a,b,ROCK);
    }
    for(let a=5;a<=6;a++){paint(a,10,ORE);paint(a,11,ORE);}
    for(let a=4;a<=13;a++)paint(a,9,SAND);
    for(let a=9;a<=11;a++)paint(a,10,ROCK);
    moveKeep(d,i,x,y);
  }
  // Only cut fords or mountain passes where the natural banks leave an
  // isolated seat. Never strand a player behind an uninterrupted water line.
  if(survey(d).errors.length){
    const ford=(x,y)=>{
      for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++){
        const k=j*W+i;
        if(tiles[k]===WATER)tiles[k]=FERTILE;
        if(tiles[k]===ROCK||tiles[k]===ORE)tiles[k]=SAND;
        d.rise[k]=0;
      }
    };
    for(const [x,y] of corners){
      const bend=sample()*10-5;
      for(let i=0;i<=80;i++){
        const t=i/80;
        ford(Math.round(mix(x+1,64,t)+sin(t*3.14159)*bend),Math.round(mix(y+1,64,t)));
      }
    }
  }
  if(veins)unearth(d);
  return d;
}
// The seams found above lie in the faces of the rock. Each goes to a place of its own on the open ground before it.
function unearth(d){
  const {tiles,rise}=d,ore=new Uint8Array(W*H),seams=[],seen=new Uint8Array(W*H);
  for(let i=0;i<W*H;i++)if(tiles[i]===ORE&&!seen[i]){
    const seam=[i];seen[i]=1;
    for(let k=0;k<seam.length;k++)for(const j of [seam[k]+1,seam[k]-1,seam[k]+W,seam[k]-W])if(tiles[j]===ORE&&!seen[j]){seen[j]=1;seam.push(j);}
    seams.push(seam);
  }
  for(const seam of seams)for(const i of seam)tiles[i]=ROCK;
  // The seams beside the keeps first: nobody else may take their ground.
  const near=s=>Math.min(...d.slots.map(([x,y])=>hypot(s[0]%W-x,Math.floor(s[0]/W)-y)));
  partVeins({terrain:tiles,ore,seams:seams.map(s=>[near(s),s]).sort((a,b)=>a[0]-b[0]||a[1][0]-b[1][0]).map(s=>s[1]),slots:d.slots});
  for(let i=0;i<W*H;i++)if(ore[i]){tiles[i]=ORE;rise[i]=0;}
}
