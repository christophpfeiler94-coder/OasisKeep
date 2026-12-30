import { PLAYER, setPlayer } from './defs.js';
import { match } from './matches.js';
import { alive, removeBuilding } from './core.js';
import { newGame } from './game.js';
import { setupOf, gameOptions } from './skirmish.js';
import { missionById, createMissionGame, applyNames } from './campaign.js';
import { validOrder } from './commands.js';
import { runOrder } from './orders.js';
import { tick, checksum } from './battle.js';
import { spectator, HZ, FORMAT, EDITION, MAX_ORDERS, MAX_TICKS, MAX_BYTES, clockTick } from './journal.js';

const integer=(n,max=0xffffffff)=>Number.isInteger(n) && n>=0 && n<=max;
export function originOf(input){
  const origin=setupFrom(input);
  if([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23].includes(input.roster))origin.roster=input.roster;
  return origin;
}
function setupFrom(input){
  if(input?.mode==='campaign'){
    const m=missionById(input.id);
    if(!m)throw Error('This campaign battle is unavailable.');
    return {mode:'campaign',id:m.id,all:input.all===true};
  }
  if(!integer(input?.seed))throw Error('Missing battle seed.');
  const seed=input.seed;
  if(input.mode==='skirmish'){
    const sk=setupOf(input.setup);
    if(!input.setup || input.setup.map!==sk.map || !sk.rivals.length)throw Error('Unknown battlefield.');
    if(sk.map!=='workshop')sk.chart=null;
    return {mode:'skirmish',seed,setup:sk};
  }
  if(input.mode==='online'){
    const {names,setup:rules,houses}=match(input);
    return {mode:'online',seed,me:input.me,names,rules,houses};
  }
  throw Error('Unknown type of battle.');
}

function newBattle(o,edition){
  const s=createBattle(o,edition);
  if(!o.roster)delete s.roster; // recorded before the rival lords had Immortals and drummers
  else s.roster=o.roster; // 1: before they had crossbowmen, 2: before their goods wagons, 3: before attack and armour types, 4: before pack camels, 5: before each store had its own goods, 6: before the smiths and engineers had the arms and siege studies, and stockpiles could be joined, 7: before the keep's second level took 5x5 tiles, 8: before siege engines rolled out of the workshop's lane, 9: before the fletcher made the upgrades for bowmen, 10: before iron had outcrops of its own, 11: before the people fought fires with buckets, 12: before the spearmaker made upgrades, 13: before the Animal Trainer, 14: before the third level asked for marble, 15: before the numbers of balance.js, 16: before rival lords gave battle commands, 17: before the poorer start, 18: before canals kept everyone off, 19: before there were artifacts in the dunes, 20: before the three towers differed, 21: before slanting pitch trenches closed their gaps
  return s;
}
// Recordings from before the dunes (edition 1) replay on the bare sand they were fought on, those from before roster 11 with the iron inside the stone.
function createBattle(o,edition){
  const dunes=edition>1,veins=o.roster>=11,beasts=o.roster>=14,balance=o.roster>=16,scarce=o.roster>=18,moats=o.roster>=19,relics=o.roster>=20,posts=o.roster>=21,trenches=o.roster>=22,streams=o.roster>=23;
  if(o.mode==='campaign')return createMissionGame(missionById(o.id),{replay:true,all:o.all,dunes,veins,beasts,balance,scarce});
  applyNames(null);
  if(o.mode==='online')return match(o).create({dunes,veins,beasts,balance,scarce,moats,relics,posts,trenches,streams});
  return newGame(o.seed,o.setup.rivals,{...gameOptions(o.setup),dunes,veins,beasts,balance,scarce,moats,relics,posts,trenches,streams});
}

export function readReplay(value){
  if(typeof value==='string'){
    if(value.length>MAX_BYTES)throw Error('This recording is too large.');
    try{value=JSON.parse(value);}catch{throw Error('Choose a valid Oasis Keep replay file.');}
  }
  if(value?.format!==FORMAT||!integer(value.version,EDITION)||!value.version)throw Error('This recording uses a different version of Oasis Keep.');
  if(!integer(value.ticks,MAX_TICKS)||!integer(value.result)||!Array.isArray(value.orders)||
    value.orders.length>MAX_ORDERS||!Array.isArray(value.marks)||value.marks.length>Math.floor(value.ticks/(30*HZ)))
    throw Error('Invalid recording length.');
  const origin=originOf(value.origin),players=origin.names?.length||1;
  let previous=-1,burden=0,units=0;
  const orders=value.orders.map(row=>{
    if(!Array.isArray(row)||row.length!==3||!integer(row[0],value.ticks)||row[0]<previous||
      !integer(row[1],players-1)||!validOrder(row[2])||row[2][0]==='bye'&&origin.mode!=='online')
      throw Error('This recording contains an invalid player order.');
    if(row[0]!==previous){burden=0;units=0;}
    previous=row[0];
    units+=Array.isArray(row[2][1])?row[2][1].length:0;
    if(++burden>2048 || units>32768)throw Error('Too many commands at one instant.');
    return structuredClone(row);
  });
  const marks=value.marks.map((row,i)=>{
    if(!Array.isArray(row)||row.length!==2||row[0]!==30*HZ*(i+1)||!integer(row[1]))
      throw Error('Invalid replay checkpoint.');
    return row.slice();
  });
  return {format:FORMAT,version:value.version,origin,ticks:value.ticks,orders,marks,result:value.result};
}

export function recording(s){
  if(!s?.journal)throw Error('No recording is available for this save.');
  if(s.journal.stopped||clockTick(s)>MAX_TICKS)throw Error('This match exceeded the recording limit.');
  return readReplay({...s.journal,ticks:clockTick(s),result:checksum(s)});
}

export function exportReplay(s){
  const tape=recording(s);
  // A replay works without carrying players' nicknames outside the room.
  if(tape.origin.names)tape.origin.names=tape.origin.names.map((_,i)=>'Lord '+(i+1));
  const file=new Blob([JSON.stringify(tape)],{type:'application/json'});
  if(file.size>MAX_BYTES)throw Error('This recording exceeds the file size limit.');
  return file;
}

export function timecode(tick){
  const t=Math.floor(tick/HZ),two=n=>String(n).padStart(2,'0');
  return (t>=3600?Math.floor(t/3600)+':':'')+two(Math.floor(t/60)%60)+':'+two(t%60);
}

// Only the seed, rules and verified order forms cross a trust boundary.
// The seek cache is made locally, bounded and never written into a file.
export function playback(input){
  const tape=readReplay(input),cache=new Map();
  let s,at=0,cursor=0,verified=false;
  const signature=()=>{
    if(s.simErrors?.length)throw Error('Simulation stopped during playback.');
    if(at===tape.ticks){
      if(checksum(s)!==tape.result)throw Error('The recorded result differs at '+timecode(at)+'.');
      verified=true;
    }
  };
  function dispatch(){
    while(tape.orders[cursor]?.[0]===at){
      const [,who,cmd]=tape.orders[cursor++];
      if(cmd[0]==='bye'){
        if(alive(s,who))removeBuilding(s,s.keepId[who],true);
      }else runOrder(s,who,cmd);
    }
    signature();
  }
  function reset(){
    s=spectator(newBattle(tape.origin,tape.version));cursor=at=0;verified=false;
    dispatch();
  }
  function advance(){
    if(at>=tape.ticks)return false;
    if(s.over)throw Error('The battle ended earlier than expected at '+timecode(at)+'.');
    tick(s);at++;
    // Intermediate marks are taken after a tick and before new input.
    if(at%(HZ*30)===0){
      const mark=tape.marks[at/(HZ*30)-1];
      if(mark&&mark[1]!==checksum(s))throw Error('The recording diverged at '+timecode(at)+'.');
    }
    dispatch();
    if(at%(HZ*60)===0&&!verified&&!cache.has(at)){
      cache.set(at,{cursor,data:structuredClone({...s,events:[]})});
      if(cache.size>8)cache.delete(cache.keys().next().value);
    }
    return true;
  }
  // Seek incrementally. The caller budgets CPU time per frame and can
  // change its destination mid-seek without leaving work running.
  function seek(target,limit=Infinity){
    const dest=Math.min(tape.ticks,Math.max(0,Math.round(target)||0));
    let best=at<=dest?at:-1;
    for(const n of cache.keys())if(n<=dest && n>best)best=n;
    if(best<0)reset();
    else if(best!==at){
      const snapshot=cache.get(best);
      s=spectator(structuredClone(snapshot.data));
      at=best;cursor=snapshot.cursor;verified=false;
      setPlayer(s.me??0);
    }
    s.events.length=0;
    for(let i=0;at<dest&&i<limit;i++){advance();s.events.length=0;}
    return at===dest;
  }
  const seat=PLAYER;
  try{reset();}catch(e){setPlayer(seat);throw e;}
  return {
    advance,seek,get state(){return s;},get at(){return at;},get verified(){return verified;},
    get cursor(){return cursor;},get nextOrder(){return tape.orders[cursor]?.[0]??tape.ticks;},
    get duration(){return tape.ticks;},get orderCount(){return tape.orders.length;},
    get mode(){return tape.origin.mode;}
  };
}
