// A recording stores player decisions at the fixed 20 Hz simulation clock.
// Camera motion, wall time, particle randomness and simultaneous presentation
// events never enter the journal. Keep the data in the save for later export.
// Edition 2 battles begin with dunes on the map, edition 1 recordings without.
export const HZ=20, STEP=1/HZ, FORMAT='oasis-keep-replay', EDITION=2;
export const MAX_ORDERS=50000, MAX_TICKS=HZ*3600*12, MAX_BYTES=6*1024*1024;
export const clockTick=s=>Math.round(s.time*HZ);
const watching=new WeakSet();
export const readOnly=s=>watching.has(s);
export const spectator=s=>{watching.add(s);return s;};
export function recordBattle(s,origin){
  if(s.time!==0 || readOnly(s))return s;
  if(s.roster)origin={...origin,roster:s.roster};
  s.journal={format:FORMAT,version:s.map.dune?EDITION:1,origin:structuredClone(origin),orders:[],marks:[]};
  return s;
}
export function logOrder(s,seat,order){
  const journal=s.journal;
  if(!journal||journal.stopped||readOnly(s))return;
  if(journal.orders.length>=MAX_ORDERS||clockTick(s)>MAX_TICKS){
    journal.stopped=true;return;
  }
  // Selection and aim targets can be mutable UI objects. Freeze their
  // values at issue time. Preserve full precision in offline battles.
  journal.orders.push([clockTick(s),seat,structuredClone(order)]);
}
export function recordMark(s,checksum){
  const tick=clockTick(s),j=s.journal;
  if(!j || j.stopped || readOnly(s) || !tick || tick%(HZ*30))return;
  if(j.marks.at(-1)?.[0]!==tick)j.marks.push([tick,checksum(s)]);
}
