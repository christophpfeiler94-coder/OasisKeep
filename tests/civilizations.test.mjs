import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,step} from '../src/game.js';
import {UNITS,BUILDINGS} from '../src/defs.js';
import {canPlace,placeBuilding,removeBuilding,spawnUnit} from '../src/core.js';
import {guard,stepReadiness,moveSpeed} from '../src/tactics.js';
import {unitRange} from '../src/military.js';
import {unitSummary} from '../src/ui-logic.js';
import {wonderInfo,stepLandmarks} from '../src/realm.js';
import {getPopularityBreakdown} from '../src/economy.js';
import {researchSpeed} from '../src/research.js';
import {HOUSES,houseOf,readySite,siteRate,sitePhase} from '../src/civilizations.js';
import {construction} from '../src/street-life.js';
import {setupOf,gameOptions} from '../src/skirmish.js';
import {encode,decode} from '../src/save.js';

const city=(house,rival='oasis')=>{
  const settings=setupOf({houses:[house,rival],rivals:['normal']});
  const s=newGame(95,settings.rivals,gameOptions(settings));
  s.map.terrain.fill(0);s.map.trees.fill(0);s.navVersion++;
  Object.assign(s.res,{stone:3000,gold:10000,wood:3000});s.pop.total=250;
  return s;
};

test('classic, invalid and current skirmish choices stay isolated by owner',()=>{
  const sk=setupOf({houses:['__proto__','constructor']});
  assert.deepEqual(sk.houses,['oasis','oasis']);
  const s=city('samanid','seljuk');
  assert.equal(houseOf(s,0),HOUSES.samanid);
  assert.equal(houseOf(s,1),HOUSES.seljuk);
  assert.ok(!canPlace(s,'sultanhan',60,68).ok);
  assert.ok(canPlace(s,'mausoleum',60,68).ok);
  const a=spawnUnit(s,'swordsman',0,50,53),b=spawnUnit(s,'swordsman',1,59,53);
  assert.equal(a.hp,b.hp+16);
  assert.equal(unitSummary([a])[0].label,'Bukhara Guard');
  assert.equal(unitSummary([b])[0].label,'Swordsman');
  assert.ok(guard(s,a,a.x+1,a.y,true,10)<guard(s,b,b.x+1,b.y,true,10));
  const bow=spawnUnit(s,'horsearcher',1,52,55),other=spawnUnit(s,'horsearcher',0,56,52);
  assert.ok(moveSpeed(bow,UNITS.horsearcher)>moveSpeed(other,UNITS.horsearcher));
  for(const u of [bow,other]){u.anim='walk';stepReadiness(s,u,1);}
  assert.ok(bow.fatigue<other.fatigue);
});

test('guilds use roads and water, pause for repairs and retain their stage in a save',()=>{
  const s=city('samanid');
  const b=placeBuilding(s,'mausoleum',60,68);
  assert.ok(b);assert.equal(construction(b,50),0);
  assert.equal(readySite(s,0,'mausoleum'),null);
  assert.equal(wonderInfo(s).ok,false);
  assert.ok(!canPlace(s,'kalyan',66,68).ok);
  const base=siteRate(b);b.road=true;b.pressure=75;
  assert.ok(Math.abs(siteRate(b)/base-1.4)<1e-8);
  stepLandmarks(s,20);assert.equal(sitePhase(b).stage,'Woven brick arches');
  b.hp=60;const work=b.works;
  stepLandmarks(s,40);assert.equal(b.works,work);
  assert.equal(sitePhase(b).seconds,null);
  const load=decode(encode(s)),site=load.buildings.get(b.id);
  load.events=[]; // unpack() restores the transient renderer queue.
  assert.equal(site.works,work);
  site.hp=site.maxHp;stepLandmarks(load,64);
  assert.equal(readySite(load,0,'mausoleum'),site);
  assert.equal(construction(site,50),1);
  assert.equal(wonderInfo(load).ok,true);
  assert.equal(getPopularityBreakdown(load).find(f=>f.label===BUILDINGS.mausoleum.label).value,4);
  removeBuilding(load,site.id,true);
  assert.equal(readySite(load,0,'mausoleum'),null);
  assert.equal(wonderInfo(load).ok,false);
});

test('stationary bows acquire range, move to reset it, and lose the observatory effect on destruction',()=>{
  const s=city('timurid'),b=placeBuilding(s,'ulughbeg',60,68);
  const u=spawnUnit(s,'archer',0,53,56),d=UNITS.archer;
  assert.equal(unitRange(s,u,d),d.range);
  stepReadiness(s,u,1);assert.equal(unitRange(s,u,d),d.range+.75);
  const before=researchSpeed(s,0);
  stepLandmarks(s,90);
  assert.equal(researchSpeed(s,0),before*1.25);
  assert.equal(unitRange(s,u,d),d.range+1.25);
  u.anim='walk';stepReadiness(s,u,.05);
  assert.equal(unitRange(s,u,d),d.range+.5);
  removeBuilding(s,b.id,true);
  assert.equal(unitRange(s,u,d),d.range);
  assert.equal(researchSpeed(s,0),before);
});

test('the caravanserai pays only its owner and only after dedication',()=>{
  const s=city('oasis','seljuk');
  const a=placeBuilding(s,'sultanhan',60,68,1,{free:true});
  const gold=s.res.gold,enemy=s.ai.res.gold;
  stepLandmarks(s,78);assert.equal(a.works,1);assert.equal(s.ai.res.gold,enemy);
  stepLandmarks(s,10);assert.equal(s.ai.res.gold,enemy+3);
  a.road=true;stepLandmarks(s,20);assert.equal(s.ai.res.gold,enemy+15);
  assert.equal(s.res.gold,gold);
  for(let i=0;i<80;i++)step(s,.05);
  assert.ok(!s.simErrors);
});
