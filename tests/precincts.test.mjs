import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Mesh,Raycaster,Vector3 } from 'three';
import { readWorkshop } from '../src/workshop.js';
import { surfaceMetrics } from '../tools/surface-metrics.mjs';
import { BUILDINGS } from '../src/defs.js';
import { precincts } from '../src/precincts.js';

async function levels(name){
  const all=await readWorkshop(await readFile(new URL('../assets/models/'+name+'.bin',import.meta.url)));
  return [0,1,2].map(n=>all[name+n]);
}
test('fitted precincts have stable footprints, decreasing costs and no collapsed or extreme UVs',async()=>{
  for(const name of Object.keys(precincts)){
    const meshes=await levels(name);
    let tris=110000;
    const def=BUILDINGS[name];
    for(const g of meshes){
      const size=g.boundingBox.getSize(new Vector3());
      const m=surfaceMetrics(g,512);
      assert.ok(m.triangles<tris,name);
      tris=m.triangles;
      for(const field of ['invalid','stretched','reversed','flat'])assert.equal(m[field],0,name+' '+field);
      assert.ok(m.mapped===100&&m.median>450,name);
      assert.ok(size.x<=def.w+.05&&size.z<=def.h+.05,name);
      assert.ok(Math.abs(g.boundingBox.min.y)<.02,name);
      assert.ok(Math.abs(size.y-meshes[0].boundingBox.max.y)<.12,name);
    }
    assert.ok(tris<16000,name+' far mesh');
  }
});
function distance(mesh,x,y,z,dx,dz){
  const hits=new Raycaster(new Vector3(x,y,z),new Vector3(dx,0,dz)).intersectObject(mesh,false);
  assert.ok(hits.length,'missing reveal');
  return hits[0].distance;
}

test('madrasa walls stay behind the doors and lattices on all three levels',async()=>{
  for(const g of await levels('madrasa')){
    const mesh=new Mesh(g);
    for(const dir of [-1,1]){
      const door=distance(mesh,dir*.149,1.14,0,0,-1);
      const arch=distance(mesh,dir*.149,3.319,0,0,-1);
      assert.ok(door>1.92&&door<1.98&&arch>1.25&&arch<1.29,[door,arch]);
      for(let k=0;k<6;k++){
        const z=.94+(k-2.5)*5.39/6;
        for(const y of [.56,1.76]){
          const depth=distance(mesh,dir*2.15,y,z,dir,0);
          assert.ok(depth>.442&&depth<.489,'wing '+[dir,k,y,depth]);
        }
      }
    }
  }
});

test('all four trading entrances open onto the same vaulted crossing',async()=>{
  for(const g of await levels('bazaar')){
    const mesh=new Mesh(g);
    for(const dir of [-1,1])for(const axis of ['x','z']){
      const ray=new Vector3();ray[axis]=dir;
      for(const offset of [-.47,0,.47]){
        const origin=new Vector3(0,.64,0);origin[axis==='x'?'z':'x']=offset;
        assert.equal(new Raycaster(origin,ray).intersectObject(mesh,false).length,0);
      }
    }
    const up=new Vector3(0,1,0);
    for(let i=0;i<30;i++){
      const origin=new Vector3(.083,.32,i*.067);
      const hit=new Raycaster(origin,up).intersectObject(mesh,false)[0];
      assert.ok(hit&&hit.point.y>1.1&&hit.point.y<1.82,'ceiling at '+origin.z);
    }
  }
});
