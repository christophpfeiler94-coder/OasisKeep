import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3,Vector3 } from 'three';
import { HANDS } from '../assets/models/hands.js';
import { sourceUnit } from '../tools/source-unit.mjs';
import { surfaceMetrics } from '../tools/surface-metrics.mjs';
import { asGear,gearTag,installForge,toolMesh } from '../src/forge.js';
import { readWorkshop } from '../src/workshop.js';
import { fitCuirass } from '../src/cuirass.js';
import { addWeapons,PEASANT_TOOLS,WEAPON_VARIANTS } from '../src/unit-weapons.js';
import { compatible } from '../src/render-poses.js';
import { fitWalk } from '../src/gait.js';
import { finishes,finishId } from '../src/surface-library.js';

const library=await readWorkshop(await readFile(new URL('../assets/models/forge.bin',import.meta.url)));
installForge(library);

test('equipment has complete charts, stable per-face layers and packed roughness',()=>{
  assert.equal(Object.keys(library).length,22);
  for(const [name,geo] of Object.entries(library)){
    const g=asGear(geo),mesh=surfaceMetrics(geo,512),stats=surfaceMetrics(g,2048);
    assert.deepEqual({...stats,px:512},mesh,name);
    assert.equal(stats.mapped,100,name);
    for(const key of ['invalid','stretched','reversed','flat'])assert.equal(stats[key],0,name+' '+key);
    const w=g.attributes._wcol,f=geo.attributes._finish,idx=g.index.array;
    for(let i=0;i<idx.length;i++){
      const tag=w.getW(idx[i]),layer=Math.floor(tag);
      assert.equal(layer,Math.floor(w.getW(idx[i-i%3])),name);
      assert.equal(layer-gearTag,Math.round(f.getX(idx[i])*255));
      assert.ok(Math.abs((tag-layer-.125)/.75-f.getY(idx[i]))<1e-5,name);
    }
  }
  assert.throws(()=>installForge({...library,shield:null}),/shield/);
  const a=toolMesh('gilded'),b=toolMesh('gilded');
  a.translate(1,2,3);
  assert.notEqual(a.attributes.position.getX(0),b.attributes.position.getX(0));
});

test('backplate removes the fused shield and keeps the replacement rigid across all 15 poses',async()=>{
  const {raw}=await sourceUnit('swordsman');
  assert.equal(fitCuirass(raw),true);
  const plate=toolMesh('cuirass'),n=plate.attributes.position.count;
  const diagonal=(attr,i,j)=>new Vector3().fromBufferAttribute(attr,i).distanceTo(
    new Vector3().fromBufferAttribute(attr,j));
  for(const [name,g] of Object.entries(raw)){
    const {position:p}=g.attributes;
    assert.equal(g.index.count,13848-315*3+37*3+plate.index.count,name);
    assert.ok(compatible(raw.idle,g),name);
    for(let i=0;i<n;i+=121){
      const other=n-1-i;
      assert.ok(Math.abs(diagonal(plate.attributes.position,i,other)
        -diagonal(p,p.count-n+i,p.count-n+other))<1e-6,name);
    }
    const m=surfaceMetrics(g,2048);
    assert.equal(m.invalid,0,name);
    assert.equal(m.flat,0,name);
  }
  assert.equal(fitCuirass(raw),false);
});

test('weapon changes preserve the animation UV order through attacks and bow release',async()=>{
  for(const kind of ['archer','spearman','swordsman']){
    const {raw}=await sourceUnit(kind);
    const nv=addWeapons(kind,raw,HANDS);
    assert.equal(nv,kind==='swordsman'?3:1);
    for(let i=0;i<nv;i++){
      const suffix=i?'~'+i:'';
      for(const key of Object.keys(HANDS[kind])){
        const g=raw[key+suffix];
        assert.ok(compatible(g,raw['idle'+suffix]),kind+' '+key+suffix);
        const stats=surfaceMetrics(g,2048);
        assert.equal(stats.invalid,0);
        assert.ok(stats.flat<.01);
      }
    }
    if(kind==='archer'){
      assert.ok(compatible(raw.nocked,raw.attack5));
      const count=g=>{
        const w=g.attributes._wcol;
        return Array.from({length:w.count},(_,i)=>Math.floor(w.getW(i)))
          .filter(x=>x-gearTag===finishId(finishes.rope)).length;
      };
      assert.ok(count(raw.nocked)>=24);
    }
  }
});

test('each of the twelve work loops keeps one UV layout and a finite tool through its cycle',async()=>{
  const {raw}=await sourceUnit('peasant');
  addWeapons('peasant',raw,HANDS);
  for(const [action,name] of PEASANT_TOOLS){
    const pre=action+'@'+name,first=raw[pre+'0'];
    assert.ok(first,name);
    let count=0;
    for(const [key,g] of Object.entries(raw)){
      if(!key.startsWith(pre))continue;
      count++;
      assert.ok(compatible(first,g),key);
      const m=surfaceMetrics(g,2048);
      assert.equal(m.invalid,0,key);
      assert.ok(m.flat<.01,key);
    }
    assert.ok(count>=2,name);
  }
});

test('a sabre stays in one piece and off the ground, at rest and on the march',async()=>{
  const {raw}=await sourceUnit('swordsman');
  addWeapons('swordsman',raw,HANDS);
  for(const name in raw)raw[name].rotateY(Math.PI/2);
  const box=new Box3().setFromBufferAttribute((await sourceUnit('swordsman')).raw.idle.attributes.position),H=box.max.y-box.min.y;
  const keys=[...Array(8).keys()].map(k=>'walk'+k),tags=['','~1','~2'];
  assert.ok(fitWalk(tags.map(v=>keys.map(k=>raw[k+v])),raw.idle,H,.9*H)>0);
  const shield=toolMesh('shield').attributes.position.count;
  WEAPON_VARIANTS.swordsman.forEach((name,v)=>{
    const tool=toolMesh(name).attributes.position,n=tool.count;
    for(const key of ['idle',...keys]){
      const p=raw[key+tags[v]].attributes.position,first=p.count-shield-n;let low=9;
      for(let i=0;i<n;i++){
        low=Math.min(low,p.getY(first+i));
        const gap=(q,a,b)=>Math.hypot(q.getX(a)-q.getX(b),q.getY(a)-q.getY(b),q.getZ(a)-q.getZ(b));
        assert.ok(Math.abs(gap(p,first+i,first)-gap(tool,i,0))<2e-3,`${name} ${key} comes apart`);
      }
      assert.ok(low>0,`${name} ${key} ${low}`);
    }
  });
});
