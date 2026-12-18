import test from 'node:test';
import assert from 'node:assert/strict';
import { groundFrame, footCode, wheelAngles, duneHeight, seatAt } from '../src/grounding.js';
const near=(x,y,tol=1e-5)=>assert.ok(Math.abs(x-y)<tol,`${x} vs ${y}`);

test('bilinear dune support at sample centres is continuous out to the map edge',()=>{
  const grid=Float32Array.of(0,1,1,2),sample=x=>duneHeight(grid,1,1,x,.5,2);
  near(sample(0),.5);near(sample(.25),.5);near(sample(.5),1);near(sample(.75),1.5);
  near(sample(.5-1e-6),sample(.5+1e-6));near(sample(.999),1.5);
  near(sample(1),0);near(sample(-1),0);
});

test('both chassis axes lie on the support plane in any travel direction',()=>{
  const at=(x,z)=>1.4+.3*x-.22*z;
  for(let dir=0;dir<6.28;dir+=.18){
    const out=groundFrame({},at,4,5,dir,.45);
    near(out.height,at(4,5));
    const {pitch,roll}=wheelAngles(out,out.along,out.across);
    const c=Math.cos(pitch),s=Math.sin(pitch),r=Math.sin(roll);
    const check=(x,y,z)=>near(at(4+Math.cos(dir)*x-Math.sin(dir)*z,5+Math.sin(dir)*x+Math.cos(dir)*z),out.height+y);
    check(c,s,0);check(s*r,-c*r,Math.cos(roll));
  }
});

test('a single exact float carries both foot gradients, including under a lunging torso',()=>{
  assert.equal(footCode(0,0),0);
  for(const a of [-.54,-.22,.11,.44])for(const b of [-.42,.51])for(const lean of [-.2,0,.24]){
    const f=footCode(a,b,lean);
    assert.ok(f<0);assert.equal(Math.fround(f),f);
    const code=-f-1,x=(Math.floor(code/2048)-1024)/1024,z=(code%2048-1024)/1024;
    const c=Math.cos(lean),s=Math.sin(lean);
    near(s+x*c,(c-x*s)*a,.0006);near(z*c,b-z*s*a,.0006);
  }
  assert.ok(Number.isFinite(footCode(20,15)));
});

test('riders sit on the moving deck without stretching the distance between seats',()=>{
  const rotate=(pt,p,r)=>seatAt({},...pt,2,1.3,4,.72,p,r);
  for(const p of [-.35,.2])for(const r of [-.13,.37]){
    const a=rotate([.19,.8,.24],p,r),b=rotate([.19,.8,-.24],p,r);
    near(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),.48);
    near(Math.hypot(a.x-2,a.y-1.3,a.z-4),Math.hypot(.19,.8,.24));
    near(a.y-b.y,-.48*Math.sin(r)*Math.cos(p));
  }
});
