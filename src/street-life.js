// Ambient actors are local to the view. Their paths respect the same map,
// gates and walkable roads as porters, but they never occupy a soldier slot,
// change household counts or consume the simulation's random stream.
import { PLAYER, MAP_W } from './defs.js';
import { findPath, isWalkable, isHuman, purseOf, tileHash, foe } from './core.js';
import { herd } from './herd.js';

const SERVICES = new Set(['market','bathhouse','garden','chapel','chaikhana','cathedral','university','madrasa','well','bazaar','shahizinda','kalyan']);
const STOPS = new Set(['stockpile','granary','stables','mercpost','greatgate','gatehouse','keep']);
const MARKETS = new Set(['market','bazaar']);
const YARDS = new Set(['hovel','datefarm','wheatfarm','goatfarm','granary','garden']);
const east=[[1,0],[0,1],[-1,0],[0,-1]];
const range = (x,y,b)=>Math.hypot(x-b.x-b.w*.5,y-b.y-b.h*.5);
const near = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const mix = (a,b,v)=>a+(b-a)*v;
const clamp = x=>Math.max(0,Math.min(x,1));
const smooth = x=>x*x*(3-2*x);
export function construction(b,time) {
  if(b.works!=null)return b.works;
  return b.raisedAt==null ? 1 : clamp((time-b.raisedAt)/(2.8+.63*(b.w+b.h)));
}
export function frontage(s,b) {
  // Start close to the entrance. Favour a street if there is one alongside.
  let score=Infinity, point=null;
  for (let j=-1;j<=b.h;j++) for (let i=-1;i<=b.w;i++) {
    if (i!==-1 && i!==b.w && j!==-1 && j!==b.h) continue;
    const x=b.x+i+.5,y=b.y+j+.5;
    if (!isWalkable(s,x,y,b.owner)) continue;
    const access=s.buildings.get(s.map.occ[Math.floor(x)+MAP_W*Math.floor(y)]);
    const side=[j===b.h,i===b.w,j===-1,i===-1][b.rot||0];
    const d=range(x,y,b)-(side ? .65 : 0)-(access?.road?1.8:0);
    if (d<score) { score=d; point={x,y}; }
  }
  return point;
}

export function streetRoute(s,from,to) {
  const a=frontage(s,from), b=frontage(s,to);
  if (!a || !b || from.owner!==to.owner) return;
  const path=findPath(s,a.x,a.y,b.x,b.y,{owner:from.owner,porter:true});
  if (!path?.length || path.length>56) return;
  let length=0;
  const points=[{...a,d:0}];
  for (const [x,y] of path) {
    const prev=points.at(-1);
    length+=Math.hypot(x-prev.x,y-prev.y);
    points.push({x,y,d:length});
  }
  return {points,length,owner:from.owner,from:from.id,to:to.id};
}

// Travel by distance, smoothing headings through corners. Two lanes of
// pedestrians pass to their right. A caravan follows a common centreline.
export function along(route,d,forward=true,offset=0) {
  const {points,length}=route;
  d=Math.max(0,Math.min(length,d));
  let i=1;
  while (i<points.length-1 && points[i].d<d) i++;
  const a=points[i-1], b=points[i], f=(d-a.d)/(b.d-a.d);
  const x=mix(a.x,b.x,f), y=mix(a.y,b.y,f);
  const ahead=points[i+1], back=points[i-2];
  let dx=b.x-a.x,dy=b.y-a.y;
  if (f>.55 && ahead) {
    const t=.5*smooth((f-.55)/.45);
    dx=mix(dx,ahead.x-b.x,t); dy=mix(dy,ahead.y-b.y,t);
  } else if (f<.45 && back) {
    const t=.5*smooth(1-f/.45);
    dx=mix(dx,a.x-back.x,t); dy=mix(dy,a.y-back.y,t);
  }
  const dir=Math.atan2(dy,dx)+(forward?0:Math.PI);
  return {x:x-offset*Math.sin(dir),y:y+offset*Math.cos(dir),dir};
}
// Set off and arrive over RAMP seconds, within the same total time. The feet follow the distance, so they never slide.
const RAMP=.34;
export function paced(t,time,length) {
  const v=length/(time-RAMP);
  if (t>=time) return length;
  if (t<RAMP) return v*t*t/(2*RAMP);
  const left=time-t;
  return left<RAMP ? length-v*left*left/(2*RAMP) : v*(t-RAMP/2);
}
// How much of the walk shows: eased in from, and back out to, the standing pose.
export const gaitAt=(t,time)=>smooth(clamp(Math.min(t,time-t)/RAMP));
export function traveller(route,t,speed,wait,offset=0) {
  const move=route.length/speed, half=move+wait;
  const cur=(t%(2*half)+2*half)%(2*half), out=cur<half;
  const time=cur%half, travel=paced(time,move,route.length);
  // While turning round he steps across to the other lane, so the way back starts where he stands.
  const turn=smooth(clamp((time-move-wait+.8)/.8));
  const point=along(route,out?travel:route.length-travel,out,offset*(1-2*turn));
  point.dir+=turn*Math.PI;
  point.walk=time<move;
  point.gait=point.walk?gaitAt(time,move):.75*Math.sin(Math.PI*turn);
  point.stride=travel+(out?0:route.length)+.82*turn;
  return point;
}
export function trafficCount(s,owner) {
  const p=isHuman(s,owner)?purseOf(s,owner)?.pop:s.ais?.[owner];
  return Math.min(20,Math.floor(((p?.workers||0)+(p?.idle||0))/2));
}

export const chases=count=>count>=11?2:count>=4?1:0;

// Where a worker is drawn at his bench, in the model's own frame like economy.js WORK_SPOTS: those decide the walk and
// must not change with the picture; these put him in front of the anvil, on the rug, clear of the hanging block.
const STANCES = {
  fletcher:   { x: -.46, y: .42, dir: 1.05 },        // kneels on the rug beside the bench, carving
  spearmaker: { x: -.05, y: .3, dir: Math.PI },      // facing the anvil
  chaikhana:  { x: 1.08, y: -.4, dir: Math.PI/2 },   // on the walk before the teahouse wall, serving the pavilion
  quarry:     { x: .01, y: -.12, dir: -Math.PI/2 },  // at the rock face, out from under the crane's load
};
// The milker squats at the flank of the nearest goat, on the side he came from, instead of inside her.
const milking={};
function milker(b,u) {
  const a=(b.rot||0)*Math.PI/2, c=Math.cos(a), n=Math.sin(a), dx=u.x-b.x-b.w/2, dy=u.y-b.y-b.h/2;
  const x=dx*c-dy*n, y=dx*n+dy*c;
  let best=null, d=.8;
  for (const g of herd) { const r=Math.hypot(g.x-x,g.z-y); if (r<d) { d=r; best=g; } }
  if (!best) return null;
  const px=Math.cos(best.yaw), pz=-Math.sin(best.yaw), k=((x-best.x)*px+(y-best.z)*pz<0?-1:1)*.36;
  milking.x=best.x+px*k; milking.y=best.z+pz*k; milking.dir=Math.atan2(-pz*k,-px*k);
  return milking;
}
export function stance(b,out,u) {
  const p=b && (b.type==='goatfarm' && u ? milker(b,u) : STANCES[b.type]);
  if (!p) return false;
  const a=(b.rot||0)*Math.PI/2, c=Math.cos(a), n=Math.sin(a);
  out.x=b.x+b.w/2+p.x*c+p.y*n; out.y=b.y+b.h/2-p.x*n+p.y*c; out.dir=p.dir-a;
  return true;
}
// The way to work or into town can lead straight over the campfire. Draw the walker on an arc round the stones instead:
// his advance stays the same, he only steps aside, to the side he was already on.
const PIT=.76;
export function skirt(u,fire,out) {
  const ex=u.x-fire.x-.5, ey=u.y-fire.y-.5;
  if (ex*ex+ey*ey>=PIT*PIT) return false;
  const c=Math.cos(u.dir), n=Math.sin(u.dir), ahead=ex*c+ey*n, side=ey*c-ex*n;
  const wide=(side<0?-1:1)*Math.sqrt(PIT*PIT-ahead*ahead);
  out.x=fire.x+.5+ahead*c-wide*n; out.y=fire.y+.5+ahead*n+wide*c; out.dir=u.dir;
  return true;
}
const paved=(s,x,y)=>s.buildings.get(s.map.occ[Math.floor(x)+MAP_W*Math.floor(y)])?.type==='road';
// Three clear tiles in a row beside the house for a ball game, off the paving: the caravan comes along there.
export function playSpace(s,b) {
  const open=(x,y)=>isWalkable(s,x,y,b.owner) && !paved(s,x,y);
  for (let j=b.h;j>=-1;j--) for (let i=-1;i<=b.w;i++) {
    if (i!==-1 && i!==b.w && j!==-1 && j!==b.h) continue;
    const x=b.x+i+.5,y=b.y+j+.5;
    if (!open(x,y)) continue;
    for (const [dx,dy] of east) if (open(x+dx,y+dy) && open(x+2*dx,y+2*dy)) return {x,y,dx,dy,owner:b.owner,site:b.id};
  }
}

function neighbourhood(s,o) {
  const n={homes:[],stops:[],social:[],markets:[],yards:[],owner:o,keep:s.buildings.get(s.keepId[o])};
  if (!n.keep) return n;
  for (const b of s.buildings.values()) {
    if (b.owner!==o || b.fire) continue;
    if (b.type==='hovel') n.homes.push(b);
    if (STOPS.has(b.type)) n.stops.push(b);
    if (MARKETS.has(b.type)) n.markets.push(b);
    if (SERVICES.has(b.type)) n.social.push(b);
    if (YARDS.has(b.type)) n.yards.push(b);
  }
  n.homes.push(n.keep);
  if (!n.social.length) n.social=n.stops.filter(b=>b!==n.keep);
  return n;
}

export function cityWalks() {
  let world, nav, refreshAt=0, plans=[], time=0;
  const routes=new Map(), caravanTime=new Map();
  function clear() { routes.clear(); caravanTime.clear(); plans=[]; world=null; nav=-1; time=0; refreshAt=0; }
  function refresh(s) {
    nav=s.navVersion; refreshAt=time+2.5;
    plans=s.lords.map(l=>neighbourhood(s,l.owner));
    for (const n of plans) {
      if (!n.keep) continue;
      n.count=trafficCount(s,n.owner);
      n.play=n.count>=3 ? n.yards.filter(b=>b.type==='garden' || b.type==='hovel').map(b=>playSpace(s,b)).find(Boolean) : null;
      n.hens=n.yards.filter(b=>b.id!==n.play?.site).slice(0,3).map(b=>frontage(s,b)).filter(Boolean);
      n.danger=false;
      for (const u of s.units.values()) if (u.kind!=='peasant' && foe(s,n.owner,u.owner) && range(u.x,u.y,n.keep)<16) { n.danger=true; break; }
    }
    for (const [k,r] of routes) {
      if (!r || !s.buildings.has(r.from) || !s.buildings.has(r.to) ||
          r.points.some(p=>!isWalkable(s,p.x,p.y,r.owner))) routes.delete(k);
    }
  }
  function frame(s,dt,day,budget,draw) {
    if (world!==s) { clear(); world=s; }
    time+=dt;
    if (time>=refreshAt || nav!==s.navVersion) refresh(s);
    // Stagger the path work across frames when loading a large city.
    function route(a,b) {
      const key=a.id+'/'+b.id;
      if (!routes.has(key) && budget>0) { budget--; routes.set(key,streetRoute(s,a,b) || null); }
      return routes.get(key);
    }
    const showDay=day>.32 && !(s.storm>s.time);
    for (const n of plans) {
      if (!n.keep || n.danger) continue;
      const o=n.owner;
      if (n.markets.length && n.stops.length) {
        const market=n.markets[0];
        let depot=null,d=0;
        for (const b of n.stops) {
          const dist=near(b,market);
          if (dist>d && dist<44) { d=dist; depot=b; }
        }
        const path=depot && route(depot,market);
        const arrived=caravanTime.get(o)??-40;
        if (path && path.length>2 && (showDay || time-arrived<25)) {
          const speed=.83, period=path.length/speed+4;
          const t=time+period*.58;
          const extra=s.pacts?.some(p=>(p.kind==='trade'||p.kind==='water') && (p.from===o||p.to===o));
          const size=Math.min(Math.floor(path.length/1.35),1+Number(n.count>=6)+Number(extra || time-arrived<25));
          // The guide turns at each end. Followers turn in place without
          // crossing or piling up while the merchant is unloading.
          const span=size*1.35, run=Math.max(.4,path.length-span), leg=run/speed;
          const part=(t%(2*(leg+4)))/(leg+4), out=part<1;
          const tm=(part%1)*(leg+4), move=paced(tm,leg,run), wait=Math.max(0,tm-leg);
          for (let i=0;i<=size;i++) {
            const pos=along(path,(out?move:run-move)+i*1.35,out,0);
            const turn=smooth(clamp((wait-2-.12*i)*.8));
            pos.dir+=turn*Math.PI;
            pos.walk=tm<leg; pos.stride=move+.5*turn;
            pos.gait=pos.walk?gaitAt(tm,leg):.7*Math.sin(Math.PI*turn);
            if (i===size) draw.person(o,pos,'merchant',i);
            else draw.camel(o,pos,i);
          }
        }
      }
      if (!n.social.length && !n.yards.length) continue;
      const count=n.social.length ? Math.floor(n.count*(showDay?1:.26)) : 0;
      for (let i=0;i<count;i++) {
        const a=n.homes[i%n.homes.length], b=n.social[(i+o+Math.floor(i/n.homes.length))%n.social.length];
        if (a===b || near(a,b)>35) continue;
        const path=route(a,b);
        if (!path || path.length<1.6) continue;
        const phase=tileHash(a.id,i+1), speed=.84+.39*phase;
        const pos=traveller(path,time+phase*39,speed,2.4+3*phase,.12);
        draw.person(o,pos,'walker',i);
      }
      // Two children at a time chase each other through the streets, stop to catch their breath, and race back.
      if (showDay && n.social.length) for (let i=0;i<chases(n.count);i++) {
        const a=n.homes[i%n.homes.length], b=n.social[(i+o+Math.floor(i/n.homes.length))%n.social.length];
        const path=a!==b && near(a,b)<=35 && route(a,b);
        if (!path || path.length<3) continue;
        for (let k=0;k<2;k++) {
          const pos=traveller(path,time+61*tileHash(b.id,i+7)-.52*k,1.32,4.2,k?-.1:.16);
          pos.run=true;
          draw.person(o,pos,'child',2*i+k);
        }
      }
      if (showDay) {
        if (n.play) draw.play(n.play,time+n.play.site);
        for (let i=0;i<n.hens.length;i++) draw.hen(n.hens[i],time+i*5.7);
        draw.birds(n.yards[0]||n.keep,time+o*12);
      }
    }
  }
  return { frame, clear, caravan(owner=PLAYER){caravanTime.set(owner,time);}, get routes(){return routes;} };
}

// Two hens scratch about a doorstep: a few steps along a ring, a stop, some pecks, on again. Heading follows the ring,
// and the feet follow the ground covered. out: {dx, dz, dir, step, peck} for hen i at time t.
export function henStep(out,t,i) {
  const T=3.1+.7*i, f=t/T+i*.37, n=Math.floor(f), u=f-n;
  const go=clamp(u/.42), r=.12+.05*i, arc=.95;
  const a=(n+smooth(go))*arc*(i?-1:1);
  out.dx=(i?.26:-.26)+r*Math.cos(a); out.dz=r*Math.sin(a);
  out.dir=a+(i?-1:1)*Math.PI/2;
  out.step=go<1 ? Math.sin(smooth(go)*arc*r/.03)*Math.sin(Math.PI*go) : 0;
  const p=(u-.48)/.46;
  out.peck=p>0&&p<1 ? Math.max(0,Math.sin(p*Math.PI*(4+2*i)))**2*Math.min(1,Math.sin(Math.PI*p)*3) : 0;
  return out;
}

// Places round the campfire. Everyone keeps his place while others come and go; the first few already close the circle.
export const CIRCLE=18;
export function circlePlace(out,i) {
  const ring=i<9?0:1, a=(((i%9)*4)%9+ring*.5)/9*Math.PI*2+.3+(tileHash(i,41)-.5)*.2;
  const r=(ring?1.42:.97)+(tileHash(i,17)-.5)*.13;
  out.dx=Math.cos(a)*r; out.dz=Math.sin(a)*r; out.dir=a+Math.PI+(tileHash(i,29)-.5)*.5;
  return out;
}

// Inverse kinematics for a pacing dromedary. Both legs on the same side
// swing together. The foot stays planted during stance while the torso moves.
// Fore knees bend forward and the hind hocks bend back.
export function camelLeg(phase,back,moving,height=.41) {
  const f=(phase+(back ? .065 : 0))%1;
  const stance=f<.6, swing=(f-.6)/.4;
  const x=moving ? stance ? .138-.46*f : -.138*Math.cos(Math.PI*swing) : back?-.026:.012;
  const lift=moving && !stance ? .072*Math.sin(Math.PI*swing) : 0;
  const y=height-lift-.024, a=.224,b=.196;
  const d=Math.min(a+b-.00001,Math.hypot(x,y));
  const tilt=Math.atan2(x,y), arc=Math.acos(Math.max(-1,Math.min(1,(a*a+d*d-b*b)/(2*a*d))));
  const hip=tilt+(back?-arc:arc), kneeX=Math.sin(hip)*a, kneeY=height-Math.cos(hip)*a;
  const shin=Math.atan2(x-kneeX,kneeY-lift-.024);
  return {x,lift,hip,kneeX,kneeY,shin};
}
