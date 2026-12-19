import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { DECK, deckGeometry, observatoryShell, timuridGeometry } from '../src/observatory-deck.js';
import { awningGeometry } from '../src/pavilion.js';

function finite(g){
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,g.attributes.position.count);
    assert.ok(a.array.every(Number.isFinite));
  }
  assert.ok(g.index.array.every(v=>v<g.attributes.position.count));
  assert.ok(g.boundingSphere.radius>0);
}
function paving(g,density,slot=false){
  finite(g);
  const {position:p,uv,normal:n}=g.attributes;
  for(let i=0;i<p.count;i++){
    assert.ok(n.getY(i)>.999);
    assert.ok(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<1);
  }
  const ix=g.index.array;
  for(let i=0;i<ix.length;i+=3){
    let inside=true;
    for(let edge=0;edge<3;edge++){
      const a=ix[i+edge],b=ix[i+(edge+1)%3];
      const dx=p.getX(b)-p.getX(a), dz=p.getZ(b)-p.getZ(a);
      const chart=Math.hypot(uv.getX(b)-uv.getX(a),uv.getY(b)-uv.getY(a));
      assert.ok(Math.abs(chart/Math.hypot(dx,dz)-density)<2e-6);
      if(dx*(-.55-p.getZ(a))-dz*(.75-p.getX(a))>0)inside=false;
    }
    if(slot)assert.equal(inside,false,'a paving face spans the quadrant');
  }
}
test('the 255 degree observatory terrace has a single undistorted UV chart and an open sighting slot',()=>{
  const deck=deckGeometry();
  assert.equal(deck.index.count,3*((DECK.last-DECK.first)/5+2));
  paving(deck,1/3.2,true);
  let faces=Infinity;
  for(let i=0;i<3;i++){
    const g=observatoryShell(i);
    finite(g);
    assert.ok(g.attributes._shelter.array.every(s=>s>=0&&s<=1));
    assert.ok(g.index.count<faces);
    faces=g.index.count;
  }
});
test('the Timurid instrument table keeps the same material scale across all three levels',()=>{
  for(const [level,n] of [48,32,16].entries()){
    const g=timuridGeometry(level);
    assert.equal(g.index.count,3*n);
    paving(g,.49/1.867);
    const uv=g.attributes.uv;
    assert.ok(Math.abs((uv.getX(1)-.5)/(uv.getY(1)-.5)+.25)<1e-6);
  }
});
test('the sun motif and metal, glaze, contact and relief maps ship with a compact preview',async()=>{
  for(const [suffix,side,channels] of [['',4096,3],['-small',1024,3],['-surface',1024,4]]){
    const map=sharp(new URL('../assets/materials/observatory'+suffix+'.webp',import.meta.url).pathname);
    const meta=await map.metadata();
    assert.deepEqual([meta.width,meta.height,meta.channels],[side,side,channels]);
    if(channels===4){
      const {channels:bands}=await map.stats();
      for(const band of bands)assert.ok(band.max-band.min>55);
      assert.equal(bands[2].min,0);assert.ok(bands[2].max>180);
    }
  }
});
test('the teahouse has thirteen uninterrupted awning panels with a pinned edge and a free hem',()=>{
  let faces=Infinity;
  for(let level=0;level<3;level++){
    const g=awningGeometry(level);
    finite(g);
    assert.ok(g.index.count<faces);
    faces=g.index.count;
    const {uv,_freedom}=g.attributes;
    for(let k=0;k<uv.count;k++){
      const u=uv.getX(k),v=uv.getY(k);
      assert.ok(u>=0&&u<=6.5&&v>=0&&v<=1);
      if(v===0)assert.equal(_freedom.getX(k),0);
      if(v===1)assert.equal(_freedom.getX(k),1);
      if(k&&u>0)assert.ok(uv.getX(k-1)<u);
    }
    assert.equal(uv.getX(uv.count-1),6.5);
  }
});

test('the build shelf uses transparent 256-pixel studio renders of both terraces, the canopy and the other landmarks',async()=>{
  const [{default:icons},{INFRASTRUCTURE}]=await Promise.all([
    import('../assets/icons/buildings.js'),import('../assets/icons/civic.js')
  ]);
  const art={...icons,...INFRASTRUCTURE};
  for(const name of ['observatory','chaikhana','mausoleum','sultanhan','ulughbeg']){
    const path=new URL(art[name]).pathname;
    assert.ok(path.endsWith('/architecture/'+name+'.webp'));
    const img=await sharp(path).metadata();
    assert.deepEqual([img.width,img.height,img.hasAlpha],[256,256,true]);
  }
});
