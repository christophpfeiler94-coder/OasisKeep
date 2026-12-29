import { loadAgain } from './fetch-again.js';
import * as T from 'three';
import { attribute, texture, uv, vec2, vec3, float, mix, normalMap, smoothstep, positionGeometry } from 'three/tsl';
import { rainAmount, groundWetness, outside } from './building-detail.js';
import { faced } from './crown-stone.js';
import { fortress, fortNormal, masonryParts } from './fort-stone.js';
import { lamplight,localLight,lanternPower } from './light-field.js';
import { snowTint,roofSnow } from './render-snow.js';
import { sampleFinish,paintSurface,surfaceCavity,surfaceResolution } from './render-surfaces.js';
import { propSurface,scansOn } from './scan-buildings.js';
import { weathered,cavity } from './scan-library.js';
import { glossySky } from './render-reflections.js';
import { inlayPixels,inlayId } from './surface-library.js';

const base=new T.DataTexture(new Uint8Array([30,82,124,255]),1,1);
base.colorSpace=T.SRGBColorSpace;base.needsUpdate=true;
const tiles=texture(base);
tiles.mergeable=false;
const initial=new T.DataTexture(new Uint8Array([128,128,0,105]),1,1);
initial.needsUpdate=true;
const relief=texture(initial);
relief.mergeable=false;
const cache=new Map(),jobs=new Map(),retry=new Map();
export const tileResolution=()=>tiles.value.image.width;
export const reliefResolution=()=>relief.value.image.width;
export const inlayNodes=()=>({tiles,relief});
function loadRelief(high){
  const n=high?2048:512;
  if(reliefResolution()>=n||performance.now()<(retry.get(n)||0))return;
  if(!jobs.has(n)){
    const url=new URL('../assets/materials/faience-surface'+(high?'':'-small')+'.webp',import.meta.url);
    const task=loadAgain(new T.ImageLoader(),url.href).then(el=>{
      if(reliefResolution()>=n)return;
      if(el.width!==n*4||el.height!==n)throw Error('Incorrect inlay relief dimensions');
      const canvas=document.createElement('canvas');
      canvas.width=el.width;canvas.height=n;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(el,0,0);
      const data=inlayPixels(el.width,n,ctx.getImageData(0,0,el.width,n).data);
      canvas.width=canvas.height=1;
      const map=new T.DataTexture(data,n,n);
      map.generateMipmaps=true;map.anisotropy=16;
      map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
      map.needsUpdate=true;
      const old=relief.value;
      relief.value=map;old.dispose();
    }).catch(error=>{
      jobs.delete(n);retry.set(n,performance.now()+30000);
      console.warn('Using the current inlay relief',error);
    });
    jobs.set(n,task);
  }
  return jobs.get(n);
}
export function loadInlay(high=false){
  return Promise.all([loadOrnament(high),loadRelief(high)]);
}
function loadOrnament(high){
  const n=high?4096:1024;
  if(tileResolution()>=n||performance.now()<(retry.get(n)||0))return;
  if(!jobs.has(n)){
    const path=new URL('../assets/materials/faience'+(high?'':'-small')+'.webp',import.meta.url);
    const task=loadAgain(new T.TextureLoader(),path.href).then(t=>{
      if(tileResolution()>=n){t.dispose();return;}
      if(t.image.width!==n||t.image.height!==n){t.dispose();throw Error('Incorrect inlay dimensions');}
      t.colorSpace=T.SRGBColorSpace;t.anisotropy=16;
      t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
      const previous=tiles.value;
      tiles.value=t;previous.dispose();
    }).catch(error=>{
      jobs.delete(n);retry.set(n,performance.now()+30000);
      console.warn('Using the current tile resolution',error);
    });
    jobs.set(n,task);
  }
  return jobs.get(n);
}
export function workshopMaterial({far=false,rival=false,decorated=false,outdoors=true,twoSided=false,masonry=false,scans=false,crowned=false}={}){
  scans&&=scansOn;
  const key=[far,rival,decorated,outdoors,twoSided,masonry,scans,crowned].join('/');
  if(cache.has(key))return cache.get(key);
  const m=far?new T.MeshLambertNodeMaterial():new T.MeshStandardNodeMaterial();
  m.side=twoSided?T.DoubleSide:T.FrontSide;
  const finish=attribute('_finish','vec4'),colour=attribute('_paint','vec3');
  const code=finish.x.mul(255).round(),team=code.greaterThanEqual(32);
  const layer=team.select(code.sub(32),code);
  const glaze=layer.equal(inlayId);
  const open=finish.a;
  const pattern=decorated?glaze.select(tiles.rgb,vec3(1)):vec3(1);
  let paint=colour.mul(pattern);
  if(rival){
    const blue=smoothstep(.011,.096,paint.b.sub(paint.r)).mul(smoothstep(.003,.05,paint.b.sub(paint.g)));
    paint=team.select(mix(paint,paint.bgr.mul(vec3(1.23,.52,.71)),blue),paint);
  }
  if(crowned)paint=faced(paint,float(layer.lessThan(3.5))); // limestone, sandstone, ashlar and adobe
  const wet=outdoors?rainAmount.max(groundWetness.mul(smoothstep(0,.15,positionGeometry.y).oneMinus())):rainAmount;
  if(far){
    const cap=outdoors?roofSnow(float(.5),open):float(0);
    m.colorNode=snowTint(paint.mul(open.mul(.42).add(.58)).mul(wet.mul(.12).oneMinus()),cap,float(.5));
  }else{
    const slice=layer.greaterThanEqual(inlayId).select(layer.sub(1),layer);
    const swatch=sampleFinish(slice,uv());
    const strength=glaze.select(.095,1.14);
    const live=paintSurface(paint,swatch,strength).mul(open.mul(.37).add(.63)).mul(wet.mul(.14).oneMinus());
    const cap=outdoors?roofSnow(swatch.r,open):float(0);
    const {sky,bounce}=localLight();
    m.colorNode=snowTint(live,cap,swatch.r);
    const xy=decorated?glaze.select(relief.rg,swatch.gb):swatch.gb;
    const rough=mix(finish.y,swatch.a,.31);
    const dry=decorated?glaze.select(mix(finish.y,relief.a,.72),rough):rough;
    const metal=decorated?glaze.select(finish.z.max(relief.b),finish.z):finish.z;
    m.normalNode=normalMap(vec3(xy,1),vec2(glaze.select(.81,.98)));
    m.roughnessNode=mix(dry.sub(wet.mul(.21)).clamp(.17,.98),.88,cap);
    m.metalnessNode=metal.mul(cap.oneMinus());
    m.aoNode=sky.mul(open).mul(surfaceCavity(swatch));
    m.envNode=glossySky();
    m.emissiveNode=bounce.mul(open).add(lamplight()).mul(live);
    if(decorated){
      // A screened window glows at night only between the carved bars.
      const window=glaze.and(uv().x.greaterThan(.25)).and(uv().x.lessThan(.5)).and(uv().y.lessThan(.25));
      const lit=window.select(smoothstep(.015,.1,pattern.r).oneMinus(),0).mul(lanternPower);
      m.emissiveNode=m.emissiveNode.add(vec3(.76,.25,.046).mul(lit));
    }
    if(scans){ // scanned wood, cloth and iron (src/scan-buildings.js); in a porter's arms nothing gathers sand
      const s=propSurface(slice,uv(),paint),w=outdoors?weathered(s,{...outside,open,swept:s.kept.mul(.6),metal:s.metal}):{...s,rgb:s.rgb,rough:s.rough};
      const shown=w.rgb.mul(open.mul(.37).add(.63));
      m.colorNode=mix(m.colorNode,snowTint(shown,cap,s.height),s.on);
      m.normalNode=mix(m.normalNode,normalMap(vec3(s.xy,1),vec2(1.1)),s.on);
      m.roughnessNode=mix(m.roughnessNode,mix(w.rough.sub(wet.mul(.2)).clamp(.2,.98),.88,cap),s.on);
      m.metalnessNode=mix(m.metalnessNode,w.metal.mul(cap.oneMinus()),s.on);
      m.aoNode=mix(m.aoNode,sky.mul(open).mul(cavity(s)),s.on);
      m.emissiveNode=mix(m.emissiveNode,bounce.mul(open).add(lamplight()).mul(shown),s.on);
    }
    if(masonry){ // the bridge: its stone is that of the walls
      const cut=float(layer.lessThan(1.5)),f=fortress(outside);
      m.colorNode=mix(m.colorNode,f.colour,cut);
      m.normalNode=mix(m.normalNode,fortNormal(f.snow.oneMinus()),cut);
      m.roughnessNode=mix(m.roughnessNode,f.rough,cut);
      m.aoNode=mix(m.aoNode,sky.mul(open).mul(f.cavity),cut);
      m.emissiveNode=mix(m.emissiveNode,bounce.mul(open).add(lamplight()).mul(f.colour),cut);
    }
  }
  m.userData.workshop=true;
  m.userData.decorated=decorated;
  cache.set(key,m);return m;
}
export function workshopItem(name,kit,flags={}){
  const geo=kit[name+'0'],mid=kit[name+'1'],lo=kit[name+'2'];
  if(!geo||!lo)throw Error('Missing workshop mesh '+name);
  if(flags.masonry)[geo,mid,lo].forEach(g=>g&&masonryParts(g));
  const mat=workshopMaterial(flags),distant=workshopMaterial({...flags,far:true});
  return {geo,mid,lo,mat,distant,resolution:surfaceResolution,art:flags.decorated?tileResolution:undefined,
    relief:flags.decorated?reliefResolution:undefined};
}
