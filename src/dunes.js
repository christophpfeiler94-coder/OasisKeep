// The dunes: one deterministic description per map, shared by the rules and by the picture. Every map has one prevailing
// wind. A dune is a crest line across that wind: a long gentle slope climbs to it from upwind and a slip face drops from
// it at the angle of repose downwind. Crescents (barchans) and the linked ridges of a dune sea are both crest lines, so
// one height function serves the simulation's tables, the mesh, the units' feet and the cursor.
//
// raiseDunes() runs once, when a battle is made (or when a save from before the dunes is opened). It reads only the map
// and the keeps, uses + - * / sqrt and dmath.js, and stores small integers in state.map.dune:
//   wind   [x, y], the way the wind blows
//   sites  crest lines in the wind's own frame (see SITE below)
//   h      height of each tile, 1/64 tile · gx, gy  its slope along x and y, 1/64
//   key    a hash of all of it for the lockstep checksum
// A map without `dune` (recordings from before) plays exactly as it did: nothing here applies to it.
import { sin, cos, hypot } from './dmath.js';
import { MAP_W as W, MAP_H as H, TERRAIN, UNITS } from './defs.js';

const N=W*H, UNIT=64, FINE=256, STEP=.5, REPOSE=.64;      // tan(32.6 degrees): dry sand slides beyond it
export const DUNE={
  block:.22,        // tiles of sand depth from which a tile is the dune's body: no building on it
  high:.8,          // from here up a bowman stands on high ground
  range:1,          // what that adds to his range (own walls give 2, towers more)
  keep:17,          // no dune within this many tiles of a keep's middle
  near:[[18,.025],[24,.045]], // and at most this share of the ground within so many tiles of a keep lies under dunes
  top:2.5,          // the tallest crest
};
// How each kind of walker takes the sand. climb: speed lost per unit of slope · floor: never slower than this · soft: the
// drag of loose sand on the dune's body · down: speed gained per unit of slope going down (at most .08).
export const GAITS=[
  {climb:.95,floor:.55,soft:.94,down:.2},   // on foot, elephants too
  {climb:.7,floor:.66,soft:.96,down:.2},    // horses
  {climb:.35,floor:.82,soft:1,down:.2},     // camels and Ramlaks: made for it
  {climb:1.5,floor:.33,soft:.8,down:0},     // engines on wheels
];
export const gaitOf=kind=>{
  const d=UNITS[kind];
  return !d?0:d.siege?3:kind==='camelknight'||kind==='sandworm'?2:d.mounted&&!d.big?1:0;
};
// speed factor for a slope (rise over run, positive uphill)
export function gradeFactor(gait,slope,body){
  const g=GAITS[gait]||GAITS[0], soft=body?g.soft:1;
  if(slope<=0)return soft*(1+Math.min(.08,-slope*g.down));
  return Math.max(g.floor,soft*(1-g.climb*slope));
}
const BODY=Math.round(DUNE.block*UNIT), HIGH=Math.round(DUNE.high*UNIT);
export const duneBody=(map,i)=>!!map.dune&&map.dune.h[i]>=BODY;
export const onCrest=(map,x,y)=>!!map.dune&&map.dune.h[(y|0)*W+(x|0)]>=HIGH;
// walking from tile a to its neighbour b, `run` tiles apart: how many times longer it takes than on flat ground
export function duneCost(d,a,b,run,gait){
  const p=d.h[a],q=d.h[b];
  if(!p&&!q)return 1;
  return 1/Math.min(1,gradeFactor(gait,(q-p)/(UNIT*run),q>=BODY));
}
// the pace of someone at (x, y) heading (dx, dy)
export function duneSpeed(map,x,y,dx,dy,gait){
  const d=map.dune;
  if(!d||x<0||y<0||x>=W||y>=H)return 1;
  const i=(y|0)*W+(x|0);
  if(!d.h[i])return 1;
  const run=hypot(dx,dy);
  return gradeFactor(gait,run>1e-6?(d.gx[i]*dx+d.gy[i]*dy)/(run*UNIT):0,d.h[i]>=BODY);
}
// does the straight line between two points cross a dune? (then the way round may be quicker: ask the pathfinder)
export function acrossDune(map,x0,y0,x1,y1){
  const d=map.dune;
  if(!d)return false;
  const dx=x1-x0,dy=y1-y0,n=Math.ceil(hypot(dx,dy)*2);
  for(let i=0;i<=n;i++){
    const x=x0+(n?dx*i/n:0),y=y0+(n?dy*i/n:0);
    if(x>=0&&y>=0&&x<W&&y<H&&d.h[(y|0)*W+(x|0)]>=BODY)return true;
  }
  return false;
}

// ---------- the shape ----------
// SITE: {t0, s, h, w}. Samples every STEP tiles across the wind from t0: where the crest lies along the wind (s), how high
// it stands (h) and how far its windward foot reaches back (w), all in 1/256 tile.
const spline=(a,b,c,d,f)=>b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
export function siteAt(site,t,out){ // the crest under the cross-wind coordinate t; false beyond its ends
  const u=(t-site.t0)/STEP,i=Math.floor(u),n=site.s.length;
  if(i<0||i>=n-1)return false;
  const f=u-i,a=i?i-1:0,d=i+2<n?i+2:n-1,{s,h,w}=site;
  out.h=Math.max(0,spline(h[a],h[i],h[i+1],h[d],f))/FINE;
  out.s=spline(s[a],s[i],s[i+1],s[d],f)/FINE;
  out.w=Math.max(.2,(w[i]+(w[i+1]-w[i])*f)/FINE);
  const m=((s[i+1]-s[a])*(1-f)/(i+1-a)+(s[d]-s[i])*f/(d-i))/(FINE*STEP);
  out.lee=REPOSE/Math.sqrt(1+m*m);                       // a slanting crest: the face stays at the angle of repose
  return true;
}
export const windwardShape=r=>r*r*(.3+.7*(3-2*r));       // flat at the foot, still climbing where it meets the crest
export function leeShape(h,d,lee){                        // d tiles past the crest: straight down, easing out at the foot
  const e=Math.min(.16,h*.35),y=h-d*lee;
  return y>=e?y:y<=-e?0:(y+e)*(y+e)/(4*e);
}
const probe={h:0,s:0,w:0,lee:0};
export function siteHeight(site,s,t){
  if(!siteAt(site,t,probe)||!probe.h)return 0;
  const d=s-probe.s;
  if(d>0)return leeShape(probe.h,d,probe.lee);
  const r=1+d/probe.w;
  return r<=0?0:probe.h*windwardShape(r);
}
export const along=(wind,x,y)=>(x-W/2)*wind[0]+(y-H/2)*wind[1];
export const across=(wind,x,y)=>(y-H/2)*wind[0]-(x-W/2)*wind[1];
export const world=(wind,s,t)=>[W/2+s*wind[0]-t*wind[1],H/2+s*wind[1]+t*wind[0]];
// the world box that holds a site, foot and slip face included
export function siteBox(site,wind){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(let i=0;i<site.s.length;i++){
    const t=site.t0+i*STEP,s=site.s[i]/FINE;
    for(const q of [s-site.w[i]/FINE,s+site.h[i]/(FINE*REPOSE)*1.3+.3]){
      const [x,y]=world(wind,q,t);
      x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
    }
  }
  return [x0,y0,x1,y1];
}
// A corner of the tile grid is clear when no tile round it is closed. Sand depth fades out over the last tile before
// water, rock, a palm or (in the picture) a building, so nothing is ever buried and nothing floats.
export function clearing(closed){
  const out=new Uint8Array((W+1)*(H+1)).fill(1);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(closed(y*W+x)){
    const i=y*(W+1)+x;
    out[i]=out[i+1]=out[i+W+1]=out[i+W+2]=0;
  }
  return out;
}
export function openness(clear,x,y){
  if(x<=0||y<=0||x>=W||y>=H)return 0;
  const u=x|0,v=y|0,a=x-u,b=y-v,i=v*(W+1)+u;
  const k=(clear[i]*(1-a)+clear[i+1]*a)*(1-b)+(clear[i+W+1]*(1-a)+clear[i+W+2]*a)*b;
  return k*k*(3-2*k);
}
export const closedTile=map=>i=>map.terrain[i]!==TERRAIN.SAND||!!map.ore?.[i];

// ---------- laying them out ----------
const fade=t=>t<=0?0:t>=1?1:t*t*(3-2*t), mix=(a,b,t)=>a+(b-a)*t;
function dice(seed){
  return (x,y,n=0)=>{
    let h=seed^Math.imul(x+n*977,0x651e57b3)^Math.imul(y-n*331,0x14b5985d);
    h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
    return ((h^(h>>>16))>>>0)/4294967296;
  };
}
function fnv(h,list){for(let i=0;i<list.length;i++)h=Math.imul(h^(list[i]&0xffff),16777619);return h;}
// a painted or eroded rise (1..15 in a chart) as a crest height: low steps count for more, so a light touch shows
export const RISE=[0,.28,.54,.78,1,1.2,1.38,1.54,1.69,1.83,1.95,2.07,2.18,2.29,2.4,2.5];
const EDGE=4;       // the world's rim stays open ground, a ragged strip of it
const GAP=10.5;     // tiles from one ridge of a dune sea to the next

// route(a, b): the way from keep a to keep b on the bare map as [x, y] points, or null. It stays clear of sand.
export function layDunes(state,route,roads=[]){
  const map=state.map,{terrain}=map,closed=closedTile(map),authored=state.mapId==='workshop';
  let seed=fnv(2166136261,terrain);
  if(map.rise)seed=fnv(seed,map.rise);
  const roll=dice(seed),noise=(x,y,n)=>{
    const u=Math.floor(x),v=Math.floor(y),a=fade(x-u),b=fade(y-v);
    return mix(mix(roll(u,v,n),roll(u+1,v,n),a),mix(roll(u,v+1,n),roll(u+1,v+1,n),a),b)-.5;
  };
  // Towards the south-east on the screen, give or take: the slip faces turn away from the afternoon sun.
  const angle=-.57+(roll(11,5)-.5)*.9,wind=[cos(angle),sin(angle)];

  // ground no dune may touch
  const shut=new Uint8Array(N);
  const stamp=(cx,cy,r)=>{
    for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(H-1,cy+r);y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(W-1,cx+r);x++)
      if(hypot(x+.5-cx,y+.5-cy)<=r)shut[y*W+x]=1;
  };
  for(let i=0;i<N;i++){
    const x=i%W,y=(i/W)|0;
    const rim=Math.min(x,y,W-1-x,H-1-y);
    if(closed(i)||map.occ[i]||rim<EDGE+(authored?0:Math.floor(4*roll((x+y)>>2,(x-y)>>2,9))))shut[i]=1;
  }
  for(const l of state.lords){
    if(authored)for(let y=l.y-7;y<=l.y+10;y++)for(let x=l.x-8;x<=l.x+10;x++)shut[y*W+x]=1;
    else stamp(l.x+1.5,l.y+1.5,DUNE.keep);
  }
  if(!authored){
    for(const [a,c,b] of roads)for(let i=0;i<=80;i++){
      const t=i/80,u=1-t;
      stamp(u*u*a[0]+2*u*t*c[0]+t*t*b[0],u*u*a[1]+2*u*t*c[1]+t*t*b[1],1.7);
    }
    // Two lords never have to cross a dune to reach each other: the shortest way between them stays bare.
    for(let a=0;a<state.lords.length;a++)for(let b=a+1;b<state.lords.length;b++)
      for(const [x,y] of route?.(state.lords[a],state.lords[b])||[])stamp(x,y,1.45);
  }
  // distance to the nearest closed tile (two chamfer passes)
  const room=new Float64Array(N);
  for(let i=0;i<N;i++){
    const x=i%W,y=(i/W)|0;
    room[i]=shut[i]?0:Math.min(x?room[i-1]+1:1,y?room[i-W]+1:1,x&&y?room[i-W-1]+1.414:1,y&&x<W-1?room[i-W+1]+1.414:1);
  }
  for(let i=N-1;i>=0;i--)if(room[i]){
    const x=i%W,y=(i/W)|0;
    room[i]=Math.min(room[i],x<W-1?room[i+1]+1:1,y<H-1?room[i+W]+1:1,x<W-1&&y<H-1?room[i+W+1]+1.414:1,y<H-1&&x?room[i+W-1]+1.414:1);
  }
  const roomAt=(x,y)=>x>=0&&y>=0&&x<W&&y<H?room[(y|0)*W+(x|0)]:0;

  // how much sand the wind has piled up where: the chart's own rises, else broad patches of the open desert
  let sand=new Float64Array(N);
  if(map.rise)for(let i=0;i<N;i++)sand[i]=shut[i]?0:RISE[Math.min(15,map.rise[i])];
  if(!authored){
    const open=[],f=new Float64Array(N);
    for(let i=0;i<N;i++)if(room[i]>=1.5){
      const x=i%W+.5,y=((i/W)|0)+.5,s=along(wind,x,y),t=across(wind,x,y);
      f[i]=.66*noise(s/13,t/19,1)+.34*noise(s/6,t/7,2)-.22*(1-fade((Math.min(x,y,W-x,H-y)-6)/16)); // thinner towards the rim
      open.push(f[i]);
    }
    open.sort((a,b)=>a-b);
    const at=q=>open[Math.min(open.length-1,Math.floor(q*open.length))]||0,lo=at(.67),hi=Math.max(lo+.01,at(.95));
    for(let i=0;i<N;i++)if(room[i]>=1.5&&f[i]>lo)sand[i]=Math.max(sand[i],.5+1.75*Math.min(1,(f[i]-lo)/(hi-lo)));
  }
  for(let pass=0;pass<2;pass++){
    const b=new Float64Array(N);
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      const i=y*W+x;
      b[i]=(sand[i]*4+(sand[i-1]+sand[i+1]+sand[i-W]+sand[i+W])*2+sand[i-W-1]+sand[i-W+1]+sand[i+W-1]+sand[i+W+1])/16;
    }
    sand=b;
  }
  const sandAt=(s,t)=>{
    const [x,y]=world(wind,s,t);
    return x>=0&&y>=0&&x<W&&y<H?sand[(y|0)*W+(x|0)]:0;
  };

  const sites=[],taken=new Float64Array(N);
  // Fit a crest line to the room there is, smooth it, and store it if anything worth the name is left.
  function add(t0,crest,least){
    const n=crest.length;
    for(let i=0;i<n;i++){
      const c=crest[i],t=t0+i*STEP;
      if(c.h<=0)continue;
      let back=0,front=0;
      const free=q=>{const [x,y]=world(wind,q,t);return roomAt(x,y)>=1;};
      if(!free(c.s)){c.h=0;continue;}
      while(back<c.w&&free(c.s-back-.5))back+=.5;
      while(front<4.5&&free(c.s+front+.5))front+=.5;
      c.w=Math.min(c.w,Math.max(.5,back));
      c.h=Math.min(c.h,c.w/2.1,front*REPOSE);
    }
    // Lower to what the neighbours allow (no cliff along the crest), then round off.
    for(let i=1;i<n;i++)crest[i].h=Math.min(crest[i].h,crest[i-1].h+.34);
    for(let i=n-2;i>=0;i--)crest[i].h=Math.min(crest[i].h,crest[i+1].h+.34);
    for(const key of ['h','w'])for(let pass=0;pass<2;pass++){
      let last=crest[0][key];
      for(let i=1;i<n-1;i++){const v=crest[i][key];crest[i][key]=(last+2*v+crest[i+1][key])/4;last=v;}
    }
    for(let a=0;a<n;a++)if(crest[a].h>.04){
      let b=a,top=0;
      while(b<n&&crest[b].h>.04)top=Math.max(top,crest[b++].h);
      if(top>=least&&b-a>=6){
        const cut=crest.slice(a,b),site={t0:t0+a*STEP,s:new Int16Array(b-a),h:new Int16Array(b-a),w:new Int16Array(b-a)};
        cut.forEach((c,i)=>{site.s[i]=Math.round(c.s*FINE);site.h[i]=Math.round(c.h*FINE);site.w[i]=Math.round(c.w*FINE);});
        site.h[0]=site.h[b-a-1]=0;
        sites.push(site);cover(site,(i,h)=>{taken[i]=Math.max(taken[i],h);});
      }
      a=b;
    }
  }
  function cover(site,f){
    const [x0,y0,x1,y1]=siteBox(site,wind);
    for(let y=Math.max(0,Math.floor(y0));y<=Math.min(H-1,y1);y++)for(let x=Math.max(0,Math.floor(x0));x<=Math.min(W-1,x1);x++){
      const h=siteHeight(site,along(wind,x+.5,y+.5),across(wind,x+.5,y+.5));
      if(h>0)f(y*W+x,h);
    }
  }

  // Ridges: one winding crest per GAP across each patch, leaning towards its thickest part. Where the sand thins out the
  // crest runs ahead downwind, so the ends of a ridge trail off as horns.
  const R=Math.ceil(hypot(W,H)/2),shift=roll(3,8)*GAP;
  for(let k=-Math.ceil(R/GAP)-1;k<=R/GAP+1;k++){
    const row=[];
    for(let t=-R;t<=R;t+=STEP){
      const s0=k*GAP+shift+noise(t/21,7.3,3)*7+noise(t/9,k*5.7,4)*3.2;
      let sum=0,pull=0,most=0;
      for(let q=-GAP/2;q<GAP/2;q+=.75){const a=sandAt(s0+q,t);sum+=a;pull+=a*q;most=Math.max(most,a);}
      const c={s:s0+(sum?pull/sum*.75:0),h:0,w:0};
      if(most>.12)c.h=Math.min(DUNE.top,most*(.86+noise(t/5,k*3.1,5)*.4));
      row.push(c);
    }
    for(let pass=0;pass<3;pass++){
      let last=row[0].s;
      for(let i=1;i<row.length-1;i++){const v=row[i].s;row[i].s=(last+2*v+row[i+1].s)/4;last=v;}
    }
    // horns, measured from each stretch's own height
    for(let a=0;a<row.length;a++)if(row[a].h>0){
      let b=a,top=0;
      while(b<row.length&&row[b].h>0)top=Math.max(top,row[b++].h);
      for(let i=a;i<b;i++){
        const c=row[i],end=Math.min(i-a,b-1-i)*STEP;
        c.h*=fade((end+.4)/(1.2+top*1.5));
        c.s+=(1-c.h/top)*(1-c.h/top)*(1.1+top*.9)+noise(i*STEP/2.3,k*9.1,6)*.5;
        c.w=Math.min(GAP*.74,1+c.h*4.3);
      }
      a=b;
    }
    add(-R,row,authored?.2:.45);
  }

  // Crescents on the open flats between them.
  if(!authored){
    const C=11;
    for(let gy=0;gy*C<H;gy++)for(let gx=0;gx*C<W;gx++)for(let k=0;k<7;k++){
      const x=(gx+roll(gx,gy,20+k))*C,y=(gy+roll(gy,gx,40+k))*C,size=roll(gx*3+k,gy*5,60);
      if(roomAt(x,y)<2.4||x>=W||y>=H||taken[(y|0)*W+(x|0)]>0)continue;
      let half=2.7+2.7*size*size,ok=false;
      const s=along(wind,x,y),t=across(wind,x,y);
      for(;half>=2.3&&!ok;half*=.86){
        const top=half*.34;ok=true;
        for(let v=-1;ok&&v<=1;v+=.25)for(let u=-1;u<=1;u+=.25){ // its plan with a little air round it
          const [px,py]=world(wind,s+half*.5*v*v+(u<0?u*(1.2+top*4)*(1.15-.7*v*v):u*(top/REPOSE+.4)),t+v*(half+.3));
          if(roomAt(px,py)<1||taken[(py|0)*W+(px|0)]>.12){ok=false;break;}
        }
        if(ok)break;
      }
      if(!ok)continue;
      const n=Math.round(half/STEP),top=half*.34*(.9+roll(gx,gy,k+80)*.25),skew=(roll(gy,gx,90)-.5)*.5,row=[];
      for(let i=-n-1;i<=n+1;i++){
        const v=i*STEP/half,q=Math.max(0,1-v*v);
        row.push({s:s+half*.62*v*v*(1+skew*v)+noise(i*STEP/2.1,gx*7+gy*3+.5,7)*.45,
          h:top*q*(.55+.45*Math.sqrt(q)),w:.5+(.7+top*3.9)*Math.sqrt(q)});
      }
      add(t-(n+1)*STEP,row,.45);
      break;
    }
  }

  // Keep enough ground to build on round each keep: the nearest dunes go first.
  if(!authored)for(const l of state.lords)for(const [reach,share] of DUNE.near)for(;;){
    const near=i=>Math.max(Math.abs(i%W-l.x-1),Math.abs(((i/W)|0)-l.y-1))<=reach;
    let ground=0,lost=0,worst=-1,least=1e9;
    for(let i=0;i<N;i++)if(near(i)&&terrain[i]!==TERRAIN.WATER&&terrain[i]!==TERRAIN.ROCK)ground++;
    const under=new Uint8Array(N);
    sites.forEach((site,k)=>{
      let n=0,d=1e9;
      cover(site,(i,h)=>{if(h>=DUNE.block&&near(i)){n++;under[i]=1;d=Math.min(d,hypot(i%W-l.x-1,((i/W)|0)-l.y-1));}});
      if(n&&d<least){least=d;worst=k;}
    });
    for(let i=0;i<N;i++)lost+=under[i];
    if(worst<0||lost<=ground*share)break;
    sites.splice(worst,1);
  }
  return {wind,sites};
}

// The simulation's tables. Heights are averaged over each tile, so a crest running through it counts for what a man
// crossing it climbs.
export function duneTables(map,{wind,sites}){
  const L=2*W+1,fine=new Float64Array(L*(2*H+1)),clear=clearing(closedTile(map));
  for(const site of sites){
    const [x0,y0,x1,y1]=siteBox(site,wind);
    for(let v=Math.max(0,Math.floor(y0*2));v<=Math.min(2*H,y1*2+1);v++)for(let u=Math.max(0,Math.floor(x0*2));u<=Math.min(2*W,x1*2+1);u++){
      const h=siteHeight(site,along(wind,u/2,v/2),across(wind,u/2,v/2)),i=v*L+u;
      if(h>fine[i])fine[i]=h;
    }
  }
  for(let v=0;v<=2*H;v++)for(let u=0;u<L;u++)if(fine[v*L+u])fine[v*L+u]*=openness(clear,u/2,v/2);
  const h=new Uint8Array(N),gx=new Int8Array(N),gy=new Int8Array(N);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const k=y*W+x,i=(2*y+1)*L+2*x+1,f=o=>fine[i+o];
    if(map.terrain[k]!==TERRAIN.SAND)continue;
    const mean=(f(0)*4+(f(-1)+f(1)+f(-L)+f(L))*2+f(-L-1)+f(-L+1)+f(L-1)+f(L+1))/16;
    h[k]=Math.min(255,Math.round(mean*UNIT));
    if(!h[k])continue;
    const cap=v=>Math.max(-127,Math.min(127,Math.round(v*UNIT)));
    gx[k]=cap((f(1)*2+f(1-L)+f(1+L)-f(-1)*2-f(-1-L)-f(-1+L))/4);
    gy[k]=cap((f(L)*2+f(L-1)+f(L+1)-f(-L)*2-f(-L-1)-f(-L+1))/4);
  }
  let key=fnv(fnv(fnv(2166136261,h),gx),gy);
  for(const site of sites){key=fnv(key,[site.t0*2]);for(const a of ['s','h','w'])key=fnv(key,site[a]);}
  return {wind,sites,h,gx,gy,key:key>>>0};
}
export function raiseDunes(state,route,roads){
  if(state.map.dune)return state.map.dune;
  return state.map.dune=duneTables(state.map,layDunes(state,route,roads));
}
// a loaded save must hold whole tables
export function validDunes(map){
  const d=map.dune;
  if(d===undefined)return true;
  const ints=(a,C)=>a instanceof C;
  return !!d&&Array.isArray(d.wind)&&d.wind.length===2&&d.wind.every(Number.isFinite)&&Number.isInteger(d.key)&&
    ints(d.h,Uint8Array)&&ints(d.gx,Int8Array)&&ints(d.gy,Int8Array)&&[d.h,d.gx,d.gy].every(a=>a.length===N)&&
    Array.isArray(d.sites)&&d.sites.length<=400&&d.sites.every(s=>s&&Number.isFinite(s.t0)&&
      [s.s,s.h,s.w].every(a=>ints(a,Int16Array)&&a.length===s.s.length&&a.length>1&&a.length<=600));
}
