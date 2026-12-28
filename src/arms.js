import * as T from 'three';
import { attribute, float, mix } from 'three/tsl';
import { civicPaint, civicNormal, civicRoughness, civicMetal, civicFull, civicPreview, civicDetail } from './civic-materials.js';
import { lamplight, localLight } from './light-field.js';
import { glossySky } from './render-reflections.js';
import { rainAmount } from './building-detail.js';
import { fetchAgain } from './fetch-again.js';

// Swords, spears, bows, crossbows, armour and leather on their way to the armoury and in store there: the arms of the drill yard
// (tools/civic/arms.py) in the photographic materials of the great buildings. They are fetched with the first building that
// handles them; until then, or if the file is missing, the plainer goods of render-assets.js stand in.
export const armsGoods=['swords','spears','bows','crossbows','armour','leather'];
export async function readArms(bytes){
  const buffer=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n=new DataView(buffer).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n))),items={};
  let at=4+n;
  const take=(Type,count)=>{const a=new Type(buffer,at,count);at+=Math.ceil(a.byteLength/4)*4;return a;};
  for(const [name,{vertices:v,scale,levels}] of Object.entries(head)){
    const place=take(Int16Array,v*3),normal=take(Int8Array,v*3),uv=take(Int16Array,v*2),make=take(Uint8Array,v*3);
    const tile=new Float32Array(v*4),shade=new Float32Array(v);
    for(let i=0;i<v;i++){tile.set([uv[i*2]/2048,uv[i*2+1]/2048,make[i*3],make[i*3+1]/100],i*4);shade[i]=make[i*3+2]/255;}
    const shared={position:new T.BufferAttribute(Float32Array.from(place,x=>x/scale),3),normal:new T.BufferAttribute(Float32Array.from(normal,x=>x/127),3),
      _tile:new T.BufferAttribute(tile,4),_shade:new T.BufferAttribute(shade,1)};
    items[name]=levels.map(count=>{
      const g=new T.BufferGeometry(),index=take(Uint16Array,count);
      for(const i of index)if(i>=v)throw Error('Invalid arms file');
      for(const k in shared)g.setAttribute(k,shared[k]);
      g.setIndex(new T.BufferAttribute(index,1));g.computeBoundingBox();g.computeBoundingSphere();return g;
    });
  }
  if(at!==buffer.byteLength)throw Error('Invalid arms file');
  return items;
}
export function armsMaterial(light=1){
  const mat=new T.MeshStandardNodeMaterial({shadowSide:T.DoubleSide}),open=attribute('_shade','float'),paint=civicPaint().mul(open.mul(.45).add(.55)).mul(light),{sky,bounce}=localLight();
  mat.colorNode=paint.mul(rainAmount.mul(.14).oneMinus());
  mat.normalNode=civicNormal(1);
  mat.roughnessNode=civicRoughness.sub(rainAmount.mul(.22)).clamp(.2,.98);
  mat.metalnessNode=civicMetal.mul(mix(float(.35),float(.8),civicFull));
  mat.aoNode=sky.mul(open);
  mat.envNode=glossySky();
  mat.emissiveNode=bounce.mul(open).add(lamplight()).mul(paint);
  return mat;
}
const white=1.42; // marble has to read as the white stone beside the grey of the quarry, also from high up and at dusk
const isMarble=name=>/^(marble\d?|block)$/.test(name);
async function pieces(file,names){
  const r=await fetchAgain(new URL('../assets/models/'+file,import.meta.url));
  if(!r.ok)throw Error('Missing '+file);
  const items=await readArms(await r.arrayBuffer()),mat=armsMaterial(),pale=names.some(isMarble)&&armsMaterial(white);
  await civicPreview();civicDetail();
  for(const name of names)if(!items[name])throw Error('Missing '+name);
  return Object.fromEntries(names.map(name=>{const [geo,mid,lo,tiny]=items[name];return [name,{geo,mid,lo,tiny,mat:isMarble(name)?pale:mat,key:file+name}];}));
}
// What lies in the stockpile and the granary (tools/civic/stores.py), ten units to a piece: src/stores.js says where.
export const storeGoods=['wood','stone','iron','wheat','flour','tea','leather','bread','dates','cheese','fish','marble','spice'];
let job=null,storeJob=null;
export function loadStores(ready){
  return storeJob||=pieces('stores.bin',storeGoods).then(ready).catch(error=>{storeJob=null;console.warn('Using the carried goods in the stores',error);});
}
// Marble where it lies bare, three groups of a tile each, and the block a porter carries (tools/civic/marble.py). Fetched when the first
// deposit is dug free or the first block is sold; until then nothing of it is needed.
let marbleJob=null;
export function loadMarble(ready){
  return marbleJob||=pieces('marble.bin',['marble0','marble1','marble2','block']).then(ready).catch(error=>{marbleJob=null;console.warn('Using plain rock for marble',error);});
}
// What fills the panniers of the pack camels, and the basket of dates in a porter's hands (tools/civic/loads.py). The origin of a load is
// the middle of the basket's hollow. Fetched with the first camel yard, pack camel or date grove.
export const panniers=['dates','wood','stone','marble','iron','wheat','flour','tea','spice','leather','bread','cheese','fish','swords','spears','bows','crossbows','armour'];
let loadJob=null;
export function loadPanniers(ready){
  return loadJob||=pieces('loads.bin',[...panniers,'basket']).then(ready).catch(error=>{loadJob=null;console.warn('The panniers stay empty',error);});
}
// Calls ready(goods) once; a failed download is tried again with the next building.
export function loadArms(ready){
  return job||=pieces('arms.bin',armsGoods).then(ready).catch(error=>{job=null;console.warn('Using the plainer arms',error);});
}
