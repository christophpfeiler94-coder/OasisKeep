import test from 'node:test';
import assert from 'node:assert/strict';
import {silk} from '../src/silk.js';

test('gusts move a flag without stretching its warp or unpinning the hoist',()=>{
  const flag=silk(),a=flag.points,base=a.slice(),cols=flag.cols;
  let movement=0;
  for(let f=0;f<120;f++){
    flag.advance(1/60,f<40?.14:2.41,.2);
    movement=Math.max(movement,Math.abs(a.at(-1)-base.at(-1)));
    for(let y=0;y<=flag.rows;y++){
      const start=y*(cols+1)*3;
      for(let d=0;d<3;d++)assert.equal(a[start+d],base[start+d]);
      for(let x=1;x<=cols;x++){
        const i=start+3*x;
        assert.ok(Math.hypot(a[i]-a[i-3],a[i+1]-a[i-2],a[i+2]-a[i-1])<=1.066*flag.dx);
      }
    }
  }
  assert.ok(movement>.08);
  const frozen=a.slice();flag.advance(0,3,7);
  assert.deepEqual(a,frozen);
});
test('cloth integration is independent of frame rate',()=>{
  const a=silk(),b=silk();
  for(let i=0;i<60;i++)a.advance(1/60,1.3,1);
  for(let i=0;i<24;i++)b.advance(1/24,1.3,1);
  assert.deepEqual(a.points,b.points);
});
