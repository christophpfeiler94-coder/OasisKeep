import * as T from 'three';
import { attribute, texture, int, uv, vec2, vec3, float, mix, uniform, normalMap, smoothstep } from 'three/tsl';
import { materialSheet } from './material-sheets.js';
import { stock,stockCount } from './joinery.js';
import { finishes,finishId,inlayId } from './surface-library.js';
import { sampleFinish,paintSurface,surfaceCavity } from './render-surfaces.js';
import { inlayNodes } from './render-workshop.js';
import { localLight,lamplight } from './light-field.js';
import { rainAmount,groundWetness } from './building-detail.js';
import { glossySky } from './render-reflections.js';
import { roofSnow,snowTint } from './render-snow.js';

function arrayMap(bytes,n,colour=false){
  const t=new T.DataArrayTexture(bytes,n,n,stockCount);
  if(colour)t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.anisotropy=16;t.needsUpdate=true;
  return t;
}
const preview=new Uint8Array(4*stockCount).fill(128);
const albedo=texture(arrayMap(preview,1,true));
const surface=texture(arrayMap(preview,1));
albedo.mergeable=surface.mergeable=false;
const available=uniform(0);
const jobs=new Map(),retry=new Map(),cache=new Map();
export const joineryResolution=()=>albedo.value.image.width;

async function decode(n,physical){
  const name='joinery'+(physical?'-surface':'')+(n===256?'-small':'')+'.webp';
  return materialSheet(new URL('../assets/materials/'+name,import.meta.url),
    n,stockCount,physical?2:4,physical);
}
// Swap colour and relief together. A delayed preview or one corrupt
// download must never replace a complete higher-resolution pair.
async function update(n){
  const paint=await decode(n,false);
  if(joineryResolution()>=n)return;
  const maps=await decode(n,true);
  if(joineryResolution()>=n)return;
  const base=arrayMap(paint,n,true),relief=arrayMap(maps,n);
  const old=albedo.value,prior=surface.value;
  albedo.value=base;surface.value=relief;available.value=1;
  old.dispose();prior.dispose();
}
export function loadJoinery(close=false){
  const n=close?1024:256;
  if(joineryResolution()>=n||(retry.get(n)||0)>performance.now())return;
  if(!jobs.has(n))jobs.set(n,update(n).catch(error=>{
    jobs.delete(n);retry.set(n,performance.now()+30000);
    console.warn('Using the current siege texture resolution',error);
  }));
  return jobs.get(n);
}

export function siegeMaterial(rival=false,far=false){
  const key=Number(rival)+Number(far)*2;
  if(cache.has(key))return cache.get(key);
  const m=far?new T.MeshLambertNodeMaterial():new T.MeshStandardNodeMaterial();
  const finish=attribute('_finish','vec4'),colour=attribute('_paint','vec3'),edge=attribute('_edge','vec4');
  const code=finish.x.mul(255).round(),team=code.greaterThanEqual(32);
  const type=team.select(code.sub(32),code);
  const is=f=>type.equal(finishId(f));
  const oak=is(finishes.oak),beam=is(finishes.timber),pine=beam.and(colour.r.greaterThan(.295));
  const cap=is(finishes.endgrain),leather=is(finishes.leather),hemp=is(finishes.rope);
  const metal=is(finishes.steel),brass=metal.and(colour.r.greaterThan(.395));
  const flag=type.equal(inlayId),wood=oak.or(beam).or(cap);
  const stockId=oak.select(stock.oak,pine.select(stock.pine,beam.select(stock.heart,
    cap.select(stock.end,leather.select(stock.hide,brass.select(stock.brass,
      metal.select(stock.iron,stock.hemp)))))));
  const mapped=wood.or(leather).or(hemp).or(metal).select(available,0);
  const photo=albedo.sample(uv()).depth(int(stockId)).rgb;
  const open=finish.a;
  const {tiles,relief}=inlayNodes();
  // Preserve the artist's individual board tones and the darker interior
  // of a skin. Reference values are the baseline linear paint channels.
  const reference=oak.select(.421,pine.select(.579,beam.select(.165,cap.select(.313,
    leather.select(.291,brass.select(.645,metal.select(.088,.666)))))));
  const tint=colour.r.div(reference).clamp(.33,1.56);
  let paint=flag.select(tiles.rgb.mul(colour),colour);
  if(rival){
    const blue=smoothstep(.011,.096,paint.b.sub(paint.r)).mul(smoothstep(.003,.05,paint.b.sub(paint.g)));
    paint=team.select(mix(paint,paint.bgr.mul(vec3(1.23,.52,.71)),blue),paint);
  }
  const wet=rainAmount.max(groundWetness.mul(open.oneMinus()).mul(.62));
  if(far){
    // One colour sample per part at long range, without specular maps.
    const diffuse=mix(paint,photo.mul(tint),mapped);
    const snow=roofSnow(float(.5),open);
    m.colorNode=snowTint(diffuse.mul(open.mul(.42).add(.58)).mul(wet.mul(.12).oneMinus()),snow,float(.5));
  }else{
    const pbr=surface.sample(uv()).depth(int(stockId));
    const swatch=sampleFinish(type.greaterThanEqual(inlayId).select(type.sub(1),type),uv());
    const ordinary=paintSurface(paint,swatch,flag.select(.12,1.08));
    const painted=mix(ordinary,photo.mul(tint),mapped);
    // Each face carries distances to its own four boundaries. Let the
    // roughness field break the edge highlight into discontinuous scuffs.
    const toEdge=edge.xy.min(edge.xy.oneMinus()).mul(edge.zw.mul(edge.zw)).mul(2);
    const distance=toEdge.x.min(toEdge.y);
    const noise=swatch.r.mul(.68).add(pbr.b.mul(.32));
    const width=noise.mul(.012).add(.0011);
    const border=smoothstep(0,width,distance).oneMinus();
    const rub=border.mul(smoothstep(.24,.74,noise)).mul(mapped);
    const exposed=metal.select(brass.select(vec3(.82,.478,.126),vec3(.497,.49,.468)),
      leather.select(vec3(.46,.196,.07),vec3(.64,.39,.2)));
    const scrub=mix(painted,exposed,rub.mul(metal.select(.79,.34)));
    const cavity=surfaceCavity(swatch);
    const dust=open.oneMinus().mul(smoothstep(.31,.77,noise)).mul(.38).mul(wet.oneMinus());
    const diffuse=mix(scrub,vec3(.288,.17,.082),dust).mul(open.mul(.46).add(.54)).mul(wet.mul(.172).oneMinus());
    const snow=roofSnow(noise,open);
    m.colorNode=snowTint(diffuse,snow,noise);
    const detail=pbr.rg.add(swatch.gb.sub(.5).mul(hemp.select(.24,.132)));
    const xy=mix(flag.select(relief.rg,swatch.gb),detail,mapped);
    m.normalNode=normalMap(vec3(xy,1),vec2(flag.select(.77,1.12)));
    const grain=mix(finish.y,swatch.a,.31);
    const basic=flag.select(mix(finish.y,relief.a,.72),grain);
    const dry=mix(basic,mix(pbr.b,finish.y,.225),mapped);
    const smooth=dry.sub(rub.mul(metal.select(.26,.102))).add(dust.mul(.33));
    m.roughnessNode=mix(smooth.sub(wet.mul(.203)).clamp(.168,.989),.89,snow);
    const burnished=pbr.a.max(rub.mul(metal.select(.92,0)));
    m.metalnessNode=mix(flag.select(finish.z.max(relief.b),finish.z),burnished,mapped)
      .mul(snow.oneMinus()).mul(dust.oneMinus());
    const {sky,bounce}=localLight();
    m.aoNode=sky.mul(open).mul(cavity);
    m.envNode=glossySky();
    m.emissiveNode=bounce.mul(open).add(lamplight()).mul(diffuse);
  }
  m.userData.workshop=true;
  m.userData.joinery=true;
  cache.set(key,m);return m;
}
