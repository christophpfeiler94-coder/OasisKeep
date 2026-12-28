// The same fixed tick is used during play, lockstep and playback.
import { step, fingerprint } from './game.js';
import { humansOf, purseOf } from './core.js';
import { tickMission } from './campaign.js';
import { STEP, recordMark } from './journal.js';
import { craftMark } from './woodcraft.js';

export function checksum(s){
  // Include orders and objectives which need not have changed HP yet.
  let h=fingerprint(s);
  function put(n){h=Math.imul(h^(n|0),16777619);}
  function label(x){if(typeof x==='string')for(let i=0;i<x.length;i++)put(x.charCodeAt(i));}
  for(const u of s.units.values()){
    label(u.kind);put(u.ord);label(u.form);label(u.stance);
    put(u.owner);put(u.tu);put(u.ou);put(u.ob);put(u.board);put(u.amove);
    if(u.escort)put(u.escort);
    put(u.dx*1e4);put(u.dy*1e4);put(u.morale*1e3);put(u.xp);
  }
  for(const job of s.mil.pendingOrders||[]){
    const [type,x,y,o]=job.cmd;
    put(job.owner);put(job.ids.length);
    for(const id of job.ids)put(id);
    label(type);put(type==='attack'?x:x*1e4);put(y*1e4);
    label(o?.formation);put(o?.face==null?-1:o.face*1e4);put(o?.width*1e4);put(o?.single);
    put(job.readyAt*1e3);
  }
  for(const u of s.units.values())if(u.kind==='sandworm'){put(u.hc);put(u.ht*1e3);put(u.load);}
  for(const t of s.tunnels||[]){put(t.tx);put(t.ty);put(t.alarm);put(t.siege[0]*1e3);put(t.siege[1]*1e3);}
  for(const r of s.mil.renewals||[]){label(r.kind);put(r.owner);put(r.at*1e3);}
  for(const b of s.buildings.values()){
    label(b.type);put(b.x);put(b.y);put(b.stage);put(b.pressure);put(b.works*1e5);put(b.stored*1e3);
    if(b.fill||b.refill){put(b.fill*1e4);put(b.refill);}if(b.bridgeHp)put(b.bridgeHp*1e3);
    if(b.pile)put(b.pile.n*1e3);
    for(const c of b.camels||[]){put(c.x*1e4);put(c.y*1e4);put(c.job);put(c.load*1e3);}
  }
  for(const owner of humansOf(s)){
    const p=purseOf(s,owner);
    put(p.month);put(p.pop.tax);put(p.pop.rations);
    for(const k of ['growers','labourers','artisans'])put(p.pop.levies?.[k]??-10);
  }
  if(s.mission){
    const m=s.mission;
    put(m.phase);put(m.kills);put(m.razed);put(m.stars);
    for(const k of Object.keys(m.done).sort())label(k);
  }
  if(s.craft)craftMark(s,put);
  if(s.map.dune)put(s.map.dune.key);
  if(s.humans)put(!!s.over);else label(s.over);
  return h>>>0;
}
export function tick(s){
  if(s.over)return;
  step(s,STEP);
  if(s.mission)tickMission(s);
  recordMark(s,checksum);
}
