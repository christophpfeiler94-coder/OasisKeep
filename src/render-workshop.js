import * as T from 'three';
import { attribute, texture, uv, vec2, vec3, float, mix, normalMap, smoothstep, positionGeometry } from 'three/tsl';
import { rainAmount, groundWetness } from './building-detail.js';
import { lamplight,localLight,lanternPower } from './light-field.js';
import { snowTint,roofSnow } from './render-snow.js';
import { sampleFinish,paintSurface,surfaceCavity,surfaceResolution } from './render-surfaces.js';
import { glossySky } from './render-reflections.js';

const base=new T.DataTexture(new Uint8Array([30,82,124,255]),1,1);
base.colorSpace=T.SRGBColorSpace;base.needsUpdate=true;
const tiles=texture(base);
tiles.mergeable=false;
const cache=new Map(),jobs=new Map(),retry=new Map();
export const tileResolution=()=>tiles.value.image.width;
export function loadInlay(high=false){
  const n=high?4096:1024;
  if(tileResolution()>=n||performance.now()<(retry.get(n)||0))return;
  if(!jobs.has(n)){
    const path=new URL('../assets/materials/faience'+(high?'':'-small')+'.webp',import.meta.url);
    const task=new T.TextureLoader().loadAsync(path.href).then(t=>{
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
export function workshopMaterial({far=false,rival=false,decorated=false,outdoors=true,twoSided=false}={}){
  const key=[far,rival,decorated,outdoors,twoSided].join('/');
  if(cache.has(key))return cache.get(key);
  const m=far?new T.MeshLambertNodeMaterial():new T.MeshStandardNodeMaterial();
  m.side=twoSided?T.DoubleSide:T.FrontSide;
  const finish=attribute('_finish','vec4'),colour=attribute('_paint','vec3');
  const code=finish.x.mul(255).round(),team=code.greaterThanEqual(32);
  const layer=team.select(code.sub(32),code);
  const glaze=layer.equal(16);
  const open=finish.a;
  const pattern=decorated?glaze.select(tiles.rgb,vec3(1)):vec3(1);
  let paint=colour.mul(pattern);
  if(rival){
    const blue=smoothstep(.011,.096,paint.b.sub(paint.r)).mul(smoothstep(.003,.05,paint.b.sub(paint.g)));
    paint=team.select(mix(paint,paint.bgr.mul(vec3(1.23,.52,.71)),blue),paint);
  }
  const wet=outdoors?rainAmount.max(groundWetness.mul(smoothstep(0,.15,positionGeometry.y).oneMinus())):rainAmount;
  if(far){
    const cap=outdoors?roofSnow(float(.5),open):float(0);
    m.colorNode=snowTint(paint.mul(open.mul(.42).add(.58)).mul(wet.mul(.12).oneMinus()),cap,float(.5));
  }else{
    const swatch=sampleFinish(layer.min(15),uv());
    const strength=glaze.select(.11,1.14);
    const live=paintSurface(paint,swatch,strength).mul(open.mul(.37).add(.63)).mul(wet.mul(.14).oneMinus());
    const cap=outdoors?roofSnow(swatch.r,open):float(0);
    const {sky,bounce}=localLight();
    m.colorNode=snowTint(live,cap,swatch.r);
    m.normalNode=normalMap(vec3(swatch.gb,1),vec2(glaze.select(.12,.98)));
    m.roughnessNode=mix(mix(finish.y,swatch.a,glaze.select(.04,.31)).sub(wet.mul(.21)).clamp(.17,.98),.88,cap);
    m.metalnessNode=finish.z.mul(cap.oneMinus());
    m.aoNode=sky.mul(open).mul(surfaceCavity(swatch));
    m.envNode=glossySky();
    m.emissiveNode=bounce.mul(open).add(lamplight()).mul(live);
    if(decorated){
      // A screened window glows at night only between the carved bars.
      const window=glaze.and(uv().x.greaterThan(.25)).and(uv().x.lessThan(.5)).and(uv().y.lessThan(.25));
      const lit=window.select(smoothstep(.015,.1,pattern.r).oneMinus(),0).mul(lanternPower);
      m.emissiveNode=m.emissiveNode.add(vec3(.76,.25,.046).mul(lit));
    }
  }
  m.userData.workshop=true;
  m.userData.decorated=decorated;
  cache.set(key,m);return m;
}
export function workshopItem(name,kit,flags={}){
  const geo=kit[name+'0'],mid=kit[name+'1'],lo=kit[name+'2'];
  if(!geo||!lo)throw Error('Missing workshop mesh '+name);
  const mat=workshopMaterial(flags),distant=workshopMaterial({...flags,far:true});
  return {geo,mid,lo,mat,distant,resolution:surfaceResolution,art:flags.decorated?tileResolution:undefined};
}
