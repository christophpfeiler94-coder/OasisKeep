import * as T from 'three';
import { attribute, texture, uv, uniform, varying, instanceIndex, float, vec2, vec3, vec4, mix, smoothstep, dot, cross, exp, sin, max, min, normalize,
  dFdx, dFdy, normalView, positionView, positionWorld, positionGeometry, normalGeometry, normalWorldGeometry, cameraPosition, output } from 'three/tsl';
import { materialSheet } from './material-sheets.js';
import { lamplight, localLight, lanternPower, daylight } from './light-field.js';
import { glossySky } from './render-reflections.js';
import { rainAmount, dustAmount } from './building-detail.js';
import { snowTint, roofSnow } from './render-snow.js';

// The street lanterns and the bazaar's hand lantern: hammered brass, forged iron, copper gone green, hand-blown glass, cedar and
// stone, modelled and painted by tools/lanterns/. Shape, sky access and the light each corner gets from the flame are in
// lanterns.bin; one sheet of colour and one of relief, metal and roughness serve both. Until they are here, or if a file is
// missing, the plain lamp of crafted.js stands in.
const SIZE=1024,at=name=>new URL('../assets/'+name,import.meta.url);
export async function readLanterns(bytes){
  const buffer=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n=new DataView(buffer).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n))),items={};
  let from=4+n;
  const take=(Type,count)=>{const a=new Type(buffer,from,count);from+=Math.ceil(a.byteLength/4)*4;return a;};
  for(const [name,[v,count]] of Object.entries(head)){
    const place=take(Int16Array,v*3),normal=take(Int8Array,v*3),coord=take(Uint16Array,v*2),make=take(Uint8Array,v*4),index=take(Uint16Array,count);
    for(const i of index)if(i>=v)throw Error('Invalid lantern file');
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(Float32Array.from(place,x=>x/32000),3));
    g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(normal,x=>x/127),3));
    g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(coord,x=>x/65535),2));
    g.setAttribute('_make',new T.BufferAttribute(make,4,true));               // open to the sky, lit by the flame, a pane (not a vent)
    g.setIndex(new T.BufferAttribute(index,1));g.computeBoundingBox();g.computeBoundingSphere();items[name]=g;
  }
  if(from!==buffer.byteLength)throw Error('Invalid lantern file');
  return items;
}
// One mesh of a metal and a glass part, for the batches that draw a prop as a whole.
export function joined(metal,glass){
  const g=new T.BufferGeometry(),n=metal.attributes.position.count,a=metal.index,b=glass.index;
  for(const k in metal.attributes){
    const p=metal.attributes[k],q=glass.attributes[k],data=new p.array.constructor(p.array.length+q.array.length);
    data.set(p.array);data.set(q.array,p.array.length);g.setAttribute(k,new T.BufferAttribute(data,p.itemSize,p.normalized));
  }
  const index=new Uint16Array(a.count+b.count);index.set(a.array);b.array.forEach((x,i)=>{index[a.count+i]=x+n;});
  g.setIndex(new T.BufferAttribute(index,1));g.addGroup(0,a.count,0);g.addGroup(a.count,b.count,1);
  g.computeBoundingBox();g.computeBoundingSphere();return g;
}

const blank=(rgba,srgb)=>{const t=new T.DataTexture(new Uint8Array(rgba),1,1);if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;};
const paint=texture(blank([120,96,62,255],true)),relief=texture(blank([128,128,0,180],false));
paint.mergeable=relief.mergeable=false;
// The renderer's own clock, so that flames hold still while the game is paused.
export const flameTime=uniform(0);
const sheet=()=>{const m=relief.sample(uv());return {colour:paint.sample(uv()).rgb,slope:m.xy.mul(2).sub(1),metal:m.z,rough:m.w};};
function grained({x,y},strength){
  const n=normalView,p=dFdx(positionView),q=dFdy(positionView),s=dFdx(uv()),t=dFdy(uv());
  const a=cross(q,n),b=cross(n,p),U=a.mul(s.x).add(b.mul(t.x)),V=a.mul(s.y).add(b.mul(t.y));
  const k=max(max(dot(U,U),dot(V,V)),1e-20).inverseSqrt();
  return normalize(U.mul(k).mul(x.mul(strength)).add(V.mul(k).mul(y.mul(strength))).add(n));
}
const flicker=()=>{
  const seed=varying(float(instanceIndex).mul(2.399)),t=flameTime;
  return {seed,beat:sin(t.mul(7.3).add(seed)).mul(.05).add(sin(t.mul(17.1).add(seed.mul(1.7))).mul(.035)).add(1),
    sway:sin(t.mul(3.1).add(seed)).mul(.6).add(sin(t.mul(8.7).add(seed.mul(2.3))).mul(.4))};
};
const FLAME=vec3(1,.40,.095);
function metalMaterial(far){
  const m=far?new T.MeshLambertNodeMaterial():new T.MeshStandardNodeMaterial(),{colour,slope,metal,rough}=sheet(),make=attribute('_make','vec4');
  const open=make.x,lit=make.y.mul(make.y),grain=dot(colour,vec3(.3,.55,.15));
  const skin=colour.mul(open.mul(.5).add(.5)).mul(rainAmount.mul(.16).oneMinus());
  const cap=roofSnow(grain,open);
  m.colorNode=snowTint(skin,cap,grain);
  // The flame inside lights its own lantern: cornice, straps, the head of the post and, faintly, the foot.
  const own=FLAME.mul(lit).mul(lanternPower).mul(flicker().beat).mul(1.9);
  if(far)m.emissiveNode=own.add(lamplight()).mul(colour);
  else{
    const {sky,bounce}=localLight();
    m.normalNode=grained(slope,1);
    m.metalnessNode=metal.mul(.42).mul(cap.oneMinus());
    m.roughnessNode=mix(rough.sub(rainAmount.mul(.2)).clamp(.16,.98),.9,cap);
    m.aoNode=sky.mul(open);m.envNode=glossySky();
    m.emissiveNode=bounce.mul(open).add(lamplight()).add(own).mul(colour);
  }
  // The lamplight that falls on the street starts in the flame. A hand's breadth from it, it would burn the brass white.
  m.outputNode=vec4(min(output.rgb,vec3(1.15,.68,.32)),output.a);
  return m;
}
// height: that of the flame in the lamp's own measure; near: how far the panes stand from it. From afar the painted bars would
// swallow the light that in truth spills round them, so the distant panes burn brighter.
function glassMaterial(height,near,far=0){
  const m=new T.MeshStandardNodeMaterial({transparent:true,depthWrite:false}),{colour,slope,metal,rough}=sheet(),pane=attribute('_make','vec4').z;
  const {beat,sway}=flicker(),power=lanternPower,brass=metal,bare=brass.oneMinus();
  // The lamp stands upright and turned about its axis only, so a pane's two normals tell by how much.
  const g=normalGeometry.xz,n=normalWorldGeometry.xz,c=dot(g,n),s=g.x.mul(n.y).sub(g.y.mul(n.x));
  const p=positionGeometry,o=vec2(p.x.mul(c).sub(p.z.mul(s)),p.x.mul(s).add(p.z.mul(c))),d=normalize(positionWorld.sub(cameraPosition));
  // Where the line of sight passes the wick, bent a little by the uneven glass.
  const run=dot(o,d.xz).negate().div(max(dot(d.xz,d.xz),.02)),past=o.add(d.xz.mul(run)).add(slope.x.mul(.010)),rise=p.y.add(d.y.mul(run)).sub(height).div(near).add(slope.y.mul(.16));
  const side=past.x.mul(d.z).sub(past.y.mul(d.x)).div(d.xz.length().max(.05)).div(near).add(sway.mul(.045).mul(rise.add(.22).max(0)));
  const tip=smoothstep(-.24,-.10,rise).mul(smoothstep(-.10,.40,rise).oneMinus());                    // a drop: round below, drawn out above
  const body=smoothstep(.35,1.0,tip.mul(.135).div(side.abs().max(.004)).min(1.6)).mul(smoothstep(.02,.10,tip));
  const off=side.mul(side).add(rise.mul(rise).mul(.62)),bloom=exp(off.mul(-9)),spread=exp(off.mul(-1.1));
  const through=colour.mul(colour.mul(.55).add(.45));
  const fire=vec3(4.2,3.1,1.65).mul(body).add(vec3(1.9,1.12,.36).mul(bloom).mul(colour.mul(.8).add(.2))).add(vec3(4.8,3.6,2.0).mul(spread.add(.12)).mul(through));
  const vent=vec3(1.9,.72,.16),{sky,bounce}=localLight();
  let shine=mix(vent,fire,pane).mul(far?bare.mul(1.6).add(.3):bare);
  if(far)shine=shine.add(vec3(1.6,1.0,.36).mul(far).mul(bare.mul(.65).add(.35)).mul(colour.mul(.75).add(.25)));
  shine=shine.mul(power).mul(beat);
  const dusty=dustAmount.mul(.10).add(rough.mul(.34)).clamp(0,.55);
  m.colorNode=mix(colour.mul(mix(.05,.5,pane)),colour,brass);
  m.normalNode=grained(slope,mix(.8,1,brass));
  m.roughnessNode=rough.clamp(.09,.95);
  m.metalnessNode=brass.mul(.42);
  m.envNode=glossySky();m.aoNode=sky;
  // Daylight comes through from the other side.
  const clear=through.mul(pane).mul(bare).mul(daylight).mul(sky).mul(.34);
  m.emissiveNode=clear.add(bounce).add(lamplight()).mul(colour).mul(brass.mul(.7).add(.3)).add(shine).add(FLAME.mul(power).mul(brass).mul(.10));
  // By day one looks through to the bars behind. At night the lit pane hides what is beyond.
  m.opacityNode=max(brass,mix(float(.93),mix(dusty.add(.46),.94,power),pane));
  m.outputNode=vec4(min(output.rgb,vec3(3.8,2.8,1.5)),output.a);
  return m;
}
let job=null;
// Resolves to {street,hand}, or to null when a file is missing; then the next call tries again.
export function loadLanterns(){
  return job||=(async()=>{
    const response=await fetch(at('models/lanterns.bin'));
    if(!response.ok)throw Error('Missing lanterns');
    const [items,colour,surface]=await Promise.all([response.arrayBuffer().then(readLanterns),
      materialSheet(at('materials/lantern.webp'),SIZE,1,1,false),materialSheet(at('materials/lantern-surface.webp'),SIZE,1,1)]);
    for(const [node,data,srgb] of [[paint,colour,true],[relief,surface,false]]){
      const t=new T.DataTexture(data,SIZE,SIZE),old=node.value;
      if(srgb)t.colorSpace=T.SRGBColorSpace;
      t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;
      node.value=t;old.dispose();
    }
    const level=(name,i)=>[items[name+'-metal'+i],items[name+'-glass'+i]],metal=metalMaterial(false),distant=metalMaterial(true);
    const hand=[0,1,2].map(i=>joined(...level('hand',i))),panes=glassMaterial(.064,.0455),glow=glassMaterial(.064,.0455,.3),mats=(...a)=>Object.assign(a,{userData:{workshop:true}});
    return {street:{metal:[0,1,2].map(i=>level('street',i)[0]),glass:[0,1,2].map(i=>level('street',i)[1]),mat:metal,distant,pane:glassMaterial(.6055,.0655),bright:glassMaterial(.6055,.0655,1)},
      hand:{geo:hand[0],mid:hand[1],lo:hand[2],mat:mats(metal,panes),distant:mats(distant,glow)}};
  })().catch(error=>{job=null;console.warn('Using the plain lanterns',error);return null;});
}
