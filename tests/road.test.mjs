import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { stat } from 'node:fs/promises';
import { MAP_W } from '../src/defs.js';
import { ROAD_RES, W, H, decode, roadRaster, paintRoads } from '../src/road-map.js';
import { laneGeometry } from '../src/render-road.js';
import { buildingGeometry } from '../src/render-models.js';

const blank=roadRaster();
function lay(cells,linked=true,doors=[]){
  const data=blank.slice(),own=new Set([...cells,...doors].map(String));
  paintRoads(data,cells.map(([x,y])=>({x,y,linked,joined:(a,b)=>own.has([x+a,y+b].join())})));
  return (x,y,c=0)=>data[4*(Math.floor(y*ROAD_RES)*W+Math.floor(x*ROAD_RES))+c];
}
const near=(v,d)=>assert.ok(Math.abs(decode(v)-d)<.004,`${decode(v)} is not ${d}`);

test('the road map measures the way to the edge for a street, a corner, a door and a single tile',()=>{
  const street=lay([[10,10],[11,10],[12,10]]);
  near(street(11.4,10.4),.375);near(street(11.4,10.1),.125);near(street(12,10.4),.375);   // no edge between two tiles
  near(street(10.1,10.4),.125);                                                           // but one where the street ends
  near(street(11.4,9.9),-.125);assert.equal(street(11.4,8.9),0);
  const corner=lay([[10,10],[11,10],[10,11]]);
  near(corner(10.9,10.9),Math.hypot(.125,.125));                                          // the inside of the turn
  const square=lay([[10,10],[11,10],[10,11],[11,11]]);
  near(square(10.9,10.9),.5);
  const door=lay([[10,10]],true,[[11,10]]);
  near(door(10.9,10.4),.375);near(door(10.1,10.4),.125);
  const alone=lay([[10,10]],false);
  for(const [x,y] of [[10.1,10.4],[10.9,10.4],[10.4,10.1],[10.4,10.9]])near(alone(x,y),.125);
  assert.equal(alone(10.4,10.4,3),0);assert.equal(street(10.4,10.4,3),255);
});

test('roads on the rim of the map stay on their own row, and pulling a road up leaves no trace',()=>{
  const rim=lay([[MAP_W-1,5],[0,7]]);
  assert.equal(rim(0,6.1),0);assert.equal(rim(MAP_W-.1,6.6),0);
  const data=blank.slice();
  paintRoads(data,[{x:4,y:4,linked:true,joined:()=>false}]);paintRoads(data,[]);
  assert.deepEqual(data,blank);
  assert.equal(data.length,4*W*H);
});

test('a road tile costs two triangles and its sheets stay a small download that tiles',async()=>{
  assert.equal(laneGeometry().index.count/3,2);
  assert.ok(buildingGeometry('road',0).attributes.position.count>0);                      // what the builder's hand holds
  let bytes=0;
  for(const [name,w,h] of [['paving',2048,2048],['paving-small',512,512],['paving-surface',4096,1024],['paving-surface-small',1024,256]]){
    const path=new URL('../assets/materials/'+name+'.webp',import.meta.url).pathname;
    bytes+=(await stat(path)).size;
    const {data,info}=await sharp(path).removeAlpha().raw().toBuffer({resolveWithObject:true});
    assert.deepEqual([info.width,info.height],[w,h]);
    // Across the border neighbouring texels differ no more than they do inside a sheet.
    const n=h,at=(x,y)=>data[3*(y*w+x)+1];
    let rim=0,inner=0;
    for(let i=0;i<n;i++){
      rim+=Math.abs(at(0,i)-at(n-1,i))+Math.abs(at(i,0)-at(i,n-1));
      for(let k=1;k<9;k++){const c=Math.floor(k*n/9);inner+=(Math.abs(at(c,i)-at(c-1,i))+Math.abs(at(i,c)-at(i,c-1)))/8;}
    }
    assert.ok(rim<inner*1.5,`${name}: ${rim/n} across the border, ${inner/n} inside`);
  }
  assert.ok(bytes<1.5e6,bytes+' bytes');
});
