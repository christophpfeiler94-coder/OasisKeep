// Rocks, ruins and reeds of Ultra Fidelity. They keep their meshes and places; their batches are lent a surface with the relief of
// scanned stone, stains and settled sand, and reeds a leaf that lets the sun through. Leaving Ultra hands the old surfaces back.
import * as T from 'three/webgpu';
import { attribute, vec2, vec3, vec4, float, mix, smoothstep, dot, normalize, normalView, normalWorldGeometry, positionWorld, positionGeometry, cameraPosition,
  materialColor, normalMap, dFdx, dFdy, length, max, sin, instanceIndex, varying, texture, uv } from 'three/tsl';
import { scan, lean, layerId } from './materials.js';
import { windWay, localLight, lamplight, daylight } from '../light-field.js';
import { rainAmount } from '../building-detail.js';
import { sap } from '../foliage.js';
import { lightDirection } from '../render-water.js';
import { finerStones } from '../stones.js';

export const STONES=/^(rock\d?|stray\d|cliff\d?|bank\d|orenode|vein\d|ruin\w+|arch)$/,REEDS=/^sedge\d$/;
export function stony(base,noise,{ore=false,wet=false,hewn=false}={}){
  const scanned=!!base.userData?.scanned;      // a photographed stone (stones.js) brings its own relief, stains and sand: it gets a finer grain, little more
  const mat=new T.MeshStandardNodeMaterial({map:base.map,color:base.color,side:base.side,alphaTest:base.alphaTest,vertexColors:base.vertexColors});
  const p=positionWorld,n=normalWorldGeometry,a=n.abs(),up=smoothstep(.62,.8,a.y),across=smoothstep(.45,.55,a.x);
  const at=mix(vec2(mix(p.x,p.z,across),p.y.negate()),p.xz,up),pixel=max(length(dFdx(at)),length(dFdy(at))),near=smoothstep(.004,.02,pixel).oneMinus();
  const q=at.mul(hewn?1.15:.62),s=scan(layerId.stone,q),wide=scan(layerId.stone,at.mul(.17).add(.37));
  const broad=noise(p.xz.mul(.021).add(p.y.mul(.03))),mid=noise(at.mul(.11));
  const own=base.colorNode||materialColor,c=(own.rgb||own).toVar();
  const tone=s.tone.mul(hewn?.13:.34).add(wide.tone.mul(hewn?.1:.24)).add(mid.r.sub(.5).mul(.16)).mul(ore?.45:scanned?.4:1).add(1).max(.3);
  // Bleached on top, browner and darker low down and in the hollows of the scan.
  const hue=mix(vec3(.93,.97,1.03),vec3(1.06,1,.92),broad.g),low=smoothstep(.34,.0,p.y).mul(scanned?.06:.2);
  let stone=c.mul(tone).mul(hue).mul(low.oneMinus()).mul(smoothstep(.0,-.7,s.tone).mul(hewn||scanned?.08:.22).oneMinus());
  // Sand lies on every ledge, deeper in the hollows, and is heaped against the foot on the side the wind comes from.
  const lee=dot(n.xz,windWay.negate()).mul(.5).add(.5),dry=rainAmount.mul(.6).oneMinus();
  const ledge=smoothstep(.74,.97,n.y.add(s.tone.mul(-.13)).add(mid.g.sub(.5).mul(.16))).mul(ore||scanned?.25:.72);
  const heap=mid.b.mul(.12).add(lee.mul(.17)).add(.03).sub(s.tone.mul(.04)).max(.02);
  const sand=wet?float(0):ledge.max(smoothstep(heap,heap.mul(.25),p.y).mul(.86)).mul(dry);
  stone=mix(stone,vec3(.60,.405,.225).mul(mid.a.mul(.18).add(.9)),sand);
  mat.colorNode=vec4(stone,base.colorNode?.a??1);
  mat.roughnessNode=(base.roughnessNode||float(.9)).add(s.rough.mul(.13)).add(sand.mul(.1)).sub(rainAmount.mul(.22)).clamp(.2,1);
  const from=base.normalNode||(base.normalMap?normalMap(texture(base.normalMap,uv()),vec2(base.normalScale?.x??1)):normalView);
  mat.normalNode=normalize(from.add(lean(q,s.xy).mul(hewn?.22:scanned?.55:.85).mul(near).mul(sand.mul(.75).oneMinus())));
  mat.aoNode=scanned?base.aoNode.mul(s.tone.mul(.2).add(1).min(1)):smoothstep(-.02,.3,p.y).mul(.35).add(.65).mul(s.tone.mul(.25).add(1).min(1));
  if(base.positionNode)mat.positionNode=base.positionNode;
  return mat;
}
export function reedy(base){
  const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide});
  const rise=smoothstep(.02,.62,positionGeometry.y),tint=attribute('color','vec3'),seed=varying(sin(float(instanceIndex).mul(12.99)).mul(43758.5).fract());
  // Seed heads are painted brown: they are told from the leaves by their colour and keep it.
  const leaf=smoothstep(-.02,.06,tint.g.sub(tint.r)),lum=dot(tint,vec3(.3,.59,.11));
  const green=mix(vec3(.30,.40,.19),mix(vec3(.80,.98,.44),vec3(1.05,1.0,.50),seed),rise),tip=smoothstep(.72,1.05,rise.add(seed.mul(.2))).mul(.55);
  const blade=mix(mix(vec3(lum),tint,.75).mul(green).mul(1.6),vec3(.52,.40,.19).mul(lum.mul(1.4).add(.45)),tip);
  const c=mix(tint.mul(rise.mul(.45).add(.55)),blade,leaf);
  mat.colorNode=c;mat.roughnessNode=mix(float(.85),float(.5),leaf);
  const V=normalize(cameraPosition.sub(positionWorld)),against=dot(V,lightDirection).negate().max(0);
  const shade=rise.mul(.65).add(.35),field=localLight(),place=varying(vec4(field.bounce,field.sky),'vPlace'),sky=place.w,bounce=place.xyz;
  mat.aoNode=sky.mul(shade);
  mat.emissiveNode=c.mul(vec3(1.1,1.03,.45)).mul(daylight).mul(sap).mul(against.pow(3).mul(.42).add(.05)).mul(leaf).mul(shade).add(varying(lamplight(),'vLamp').add(bounce).mul(c).mul(shade));
  mat.positionNode=base.positionNode;
  return mat;
}
export function ultraStones({props,terrain,loadTexture}){
  const plain=loadTexture?finerStones(loadTexture):()=>{};
  const worn=new Map(),made=new Map();
  function frame(){
    let fresh=0;
    for(const [name,I] of props()){
      let own=worn.get(I);
      if(!own){
        const kind=STONES.test(name)?'stone':REEDS.test(name)?'reed':null;
        if(!kind||fresh)continue;
        const old=I.mat;if(!old?.isMaterial||old.transparent)continue;
        let mat=made.get(old);
        if(!mat){mat=kind==='reed'?reedy(old):stony(old,terrain.noise,{ore:/^(vein|orenode)/.test(name),wet:/^bank/.test(name),hewn:/^(ruin|arch)/.test(name)});made.set(old,mat);fresh=1;}
        own={old,mat};worn.set(I,own);I.mat=mat;
      }
      for(const m of I.cells.values())if(m.material===own.old)m.material=own.mat;      // new cells come in the new surface
    }
  }
  return {frame,dispose(){
    for(const [I,{old,mat}] of worn){I.mat=old;for(const m of I.cells.values())if(m.material===mat)m.material=old;}
    plain();worn.clear();for(const m of made.values())m.dispose();made.clear();
  }};
}
