import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile,stat } from 'node:fs/promises';
import { gunzipSync,gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { readLanterns,joined,loadLanterns } from '../src/lanterns.js';
import { crafted } from '../src/crafted.js';

const path=name=>new URL('../assets/'+name,import.meta.url),packed=await readFile(path('models/lanterns.bin'));
const items=await readLanterns(packed),triangles=g=>g.index.count/3;
const size=(g,k)=>g.boundingBox.max[k]-g.boundingBox.min[k];

test('a lantern stays within its budget at every distance, in shape and in bytes',async()=>{
  for(const [name,most] of [['street',[6100,2200,420]],['hand',[4600,1000,120]]])most.forEach((n,i)=>{
    const all=triangles(items[name+'-metal'+i])+triangles(items[name+'-glass'+i]);
    assert.ok(all<=n,name+i+' has '+all);
  });
  let bytes=0;
  for(const f of ['models/lanterns.bin','materials/lantern.webp','materials/lantern-surface.webp'])bytes+=(await stat(path(f))).size;
  assert.ok(bytes<900000,bytes+' bytes');
});

test('every level stands as high as the lamp it replaces, on the same spot',()=>{
  const old=crafted('lantern');old.computeBoundingBox();
  for(let i=0;i<3;i++){
    const g=items['street-metal'+i],pane=items['street-glass'+i].boundingBox;
    assert.ok(Math.abs(g.boundingBox.max.y/old.boundingBox.max.y-1)<.1);
    assert.ok(Math.abs(g.boundingBox.max.x+g.boundingBox.min.x)<.01&&Math.abs(g.boundingBox.max.z+g.boundingBox.min.z)<.01);
    assert.ok(g.boundingBox.min.y<0,'the foot reaches into uneven ground');
    assert.ok(pane.min.y>.5&&pane.max.y<g.boundingBox.max.y&&size(items['street-glass'+i],'x')<size(g,'x'));
  }
  assert.ok(items['hand-metal0'].boundingBox.min.y>-.01&&Math.abs(items['hand-metal0'].boundingBox.max.y-.2)<.02);
});

test('normals are of unit length, faces look outwards and the sheet covers every corner',()=>{
  for(const [name,g] of Object.entries(items)){
    const {position:p,normal:n,uv,_make:make}=g.attributes;let agree=0,area=0;
    for(let i=0;i<p.count;i++){
      assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.03,name);
      assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=0&&uv.getY(i)<=1);
      assert.ok(make.getX(i)>0,'no corner is wholly shut off from the sky');
    }
    for(let i=0;i<g.index.count;i+=3){
      const [a,b,c]=[0,1,2].map(k=>g.index.getX(i+k)),e=[p.getX(b)-p.getX(a),p.getY(b)-p.getY(a),p.getZ(b)-p.getZ(a)],f=[p.getX(c)-p.getX(a),p.getY(c)-p.getY(a),p.getZ(c)-p.getZ(a)];
      const w=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],s=Math.hypot(...w);
      const m=[0,1,2].map(k=>n.getComponent(a,k)+n.getComponent(b,k)+n.getComponent(c,k));
      area+=s;if(w[0]*m[0]+w[1]*m[1]+w[2]*m[2]>0)agree+=s;
    }
    assert.ok(agree/area>.995,name+' '+agree/area);
  }
});

test('the flame lights the inside of its lantern and not the foot of the post',()=>{
  const g=items['street-metal0'],p=g.attributes.position,make=g.attributes._make;let near=0,n=0,foot=0;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    if(y<.05)foot=Math.max(foot,make.getY(i));
    if(y>.55&&y<.68&&Math.hypot(p.getX(i),p.getZ(i))<.066){near+=make.getY(i);n++;}
  }
  assert.ok(n>50&&near/n>.3&&foot<.2,[n,near/n,foot].join(' '));
  for(const k of ['street-glass0','hand-glass0']){                         // panes and the small holes in the dome
    const kinds=new Set();for(let i=0;i<items[k].attributes._make.count;i++)kinds.add(items[k].attributes._make.getZ(i));
    assert.deepEqual([...kinds].sort(),[0,1]);
  }
});

test('the hand lantern joins metal and glass in one mesh with a group for each',()=>{
  const a=items['hand-metal1'],b=items['hand-glass1'],g=joined(a,b);
  assert.deepEqual(g.groups.map(x=>[x.start,x.count,x.materialIndex]),[[0,a.index.count,0],[a.index.count,b.index.count,1]]);
  assert.equal(g.attributes.position.count,a.attributes.position.count+b.attributes.position.count);
  for(let i=0;i<b.index.count;i++)assert.equal(g.index.getX(a.index.count+i),b.index.getX(i)+a.attributes.position.count);
});

test('the sheets have the size the loader expects: colour, and four grey panels of relief, metal and roughness',async()=>{
  const c=await sharp(await readFile(path('materials/lantern.webp'))).metadata(),s=await sharp(await readFile(path('materials/lantern-surface.webp'))).metadata();
  assert.deepEqual([c.width,c.height,s.width,s.height],[1024,1024,4096,1024]);
});

test('a damaged or missing file leaves the plain lamps standing',async t=>{
  const raw=gunzipSync(packed);
  await assert.rejects(readLanterns(gzipSync(Buffer.concat([raw,Buffer.alloc(8)]))));
  await assert.rejects(readLanterns(gzipSync(raw.subarray(0,raw.length-400))));
  await assert.rejects(readLanterns(packed.subarray(0,2000)));
  t.mock.method(console,'warn',()=>{});t.mock.method(globalThis,'fetch',async()=>({ok:false}));
  assert.equal(await loadLanterns(),null);
});
