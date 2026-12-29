// The hands beside the trades: two sawyers at the woodcutter's great saw, a man on the wheel of the quarry's crane, another at the
// mine's windlass, one behind its sledge, one at the well sweep; and the people who come and go at the homes, the keeps and the
// monuments. They are only drawn (render-life.js): the game counts none of them, and nothing here touches its rules.
// Places are in the units of the models, ten to a tile, from the middle of the plot: x east, z south, h up, before the building
// is turned. A man's own measures are in his height.
import { turnAt } from './hoist.js';

const smooth=k=>k*k*(3-2*k),unit=k=>Math.max(0,Math.min(1,k));

export const SIZE=1.3, TALL=7.8;            // workers are drawn this large (US in render.js), and are this many model units tall

// ---------------------------------------------------------------- the ways to hold a thing, for armBender in porter.js
const both=(side,up,ahead)=>({R:[side,up,ahead],L:[side,up,ahead]});
const stroke=f=>[-1,0,1].map(f);            // three frames of a movement there and back; the straight line between them is the saw's
// Hand over hand along a rim: each hand holds on over half the round, then goes back up, clear of the rim, to take hold again.
// ahead and up place the axle, r the rim; angles are above the level of the axle on the man's side.
export const RIMS={
  wheel:{ahead:.66,up:.72,r:.404,from:.33,to:-.44,side:.086},
  winch:{ahead:.345,up:.378,r:.118,from:1.2,to:-.25,side:.045},
};
const ROUND=6;
const along=({ahead,up,r,side},a,off=0)=>[side,up+r*Math.sin(a),ahead-r*Math.cos(a)-off];
function handOver(rim,lean){
  const hand=u=>{
    u%=1;if(u<.5)return along(rim,rim.from+(rim.to-rim.from)*u*2);
    const k=u*2-1;return along(rim,rim.to+(rim.from-rim.to)*k*k*(3-2*k),.055*Math.sin(Math.PI*k));
  };
  const way=u=>{const [,up,ahead]=hand(u),y=up-rim.up,z=rim.ahead-ahead,d=Math.hypot(y,z);return [0,z/d,y/d];}; // the rim where he has it
  return Array.from({length:ROUND},(_,i)=>({bar:{R:way(i/ROUND),L:way(i/ROUND+.5)},lean,bow:1.1,R:hand(i/ROUND),L:hand(i/ROUND+.5)}));
}
export const SAW={up:.0745,ahead:.049};     // half a stroke of the great saw, seen by the man above and the man below
// bar: the way the thing in his fists runs [in to his middle, up, ahead]. Without one his hands stay open.
export const LABOUR={
  saw:{base:'idle',keys:stroke(k=>({bar:[1,0,0],lean:.12,bow:1,...both(.10,.492+SAW.up*k,.262-SAW.ahead*k)}))},
  sawlow:{base:'craft0',keys:stroke(k=>({bar:[1,0,0],lean:-.04-.03*k,...both(.10,.44+SAW.up*k,.297+SAW.ahead*k)}))},
  rip:{base:'idle',keys:stroke(k=>({bar:[0,-.34,.94],lean:.12,bow:1,R:[.012,.45+.069*k,.205+.015*k],L:[.012,.45+.069*k,.255+.015*k]}))},
  haul:{base:'idle',keys:handOver(RIMS.wheel,.04)},
  wind:{base:'idle',keys:handOver(RIMS.winch,.3)},
  // a bucket of water thrown at a fire (bucket-chain.js): held before him, drawn back, swung up, and the water is gone at the third frame
  heave:{base:'idle',keys:[[.02,.46,.17],[.18,.47,.12],[.10,.52,.25],[-.03,.68,.30],[-.05,.70,.29]].map(([lean,up,ahead])=>({lean,bow:.8,...both(.09,up,ahead)}))},
  dip:{base:'idle',keys:stroke(k=>({bar:[0,1,0],lean:0,bow:1,R:[.012,.60+.141*k,.25],L:[.012,.53+.141*k,.25]}))},
};

// ---------------------------------------------------------------- the workplaces
// Each: where he stands, the way he faces [x, z], his frames, and drive(rec, out, time), which reads the clock of the moving
// part and writes out.at, the place between the frames, or out.pushed, how far his load has gone, in tiles. dust, chips, pours:
// where something falls. at: only while the work itself
// goes on; the others are there as long as the building has its hands.
const swing=(s,out)=>{out.at=1+s;return out;}; // never past the last frame
const turned=(rim,angle,out)=>{out.at=ROUND*angle/(2*(rim.from-rim.to));return out;};
// Where the blade meets the timber, shared by the sawdust and the sound source.
export const SAW_CUT={woodcutter:[3.5,4.9,6.0],siegeworks:[9.65,3.55,-2.05]};
export const STATIONS={
  woodcutter:[
    {x:-.62,z:6.0,h:5.05,face:[1,0],set:'saw',drive:(r,o)=>swing(sawing(r),o)},
    {x:7.2,z:6.0,h:.28,face:[-1,0],set:'sawlow',drive:(r,o)=>swing(sawing(r),o),dust:SAW_CUT.woodcutter}],
  quarry:[
    {x:5.09,z:1.585,h:.5,face:[.5,-.866],set:'haul',drive:(r,o)=>turned(RIMS.wheel,turnAt(r.hoist?.lift||0),o)},
    {x:.2,z:7.2,h:.45,face:[-1,0],set:'craft@knife',drive:(r,o,t)=>{o.at=t/1.25*ROUND;return o;},chips:[-1.5,1.9,7.2]}],
  ironmine:[
    {x:-7.4,z:-7.89,h:8.15,face:[0,1],set:'wind',drive:(r,o)=>turned(RIMS.winch,-(r.wound||0),o)},
    {x:-1.9,z:9.35,h:.05,face:[0,-1],set:'push',drive:(r,o)=>{o.pushed=r.sledge||0;return o;}}],
  datefarm:[{x:-2.35,z:5.35,h:.14,face:[0,1],set:'dip',drive:(r,o)=>swing(r.well?.rise||0,o),pours:[-3.2,2.5,7.3]}],
  siegeworks:[{x:11.2,z:-2.05,h:4.1,face:[-1,0],set:'rip',at:true,drive:(r,o)=>swing(sawing(r),o),dust:SAW_CUT.siegeworks}],
};
export const sawing=rec=>rec.stroke?Math.sin(rec.stroke.t)*rec.stroke.rate:0;

// Return the direction of a new stroke once. A saw bites at the turn of
// the handle. A winch or sledge only sounds after the slack is taken up.
export function driveTool(c,sp,working,dt){
  const stroke=sp.motion==='stroke',before=c.t;
  c.rate+=((working?1:0)-c.rate)*Math.min(1,dt*(stroke?.9:.6));
  c.t+=dt*sp.speed*c.rate;
  if(!working||c.rate<.55||dt===0)return 0;
  const phase=stroke?.5:-.2,beat=Math.floor(c.t/Math.PI+phase);
  return Math.floor(before/Math.PI+phase)===beat?0:beat%2?-1:1;
}

// ---------------------------------------------------------------- the well sweep of the date grove
// Down with the skin, a moment under water, up, over the trough, and a breath. rise runs from -1 (in the water) to 1 (at the
// trough); tip tilts the skin.
export const WELL={down:1.7,fill:.8,up:2.3,pour:1.7,rest:.9,low:-1.3,high:.9};
const LAP=WELL.down+WELL.fill+WELL.up+WELL.pour+WELL.rest;
export function drawWater(w,dt,going){
  const {down,fill,up,pour}=WELL,home=down+fill+up+pour;
  const wasPouring=w.pouring;
  if(going||w.t<home)w.t=(w.t+dt)%LAP;      // left at the trough, never in the water
  const t=w.t;
  w.rise=t<down?1-2*smooth(t/down):t<down+fill?-1:t<down+fill+up?2*smooth((t-down-fill)/up)-1:1;
  const p=(t-down-fill-up)/pour;w.tip=p>0&&p<1?Math.sin(Math.PI*unit(p))**.7:0;
  w.full=t>down+fill*.5&&p<.35;
  w.pouring=w.full&&w.tip>.35;
  w.beginPour=wasPouring===false&&w.pouring&&dt>0;
  return w;
}
export const newWell=seed=>({t:seed%1*LAP,rise:0,tip:0});
// How far the skin hangs above the place it was modelled in, in model units.
export const skinLift=rise=>(WELL.high+WELL.low)/2+(WELL.high-WELL.low)/2*rise;
// The angle of the sweep that brings its tip that much higher; tip: from the pivot to the tip [x, y].
export function sweepAngle(lift,[x,y]){
  const r=Math.hypot(x,y);return Math.atan2(y,-x)-Math.asin(Math.max(-1,Math.min(1,(y+lift)/r)));
}

// m: the mesh of a moving part, sp: its entry in SPECS. The cord slants a little so that the skin stays over the shaft.
export function hangSkin(m,sp,w){
  const lift=skinLift(w.rise),angle=sweepAngle(lift,sp.tip);
  if(sp.role==='sweep'){m.quaternion.setFromAxisAngle(sp.axis,angle);return;}
  const [x,y]=sp.tip,aside=(x*Math.cos(angle)-y*Math.sin(angle)-x)/10;
  m.position.copy(sp.pivot);m.position.y+=lift/10;
  if(sp.role==='cord'){m.position.x+=aside;m.quaternion.setFromAxisAngle(sp.axis,-Math.atan2(aside*10,4.2));}
  else m.quaternion.setFromAxisAngle(sp.axis,-1.35*w.tip);
}

// ---------------------------------------------------------------- the public scales of the market
// The angle of the beam: every few seconds something is laid in a pan or taken out of it, the beam tips, swings past and comes to rest.
export function weighing(time){
  const every=7,n=Math.floor(time/every),u=time-n*every,rest=k=>{const x=Math.sin(k*78.233)*43758.5453;return .26*(x-Math.floor(x))-.13;};
  const from=rest(n-1),to=rest(n);return to+(from-to)*Math.exp(-.75*u)*Math.cos(2.4*u);
}

// ---------------------------------------------------------------- those who come and go
// A route starts and ends behind a door, so nobody appears in the open. Numbers are places on the way [x, z, h]; an entry with
// for is a stop: seconds, the way he faces, and what he does there (a set of frames). away: seconds indoors between two rounds,
// often: how likely a round is by day and by night. n people share one route, spread over its time and side units apart.
const stop=(x,z,h,face,time,set)=>({at:[x,z,h],face,for:time,set});
const mirrored=path=>[...path,...path.slice(0,-1).reverse()];
export const ROUTES={
  hovel:[
    {size:.9,away:9,often:[.8,.12],path:[[-3,-2.2,.2],[-3,1,.2],stop(-3.8,4.3,.2,[-1,-.1],13,'craft'),[-1.2,5.3,.2],[1.9,5.3,.2],stop(3.3,4.8,.2,[1,-.1],8,'lift@tray'),[1.9,5.3,.2],[-1.2,4.4,.2],[-3,1,.2],[-3,-2.2,.2]]},
    {who:'child',size:1,run:true,away:17,often:[.7,0],path:[[-3,-2.2,.2],[-3,1.2,.2],[-1.4,3.4,.2],[-1.6,6.6,.2],stop(-.2,8.2,.15,[.3,1],4),[-2.6,7.4,.2],[-2.6,4.2,.2],[-3,1,.2],[-3,-2.2,.2]]}],
  hovel2:[
    {size:.9,away:8,often:[.8,.12],path:[[-1.6,-4,7.32],[4.6,-3.6,7.32],[7.6,-2.8,7.32],[7.6,-.7,7.3],[7,-.6,7.3],[.9,-.6,.45],[.2,1.2,.4],stop(-4.1,4.3,.4,[-1,0],9,'lift@tray'),[-3,2.2,.4],[-3,-2.4,.4]]},
    {size:.95,away:15,often:[.7,.1],path:[[-3,-2.4,.4],[-3,2.4,.4],[1.4,5.2,.4],stop(3.9,5.7,.4,[1,0],11,'pick@basket'),[1.2,6.6,.4],stop(-1.4,7.6,.4,[.2,1],6),[-3,2.4,.4],[-3,-2.4,.4]]}],
  market:[ // the fruit seller and the spice merchant come out in the morning and go in at night; the others buy, look, and walk home
    {size:1,away:4,often:[1,0],path:[[0,-7.2,.55],[0,-4,.55],[-.2,-2.2,.5],[-2.2,.2,.5],[-6.5,.7,.5],[-6.55,2.6,.5],stop(-6.75,5.35,.5,[-.1,1],16,'pick@basket'),stop(-6.45,4.35,.5,[1,.1],12),stop(-6.75,5.3,.5,[.1,1],14,'craft'),stop(-6.45,4.3,.5,[1,0],15,'pick@basket'),stop(-6.7,5.2,.5,[0,1],14),[-6.55,2.6,.5],[-6.5,.7,.5],[-2.2,.2,.5],[-.2,-2.2,.5],[0,-4,.55],[0,-7.2,.55]]},
    {size:1.02,away:4,often:[1,0],path:[[0,-7.2,.55],[0,-4,.55],[.3,-2.2,.5],[1.4,-.7,.5],[4.6,-.45,.5],[7.6,.2,.5],stop(7.9,2.4,.5,[-.1,1],15,'pick@basket'),stop(7.0,1.7,.5,[-1,.5],9),stop(7.7,2.4,.5,[0,1],17,'craft'),stop(7.0,1.6,.5,[-.6,1],10),stop(7.9,2.4,.5,[.1,1],13,'pick@basket'),[7.6,.2,.5],[4.6,-.45,.5],[1.4,-.7,.5],[.3,-2.2,.5],[0,-4,.55],[0,-7.2,.55]]},
    {size:.97,away:9,often:[.9,.1],path:[[0,-7.2,.55],[0,-4,.55],[-.6,0,.5],stop(-2.2,4.4,.5,[-1,0],9,'pick@basket'),stop(-1.9,6.2,.5,[-1,-.2],6,'lift@tray'),[-.9,7.2,.5],stop(.2,5.6,.5,[1,-.3],10),[-.2,2.2,.5],[0,-4,.55],[0,-7.2,.55]]},
    {size:1,away:14,often:[.8,.12],path:[[.3,-7.2,.55],[.2,-4,.55],[.2,1.2,.5],[.4,6.6,.5],stop(2.0,7.9,.5,[1,0],9,'pick@basket'),[.2,6.2,.5],[-.6,0,.5],[-2.2,-1.0,.5],stop(-5.2,-2.4,.5,[-.1,-1],10,'pick@basket'),[-2.2,-.9,.5],[-.2,-2.0,.5],[.2,-4,.55],[.3,-7.2,.55]]},
    {size:.64,away:18,often:[.7,0],who:'child',run:true,path:[[-.3,-7.2,.55],[-.2,-4,.55],[-.6,.4,.5],[-1.4,6.4,.5],[-.6,8.3,.5],[.5,7.4,.5],[.4,3.2,.5],stop(1.6,.9,.5,[1,-.1],5),[.4,-1.4,.5],[-.2,-4,.55],[-.3,-7.2,.55]]}],
  hovel3:[
    {size:.9,away:8,often:[.8,.15],path:[[-3,.2,.6],[-3,3,.65],stop(1.9,3.8,.6,[1,0],8,'pick@basket'),[2.2,6.9,.6],stop(5.0,7.7,.6,[1,.1],8,'pick@basket'),[1.2,6.6,.6],[-3,3.2,.65],[-3,.2,.6]]},
    {size:.98,away:13,often:[.7,.25],path:[[4.7,-2.6,.6],[3.6,.2,.6],[.6,2.4,.6],stop(-.4,6.4,.6,[1,-.4],9),stop(-4.7,6.3,.6,[-1,0],7),[-3,3.2,.65],[-3,.2,.6]]}],
  keep2:[
    {size:1,away:7,often:[.85,.3],n:2,side:1.1,path:mirrored([[0,19.4,2],[0,21.5,2],[0,23.5,1.6],stop(0,25.0,.4,[.2,1],8)])}],
  arkkeep:[
    {size:1,away:9,often:[.85,.35],n:3,side:1.6,path:mirrored([[0,15.6,8.6],[0,16,8.6],[0,23.6,3.2],[0,32.6,3.2],stop(0,40,.4,[-.2,1],7)])}],
  kalyan:[
    {size:1,away:6,often:[.8,.3],n:3,side:.9,path:[[25.2,12.1,.46],[18.5,12.1,.46],[12,8,.46],[4.4,1,.46],[4.4,-9.2,.46]]},
    {size:1,away:11,often:[.8,.3],n:2,side:.9,path:[[4.4,-9.2,.46],[4.4,-1,.46],stop(3.0,6.5,.46,[-1,.25],7),[10,16,.46],[18.5,17.7,.46],[25.2,17.7,.46]]}],
  shahizinda:[
    {size:1,away:6,often:[.85,.3],n:5,side:1.5,path:[[0,23.4,.4],[0,17.4,.4],[0,13.6,2.6],[0,5.4,2.6],[0,-2.8,7.6],stop(0,-6,7.6,[0,-1],4),[0,-8.8,7.6],[0,-16.8,12.6],[0,-25.2,12.6]]},
    {size:1,away:9,often:[.7,.2],n:2,side:1.5,path:[[0,-25.2,12.6],[0,-16.8,12.6],[0,-8.8,7.6],[0,-2.8,7.6],[0,5.4,2.6],stop(.6,9.5,2.6,[.4,1],6),[0,13.6,2.6],[0,17.4,.4],[0,23.4,.4]]}],
};
// The watchman of the Kalyan Minaret walks round under the sixteen arches of its lantern.
export const WATCH={x:-14.6,z:13.2,h:64.4,r:3.9,size:.75};
// He goes a fifth of the way round, looks out over the town for a while, and goes on.
export function watchAt(time,out){
  const lap=11,goes=6,n=Math.floor(time/lap),u=time-n*lap,k=unit(u/goes),part=Math.PI*2/5,a=(n%5+smooth(k))*part;
  out.x=WATCH.x+WATCH.r*Math.sin(a);out.z=WATCH.z+WATCH.r*Math.cos(a);out.h=WATCH.h;out.who=null;out.size=WATCH.size;
  const outward=Math.PI/2-a,gait=u<goes?Math.min(1,u/.8,(goes-u)/.8):0;
  out.dir=outward-Math.PI/2*Math.min(1,gait);out.gait=gait;out.stride=(n*part+smooth(k)*part)*WATCH.r/10;
  out.set=null;out.since=out.left=0;return out;
}

const PACE=4.5,START=.45;                   // units a second; seconds to set off or stop
const place=p=>Array.isArray(p)?p:p.at;
const compiled=new Map();
// The route cut into walks (from one stop to the next) and stops, each with its share of the time.
export function plan(route){
  let p=compiled.get(route);if(p)return p;
  const legs=[],pace=PACE*(route.run?1.9:1);let run=[place(route.path[0])],time=0;
  const walk=()=>{
    if(run.length<2)return;
    const at=[0];for(let i=1;i<run.length;i++)at.push(at[i-1]+Math.hypot(run[i][0]-run[i-1][0],run[i][1]-run[i-1][1]));
    const long=at.at(-1),lasts=long/pace+START;legs.push({run,at,long,pace,from:time,lasts});time+=lasts;
  };
  route.path.forEach((q,i)=>{
    if(i)run.push(place(q));
    if(q.for){walk();legs.push({stop:q,from:time,lasts:q.for});time+=q.for;run=[place(q)];}
  });
  walk();p={legs,time,period:time+(route.away??8)};compiled.set(route,p);return p;
}
function point(leg,s,out){
  s=Math.max(0,Math.min(leg.long,s));let i=1;while(i<leg.at.length-1&&leg.at[i]<s)i++;
  const a=leg.run[i-1],b=leg.run[i],k=(s-leg.at[i-1])/Math.max(1e-6,leg.at[i]-leg.at[i-1]);
  out.x=a[0]+(b[0]-a[0])*k;out.z=a[1]+(b[1]-a[1])*k;out.h=a[2]+(b[2]-a[2])*k;return out;
}
const ahead={},behind={},turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
function heading(leg,s){point(leg,s+.8,ahead);point(leg,s-.8,behind);return Math.atan2(ahead.z-behind.z,ahead.x-behind.x);}
// Where he is t seconds after he set out; false when he is indoors. dir is measured from east towards south, in the model.
export function routeAt(route,t,out){
  const {legs,time}=plan(route);if(t<0||t>=time)return false;
  let i=legs.length-1;while(legs[i].from>t)i--;
  const leg=legs[i],u=t-leg.from;
  if(leg.stop){
    const [x,z,h]=leg.stop.at,face=Math.atan2(leg.stop.face[1],leg.stop.face[0]),was=legs[i-1],next=legs[i+1];
    out.x=x;out.z=z;out.h=h;out.gait=0;out.stride=0;out.set=leg.stop.set;out.since=u;out.left=leg.lasts-u;
    out.dir=was?.run?turn(heading(was,was.long),face,smooth(unit(u/.6))):face;
    if(next?.run)out.dir=turn(out.dir,heading(next,0),smooth(unit(1-out.left/.6)));
    return true;
  }
  const v=leg.pace,T=leg.lasts,r=START;     // sets off, walks, stops: the speed rises and falls evenly
  const s=u<r?v*u*u/(2*r):u>T-r?leg.long-v*(T-u)**2/(2*r):v*(u-r/2);
  point(leg,s,out);out.dir=heading(leg,s);out.gait=Math.min(1,u/r,(T-u)/r);out.stride=s/10;out.set=null;
  return true;
}
// Everybody who is out of doors at one building: calls each(walker, i). hash: a number in 0..1 from two integers.
const walker={};
export function comings(routes,id,time,day,hash,each){
  let k=0;
  for(const route of routes){
    const {period}=plan(route),n=route.n||1;
    for(let i=0;i<n;i++,k++){
      const t=time+period*(hash(id,k+41)*(n>1?.6/n:1)+i/n),lap=Math.floor(t/period);
      if(hash(lap*7+k,id)>=route.often[1]+(route.often[0]-route.often[1])*day)continue;
      if(!routeAt(route,t-lap*period,walker))continue;
      if(route.side)walker.x+=route.side*(2*hash(id+lap,k+11)-1);
      walker.who=route.who;walker.size=route.size;walker.run=route.run;each(walker,k);
    }
  }
}
