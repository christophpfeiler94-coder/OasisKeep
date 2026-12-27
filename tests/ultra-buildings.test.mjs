import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three/webgpu';
import { float, vec4 } from 'three/tsl';
import { ultraBuildings } from '../src/ultra/buildings.js';
import { assembly } from '../src/render-build.js';

const site=()=>{
  const mat=new T.MeshStandardNodeMaterial(),mesh=new T.Mesh(new T.BoxGeometry(1,1,1),mat);mesh.userData.building=true;
  return {mat,mesh,rec:{mesh,real:true,parts:[],b:{type:'hovel',w:1,h:1,raisedAt:0}}};
};
const start=()=>ultraBuildings({terrain:{noise:()=>vec4(float(.5))}});
const real=m=>assert.equal(typeof m.removeEventListener,'function');

test('a building that is going up is dressed once it stands, and High gets its own surface back',()=>{
  const u=start(),{mat,mesh,rec}=site(),all=new Map([[1,rec]]);
  assembly(rec,.01);const rising=mesh.material;assert.notEqual(rising,mat);
  for(let i=0;i<8;i++){assembly(rec,.01);u.frame(all);assert.equal(mesh.material,rising);}
  assembly(rec,1e6);assert.equal(mesh.material,mat);
  for(let i=0;i<8;i++)u.frame(all);
  assert.notEqual(mesh.material,mat);u.dispose();assert.equal(mesh.material,mat);
});
test('a dressed building that is raised again never ends up with a broken surface',()=>{
  const u=start(),{mat,mesh,rec}=site(),all=new Map([[1,rec]]);rec.b.raisedAt=null;
  for(let i=0;i<8;i++)u.frame(all);
  const aged=mesh.material;assert.notEqual(aged,mat);
  real(aged.clone());assert.equal(aged.clone().userData.ultraOf,undefined);
  rec.b.raisedAt=0;assembly(rec,.01);assert.notEqual(mesh.material,aged);
  for(let i=0;i<8;i++){assembly(rec,.01);u.frame(all);real(mesh.material);}
  u.dispose();assert.equal(mesh.material,mat);
  assembly(rec,1e6);assert.equal(mesh.material,mat);
});
