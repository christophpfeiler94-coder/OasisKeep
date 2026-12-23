// Takes the second bow, the one slung over the archer's back, out of assets/models/archer.js: he already has one in his hands
// (src/unit-weapons.js). It was welded into the body, so its texture charts are dropped by name, and the three small holes they
// leave (collar, tunic, quiver) are closed with the colour round their rim, in every pose. Runs once, on the original mesh.
import {readFileSync,writeFileSync} from 'node:fs';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const file=new URL('../assets/models/archer.js',import.meta.url),io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const CHARTS=[3703,4022,4035,4043,4028,4183,4190,4197,4179,4209,3412,3508,3039,3475,3998,3955,3597,3450,3445,3406,3351,3984,4001],SPLINTERS=[2666,2667,2668,2669,2670];
const doc=await io.readBinary(new Uint8Array(Buffer.from(readFileSync(file,'utf8').match(/'([^']+)'/)[1],'base64')));
const prims=doc.getRoot().listMeshes().map(m=>m.listPrimitives()[0]),first=prims[0],index=[...first.getIndices().getArray()],count=first.getAttribute('POSITION').getCount();
if(count!==4282||prims.some(p=>String([...p.getIndices().getArray()])!==String(index)))throw Error('not the original archer');
// charts: triangles sharing vertices; the vertex the union ends on names them
const up=[...Array(count).keys()],root=a=>{while(up[a]!==a)a=up[a]=up[up[a]];return a;};
for(let i=0;i<index.length;i+=3){up[root(index[i])]=root(index[i+1]);up[root(index[i])]=root(index[i+2]);}
const gone=i=>CHARTS.includes(root(index[3*i]))||SPLINTERS.includes(i),keep=[],all=[];
for(let i=0;i<index.length/3;i++){const t=index.slice(3*i,3*i+3);all.push(t);if(!gone(i))keep.push(t);}
const P=first.getAttribute('POSITION'),spot=new Map(),weld=[...Array(count).keys()].map(i=>{const k=P.getElement(i,[]).map(x=>Math.round(x*5e3)).join();if(!spot.has(k))spot.set(k,i);return spot.get(k);});
const edges=list=>{const m=new Map();for(const t of list)for(let k=0;k<3;k++){const a=weld[t[k]],b=weld[t[(k+1)%3]],e=a<b?a+','+b:b+','+a;(m.get(e)||m.set(e,[]).get(e)).push([a,b,t[k]]);}return m;};
const before=edges(all),next=new Map(),vertex=new Map();
for(const [e,l] of edges(keep))if(l.length===1&&before.get(e).length>1){next.set(l[0][1],l[0][0]);vertex.set(l[0][0],l[0][2]);}
const img=await (await import('sharp')).default(first.getMaterial().getBaseColorTexture().getImage()).removeAlpha().raw().toBuffer({resolveWithObject:true}),UV=first.getAttribute('TEXCOORD_0');
const colour=i=>{const [u,v]=UV.getElement(i,[]),{width:w,height:h}=img.info,o=3*(Math.min(h-1,Math.floor(v*h))*w+Math.min(w-1,Math.floor(u*w)));return [...img.data.subarray(o,o+3)];};
const extra=[],tris=[];
while(next.size){
  const [start]=next.keys(),loop=[];for(let v=start;next.has(v);){const n=next.get(v);next.delete(v);loop.push(v);v=n;}
  const ring=loop.map(v=>vertex.get(v)??v),dark=ring.map(i=>[colour(i).reduce((a,b)=>a+b),i]).sort((a,b)=>a[0]-b[0]),paint=dark[dark.length>>1][1],base=count+extra.length;
  ring.forEach((v,k)=>extra.push([v,paint,2*Math.PI*k/ring.length]));
  for(let k=1;k<loop.length-1;k++)tris.push(base,base+k,base+k+1);
  console.log('closed a hole of',loop.length,'corners with',colour(paint));
}
// each patch lies on a spot of cloth a pixel across, round the corner whose colour it takes: a single point would have no surface
const out=[...keep.flat(),...tris],done=new Set(),texel=1.2/img.info.width;
for(const p of prims){
  for(const name of p.listSemantics()){
    const a=p.getAttribute(name);if(done.has(a))continue;done.add(a);
    const src=a.getArray(),n=a.getElementSize(),dst=new src.constructor((count+extra.length)*n);dst.set(src);
    const painted=name.startsWith('TEXCOORD'),one=painted&&a.getNormalized()?(src instanceof Uint8Array?255:65535):1;
    extra.forEach(([v,paint,turn],i)=>{
      const from=(painted?paint:v)*n,to=(count+i)*n;dst.set(src.subarray(from,from+n),to);
      if(painted){dst[to]+=Math.cos(turn)*texel*one;dst[to+1]+=Math.sin(turn)*texel*one;}
    });a.setArray(dst);
  }
  const ix=p.getIndices();if(!done.has(ix)){done.add(ix);ix.setArray(new Uint16Array(out));}
}
writeFileSync(file,`export default '${Buffer.from(await io.writeBinary(doc)).toString('base64')}';\n`);
console.log(index.length/3,'->',out.length/3,'triangles');
