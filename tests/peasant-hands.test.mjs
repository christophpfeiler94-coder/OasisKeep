// The peasant's hands (tools/peasant/hands.mjs): every pose has them, and a working fist closes round its tool.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from '../node_modules/three/examples/jsm/libs/meshopt_decoder.module.js';
import { unwrapModel } from '../src/model-stream.js';
import { HANDS } from '../assets/models/hands.js';

const glb=Buffer.from(unwrapModel(readFileSync(new URL('../assets/models/peasant.js',import.meta.url),'utf8')),'base64');
const size=glb.readUInt32LE(12),json=JSON.parse(glb.subarray(20,20+size)),bin=glb.subarray(28+size);
const accessor=i=>json.accessors[i],prim=node=>json.meshes[node.mesh].primitives[0];
await MeshoptDecoder.ready;
function points(name){
  const node=json.nodes.find(n=>n.name===name),a=accessor(prim(node).attributes.POSITION),v=json.bufferViews[a.bufferView],x=v.extensions.EXT_meshopt_compression;
  const raw=new Uint8Array(x.count*x.byteStride);
  MeshoptDecoder.decodeGltfBuffer(raw,x.count,x.byteStride,bin.subarray(x.byteOffset||0,(x.byteOffset||0)+x.byteLength),x.mode,x.filter);
  const [Type,wide]={5126:[Float32Array,1],5122:[Int16Array,32767],5123:[Uint16Array,65535]}[a.componentType],all=new Type(raw.buffer),step=x.byteStride/Type.BYTES_PER_ELEMENT,from=(a.byteOffset||0)/Type.BYTES_PER_ELEMENT;
  const s=node.scale||[1,1,1],t=node.translation||[0,0,0],out=[];
  assert.ok(!node.rotation,'poses are not turned by their node');
  for(let i=0;i<a.count;i++)out.push([0,1,2].map(k=>all[from+i*step+k]/(a.normalized?wide:1)*s[k]+t[k]));
  return out;
}

test('all poses share one body with the new hands',()=>{
  const poses=json.nodes.filter(n=>n.mesh!==undefined),first=prim(poses[0]);
  assert.equal(poses.length,Object.keys(HANDS.peasant).length);
  for(const n of poses){
    assert.equal(accessor(prim(n).attributes.POSITION).count,accessor(first.attributes.POSITION).count,n.name);
    assert.equal(accessor(prim(n).indices).count,accessor(first.indices).count,n.name);
  }
  assert.ok(accessor(first.indices).count/3<7000);
});
for(const [pose,side,radius] of [['chop0','R',.0128],['bang0','R',.0118],['bang2','R',.0118],['bang0','L',.0090],['smash0','R',.0150],['dig0','L',.0125],['fish0','R',.0112]])
  test(`${pose}: the ${side==='R'?'right':'left'} hand closes round what it holds`,()=>{
    const h=HANDS.peasant[pose][side],palm=[0,1,2].map(k=>h[k]+.85*(h[k+3]-h[k])+.016*h[15+k]);
    const hand=points(pose).map(p=>p.map((v,k)=>v-palm[k])).filter(p=>Math.hypot(...p)<.034);
    assert.ok(hand.length>90,`${hand.length} points round the tool`);
    // turned a little at the wrist in some jobs: look for the line through the fist which stays clearest
    let best=0,around=0;
    for(let turn=-40;turn<=40;turn+=5)for(let lift=-40;lift<=40;lift+=5){
      const a=turn*Math.PI/180,b=lift*Math.PI/180,X=h.slice(9,12),Y=h.slice(12,15),Z=h.slice(15,18);
      const d=[0,1,2].map(k=>Math.cos(a)*Math.cos(b)*X[k]+Math.sin(a)*Math.cos(b)*Y[k]+Math.sin(b)*Z[k]);
      const e=[Y[1]*d[2]-Y[2]*d[1],Y[2]*d[0]-Y[0]*d[2],Y[0]*d[1]-Y[1]*d[0]],l=Math.hypot(...e),f=[e[1]*d[2]-e[2]*d[1],e[2]*d[0]-e[0]*d[2],e[0]*d[1]-e[1]*d[0]];
      const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2],flat=hand.map(p=>[dot(p,e)/l,dot(p,f)/l]);
      const clear=Math.min(...flat.filter((p,i)=>dot(hand[i],Z)>.002).map(p=>Math.hypot(...p))); // the palm itself presses against the wood
      if(clear>best){best=clear;around=new Set(flat.map(p=>Math.floor((Math.atan2(p[1],p[0])/Math.PI+1)*4)%8)).size;}
    }
    assert.ok(best>radius*.72,`the haft runs clear of the fingers: ${best.toFixed(4)} of ${radius}`);
    assert.ok(best<radius*1.5,`and is held, not floating: ${best.toFixed(4)} of ${radius}`);
    assert.ok(around>=7,`closed on ${around} of 8 sides`);
  });
