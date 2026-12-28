import test from 'node:test';
import assert from 'node:assert/strict';
import * as op from '../src/orders.js';
import { match } from '../src/matches.js';
import { newGame } from '../src/game.js';
import { emit, canPlace, alive, removeBuilding } from '../src/core.js';
import { setupOf, gameOptions } from '../src/skirmish.js';
import { recordBattle, logOrder, readOnly } from '../src/journal.js';
import { validOrder } from '../src/commands.js';
import { tick, checksum } from '../src/battle.js';
import { readReplay, recording, playback, exportReplay, timecode } from '../src/replay.js';
import { CAMPAIGNS, createMissionGame, progress, applyNames } from '../src/campaign.js';
import { setPlayer } from '../src/defs.js';
import { encode, decode } from '../src/save.js';

const advance=(s,n)=>{for(let i=0;i<n&&!s.over;i++){tick(s);if(i%7===0)s.events.length=0;}assert.equal(s.simErrors,undefined);};
function battle(){
  const setup=setupOf({map:'frontier',houses:['samanid','seljuk'],rivals:['normal']});
  return recordBattle(newGame(334,setup.rivals,gameOptions(setup)),{mode:'skirmish',seed:334,setup});
}
function build(s,kind){
  const k=s.lords[0];
  for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
    const x=k.x+i,y=k.y+j;
    if(canPlace(s,kind,x,y,0).ok)return op.placeBuilding(s,kind,x,y,0,{rot:1});
  }
  assert.fail('No free site for '+kind);
}

test('replays survive saves and restore an earlier seek point with input and checksums intact',async()=>{
  let s=battle();
  op.setTax(s,-1);
  build(s,'hovel');
  const well=build(s,'well');
  advance(s,180);op.removeBuilding(s,well.id);op.setLevy(s,'artisans',2);
  advance(s,420);op.setRations(s,1);
  s=decode(JSON.parse(JSON.stringify(encode(s))));s.events=[];
  advance(s,620);
  op.setTax(s,1);
  const rec=await exportReplay(s).text(),watch=playback(rec);
  assert.equal(JSON.parse(rec).marks.length,2);
  assert.equal(watch.cursor,3);
  assert.ok(watch.seek(1220));assert.ok(watch.verified);
  assert.equal(checksum(s),checksum(watch.state));
  assert.ok(readOnly(watch.state));
  op.setRations(watch.state,3);assert.equal(watch.state.pop.rations,1);
  assert.ok(watch.seek(1201,1));assert.equal(watch.at,1201);
  assert.equal(watch.verified,false);assert.ok(watch.seek(0));
  assert.equal(watch.state.pop.tax,-1);
  assert.equal(watch.seek(1217,3),false);assert.equal(watch.at,1203);
  assert.ok(watch.seek(1220));assert.ok(watch.verified);
  assert.equal(timecode(20*(3600+540+7)),'1:09:07');
});

test('battle commands are recorded, survive a save while they last and play back the same',async()=>{
  try{
    const m=CAMPAIGNS.flatMap(c=>c.missions).find(m=>m.start?.soldiers&&m.allow);
    let s=recordBattle(createMissionGame(m,{replay:true,all:false}),{mode:'campaign',id:m.id,all:false});
    advance(s,20);
    const army=[...s.units.values()].filter(u=>u.owner===0&&u.kind!=='peasant').map(u=>u.id);
    assert.ok(op.battleCry(s,army,'hold').ok);
    advance(s,30);
    s=decode(JSON.parse(JSON.stringify(encode(s))));s.events=[];
    assert.ok([...s.units.values()].some(u=>u.holdUntil>s.time));
    advance(s,200);
    const watch=playback(recording(s));
    assert.ok(watch.seek(watch.duration));assert.ok(watch.verified);
    assert.equal(checksum(s),checksum(watch.state));
  }finally{applyNames(null);}
});

test('mission replays preserve unlock rules, exact coordinates, casualties and progress',()=>{
  try{
    const m=CAMPAIGNS.flatMap(c=>c.missions).find(m=>m.start?.soldiers&&m.allow);
    const before=JSON.stringify(progress());
    const s=recordBattle(createMissionGame(m,{replay:true,all:false}),{mode:'campaign',id:m.id,all:false});
    advance(s,5);
    const army=[...s.units.values()].filter(u=>u.owner===0&&u.kind!=='peasant').map(u=>u.id).reverse();
    assert.ok(army.length);
    const form={face:2.441729,width:3.156701,formation:'square'};
    op.orderMove(s,army,32.10893,18.1219,form);form.face=0;
    advance(s,55);
    const rec=recording(s),viewer=playback(rec);
    assert.ok(viewer.seek(viewer.duration));assert.ok(viewer.verified);
    assert.deepEqual(viewer.state.allow,s.allow);assert.equal(JSON.stringify(progress()),before);
    const count=s.mission.kills;
    s.events=Array(400).fill({});
    emit(s,{type:'death',owner:1,kind:'archer'});
    assert.equal(s.mission.kills,count+1);
    emit(s,{type:'death',owner:1,kind:'peasant'});
    assert.equal(s.mission.kills,count+1);
  }finally{applyNames(null);}
});

test('two allied seats, anonymous export, reply and departure run at their recorded ticks',async()=>{
  const origin={mode:'online',seed:521,rules:{map:'frontier',mode:'coop',lords:['easy']},
    names:['Zara','Farid'],houses:['seljuk','samanid','timurid'],me:1};
  try{
    const s=recordBattle(match(origin).create(),origin);
    advance(s,41);op.runOrder(s,0,['tax',2]);op.runOrder(s,1,['rations',1]);advance(s,13);
    op.runOrder(s,0,['envoy',1,'aid']);advance(s,3);
    logOrder(s,0,['bye']);removeBuilding(s,s.keepId[0],true);advance(s,21);
    const file=await exportReplay(s).text();
    assert.ok(!file.includes('Zara')&&!file.includes('Farid'));
    const viewer=playback(file);viewer.seek(viewer.duration);
    assert.ok(viewer.verified);assert.equal(alive(viewer.state,0),false);
  }finally{setPlayer(0);}
});

test('a malformed or changed command never silently plays as a verified result',()=>{
  const s=battle();op.setTax(s,-1);advance(s,8);
  const rec=recording(s);
  for(const cmd of [['rally',3,NaN,3],['tax',{}],['form',[1,0],'square'],['attack',[2,1],{}],
    ['move',[1],4,6,{face:1,speed:13}],['place','__proto__',[4,6],0],['constructor',1],['trade','wood',Infinity]]){
    assert.ok(!validOrder(cmd));
    assert.throws(()=>readReplay({...rec,orders:[[0,0,cmd]]}));
  }
  assert.throws(()=>readReplay({...rec,orders:[[9,0,['ark']]]}));
  assert.throws(()=>readReplay({...rec,orders:[[1,1,['ark']]]}));
  assert.throws(()=>readReplay({...rec,marks:[[10,10]]}));
  assert.throws(()=>readReplay({...rec,orders:[[2,0,['bye']]]}));
  const other=playback({...rec,orders:[[0,0,['tax',3]]]});
  assert.throws(()=>other.seek(other.duration),/differs/);
});
