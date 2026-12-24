import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { HEARTH, hearthOf, stoke, forging } from '../src/hearth-place.js';
import { plumeSources } from '../src/combustion.js';
import { LIT_LAYERS } from '../src/civic-materials.js';
import { CLOTH } from '../src/cloth-regions.js';
import { WORK_SPOTS } from '../src/economy.js';

const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const file=new URL('../assets/models/blacksmith.js',import.meta.url);

test('the forge brings its yard, both bellows and their beam, inside its plot and its budget',async()=>{
  assert.ok((await stat(file)).size<1.7e6);
  await MeshoptDecoder.ready;
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
  const doc=await io.readBinary(new Uint8Array(Buffer.from((await import(file)).default,'base64')));
  let faces=0,cloth=0,top=0;const names=[],anvil=[],pan=[];
  for(const node of doc.getRoot().listNodes()){
    const m=node.getWorldMatrix(),mesh=node.getMesh();if(!mesh)continue;
    names.push(node.getName());
    for(const prim of mesh.listPrimitives()){
      faces+=prim.getIndices().getCount()/3;
      const at=prim.getAttribute('POSITION'),kind=prim.getAttribute('TEXCOORD_2'),p=[];
      for(let i=0;i<at.getCount();i++){
        at.getElement(i,p);
        const [x,y,z]=[0,1,2].map(r=>m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r]);
        assert.ok(y>-.2&&Math.abs(z)<10.3&&x>-10.3&&x<10.8,`${x} ${y} ${z} lies outside the plot`);
        top=Math.max(top,y);
        if(CLOTH.blacksmith.some(({box:b})=>x>b[0]&&y>b[1]&&z>b[2]&&x<b[3]&&y<b[4]&&z<b[5]))cloth++;
        const layer=Math.round(kind.getElement(i,[])[0]);
        if(layer===LIT_LAYERS.forge_coals&&z<-3)pan.push([x,y,z]);
        if(Math.hypot(x-2.55,z-1.25)<.5&&y>3&&y<4.3)anvil.push(y);
      }
    }
  }
  assert.deepEqual(names.sort(),['bellowsL','bellowsR','blacksmith','rocker']);
  assert.ok(faces>25000&&faces<45000,`${faces} triangles`);
  assert.ok(top>15&&top<17);assert.ok(cloth>200);
  // the flames stand in the coals, and the smith within a hammer's length of the anvil
  const {x,z,y}=HEARTH;
  assert.ok(pan.some(p=>Math.hypot(p[0]/10-x,p[2]/10-z)<.06&&Math.abs(p[1]/10-y)<.06));
  const spot=WORK_SPOTS.blacksmith;
  assert.ok(.255-spot.x>.15&&.255-spot.x<.23&&Math.abs(spot.y-.125)<.05);
  assert.ok(Math.max(...anvil)/10-spot.h>.33&&Math.max(...anvil)/10-spot.h<.42);
});
test('the glowing materials are found by their place in the list of layers',async()=>{
  const names=Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json',import.meta.url))));
  for(const [name,at] of Object.entries(LIT_LAYERS))assert.equal(names.indexOf(name),at);
});
test('the hearth turns with the building',()=>{
  const b={x:10,y:20,w:2,h:2};
  for(let rot=0;rot<4;rot++){
    const h=hearthOf({...b,rot}),a=rot*Math.PI/2;
    near(h.x-11,HEARTH.x*Math.cos(a)+HEARTH.z*Math.sin(a));near(h.z-21,-HEARTH.x*Math.sin(a)+HEARTH.z*Math.cos(a));
    assert.ok(h.x>10&&h.x<12&&h.z>20&&h.z<22);
  }
});
test('the fire burns only while the smith works, keeps its embers when they are away and goes out without them',()=>{
  const hand={id:5,anim:'work'},b={id:1,type:'blacksmith',owner:0,x:4,y:4,w:2,h:2,worker:5};
  const s={time:9,buildings:new Map([[1,b]]),units:new Map([[5,hand]]),mil:{}};
  const fires=()=>plumeSources(s,{},()=>0,(x,y,z,w)=>({depth:z,pixels:99}),8);
  assert.ok(forging(s,b));assert.equal(fires().length,1);
  assert.equal(fires()[0].id,'1/forge');assert.ok(fires()[0].width<.4&&fires()[0].reach>.5);
  hand.anim='walk';assert.equal(forging(s,b),false);assert.equal(fires().length,0);
  s.units.clear();assert.equal(fires().length,0);
  let heat=0;
  for(let t=0;t<5;t+=.05)heat=stoke(heat,true,true,.05);
  assert.equal(heat,1);
  for(let t=0;t<30;t+=.05)heat=stoke(heat,false,true,.05);
  near(heat,.42);
  for(let t=0;t<10;t+=.05)heat=stoke(heat,false,false,.05);
  assert.equal(heat,0);
});
