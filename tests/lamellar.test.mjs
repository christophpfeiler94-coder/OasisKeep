// Lamellar armour is measured on the body and carried by it (src/lamellar.js). A man of tubes stands in for the soldier.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { armourPlan,ARMOURED } from '../src/lamellar.js';

const {sin,cos,PI,hypot}=Math;
// A closed tube from a to b, wide in x and z (or round a limb).
function tube(out,a,b,rx,rz,rings=14,sides=28){
  const d=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize(),u=new T.Vector3(1,0,0).addScaledVector(d,-d.x).normalize(),w=new T.Vector3().crossVectors(d,u),first=out.p.length/3;
  for(let i=0;i<=rings;i++)for(let j=0;j<sides;j++){const t=i/rings,q=j/sides*PI*2;for(const k of [0,1,2])out.p.push(a[k]+(b[k]-a[k])*t+u.getComponent(k)*cos(q)*rx+w.getComponent(k)*sin(q)*rz);}
  for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){const e=(j+1)%sides,A=first+i*sides+j,B=first+i*sides+e,C=A+sides,D=B+sides;out.i.push(A,B,D,A,D,C);}
  return [first,out.p.length/3];
}
function man(){
  const out={p:[],i:[]},arms=[];
  tube(out,[0,.2,0],[0,.52,0],.06,.085);
  for(const pts of [[[-.012,.486,.083],[-.043,.392,.118],[-.004,.29,.13]],[[-.02,.486,-.083],[-.062,.409,-.093],[.04,.365,-.109]]])
    for(const [k,[a,b]] of [[pts[0],pts[1]],[pts[1],pts[2]]].entries())arms.push([k,pts,...tube(out,a,b,.024,.024,10,16)]);
  const figure=f=>{const g=new T.BufferGeometry(),p=Float32Array.from(out.p);f(p);g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(out.i);g.computeVertexNormals();return g;};
  const swing=(p,angle)=>{for(const [,pts,from,to] of arms)for(let i=from;i<to;i++){const x=p[i*3]-pts[0][0],y=p[i*3+1]-pts[0][1];p[i*3]=pts[0][0]+x*cos(angle)-y*sin(angle);p[i*3+1]=pts[0][1]+x*sin(angle)+y*cos(angle);}};
  const shift=[.3,.05,-.2];
  return {um:{height:.62,frames:{idle:figure(()=>{}),walk0:figure(p=>swing(p,.6)),walk1:figure(p=>swing(p,-.5)),far:figure(p=>{for(let i=0;i<p.length;i++)p[i]+=shift[i%3];})}},shift};
}
const pose=(plan,g)=>{const n=plan.add[0].attributes.position.count,out={p:new Float32Array(n*3+9),n:new Float32Array(n*3+9)};plan.dress(g.attributes.position,g.attributes.normal,out,3);return out;};

test('every level is made for an archer, light enough and without a broken corner',()=>{
  const {um}=man();
  for(const level of [1,2,3]){
    const plan=armourPlan('archer',level,um),g=plan.add[0];
    assert.ok(g.index.count/3<6200,`level ${level}: ${g.index.count/3} triangles`);
    for(const name in um.frames){const out=pose(plan,um.frames[name]);assert.ok(out.p.every(Number.isFinite)&&out.n.every(Number.isFinite),name);}
  }
});
test('it goes where the man goes, and lies close about him',()=>{
  const {um,shift}=man(),plan=armourPlan('archer',2,um),rest=pose(plan,um.frames.idle),far=pose(plan,um.frames.far),P=plan.add[0].attributes.position.array;
  assert.deepEqual([...rest.p.slice(0,9)],Array(9).fill(0),'nothing is written before the corner given');
  for(let i=0;i<P.length;i++){assert.ok(Math.abs(rest.p[i+9]-P[i])<1e-4);assert.ok(Math.abs(far.p[i+9]-P[i]-shift[i%3])<1e-3);}
  let wide=0;for(let i=0;i<P.length;i+=3)wide=Math.max(wide,hypot(P[i],P[i+2]));
  assert.ok(wide<.2,`reaches ${wide}`);
});
test('who wears none gets none',()=>{
  const {um}=man();assert.equal(armourPlan('slave',2,um),null);assert.equal(armourPlan('archer',0,um),null);
  for(const k of ['archer','spearman','swordsman','halberdier','immortal','crossbowman','horsearcher','camelknight'])assert.ok(ARMOURED.has(k));
});
