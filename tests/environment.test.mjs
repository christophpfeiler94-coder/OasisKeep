import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { textureBudget, textureRequests, TERRAIN_LAYERS } from '../src/render-quality.js';
import { waveField } from '../src/wave-field.js';

test('capillary field is reproducible and conserves refracted light',()=>{
  const data=waveField(128);
  assert.deepEqual(data,waveField(128));
  const density=data.filter((c,i)=>i%4===2);
  const mean=density.reduce((a,b)=>a+b)/density.length;
  assert.ok(mean>65 && mean<74);
  assert.ok(density.some(x=>x>200) && density.some(x=>x<10));
});
test('resolution changes use hysteresis and an upper memory bound',()=>{
  assert.equal(textureBudget(71,false,false),0);
  assert.equal(textureBudget(71,false,false,6),6);
  assert.equal(textureBudget(120,false,false,9),9);
  assert.equal(textureBudget(500,true,true,9),0);
  assert.equal(textureBudget(30,false,true),11);
  const w=32,h=32,a=new Uint8Array(4*w*h),b=new Uint8Array(a.length);
  for(let i=0;i<w*h;i++) {
    if(i%w<12) a[4*i]=255;
    else if(i%w>22) {a[4*i+3]=255;a[4*i+2]=255;}
    b[4*i]=120;
  }
  let cam={x:5,y:16,dist:4};
  assert.deepEqual(textureRequests(6,cam,a,b,w,h),['sand','grass','road']);
  cam.x=27;
  assert.deepEqual(textureRequests(6,cam,a,b,w,h),['sand','water','mud']);
  assert.deepEqual(textureRequests(0,cam,a,b,w,h),[]);
});
test('every shipping tile includes a preview and surface data, and metadata records the actual size',async()=>{
  for(const name of TERRAIN_LAYERS) {
    const file=new URL('../assets/materials/'+name,import.meta.url);
    const meta=JSON.parse(await readFile(new URL(file.href+'.json'),'utf8'));
    for(const suffix of ['','-small','-surface']){
      const webp=await readFile(new URL(file.href+suffix+'.webp'));
      assert.equal(webp.subarray(8,12).toString(),'WEBP');
      const fmt=webp.subarray(12,16).toString();
      const packed=fmt==='VP8L'?webp.readUInt32LE(21):0;
      const w=packed?(packed&16383)+1:fmt==='VP8X'?webp.readUIntLE(24,3)+1:webp.readUInt16LE(26)&16383;
      const h=packed?((packed>>>14)&16383)+1:fmt==='VP8X'?webp.readUIntLE(27,3)+1:webp.readUInt16LE(28)&16383;
      assert.equal(w,h);
      assert.equal(w,suffix?Math.min(512,meta.size):meta.size);
    }
    assert.ok(meta.size>=256 && meta.size<=4096);
  }
});

import { periodic } from '../tools/periodic.mjs';
test('the edge cut uses adjacent source texels across both tile joins and leaves the source intact',()=>{
  const n=256,src=Buffer.alloc(n*n*3);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)src.set([x,y,236],(n*y+x)*3);
  const original=Buffer.from(src);
  const {data,size}=periodic(src,n);
  assert.deepEqual(src,original);
  assert.equal(size,240);
  for(let i=0;i<size;i++){
    assert.equal(data[3*i*size]-data[3*(i*size+size-1)],1);
    assert.equal(data[3*i+1]-data[3*(i+(size-1)*size)+1],1);
  }
  assert.equal(data.length,size*size*3);
  assert.ok(data.every((v,i)=>i%3!==2 || v===236));
  assert.throws(()=>periodic(Buffer.alloc(10),n));
});
test('all eight supplied maps are identified and distinguish native size from composite size',async()=>{
  for(const name of TERRAIN_LAYERS) {
    const m=JSON.parse(await readFile(new URL('../assets/materials/'+name+'.json',import.meta.url)));
    assert.equal(m.name,name);
    assert.match(m.sha256,/^[a-f0-9]{64}$/);
    if(m.sourceWidth===1024 && m.source===name+'.jpg') {
      assert.equal(m.size,m.grain?4096:960);
      if(m.grain)assert.match(m.grainSHA256,/^[a-f0-9]{64}$/);
    }
  }
});

import models from '../assets/models/crafted.js';
test('every riverbank prop has two valid meshes and fewer triangles at distance',()=>{
  function audit(name) {
    const [palette,p,i]=models[name];
    const vertices=Buffer.from(p,'base64'),indices=Buffer.from(i,'base64');
    assert.ok(vertices.length>0 && vertices.length%7===0,name);
    assert.ok(indices.length>0 && indices.length%6===0,name);
    assert.ok(palette.every(hex=>/^[0-9a-f]{6}$/.test(hex)),name);
    for(let n=6;n<vertices.length;n+=7) assert.ok(vertices[n]<palette.length,name);
    for(let n=0;n<indices.length;n+=2) assert.ok(indices.readUInt16LE(n)<vertices.length/7,name);
    return indices.length/6;
  }
  for(const name of ['bank0','bank1','bank2','sedge0','sedge1','lotus'])
    assert.ok(audit(name)>audit(name+'Far'),name);
});

import { PROFILES, fixedRatio, reflectionSize, profileMatch } from '../src/render-quality.js';
test('quality presets cap cost at lower tiers while keeping explicit overrides',()=>{
  const sizes=[[3840,2160,1],[1440,900,2],[2560,1080,1.25],[1280,720,1]];
  for(const [w,h,dpr] of sizes) {
    const low=fixedRatio(w,h,dpr,PROFILES.Low.resolution);
    const mid=fixedRatio(w,h,dpr,PROFILES.Medium.resolution);
    const hi=fixedRatio(w,h,dpr,PROFILES.High.resolution);
    const ultra=fixedRatio(w,h,dpr,PROFILES.Ultra.resolution);
    assert.ok(w*h*low*low<=1920*1080+.1);
    assert.ok(w*h*mid*mid<=2560*1440+.1);
    assert.ok(low<=mid && mid<=hi && hi<=ultra);
    assert.ok(ultra<=3);
  }
  for(const profile of Object.values(PROFILES)) {
    assert.equal(profileMatch(profile,{...profile,detail:'auto'}),true);
    assert.equal(profileMatch(profile,{...profile,detail:'max'}),false);
    assert.equal(reflectionSize(profile,3,false,false),profile.mirror);
    assert.equal(reflectionSize(profile,50,false,true),0);
    assert.equal(reflectionSize(profile,5,true,true),0);
  }
});

import { moisture } from '../src/fxprefs.js';
import { heightLayer } from '../src/height-layer.js';

test('recent rain soaks and then dries without advancing the simulation or depending on frame order',()=>{
  assert.equal(moisture(0,0),0);
  assert.equal(moisture(0,24),0);
  assert.equal(moisture(6,24),1);
  assert.equal(moisture(24,24),1);
  assert.equal(moisture(38,24),.5);
  assert.equal(moisture(52,24),0);
  assert.equal(moisture(7,24,false),0);
  assert.equal(moisture(6,undefined),0);
});

test('parallax height packing wraps the source and isolates its assigned channel',()=>{
  const n=32,pix=new Uint8Array(4*n*n).fill(81),data=new Uint8Array(pix.length);
  heightLayer(pix,n,data,2,4);
  assert.ok(data.every((a,i)=>a===(i%4===2?128:0)));
  pix.set([255,255,255,255],0);
  heightLayer(pix,n,data,3,4);
  assert.ok(data[3]>128);
  assert.ok(data[6*4+3]<128);
  assert.equal(data[6*4+3],data[(n-6)*4+3]);
  assert.equal(data[6*n*4+3],data[(n-6)*n*4+3]);
  assert.ok(data.every((c,i)=>i%4===3||c===(i%4===2?128:0)));
});

import { brushField } from '../src/brush.js';

test('grass displacement stays put through a pan, freezes on pause and decays with time',()=>{
  const a=brushField(64,4),b=brushField(64,4);
  const at=(f,x,z)=>f.pixels[((z-f.z+8)*4*64+(x-f.x+8)*4)*4+2];
  for(const f of [a,b]){
    f.frame(30,40,.016);
    f.step(30,40,.74,.54);assert.ok(f.encode());
    const press=at(f,30,40);
    assert.ok(press>136);
    f.frame(33,37,0);f.encode();
    assert.equal(at(f,30,40),press);
    f.frame(33,37,0);assert.equal(f.encode(),false);
  }
  a.frame(33,37,.5);
  for(let i=0;i<30;i++)b.frame(33,37,1/60);
  a.encode();b.encode();
  assert.ok(Math.abs(at(a,30,40)-at(b,30,40))<=1);
  assert.ok(at(a,30,40)<90);
  a.frame(33,37,3);b.frame(96,96,.1);
  for(const f of [a,b]){
    f.encode();
    assert.ok(f.pixels.every((x,i)=>x===(i%4<2?128:0)));
    f.step(1,1,0,1);assert.equal(f.encode(),false);
  }
});

import orchard from '../assets/models/orchard.js';
import { plantLevel } from '../src/render-quality.js';

test('Blender plants have intact colour, indices and a consistent silhouette at three levels',()=>{
  const keys=['palm','palm2','palmcluster','shrub','shrub2','scrubpatch','grass','grassstrip','drygrass','clover'];
  assert.equal(Object.keys(orchard).length,keys.length*3);
  for(const name of keys){
    let high=0,last=Infinity;
    for(const level of ['','Mid','Far']){
      const [palette,v,f]=orchard[name+level];
      const points=Buffer.from(v,'base64'),faces=Buffer.from(f,'base64');
      assert.ok(palette.every(c=>/^[a-f0-9]{6}$/i.test(c)));
      assert.ok(faces.length%6===0&&points.length%7===0);
      assert.ok(faces.length<last && faces.length>0);
      last=faces.length;
      let top=0,bottom=0;
      for(let j=0;j<points.length;j+=7) {
        assert.ok(points[j+6]<palette.length);
        const y=points.readInt16LE(j+2);
        top=Math.max(top,y);bottom=Math.min(bottom,y);
      }
      if(!level)high=top;
      assert.ok(top>high*.62 && top<high*1.25 && bottom<=0,name+level);
      for(let j=0;j<faces.length;j+=2)assert.ok(faces.readUInt16LE(j)<points.length/7);
    }
  }
  assert.equal(plantLevel(110,0),0);assert.equal(plantLevel(110,1),1);
  assert.equal(plantLevel(30,1),1);assert.equal(plantLevel(30,2),2);
  assert.equal(plantLevel(15,0),2);assert.equal(plantLevel(144,2),0);
});
