import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { PerspectiveCamera, BufferAttribute, BufferGeometry } from 'three';
import { GROVE, decodeGrove, groveLevel, treeSite, isBush } from '../src/grove.js';
import { GroveBatch } from '../src/grove-batches.js';
const asset=file=>new URL('../assets/'+file,import.meta.url);
const file=await readFile(asset('models/grove.bin'));
const data=await decodeGrove(file);

test('all eight tree and scrub models have three UV-mapped, indexed and rooted levels',()=>{
  assert.equal(GROVE.length,8);assert.ok(file.length<3_000_000);
  for(const name of GROVE){
    const heights=[],costs=[];
    for(const level of [0,1,2]){
      const {pos,uv,rig,tint,index}=data[name+level];
      const n=pos.length/3;
      assert.equal(uv.length,n*2);assert.equal(rig.length,n*4);assert.equal(tint.length,n*3);
      assert.ok(uv.every(x=>x>0&&x<1)&&pos.every(Number.isFinite));
      const g=new BufferGeometry();
      g.setAttribute('position',new BufferAttribute(pos,3));
      g.setIndex(new BufferAttribute(index,1));g.computeVertexNormals();g.computeBoundingBox();
      assert.ok(g.attributes.normal.array.every(Number.isFinite));
      assert.ok(g.boundingBox.min.y<=0&&g.boundingBox.min.y>-.16);
      const h=g.boundingBox.max.y;
      assert.ok(h>(isBush(name)?.2:1.75)&&h<(isBush(name)?.6:3.14),name+level);
      heights.push(h);costs.push(index.length/3);
      let folded=0,cut=0,fruit=0,wind=0;
      for(let i=0;i<n;i++){
        const kind=rig[4*i];
        if(kind===2)folded++;
        if(kind===3)cut++;
        if(kind===4)fruit++;
        if(rig[4*i+1]>60)wind++;
      }
      assert.ok(wind>0);
      if(name.includes('palm')){
        assert.ok(level===0?folded>16000&&cut===0:!folded&&cut>200);
        if(name==='datepalm'&&level<2)assert.ok(fruit>40);
      }
    }
    assert.ok(costs[0]>costs[1]*3&&costs[1]>costs[2]*2);
    if(!isBush(name))assert.ok(Math.max(...heights)/Math.min(...heights)<1.17);
  }
});
test('a damaged gzip or invalid model record rejects instead of rendering partial trees',async()=>{
  await assert.rejects(decodeGrove(file.subarray(0,40)));
  await assert.rejects(decodeGrove(gzipSync('OGV1xxxxxxxxxx')),/Invalid grove mesh/);
});
test('leaf alpha retains both gaps and foliage when filtered down to mid and far views',async()=>{
  for(const [suffix,side] of [['',4096],['-small',1024]]){
    const paint=sharp(asset('materials/grove'+suffix+'.webp').pathname);
    const relief=await sharp(asset('materials/grove-surface'+suffix+'.webp').pathname).metadata();
    assert.equal((await paint.metadata()).width,side);
    assert.deepEqual([relief.width,relief.height,relief.channels],[side/2,side/2,4]);
    const alpha=await paint.extract({left:side/2,top:side/4,width:side/2,height:side/2})
      .extractChannel(3).raw().toBuffer();
    const w=side/2;
    for(const step of [1,side/512,side/64]){
      let kept=0;
      for(let y=0;y<w;y+=step)for(let x=0;x<w;x+=step){
        let sum=0;
        for(let i=0;i<step;i++)for(let j=0;j<step;j++)sum+=alpha[(y+i)*w+x+j];
        if(sum>step*step*255*.245)kept++;
      }
      const ratio=kept/(w/step)**2;
      assert.ok(.24<ratio&&ratio<.56,'visible fraction '+ratio);
    }
  }
});
test('crowns narrow near walls and acacias only replace dry stands',()=>{
  const walls=new Uint16Array(9);
  const site=(o,c)=>treeSite(1,1,3,3,walls,o,c);
  assert.equal(site(false,.03).kind,'acacia');
  assert.equal(site(true,.03).kind,'palm');
  assert.equal(site(true,.99).kind,'palmcluster');
  walls[3]=16;
  const near=site(true,.99);
  assert.equal(near.kind,'palm');assert.ok(near.leanX>0&&near.width<1);
  walls[5]=20;assert.equal(site(true,.99).leanX,0);
  assert.ok(site(true,.99).width<near.width);
});
test('tree size thresholds retain the current mesh across small changes and Low caps detail',()=>{
  for(const small of [true,false]){
    const near=small?90:350,far=small?21:88;
    assert.equal(groveLevel(near,0,small),0);
    assert.equal(groveLevel(near,1,small),1);
    assert.equal(groveLevel(far,2,small),2);
    assert.equal(groveLevel(far,1,small),1);
    assert.equal(groveLevel(1200,0,small,true),1);
  }
});
class Batch {
  constructor(scene,geom){this.geom=geom;}
  begin(){this.n=0;}
  next(){return this.n++;}
  put(){}
  color(){}
  end(){}
}
function fixture(crop=false){
  const geom=()=>({attributes:{_grove:{array:new Float32Array(512)}},index:{count:120000},boundingBox:{max:{y:2.5}}});
  const m={geo:geom(),mid:geom(),lo:geom(),resolution:()=>1024,relief:()=>512,
    requests:0,refine(){this.requests++;},cultivated:crop};
  const b=new GroveBatch({},Batch,m);
  const camera=new PerspectiveCamera(36,16/9,.1,175);
  camera.position.set(0,1.25,0);camera.updateMatrixWorld();
  const run=(pixels,dt=0,low=false,cap=600000)=>{
    b.frame(camera,pixels,low,cap,120,dt);
    return b.groups.map(g=>g.n);
  };
  return {b,m,run,channel:level=>b.groups[level].geom.attributes._grove.array};
}
test('visible instances promote separately, respect budgets, and skip off-camera uploads',()=>{
  const {b,run,m}=fixture();
  b.begin();
  for(const [x,z] of [[54,-10],[0,20],[0,-149],[0,-76],[0,-18],[0,-5]])
    b.put(b.next(),x,0,z,0,1,1,1);
  b.end();
  assert.deepEqual(run(1080,0,true),[0,2,1]);assert.equal(m.requests,0);
  assert.deepEqual(run(1080),[1,1,1]);assert.equal(m.requests,1);
  b.begin();
  for(let i=0;i<25;i++)b.put(b.next(),i*.05,0,-6,0,1,1,1);
  b.end();assert.deepEqual(run(2160,0,false,160000),[4,21,0]);
  b.begin();b.end();assert.deepEqual(run(2160),[0,0,0]);
});
test('reversing zoom complements the foliage mask and still captures never retain a transition',()=>{
  const {b,run,channel}=fixture(true);
  b.put(b.next(),.73,0,-10,0,.8,1,.8,.42);b.end();
  assert.deepEqual(run(600),[0,1,0]);
  assert.deepEqual(run(1500,.07),[1,1,0]);
  const before=channel(0)[0];
  assert.ok(before>0&&before<1);assert.equal(channel(1)[0],-before);
  assert.deepEqual(run(600,.025),[1,1,0]);
  assert.ok(channel(0)[0]<before);assert.equal(channel(1)[0],-channel(0)[0]);
  assert.deepEqual(run(2000),[1,0,0]);
  assert.deepEqual([...channel(0).subarray(0,4)].map(x=>Number(x.toFixed(2))),[0,.42,.73,-10]);
  assert.deepEqual(run(115),[0,0,1]);
  assert.deepEqual([...channel(2).subarray(2,4)],[0,0]);
});
