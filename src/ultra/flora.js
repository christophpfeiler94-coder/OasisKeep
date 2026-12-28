// Palms, acacias, scrub and cypresses in Ultra Fidelity. The batches of grove-batches.js keep every plant where it stands and pick
// its distance; here they are lent other meshes (flora-shape.js), leaves with colour, age and shade inside the crown, and a wind
// that moves trunk, frond and leaflet each in its own time. Leaving Ultra hands the old meshes and materials back.
import * as T from 'three';
import { attribute, texture, uv, vec2, vec3, vec4, float, mix, smoothstep, sin, cos, dot, fract, floor, mod, normalize, varying, normalMap, select, Fn,
  positionLocal, positionGeometry, positionWorld, cameraPosition, normalView, normalWorldGeometry, faceDirection, cameraViewMatrix, screenCoordinate, interleavedGradientNoise } from 'three/tsl';
import { pushBlades, sap, sealEdges } from '../foliage.js';
import { localLight, lamplight, windForce, windWay, daylight } from '../light-field.js';
import { rainAmount } from '../building-detail.js';
import { lightDirection } from '../render-water.js';
import { roofSnow, snowTint } from '../render-snow.js';
import { leafSheet, leafLevels, SHEET_W, SHEET_H } from './flora-leaf.js';
import { plantMesh, plantGeometry, loadParts, GROVE, isBush, PART } from './flora-shape.js';

const TREE_PACE=.4;                              // palms and other trees are heavy: a frond takes about 8 seconds to swing there and back

// deep: old leaves in the crown, fresh: new ones, dry: dead ones; bark: twigs; spare: how much sun comes through.
const LEAVES={
  palm:{deep:[.150,.205,.080],fresh:[.300,.370,.115],blue:[.170,.225,.128],dry:[.46,.31,.14],bark:[.42,.35,.15],spare:1},
  acacia:{deep:[.185,.215,.080],fresh:[.33,.35,.130],blue:[.225,.240,.130],dry:[.31,.225,.09],bark:[.19,.135,.09],spare:.85},
  scrub:{deep:[.150,.150,.088],fresh:[.262,.250,.135],blue:[.215,.212,.150],dry:[.37,.265,.14],bark:[.25,.175,.115],spare:.6},
};
const RISE={palm:1.7,acacia:1.1,cypress:2.3,scrub:.3};
const v3=a=>vec3(...a);

export function floraMaterial({kind,sheet,paint,relief,tick,noise,far=false,crop=false,seal=false}){
  const small=kind==='scrub',opts={side:T.DoubleSide,alphaToCoverage:true,metalness:0};
  // In Ultra no sealEdges() as in High: blending makes a graphics chip that draws in tiles shade every leaf behind another in full, 2 to 3 ms a
  // frame in an oasis. The finished picture is made opaque in render-post.js instead.
  const mat=new T.MeshStandardNodeMaterial(opts),pal=LEAVES[kind]||LEAVES.palm;
  if(seal)sealEdges(mat);
  const rig=attribute('_rig','vec4'),hue=attribute('_tint','vec4').mul(2),crown=attribute('_crown','vec4'),grove=attribute('_grove','vec4');
  const part=rig.x.mul(255),is=k=>smoothstep(.45,.4,part.sub(k).abs());
  // The second number of an instance carries the harvest and, above it, what sets this plant apart from its neighbours.
  const seed=varying(floor(grove.y.div(2)).div(63),'vPlant'),harvest=mod(grove.y,2);
  const old=crown.w,card=is(PART.card).mul(old.oneMinus()),bunch=is(PART.fruit).add(is(PART.stem));
  const oldCard=old.mul(is(PART.card).add(is(PART.spray)).add(is(PART.dry)));
  const chart=sheet.sample(uv()),bark=paint.sample(uv());
  const tone=hue.x.mul(mix(float(1),chart.r.mul(1.4),card)),leaf=hue.y.min(1).mul(mix(float(1),chart.g,card)).toVar();
  const open=crown.x,along=mix(crown.z,crown.z.mul(.6).add(chart.b.mul(.4)),card);
  // Age: the lowest fronds have died, on some plants a whole skirt of them; tips dry out first.
  const dead=smoothstep(seed.mul(small?.34:.15).add(.075),seed.mul(small?.3:.13).add(.005),crown.y);
  const scorched=smoothstep(.62,1.05,along.add(seed.mul(.22)).sub(crown.y.mul(.2))).mul(.42);
  const other=fract(seed.mul(7.31)),lush=smoothstep(small?.1:.35,1,crown.y.add(other.sub(.5).mul(.5)));
  const green=mix(mix(v3(pal.deep),v3(pal.blue),smoothstep(.35,.9,other)),v3(pal.fresh),lush);
  const blade=mix(green,v3(pal.dry),dead.max(scorched)).mul(tone).mul(along.mul(.34).add(.8)).mul(mix(vec3(1.06,1,.9),vec3(.95,1.01,1.06),fract(seed.mul(3.7))));
  const wood=v3(pal.bark).mul(tone).mul(mix(float(1),float(.72),dead));
  let own=mix(wood,blade,leaf);
  let base=mix(own,bark.rgb.mul(hue.rgb).mul(seed.mul(.22).add(.86)),old);
  if(crop){
    const sweet=mix(mix(vec3(.97,.52,.06),vec3(.83,.19,.03),smoothstep(.12,.52,hue.b)),vec3(.27,.06,.025),smoothstep(.55,.98,hue.b));
    base=mix(base,mix(vec3(.46,.6,.11),sweet,smoothstep(.35,1,harvest)).mul(bark.g.mul(1.83).add(.39)).mul(hue.r),is(PART.fruit));
  }
  const height=smoothstep(.002,RISE[kind]||1.7,positionGeometry.y);
  // Blown sand settles on scrub and at the foot of a trunk.
  const dusty=(small?smoothstep(.75,.1,height).mul(.34):smoothstep(.34,.0,positionWorld.y).mul(.55)).mul(rainAmount.mul(.7).oneMinus());
  base=mix(base,vec3(.50,.345,.19),dusty).mul(rainAmount.mul(.17).oneMinus());
  const snow=roofSnow(tone.mul(.8),height).mul(.77).mul(smoothstep(.4,.9,open));
  let alpha=mix(float(1),chart.a,card).mul(mix(float(1),bark.a,oldCard));
  if(crop)alpha=alpha.mul(mix(1,smoothstep(.07,.1,harvest),bunch));
  mat.colorNode=vec4(snowTint(base,snow,height),smoothstep(.1,.8,alpha));
  const fade=grove.x,grain=interleavedGradientNoise(screenCoordinate.xy);
  const standing=fade.equal(0).or(fade.greaterThan(0).select(grain.lessThan(fade),grain.greaterThanEqual(fade.negate())));
  // From afar leaflets are thinner than a pixel: their cover goes to the samples of the pixel instead of being cut hard.
  mat.maskNode=standing.and(alpha.greaterThan(.1));mat.maskShadowNode=standing.and(alpha.greaterThan(.34));
  // Leaves are lit as part of a rounded crown, whichever side of them is seen; bark keeps its own relief.
  const crownwards=normalize(normalView.mul(faceDirection)),leafy=leaf.mul(old.oneMinus()).max(kind==='cypress'?old:float(0));
  if(far||small)mat.normalNode=small?crownwards:normalize(mix(normalView,crownwards,leafy));
  else mat.normalNode=normalize(mix(normalMap(vec3(relief.sample(uv()).rg,1),vec2(1.3)),crownwards,leafy));
  const shade=open.mul(open).mul(.35).add(open.mul(.65)),field=localLight();
  // Leaves lie many deep, so what changes little across one of them is worked out at its corners.
  const place=varying(vec4(field.bounce,field.sky),'vPlace'),sky=place.w,bounce=place.xyz,lamps=varying(lamplight(),'vLamp');
  mat.aoNode=sky.mul(shade);
  mat.roughnessNode=mix(float(.9),mix(float(.56),float(.86),dead),leafy).sub(rainAmount.mul(.2)).add(snow.mul(.2)).clamp(.3,1);
  // Sun through the leaf: strongest at thin tips looking into the light, none deep inside the crown.
  const V=normalize(cameraPosition.sub(positionWorld)),L=lightDirection;
  const against=dot(V,L).negate().max(0),behind=dot(normalWorldGeometry,L).negate().add(.35).max(0);
  const glow=against.pow(3).mul(.62).add(behind.mul(.2)).add(.05).mul(pal.spare).mul(along.mul(.6).add(.4)).mul(shade.mul(shade)).mul(dead.mul(.45).oneMinus());
  const through=diffuse(base).mul(vec3(1.12,1.04,.42)).mul(daylight).mul(sap).mul(.95).mul(glow).mul(leafy).mul(snow.oneMinus()).mul(rainAmount.mul(.42).oneMinus());
  mat.emissiveNode=through.add(lamps.add(bounce).mul(base).mul(shade));

  mat.positionNode=Fn(()=>{
    const p=positionLocal.toVar(),g=positionGeometry,ripe=mod(grove.y,2);
    if(crop){
      const top=vec3(grove.z,p.y.mul(.91*(1.49-.041)).div(g.y.max(.01)),grove.w);
      p.assign(mix(p,top,bunch.mul(ripe.oneMinus().mul(.48))));
    }else if(!small)p.addAssign(vec3(grove.z,0,grove.w).mul(smoothstep(.35,1.31,g.y)));
    const time=small?tick:tick.mul(TREE_PACE);
    const way=vec3(windWay.x,0,windWay.y),over=vec3(windWay.y.negate(),0,windWay.x),spot=dot(p.xz,windWay);
    // A gust is a patch of moving air that crosses the grove; everything answers to it, each part at its own pace.
    const gust=noise(p.xz.mul(.021).sub(windWay.mul(time.mul(.045)))).level(0).r.sub(.5).mul(1.5).add(.55).max(.08).mul(windForce);
    const own=floor(grove.y.div(2)).mul(1.7),phase=rig.w.mul(6.2832).add(own),h=smoothstep(.02,RISE[kind]||1.7,g.y);
    const trunk=sin(time.mul(.83).add(own).sub(spot.mul(.5))).mul(.35).add(.65).mul(h.mul(h)).mul(small?.016:.046);
    const bob=sin(time.mul(1.9).add(phase).sub(spot.mul(1.3))).mul(.62).add(sin(time.mul(3.1).add(phase.mul(1.7))).mul(.3)),bow=rig.y.mul(rig.y);
    const shiver=sin(time.mul(7.3).add(phase.mul(3)).add(dot(g,vec3(19,13,23)))).mul(rig.z);
    const move=way.mul(trunk.add(bow.mul(bob.mul(.4).add(.6)).mul(small?.022:.05)))
      .add(over.mul(bow.mul(sin(time.mul(1.37).add(phase.mul(2.3)))).mul(small?.012:.034)))
      .add(vec3(0,bow.mul(bob).mul(small?.008:.036).add(shiver.mul(small?.004:.0075)),0)).add(over.mul(shiver.mul(small?.004:.0065)));
    p.addAssign(move.mul(gust).mul(smoothstep(0,.06,g.y)));
    if(small&&!far)p.addAssign(pushBlades(p,h.mul(g.y).mul(.45)));
    return p;
  })();
  return mat;
}
const diffuse=c=>c.max(0);

// seal: for High, whose finished picture is not made opaque afterwards.
export function ultraFlora({groves,terrain,seal=false},level='high'){
  const reach={medium:1,high:1.2,ultra:1.45}[level]||1.2;
  const made=[],worn=new Set(),skins={};let ready=null,gone=false,parts=null,sheet=null,mats={};
  loadParts().then(p=>{if(gone)return;parts=p;
    const levels=leafLevels(leafSheet()),map=new T.DataTexture(levels[0].data,SHEET_W,SHEET_H);
    map.mipmaps=levels;map.generateMipmaps=false;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=8;map.needsUpdate=true;
    sheet=texture(map);made.push(map);ready=true;
  }).catch(e=>console.warn('Keeping the plants of High Fidelity.',e));
  const kindOf=name=>isBush(name)?'scrub':name==='acacia'||name==='cypress'?name:'palm';
  // One kind of plant a frame, so that a grove does not stand still while Ultra comes on.
  function skin(name,sheets){
    let s=skins[name];
    if(!s){
      const geo=[0,1,2].map(i=>plantGeometry(plantMesh(name,i,parts[name+i]))),kind=kindOf(name);made.push(...geo);
      const of=(key,o)=>{if(!mats[key]){mats[key]=floraMaterial({kind,sheet,paint:sheets.paint,relief:sheets.relief,tick:terrain.time,noise:terrain.noise,seal,...o});made.push(mats[key]);}return mats[key];};
      s=skins[name]={geo,near:name==='datepalm'?of('crop',{crop:true}):of(kind,{}),far:of(kind+'far',{far:true}),finer:reach*(isBush(name)?1.08:1)};
    }
    return s;
  }
  function frame(){
    if(!ready)return;
    for(const g of groves()){
      const m=g.model;if(g.skin||!m.sheets||!GROVE.includes(m.name))continue;
      g.dress(skin(m.name,m.sheets));worn.add(g);break;
    }
  }
  return {frame,get count(){return worn.size;},
    dispose(){gone=true;for(const g of worn)g.dress(null);worn.clear();for(const x of made)x.dispose();}};
}
