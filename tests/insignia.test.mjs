import test from 'node:test';
import assert from 'node:assert/strict';
import { ConeGeometry,CylinderGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { insigniaGeometry } from '../src/insignia.js';
import { crown } from '../src/sockets.js';

test('every mark of experience is a clean, light mesh in the equipment material',()=>{
  for(const part of ['finial','holder','tail','royal']){
    const g=insigniaGeometry(part),n=g.attributes.position.count;
    for(const name of ['position','normal','uv','_paint','_finish'])
      assert.ok(g.attributes[name].count===n&&g.attributes[name].array.every(Number.isFinite),part+' '+name);
    assert.ok(Math.max(...g.index.array)<n);assert.ok(g.index.count/3<2200,part+' '+g.index.count/3);
    g.computeBoundingBox();assert.ok(g.boundingBox.max.y<.14&&g.boundingBox.min.y>-.1,part);
  }
});
test('a fitting sinks onto a spiked helmet and ignores a spear on the back',()=>{
  const cap=new CylinderGeometry(.05,.05,.1,16).translate(0,.55,0);
  assert.ok(crown(cap).taper<.01);
  const spike=new ConeGeometry(.05,.16,16,8).translate(0,.52,0);
  const {at,taper}=crown(spike);
  assert.ok(Math.abs(at.y-.6)<1e-6&&taper>.05&&taper<=.1);
  const spear=new CylinderGeometry(.004,.004,.7,6).translate(-.04,.35,-.1),man=mergeGeometries([cap,spear]);
  man.userData.crownWidth=.07;
  assert.ok(Math.abs(crown(man).at.z)<1e-6&&Math.abs(crown(man).at.y-.6)<1e-6);
});
