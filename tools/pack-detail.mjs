import { MeshoptEncoder } from 'meshoptimizer';
import { bakeTransport } from './transport.mjs';

await MeshoptEncoder.ready;
const stride=20;
const base64=data=>Buffer.from(data).toString('base64');
export function pack(g,level,samples=[40,20,10][level]){
  const a=g.attributes,n=a.position.count;
  const bytes=new Uint8Array(stride*n),signed=new Int16Array(bytes.buffer),unorm=new Uint16Array(bytes.buffer);
  const idx=Uint32Array.from(g.index.array);
  // One short-range visibility integral per unique vertex. Bake each
  // assembly independently so moving parts cannot leave a fixed shadow.
  const expanded=g.toNonIndexed().attributes;
  const first=new Uint32Array(n);
  for(let i=0;i<idx.length;i++)first[idx[i]]=i;
  const {pixels,rays}=samples?bakeTransport(expanded.position.array,expanded.normal.array,expanded.color.array,first,samples,0)
    :{pixels:new Uint8Array(4*n).fill(255),rays:0};
  for(let i=0;i<n;i++){
    const offset=i*stride;
    for(let d=0;d<3;d++){
      signed[offset/2+d]=Math.round(a.position.array[3*i+d]*8192);
      bytes[offset+6+d]=Math.round(a.normal.array[3*i+d]*127);
      bytes[offset+9+d]=Math.round(Math.sqrt(a.color.array[3*i+d])*255);
    }
    for(let d=0;d<2;d++){
      unorm[offset/2+6+d]=Math.round(a.uv.array[2*i+d]*65535);
      bytes[offset+16+d]=Math.round(a._finish.array[2*i+d]*255);
    }
    bytes[offset+18]=pixels[4*i];
  }
  const vb=MeshoptEncoder.encodeVertexBuffer(bytes,n,stride);
  const ib=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer),idx.length,4);
  console.log(level,n,'vertices',idx.length/3,'triangles',rays,'rays',vb.length+ib.length,'bytes');
  return {n,total:idx.length,vb:base64(vb),ib:base64(ib)};
}
