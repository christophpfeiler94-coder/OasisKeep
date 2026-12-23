// tools/civic/out/goods.raw (from tools/civic/goods.py) -> assets/models/arms.bin, read by src/arms.js. Three levels of detail share
// one set of vertices: 16-bit places and tile coordinates, 8-bit normals and shade. node tools/pack-goods.mjs [goods.raw arms.bin]
// (stores.raw stores.bin: the goods lying in the stockpile and the granary, from stores.py)
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptSimplifier as S, MeshoptEncoder as E } from 'meshoptimizer';
await S.ready;await E.ready;
const [from='goods.raw',to='arms.bin']=process.argv.slice(2);
const at=p=>new URL(p,import.meta.url),raw=fs.readFileSync(at('civic/out/'+from)),head={},parts=[];
const push=a=>parts.push(Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.alloc((4-a.byteLength%4)%4));
for(let o=0;o<raw.length;){
  const name=raw.toString('latin1',o,o+28).split('\0')[0],n=raw.readUInt32LE(o+28),a=new Float32Array(raw.buffer.slice(raw.byteOffset+o+32,raw.byteOffset+o+32+n*44));o+=32+n*44;
  const same=new Map(),keep=[],all=new Uint32Array(n);
  for(let i=0;i<n;i++){const k=[...a.subarray(i*11,i*11+11)].map((x,c)=>Math.round(x*(c<3?1e5:c<6?60:2048))).join();if(!same.has(k)){same.set(k,keep.length);keep.push(i);}all[i]=same.get(k);}
  const count=keep.length,pos=new Float32Array(count*3),nuv=new Float32Array(count*6);
  keep.forEach((i,j)=>{pos.set(a.subarray(i*11,i*11+3),j*3);nuv.set([a[i*11+3]*.5,a[i*11+4]*.5,a[i*11+5]*.5,a[i*11+6]*.3,a[i*11+7]*.3,a[i*11+8]],j*6);});
  const cut=(ratio,error)=>S.simplifyWithAttributes(all,pos,3,nuv,6,[1,1,1,1,1,1],null,Math.floor(all.length*ratio/3)*3,error,['Prune'])[0];
  const levels=[all,cut(.42,.03),cut(.14,.12)].map(l=>new Uint32Array(l));
  // Order for the graphics card's caches, vertices first used first.
  const [map,used]=E.reorderMesh(levels[0],true,true);
  for(const l of levels.slice(1))for(let i=0;i<l.length;i++)l[i]=map[l[i]];
  let far=0;for(const v of pos)far=Math.max(far,Math.abs(v));const scale=32000/far;
  const P=new Int16Array(used*3),N=new Int8Array(used*3),U=new Int16Array(used*2),M=new Uint8Array(used*3);
  keep.forEach((i,j)=>{
    const v=map[j];if(v>=used)return;const q=a.subarray(i*11,i*11+11);
    for(let c=0;c<3;c++){P[v*3+c]=Math.round(q[c]*scale);N[v*3+c]=Math.round(q[3+c]*127);}
    for(let c=0;c<2;c++){const u=Math.round(q[6+c]*2048);if(Math.abs(u)>32767)throw Error(name+' tile coordinate out of range');U[v*2+c]=u;}
    M.set([q[8],Math.round(q[9]*100),Math.round(q[10]*255)],v*3);
  });
  head[name]={vertices:used,scale,levels:levels.map(l=>l.length)};
  for(const x of [P,N,U,M,...levels.map(l=>Uint16Array.from(l))])push(x);
  console.log(name,used,'vertices',levels.map(l=>l.length/3).join(' / '),'triangles');
}
const json=Buffer.from(JSON.stringify(head)),size=Buffer.alloc(4),pad=Buffer.alloc((4-json.length%4)%4,32);size.writeUInt32LE(json.length+pad.length);
const file=gzipSync(Buffer.concat([size,json,pad,...parts]),{level:9});fs.writeFileSync(at('../assets/models/'+to),file);console.log(to,file.length);
