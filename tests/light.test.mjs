import test from 'node:test';
import assert from 'node:assert/strict';
import { LIGHT, lighting, setLighting, skyAt } from '../src/fxprefs.js';
import props from '../assets/models/crafted.js';

test('visual time follows the simulation, with fixed hours and a continuous day boundary', () => {
  for (const setting of LIGHT.slice(1)) assert.deepEqual(skyAt(0,setting),skyAt(724,setting));
  assert.equal(skyAt(0).lamps,0); assert.equal(skyAt(176).lamps,1);
  assert.deepEqual(skyAt(0),skyAt(360));
  for (let t=0; t<=360; t+=.5) {
    const {day,lamps,warm,height} = skyAt(t);
    for (const v of [day,lamps,warm,height]) assert.ok(v>=0 && v<=1);
  }
  setLighting('Moonlight'); setLighting('bad');
  assert.equal(lighting(),'Moonlight'); setLighting('Cycle');
});

test('Blender prop data has valid indices and palette entries, with a far lamp below 100 triangles', () => {
  for (const [k,[palette,points,indices]] of Object.entries(props)) {
    const p = Buffer.from(points,'base64'), i = Buffer.from(indices,'base64');
    assert.ok(p.length>0 && p.length%7===0);
    assert.ok(i.length>0 && i.length%6===0);
    for (let j=6;j<p.length;j+=7) assert.ok(p[j]<palette.length);
    for (let j=0;j<i.length;j+=2) assert.ok(i.readUInt16LE(j)<p.length/7);
    if (k==='lanternFar') assert.ok(i.length<600);
  }
});
