// Age and weather on every building in Ultra Fidelity. Each building material of the game is wrapped once: its own paint, scans
// and finish stay underneath, and on top come blown sand at the foot and on ledges, washed streaks under the eaves, stone that
// differs from course to course, and a fine grain that catches a low sun. Scans of
// eroded rock, clay plaster and worn wood (materials.js) give the relief, the blotches and the ragged rims. New or changed building models are covered as well.
import * as T from 'three/webgpu';
import { attribute, vec2, vec3, vec4, float, mix, smoothstep, dot, abs, max, min, positionWorld, normalWorldGeometry, normalView,
  dFdx, dFdy, length, positionGeometry, materialColor, materialRoughness, normalize, sin } from 'three/tsl';
import { microNormal, outside } from '../building-detail.js';
import { settledSnow } from '../render-snow.js';
import { windWay } from '../light-field.js';
import { scan, lean, madeOf, layerId } from './materials.js';
import { finishedMaterial } from '../render-build.js';

export function weathered(base,noise,has){
  const mat=new T.MeshStandardNodeMaterial().copy(base);
  mat.userData={...base.userData};mat.shadowSide=base.shadowSide;
  const p=positionWorld,n=normalWorldGeometry,wall=smoothstep(.35,.8,n.y.abs()).oneMinus();
  const along=mix(p.x,p.z,smoothstep(.45,.55,n.x.abs())),face=vec2(along,p.y);
  const at=mix(p.xz,face,wall);
  const broad=noise(at.mul(vec2(.034,.05))),mid=noise(at.mul(.19)),grain=noise(at.mul(1.35));
  const pixel=max(length(dFdx(at)),length(dFdy(at))),near=smoothstep(.003,.016,pixel).oneMinus();
  // What this place is made of, its scan at about life size, and the same rock once more, wide enough to stain a whole wall.
  const made=madeOf(base,has),q=at.mul(vec2(1,-1)).mul(made.rate),s=scan(made.id,q),stain=scan(layerId.stone,at.mul(vec2(.13,-.19)).add(.31));
  const c=(base.colorNode?base.colorNode.rgb:materialColor.rgb).toVar(),l=dot(c,vec3(.3,.59,.11));
  // Cloth, glazed tile and paint keep their colour: only what is the colour of earth and stone weathers.
  const top=max(c.r,max(c.g,c.b)),low=min(c.r,min(c.g,c.b)),chroma=top.sub(low).div(top.max(.02));
  const blue=smoothstep(-.02,.06,c.b.sub(c.r));
  const cloth=has._sway?attribute('_sway','vec4').x.greaterThanEqual(0).select(1,0):float(0);
  const mineral=blue.oneMinus().mul(smoothstep(.95,.7,chroma)).mul(float(1).sub(cloth.mul(.8)));
  const tone=broad.r.sub(.5).mul(.2).add(mid.g.sub(.5).mul(.17)).add(grain.b.sub(.5).mul(.13).mul(near));
  const warm=mix(vec3(1.045,1,.93),vec3(.95,.985,1.035),smoothstep(.3,.7,broad.b.mul(.6).add(mid.r.mul(.4))));
  // Rain runs down from every edge and takes the dust with it: thin dark tails, longer where the wall is high.
  const run=noise(vec2(along.mul(.52),p.y.mul(.035))).r.mul(.62).add(noise(vec2(along.mul(1.7),p.y.mul(.06))).g.mul(.38));
  const streak=smoothstep(.54,.76,run).mul(wall).mul(smoothstep(.1,.7,p.y)).mul(mid.r.mul(.5).add(.5));
  // Sand: heaped against the foot, more on the windward side, thin on flat ledges.
  const windward=dot(n.xz,windWay.negate()).mul(.5).add(.5);
  const heap=mid.r.mul(.13).add(broad.g.mul(.12)).add(windward.mul(.11)).add(.015).add(s.tone.mul(.07)).add(stain.tone.mul(.10)).max(.01);
  const drift=smoothstep(heap,heap.mul(.18),p.y).mul(mix(float(.82),float(.2),smoothstep(.5,.9,n.y))).mul(blue.oneMinus());
  const film=smoothstep(.72,.97,n.y).mul(smoothstep(.38,.72,mid.b.mul(.55).add(broad.r.mul(.45)))).mul(.3);
  const splash=smoothstep(.62,.05,p.y).mul(wall).mul(mid.g.mul(.35).add(.12));
  const sand=vec3(.55,.375,.21).mul(grain.r.mul(.3).add(.82));
  let aged=c.mul(mix(vec3(1),warm,mineral.mul(.8))).mul(tone.mul(mineral.mul(.8).add(.2)).add(1)).mul(streak.mul(mineral.mul(.27).add(.06)).oneMinus())
    .mul(splash.mul(.32).oneMinus());
  // By the scan: hollows hold dirt and ridges are rubbed pale; whole stretches of wall are bleached or browned.
  const laid=made.strength.mul(mineral),bleach=stain.tone.mul(.34).mul(mineral.mul(made.wood.mul(.5).oneMinus()));
  aged=aged.mul(s.tone.mul(.5).mul(laid).add(1).max(.4));
  aged=aged.mul(mix(vec3(1),mix(vec3(.74,.64,.54),vec3(1.18,1.17,1.14),smoothstep(-.28,.28,bleach)),mineral.mul(.72)));
  if(has._shelter){                                             // under sills, in corners and between merlons the wind leaves the grime
    const kept=smoothstep(.72,.22,attribute('_shelter','float')).mul(stain.rough.mul(.9).add(.62)).clamp(0,1).mul(mineral);
    aged=aged.mul(mix(vec3(1),vec3(.70,.62,.55),kept.mul(.55)));
  }
  const veil=smoothstep(1.15,.05,p.y.add(stain.tone.mul(.5))).mul(wall).mul(.26).mul(windward.mul(.6).add(.5));
  const cover=drift.max(veil.mul(mineral)).max(film.mul(mineral.mul(.7).add(.3))).mul(settledSnow.oneMinus()).mul(outside.rain.mul(.6).oneMinus());
  mat.colorNode=vec4(mix(aged,sand,cover),1);
  const rough=base.roughnessNode||materialRoughness;
  mat.roughnessNode=mix(rough.add(grain.g.sub(.5).mul(.12).mul(mineral)).add(s.rough.mul(.22).mul(laid)).clamp(.12,1),float(.96),cover);
  if(base.metalnessNode)mat.metalnessNode=base.metalnessNode.mul(cover.oneMinus());
  const relief=grain.r.mul(.0013).add(mid.r.mul(.0026)).mul(near).mul(mineral);
  const firm=smoothstep(.012,.04,pixel).oneMinus().mul(laid).mul(cover.mul(.8).oneMinus());   // no relief thinner than the eye can hold still
  const bumped=microNormal(relief,1).sub(normalView).add(lean(q,s.xy).mul(.62).mul(firm));
  if(base.normalNode)mat.normalNode=normalize(base.normalNode.add(bumped));
  return mat;
}

// Siege engines and other moving woodwork: the same age, but fixed to the piece itself, so that nothing swims as it rolls.
export function seasoned(base,noise){
  const mat=new T.MeshStandardNodeMaterial().copy(base);mat.userData={...base.userData};
  const g=positionGeometry,n=normalWorldGeometry,at=vec2(g.x.add(g.z.mul(.73)),g.y.add(g.z.mul(.41)));
  const broad=noise(at.mul(.31)),grain=noise(at.mul(vec2(1.1,3.7)));
  const near=smoothstep(.003,.014,max(length(dFdx(at)),length(dFdy(at)))).oneMinus(),q=at.yx.mul(2.3),s=scan(layerId.wood,q);
  const c=(base.colorNode?base.colorNode.rgb:materialColor.rgb).toVar(),l=dot(c,vec3(.3,.59,.11));
  const emblem=smoothstep(-.02,.05,c.b.sub(c.r));
  const dusty=smoothstep(.5,.95,n.y).mul(broad.r.mul(.3).add(.04)).mul(emblem.oneMinus()).add(smoothstep(.42,.02,positionWorld.y).mul(.34)).mul(outside.rain.mul(.7).oneMinus()).min(.6);
  const tone=broad.g.sub(.5).mul(.34).add(grain.r.sub(.5).mul(.3).mul(near)).add(s.tone.mul(.27).mul(emblem.oneMinus()));
  mat.colorNode=vec4(mix(mix(c,vec3(l),.1).mul(tone.add(1)),vec3(.52,.37,.22),dusty),1);
  mat.roughnessNode=(base.roughnessNode||materialRoughness).add(grain.g.sub(.5).mul(.2)).add(s.rough.mul(.2)).add(dusty.mul(.3)).clamp(.15,1);
  if(base.metalnessNode)mat.metalnessNode=base.metalnessNode.mul(dusty.oneMinus());
  if(base.normalNode)mat.normalNode=normalize(base.normalNode.add(microNormal(grain.r.mul(.0016).mul(near),1).sub(normalView)).add(lean(q,s.xy).mul(.4).mul(near)));
  return mat;
}

export function ultraBuildings({terrain}){
  let beat=-1,made=false;
  const skins=new Map(),worn=new Set(),insts=new Set();
  function skin(m,geometry,moving=false){
    if(!m?.isMeshStandardNodeMaterial||m.userData.ultraOf||m.transparent)return m;
    let s=skins.get(m);
    if(!s){
      if(beat%4||made)return m;                                // one new surface every fourth frame: a city does not stand still when Ultra comes on
      made=true;
      s=moving?seasoned(m,uv=>terrain.noise(uv)):weathered(m,uv=>terrain.noise(uv),geometry.attributes);
      Object.defineProperty(s.userData,'ultraOf',{value:m});          // not listed, so a copy of the surface does not get a dead copy of it
      skins.set(m,s);
    }
    return s;
  }
  const dress=o=>{
    if(!o.isMesh||o.userData.solid||!(o.userData.building||Array.isArray(o.material)||o.material?.userData?.building||o.material?.isMeshStandardNodeMaterial))return;
    const old=o.material;
    if(Array.isArray(old)){
      if(old.every((m,i)=>skin(m,o.geometry)===m))return;
      o.material=old.map(m=>skin(m,o.geometry));
    }else{const s=skin(old,o.geometry);if(s===old)return;o.material=s;}
    worn.add(o);
  };
  const fresh=m=>Array.isArray(m)?m.some(x=>x?.isMeshStandardNodeMaterial&&!x.userData.ultraOf):m?.isMeshStandardNodeMaterial&&!m.userData.ultraOf;
  // A building that is still going up wears the masons' surface (render-build.js) and is dressed once it stands.
  function frame(records,walls,engines){
    beat++;made=false;
    for(const I of engines||[])if(fresh(I.mat)){I.mat=skin(I.mat,I.geom,true);I.mesh.material=I.mat;insts.add(I);}
    for(const rec of records.values())if(rec.mesh&&rec.real&&!(rec.b?.raisedAt!=null&&!rec.complete)&&fresh(rec.mesh.material))rec.mesh.traverse(dress);
    for(const part in walls||{})for(const I of walls[part])if(fresh(I.mat)){
      I.mat=skin(I.mat,I.geom);I.mesh.material=I.mat;insts.add(I);
    }
  }
  const back=m=>{const own=finishedMaterial(m);return own?.userData?.ultraOf||own;};
  function dispose(){
    for(const o of worn){o.material=Array.isArray(o.material)?o.material.map(back):back(o.material);if(o.userData.solid)o.userData.solid=back(o.userData.solid);}
    for(const I of insts){I.mat=back(I.mat);I.mesh.material=I.mat;}
    for(const s of skins.values())s.dispose();
    worn.clear();insts.clear();skins.clear();
  }
  return {frame,dispose,get count(){return skins.size;}};
}
