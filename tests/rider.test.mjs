import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { solveArm, controls, rigRider } from '../src/rider-rig.js';
import { strikePose } from '../src/motion.js';

const keys=Array.from({length:6},(_,i)=>'attack'+i);
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6);
test('rider arm IK preserves bone lengths even with unreachable grips or straight poles',()=>{
  const a=new Vector3(1,2,3);
  for(const p of [new Vector3(0,1,0),new Vector3(0,0,1),new Vector3()]){
    for(const dy of [-1,0,.03,.13,.4]){
      const arm=solveArm(a,a.clone().add(new Vector3(0,dy,0)),p,.11,.13);
      close(a.distanceTo(arm.elbow),.11);
      close(arm.hand.distanceTo(arm.elbow),.13);
    }
  }
});

test('one shot has exact grip and nock controls on the frame before release',()=>{
  const bow=controls('horsearcher','nocked'),release=controls('horsearcher','attack3');
  assert.equal(bow.grip,bow.arms[0].hand);assert.equal(bow.nock,bow.arms[1].hand);
  assert.ok(bow.grip.distanceTo(bow.nock)>.13);
  assert.ok(bow.nock.y>.84);assert.ok(bow.draw);
  assert.ok(!release.draw);
  assert.ok(release.nock.distanceTo(release.grip)<.04);
  assert.ok(bow.grip.equals(release.grip));
  assert.equal(strikePose({},'horsearcher',keys,.01,1.3).to,'nocked');
  assert.equal(strikePose({},'horsearcher',keys,1.3,1.3).from,'attack3');
  const start=controls('camelknight','attack2'),hit=controls('camelknight','attack4');
  assert.ok(start.grip.y-hit.grip.y>.16);
  assert.ok(hit.up.x>.95 && hit.grip.x>.09);
});

test('all riding keys retain the same indices, UVs and vertex colours',()=>{
  for(const type of ['horsearcher','camelknight']){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute([-.07,.82,.04,0,0,0,.1,.1,0],3));
    g.setAttribute('uv',new Float32BufferAttribute([0,0,.2,.1,.23,.5],2));
    g.setIndex([0,1,2]);
    const frames=Object.fromEntries(['idle',...keys].map(f=>[f,g]));
    rigRider(type,frames);
    assert.ok(frames.idle.attributes.position.count>1000);
    for(const geom of Object.values(frames)){
      const a=geom.attributes;
      assert.equal(geom.index,frames.idle.index);
      assert.equal(a.uv,frames.idle.attributes.uv);
      assert.equal(a.position.count,a._wcol.count);
      assert.equal(a.position.count,a.uv.count);
      assert.ok(a.position.array.every(Number.isFinite));
      assert.ok(a.normal.array.every(Number.isFinite));
      assert.ok(geom.index.array.every(i=>i<a.position.count));
    }
  }
});
