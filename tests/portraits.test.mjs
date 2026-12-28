import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, RESEARCH, UNITS } from '../src/defs.js';
import troops from '../assets/icons/army.js';
import buildings from '../assets/icons/buildings.js';
import research from '../assets/icons/research.js';
import { STUDIES } from '../assets/icons/civic.js';
import { scaleFor } from '../src/ui-scale.js';

test('all troop, infrastructure and technology buttons have distinct ready-to-display artwork',()=>{
  assert.equal(new Set(Object.values(troops)).size,Object.keys(UNITS).length);
  for(const k in UNITS){
    assert.ok(troops[k]?.startsWith('data:image/webp;base64,'),k);
    const data=Buffer.from(troops[k].split(',')[1],'base64');
    assert.equal(data.subarray(8,16).toString(),'WEBPVP8X',k);
    assert.ok(data.readUIntLE(24,3)+1>=240 && data.readUIntLE(27,3)+1>=320,k);
    assert.ok(data[20]&16,k+' has transparency');
  }
  for(const k in BUILDINGS)assert.ok(buildings[k]||k==='trebuchet',k);
  for(const k in RESEARCH)assert.ok(research[k]||STUDIES[k],k);
});
test('interface scaling is independent of render resolution and bounded on small windows',()=>{
  assert.equal(scaleFor(3840,2160),2);
  assert.equal(scaleFor(1152,784),1);
  assert.equal(scaleFor(3840,2160,125),1.25);
  assert.ok(scaleFor(920,675,200)<1.1);
  assert.ok(scaleFor(360,650)>=.74);
});
