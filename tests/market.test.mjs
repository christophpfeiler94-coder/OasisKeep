// The market: its plot and budget, its wares, the cloth the wind moves, the lanterns, the public scales, its far levels.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CLOTH } from '../src/cloth-regions.js';
import { CUTS } from '../src/crown-cuts.js';
import { ROUTES, plan, weighing } from '../src/workmates.js';

const file=new URL('../assets/models/market.js',import.meta.url);
const layers=Object.keys(JSON.parse(await readFile(new URL('../tools/civic/layers.json',import.meta.url))));
const layer=Object.fromEntries(layers.map((n,i)=>[n,i]));
// every node of the model as the game sees it: places in model units (10 to a tile), the pattern and its material at every point
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.readBinary(new Uint8Array(Buffer.from((await import(file)).default,'base64'))),nodes={};
for(const node of doc.getRoot().listNodes().filter(n=>n.getMesh())){
  const m=node.getWorldMatrix(),prims=node.getMesh().listPrimitives();assert.equal(prims.length,1);
  const get=n=>prims[0].getAttribute(n),n=get('POSITION').getCount(),at=new Float32Array(3*n),tile=new Float32Array(4*n),p=[];
  for(let i=0;i<n;i++){
    get('POSITION').getElement(i,p);for(let r=0;r<3;r++)at[3*i+r]=m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r];
    get('TEXCOORD_1').getElement(i,p);tile[4*i]=p[0];tile[4*i+1]=p[1];
    get('TEXCOORD_2').getElement(i,p);tile[4*i+2]=Math.round(p[0]);tile[4*i+3]=p[1];
  }
  nodes[node.getName()]={n,at,tile,index:new Uint32Array(prims[0].getIndices().getArray())};
}
const H=nodes.market,points=(name,o=H)=>{const out=[];for(let i=0;i<o.n;i++)if(o.tile[4*i+2]===layer[name])out.push([...o.at.subarray(3*i,3*i+3)]);return out;};

test('the market keeps to its plot and its budget',async()=>{
  assert.deepEqual(Object.keys(nodes).sort(),['beam','market','pan','pan2']);assert.ok((await stat(file)).size<2.7e6);
  const faces=Object.values(nodes).reduce((n,o)=>n+o.index.length/3,0);assert.ok(faces>30000&&faces<=66000,`${faces} triangles`);let top=0;
  for(const {n,at} of Object.values(nodes))for(let i=0;i<n;i++){const [x,y,z]=at.subarray(3*i,3*i+3);assert.ok(y>-.2&&Math.abs(z)<10.3&&Math.abs(x)<10.3,`${x} ${y} ${z} lies outside the plot`);top=Math.max(top,y);}
  assert.ok(top>12&&top<12.8);
});
test('its wares and awnings have materials of their own, and its lanterns burn',()=>{
  assert.equal(layer.bazaar_awning,141);assert.equal(layer.bazaar_wares,142);assert.ok(points('bazaar_wares').length>4000);assert.ok(points('spice').length>300);
  const flames=points('hot_iron');assert.ok(flames.some(p=>p[1]>6&&p[2]>0),'over the lane');assert.ok(flames.some(p=>p[1]>4&&p[2]<-3),'in the lamp shop');
});
test('only cloth moves in the wind, and all of it does',()=>{
  const moved=CLOTH.market.map(()=>0),cloth=['awning','bazaar_awning','bazaar_wares','pennant'];
  for(let i=0;i<H.n;i++){
    const [x,y,z]=H.at.subarray(3*i,3*i+3),name=layers[H.tile[4*i+2]],k=CLOTH.market.findIndex(({box:b,layer:l})=>l===H.tile[4*i+2]&&x>b[0]&&y>b[1]&&z>b[2]&&x<b[3]&&y<b[4]&&z<b[5]);
    if(k>=0){moved[k]++;assert.ok(cloth.includes(name),`${name} at ${x} ${y} ${z}`);}
    else if(name==='pennant')assert.fail(`a still piece of pennant at ${x} ${y} ${z}`);
  }
  assert.ok(moved.every(n=>n>20),`${moved}`);
});
test('the scales stay in balance and never jump',async()=>{
  const src=await readFile(new URL('../src/render-assets.js',import.meta.url),'utf8');
  const {parts}=new Function('CLOTH','return {'+src.match(/^  market: [\s\S]*?^  \/\/ tools\/civic\/garden/m)[0].replace(/\/\/ tools\/civic\/garden$/,'')+'}.market')(CLOTH);
  assert.deepEqual(parts.map(p=>p.node).sort(),['beam','pan','pan2']);
  const mid=n=>{const a=nodes[n].at,lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];a.forEach((v,i)=>{lo[i%3]=Math.min(lo[i%3],v);hi[i%3]=Math.max(hi[i%3],v);});return {lo,hi,c:lo.map((v,i)=>(v+hi[i])/2)};};
  for(const p of parts){const {c,hi}=mid(p.node);assert.ok(Math.hypot(c[0]-10*p.pivot[0],c[2]-10*p.pivot[2])<.2,`${p.node} does not hang from its pivot`);if(p.side)assert.ok(Math.abs(hi[1]-10*p.pivot[1])<.15);}
  let last=weighing(0),most=0;for(let t=.02;t<200;t+=.02){const a=weighing(t);assert.ok(Math.abs(a-last)<.02,`jumps at ${t}`);last=a;most=Math.max(most,Math.abs(a));}
  assert.ok(most>.08&&most<.3,`${most}`);
});
test('the merchants stand at their stalls most of the day and go home at night',()=>{
  const [fruit,spice]=ROUTES.market;for(const r of [fruit,spice]){assert.deepEqual(r.often,[1,0]);const {legs,period}=plan(r);assert.ok(legs.filter(l=>l.stop).reduce((n,l)=>n+l.lasts,0)/period>.65);}
});
test('under the domes of the later levels nothing of it sticks out',()=>{
  for(const k of ['crown-market2','crown-market3']){
    let left=0;for(let i=0;i<H.index.length;i+=3){
      const c=[0,1,2].map(r=>[0,1,2].reduce((s,j)=>s+H.at[3*H.index[i+j]+r],0)/30);if(CUTS[k].some(([x0,x1,z0,z1,y0,y1])=>c[0]>x0&&c[0]<x1&&c[2]>z0&&c[2]<z1&&c[1]>y0&&c[1]<y1))continue;
      if(c[1]>.83||c[1]>.3&&Math.max(Math.abs(c[0]),Math.abs(c[2]))>.9)left++;
    }
    assert.ok(left<60,`${k}: ${left} triangles outside`);
  }
});
test('from afar it is a light market whose materials do not run into each other',async()=>{
  const source=(await readFile(new URL('../src/building-worker.js',import.meta.url),'utf8'))
    .replace(/https:[^']*meshopt_simplifier\.js/,import.meta.resolve('meshoptimizer')).replace('./occlusion.js',new URL('../src/occlusion.js',import.meta.url).href);
  let answer;globalThis.self={postMessage:d=>{answer=d;}};
  try{
    await import('data:text/javascript,'+encodeURIComponent(source));
    const position=H.at.map(v=>v/10),normal=new Float32Array(H.at.length);for(let i=1;i<normal.length;i+=3)normal[i]=1;
    await self.onmessage({data:{type:'market',index:H.index,position,normal,uv:new Float32Array(2*H.n),tile:H.tile}});
  }finally{delete globalThis.self;}
  const [mid,far]=answer.levels.map(l=>l.length/3);
  assert.ok(mid<=25000&&mid>6000,`${mid} triangles`);assert.ok(far<=10000&&far>2000,`${far} triangles`);
  for(const l of answer.levels)for(let i=0;i<l.length;i+=3)assert.ok(H.tile[4*l[i]+2]===H.tile[4*l[i+1]+2]&&H.tile[4*l[i]+2]===H.tile[4*l[i+2]+2]);
});
