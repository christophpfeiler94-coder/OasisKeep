import assert from 'node:assert/strict';
import {LANDMARKS} from '../src/civilizations.js';
import {geometry} from './monuments.mjs';
import {stoneLayers} from '../src/landmarks.js';
import {BUILDING_H} from '../src/render-models.js';
import {assembly} from '../src/render-build.js';

for(const [type,def] of Object.entries(LANDMARKS)){
  const lods=await stoneLayers(type,s=>Buffer.from(s,'base64'));
  assert.equal(lods.length,3);
  let cost=Infinity;
  for(const [level,g] of lods.entries()){
    const src=geometry(type,level);
    const count=g.attributes.position.count;
    assert.equal(g.index.count,src.attributes.position.count);
    assert.ok(g.index.count<cost);
    cost=g.index.count;
    for(const i of g.index.array)assert.ok(i<count);
    const {max,min}=g.boundingBox;
    assert.ok(Math.max(max.x,-min.x)<=def.w/2 && Math.max(max.z,-min.z)<=def.h/2);
    assert.ok(Math.abs(min.y)<.005 && Math.abs(max.y-BUILDING_H[type])<.012);
    const a=g.attributes;
    for(const k of ['position','normal','color','_shelter','_bounce']){
      assert.equal(a[k].count,count);
      assert.ok(a[k].array.every(Number.isFinite));
    }
    assert.ok(a._shelter.array.some(f=>f<.6));
    assert.ok(a._bounce.array.some(f=>f>.065));
    const rec={parts:[],mesh:{geometry:g},b:{works:0,raisedAt:0}};
    assembly(rec,0);
    const beginning=rec.mesh.geometry.drawRange.count;
    rec.b.works=.6;assembly(rec,15);
    assert.ok(rec.mesh.geometry.drawRange.count>beginning);
    rec.b.works=1;assembly(rec,100);
    assert.equal(rec.mesh.geometry,g);
    console.log(type,level,count,'vertices',cost/3,'triangles');
  }
}
