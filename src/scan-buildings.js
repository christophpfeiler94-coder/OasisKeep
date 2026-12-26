import * as T from 'three';
import { texture, attribute, uniformArray, int, float, vec2, vec3, mix, smoothstep, dot, positionGeometry } from 'three/tsl';
import { scanned, scannedBy, scannedRound, either, scanTone, scanId, weathered, cavity, scanPreview, scanDetail } from './scan-library.js';
import { civicNames } from './civic-names.js';
import { finishes } from './surface-library.js';

// Buildings that came with one painted sheet each. A guide sheet (tools/scans/guide.py) says which scanned material every spot is made
// of; the paint stays where it is ornament, and elsewhere lends the scan its joints, edges and carved lines, not its colour.
// soot and damp: x, y, z and reach in tiles, on the model as it stands: the mouth of an oven, the foot of a well.
export const SCANNED={
  well:{damp:[[-.03,.16,0,.42],[.34,.08,.1,.22]]},
  hovel:{soot:[[.59,.26,.44,.24]]},hovel2:{},hovel3:{},
  bakery:{soot:[[.72,.86,-.12,.36],[.62,1.62,-.52,.24],[.86,.34,-.52,.30]]},
};
// ?scans=off shows the paint as it was, for comparing the two.
export const scansOn=!(typeof location!=='undefined'&&new URLSearchParams(location.search).get('scans')==='off');
const guides=new Map();
// The homes are built of the shared civic layers and need no guide: CIVIC below says which scan takes the place of which layer.
export const civicScans=type=>scansOn&&/^hovel[23]?$/.test(type);
export async function loadGuide(type){
  if(!scansOn||!Object.hasOwn(SCANNED,type)||civicScans(type))return false;
  try{
    const [t]=await Promise.all([new T.TextureLoader().loadAsync(new URL('../assets/materials/guide-'+type+'.png',import.meta.url).href),scanPreview()]);
    t.flipY=false;t.colorSpace=T.NoColorSpace;t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;
    guides.set(type,t);scanDetail();
    return true;
  }catch(e){console.warn('Keeping the paint of '+type,e);return false;}
}
const near=(list=[])=>list.reduce((all,[x,y,z,r])=>all.max(smoothstep(r,r*.15,positionGeometry.sub(vec3(x,y,z)).length())),float(0));
const made=new WeakMap();
// { on: 1 where a scan covers the paint, paint, rgb, rough, metal, open, normal } of one building's sheet
export function guided(map,type,{outside,open,close}){
  if(made.has(map))return made.get(map);
  const mark=texture(guides.get(type)).level(0),code=mark.r.mul(255).round(),grain=code.div(64).floor(),layer=code.sub(grain.mul(64)),on=smoothstep(.4,.6,layer);
  const id=int(layer.sub(1).max(0)),x=grain.equal(1),z=grain.equal(2),dyed=grain.equal(3).select(1,0);
  const paint=texture(map).bias(float(-.44)).rgb,light=dot(paint,vec3(.3,.59,.11)),mean=mark.g.mul(mark.g).max(.004);
  const line=light.div(mean).clamp(.22,1.7),carve=line.pow(.72);
  const s=scanned(id,{lying:{side:x.or(z).select(1,0),top:x.select(1,0)}}),own=SCANNED[type];
  const height=s.height.mul(smoothstep(.2,.8,line).mul(.75).add(.25)),wood=layer.sub(1).sub(scanId.timber).abs().lessThan(.5).select(1,0).mul(dyed.oneMinus());
  // Dyed cloth, painted doors and emblems keep their colour, a little quieter, on the grain of the scan.
  const dye=mix(vec3(light),paint,.84).mul(s.rgb.div(scanTone(id)).clamp(.3,2).pow(.8));
  const w=weathered({...s,rgb:mix(s.rgb.mul(carve),dye,dyed),height},{...outside,open,wood,soot:near(own.soot),damp:near(own.damp),metal:s.metal});
  const out={on,paint,line,...w,height,normal:(k,base)=>s.normal(k,base),hollow:cavity({height})};
  made.set(map,out);return out;
}

// The dynasty landmarks have a colour for every kind of stone they were built of (tools/monuments.mjs) and no sheet. Each colour is
// handed its scan here, with a tone against the scan's own; round lays courses over a dome.
const LANDMARK={
  mausoleum:{
    // Round parts: 1 the great dome, 2 the four small ones, 3 the four corner columns.
    part:(x,y,z)=>y>2.87?1:y>.15&&Math.hypot(Math.abs(x)-1.504,Math.abs(z)-1.51)<.27?(y>2.62?2:3):0,
    round:k=>{
      const p=positionGeometry,great=k.lessThan(1.5),dome=k.lessThan(2.5),near=vec3(p.x.abs().sub(1.504),p.y.sub(2.63),p.z.abs().sub(1.51));
      return {at:great.select(p.sub(vec3(0,2.88,0)),near),radius:great.select(1.38,.235),height:great.select(1.13,.198),shaft:dome.select(0,1),around:great.select(24,4)};
    },
    of:{0xcc894e:['brick',.98],0x683824:['adobe',.80],0xffdeb1:['brick',1.34],0xa4572b:['brick',.78],0x9d542d:['brick',.70],0xcd8448:['brick',.92],0xb77639:['brick',.95],
      0x311d1c:['brick',.10],0x704027:['timber_dark',1.35],0xe3aa3e:['bronze',1.2]},
    rest:['brick',1.05],                                                     // the seven tones of its bricks, brought together
  },
};
export async function landmarkScans(type,lods){
  const plan=scansOn&&LANDMARK[type];if(!plan)return null;
  await scanPreview();scanDetail();
  const known=Object.entries(plan.of).map(([hex,to])=>({rgb:new T.Color(+hex),to}));
  for(const geo of lods){
    const {color,position}=geo.attributes,n=color.count,kind=new Float32Array(3*n);
    for(let i=0;i<n;i++){
      const r=color.getX(i),g=color.getY(i),b=color.getZ(i),hit=known.find(({rgb})=>Math.abs(rgb.r-r)+Math.abs(rgb.g-g)+Math.abs(rgb.b-b)<.013);
      const [name,tone]=hit?hit.to:plan.rest,own=hit?1:.74+(r*.3+g*.59+b*.11)*.62;   // no two bricks quite the same
      kind.set([scanId[name],tone*own,plan.part?.(position.getX(i),position.getY(i),position.getZ(i))||0],3*i);
    }
    geo.setAttribute('_scan',new T.BufferAttribute(kind,3));
  }
  return plan;
}
export function landmarkSurface(plan,{outside,open}){
  const kind=attribute('_scan','vec3'),id=int(kind.x.add(.5)),flat=scanned(id),s=plan.round?either(kind.z.greaterThan(.5).select(1,0),scannedRound(id,plan.round(kind.z)),flat):flat;
  // Brick from one kiln: the reds and yellows of the scan are drawn together.
  const light=vec3(.3,.59,.11),even=scanTone(id).mul(dot(s.rgb,light).div(dot(scanTone(id),light)));
  const w=weathered({...s,rgb:mix(s.rgb,even,.55).mul(kind.y)},{...outside,open,metal:s.metal});
  return {...w,height:s.height,hollow:cavity(s),normal:s.normal};
}

// The hand-built props (tools/market.mjs) lay their finishes by tile coordinates. Each finish of src/surface-library.js: its scan, that
// scan's repeats to one of the finish, and how far the colour given to the piece holds against the scan's own.
const FINISH={limestone:['sandstone',.75,.5],sandstone:['sandstone',.55,.4],ashlar:['ashlar',.9,.4],adobe:['adobe',.14,.9],timber:['timber',1.2,.35],oak:['timber',1.2,.35],
  reed:['thatch',.8,.4],linen:['linen',.8,.75],leather:['leather',.75,.6],cotton:['linen',.6,.85],steel:['iron',.1,.45]};
const props=uniformArray(Object.keys(finishes).map(k=>{const f=FINISH[k];return f?new T.Vector4(scanId[f[0]],f[1],f[2],1):new T.Vector4(0,1,1,0);}),'vec4');
export function propSurface(slice,q,paint){
  const row=props.element(int(slice)),id=int(row.x.add(.5)),s=scannedBy(id,q.mul(row.y).mul(vec2(1,-1))),light=vec3(.3,.59,.11),tone=scanTone(id);
  const grain=s.rgb.div(tone).clamp(.25,2.2),dull=mix(vec3(dot(paint,light)),paint,.86),rgb=mix(tone.mul(dot(paint,light).div(dot(tone,light)).clamp(.55,1.5)),dull,row.z).mul(grain);
  return {...s,rgb,on:row.w};
}

// Civic layers (src/civic-materials.js) and what stands in for them: the scan, its repeats to one of the layer, how far the layer's own
// colour holds (1 for dyed cloth), and 1 where the grain of the layer runs the other way. The rest keep their pictures: tile, carving,
// leaves, food, and earth and field stone, which are scans already.
const CIVIC={clay:['sandrock',1.0,.12],limewash:['limewash',1.1,0],lime_coat:['limewash',.92,0],limestone:['sandstone',.74,.3],sandstone_light:['ashlar',.8,0],yard_wall:['mudbrick',1.05,0],
  yard_cope:['sandstone',.7,.1],yard_floor:['paving',1,0],paving:['paving',1.2,.2],yard_beam:['timber',1.7,0],boards:['planks',.8,0,1],oldwood:['timber',1.5,0],cedar:['timber_dark',1.6,.5],
  thatch:['thatch',2.3,.3],terracotta:['terracotta',.33,0],burlap:['canvas',1.6,.1],sack_weave:['canvas',2.4,.1],stone_split:['sandrock',.45,0],awning:['linen',7,1],banner:['linen',3,1],
  kilim:['linen',3,1],leather:['leather',1.5,.2],iron:['iron',.3,0],iron_forged:['iron',.3,0]};
let swaps;
export function civicSurface(layer,uv,own,{outside,open,type}){
  swaps||=uniformArray(civicNames.map(n=>{const f=CIVIC[n];return f?new T.Vector4(scanId[f[0]]+1,f[1],f[2],f[3]||0):new T.Vector4(0,1,1,0);}),'vec4');
  const row=swaps.element(int(layer)),on=row.x.greaterThan(.5).select(1,0),id=int(row.x.sub(.5).max(0)),s=scannedBy(id,uv.mul(row.y),row.w),tone=scanTone(id),place=SCANNED[type]||{};
  const rgb=mix(s.rgb,own.rgb.mul(s.rgb.div(tone).clamp(.3,2)),row.z),wood=row.x.sub(1+scanId.timber).abs().lessThan(.5).select(1,0);
  return {on,...weathered({...s,rgb:mix(own.rgb,rgb,on),rough:mix(own.rough,s.rough,on),height:mix(float(.7),s.height,on),metal:mix(own.metal,s.metal,on)},
    {...outside,open,wood,soot:near(place.soot),damp:near(place.damp),metal:mix(own.metal,s.metal,on)}),height:mix(float(.7),s.height,on),xy:s.xy,hollow:mix(float(1),cavity(s),on)};
}
