// The great flag over a keep: its cloth follows the simulation, its embroidery stands out where the drawing has it, its mast stands on the roof.
import test from 'node:test';
import assert from 'node:assert/strict';
import { silk } from '../src/silk.js';
import { drape, needlework, mastGeometry } from '../src/keep-flag.js';

test('the cloth stays at the mast, close to its net, and its normals are sound in any wind',()=>{
  const net=silk(),cloth=drape(net),pitch=59,rows=31;
  assert.equal(cloth.position.length,3*pitch*rows);
  for(let f=0;f<90;f++)net.advance(1/60,f<30?.1:2.4,.3);
  cloth.sew(1.5);
  for(let y=0;y<rows;y++)assert.ok(Math.hypot(cloth.position[3*y*pitch],cloth.position[3*y*pitch+2])<.02,'held at the hoist');
  for(let y=0;y<=net.rows;y++)for(let x=0;x<=net.cols;x+=2){ // where a knot of the net falls on a row and a column of the cloth
    const row=y/net.rows*30,col=x/net.cols*56;if(row%1||col%1)continue;
    const a=3*(row*pitch+col),b=3*(y*17+x);
    assert.ok(Math.hypot(...[0,1,2].map(k=>cloth.position[a+k]-net.points[b+k]))<.03);
  }
  for(let i=0;i<cloth.normal.length;i+=3)assert.ok(Math.abs(Math.hypot(...cloth.normal.subarray(i,i+3))-1)<1e-4);
  assert.ok(cloth.position.every(Number.isFinite));
});
test('embroidery is told from the ground, and gold thread from silk',()=>{
  const w=768,h=456,p=new Uint8ClampedArray(4*w*h),paint=(x0,y0,c)=>{for(let y=y0;y<y0+40;y++)for(let x=x0;x<x0+40;x++)p.set([...c,255],4*(y*w+x));};
  for(let i=0;i<w*h;i++)p.set([21,60,120,255],4*i);
  paint(300,100,[249,207,99]);paint(500,100,[255,237,185]);
  const out=needlework(p,w,h,[[21,60,120]]),at=(x,y)=>[...out.subarray(4*((h-1-y)*w+x),4*((h-1-y)*w+x)+4)];
  assert.deepEqual(at(320,120).slice(2),[255,255]);assert.deepEqual(at(520,120).slice(2),[255,0]);assert.deepEqual(at(420,300),[128,128,0,0]);
  assert.ok(at(299,120)[0]<120&&at(340,120)[0]>135,'raised at its edges');
});
test('the mast stands on its stone, below the reach of the cloth and within its budget',()=>{
  const g=mastGeometry();g.computeBoundingBox();const {min,max}=g.boundingBox;
  assert.ok(min.y>-1.03&&min.y<-.94&&max.y>1.9&&max.y<2,`${min.y} ${max.y}`);assert.ok(max.x<.16&&min.x>-.16);
  const faces=g.attributes.position.count/3;assert.ok(faces>3000&&faces<16000,`${faces} triangles`);
});
