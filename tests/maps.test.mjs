import test from 'node:test';
import assert from 'node:assert/strict';
import { blankChart, chartOf, encodeChart, decodeChart, moveKeep, brush, survey, ORE } from '../src/cartography.js';
import { frontier } from '../src/frontier.js';
import { heightGrid, elevation, hitSurface } from '../src/elevation.js';
import { MAP_W as W, TERRAIN } from '../src/defs.js';
import { createGame, canPlace, placeBuilding } from '../src/core.js';
import { newGame,step } from '../src/game.js';
import { encode, decode } from '../src/save.js';
import { MAPS } from '../src/maps.js';

test('seeded regions remain reproducible and all seats have buildable resources',()=>{
  const keys=new Set();
  for(let seed=0;seed<36;seed++){
    const n=2+seed%3,d=frontier(seed,n);
    assert.deepEqual(survey(d),{errors:[],warnings:[]},d.name);
    keys.add(encodeChart(d).rows.join(''));
    const s=createGame(seed,{map:'frontier',lords:n});
    assert.deepEqual(chartOf(s,s.mapName,seed),d);
    for(const {x,y} of s.lords){
      const sites=new Set(['ironmine','quarry','wheatfarm']);
      for(let j=y-18;j<=y+18 && sites.size;j++)for(let i=x-18;i<=x+18 && sites.size;i++){
        const k=d.tiles[j*W+i];
        const kind=k===ORE?'ironmine':k===TERRAIN.ROCK?'quarry':k===TERRAIN.FERTILE?'wheatfarm':'';
        if(sites.has(kind) && canPlace(s,kind,i,j,-1).ok)sites.delete(kind);
      }
      assert.equal(sites.size,0,d.name);
    }
  }
  assert.equal(keys.size,36);
});
test('editing survives export, a new battle, save and reload without re-rolling terrain',()=>{
  const d=frontier(4294967295,4,0);
  brush(d,0,65,58,4);brush(d,6,65,58,4);
  const chart=encodeChart(d);
  assert.deepEqual(decodeChart(JSON.stringify(chart)),d);
  const s=newGame(27,['normal','easy','hard'],{map:'workshop',chart});
  for(let i=0;i<30;i++)step(s,.05);
  const saved=decode(encode(s));
  assert.deepEqual(saved.map,s.map);
  assert.equal(s.lords.length,4);assert.ok(!s.simErrors);
  assert.equal(s.map.rise[58*W+65],4);
  assert.equal(s.mapId,'workshop');
});
test('paint strokes respect protected plots and once-per-stroke height increments',()=>{
  const d=blankChart(),seen=new Map();
  brush(d,2,28,96,6);assert.equal(d.tiles[96*W+28],0);
  brush(d,6,60,55,2,seen);brush(d,6,61,55,2,seen);
  assert.equal(d.rise[55*W+60],4);
  assert.equal(d.rise[55*W+61],4);
  brush(d,7,60,55,2);assert.equal(d.rise[55*W+60],0);
  brush(d,2,51,60,4);assert.equal(moveKeep(d,1,51,60),'');assert.equal(d.tiles[60*W+51],0);
  assert.ok(moveKeep(d,2,52,61));assert.equal(d.slots.length,2);
});
test('imports require a valid chart, safe text, buildable keep plots and a connected battlefield',()=>{
  const d=blankChart(),file=encodeChart(d);
  for(const entry of [{name:'<img src=x>'},{slots:[[6,32],[44,64]]},{seed:'7'},{slots:[[50,45],[55,52]]},
    {format:'wrong'},{rows:[]},{version:2},{slots:[[10,10],[44,22],[69,89],[91,35],[96,110]]}]){
    assert.throws(()=>decodeChart({...file,...entry}));
  }
  d.tiles[96*W+28]=ORE;assert.throws(()=>decodeChart(encodeChart(d)),/foundation/);
  d.tiles.fill(0);for(let y=0;y<128;y++)d.tiles[y*W+65]=TERRAIN.WATER;
  assert.throws(()=>decodeChart(encodeChart(d)),/cut off/);
  d.tiles[65*W+65]=0;assert.equal(survey(d).errors.length,0);
  assert.equal(createGame(5,{map:'constructor'}).mapId,'twin-oases');
});
test('grade vertices, picking, walking and new foundations agree on the sculpted surface',()=>{
  const d=blankChart();for(let i=0;i<5;i++)brush(d,6,55,55,7);
  const s=createGame(22,{map:'workshop',chart:encodeChart(d),dunes:false}); // as in recordings from before the dunes
  const grid=heightGrid(s.map),at=(x,z)=>elevation(grid,x,z);
  assert.ok(Math.abs(at(55.1,55.8)-2.1)<.0001);
  const o={x:51,y:6,z:55},v={x:1,y:-1,z:0};
  const t=hitSurface(o,v,at);assert.ok(Math.abs(6-t-at(51+t,55))<.001);
  placeBuilding(s,'hovel',55,55,0,{free:true});
  assert.equal(elevation(heightGrid(s.map),55.1,55.8),0);
});
test('the original map catalog opens as editable charts',()=>{
  for(const id of Object.keys(MAPS)){
    const s=createGame(178,{map:id,lords:MAPS[id].rivals+1});
    const d=chartOf(s,MAPS[id].name,178);
    assert.deepEqual(survey(d).errors,[],id);
  }
});
