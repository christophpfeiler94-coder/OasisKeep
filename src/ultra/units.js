// Soldiers and townsfolk in Ultra Fidelity. Each kind gets the surface maps made from its own artwork (tools/ultra): relief,
// roughness and metal at the full size of its paint, and a small map of self-shadow, skin and leather. Weapons and armour
// pieces that carry their own finish keep it. The figures and their poses are the game's own, vertex for vertex;
// what stirs between them is in motion.js.
import * as T from 'three';
import { attribute, texture, uv, uniform, vec2, vec3, vec4, float, mix, clamp, normalMap, smoothstep, materialColor, varying, cross, fwidth,
  positionView, normalView, normalWorldGeometry, dot, length, dFdx, dFdy, max } from 'three/tsl';
import { armour, weave } from '../armour.js';
import { localLight, lamplight, daylight } from '../light-field.js';
import { rainAmount, outside, microNormal } from '../building-detail.js';
import { glossySky } from '../render-reflections.js';
import { living, weightSheet, restSheet, cornerOf } from './motion.js';
import { fetchAgain } from '../fetch-again.js';
import { standIn } from './pace.js';

export const UNIT_KINDS=new Set(['peasant','engineer','archer','crossbowman','spearman','swordsman','dervish','hakim','halberdier','immortal',
  'drummer','prospector','horsearcher','camelknight','warelephant','nanny','billy','boy','girl','dromedary','packcamel','hen','rooster','dove','eagle','sandworm']);
const SHARED={'horsearcher@rider':'horsearcher','camelknight@rider':'camelknight'};
export const PAINTED=new Set(['slave','slave@torch']);
export const surfaceKind=kind=>UNIT_KINDS.has(kind)?kind:SHARED[kind]||null;
const SPARE=40000;                                        // corners of what he may come to wear and carry (outfits.js)
const ALOFT=new Set(['dove','eagle']);                    // no sand clings to what never touches the ground
const bodyRelief=uniform(1.7);

export function unitSurface(base,surface,mask,aloft=false){
  const dressed=armour(base),rich=dressed!==base&&dressed.isMeshStandardNodeMaterial;
  const mat=new T.MeshStandardNodeMaterial({map:base.map,side:base.side});
  mat.color.copy(base.color);
  const paint=(base.colorNode?base.colorNode.rgb:materialColor.rgb).toVar();
  const s=surface?texture(surface,uv()):vec4(.5,.5,.86,0),k=mask?texture(mask,uv()):vec4(1,0,0,1);
  const metal=s.a,skin=k.g,hide=k.b,cloth=metal.oneMinus().mul(skin.oneMinus()).mul(hide.oneMinus());
  // The threads of the cloth and the grain of the hide, finer than the paint. They fade as they shrink below a pixel.
  const at=uv().mul(30),e=1/256,fine=smoothstep(.0016,.006,max(length(dFdx(uv())),length(dFdy(uv())))).oneMinus();
  const thread=v=>{const t=texture(weave(),v);return t.r.mul(cloth).add(t.a.mul(hide)).add(t.g.mul(metal).mul(.5));};
  const h=thread(at),grain=vec2(h.sub(thread(at.add(vec2(e*2,0)))),h.sub(thread(at.add(vec2(0,e*2))))).mul(fine).mul(.42);
  const xy=s.rg.sub(128/255).mul(2).mul(bodyRelief).add(grain);
  const bump=normalMap(vec3(xy.mul(.5).add(.5),1),vec2(1));
  // The paint is lifted for the flat shading of the game's own figures. Here the light does that work.
  const tone=mix(paint,vec3(dot(paint,vec3(.3,.59,.11))),metal.mul(.22)).mul(mix(float(1.04),float(1.55),metal));
  const ndv=normalView.dot(positionView.normalize().negate()).clamp(0,1);
  const fuzz=ndv.oneMinus().pow(3).mul(cloth).mul(.34);                                    // light caught in the nap at the edges
  const colour=tone.mul(h.sub(.5).mul(fine).mul(.3).add(1)).mul(fuzz.add(1));
  const {sky,bounce}=localLight();
  const shut=mix(float(1),k.r,.68);                                                          // the hollows of the figure itself
  const dusty=aloft?float(0):smoothstep(.0,.16,positionLocalHeight()).oneMinus().mul(outside.dust.mul(.5).add(.2));
  const sand=vec3(.50,.335,.19);
  const body=mix(colour,sand,dusty.mul(.62));
  // Blood under the skin: the shadow side of a face or an arm stays warm.
  const facing=outside.sun.dot(normalWorldGeometry);
  const warmth=smoothstep(-.35,.1,facing).mul(smoothstep(.1,.55,facing).oneMinus()).mul(skin).mul(daylight);
  const glow=bounce.mul(colour).add(lamplight().mul(colour.add(.08))).add(vec3(.16,.035,.016).mul(warmth).mul(paint));
  const rough=clamp(s.b.sub(rainAmount.mul(.2)).add(dusty.mul(.2)),.16,1);
  const shine=metal.mul(dusty.oneMinus()).mul(.92);
  if(rich){
    const own=attribute('_wcol','vec4').a.greaterThan(.5);
    mat.colorNode=vec4(own.select(dressed.colorNode.rgb,body),1);
    mat.normalNode=own.select(dressed.normalNode,bump);
    mat.roughnessNode=own.select(dressed.roughnessNode,rough);
    mat.metalnessNode=own.select(dressed.metalnessNode,shine);
    mat.aoNode=own.select(dressed.aoNode,sky.mul(shut));
    mat.emissiveNode=own.select(dressed.emissiveNode,glow.mul(shut));
  }else{
    mat.colorNode=vec4(body,1);mat.normalNode=bump;mat.roughnessNode=rough;mat.metalnessNode=shine;
    mat.aoNode=sky.mul(shut);mat.emissiveNode=glow.mul(shut);
  }
  mat.envNode=glossySky();
  return mat;
}
// The slave has painted corners and no artwork. His materials are told apart by the corner (tools/ultra/slave-skin.py) and the
// weave is laid on his resting figure, so that it stays on him while he moves.
export function cornerSurface(base,sheet,rest){
  const mat=new T.MeshStandardNodeMaterial({side:base.side});
  const k=varying(cornerOf(sheet)),at=varying(cornerOf(rest).xyz),paint=attribute('color','vec3').mul(uniform(base.color.clone())).toVar();
  const skin=k.g,metal=k.b,hard=k.a.mul(metal.oneMinus()),cloth=skin.max(metal).max(hard).oneMinus();
  const face=cross(dFdx(at),dFdy(at)).abs().toVar(),big=max(face.x,max(face.y,face.z));
  const flat=face.x.greaterThanEqual(big).select(at.zy,face.z.greaterThanEqual(big).select(at.xy,at.xz)).toVar();
  const near=smoothstep(.0002,.0011,length(fwidth(at))).oneMinus(),broad=smoothstep(.001,.005,length(fwidth(at))).oneMinus();
  // Homespun: coarse threads, slubs and creases. Wood and leather take the long grain, skin only a little mottling.
  const tight=texture(weave(),flat.mul(21)),wide=texture(weave(),flat.mul(vec2(5.3,2.1)).add(.37)),grain=texture(weave(),flat.mul(vec2(46,3)));
  const h=mix(mix(tight.r,tight.a.mul(.35).add(.32),skin),mix(grain.a,wide.g,metal),hard.add(metal)).sub(.5).toVar(),slub=wide.a.sub(.5);
  const lum=dot(paint,vec3(.3,.59,.11));
  const worn=mix(paint,vec3(lum),cloth.mul(.16).add(metal.mul(.7)));
  const ndv=normalView.dot(positionView.normalize().negate()).clamp(0,1),fuzz=ndv.oneMinus().pow(3).mul(cloth).mul(.34);
  const colour=worn.mul(h.mul(near).mul(cloth.mul(.55).add(hard.mul(.6)).add(.08)).add(slub.mul(broad).mul(cloth.mul(.3).add(.1))).add(1)).mul(fuzz.add(1)).mul(metal.mul(.7).add(.86));
  const {sky,bounce}=localLight(),shut=mix(float(1),k.r,.75);
  const dusty=smoothstep(.0,.16,positionLocalHeight()).oneMinus().mul(outside.dust.mul(.5).add(.2));
  const facing=outside.sun.dot(normalWorldGeometry);
  const warmth=smoothstep(-.35,.1,facing).mul(smoothstep(.1,.55,facing).oneMinus()).mul(skin).mul(daylight);
  mat.colorNode=vec4(mix(colour,vec3(.50,.335,.19),dusty.mul(.62)),1);
  mat.normalNode=microNormal(h.mul(near).mul(cloth.mul(.8).add(hard.mul(.7)).add(.12)).add(slub.mul(broad).mul(cloth).mul(1.6)),.0012);
  mat.roughnessNode=clamp(float(.92).sub(skin.mul(.4)).sub(hard.mul(.24)).sub(metal.mul(.5)).add(h.mul(.2)).sub(rainAmount.mul(.2)).add(dusty.mul(.2)),.16,1);
  mat.metalnessNode=metal.mul(dusty.mul(.5).oneMinus()).mul(.85);
  mat.aoNode=sky.mul(shut);
  mat.emissiveNode=bounce.mul(colour).add(lamplight().mul(colour.add(.08))).add(vec3(.16,.035,.016).mul(warmth).mul(paint)).mul(shut);
  mat.envNode=glossySky();
  return mat;
}
function positionLocalHeight(){return attribute('position','vec3').y;}

export function ultraUnits({scene,Inst,model,loadTexture,poses}){
  const maps=new Map(),sheets=new Map(),skins=new Map(),worns=new Map(),made=new Set(),asked=new Set();
  let closed=false,busy=0;const queue=[];
  const file=name=>new URL('../../assets/ultra/units/'+name,import.meta.url).href;
  // A sheet of four bytes a corner, with room for the longest pose. Without one the kind is drawn standing, as in High.
  const corners=async(kind,name)=>{
    try{
      const r=await fetchAgain(file(kind.replace('@','-')+name));if(!r.ok)return null;
      return weightSheet(new Uint8Array(await r.arrayBuffer()),Math.max(...Object.values(model(kind).frames).map(g=>g.attributes.position.count))+SPARE);
    }catch{return null;}
  };
  const artwork=async kind=>{
    const pair=await Promise.all([loadTexture(file(kind+'.ktx2')),loadTexture(file(kind+'-mask.ktx2'))]);
    for(const t of pair){t.colorSpace=T.NoColorSpace;t.anisotropy=8;t.needsUpdate=true;}
    return pair;
  };
  const painted=async kind=>{const s=await corners(kind,'-skin.bin');if(!s)throw Error('no materials for '+kind);return [s,restSheet(model(kind).frames.idle)];};
  const next=()=>{
    while(busy<2&&queue.length){
      const kind=queue.shift();busy++;
      Promise.all([(PAINTED.has(kind)?painted:artwork)(kind),corners(kind,'-motion.bin')]).then(([pair,move])=>{
        if(closed){for(const t of [...pair,move])t?.dispose();return;}
        maps.set(kind,pair);if(move)sheets.set(kind,move);
      },()=>maps.set(kind,null)).finally(()=>{busy--;next();});
    }
  };
  // The kind's own instance for this pose, or null while its maps are still on the way.
  function pick(look,frame,own,far){
    const kind=look.split('#')[0],from=PAINTED.has(kind)?kind:surfaceKind(kind);if(!from)return null;
    const pair=maps.get(from);
    if(pair===undefined){if(!asked.has(from)){asked.add(from);queue.push(from);next();}return null;}
    if(!pair)return null;
    let set=skins.get(kind);
    if(!set){
      const um=model(kind);if(!um?.mat)return null;
      skins.set(kind,set={um,mat:um.mat.map(m=>(PAINTED.has(kind)?cornerSurface:unitSurface)(m,...pair,ALOFT.has(kind))),near:new Map(),far:new Map()});
      const sheet=kind===from&&sheets.get(kind);if(sheet){const node=living(kind,sheet);for(const m of set.mat)m.positionNode=node;}
      set.mat.forEach((m,i)=>standIn(m,um.mat[i],!m.positionNode));
    }
    let worn=set;
    if(look!==kind&&!(worn=worns.get(look))){const um=model(look);if(!um?.frames)return null;worns.set(look,worn={um,near:new Map(),far:new Map()});}
    const store=far?worn.far:worn.near,geom=(far?worn.um.lo:worn.um.frames)?.[frame];if(!geom)return null;
    let two=store.get(frame);if(!two)store.set(frame,two=[null,null]);
    if(!two[own]){two[own]=new Inst(scene,geom,set.mat[own],16,{cast:true,receive:true});made.add(two[own]);}
    return two[own];
  }
  function drop(look){
    const worn=worns.get(look);if(!worn)return;worns.delete(look);
    for(const store of [worn.near,worn.far])for(const two of store.values())for(const I of two)if(I){made.delete(I);poses.drop(I);}
  }
  function dispose(){
    closed=true;
    for(const I of made){
      for(const b of I.transitions?.values()||[])if(b){poses.active.delete(b);scene.remove(b.mesh);b.mesh.geometry.dispose();b.mesh.dispose();b.mat.dispose();}
      scene.remove(I.mesh);I.mesh.dispose();
    }
    made.clear();
    for(const s of skins.values())for(const m of s.mat)m.dispose();
    for(const pair of maps.values())for(const t of pair||[])t.dispose();
    for(const t of sheets.values())t.dispose();
    skins.clear();worns.clear();maps.clear();sheets.clear();
  }
  return {pick,drop,each(cb){for(const I of made)cb(I);},dispose,get pending(){return busy+queue.length;},relief:bodyRelief};
}
