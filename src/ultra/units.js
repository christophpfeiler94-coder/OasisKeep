// Soldiers and townsfolk in Ultra Fidelity. Each kind gets the surface maps made from its own artwork (tools/ultra): relief,
// roughness and metal at the full size of its paint, and a small map of self-shadow, skin and leather. Weapons and armour
// pieces that carry their own finish keep it. The figures and their poses are the game's own, vertex for vertex;
// what stirs between them is in motion.js.
import * as T from 'three';
import { attribute, texture, uv, uniform, vec2, vec3, vec4, float, mix, clamp, normalMap, smoothstep, materialColor,
  positionView, normalView, normalWorldGeometry, dot, length, dFdx, dFdy, max } from 'three/tsl';
import { armour, weave } from '../armour.js';
import { localLight, lamplight, daylight } from '../light-field.js';
import { rainAmount, outside } from '../building-detail.js';
import { glossySky } from '../render-reflections.js';
import { living, weightSheet } from './motion.js';
import { fetchAgain } from '../fetch-again.js';
import { standIn } from './pace.js';

export const UNIT_KINDS=new Set(['peasant','engineer','slave','archer','crossbowman','spearman','swordsman','dervish','hakim','halberdier','immortal',
  'drummer','prospector','horsearcher','camelknight','warelephant','nanny','billy','boy','girl','dromedary','packcamel','hen','rooster','dove','eagle','sandworm']);
const SHARED={'horsearcher@rider':'horsearcher','camelknight@rider':'camelknight','slave@torch':'slave'};
export const surfaceKind=kind=>UNIT_KINDS.has(kind)?kind:SHARED[kind]||null;
export const PAINT_8K=new Set(['horsearcher','camelknight','warelephant']);   // the largest figures: at the closest zoom 4096 px of paint run out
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
function positionLocalHeight(){return attribute('position','vec3').y;}

export function ultraUnits({scene,Inst,model,loadTexture,poses,repaint,renderer}){
  const maps=new Map(),sheets=new Map(),skins=new Map(),made=new Set(),asked=new Set();
  let closed=false,busy=0;const queue=[];
  const file=name=>new URL('../../assets/ultra/units/'+name,import.meta.url).href;
  // A sheet of four bytes a corner, with room for the longest pose. Without one the kind is drawn standing, as in High.
  const corners=async(kind,name)=>{
    try{
      const r=await fetchAgain(file(kind.replace('@','-')+name));if(!r.ok)return null;
      return weightSheet(new Uint8Array(await r.arrayBuffer()),Math.max(...Object.values(model(kind).frames).map(g=>g.attributes.position.count)));
    }catch{return null;}
  };
  const artwork=async kind=>{
    const pair=await Promise.all([loadTexture(file(kind+'.ktx2')),loadTexture(file(kind+'-mask.ktx2'))]);
    for(const t of pair){t.colorSpace=T.NoColorSpace;t.anisotropy=8;t.needsUpdate=true;}
    if(PAINT_8K.has(kind)&&repaint&&(renderer?.backend?.device?.limits?.maxTextureDimension2D||0)>=8192){
      const paint=await loadTexture(file('colour/'+kind+'.ktx2')).catch(()=>null);            // without it the figure keeps the paint of High
      if(paint){paint.colorSpace=T.SRGBColorSpace;paint.anisotropy=8;paint.needsUpdate=true;pair.push(paint);}
    }
    return pair;
  };
  const next=()=>{
    while(busy<2&&queue.length){
      const kind=queue.shift();busy++;
      Promise.all([artwork(kind),corners(kind,'-motion.bin')]).then(([pair,move])=>{
        if(closed){for(const t of [...pair,move])t?.dispose();return;}
        maps.set(kind,pair);if(move)sheets.set(kind,move);
      },()=>maps.set(kind,null)).finally(()=>{busy--;next();});
    }
  };
  // The kind's own instance for this pose, or null while its maps are still on the way.
  function pick(kind,frame,own,far){
    const from=surfaceKind(kind);if(!from)return null;
    const pair=maps.get(from);
    if(pair===undefined){if(!asked.has(from)){asked.add(from);queue.push(from);next();}return null;}
    if(!pair)return null;
    let set=skins.get(kind);
    if(!set){
      const um=model(kind);if(!um?.mat)return null;
      skins.set(kind,set={um,mat:um.mat.map(m=>unitSurface(pair[2]?repaint(m,pair[2]):m,pair[0],pair[1],ALOFT.has(kind))),near:new Map(),far:new Map()});
      const sheet=!kind.endsWith('@rider')&&sheets.get(from);if(sheet){const node=living(kind,sheet);for(const m of set.mat)m.positionNode=node;}
      set.mat.forEach((m,i)=>standIn(m,um.mat[i],!m.positionNode));
    }
    const store=far?set.far:set.near,geom=(far?set.um.lo:set.um.frames)?.[frame];if(!geom)return null;
    let two=store.get(frame);if(!two)store.set(frame,two=[null,null]);
    if(!two[own]){two[own]=new Inst(scene,geom,set.mat[own],16,{cast:true,receive:true});made.add(two[own]);}
    return two[own];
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
    skins.clear();maps.clear();sheets.clear();
  }
  return {pick,each(cb){for(const I of made)cb(I);},dispose,get pending(){return busy+queue.length;},relief:bodyRelief};
}
