// One-time migration of the original shared hand/tool mesh. Run against
// the pre-repair assets/models/slave.js. It bakes the correction once,
// preserving the vertex order across every pose and leaving the torch alone.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const path=resolve(process.argv[2]||'assets/models/slave.js');
const {SLAVE:src}=await import(pathToFileURL(path));
const words=(s,T)=>new T(Uint8Array.from(Buffer.from(s,'base64')).buffer);
const b64=data=>Buffer.from(data.buffer).toString('base64');
const triangles=words(src.i,Uint16Array),colours=[...Buffer.from(src.c,'base64')];
const frames=Object.fromEntries(Object.entries(src.frames).map(([k,s])=>[k,[...words(s,Int16Array)]]));
const count=colours.length/3;
assert.equal(count,5393,'Expected the original Meshy worker, before the tool was separated');
const point=(p,i)=>p.slice(3*i,3*i+3);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const subtract=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=a=>a.map(c=>c/Math.hypot(...a));
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const mean=(p,loop)=>[0,1,2].map(d=>Math.round(loop.reduce((sum,i)=>sum+p[i*3+d],0)/loop.length));

// Finger wraps and spade were fused. Find components by removing edges
// that stretch by more than a hand span in any of the digging poses.
const edges=Array.from({length:count},()=>new Set());
for(let i=0;i<triangles.length;i+=3)for(let k=0;k<3;k++){
  const a=triangles[i+k],b=triangles[i+(k+1)%3];edges[a].add(b);edges[b].add(a);
}
const tool=new Set([0,122,359]);
for(const i of tool)for(const j of edges[i]) {
  if(!tool.has(j) && Object.values(frames).every(p=>Math.hypot(...subtract(point(p,i),point(p,j)))<.098*src.q))tool.add(j);
}
assert.equal(tool.size,352);
const indices=[];
for(let i=0;i<triangles.length;i+=3) {
  const [a,b,c]=triangles.subarray(i,i+3);
  if(a===b || b===c || a===c)continue;
  if(tool.has(a)===tool.has(b) && tool.has(a)===tool.has(c))indices.push(a,b,c);
}
function basis(p) {
  const o=point(p,37),y=norm(subtract(point(p,123),o));
  const z=norm(cross(y,subtract(point(p,402),point(p,42))));
  return {o,b:[cross(y,z),y,z]};
}
const rest=basis(frames.idle);
for(const p of Object.values(frames)) {
  const {o,b}=basis(p);
  for(const i of [359,518,531,517,387,360]){
    // These six blade vertices had been weighted to the ankle. Transport
    // them with the spade's rigid basis, derived from three unaffected axes.
    const delta=subtract(point(frames.idle,i),rest.o);
    const local=rest.b.map(axis=>dot(axis,delta));
    for(let d=0;d<3;d++)p[3*i+d]=Math.round(o[d]+dot(local,b.map(axis=>axis[d])));
  }
}
function cap(loop) {
  const v=colours.length/3; colours.push(...mean(colours,loop));
  for(const p of Object.values(frames))p.push(...mean(p,loop));
  loop.forEach((j,i)=>indices.push(loop[(i+1)%loop.length],j,v));
}
cap([85,121,170,396,397,461,462,425,171,91]);
cap([141,143,307,306,304,97,140,100]);
// Loft the missing wooden shaft through the grip. Each edge of a boundary
// is traversed by a new triangle with the opposite winding.
const low=[163,165,166,398,399,400,393,392,169,164];
const high=[144,137,142,303,412,413,139,146,147];
function band(a,b,t){
  return a.map((j,i)=>{
    const k=b[Math.round(i*b.length/a.length)%b.length],v=colours.length/3;
    for(const p of [colours,...Object.values(frames)])for(let d=0;d<3;d++)p.push(Math.round(p[j*3+d]*(1-t)+p[k*3+d]*t));
    return v;
  });
}
function connect(a,b){
  let i=0,j=0;
  while(i<a.length || j<b.length) {
    const u=a[i%a.length],v=b[j%b.length];
    if((i+1)*b.length<=(j+1)*a.length)indices.push(u,v,a[++i%a.length]);
    else indices.push(u,v,b[++j%b.length]);
  }
}
const l=band(low,high,.34),h=band(high,low,.34);
connect(low,l);connect(l,h);connect(h,high);
const poses=Object.entries(frames).map(([k,p])=>`${k}: '${b64(Int16Array.from(p))}'`);
const data=`{ q: ${src.q}, i: '${b64(Uint16Array.from(indices))}', c: '${b64(Uint8Array.from(colours))}', frames: { ${poses.join(', ')} } }`;
const input=await readFile(path,'utf8');
const output=input.replace(/^export const SLAVE = .*$/m,`// Grip and tool separated by tools/refit-spade.mjs\nexport const SLAVE = ${data};`);
await writeFile(process.argv[3]||path,output);
console.log(count,'->',colours.length/3,'vertices,',triangles.length/3,'->',indices.length/3,'triangles');
