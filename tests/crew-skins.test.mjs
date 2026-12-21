import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { sourceUnit } from '../tools/source-unit.mjs';
import { surfaceMetrics } from '../tools/surface-metrics.mjs';

// Meshopt can cyclically permute corners. A reversed winding or a new
// assignment of a vertex to a bone must still fail the comparison.
function geometryDigest(geo){
  const {position,skinIndex,skinWeight}=geo.attributes;
  const corners=Array.from({length:position.count},(_,i)=>
    [position,skinIndex,skinWeight].flatMap(a=>
      Array.from({length:a.itemSize},(_,k)=>a.getComponent(i,k))).join(','));
  const hash=createHash('sha256'),ix=geo.index.array;
  for(let i=0;i<ix.length;i+=3){
    const a=corners[ix[i]],b=corners[ix[i+1]],c=corners[ix[i+2]];
    hash.update([a+'|'+b+'|'+c,b+'|'+c+'|'+a,c+'|'+a+'|'+b].sort()[0]+'\n');
  }
  return hash.digest('hex');
}
function rigDigest(sk,clips){
  const {bones,boneInverses}=sk.skeleton;
  const joints=bones.map(b=>[b.name,bones.indexOf(b.parent),b.matrix.elements]);
  const bind=[sk.bindMatrix.elements,...boneInverses.map(m=>m.elements)];
  const hash=createHash('sha256').update(JSON.stringify([joints,bind]));
  for(const clip of clips){
    hash.update(JSON.stringify([clip.name,clip.duration,clip.tracks.length]));
    for(const track of clip.tracks){
      hash.update(JSON.stringify([track.name,track.getInterpolation(),track.times.length]));
      hash.update(track.times).update(track.values);
    }
  }
  return hash.digest('hex');
}

// Read triangulated surface samples from the stored texture at a grid of
// points per face. These are rest-space selections, independent of atlas UVs.
async function inspect(geo,image,masks){
  const {data,info}=await sharp(image).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const ix=geo.index.array,{position:p,uv}=geo.attributes;
  const stats=masks.map(()=>[0,0]);
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2];
    for(const [u,v] of [[.33,.33],[.1,.1],[.8,.1],[.1,.8],[.45,.45],[.45,.1],[.1,.45]]){
      const sample=(attr,d)=>attr.getComponent(a,d)*(1-u-v)+attr.getComponent(b,d)*u+attr.getComponent(c,d)*v;
      const x=sample(p,0),y=sample(p,1),z=sample(p,2);
      const tx=Math.min(info.width-1,Math.floor(sample(uv,0)*info.width));
      const ty=Math.min(info.height-1,Math.floor(sample(uv,1)*info.height));
      const at=(ty*info.width+tx)*3;
      for(let j=0;j<masks.length;j++){
        const [inside,ok]=masks[j];
        if(!inside(x,y,z))continue;
        stats[j][0]++;
        if(!ok(data[at],data[at+1],data[at+2]))stats[j][1]++;
      }
    }
  }
  return stats;
}
// sRGB texture decode, then the team mask used in render-assets.js.
const channel=v=>255*Math.pow(v<11?v/(255*12.92):((v/255+.055)/1.055)**2.4,1/2.2);
const blue=(r,g,b)=>channel(b)>channel(r)+18&&channel(b)>channel(g)+8;
const flax=(r,g,b)=>r>143&&g>103&&b>67&&r>b+22;
const checks={
 camel:[
  [(x,y,z)=>y>.18&&y<.71&&z<-.39+.19*y&&Math.abs(x)<.248-.14*y,(r,g,b)=>b>r+6&&b>g],
  [(x,y,z)=>y<-.31&&y>-.83&&z>-.64,(r,g,b)=>r>b+8]],
 horse:[
  [(x,y,z)=>y<-.45&&y>-.86&&z>-.61,(r,g,b)=>r>b+4]],
 engineer:[
  [(x,y,z)=>y<.075&&y>-.34&&z<-.09&&Math.abs(x)<.197,flax],
  [(x,y,z)=>z<-.086&&y>.295&&y<.46&&Math.abs(x-.58*(y-.345))<.055,blue],
  [(x,y,z)=>x<-.10&&y<-.52&&y>-.68,(r,g,b)=>r<165&&r>64&&r>b],
  [(x,y,z)=>z>.12&&y<-.20&&y>-.325&&Math.abs(x)<.15,(r,g,b)=>r<169&&r>b+18]],
 hakim:[
  [(x,y,z)=>z<-.098&&Math.abs(x)<.16&&y<.09&&y>-.48,blue],
  [(x,y,z)=>z>.055&&z<.117&&Math.abs(x)>.18&&y>-.45&&y<-.355,blue],
  [(x,y,z)=>z<-.19&&Math.abs(x)<.10&&y<-.53&&y>-.57,(r,g,b)=>r>b+38&&r>135],
  [(x,y,z)=>z>.05&&z<.12&&Math.abs(x)<.11&&y>-.51&&y<-.365,flax]]
};

// Fingerprints of the independent Three.js decode of the GLBs at 70d842e.
// Running from a release checkout requires neither Git history nor xatlas.
const originals={
  dervish:{
    triangles:13995,vertices:10928,bones:29,clips:2,
    geometry:'27166f210c977a18417edf25dfa2dbfcbab5a56c80a00a370c6d4e1d3dfd3d3d',
    rig:'8c3bee93ceaa89b85da10b00d66c92e5409548df302f304af4d9527cface2ffa'
  },
  horse:{
    triangles:17376,vertices:34328,bones:60,clips:0,
    geometry:'95478f8e263ac55f0fb31298ce5889f3dc3b733ff49dd1be29ff1983084bc0e3',
    rig:'a32cd3c389930a0c8e65a386898288b2218437c1e50b71b98934f89a9c42635b'
  },
  camel:{
    triangles:28295,vertices:52142,bones:58,clips:0,
    geometry:'e74d8c7eb56a7c450ad6e3f9836a3d2e361492fde95274e2d318a700f4c974b7',
    rig:'17422e637664a2a32ed828bb4aa75b832f440210859f877fddefc55379057c04'
  },
  engineer:{
    triangles:12566,vertices:21202,clips:5,
    geometry:'f921618d37fc81efc24171c819e3ed337500c132cbc868395c49d949c41b2912',
    rig:'035341b63fad11c31d47ddf05f8d2ee19d9ad2ddcac9b1c6edc325b2a3164ade'
  },
  hakim:{
    triangles:9084,vertices:11744,clips:2,
    geometry:'a1377cfec5ebdeaa3ce2ce03367945d6d6b78c2c95c4a16b5153cd75b7dcb68c',
    rig:'66b4280f7e4034aa15c9752756f40784d95aa63aa27f9d9a8291e916e25682ea'
  }
};
for(const [kind,expected] of Object.entries(originals)){
  test(kind+' keeps the oriented skinned surface, bind matrices and clips',async()=>{
    const {model,images}=await sourceUnit(kind);
    let sk;
    model.scene.traverse(o=>{if(o.isSkinnedMesh)sk=o;});
    assert.equal(sk.skeleton.bones.length,expected.bones??66);
    assert.equal(model.animations.length,expected.clips);
    assert.equal(geometryDigest(sk.geometry),expected.geometry);
    assert.equal(rigDigest(sk,model.animations),expected.rig);
    const {width,height}=await sharp(images[0]).metadata();
    assert.deepEqual([width,height],[2048,2048]);
    const stats=surfaceMetrics(sk.geometry,width,height);
    assert.equal(stats.triangles,expected.triangles);
    assert.ok(stats.vertices<=expected.vertices*(kind==='dervish'?1.04:1));
    assert.equal(stats.invalid,0);
    assert.equal(stats.flat,0);
    assert.ok(stats.stretched<.2&&stats.sparse<.2,JSON.stringify(stats));
    if(!checks[kind])return;
    const result=await inspect(sk.geometry,images[0],checks[kind]);
    for(const [i,[count,bad]] of result.entries()){
      assert.ok(count>=100,'missing fabric samples in '+kind+' panel '+i);
      // The floral band alternates painted gold and indigo thread.
      if(kind==='hakim'&&i===2)assert.ok(bad/count>.25&&bad/count<.75);
      else assert.ok(bad/count<.002,kind+' panel '+i+' has '+bad+' stray colours in '+count+' samples');
    }
  });
}

test('the skin baker rejects an already baked model before invoking xatlas',()=>{
  const root=fileURLToPath(new URL('../',import.meta.url));
  // The extra unknown name forces preflight to stop before writing even
  // if the input validation ever regresses.
  const result=spawnSync(process.execPath,['tools/bake-skins.mjs','assets/models','engineer','unknown'],
    {cwd:root,encoding:'utf8'});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Expected the original engineer/);
});
