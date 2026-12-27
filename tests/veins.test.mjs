import test from 'node:test';
import assert from 'node:assert/strict';
import { stat, readFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { canPlace, createGame } from '../src/core.js';
import { newGame } from '../src/game.js';
import { tileOk } from '../src/ui-logic.js';
import { MAPS } from '../src/maps.js';
import { BUILDINGS, MAP_W as W, MAP_H as H, TERRAIN as T } from '../src/defs.js';

const lists=[...Object.keys(MAPS).map(map=>[map,1234]),['twin-oases',5],['canyon',77],['frontier',7],['frontier',21]];
const patches=m=>{const seen=new Set(),out=[];for(let i=0;i<W*H;i++)if(m.ore[i]&&!seen.has(i)){const p=[i];seen.add(i);for(const k of p)for(const j of [k+1,k-1,k+W,k-W])if(m.ore[j]&&!seen.has(j)){seen.add(j);p.push(j);}out.push(p);}return out;};
const free=t=>t!==T.WATER&&t!==T.ROCK;

test('iron stands in outcrops of its own, clear of the stone, as many as there were seams in the rock',()=>{
  for(const [map,seed] of lists){
    const s=createGame(seed,{map,lords:4}),old=createGame(seed,{map,lords:4,veins:false}),now=patches(s.map),before=patches(old.map);
    let within=0;
    for(const p of now){
      const in_=new Set(p),touches=p.some(i=>[-1,0,1].some(b=>[-1,0,1].some(a=>s.map.terrain[i+a+b*W]===T.ROCK&&!in_.has(i+a+b*W))));
      if(touches){within++;continue;}
      assert.ok(p.length===9||p.length===4,map+' '+p.length);
      // a free ring round it, so that no way is closed and a mine has a door on every side
      for(const i of p)for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)assert.ok(in_.has(i+a+b*W)||free(s.map.terrain[i+a+b*W]),map);
    }
    assert.ok(within<=now.length*.1,`${map} ${seed}: ${within} of ${now.length} still in the stone`);
    assert.ok(now.length>=before.length*.9,`${map} ${seed}: ${now.length} veins, ${before.length} seams`);
    for(let i=0;i<W*H;i++)if(old.map.ore[i]&&!s.map.ore[i])assert.equal(s.map.terrain[i],T.ROCK,'the seam is stone now');
  }
});
test('every lord can mine near his keep, on every map',()=>{
  for(const [map,seed] of lists){
    const s=createGame(seed,{map,lords:4});
    for(const l of s.lords){
      let ok=false;for(let y=l.y-18;y<=l.y+18&&!ok;y++)for(let x=l.x-18;x<=l.x+18&&!ok;x++)ok=canPlace(s,'ironmine',x,y,-1).ok;
      assert.ok(ok,map+' '+seed+' lord '+l.owner);
    }
  }
});
test('quarries keep to the stone and mines to the iron; battles from before keep their old rule',()=>{
  const s=newGame(1234),p=patches(s.map).find(p=>p.length===9),x=p[0]%W,y=p[0]/W|0;
  assert.equal(canPlace(s,'ironmine',x,y,-1).ok,true);assert.equal(tileOk(s,BUILDINGS.quarry,x,y),false);
  assert.deepEqual(canPlace(s,'quarry',x,y,-1),{ok:false,reason:'This is iron ore: an Iron Mine goes here'});
  s.roster=10;assert.equal(canPlace(s,'quarry',x,y,-1).ok,true);
});
test('the vein is light to draw: three groups, one material, four free scans',async()=>{
  await MeshoptDecoder.ready;const file=new URL('../assets/models/ironvein.js',import.meta.url);
  assert.ok((await stat(file)).size<1.7e6);
  const doc=await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder}).readBinary(new Uint8Array(Buffer.from((await import(file)).default,'base64')));
  const meshes=doc.getRoot().listMeshes();assert.deepEqual(meshes.map(m=>m.getName()).sort(),['vein0','vein1','vein2']);assert.equal(doc.getRoot().listMaterials().length,1);
  for(const m of meshes)assert.ok(m.listPrimitives()[0].getIndices().getCount()/3<2300,m.getName());
  const pins=Object.values(JSON.parse(await readFile(new URL('../tools/ironvein/sources.json',import.meta.url),'utf8')));
  assert.ok(pins.length>=20&&pins.every(p=>/^https:\/\/dl\.polyhaven\.org\//.test(p.url)));
});
test('a campaign recorded before the iron moved plays to the same end, its first buildings on their old ground',async()=>{
  const {playback,readReplay}=await import('../src/replay.js');
  const tape=await readFile(new URL('./fixtures/campaign-roster10.json',import.meta.url),'utf8'); // m1, recorded by the version before this rule
  const film=playback(readReplay(tape));
  assert.equal(film.state.roster,10);assert.ok(film.seek(film.duration)&&film.verified);
});
