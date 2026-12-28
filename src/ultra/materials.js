// Scanned ground and wall surfaces for Ultra Fidelity (tools/ultra/pack-materials.mjs, sources in assets/ultra/materials/SOURCES.md).
// They bring no colour of their own: each layer holds relief, tone and roughness as departures from a mean, laid over the game's artwork.
// One texture array, one binding. Until the files are there, and where they are smaller than a pixel, every channel rests at "no change".
import * as T from 'three/webgpu';
import { texture, attribute, int, float, select, dFdx, dFdy, cross, dot, max, normalView, positionView } from 'three/tsl';
import { civicNames } from '../civic-names.js';
import { joinLayers } from '../civic-materials.js';
import { fixedTable } from '../fixed-table.js';

export const LAYERS=['sand','earth','scree','cracked','stone','plaster','wood'];
export const layerId=Object.freeze(Object.fromEntries(LAYERS.map((n,i)=>[n,i])));
const REST=128/255;
const sheet=t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;};
const blank=()=>sheet(new T.DataArrayTexture(new Uint8Array(4*LAYERS.length).fill(128),1,1,LAYERS.length));
const bank=texture(blank());bank.mergeable=false;
const swap=t=>{const old=bank.value;bank.value=t;old.dispose();};

// One reading of a layer. xy: slope of the relief along u and against v, tone and rough: about -1 to 1. q may jump between faces, so the
// size of a pixel is passed on: at a jump the smallest mip is read, which is the mean.
export function scan(id,q){
  const s=bank.sample(q).depth(int(id)).grad(dFdx(q),dFdy(q)).sub(REST).mul(2);
  return {xy:s.xy,tone:s.z,rough:s.w};
}
// The relief as a change of the view normal, along the directions in which q runs over the surface, whatever laid it there.
export function lean(q,xy){
  const n=normalView,p=dFdx(positionView),r=dFdy(positionView),s=dFdx(q),t=dFdy(q),a=cross(r,n),b=cross(n,p);
  const U=a.mul(s.x).add(b.mul(t.x)),V=a.mul(s.y).add(b.mul(t.y)),k=max(max(dot(U,U),dot(V,V)),1e-20).inverseSqrt();
  return U.mul(k).mul(xy.x).sub(V.mul(k).mul(xy.y));
}

// ---------- what a building is made of ----------
// Repeats to a tile (2.8 m), somewhat larger than life so that the relief still reads from the height the game is played at; strength.
const CLASS={stone:[.74,1],plaster:[.62,1],wood:[1.1,.9]};
const OF={
  stone:'blocks limestone field flags masonry masonry_light sandstone_light paving trim_band stone_split rock_cut quarry_floor yard_cope yard_floor fieldstone hewn brick=.6 yard_wall=.6 pebble_court=.5',
  plaster:'clay limewash stucco stucco_dark earth lime_coat hearth_clay straw_clay',
  wood:'cedar boards oldwood yard_beam palm_board log_sawn new_timber saw_floor cedar_carved=.4 door=.6 gate=.4 shutter=.5 blue_boards=.35',
};
// Everything not named (tile, metal, cloth, leaves, food, fire, water) keeps its picture as it is.
export function civicClass(name){
  for(const [kind,list] of Object.entries(OF))for(const word of list.split(' ')){
    const [n,k='1']=word.split('=');
    if(n===name)return {kind,strength:+k};
  }
  return null;
}
const FROM={wood:new Set(['stockpile','fishinghut']),stone:new Set(['well','dungeon','bathhouse','chapel','stables','quarry','mill'])};
let table=null;
const row=(kind,k=1)=>new T.Vector4(layerId[kind],CLASS[kind][0],CLASS[kind][1]*k,1);
const none=new T.Vector4(layerId.stone,1,0,0);
// Per pixel: layer, repeats, strength, and whether the material is known (else it is told from the colour).
export function madeOf(base,has){
  const u=base.userData;
  if(u.fort||has._stone)return {id:float(layerId.stone),rate:float(CLASS.stone[0]),strength:float(1),wood:float(0)};
  if(has._tile&&(u.scans||u.tiled||u.marble)){
    table||=fixedTable(civicNames.map(n=>{const c=civicClass(n);return c?row(c.kind,c.strength):none;}),'vec4');
    const z=attribute('_tile','vec4').z.add(.5).floor(),r=table.element(int(z.min(civicNames.length-1)));
    // The citadel's and the monuments' own sheets start at 200: the first two are plain dressed stone or brick, the rest is ornament.
    const own=z.greaterThan(199.5),plain=z.lessThan(201.5);
    const id=select(own,float(layerId.stone),r.x);
    return {id,rate:select(own,float(CLASS.stone[0]),r.y),strength:select(own,select(plain,float(.55),float(0)),r.z),wood:select(id.equal(layerId.wood),float(1),float(0))};
  }
  const kind=FROM.wood.has(u.building)?'wood':FROM.stone.has(u.building)?'stone':'plaster';
  return {id:float(layerId[kind]),rate:float(CLASS[kind][0]),strength:float(CLASS[kind][1]*.8),wood:float(kind==='wood'?1:0)};
}

export function ultraMaterials({loadTexture},done=()=>{}){
  let gone=false;
  const at=name=>new URL('../../assets/ultra/materials/'+name+'.ktx2',import.meta.url).href;
  const ready=Promise.all(LAYERS.map(n=>loadTexture(at(n)))).then(list=>{
    if(!gone){swap(sheet(joinLayers(list)));done();}
    list.forEach(t=>t.dispose());
  }).catch(e=>console.warn('Ultra goes on without its scans',e));
  return {ready,get loaded(){return bank.value.image.width>1;},dispose(){gone=true;if(bank.value.image.width>1)swap(blank());}};
}
