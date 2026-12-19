import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Float32BufferAttribute, Vector3, Matrix4, Quaternion } from 'three';
import { crown, headMatrix } from '../src/sockets.js';

const helmet=[[-.03,.6,.03],[-.03,.6,-.03],[.03,.6,-.03],[.03,.6,.03]];
function pose(rotation=new Quaternion(),offset=new Vector3(0,.6,0),quiver=.52) {
  const geo=new BufferGeometry();
  const cap=helmet.flatMap(([x,y,z])=>new Vector3(x,y-.6,z).applyQuaternion(rotation).add(offset).toArray());
  cap.push(-.15,quiver,0,.2,1.56,0);
  geo.setAttribute('position',new Float32BufferAttribute(cap,3));
  geo.setAttribute('_wcol',new Float32BufferAttribute([...Array(23).fill(0),1],4));
  return geo;
}

test('helmet follows a nod and turn even when the quiver passes above it',()=>{
  const base=pose(),q=new Quaternion().setFromAxisAngle(new Vector3(1,.4,.7).normalize(),1);
  const at=new Vector3(-.2,.55,.09),bow=pose(q,at,.7);
  const socket=crown(bow,base);
  assert.ok(socket.at.distanceTo(at)<1e-6);
  assert.ok(socket.tilt.angleTo(q)<1e-5);
  assert.equal(socket,crown(bow,base));
});

test('headgear follows the GPU pose mix, torso twist, duck and instance scale',()=>{
  const base=pose(),end=pose(new Quaternion(),new Vector3(.1,.5,.1),.68);
  const m=new Matrix4().makeScale(1.3,1.3,1.3).setPosition(12,.6,17);
  const out=headMatrix(new Matrix4(),m.elements,0,crown(base),crown(end,base),.5,Math.PI/2,.5,.01);
  const expected=new Vector3(-.05-.025+.01,.55-.145*.5,.05).applyMatrix4(m);
  assert.ok(new Vector3().setFromMatrixPosition(out).distanceTo(expected)<1e-6);
  assert.ok(Math.abs(out.determinant()-1.3**3)<1e-6);
});
