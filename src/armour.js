import * as T from 'three';
import { attribute, texture, uv, vec2, vec3, vec4, float, mix, clamp, normalMap, smoothstep } from 'three/tsl';
import { microNormal, rainAmount, surfaceQuality } from './building-detail.js';
import { localLight, lamplight, flameTime } from './light-field.js';
import { sampleFinish,paintSurface,surfaceCavity } from './render-surfaces.js';
import { inlayNodes } from './render-workshop.js';
import { inlayId,finishes,finishId } from './surface-library.js';
import { glossySky } from './render-reflections.js';
import { gearTag, WATERED, EMBER } from './forge.js';
import { shovelId,shovelNodes } from './shovel.js';

// One tile carries linen, planished metal, brocade and hide in RGBA.
// Linear, periodic microrelief. Its mip chain fades to the average weave.
export function haberdashery(n=256) {
  const out=new Uint8Array(n*n*4),tau=Math.PI*2;
  const unit=x=>Math.round(Math.max(0,Math.min(1,x))*255);
  let seed=2174;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)-.5;
  for(let y=0;y<n;y++){
    const v=y*tau/n,thread=Math.cos(v*24),nap=rand();
    for(let x=0;x<n;x++){
      const u=x*tau/n,k=(y*n+x)*4;
      const warp=Math.cos(24*u+Math.sin(4*v)*.4),grain=rand();
      const broad=Math.sin(6*u+Math.cos(6*v+Math.sin(u))) * Math.cos(5*v-Math.sin(3*u));
      const cross=Math.sin(12*u)*Math.sin(12*v);
      const knot=Math.abs(Math.sin(u*2+v*2))+Math.abs(Math.sin(u*2-v*2));
      const braid=Math.exp(-((knot-1.11)**2)/.013);
      const leaf=Math.pow(Math.abs(Math.cos(u*2)*Math.cos(v*2)),6);
      out[k]=unit(.5+.18*(warp+thread)+grain*.41+.14*cross);
      out[k+1]=unit(.5+grain*.36+nap*.24+broad*.127+.078*Math.sin(v*54+Math.cos(4*u)));
      out[k+2]=unit(.34+.074*(warp+thread)+.37*braid+.48*leaf+grain*.24);
      out[k+3]=unit(.49+grain*.39+broad*.148+.057*Math.cos(21*v+Math.sin(16*u)));
    }
  }
  return out;
}
let trim;
function pattern(){
  if(!trim){
    trim=new T.DataTexture(haberdashery(),256,256,T.RGBAFormat);
    trim.wrapS=trim.wrapT=T.RepeatWrapping;
    trim.magFilter=T.LinearFilter;trim.minFilter=T.LinearMipmapLinearFilter;
    trim.anisotropy=4;trim.generateMipmaps=true;trim.needsUpdate=true;
  }
  return trim;
}
export const weave=pattern;
const detailed=new WeakMap();

// Close-up fighters and mounts share the world's irradiance, weather and
// practical lights. Keep the simpler original material for distant armies.
export function armour(base){
  if(!base.userData.weapon || !base.map)return base;
  if(detailed.has(base))return detailed.get(base);
  const mat=new T.MeshStandardNodeMaterial({map:base.map});
  const w=attribute('_wcol','vec4'), tag=w.a;
  const band=n=>smoothstep(.2,.82,tag.sub(n).abs()).oneMinus();
  // -3: metal painted in the unit's own atlas (the Immortal's scales, helmet and mail)
  const metal=band(3).max(band(-3)),silk=band(4),leather=band(5);
  const custom=smoothstep(1.25,1.84,tag);
  const tex=texture(pattern(),uv());
  const h=mix(mix(mix(tex.r,tex.g,metal),tex.b,silk),tex.a,leather);
  const incoming=base.colorNode.rgb;
  const hue=base.userData.team?mix(incoming,incoming.bgr.mul(vec3(1.22,.61,.7)),silk):incoming;
  const trimLight=smoothstep(.57,.84,h).mul(silk);
  const tone=mix(hue,vec3(.44,.232,.053),trimLight.mul(.82));
  const legacy=tone.mul(mix(float(1),h.sub(.5).mul(1.25).add(1),custom.mul(surfaceQuality)));
  const forged=tag.greaterThanEqual(gearTag);
  const code=tag.floor().sub(gearTag).max(0),team=code.greaterThanEqual(32);
  const id=team.select(code.sub(32),code);
  // Watered steel (arsenal.mjs) shows the grain of oak in its metal; ember is pitch that burns.
  const watered=id.equal(WATERED),ember=id.equal(EMBER);
  const slice=watered.or(ember).select(finishes.oak,id.greaterThanEqual(inlayId).select(id.sub(1),id));
  const glaze=id.equal(inlayId),mail=id.equal(finishId(finishes.mail)).or(id.equal(finishId(finishes.lamellar)));
  const metallic=id.equal(finishes.steel).or(watered);
  const swatch=sampleFinish(slice,uv());
  const {tiles,relief}=inlayNodes(),[iron,forging]=shovelNodes(),drawn=id.equal(shovelId); // drawn: the shovel, with a picture of its own
  let paint=drawn.select(iron.rgb,glaze.select(w.rgb.mul(tiles.rgb),paintSurface(w.rgb,swatch,watered.select(2.6,1.08))));
  if(base.userData.team){
    const mask=smoothstep(.011,.09,paint.b.sub(paint.r)).mul(smoothstep(.003,.05,paint.b.sub(paint.g)));
    paint=team.select(mix(paint,paint.bgr.mul(vec3(1.23,.52,.71)),mask),paint);
  }
  const diff=forged.select(paint.mul(1.08),legacy);
  const lum=incoming.dot(vec3(.21,.72,.07));
  const steel=band(1).mul(smoothstep(.12,.38,lum)).mul(smoothstep(.04,.26,incoming.r.sub(incoming.b).abs()).oneMinus());
  const hard=metal.max(steel);
  const {sky,bounce}=localLight();
  mat.colorNode=vec4(diff,1);
  const xy=drawn.select(forging.rg,glaze.select(relief.rg,swatch.gb));
  const normal=normalMap(vec3(xy,1),vec2(watered.select(.12,metallic.select(.56,.88))));
  mat.normalNode=forged.select(normal,microNormal(h.sub(.5).mul(custom),.00031));
  const metalness=drawn.select(forging.a,metallic.select(.83,mail.select(.61,glaze.select(relief.b.max(.32),0))));
  mat.metalnessNode=forged.select(metalness,hard.mul(.55).add(trimLight.mul(.23)));
  const finish=tag.fract().sub(.125).div(.75);
  const rough=drawn.select(forging.b,mix(finish,glaze.select(relief.a,swatch.a),metallic.select(.19,.32)));
  const fabric=float(.85).sub(hard.mul(.5)).sub(leather.mul(.23)).add(h.sub(.5).mul(.29).mul(custom));
  mat.roughnessNode=clamp(forged.select(rough,fabric).sub(rainAmount.mul(.18)),.17,.99);
  mat.aoNode=sky.mul(forged.and(drawn.not()).select(surfaceCavity(swatch),1));
  mat.envNode=glossySky();
  const flicker=flameTime.mul(17).add(uv().y.mul(9)).sin().mul(.2).add(flameTime.mul(29).sin().mul(.12)).add(1);
  mat.emissiveNode=bounce.mul(diff).add(lamplight().mul(diff.add(.08))).add(forged.and(ember).select(w.rgb.mul(flicker).mul(5),vec3(0)));
  detailed.set(base,mat);
  return mat;
}
