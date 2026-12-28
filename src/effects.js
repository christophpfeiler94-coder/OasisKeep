// Which event of the battle shows which effect. Plain functions of the event and what stands around it, so a test can walk
// through every event the simulation emits. c: {state, fx, unit(id), building(id), height(x, y) of the ground or the wall-walk
// there, foot(unit) of the soldier, surface(x, y) as in acoustics.js, top(building), burning(id)}.
import { UNITS, BUILDINGS, GATES, TOWERS } from './defs.js';
import { FLAMMABLE } from './realm.js';
import { BUCKET_FLIGHT, GROUND, SAND, MORTAR } from './vfx-recipes.js';

const heavy=kind=>{const d=UNITS[kind];return !d?0:d.big||d.siege?2:d.mounted?1:0;};
export const armourOf=(kind,toss=.5)=>{
  const d=UNITS[kind];if(!d)return 'cloth';
  return d.siege?'wood':d.big?'hide':d.shield&&toss<.55?'shield':d.armor==='heavy'?'mail':'cloth';
};
export const wallOf=type=>GATES[type]||type==='palisade'||FLAMMABLE.has(type)?'wood':'stone';
export const dustOf=type=>type==='palisade'||FLAMMABLE.has(type)?[.76,.55,.36]:MORTAR;
export const boulderWeight=(state,e)=>e.treb||state.units.get(e.source)?.kind==='trebuchet'?1.5:1;

const plot=type=>BUILDINGS[type]||{w:1,h:1};
// Sound and picture agree on the material even after a lethal hit. The
// guard event is the only time a raised shield actually took the blow.
export function contactMaterial(e,unit){
  if(e.type==='parry')return 'steel';
  if(e.type==='block')return 'shield';
  if(e.btype)return wallOf(e.btype);
  return e.target?armourOf(e.kind||unit?.kind,1):'ground';
}
export const battering=e=>!!e.btype&&heavy(e.attacker)===2;

// Keep the hiss on the same clock as the spray, including pauses and fast
// playback. The sound still lands with particles switched off.
export function bucketLandings(){
  const pending=[];
  return {
    mark(x,y,h){if(pending.length<32)pending.push({x,y,h,left:BUCKET_FLIGHT});},
    step(dt,audio,cam){
      if(!pending.length||dt<=0)return;
      let closest,dist=Infinity;
      for(let i=pending.length-1;i>=0;i--){
        const p=pending[i];
        if((p.left-=dt)>1e-8)continue;
        const d=(cam.x-p.x)**2+(cam.y-p.y)**2;
        if(d<dist){dist=d;closest=p;}
        pending[i]=pending[pending.length-1];
        pending.pop();
      }
      if(closest)audio?.quench(closest.x,closest.y,closest.h);
    },
    clear(){pending.length=0;},
  };
}

function contact(c,e){
  const u=c.unit(e.target||e.id),what=contactMaterial(e,u);
  const length=Math.hypot(e.dx||0,e.dy||0);
  const dx=length?e.dx/length:-Math.cos(u?.dir||0),dz=length?e.dy/length:-Math.sin(u?.dir||0);
  if(what==='ground'){
    c.fx.footfall(c.surface(e.x,e.y),e.x,e.y,0,2,2);
    return;
  }
  if(e.btype){
    const x=e.x-dx*.06,z=e.y-dz*.06;
    if(battering(e))c.fx.batter(what,x,.42,z,dx,dz);
    else c.fx.strike(what,x,.45,z,dx,dz);
    return;
  }
  const d=UNITS[e.kind||u?.kind],offset=what==='steel'?.34:what==='shield'?.24:.15;
  const y=(u?c.foot(u):c.height(e.x,e.y))+(d?.big?.8:d?.mounted?.65:what==='steel'?.55:.44);
  c.fx.strike(what,e.x-dx*offset,y,e.y-dz*offset,dx,dz,e.arrow?.7:1);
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
  burrow(c,e){c.fx.dust(e.x,c.ground(e.x,e.y)+.1,e.y,16,1.7,.9);},
  erupt(c,e){const h=c.ground(e.x,e.y);c.fx.dust(e.x,h+.2,e.y,26,2.4,1.3);for(let i=0;i<14;i++)c.fx.work('earth',e.x+Math.cos(i*2.4)*.5,h+.25,e.y+Math.sin(i*2.4)*.5,i*2.4);},
  cavein(c,e){const h=c.ground(e.x,e.y);c.fx.dust(e.x,h+.1,e.y,18,1.9,1);},
  rumble(c,e){c.fx.dust(e.x,c.ground(e.x,e.y)+.1,e.y,12,1.4,.8);},
  crawl(c,e){c.fx.dust(e.x,c.ground(e.x,e.y)+.45,e.y,3,.6,.4);},
  spice(c,e){const h=c.ground(e.x,e.y);c.fx.dust(e.x,h+.2,e.y,9,.9,.7,[.79,.44,.11]);c.fx.dust(e.x,h+.1,e.y,5,.9,.5);},
  relic(c,e){c.fx.dust(e.x,.1,e.y,e.open?10:5,e.open?1.2:.6,.6);if(e.open||e.taken)c.fx.dust(e.x,.5,e.y,8,.8,.5,[1,.84,.45]);},
  marble(c,e){c.fx.dust(e.x,.1,e.y,e.open?12:5,e.open?1.5:.7,e.open?.8:.5);if(e.open)c.fx.dust(e.x,.4,e.y,5,.9,.6,[.92,.89,.83]);},
  dug(c,e){c.fx.dust(e.x+.5,.1,e.y+.5,4,.7,.5);},
  dock(c,e){c.fx.dust(e.x,1.1,e.y,7,.9,.6,MORTAR);},
  ignite(c,e){const b=c.building(e.id);c.fx.ignite(e.x,b?.type==='pitch'?.05:(b?c.top(b):1)*.55,e.y,b?Math.min(2.4,b.w):1);},
  doused(c,e){const b=c.at(e.x,e.y);c.fx.doused(e.x,e.y,b?.w||2,b?.h||2,b?c.top(b):1,e.bucket?BUCKET_FLIGHT:0);},
  scoop(c,e){c.fx.scoop(e.x,c.ground(e.x,e.y)+.28,e.y,Math.cos(e.dir||0),Math.sin(e.dir||0));},
  splash(c,e){
    const b=c.building(e.id),dx=Math.cos(e.dir||0),dz=Math.sin(e.dir||0);
    // He faces the centre. Aim just inside the near face, even from a corner.
    const edge=(x,d,start,width)=>Math.abs(d)<1e-5?0:((d>0?start:start+width)-x)/d;
    const at=b?Math.max(edge(e.x,dx,b.x,b.w),edge(e.y,dz,b.y,b.h)):.7;
    const distance=Math.max(.62,Math.min(1.55,at+.12)),x=e.x+dx*distance,z=e.y+dz*distance;
    const h=c.ground(x,z)+(b?Math.min(1.1,c.top(b)*.8):.65);
    c.fx.bucketful(e.x,c.ground(e.x,e.y)+.55,e.y,dx,dz,distance-.3,h);
    c.buckets?.mark(x,z,h);
  },
  oil(c,e){const [x,y]=e.from||[e.x,e.y];c.fx.pour(x+(e.x-x)*.35,Math.max(.9,c.height(x,y))+.35,y+(e.y-y)*.35,e.x,e.y,c.ground(e.x,e.y));},
  hit:contact,block:contact,parry:contact,
  charge(c,e){c.fx.charge(e.x,c.ground(e.x,e.y),e.y,Math.cos(e.dir||0),Math.sin(e.dir||0),(GROUND[c.surface(e.x,e.y)]||GROUND.sand).col,e.foot);},
  brace(c,e){c.fx.brace(e.x,c.ground(e.x,e.y),e.y,Math.cos(e.dir||0),Math.sin(e.dir||0));},
  death(c,e){c.fx.death(e.x,e.y,c.height(e.x,e.y),heavy(e.kind),(GROUND[c.surface(e.x,e.y)]||GROUND.sand).col);if(UNITS[e.kind]?.siege)c.fx.debris(e.x,.5,e.y,14,2.4,[.42,.27,.15]);},
  drum(c,e){c.fx.beat(e.x,c.height(e.x,e.y),e.y,e.stroke);},
  horn(c,e){c.fx.horn(e.x,c.height(e.x,e.y),e.y);},
  cry(c,e){c.fx.cry(e.cry,e.x,c.height(e.x,e.y),e.y,e.n);},
  salvo(c,e){c.fx.dust(e.x,c.height(e.x,e.y)+.1,e.y,5,1.4,.5);},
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
  timber:'the woodcutter view lets the palm fall and raises its dust (woodcutter-view.js)',
};

export function showEvent(c,e){const f=EFFECTS[e.type];if(!f)return false;f(c,e);return true;}
