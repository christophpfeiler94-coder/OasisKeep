// End-to-end deterministic smoke tests. Use --seconds=180 for a longer
// campaign soak, or --only=p5 to reproduce a single mission.
import { CAMPAIGNS, createMissionGame, applyNames } from '../src/campaign.js';
import { setupOf, gameOptions } from '../src/skirmish.js';
import { newGame } from '../src/game.js';
import { recordBattle, HZ } from '../src/journal.js';
import { exportReplay, playback } from '../src/replay.js';
import { tick, checksum } from '../src/battle.js';
import { encode, decode } from '../src/save.js';
import { canPlace } from '../src/core.js';
import * as op from '../src/orders.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1];
const seconds=Math.max(1,Number(arg('seconds')||30)),only=arg('only');
const totals={battles:0,orders:0,battleSeconds:0,bytes:0};
async function run(id,create,origin){
  if(only&&only!==id)return;
  let s=recordBattle(create(),origin);
  const own=s.lords[0],target=s.lords.at(-1),end=seconds*HZ;
  const checkpoint=Math.min(end-1,Math.floor(end*.53));
  let saved;
  for(let i=0;i<end&&!s.over;i++){
    if(i===2)op.setLevy(s,'growers',0);
    if(i===4){
      const ids=[...s.units.values()].filter(u=>u.owner===0&&u.kind!=='peasant').map(u=>u.id);
      if(ids.length)op.orderMove(s,ids.reverse(),own.x*.91+target.x*.09,own.y*.91+target.y*.09,{formation:'square',face:1.0346});
    }
    if(i===8)for(const kind of ['woodcutter','well','hovel']){
      site:for(let y=own.y-5;y<own.y+8;y++)for(let x=own.x-6;x<=own.x+7;x++){
        if(canPlace(s,kind,x,y,0).ok&&op.placeBuilding(s,kind,x,y,0))break site;
      }
    }
    if(i===30)op.setRations(s,2);
    if(i%1800===101)op.setTax(s,i%2);
    if(s.ask)op.answer(s,s.time%2>.5);
    tick(s);if(i%5===4)s.events.length=0;
    if(i===checkpoint){
      saved=JSON.stringify(encode(s));
      s=decode(JSON.parse(saved));s.events=[];
    }
    assert.ok(!s.simErrors?.length,String(s.simErrors));
  }
  const blob=exportReplay(s),watch=playback(await blob.text());
  watch.seek(watch.duration);
  assert.ok(watch.verified);assert.equal(checksum(s),checksum(watch.state));
  const orderCount=watch.orderCount;
  totals.battles++;totals.orders+=orderCount;totals.battleSeconds+=+s.time.toFixed(2);totals.bytes+=blob.size;
  console.log(id,watch.duration,'ticks',orderCount,'orders',blob.size,'bytes',s.over||'in progress',checksum(s).toString(16));
}
for(const c of CAMPAIGNS)for(const m of c.missions){
  await run(m.id,()=>createMissionGame(m,{replay:true,all:false}),{mode:'campaign',id:m.id,all:false});
}
applyNames(null);
const chart=JSON.parse(await readFile(new URL('../examples/orchards.oasis.json',import.meta.url)));
for(const map of ['frontier','workshop']){
  const setup=setupOf({map,chart:map==='workshop'?chart:null,rivals:['normal','easy','hard'],
    houses:['seljuk','samanid','timurid','oasis'],policies:[3,4,5],ffa:true});
  await run(map,()=>newGame(5601,setup.rivals,gameOptions(setup)),{mode:'skirmish',seed:5601,setup});
}
assert.ok(totals.battles,'Unknown battle');
console.log(JSON.stringify(totals));
