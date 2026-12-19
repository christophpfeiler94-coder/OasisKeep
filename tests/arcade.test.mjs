import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import sharp from 'sharp';
import { arcade } from '../tools/observatory-shell.mjs';
import { cuts, WIDTH, BORDER } from '../tools/observatory-trims.mjs';
import { arcadeLayers } from '../src/instrument-pack.js';
import { DECK } from '../src/observatory-deck.js';

const layers=await arcadeLayers(s=>Buffer.from(s,'base64'));
function region(uv,i){
  const u=uv.getX(i)*WIDTH,v=uv.getY(i)*WIDTH,pad=BORDER-.1;
  return Object.keys(cuts).find(k=>{
    const [x,y,w,h]=cuts[k];
    return u>=x+pad&&u<=x+w-pad&&v>=y+pad&&v<=y+h-pad;
  });
}
test('the tower fits four tiles and all three UV sets remain within individual padded islands',()=>{
  let total=0;
  for(let level=0;level<3;level++){
    const g=layers[level],source=arcade(level),bb=g.boundingBox;
    assert.ok(bb.min.x>=-2&&bb.min.z>=-2&&bb.max.x<=2&&bb.max.z<=2);
    assert.ok(bb.min.y>=-.01&&bb.max.y>=DECK.height+.2);
    assert.equal(g.index.count,source.index.count);
    assert.ok(g.index.count/3<[38000,15000,4500][level]);
    const {position,normal,uv,_shelter, _finish}=g.attributes;
    for(const [name,scale] of [['position',8192],['uv',65535],['_finish',255]]){
      const arr=g.attributes[name].array,prev=source.attributes[name].array;
      assert.ok(arr.every((p,i)=>Math.abs(p-prev[i])<.51/scale));
    }
    const islands=[];
    for(let i=0;i<position.count;i++){
      assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-5);
      assert.ok(_shelter.getX(i)>=.3&&_shelter.getX(i)<=1);
      const chart=region(uv,i);
      assert.ok(chart,'unmapped vertex '+i);
      islands.push(chart);
      if(_finish.getX(i)>0)assert.ok(chart==='screen'||chart==='shutter');
      if(_finish.getY(i)>0)assert.equal(chart,'limestone');
    }
    assert.ok(_shelter.array.some(v=>v<.6),'no baked recess shadows');
    const indices=g.index.array;
    for(let i=0;i<indices.length;i+=3){
      const label=islands[indices[i]];
      assert.equal(label,islands[indices[i+1]]);
      assert.equal(label,islands[indices[i+2]]);
    }
    if(!level)assert.deepEqual(new Set(islands),new Set(Object.keys(cuts)));
    total+=g.index.count/3;
  }
  assert.ok(total<56000);
});

test('each external opening meets a recessed screen, the entrance is closed and the quadrant is exposed',()=>{
  for(const geo of layers){
    const tower=new T.Mesh(geo),ray=new T.Raycaster();
    for(let j=0;j<22;j++){
      const angle=(j<17?20+15*(j+.5):275+14.9*(j-16.5))*Math.PI/180;
      for(let f=0;f<(j<17?3:2);f++){
        if((j===3||j===4)&&f<2)continue;
        ray.ray.direction.set(-Math.cos(angle),0,-Math.sin(angle));
        ray.ray.origin.set(DECK.x,.334+f*.671,DECK.z).addScaledVector(ray.ray.direction,-2.16);
        const first=ray.intersectObject(tower)[0];
        assert.ok(first&&first.distance<.65,'missing arch at '+j+'/'+f);
        const tile=region(geo.attributes.uv,first.face.a);
        assert.ok(tile==='shutter'||tile==='screen','obstructed screen at '+j+'/'+f);
      }
    }
    const a=80*Math.PI/180;
    ray.ray.direction.set(-Math.cos(a),0,-Math.sin(a));
    ray.ray.origin.set(DECK.x+.135,.34,DECK.z).addScaledVector(ray.ray.direction,-2.14);
    const door=ray.intersectObject(tower)[0];
    assert.equal(region(geo.attributes.uv,door.face.a),'gate');
    for(let i=3;i<17;i+=3){
      const a=(20+i*15)*Math.PI/180;
      ray.ray.direction.set(-Math.cos(a),0,-Math.sin(a));
      for(const h of [.019,.084,.162,.193]){
        ray.ray.origin.set(DECK.x,DECK.height+h,DECK.z).addScaledVector(ray.ray.direction,-2.14);
        const seal=ray.intersectObject(tower)[0];
        assert.equal(region(geo.attributes.uv,seal.face.a),'sun','coping obscures a rosette');
      }
    }
    ray.ray.direction.set(0,-1,0);ray.ray.origin.set(.75,5,-.55);
    const sight=ray.intersectObject(tower);
    assert.ok(sight[0].point.y>1.5&&sight[0].point.y<1.78,'sight obstructed');
    assert.ok(sight.at(-1).point.y<.03,'no foundation');
  }
});

test('the four wall maps have independent colour and surface resolutions',async()=>{
  for(const [suffix,side,channels] of [['',4096,3],['-small',1024,3],['-surface',2048,4],['-surface-small',512,4]]){
    const t=sharp(new URL('../assets/materials/arcade'+suffix+'.webp',import.meta.url).pathname);
    const meta=await t.metadata();
    assert.deepEqual([meta.width,meta.height,meta.channels],[side,side,channels]);
    if(channels===4){
      const {channels:bands}=await t.stats();
      for(const band of bands)assert.ok(band.max-band.min>55);
      assert.equal(bands[2].min,0);assert.ok(bands[2].max>170);
    }
  }
});
