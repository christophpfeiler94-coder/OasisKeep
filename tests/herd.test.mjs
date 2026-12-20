import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Euler,Matrix4,Vector3 } from 'three';
import { herd,collar,graze,yard,trough } from '../src/herd.js';
import { readWorkshop } from '../src/workshop.js';
import { surfaceMetrics } from '../tools/surface-metrics.mjs';

const set=await readWorkshop(await readFile(new URL('../assets/models/goatfarm.bin',import.meta.url)));
test('dairy yard, animal coats and fittings keep separate, undistorted UVs',()=>{
  for(const [name,geo] of Object.entries(set)){
    const stats=surfaceMetrics(geo,512);
    for(const key of ['flat','stretched','reversed','invalid'])assert.equal(stats[key],0,name+' '+key);
    const m=geo.attributes._finish.array,index=geo.index.array;
    for(let i=0;i<index.length;i+=3){
      const id=m[4*index[i]];
      assert.equal(m[4*index[i+1]],id,name);
      assert.equal(m[4*index[i+2]],id,name);
    }
  }
  assert.ok(set.herd2.index.count<set.herd1.index.count+set.head01.index.count*herd.length);
  for(const lod of [0,1,2]){
    const p=set['herd'+lod].attributes.position;
    for(const goat of herd){
      let lowest=Infinity,feet=0;
      for(let j=0;j<p.count;j++){
        if((p.getX(j)-goat.x)**2+(p.getZ(j)-goat.z)**2>.26**2)continue;
        lowest=Math.min(lowest,p.getY(j));
        if(p.getY(j)<yard+.001)feet++;
      }
      assert.ok(Math.abs(lowest-yard)<.0002&&feet>=16);
    }
  }
});

test('grazing reaches the soil, the drinking muzzle reaches the water and the rim stays clear',()=>{
  const matrix=new Matrix4(),e=new Euler(),v=new Vector3();
  const [x,y,z,w,d]=trough;
  for(let level=0;level<2;level++)for(const [index,animal] of herd.entries()){
    const origin=new Vector3(...collar(animal));
    const pos=set['head'+index+level].attributes.position;
    let rim=Infinity,bottom=Infinity,mouth=Infinity,lift=0;
    for(let j=0;j<320;j++){
      graze(e,index,j*.05);
      matrix.makeRotationFromEuler(e);
      let lowest=Infinity;
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(matrix).multiplyScalar(animal.size).add(origin);
        lowest=Math.min(lowest,v.y);
        if(pos.getZ(i)>.263)mouth=Math.min(mouth,v.y);
        const a=Math.abs(v.x-x),b=Math.abs(v.z-z);
        if(a<w*.5+.049&&b<d*.5+.049&&(a>w*.5-.004||b>d*.5-.004))rim=Math.min(rim,v.y);
      }
      bottom=Math.min(bottom,lowest);lift=Math.max(lift,lowest);
    }
    assert.ok(lift>bottom+.038);
    assert.ok(rim>yard+.171,'stone rim at '+rim);
    assert.ok(bottom>=yard);
    if(animal.drink)assert.ok(mouth<y&&mouth>y-.02);
    else assert.ok(mouth<yard+.016);
  }
});
