// The surface of a figure: relief, roughness and metal from maps made of its own artwork (tools/ultra), woven cloth from scans
// (cloth.js), skin, hide, sand on the feet. Ultra Fidelity gives it to everybody (src/ultra/units.js), and so does High, with maps of
// half the size (tools/ultra/halve-units.mjs).
import * as T from 'three';
import { attribute, texture, uv, uniform, vec2, vec3, vec4, float, mix, clamp, normalMap, smoothstep, materialColor,
  positionView, normalView, normalWorldGeometry, dot, length, dFdx, dFdy, max, min, pow } from 'three/tsl';
import { armour, weave } from './armour.js';
import { localLight, lamplight, daylight } from './light-field.js';
import { rainAmount, outside } from './building-detail.js';
import { glossySky } from './render-reflections.js';
import { threads, loadCloth, WOOL, LINEN, TILE } from './cloth.js';

export const bodyRelief=uniform(1.7);
export const UNIT_KINDS=new Set(['peasant','engineer','slave','archer','crossbowman','spearman','swordsman','dervish','hakim','halberdier','immortal',
  'drummer','prospector','horsearcher','camelknight','warelephant','nanny','billy','boy','girl','dromedary','packcamel','hen','rooster','dove','eagle','sandworm']);
const SHARED={'horsearcher@rider':'horsearcher','camelknight@rider':'camelknight','slave@torch':'slave'};
export const surfaceKind=kind=>UNIT_KINDS.has(kind)?kind:SHARED[kind]||null;
// without clothes: their coat keeps its own grain
export const BEASTS=new Set(['nanny','billy','dromedary','packcamel','hen','rooster','dove','eagle','sandworm']);
export const ALOFT=new Set(['dove','eagle']);             // no sand clings to what never touches the ground
const METRES=2.82;                                       // of a unit of length, by a man of 1.75 m
// How many metres of cloth one width of the paint covers: the middle value over the body, without what he carries.
export function clothSpan(geo){
  const p=geo.attributes.position,t=geo.attributes.uv,w=geo.attributes._wcol,i=geo.index,n=i?i.count:p.count,all=[];
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let k=0,step=3*Math.max(1,Math.floor(n/3/1500));k+2<n;k+=step){
    const [x,y,z]=[k,k+1,k+2].map(q=>i?i.getX(q):q);if(w&&w.getW(x)>.5)continue;
    a.fromBufferAttribute(p,x);b.fromBufferAttribute(p,y).sub(a);c.fromBufferAttribute(p,z).sub(a);
    const u=t.getX(x),v=t.getY(x),flat=Math.abs((t.getX(y)-u)*(t.getY(z)-v)-(t.getY(y)-v)*(t.getX(z)-u));
    if(flat>1e-9)all.push(Math.sqrt(b.cross(c).length()/flat)*METRES);
  }
  return all.sort((x,y)=>x-y)[all.length>>1]||0;
}
// The livery of a rival. The game's own test (refreshNodes in render-assets.js) leaves blue-grey stains where the dye is dark or
// faded, so on cloth the change is gradual. metal: grey steel is not faded blue.
function rival(raw,metal){
  const s=pow(clamp(raw,0,1),vec3(1/2.2)).mul(255),r=s.r,g=s.g,b=s.b;
  const soft=smoothstep(2,16,b.sub(r)).mul(smoothstep(-8,2,b.sub(g))).mul(metal.oneMinus()),full=smoothstep(16,20,b.sub(r)).mul(smoothstep(6,10,b.sub(g)));
  return mix(raw,pow(vec3(min(255,b.mul(1.15)),g.mul(.55),r.mul(.6)).div(255),vec3(2.2)),max(soft,full));
}

// span: metres of cloth across the paint (clothSpan), 0 for a beast.
export function unitSurface(base,surface,mask,aloft=false,span=0){
  const dressed=armour(base),rich=dressed!==base&&dressed.isMeshStandardNodeMaterial;
  const mat=new T.MeshStandardNodeMaterial({map:base.map,side:base.side});
  mat.color.copy(base.color);
  const s=surface?texture(surface,uv()):vec4(.5,.5,.86,0),k=mask?texture(mask,uv()):vec4(1,0,0,1);
  mat.userData.swap=two=>{[s,k].forEach((n,i)=>{n.value=two[i];});};
  const metal=s.a,skin=k.g,hide=k.b,cloth=metal.oneMinus().mul(skin.oneMinus()).mul(hide.oneMinus());
  const raw=base.map?texture(base.map,uv()).rgb:vec3(1),given=base.colorNode?base.colorNode.rgb:materialColor.rgb;
  const paint=(span&&base.userData.team?rival(raw,metal).mul(vec3(base.color.r,base.color.g,base.color.b)):given).toVar();
  // The threads of the cloth and the grain of the hide, finer than the paint. They fade as they shrink below a pixel.
  const at=uv().mul(30),e=1/256,fine=smoothstep(.0016,.006,max(length(dFdx(uv())),length(dFdy(uv())))).oneMinus();
  const thread=v=>{const t=texture(weave(),v);return (span?float(.5):t.r).mul(cloth).add(t.a.mul(hide)).add(t.g.mul(metal).mul(.5));};
  const h=thread(at),grain=vec2(h.sub(thread(at.add(vec2(e*2,0)))),h.sub(thread(at.add(vec2(0,e*2))))).mul(fine).mul(.42);
  // Dyed cloth (blue in the paint, before a rival's red) is a wool twill, everything else plain linen.
  const dyed=smoothstep(.12,.3,raw.b.sub(raw.r).div(max(raw.b,.004))).mul(cloth).toVar();
  const woven=max(dyed,cloth.mul(smoothstep(.07,.17,dot(raw,vec3(.3,.59,.11)))));             // dark brown is boot, whatever the mask says
  const yarn=span?mix(threads(LINEN,uv().mul(span/TILE)),threads(WOOL,uv().mul(span/TILE)),dyed).toVar():vec4(.5);
  const xy=s.rg.sub(128/255).mul(2).mul(bodyRelief).mul(span?cloth.mul(.5).add(1):1).add(grain).add(yarn.rg.sub(.5).mul(woven).mul(1.35));
  const bump=normalMap(vec3(xy.mul(.5).add(.5),1),vec2(1));
  // The paint is lifted for the flat shading of the game's own figures. Here the light does that work.
  const tone=mix(paint,vec3(dot(paint,vec3(.3,.59,.11))),metal.mul(.22)).mul(mix(float(1.04),float(1.55),metal));
  const ndv=normalView.dot(positionView.normalize().negate()).clamp(0,1);
  const fuzz=ndv.oneMinus().pow(mix(float(3),float(2.2),dyed)).mul(cloth).mul(mix(float(.34),float(1.1),dyed));                                    // light caught in the nap at the edges
  const colour=tone.mul(h.sub(.5).mul(fine).mul(.3).add(1)).mul(yarn.a.sub(.5).mul(woven).mul(mix(float(.32),float(.5),dyed)).add(1)).mul(fuzz.add(1));
  const {sky,bounce}=localLight();
  const shut=mix(float(1),k.r,.68);                                                          // the hollows of the figure itself
  const dusty=aloft?float(0):smoothstep(.0,.16,positionLocalHeight()).oneMinus().mul(outside.dust.mul(.5).add(.2));
  const sand=vec3(.50,.335,.19);
  const body=mix(colour,sand,dusty.mul(.62));
  // Blood under the skin: the shadow side of a face or an arm stays warm.
  const facing=outside.sun.dot(normalWorldGeometry);
  const warmth=smoothstep(-.35,.1,facing).mul(smoothstep(.1,.55,facing).oneMinus()).mul(skin).mul(daylight);
  const glow=bounce.mul(colour).add(lamplight().mul(colour.add(.08))).add(vec3(.16,.035,.016).mul(warmth).mul(paint));
  const rough=clamp(s.b.add(yarn.b.sub(.5).mul(woven).mul(.3)).sub(rainAmount.mul(.2)).add(dusty.mul(.2)),.16,1);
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

// The figures in High: until their maps are here all of it counts as skin, without weave or shine.
const flat=(...c)=>{const t=new T.DataTexture(new Uint8Array(c),1,1);t.needsUpdate=true;return t;};
const suits=new Map();
export function dress(kind,um,load){
  const from=surfaceKind(kind);if(!from||!um.mat[0].map)return um.mat.map(armour);
  let suit=suits.get(from);
  if(!suit){
    suits.set(from,suit={maps:[flat(128,128,219,0),flat(255,255,0,255)],mats:new Map(),span:BEASTS.has(from)?0:clothSpan(um.frames.idle||Object.values(um.frames)[0])});
    const at=n=>new URL('../assets/'+n+'.ktx2',import.meta.url).href;if(suit.span)loadCloth();
    Promise.all([load(at('units/'+from)),load(at('ultra/units/'+from+'-mask'))]).then(two=>{
      two.forEach(t=>{t.colorSpace=T.NoColorSpace;t.anisotropy=8;t.needsUpdate=true;});
      for(const m of suit.mats.values())m.userData.swap(two);suit.maps=two;
    },e=>console.warn('No surface for',from,e));
  }
  return um.mat.map(base=>{let m=suit.mats.get(base);if(!m)suit.mats.set(base,m=unitSurface(base,...suit.maps,ALOFT.has(from),suit.span));return m;});
}
