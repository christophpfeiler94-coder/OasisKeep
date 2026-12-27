import * as THREE from 'three';
import { attribute, texture, float, mix, vec3, vec4, smoothstep, positionGeometry, uv } from 'three/tsl';
import { glossySky, reflectionsReady } from './render-reflections.js';
import { arcadeLayers, instrumentParts } from './instrument-pack.js';
import { palmStandard } from './textiles.js';
import { observatoryBanner, liftInstruments, deckGeometry, observatoryShell, replaceDeck, timuridGeometry } from './observatory-deck.js';
import { lamplight, localLight, lanternPower } from './light-field.js';
import { groundWetness, rainAmount, masonryMaterial, microNormal, outside } from './building-detail.js';
import { arcadeSurface, scansOn } from './scan-buildings.js';
import { scanPreview, scanDetail } from './scan-library.js';
import { roofSnow, snowTint } from './render-snow.js';
import { loadAgain } from './fetch-again.js';

function placeholder(r,g,b,srgb=false){
  const t=new THREE.DataTexture(new Uint8Array([r,g,b,255]),1,1);
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  t.needsUpdate=true;
  const node=texture(t);
  node.mergeable=false;
  return node;
}
async function load(src,suffix,srgb=false){
  const url=new URL('../assets/materials/'+src+suffix+'.webp',import.meta.url);
  const t=await loadAgain(new THREE.TextureLoader(),url.href);
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  t.flipY=false;t.anisotropy=16;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
  t.needsUpdate=true;
  return t;
}

let shared,exterior;
function makeAtlas(src='observatory'){
  const walls=src==='arcade',scans=walls&&scansOn;
  if(scans){scanPreview();scanDetail();}
  const paint=placeholder(210,160,103,true),surface=placeholder(154,203,0);
  const mat=new THREE.MeshStandardNodeMaterial();
  const open=walls?attribute('_shelter','float'):float(1);
  const cap=roofSnow(surface.r,open);
  const foot=walls?smoothstep(0,.35,positionGeometry.y).oneMinus():float(0);
  const tint=walls?attribute('color','vec3'):vec3(1);
  const laid=scans&&arcadeSurface(paint.rgb,uv(),{...outside,open});
  const stone=(laid?laid.rgb:paint.rgb).mul(tint).mul(float(1).sub(groundWetness.mul(.14)).sub(foot.mul(.23)));
  const {sky,bounce}=localLight();
  mat.colorNode=vec4(snowTint(stone,cap,surface.r),1);
  mat.normalNode=microNormal(surface.r,walls?.0014:.0029);
  mat.roughnessNode=mix(surface.g.sub(rainAmount.mul(.18)).max(.22),.84,cap);
  mat.metalnessNode=surface.b.mul(cap.oneMinus());
  mat.aoNode=sky.mul(surface.a).mul(open);
  mat.envNode=glossySky();
  if(laid){
    mat.normalNode=laid.normal(laid.on.mul(cap.oneMinus()).mul(.9),mat.normalNode);
    mat.roughnessNode=mix(mat.roughnessNode,mix(laid.rough,.84,cap),laid.on);
    mat.aoNode=mat.aoNode.mul(laid.hollow);
  }
  mat.emissiveNode=bounce.add(lamplight()).mul(stone).mul(surface.a).mul(open);
  if(walls){
    // Only the open cells in a wooden screen emit candlelight. The painted
    // crossbars remain solid and the entrance lanterns have their own tint.
    const lighting=attribute('_finish','vec2');
    const lattice=smoothstep(.02,.23,paint.r).oneMinus().mul(lighting.x);
    const fire=vec3(1,.385,.088).mul(lattice.mul(.88).add(lighting.y.mul(2.1))).mul(lanternPower);
    mat.emissiveNode=mat.emissiveNode.add(fire);
  }

  const swap=(node,t)=>{const prev=node.value;node.value=t;prev.dispose();};
  // Promote the two channels independently. A failed transfer must not
  // erase the preview, and a late preview must not undo the promotion.
  function stream(node,suffix,srgb,preview){
    let large,full=false;
    const refine=()=>large||=(load(src,suffix,srgb).then(t=>{full=true;swap(node,t);})
      .catch(()=>{large=null;console.warn('Observatory detail missing',src,suffix);}));
    const ready=preview?load(src,suffix+'-small',srgb).then(t=>full?t.dispose():swap(node,t)).catch(refine):refine();
    return {ready,refine,resolution:()=>node.value.image.width};
  }
  const image=stream(paint,'',true,true),relief=stream(surface,'-surface',false,walls);
  const ready=Promise.all([reflectionsReady(),image.ready,relief.ready]);
  const refine=walls?()=>Promise.all([image.refine(),relief.refine()]):image.refine;
  return {mat,ready,refine,resolution:image.resolution,relief:relief.resolution};
}
export function fitTimurid(){
  const {mat,ready,refine,resolution}=shared||=makeAtlas();
  const levels=[0,1,2].map(timuridGeometry);
  // Contact on this monument is already baked into its raised instrument
  // supports. Only the original deck needs the matching contact mask.
  const table=mat.clone();
  table.aoNode=localLight().sky;
  return {node:'meridian',geo:levels[0],lods:levels,pivot:new THREE.Vector3(),mat:[table,table],ready,refine,resolution};
}
async function equip(geo,decode,clock){
  const url=new URL('../assets/materials/star-atlas.webp',import.meta.url);
  // Keep the original kit if the optional art cannot be decoded.
  const [parts,atlas]=await Promise.all([instrumentParts(decode),loadAgain(new THREE.TextureLoader(),url.href)]);
  atlas.colorSpace=THREE.SRGBColorSpace;
  atlas.flipY=false;atlas.anisotropy=16;atlas.needsUpdate=true;
  const mat=new THREE.MeshStandardNodeMaterial();
  const map=texture(atlas),finish=attribute('_finish','vec2'),open=attribute('_shelter','float');
  const paint=map.rgb.mul(attribute('color','vec3'));
  const cap=roofSnow(map.g,open);
  const {sky,bounce}=localLight();
  mat.colorNode=vec4(snowTint(paint,cap,map.g),1);
  mat.roughnessNode=mix(finish.y.sub(rainAmount.mul(.095)).max(.17),.84,cap);
  mat.metalnessNode=finish.x.mul(cap.oneMinus());
  mat.aoNode=sky.mul(open);
  mat.envNode=glossySky();
  mat.emissiveNode=bounce.add(lamplight()).mul(paint).mul(open);
  const standard=palmStandard([0,1,2].map(observatoryBanner),clock);
  const replaced=geo&&liftInstruments(geo);
  if(geo&&!replaced){
    atlas.dispose();mat.dispose();
    for(const sp of [...parts,standard])for(const lod of sp.lods)lod.dispose();
    for(const m of standard.mat){m.map.dispose();m.dispose();}
    throw Error('Observatory instrument survey changed');
  }
  for(const part of parts)part.mat=[mat,mat];
  if(geo)parts[0].replaced=replaced;
  parts.push(standard);
  return parts;
}
export async function fitObservatory(geo,decode,clock){
  const survey=replaceDeck(geo);
  if(!survey)return [];
  const {mat,ready,refine,resolution}=shared||=makeAtlas();
  const fill=masonryMaterial();fill.side=THREE.DoubleSide;
  const layers=[0,1,2].map(observatoryShell);
  const kit=await equip(geo,decode,clock).catch(e=>{console.warn('Keeping the original instruments',e);return [];});
  return [
    {node:'meridian',geo:deckGeometry(),pivot:new THREE.Vector3(),mat:[mat,mat],ready,refine,resolution,survey},
    {node:'vault',geo:layers[0],pivot:new THREE.Vector3(),lods:layers,mat:[fill,fill]},
    ...kit
  ];
}

// What stands on the roof, for the Stone Mason's walls (tools/stonemason/observatory.py), which bring a floor of their own.
export const observatoryInstruments=(decode,clock)=>equip(null,decode,clock);

// The exterior and roof use separate charts. The Timurid school can still
// share the roof without loading any of the tower's wall art or geometry.
export async function createObservatory(decode,clock){
  const [lods,parts]=await Promise.all([arcadeLayers(decode),equip(null,decode,clock)]);
  const roof=shared||=makeAtlas();
  const wall=exterior||=makeAtlas('arcade');
  parts.unshift({
    node:'meridian',geo:deckGeometry(),pivot:new THREE.Vector3(),mat:[roof.mat,roof.mat],
    ready:Promise.all([roof.ready,wall.ready]),resolution:roof.resolution,
    facadeResolution:wall.resolution,reliefResolution:wall.relief,
    refine:()=>Promise.all([roof.refine(),wall.refine()])
  });
  return {geo:lods[0],lods,mat:[wall.mat,wall.mat],height:3.296,platform:0,smoke:[],extent:3.92,parts};
}
