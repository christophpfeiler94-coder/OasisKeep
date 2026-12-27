// Which event of the battle shows which effect. Plain functions of the event and what stands around it, so a test can walk
// through every event the simulation emits. c: {state, fx, unit(id), building(id), height(x, y) of the ground or the wall-walk
// there, foot(unit) of the soldier, surface(x, y) as in acoustics.js, top(building), burning(id)}.
import { UNITS, BUILDINGS, GATES, TOWERS } from './defs.js';
import { FLAMMABLE } from './realm.js';
import { GROUND, SAND, MORTAR } from './vfx-recipes.js';

const heavy=kind=>{const d=UNITS[kind];return !d?0:d.big||d.siege?2:d.mounted?1:0;};
export const armourOf=(kind,toss=.5)=>{
  const d=UNITS[kind];if(!d)return 'cloth';
  return d.siege?'wood':d.big?'hide':d.shield&&toss<.55?'shield':d.armor==='heavy'?'mail':'cloth';
};
export const wallOf=type=>GATES[type]||type==='palisade'||FLAMMABLE.has(type)?'wood':'stone';
export const dustOf=type=>type==='palisade'||FLAMMABLE.has(type)?[.76,.55,.36]:MORTAR;
export const boulderWeight=(state,e)=>e.treb||state.units.get(e.source)?.kind==='trebuchet'?1.5:1;

const plot=type=>BUILDINGS[type]||{w:1,h:1};
// a blow against a building: from the side the attacker stands on; a ram hits harder than an axe
function onBuilding(c,e){
  const {state}=c;let from=null,best=9;
  for(const u of state.units.values()){
    if(u.anim!=='attack')continue;const d=Math.hypot(u.x-e.x,u.y-e.y)-(u.kind==='ram'?.8:0);if(d<best){best=d;from=u;}
  }
  if(!from||best>2.6)return null;
  const l=Math.hypot(e.x-from.x,e.y-from.y)||1,dx=l>.05?(e.x-from.x)/l:Math.cos(from.dir),dy=l>.05?(e.y-from.y)/l:Math.sin(from.dir);
  const b=c.at(e.x+dx*.2,e.y+dy*.2)||c.at(e.x,e.y);return b&&{b,dx,dy,ram:from.kind==='ram',big:heavy(from.kind)>0};
}
export const EFFECTS={
  build(c,e){const b=c.building(e.id);c.fx.construct(e.x,e.y,b?.w||1,b?.h||1);},
  developed(c,e){const b=c.building(e.id);c.fx.complete(e.x,e.y,b?.w||2,b?.h||2,b?c.top(b):1);},
  upgrade(c,e){const b=c.building(e.id);if(b)c.fx.crown(b.x+b.w/2,b.y+b.h/2,b.w,b.h,c.top(b));},
  repair(c,e){const b=c.at(e.x,e.y);c.fx.repair(e.x,e.y,b?.w||1,b?.h||1,b?c.top(b):1);},
  destroyed(c,e){const p=plot(e.btype);c.fx.collapse(e.x,e.y,TOWERS[e.btype]||e.btype==='keep'?2.6:Math.max(.5,p.w*.55),p.w,p.h,dustOf(e.btype),c.ground(e.x,e.y));if(c.burning(e.id))c.fx.scorch(e.x,e.y,Math.max(p.w,p.h)*1.7,45);},
  demolish(c,e){const p=plot(e.btype);c.fx.collapse(e.x,e.y,p.w*.3,p.w*.8,p.h*.8,dustOf(e.btype),c.ground(e.x,e.y));},
  mine(c,e){c.fx.collapse(e.x,e.y,.9,1.4,1.4,SAND,0);c.fx.boulderImpact(e.x,.05,e.y,1.3,'sand');},
  sapping(c,e){c.fx.dust(e.x,.1,e.y,6,1.1,.6);},ladder(c,e){c.fx.dust(e.x,.1,e.y,5,.9,.5);},resupply(c,e){c.fx.dust(e.x,.1,e.y,5,.9,.5,MORTAR);},
  dug(c,e){c.fx.dust(e.x+.5,.1,e.y+.5,4,.7,.5);},
  dock(c,e){c.fx.dust(e.x,1.1,e.y,7,.9,.6,MORTAR);},
  ignite(c,e){const b=c.building(e.id);c.fx.ignite(e.x,b?.type==='pitch'?.05:(b?c.top(b):1)*.55,e.y,b?Math.min(2.4,b.w):1);},
  doused(c,e){const b=c.at(e.x,e.y);c.fx.doused(e.x,e.y,b?.w||2,b?.h||2,b?c.top(b):1);},
  splash(c,e){const b=c.building(e.id),w=b?.w||1,h=b?.h||1,to=(b?Math.min(1.1,c.top(b)*.55):.5)+c.ground(e.x,e.y);c.fx.bucketful(e.x,c.ground(e.x,e.y)+.55,e.y,Math.cos(e.dir),Math.sin(e.dir),.55+.12*Math.max(w,h),to);},
  oil(c,e){const [x,y]=e.from||[e.x,e.y];c.fx.pour(x+(e.x-x)*.35,Math.max(.9,c.height(x,y))+.35,y+(e.y-y)*.35,e.x,e.y,c.ground(e.x,e.y));},
  hit(c,e){
    const t=e.target&&c.unit(e.target);
    if(t){const h=c.foot(t)+(UNITS[t.kind].big?.8:UNITS[t.kind].mounted?.6:.42),dx=-Math.cos(t.dir||0),dy=-Math.sin(t.dir||0);
      c.fx.strike(armourOf(t.kind,c.fx.toss?.()??Math.random()),e.x-dx*.18,h,e.y-dy*.18,dx,dy,1);return;}
    const w=onBuilding(c,e);
    if(w){const what=wallOf(w.b.type),x=e.x-w.dx*.06,y=e.y-w.dy*.06;if(w.ram||w.big)c.fx.batter(what,x,.42,y,w.dx,w.dy);else c.fx.strike(what,x,.45,y,w.dx,w.dy,1);return;}
    c.fx.footfall(c.surface(e.x,e.y),e.x,e.y,0,2,2);    // trodden under an elephant's feet
  },
  block(c,e){c.fx.strike('shield',e.x,c.height(e.x,e.y)+.45,e.y,0,0,1.2);},
  parry(c,e){c.fx.strike('steel',e.x,c.height(e.x,e.y)+.55,e.y);},
  charge(c,e){let from=null,d=3;for(const u of c.state.units.values())if(u.owner===e.owner&&UNITS[u.kind].mounted){const q=Math.hypot(u.x-e.x,u.y-e.y);if(q<d){d=q;from=u;}}
    c.fx.charge(e.x,c.ground(e.x,e.y),e.y,from?Math.cos(from.dir):0,from?Math.sin(from.dir):0,(GROUND[c.surface(e.x,e.y)]||GROUND.sand).col);},
  brace(c,e){c.fx.brace(e.x,c.ground(e.x,e.y),e.y,0,0);},
  death(c,e){c.fx.death(e.x,e.y,c.height(e.x,e.y),heavy(e.kind),(GROUND[c.surface(e.x,e.y)]||GROUND.sand).col);if(UNITS[e.kind]?.siege)c.fx.debris(e.x,.5,e.y,14,2.4,[.42,.27,.15]);},
  drum(c,e){c.fx.beat(e.x,c.height(e.x,e.y),e.y,e.stroke);},
  horn(c,e){c.fx.horn(e.x,c.height(e.x,e.y),e.y);},
  promoted(c,e){c.fx.promoted(e.x,c.height(e.x,e.y),e.y);},
  heal(c,e){const [x,y]=e.at;c.fx.healMote(x,c.height(x,y),y);if(e.from)c.fx.tend(e.from[0],c.height(...e.from),e.from[1]);},
  whirl(c,e){c.fx.whirl(e.x,c.height(e.x,e.y),e.y,e.r);},
  pack(c,e){const u=c.unit(e.id);if(u)c.fx.launch(u.x,c.ground(u.x,u.y),u.y,Math.cos(u.dir),Math.sin(u.dir),1);},
  deliver(c,e){if(e.res==='gold')c.fx.coins(e.x,.5,e.y,3,.2);else c.fx.dot(e.x,.5,e.y,c.colour(e.res),3);},
  caravan(c,e){for(let k=0;k<5;k++)c.fx.coins(e.x+(k%3-1)*.8,1.2+(k>>1)*.3,e.y+((k+1)%3-1)*.8,3,.5);},
};
// Events that rightly show nothing of their own here, and why.
export const SILENT={
  arrow:'flies through stepArrows in render.js',boulder:'flies through stepArrows in render.js',surrender:'the soldier kneels (drawFallen)',
  rout:'he turns and runs: his own feet raise the dust',board:'he climbs up',month:'the calendar',advise:'a message',story:'a message',wave:'a message',
  letter:'a message',research:'a message',storm:'the weather itself',rain:'the weather itself',snow:'the weather itself',locusts:'a message',greened:'the ground itself turns green',
};

export function showEvent(c,e){const f=EFFECTS[e.type];if(!f)return false;f(c,e);return true;}
