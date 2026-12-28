import test from 'node:test';
import assert from 'node:assert/strict';
import { findBest, judge, goodRatio, setting, applyBest, inUse, LOOKS, LIMIT } from '../src/best-settings.js';
import { PROFILES, RESOLUTIONS } from '../src/render-quality.js';
import { ULTRA_CHOICES } from '../src/fidelity.js';
import { testTown, VIEWS } from '../src/test-town.js';

const screen={width:1470,height:840,density:2};
// A computer as many times faster than the slowest as "speed"; the looks cost what they roughly do on a real one.
const cost={low:20,medium:30,high:40,ultra:55,cinematic:90,fidelity:75,fullest:120};
const computer=(speed,o={})=>{
  const asked=[];
  return {asked,run:findBest({...screen,...o,measure:async(look,ratio)=>{
    const key=Object.keys(LOOKS).find(k=>LOOKS[k]===look);asked.push(key);
    const ms=cost[key]/speed*(.5+.5*(ratio/1.25)**2);return judge([[{ms,cpu:1},{ms,cpu:1}]]);
  }})};
};
test('a faster computer never gets a lower look, from the weakest to the strongest',async()=>{
  const order=Object.keys(LOOKS);let last=-1;
  for(let speed=.5;speed<40;speed*=1.12){
    const {best,enough}=await computer(speed,{ultra:false}).run,at=order.indexOf(best.key);
    assert.ok(at>=last,`${speed} ${best.key}`);last=at;assert.equal(enough,cost.low/speed<=LIMIT||best.key!=='low');
  }
  assert.equal(order[last],'cinematic');
  assert.equal((await computer(30).run).best.key,'fullest');
});
test('what is recommended was measured and kept up',async()=>{
  for(let speed=1.5;speed<40;speed*=1.2){
    const {best,rows}=await computer(speed).run,row=rows.find(r=>r.key===best.key&&r.sharp===(best.resolution==='sharp'));
    assert.ok(row?.ok,`${speed} ${best.key}`);assert.ok(rows.length<=5);
  }
});
test('Ultra Fidelity is not fetched where it cannot be drawn or High has little room',async()=>{
  for(const c of [computer(30,{ultra:false}),computer(cost.high/LIMIT*1.1)]){await c.run;assert.ok(!c.asked.includes('fidelity'),c.asked.join());}
});
test('a look that does not load is passed over',async()=>{
  const {best,rows}=await findBest({...screen,measure:async look=>look.options?null:judge([[{ms:5,cpu:1}]])});
  assert.equal(best.key,'cinematic');assert.ok(rows.find(r=>r.key==='fidelity').failed);
});
test('the slower view decides, and a busy processor counts as well',()=>{
  const b=(ms,cpu=1)=>({ms,cpu});
  assert.equal(judge([[b(5),b(5)],[b(20),b(20)]]).ok,false);
  assert.equal(judge([[b(14.5,14.4),b(14.5,14.4)]]).ok,false);
  assert.equal(judge([[b(14),b(14),b(14),b(22),b(22),b(22)]]).uneven,true);assert.equal(judge([[b(14),b(14.5),b(15),b(14)]]).uneven,false);
  assert.equal(judge([[b(12),b(12),b(12),b(12),b(12),b(12),b(12),b(12),b(12),b(12),b(12),b(60)]]).ok,true);     // a single hitch
});
test('a lighter look that takes longer gives away that something else was going on',async()=>{
  const run=ms=>findBest({...screen,measure:async look=>judge([[{ms:ms[look.name],cpu:1}]])});
  assert.equal((await run({High:28,Medium:28,Low:31})).disturbed,true);assert.equal((await run({High:28,Medium:22,Low:12})).disturbed,false);
});
test('sharpness that counts lies within the screen',()=>{
  assert.equal(goodRatio(1470,840,2),1.25);assert.equal(goodRatio(1920,1080,1),1);
  const r=goodRatio(3840,2160,1);assert.ok(Math.abs(r*r*3840*2160-2560*1440)<1);
});
test('every setting is one the game has, and applying it leaves it in use',async()=>{
  for(const size of [screen,{width:3840,height:2160,density:1}])for(const key in LOOKS)for(const sharp of [false,true]){
    const s=setting(key,sharp,size);
    if(s.options)for(const k in ULTRA_CHOICES)assert.ok(ULTRA_CHOICES[k].includes(s.options[k]),k);
    else assert.ok(PROFILES[s.profile]&&RESOLUTIONS.includes(s.resolution));
    const R={fidelity:'ultra',ultraOptions:{},detail:'max',aa:'TAA',lightPass:'Off',
      async setFidelity(m,o){this.fidelity=m;if(o)this.ultraOptions=o;return '';},
      setProfile(n){const p=PROFILES[n];Object.assign(this,{profile:n,resolution:p.resolution,shadows:p.shadows,ao:p.ao,grade:p.grade?'on':'off',detail:'auto',aa:'Auto',lightPass:'Auto'});},
      setResolution(m){this.resolution=m;}};
    assert.equal(await applyBest(R,s),'');assert.ok(inUse(R,s),key);
  }
});
test('the test town is a grown one, the same every time, and people are where the cameras look',()=>{
  const a=testTown(),b=testTown();
  assert.ok(a.buildings.size>75,`${a.buildings.size}`);assert.equal(a.units.size,180);assert.equal(VIEWS.length,2);
  const plan=s=>[...s.buildings.values()].map(b=>b.type+b.x+','+b.y).join();
  assert.equal(plan(a),plan(b));assert.notEqual(a.mapVersion,b.mapVersion);
});
