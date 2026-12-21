import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AnimationMixer, BufferAttribute, Vector3 } from 'three';
import { sourceUnit } from '../tools/source-unit.mjs';
import { surfaceMetrics } from '../tools/surface-metrics.mjs';
import { fitDervish, whirlAngle } from '../src/dervish.js';
import { UNITS } from '../src/defs.js';

test('two full turns per heal take equal angular steps across both clip boundaries',()=>{
  const duration=UNITS.dervish.cd/2;
  for(let i=1;i<=240;i++){
    const angle=t=>whirlAngle(t*duration/120,duration);
    assert.ok(Math.abs(angle(i)-angle(i-1)-Math.PI/60)<1e-8);
  }
  assert.ok(Math.abs(whirlAngle(UNITS.dervish.cd,duration)-4*Math.PI)<1e-9);
});

test('pose fitting separates the hem and feet and keeps the cuff off the waist',async()=>{
  const {model}=await sourceUnit('dervish');
  const source=model.scene.getObjectByProperty('isSkinnedMesh',true);
  const original=source.geometry.attributes.skinWeight.array.slice();
  const {skin,grip}=fitDervish(source);
  const geo=skin.geometry;
  assert.notEqual(source.geometry,geo);
  assert.deepEqual(source.geometry.attributes.skinWeight.array,original);
  const {position:p,skinWeight:w}=geo.attributes;
  for(let i=0;i<p.count;i++){
    let sum=0;
    for(let d=0;d<4;d++){
      const v=w.getComponent(i,d);
      assert.ok(v>=-1e-7&&v<=1);
      sum+=v;
    }
    assert.ok(Math.abs(sum-1)<1e-5);
  }
  const bones=source.skeleton.bones;
  const joint=name=>bones.find(b=>b.name==='mixamorig'+name);
  const mixer=new AnimationMixer(model.scene);
  const wrist=new Vector3(),elbow=new Vector3(),shaft=new Vector3(.025,1,.26).normalize();
  const v=new Vector3(),g=geo.clone();
  const out=new Float32Array(p.count*3);
  g.setAttribute('position',new BufferAttribute(out,3));
  for(const clip of model.animations){
    const spinning=clip.name==='Whirl';
    const count=spinning?12:8;
    mixer.stopAllAction();
    mixer.clipAction(clip).reset().play();
    for(let j=0;j<count;j++){
      mixer.setTime(clip.duration*j/count);
      if(spinning)joint('Hips').quaternion.identity();
      model.scene.updateMatrixWorld(true);
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i);
        skin.applyBoneTransform(i,v).applyMatrix4(source.matrixWorld).toArray(out,3*i);
      }
      if(spinning){
        elbow.setFromMatrixPosition(joint('RightForeArm').matrixWorld);
        grip(out,0,shaft,elbow,wrist);
        // Fingers should touch opposite sides of the actual 0.024 wide shaft.
        let positive=0,negative=0;
        for(let i=0;i<p.count;i++){
          v.fromArray(out,3*i).sub(wrist);
          if(Math.abs(v.dot(shaft))>.027)continue;
          v.addScaledVector(shaft,-v.dot(shaft));
          if(Math.abs(v.length()-.012)<.007)v.x>0?positive++:negative++;
        }
        assert.ok(positive>1&&negative>1,[j,positive,negative]);
      }
      const m=surfaceMetrics(g,2048);
      assert.equal(m.invalid,0);
      assert.equal(m.flat,0);
      assert.ok(m.stretched<1.1,clip.name+' '+j+' '+m.stretched);
    }
  }
});
