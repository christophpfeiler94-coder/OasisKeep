import * as THREE from 'three';
import { texture, float, mix, vec4 } from 'three/tsl';
import { glossySky, reflectionsReady } from './render-reflections.js';
import { deckGeometry, observatoryShell, replaceDeck, timuridGeometry } from './observatory-deck.js';
import { lamplight, localLight } from './light-field.js';
import { groundWetness, rainAmount, masonryMaterial, microNormal } from './building-detail.js';
import { roofSnow, snowTint } from './render-snow.js';

function placeholder(r,g,b,srgb=false){
  const t=new THREE.DataTexture(new Uint8Array([r,g,b,255]),1,1);
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  t.needsUpdate=true;
  const node=texture(t);
  node.mergeable=false;
  return node;
}
async function load(suffix,srgb=false){
  const url=new URL('../assets/materials/observatory'+suffix+'.webp',import.meta.url);
  const t=await new THREE.TextureLoader().loadAsync(url.href);
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  t.flipY=false;t.anisotropy=16;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
  t.needsUpdate=true;
  return t;
}

let shared;
function makeRoof(){
  const paint=placeholder(210,160,103,true),surface=placeholder(154,203,0);
  const mat=new THREE.MeshStandardNodeMaterial();
  const cap=roofSnow(surface.r,float(1));
  const stone=paint.rgb.mul(float(1).sub(groundWetness.mul(.14)));
  const {sky,bounce}=localLight();
  mat.colorNode=vec4(snowTint(stone,cap,surface.r),1);
  mat.normalNode=microNormal(surface.r,.0029);
  mat.roughnessNode=mix(surface.g.sub(rainAmount.mul(.18)).max(.22),.84,cap);
  mat.metalnessNode=surface.b.mul(cap.oneMinus());
  mat.aoNode=sky.mul(surface.a);
  mat.envNode=glossySky();
  mat.emissiveNode=bounce.add(lamplight()).mul(stone).mul(surface.a);

  const swap=(node,t)=>{const prev=node.value;node.value=t;prev.dispose();};
  let large,full=false;
  const missing=()=>console.warn('Observatory detail missing, keeping the previous level');
  const ready=Promise.all([
    reflectionsReady(),
    load('-small',true).then(t=>full?t.dispose():swap(paint,t)).catch(missing),
    load('-surface').then(t=>swap(surface,t)).catch(missing)
  ]);
  // Only close views pay for the 4K colour layer. All instances share the
  // same binding. Prevent a late preview download overwriting full detail.
  const refine=()=>large||=(load('',true).then(t=>{full=true;swap(paint,t);})
    .catch(()=>{large=null;missing();}));
  return {mat,ready,refine,resolution:()=>paint.value.image.width};
}
export function fitTimurid(){
  const {mat,ready,refine,resolution}=shared||=makeRoof();
  const levels=[0,1,2].map(timuridGeometry);
  // Contact on this monument is already baked into its raised instrument
  // supports. Only the original deck needs the matching contact mask.
  const table=mat.clone();
  table.aoNode=localLight().sky;
  return {node:'meridian',geo:levels[0],lods:levels,pivot:new THREE.Vector3(),mat:[table,table],ready,refine,resolution};
}
export function fitObservatory(geo){
  const survey=replaceDeck(geo);
  if(!survey)return [];
  const {mat,ready,refine,resolution}=shared||=makeRoof();
  const fill=masonryMaterial();fill.side=THREE.DoubleSide;
  const layers=[0,1,2].map(observatoryShell);
  return [
    {node:'meridian',geo:deckGeometry(),pivot:new THREE.Vector3(),mat:[mat,mat],ready,refine,resolution,survey},
    {node:'vault',geo:layers[0],pivot:new THREE.Vector3(),lods:layers,mat:[fill,fill]}
  ];
}
