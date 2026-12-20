// Re-chart just the skinned primitive of a Meshopt GLB. Keep every bone,
// bind matrix, clip sampler, coordinate and skin weight from the source.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MeshoptEncoder,MeshoptDecoder } from 'meshoptimizer';
import { unwrapModel } from '../src/model-stream.js';

const pad=n=>(n+3)&~3;
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
export async function skinDocument(wrapper){
  await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
  const glb=Buffer.from(unwrapModel(wrapper),'base64'),end=20+glb.readUInt32LE(12);
  const doc=JSON.parse(glb.toString('utf8',20,end)),bin=glb.subarray(end+8);
  if(doc.meshes.length!==1||doc.meshes[0].primitives.length!==1||doc.images.length!==1||doc.buffers.length!==2)
    throw Error('Expected a single skinned model');
  const chunks=doc.bufferViews.map(view=>{
    const ref=view.extensions?.EXT_meshopt_compression||view;
    if(ref.buffer!==0||ref.filter)throw Error('Unsupported accessor');
    const start=ref.byteOffset||0;
    return bin.subarray(start,start+ref.byteLength);
  });
  const image=doc.images[0].bufferView;
  const prim=doc.meshes[0].primitives[0];
  const attrs={...prim.attributes,elements:prim.indices};
  const fields={};
  for(const [name,id] of Object.entries(attrs)){
    const a=doc.accessors[id],view=doc.bufferViews[a.bufferView],ext=view.extensions.EXT_meshopt_compression;
    const {count,byteStride:stride,mode}=ext;
    if(a.byteOffset||count!==a.count||view.byteLength!==count*stride)throw Error('Incompatible '+name);
    const data=new Uint8Array(count*stride);
    MeshoptDecoder.decodeGltfBuffer(data,count,stride,chunks[a.bufferView],mode);
    fields[name]={data,stride,count};
  }
  const {POSITION:p,JOINTS_0:j,WEIGHTS_0:w,TEXCOORD_0:t,elements:e}=fields;
  if(!w||!j||p.stride!==8||w.stride!==4||j.stride!==4||t.stride!==4||e.stride!==2)
    throw Error('Unexpected mesh layout');
  const coord=new Int16Array(p.data.buffer),uv=new Uint16Array(t.data.buffer);
  const joints=new Uint32Array(j.data.buffer),weights=new Uint32Array(w.data.buffer);
  const position=new Float32Array(p.count*3),seen=new Map();
  for(let i=0;i<p.count;i++){
    const key=coord[i*4]+','+coord[i*4+1]+','+coord[i*4+2];
    const other=seen.get(key);
    if(other!==undefined&&(joints[i]!==joints[other]||weights[i]!==weights[other]))
      throw Error('Cannot weld a moving joint seam');
    seen.set(key,i);
    for(let k=0;k<3;k++)position[i*3+k]=coord[i*4+k]/32767;
  }
  const indices=Uint32Array.from(new Uint16Array(e.data.buffer));
  const information=Buffer.concat([bytes(new Uint32Array([p.count,e.count])),bytes(position),bytes(indices)]);
  function unpack(result){
    const buf=Uint8Array.from(result).buffer;
    const n=new Uint32Array(buf,0,1)[0],order=new Uint32Array(buf,4,n);
    const ix=new Uint32Array(buf,4*(1+n),e.count),tex=new Float32Array(buf,4*(1+n+e.count),n*2);
    if(n>65534||ix.some(i=>i>=n)||order.some(i=>i>=p.count))throw Error('Invalid skin remap');
    const chart=Uint16Array.from(tex,x=>Math.round(x*65535));
    for(let i=0;i<ix.length;i++){
      const a=indices[i],b=order[ix[i]];
      for(let d=0;d<3;d++)if(coord[4*a+d]!==coord[4*b+d])throw Error('Moved vertex');
      if(joints[a]!==joints[b]||weights[a]!==weights[b])throw Error('Changed skin weights');
    }
    return {order,ix,chart};
  }
  function chartSkin(){
    const script=fileURLToPath(new URL('./chart-skin.py',import.meta.url));
    const r=spawnSync('python3',[script],{input:information,maxBuffer:16000000});
    if(r.error)throw r.error;
    if(r.status)throw Error(String(r.stderr));
    console.log(String(r.stderr).trim());
    return unpack(r.stdout);
  }
  function save({order,ix,chart},webp){
    for(const [name,id] of Object.entries(attrs)){
      const a=doc.accessors[id],view=doc.bufferViews[a.bufferView],ext=view.extensions.EXT_meshopt_compression;
      const {data,stride}=fields[name];
      let raw;
      if(name==='elements')raw=bytes(Uint16Array.from(ix));
      else if(name==='TEXCOORD_0')raw=bytes(chart);
      else{
        raw=new Uint8Array(stride*order.length);
        for(let i=0;i<order.length;i++){
          const start=order[i]*stride;
          raw.set(data.subarray(start,start+stride),i*stride);
        }
      }
      a.count=ext.count=raw.length/stride;
      if(name==='elements'){if(a.max)a.max=[order.length-1];if(a.min)a.min=[0];}
      if(name==='TEXCOORD_0'){delete a.min;delete a.max;}
      view.byteLength=raw.length;
      const compressed=MeshoptEncoder.encodeGltfBuffer(raw,ext.count,stride,ext.mode,0);
      chunks[a.bufferView]=compressed;
      ext.byteLength=compressed.length;
    }
    chunks[image]=webp;doc.bufferViews[image].byteLength=webp.length;
    let size=0,decoded=0;
    for(const view of doc.bufferViews){
      const ext=view.extensions?.EXT_meshopt_compression,ref=ext||view;
      ref.byteOffset=size;size+=pad(ref.byteLength);
      if(ext){view.byteOffset=decoded;decoded+=pad(view.byteLength);}
    }
    doc.buffers[0].byteLength=size;doc.buffers[1].byteLength=decoded;
    const json=Buffer.from(JSON.stringify(doc)),offset=20+pad(json.length);
    const out=Buffer.alloc(offset+8+size);
    glb.copy(out,0,0,20);
    out.writeUInt32LE(out.length,8);out.writeUInt32LE(offset-20,12);
    json.copy(out,20);out.fill(32,20+json.length,offset);
    out.writeUInt32LE(size,offset);out.writeUInt32LE(0x004e4942,offset+4);
    for(const [i,v] of doc.bufferViews.entries()){
      const ref=v.extensions?.EXT_meshopt_compression||v;
      out.set(chunks[i],offset+8+ref.byteOffset);
    }
    return "export default '"+out.toString('base64')+"';\n";
  }
  return {position,uv,indices,albedo:chunks[image],chartSkin,unpack,save};
}
