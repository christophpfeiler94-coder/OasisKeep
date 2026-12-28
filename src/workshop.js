// Decoder shared by the diagnostic tools and the shipping loader.
// One indexed draw per object, with a finish ID and baked visibility.
import * as T from 'three';
import { fetchAgain } from './fetch-again.js';
const srgb=Float32Array.from({length:256},(_,i)=>new T.Color().setRGB(i/255,0,0,T.SRGBColorSpace).r);
// Float32Array.from walks an iterator, ten times as slow: enough to be seen when a set arrives in the middle of a game.
const each=(a,f)=>{const out=new Float32Array(a.length);for(let i=0;i<a.length;i++)out[i]=f(a[i]);return out;};
export async function readWorkshop(bytes){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buffer=await new Response(stream).arrayBuffer(),view=new DataView(buffer);
  const read=(offset,n)=>new TextDecoder().decode(new Uint8Array(buffer,offset,n));
  const fail=()=>{throw Error('Invalid workshop asset');};
  const items=Object.create(null),count=view.getUint32(4,true);
  const format=read(0,4),wear=format==='OWS2',stride=wear?28:24;
  if((format!=='OWS1'&&!wear)||!count||count>256)fail();
  let start=8;
  for(let i=0;i<count;i++){
    const name=read(start,28).split('\0')[0];
    const n=view.getUint32(start+28,true),m=view.getUint32(start+32,true),scale=view.getFloat32(start+36,true);
    start+=40;
    const Index=n<65536?Uint16Array:Uint32Array;
    if(!/^[a-zA-Z0-9_@-]{1,27}$/.test(name)||items[name]||!n||n>250000||!m||m%3||m>9*n||
      !(scale>0&&Number.isFinite(scale))||start+n*stride+m*Index.BYTES_PER_ELEMENT>buffer.byteLength)fail();
    const pos=each(new Int16Array(buffer,start,n*3),x=>x/scale);
    const norm=new Int8Array(buffer,start+n*6,n*3);
    const paint=new Uint8Array(buffer,start+n*9,n*3);
    const finish=new Uint8Array(buffer,start+n*12,n*4);
    const uv=new Float32Array(buffer,start+n*16,n*2);
    const edge=wear?new Uint8Array(buffer,start+n*24,n*4):null;
    const index=new Index(buffer,start+n*stride,m);
    start+=n*stride+index.byteLength+(4-index.byteLength%4)%4;
    for(let k=0;k<m;k++)if(index[k]>=n)fail();
    for(let k=0;k<uv.length;k++)if(!Number.isFinite(uv[k]))fail();
    const geo=new T.BufferGeometry();
    geo.setIndex(new T.BufferAttribute(index,1));
    geo.setAttribute('position',new T.BufferAttribute(pos,3));
    // Four components are required for normalized byte attributes on WebGPU.
    geo.setAttribute('normal',new T.BufferAttribute(each(norm,x=>x/127),3));
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    geo.setAttribute('_paint',new T.BufferAttribute(each(paint,x=>srgb[x]),3));
    geo.setAttribute('_finish',new T.BufferAttribute(finish,4,true));
    if(edge)geo.setAttribute('_edge',new T.BufferAttribute(edge,4,true));
    geo.computeBoundingBox();geo.computeBoundingSphere();
    items[name]=geo;
  }
  if(start!==buffer.byteLength)fail();
  return items;
}
export async function loadWorkshop(id){
  const r=await fetchAgain(new URL('../assets/models/'+id+'.bin',import.meta.url));
  if(!r.ok)throw Error('Missing model set '+id);
  return readWorkshop(await r.arrayBuffer());
}
