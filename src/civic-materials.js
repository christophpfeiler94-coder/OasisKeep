import * as T from 'three';
import { attribute, texture, int, dFdx, dFdy, cross, dot, normalize, select, float, normalView, positionView, max } from 'three/tsl';
import { materialSheet } from './material-sheets.js';

// The great buildings (cathedral, university, barracks, tannery, armoury) share one set of repeating materials instead of a
// painted sheet each: stone, tile, timber and pictures are the layers of a texture array, so a wall is as sharp on a 6x6
// cathedral as on a 2x2 workshop. A model brings its shape, its tile coordinates and a sheet of baked shade.
// Built by tools/pack-layers.mjs from tools/civic/layers.json; _tile holds u, v, layer, roughness (+2 on metals).
export const civicLayers=78;
const flat=(r,g,b,srgb)=>{
  const bytes=new Uint8Array(4*civicLayers);
  for(let i=0;i<civicLayers;i++)bytes.set([r,g,b,255],4*i);
  return texture(sheet(new T.DataArrayTexture(bytes,1,1,civicLayers),srgb));
};
function sheet(t,srgb){
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=16;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}
const paint=flat(190,150,105,true),relief=flat(128,128,255,false);
paint.mergeable=relief.mergeable=false;
const swap=(node,t)=>{const old=node.value;node.value=t;old.dispose();};
export const civicResolution=()=>paint.value.image.width;

const at=name=>new URL('../assets/materials/civic-'+name,import.meta.url);
async function preview(){
  const n=128,t=new T.DataArrayTexture(await materialSheet(at('small.webp'),n,civicLayers,6,false),n,n,civicLayers);
  if(civicResolution()>1)return;
  t.generateMipmaps=true;swap(paint,sheet(t,true));
}
// One file holds a KTX2 per layer. Each is transcoded by itself to what this graphics card reads, then all are joined level by
// level into the array, which stays compressed in its memory.
export function readPack(buffer){
  const n=new DataView(buffer).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)));
  return {...head,files:head.at.map(([from,size])=>buffer.slice(4+n+from,4+n+from+size))};
}
export function joinLayers(list){
  const {format,type}=list[0];
  if(list.some(t=>t.format!==format||t.mipmaps.length!==list[0].mipmaps.length))throw Error('Uneven material layers');
  const levels=list[0].mipmaps.map(({width,height,data},l)=>{
    const all=new Uint8Array(data.byteLength*list.length);
    list.forEach((t,i)=>all.set(new Uint8Array(t.mipmaps[l].data.buffer,t.mipmaps[l].data.byteOffset,data.byteLength),i*data.byteLength));
    return {width,height,data:all};
  });
  const t=new T.CompressedArrayTexture(levels,levels[0].width,levels[0].height,list.length,format,type);
  t.generateMipmaps=false;
  return t;
}
let transcoder=null,first,full,retry=0;
export function setCivicTranscoder(loader){transcoder=loader;}
async function detail(node,name,srgb){
  const response=await fetch(at(name));
  if(!response.ok)throw Error('Missing '+name);
  const pack=readPack(await response.arrayBuffer());
  if(pack.layers!==civicLayers)throw Error('Unexpected number of materials');
  const list=await Promise.all(pack.files.map(f=>new Promise((ok,no)=>transcoder.parse(f,ok,no))));
  swap(node,sheet(joinLayers(list),srgb));
}
// The small sheet is there before the first of these buildings is shown; the full one follows by itself.
export const civicPreview=()=>first||=preview().catch(e=>{first=null;console.warn('Material preview unavailable',e);});
export function civicDetail(){
  if(!transcoder||retry>performance.now())return Promise.resolve();
  return full||=Promise.all([detail(paint,'colour.bin',true),detail(relief,'normal.bin',false)]).catch(e=>{
    full=null;retry=performance.now()+30000;console.warn('Using the current material resolution',e);
  });
}

const tile=attribute('_tile','vec4'),layer=int(tile.z.add(.5));
export const civicPaint=()=>paint.sample(tile.xy).depth(layer).bias(-.35).rgb;
export const civicMetal=select(tile.w.greaterThan(1.5),float(1),float(0));
export const civicRoughness=tile.w.sub(civicMetal.mul(2));
// The tangent frame follows the tile coordinates, not the shade sheet's.
export function civicNormal(strength=1){
  const n=normalView,p=dFdx(positionView),q=dFdy(positionView),s=dFdx(tile.xy),t=dFdy(tile.xy);
  const a=cross(q,n),b=cross(n,p),U=a.mul(s.x).add(b.mul(t.x)),V=a.mul(s.y).add(b.mul(t.y));
  const k=max(max(dot(U,U),dot(V,V)),1e-20).inverseSqrt(),m=relief.sample(tile.xy).depth(layer).rgb.mul(2).sub(1);
  return normalize(U.mul(k).mul(m.x.mul(strength)).sub(V.mul(k).mul(m.y.mul(strength))).add(n.mul(m.z)));
}
