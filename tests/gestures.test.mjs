import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { planePoint, cameraGesture, touchSequence, twoFingers } from '../src/gestures.js';

const rect={left:18,top:11,width:784,height:410};
const cam=()=>({x:52,y:78,dist:19,yaw:-.59,pitch:.68});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} differs from ${b}`);
test('gesture projection matches the game lens all the way to the edges',()=>{
  for(const dist of [3,20,80])for(const yaw of [-2,.9,3.8]){
    const c={...cam(),dist,yaw},camera=new T.PerspectiveCamera(36,rect.width/rect.height,.1,178);
    const r=dist*Math.cos(c.pitch);
    camera.position.set(c.x+r*Math.sin(yaw),dist*Math.sin(c.pitch),c.y+r*Math.cos(yaw));
    camera.lookAt(c.x,0,c.y);camera.updateMatrixWorld();
    for(const x of [18,226,802])for(const y of [11,287,421]){
      const p=planePoint(c,rect,{x,y}),v=new T.Vector3(p.x,0,p.y).project(camera);
      close(rect.left+rect.width*(v.x+1)/2,x);
      close(rect.top+rect.height*(1-v.y)/2,y);
    }
  }
});

test('each pan and pinch keeps the world anchor under the fingers and clamps reach',()=>{
  const c=cam(),p={x:170,y:100},q={x:211,y:252};
  const at=planePoint(c,rect,p);
  cameraGesture(c,rect,p,q);
  const mid=planePoint(c,rect,q);
  close(at.x,mid.x);close(at.y,mid.y);close(c.dist,19);
  const two=twoFingers({x:201,y:252},{x:221,y:252});
  const end=twoFingers({x:107,y:60},{x:107,y:260});
  cameraGesture(c,rect,two,end);
  close(c.dist,3);close(c.yaw,cam().yaw+Math.PI/2);
  const final=planePoint(c,rect,end);
  close(at.x,final.x);close(at.y,final.y);
  c.dist=25;cameraGesture(c,rect,end,two);
  close(c.dist,80);
  cameraGesture(c,rect,{...end,angle:Math.PI-.015},{...end,angle:-Math.PI+.015});
  close(c.yaw,cam().yaw+.03);
});

function sequence(){
  const log=[];
  const path=touchSequence({
    begin(){return 'command';},tap(m,p,h){log.push(h?'hold':'tap');},
    transform(){log.push('pinch');},cancel(){log.push('cancel');},
    dragMode(m,held){return held?'line':'pan';},
    drag(m){log.push(m);},finish(m){log.push('end '+m);}
  });
  return {path,log};
}
const p=(x,time)=>({x,y:59,time});
test('a second finger cancels placement or an order even when first lifted last',()=>{
  for(const first of [1,2]){
    const {path,log}=sequence();
    path.down(1,p(20,0));path.move(1,p(43,500));
    path.down(2,p(86,510));path.move(1,p(20,520));path.up(first,p(100,560));
    path.move(3-first,p(130,590));path.up(3-first,p(130,610));
    assert.deepEqual(log,['line','cancel','pinch']);
    assert.equal(path.active,false);
    path.down(1,p(14,700));path.up(1,p(13,780));
    assert.equal(log.at(-1),'tap');
  }
});
test('slop, long holds, cancelled pointers and drag completion are mutually exclusive',()=>{
  const {path,log}=sequence();
  path.down(1,p(0,0));path.move(1,p(6,170));path.up(1,p(7,375));
  path.down(1,p(0,500));path.move(1,p(9,574));path.up(1,p(16,982));
  path.down(1,p(0,1100));path.up(1,p(66,1601));
  path.down(1,p(0,1800));path.cancel();path.up(1,p(128,2600));
  assert.deepEqual(log,['hold','pan','pan','end pan','line','end line','cancel']);
});
