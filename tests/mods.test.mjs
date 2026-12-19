import test from 'node:test';
import assert from 'node:assert/strict';
import { readRules, makeRules, PRESETS } from '../src/mods.js';
import { newGame } from '../src/game.js';
import { damageBuilding, spawnUnit } from '../src/core.js';
import { setupOf, gameOptions } from '../src/skirmish.js';
import { tick, checksum } from '../src/battle.js';
import { recordBattle } from '../src/journal.js';
import { playback, exportReplay } from '../src/replay.js';
import { saveFile, importSave } from '../src/save.js';
import { researchSpeed } from '../src/research.js';
import { localProduction, season } from '../src/town.js';
import { UNITS } from '../src/defs.js';
import { readFile } from 'node:fs/promises';

function game(mod,desert=true){
  const setup=setupOf({map:'four-wells',rivals:['normal','easy'],houses:['samanid','seljuk','timurid'],desert,mod});
  const seed=2335;
  return recordBattle(newGame(seed,setup.rivals,gameOptions(setup)),{mode:'skirmish',seed,setup});
}
test('rules for troops, production, resources and research belong to one world',()=>{
  const mod=makeRules('Test',{supplies:{gold:80,bread:10},army:{swordsman:5,archer:4},research:2,
    damage:1.75,health:{swordsman:1.25},production:{wheatfarm:1.8}});
  const a=game(mod),b=game(null);
  assert.equal(a.res.gold-b.res.gold,80);
  assert.equal(a.ais[2].res.gold-b.ais[2].res.gold,80);
  assert.equal(a.ais[1].res.food-b.ais[1].res.food,10);
  const added=[...a.units.values()].filter(u=>u.id>=b.nextId);
  assert.equal(added.length,27);
  assert.equal(new Set(added.map(u=>u.x+','+u.y)).size,added.length);
  assert.equal(added.find(u=>u.kind==='swordsman'&&!u.owner).maxHp,220);
  assert.equal(spawnUnit(b,'swordsman',1,21,21).hp,160);assert.equal(UNITS.swordsman.hp,160);
  assert.equal(researchSpeed(a,0),2);
  const field={type:'wheatfarm',owner:0};
  assert.equal(localProduction(a,field),localProduction(b,field)*1.8);
  const keep=a.buildings.get(a.keepId[0]);
  damageBuilding(a,keep.id,100);assert.equal(keep.maxHp-keep.hp,175);
});
test('scripted weather starts at the right tick and respects the game switch',async()=>{
  const mod=makeRules('Fronts',{weather:[{at:0,type:'snow'},{at:2,type:'storm'},{at:4,type:'rain'}],season:'winter'});
  const s=game(mod);
  assert.equal(season(s),'Winter');
  assert.equal(s.snowUntil,38);assert.equal(s.nextFront,1);assert.equal(game(mod,false).snowUntil,undefined);
  for(let i=0;i<39;i++)tick(s);
  assert.equal(s.nextFront,1);
  tick(s);assert.equal(s.nextFront,2);assert.ok(s.snowUntil<=s.time);
  const copy=(await importSave(await saveFile(s))).state;
  for(let i=0;i<55;i++){tick(copy);tick(s);}
  assert.equal(copy.nextFront,3);assert.ok(copy.rainUntil>copy.time);
  assert.equal(copy.storm,s.storm);assert.equal(checksum(s),checksum(copy));
  const viewer=playback(await exportReplay(copy).text());viewer.seek(viewer.duration);
  assert.equal(viewer.verified,true);assert.equal(viewer.state.rainUntil,copy.rainUntil);
});
test('each example corresponds to the playable preset and spawns a repeatable opening',async()=>{
  for(const [i,name] of ['silk-road','winter-siege','riders'].entries()){
    const raw=await readFile(new URL('../examples/'+name+'.rules.json',import.meta.url),'utf8');
    assert.deepEqual(readRules(raw),PRESETS[i]);
    const a=game(PRESETS[i]),b=game(readRules(raw));
    assert.equal(checksum(a),checksum(b));
  }
});
test('rule imports reject unknown keys, unsafe names, overlarge armies and non-chronological weather',()=>{
  for(const row of [{army:{archer:33}},{health:{bad:2}},{army:{archer:32,spearman:32}},{research:0},
    {damage:NaN},{name:'<test>'},{code:'invalid'},{version:2},{health:{archer:'1.2'}},
    {weather:[{type:'rain',at:10},{type:'snow',at:10}]},{supplies:{bread:-1}},
    {production:JSON.parse('{"__proto__":2}')}])
    assert.throws(()=>readRules({...PRESETS[0],...row}));
});
