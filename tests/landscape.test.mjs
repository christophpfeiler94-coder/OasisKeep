import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, placeBuilding } from '../src/core.js';
import { MAPS, mapDef } from '../src/maps.js';
import { MAP_W as W, MAP_H as H, TERRAIN as T } from '../src/defs.js';
import { landCover, distances, wear, tread, N, FINE } from '../src/land-cover.js';
import { plantings, reader, screeMesh } from '../src/planting.js';
import { checksum } from '../src/battle.js';

const all=[...Object.keys(MAPS).map(map=>[map,1234]),['frontier',7],['frontier',21]].map(([map,seed])=>{
  const s=createGame(seed,{map,lords:4}),before=checksum(s),cover=landCover(s.map,mapDef(map));
  return {map,s,before,cover,F:reader(cover),list:plantings(s.map,cover)};
});

test('distance field: the nearest set cell, exactly',()=>{
  const set=new Uint8Array(N*N),spots=[[3,5],[40,41],[200,17],[255,255],[90,180]];
  for(const [x,y] of spots)set[y*N+x]=1;
  const d=distances(set);
  for(let k=0;k<400;k++){const x=k*37%N,y=k*91%N;
    assert.ok(Math.abs(d[y*N+x]-Math.min(...spots.map(([a,b])=>Math.hypot(a-x,b-y))))<1e-3);}
});
test('the picture follows the tiles: what is soil, rock, iron or water to the rules lies on that side of its border',()=>{
  for(const {map,s,F} of all){
    let wrong=0,seen=0;
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      const i=y*W+x,k=s.map.terrain[i],u=x+.5,v=y+.5;
      // tiles that stand alone may be rounded off a little; the middle of any tile must not be far on the wrong side
      if(k===T.FERTILE){seen++;if(F.green(u,v)<-.1)wrong++;}
      if(k===T.SAND){seen++;if(F.green(u,v)>.35||F.rock(u,v)>.35||F.water(u,v)>.35)wrong++;}
      if(k===T.ROCK){seen++;if(F.rock(u,v)<-.1)wrong++;}
      if(k===T.WATER){seen++;if(F.water(u,v)<-.1)wrong++;}
      if(s.map.ore[i]&&F.iron(u,v)<0)wrong++;
    }
    assert.ok(wrong/seen<.005,map+': '+wrong+' of '+seen);
  }
});
test('scenery is scenery: the game is the same before and after, and the same map is planted the same way',()=>{
  for(const {s,before,cover,list,map} of all){
    assert.equal(checksum(s),before);
    assert.deepEqual(plantings(s.map,landCover(s.map,mapDef(map))),list);
    assert.equal(cover.length,N*N*8);
  }
});
test('plants stand where they could live, stones where they could have fallen',()=>{
  for(const {map,s,F,list} of all){
    const count={};
    for(const p of list){
      count[p.kind]=(count[p.kind]||0)+1;
      const k=s.map.terrain[p.i],x=p.i%W,y=p.i/W|0;
      assert.ok(Math.abs(p.x-x-.5)<=.5&&Math.abs(p.z-y-.5)<=.5,'inside its own tile');
      assert.ok(k!==T.PALM&&!(s.map.ore[p.i]),'clear of palms and iron');
      if(p.kind==='rock')assert.ok(k===T.ROCK||F.rock(x+.5,y+.5)>-1.4&&p.s<.6,'a loose boulder is small, so it never reads as quarry stone');
      if(/^(sedge|lotus|bank)/.test(p.kind))assert.ok(k===T.WATER||F.water(x+.5,y+.5)>-1.4,'reeds at the water');
      if(/^(grass|grassstrip)$/.test(p.kind))assert.ok(k===T.FERTILE||F.water(x+.5,y+.5)>-1.4);
      if(k===T.SAND)assert.ok(!(s.map.dune?.h[p.i]>20),'nothing roots in moving sand');
    }
    const rocks=s.map.terrain.reduce((n,k,i)=>n+(k===T.ROCK&&!s.map.ore[i]),0);
    assert.ok(list.filter(p=>p.kind==='rock'&&s.map.terrain[p.i]===T.ROCK).length===rocks,'every rock tile keeps its boulder: '+map);
    assert.ok(list.length<10500,map+' '+list.length+' '+JSON.stringify(count));
  }
});
test('ways are worn from every house to the keep, and stop where the houses are gone',()=>{
  const s=createGame(1234,{map:'twin-oases'}),l=s.lords[0],cover=landCover(s.map,mapDef('twin-oases'));
  const b=placeBuilding(s,'hovel',l.x-6,l.y+6,0,{free:true}),before=checksum(s);
  const sum=o=>wear(s,o).reduce((a,v)=>a+v,0),field=wear(s,0),keep=[...s.buildings.values()].find(b=>b.type==='keep'&&b.owner===0);
  const mid=Math.floor((b.y+b.h/2+keep.y+keep.h/2)/2*FINE)*N+Math.floor((b.x+b.w/2+keep.x+keep.w/2)/2*FINE);
  let best=0;for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)best=Math.max(best,field[mid+j*N+i]);
  assert.ok(best>.3,'half way between house and keep the ground is trodden');
  assert.equal(checksum(s),before);
  tread(cover,[field]);assert.ok(reader(cover).trodden(b.x-.2,b.y+.5)>.2);
  const long=sum(0);s.buildings.delete(b.id);assert.ok(sum(0)<long);
});
test('a handful of scree is cheap',()=>{
  const near=screeMesh()[2].length/3,far=screeMesh(true)[2].length/3;
  assert.ok(near<190&&far<100,near+' '+far);
  for(const m of [screeMesh(),screeMesh(true)]){assert.equal(m[0].length,m[1].length);assert.ok(Math.max(...m[2])<m[0].length/3);}
});
