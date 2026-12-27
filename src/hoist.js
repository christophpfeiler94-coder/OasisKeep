// The crane of the quarry (tools/civic/quarry.py). A block goes up from the sledge, hangs a while and comes down again; the
// treadwheel turns as far as the rope it winds, first one way and then the other, and the falls between the two sheaves
// grow shorter and longer with it. Nothing starts without a hand at the quarry, but a block in the air is brought down first.
export const HOIST={travel:.34,falls:2,drum:.054,up:17,hold:2.6,down:14,rest:3.4};   // tiles, seconds
const LAP=HOIST.up+HOIST.hold+HOIST.down+HOIST.rest;
const ease=x=>x*x*x*(x*(6*x-15)+10);
// How high the block hangs, 0 on the sledge to 1, t seconds after it left.
export function liftAt(t){
  const {up,hold,down}=HOIST;t%=LAP;
  return t<up?ease(t/up):t<up+hold?1:t<up+hold+down?1-ease((t-up-hold)/down):0;
}
export const turnAt=(lift,rig=HOIST)=>lift*rig.travel*rig.falls/rig.drum;                // radians of the wheel and its drum
export const newHoist=seed=>({t:HOIST.up+HOIST.hold+HOIST.down+seed%1*HOIST.rest,lift:0,time:0});
export function haul(w,at,dt){
  const landed=LAP-HOIST.rest,prev=w.lift,from=w.t;
  if(at||w.t<landed)w.t=(w.t+dt)%LAP;
  w.lift=liftAt(w.t);w.time+=dt;
  // Catch the first turn under load in each direction and the landing,
  // even when a frame spans the instant of contact.
  w.pull=(prev<.08&&w.lift>=.08)||(prev>.92&&w.lift<=.92);
  // The eased lift can round just below zero on the last moving frame.
  w.setDown=from<landed&&w.t>=landed;
  return w;
}
const UP={x:0,y:1,z:0};
// m: the mesh of a moving part, sp: its entry in SPECS, whose falls are as long as fall when the block lies on the sledge.
// Another crane brings its own travel, falls and drum: the hoist on the siege tower (tools/civic/siegeworks.py).
export function hang(m,sp,w){
  const rise=w.lift*(sp.travel??HOIST.travel);
  if(sp.role==='wheel')m.quaternion.setFromAxisAngle(sp.axis,sp.sense*turnAt(w.lift,sp.drum?sp:HOIST));
  else if(sp.role==='falls')m.scale.y=(sp.fall-rise)/sp.fall;
  else{
    m.position.copy(sp.pivot);m.position.y+=rise;
    m.quaternion.setFromAxisAngle(UP,.09*Math.min(1,w.lift*3)*Math.sin(w.time*.55));   // it turns a little on its rope
  }
}
