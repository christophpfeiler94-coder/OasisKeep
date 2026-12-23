import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { arrowShape } from '../src/missiles.js';

for(const far of [false,true])test(`the ${far?'distant':'near'} arrow is whole, light and the right way out`,()=>{
  const g=arrowShape(far),p=g.attributes.position,n=g.attributes.normal,i=g.index,tris=i.count/3;
  assert.ok(far?tris<40:tris>150&&tris<420,tris+' triangles');
  for(const a of Object.values(g.attributes)){assert.equal(a.count,p.count);assert.ok(a.array.every(Number.isFinite));}
  const {min,max}=g.boundingBox;
  assert.ok(max.x>.02&&max.x<.05&&min.x<-.44&&min.x>-.48);                        // the tip leads, half a tile of shaft behind it
  assert.ok(Math.max(max.y,-min.y,max.z,-min.z)<.035,'slim');
  const [a,b,c,q,r]=Array.from({length:5},()=>new T.Vector3());let area=0;
  for(let k=0;k<i.count;k+=3){
    [a,b,c].forEach((v,j)=>v.fromBufferAttribute(p,i.getX(k+j)));
    q.subVectors(b,a).cross(r.subVectors(c,a));if(q.length()<1e-9)continue;area++;
    r.set(0,0,0);for(let j=0;j<3;j++)r.add(a.fromBufferAttribute(n,i.getX(k+j)));
    assert.ok(q.dot(r)>0,'triangle '+k/3+' faces inward');
  }
  assert.ok(area>tris*.9);
});
test('the near arrow has all its parts: ash, sinew, horn, steel, feather',()=>{
  const g=arrowShape(),parts=new Set();
  for(let k=0;k<g.attributes._make.count;k++)parts.add(g.attributes._make.getZ(k));
  assert.deepEqual([...parts].sort(),[0,1,2,3,4]);
});
