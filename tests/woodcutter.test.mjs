import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CLOTH } from '../src/cloth-regions.js';
import { BUILDING_H } from '../src/dimensions.js';

const file=new URL('../assets/models/woodcutter.js',import.meta.url);
const layers=Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json',import.meta.url))));
const OWN=['palm_trunk','palm_cut','palm_board','frond_roof','saw_floor','blue_boards'];
// the model as the game sees it: places in model units (10 to a tile), the pattern and its material at every point
async function yard(){
  await MeshoptDecoder.ready;
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
  const doc=await io.readBinary(new Uint8Array(Buffer.from((await import(file)).default,'base64')));
  const nodes=doc.getRoot().listNodes().filter(n=>n.getMesh());
  assert.deepEqual(nodes.map(n=>n.getName()).sort(),['saw','woodcutter']); // the saw moves: workmates.js
  const body=nodes.find(n=>n.getName()==='woodcutter'),m=body.getWorldMatrix(),prims=body.getMesh().listPrimitives();assert.equal(prims.length,1);
  const get=n=>prims[0].getAttribute(n),n=get('POSITION').getCount(),at=new Float32Array(3*n),tile=new Float32Array(4*n),p=[];
  for(let i=0;i<n;i++){
    get('POSITION').getElement(i,p);for(let r=0;r<3;r++)at[3*i+r]=m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r];
    get('TEXCOORD_1').getElement(i,p);tile[4*i]=p[0];tile[4*i+1]=p[1];
    get('TEXCOORD_2').getElement(i,p);tile[4*i+2]=Math.round(p[0]);tile[4*i+3]=p[1];
  }
  return {n,at,tile,index:new Uint32Array(prims[0].getIndices().getArray())};
}
const H=await yard(),name=i=>layers[H.tile[4*i+2]];
const points=n=>{const o=[];for(let i=0;i<H.n;i++)if(name(i)===n)o.push([H.at[3*i],H.at[3*i+1],H.at[3*i+2]]);return o;};

test('the woodcutter keeps to its plot and its budget, with a pennant in the wind',async()=>{
  assert.ok((await stat(file)).size<1.4e6);
  const faces=H.index.length/3;assert.ok(faces>20000&&faces<=40000,`${faces} triangles`);
  let top=0,house=0,cloth=0;const [{box:b}]=CLOTH.woodcutter;
  for(let i=0;i<H.n;i++){
    const [x,y,z]=H.at.subarray(3*i,3*i+3),flag=/pennant/.test(name(i)),blown=x>b[0]&&y>b[1]&&z>b[2]&&x<b[3]&&y<b[4]&&z<b[5];
    assert.ok(y>-.2&&Math.abs(z)<10.1&&Math.abs(x)<10.1,`${x} ${y} ${z} lies outside the plot`);top=Math.max(top,y);
    if(x>-5)house=Math.max(house,y);if(blown)assert.ok(flag,`${name(i)} would blow in the wind`);if(flag&&blown)cloth++;
  }
  assert.ok(top>13&&top<15,`the mast ends at ${top}`);assert.ok(Math.abs(house/10-BUILDING_H.woodcutter)<.15,`the yard is ${house/10} tiles high`);
  assert.ok(cloth>25,`${cloth} points of cloth`);
});
test('its timber is the date palm: six materials of its own, all in use',()=>{
  const first=layers.indexOf(OWN[0]);assert.deepEqual(layers.slice(first,first+OWN.length),OWN);
  for(const n of OWN)assert.ok(points(n).length>(n==='blue_boards'?15:100),`${n}: ${points(n).length} points`);
});
test('a whole trunk is hauled up for the saw, over a floor of dust',()=>{
  const high=points('palm_board').filter(([,y,z])=>z>1&&y>5),low=points('palm_trunk').filter(([x,y,z])=>z>4&&x<0&&y>.5&&y<4);
  assert.ok(high.length>8,'the sawn end of the trunk is up in the air');assert.ok(low.length>100,'its root end lies low');
  const dust=points('saw_floor').filter(([,y,z])=>z>0&&y<1);assert.ok(dust.length>100);
});
test('from afar it is a light yard whose materials do not run into each other',async()=>{
  const source=(await readFile(new URL('../src/building-worker.js',import.meta.url),'utf8'))
    .replace(/https:[^']*meshopt_simplifier\.js/,import.meta.resolve('meshoptimizer')).replace('./occlusion.js',new URL('../src/occlusion.js',import.meta.url).href);
  let answer;globalThis.self={postMessage:d=>{answer=d;}};
  try{
    await import('data:text/javascript,'+encodeURIComponent(source));
    const position=H.at.map(v=>v/10),normal=new Float32Array(H.at.length);for(let i=1;i<normal.length;i+=3)normal[i]=1;
    await self.onmessage({data:{type:'woodcutter',index:H.index,position,normal,uv:new Float32Array(2*H.n),tile:H.tile}});
  }finally{delete globalThis.self;}
  const [mid,far]=answer.levels.map(l=>l.length/3);
  assert.ok(mid<=20000&&mid>8000,`${mid} triangles`);assert.ok(far<=8200&&far>2500,`${far} triangles`);
  for(const l of answer.levels)for(let i=0;i<l.length;i+=3)assert.ok(H.tile[4*l[i]+2]===H.tile[4*l[i+1]+2]&&H.tile[4*l[i]+2]===H.tile[4*l[i+2]+2]);
  console.log(H.index.length/3,mid,far);
});
