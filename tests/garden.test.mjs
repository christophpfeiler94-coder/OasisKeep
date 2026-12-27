// The garden: its plot and budget, the water against its stone, the curtains, the lamps and the trees.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CLOTH } from '../src/cloth-regions.js';
import { COURT_TREES } from '../src/grove.js';
import { basinShapes } from '../src/render-basin.js';

const file=new URL('../assets/models/garden.js',import.meta.url);
const layers=Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json',import.meta.url))));
const layer=Object.fromEntries(layers.map((n,i)=>[n,i]));
// the model as the game sees it: places in model units (10 to a tile), the pattern and its material at every point
async function garden(){
  await MeshoptDecoder.ready;
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
  const doc=await io.readBinary(new Uint8Array(Buffer.from((await import(file)).default,'base64')));
  const nodes=doc.getRoot().listNodes().filter(n=>n.getMesh());
  assert.deepEqual(nodes.map(n=>n.getName()),['garden']);
  const m=nodes[0].getWorldMatrix(),prims=nodes[0].getMesh().listPrimitives();assert.equal(prims.length,1);
  const get=n=>prims[0].getAttribute(n),n=get('POSITION').getCount(),at=new Float32Array(3*n),tile=new Float32Array(4*n),p=[];
  for(let i=0;i<n;i++){
    get('POSITION').getElement(i,p);for(let r=0;r<3;r++)at[3*i+r]=m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r];
    get('TEXCOORD_1').getElement(i,p);tile[4*i]=p[0];tile[4*i+1]=p[1];
    get('TEXCOORD_2').getElement(i,p);tile[4*i+2]=Math.round(p[0]);tile[4*i+3]=p[1];
  }
  return {n,at,tile,index:new Uint32Array(prims[0].getIndices().getArray())};
}
const H=await garden(),points=name=>{const o=[];for(let i=0;i<H.n;i++)if(H.tile[4*i+2]===layer[name])o.push([H.at[3*i],H.at[3*i+1],H.at[3*i+2]]);return o;};

const assets=await readFile(new URL('../src/render-assets.js',import.meta.url),'utf8');
// SPECS cannot be loaded without a browser: read the garden's own entry
const spec=new Function('CLOTH',assets.match(/const GARDEN_STAR = [\s\S]*?;\n/)[0]+'return {'+assets.match(/^  garden: [\s\S]*?^  dungeon:/m)[0].replace(/dungeon:$/,'')+'}.garden')(CLOTH);
// the highest and lowest point over (x, z), at most `under`, on the faces that look up
function levels(x,z,under=99){
  const out=[];
  for(let i=0;i<H.index.length;i+=3){
    const [a,b,c]=[0,1,2].map(k=>H.at.subarray(3*H.index[i+k],3*H.index[i+k]+3)),d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-6)continue;
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;
    if(u>=0&&v>=0&&u+v<=1){const y=u*a[1]+v*b[1]+(1-u-v)*c[1];if(y<under)out.push(y);}
  }
  return out;
}

test('the garden keeps to its plot and its budget',async()=>{
  assert.ok((await stat(file)).size<1.7e6);
  const faces=H.index.length/3;assert.ok(faces>20000&&faces<=38000,`${faces} triangles`);let top=0;
  for(let i=0;i<H.n;i++){const [x,y,z]=H.at.subarray(3*i,3*i+3);assert.ok(y>-.2&&Math.abs(z)<10.1&&Math.abs(x)<10.1,`${x} ${y} ${z} lies outside the plot`);top=Math.max(top,y);}
  assert.ok(top>14&&top<15);
});
test('its flowers have a material of their own, and its lamps burn',()=>{
  assert.equal(layer.garden_bloom,134);assert.ok(points('garden_bloom').length>5000);
  const flames=points('hot_iron');assert.ok(flames.length>50);assert.ok(flames.some(p=>p[1]>6),'the lanterns');assert.ok(flames.some(p=>p[1]<2.2),'the lamps by the water');
});
test('only the curtains move in the wind',()=>{
  const moved=CLOTH.garden.map(()=>0);
  for(let i=0;i<H.n;i++){
    const [x,y,z]=H.at.subarray(3*i,3*i+3),k=CLOTH.garden.findIndex(({box:b})=>x>b[0]&&y>b[1]&&z>b[2]&&x<b[3]&&y<b[4]&&z<b[5]);
    if(k>=0){moved[k]++;assert.equal(layers[H.tile[4*i+2]],'awning',`${x} ${y} ${z}`);}
  }
  assert.ok(moved.every(n=>n>40),`${moved}`);
});
test('water stands on its beds and below its kerbs',()=>{
  for(const b of spec.water){
    const near=b.rim?[[1.5,0],[-1.5,0],[0,1.8],[0,-1.8]]:[[0,0],[b.w*.4,0],[-b.w*.4,0],[0,b.d*.4],[0,-b.d*.4]];
    for(const [x,z] of near){const l=levels(b.x+x,b.z+z,b.y+.6);assert.ok(l.length,'there is a bed');assert.ok(Math.max(...l)<b.y-.02,`stone at ${Math.max(...l)} stands out of the water at ${b.y} (${b.x+x}, ${b.z+z})`);}
    if(!b.rim)for(const s of [-1,1]){const across=b.w<b.d||b.w===1.7,p=across?[b.x+s*(b.w/2+.13),b.z]:[b.x,b.z+s*(b.d/2+.13)];assert.ok(Math.max(...levels(...p,b.y+1.2))>b.y,`no kerb at ${p}`);}
  }
});
test('the falls start at a lip, end in water and cost no mesh of their own',()=>{
  const {sheets,jets,at}=basinShapes(spec.water,.1,spec.falls);assert.equal(sheets.length,2);assert.ok(jets.index.count/3<3000,`${jets.index.count/3} triangles`);jets.computeBoundingBox();
  assert.ok(jets.boundingBox.max.z+at.z<.95&&jets.boundingBox.min.z+at.z>-.45);
  for(const f of spec.falls){
    const x=f.x+Math.sin(f.turn||0)*f.run,z=f.z+Math.cos(f.turn||0)*f.run,y=f.y-f.drop;
    assert.ok(spec.water.some(b=>!b.rim&&Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2+.05&&Math.abs(y-b.y)<.15),`the fall at ${f.x} ${f.z} ends at ${x} ${y} ${z}`);
  }
});
test('the cypresses stand in soil and clear of the roof',()=>{
  for(const [x,z,y] of COURT_TREES.garden){const l=levels(10*x,10*z,10*y+.8);assert.ok(Math.abs(Math.max(...l)-10*y)<.35,`soil at ${Math.max(...l)}, tree at ${10*y}`);}
});
test('from afar it is a light garden whose materials do not run into each other',async()=>{
  const source=(await readFile(new URL('../src/building-worker.js',import.meta.url),'utf8'))
    .replace(/https:[^']*meshopt_simplifier\.js/,import.meta.resolve('meshoptimizer')).replace('./occlusion.js',new URL('../src/occlusion.js',import.meta.url).href);
  let answer;globalThis.self={postMessage:d=>{answer=d;}};
  try{
    await import('data:text/javascript,'+encodeURIComponent(source));
    const position=H.at.map(v=>v/10),normal=new Float32Array(H.at.length);for(let i=1;i<normal.length;i+=3)normal[i]=1;
    await self.onmessage({data:{type:'garden',index:H.index,position,normal,uv:new Float32Array(2*H.n),tile:H.tile}});
  }finally{delete globalThis.self;}
  const [mid,far]=answer.levels.map(l=>l.length/3);
  assert.ok(mid<=20000&&mid>6000,`${mid} triangles`);assert.ok(far<=8000&&far>2000,`${far} triangles`);
  for(const l of answer.levels)for(let i=0;i<l.length;i+=3)assert.ok(H.tile[4*l[i]+2]===H.tile[4*l[i+1]+2]&&H.tile[4*l[i]+2]===H.tile[4*l[i+2]+2]);
});
