import * as T from 'three';
import { texture, attribute, int, float, vec2, vec3, mix, smoothstep, dot, positionGeometry } from 'three/tsl';
import { scanNames, scanned, scannedBy, scannedRound, either, scanTone, scanId, weathered, cavity, scanPreview, scanDetail } from './scan-library.js';
import { civicNames } from './civic-names.js';
import { finishes } from './surface-library.js';
import { loadAgain } from './fetch-again.js';
import { fixedTable } from './fixed-table.js';
import { gilding } from './gilding.js';

// Buildings that came with one painted sheet each. A guide sheet (tools/scans/guide.py) says which scanned material every spot is made
// of; the paint stays where it is ornament, and elsewhere lends the scan its joints, edges and carved lines, not its colour.
// lend: how much of its hue the paint gives, so that each building keeps its own warmth.
// soot and damp: x, y, z and reach in tiles, on the model as it stands: the mouth of an oven, the foot of a well.
export const SCANNED={
  well:{lend:0,damp:[[-.03,.16,0,.42],[.34,.08,.1,.22]]},
  hovel:{soot:[[.59,.26,.44,.24]]},hovel2:{},hovel3:{},
  bathhouse:{},chapel:{},dungeon:{},fishinghut:{},market:{},mercpost:{},mill:{},stables:{},teafarm:{},wheatfarm:{},
  bakery:{lend:0,soot:[[.72,.86,-.12,.36],[.62,1.62,-.52,.24],[.86,.34,-.52,.30]]},
};
// ?scans=off shows the paint as it was, for comparing the two.
export const scansOn=!(typeof location!=='undefined'&&new URLSearchParams(location.search).get('scans')==='off');
const guides=new Map();
// These are built of the shared civic layers and need no guide: CIVIC below says which scan takes the place of which layer.
const TILED=new Set('hovel hovel2 hovel3 keep armoury barracks blacksmith camelyard cathedral chaikhana datefarm excavator fletcher garden goatfarm granary ironmine marblequarry quarry siegeworks spearmaker stockpile tannery university woodcutter'.split(' '));
export const civicScans=type=>scansOn&&TILED.has(type);
export async function loadGuide(type){
  if(!scansOn||!Object.hasOwn(SCANNED,type)||civicScans(type))return false;
  try{
    const [t]=await Promise.all([loadAgain(new T.TextureLoader(),new URL('../assets/materials/guide-'+type+'.png',import.meta.url).href),scanPreview()]);
    t.flipY=false;t.colorSpace=T.NoColorSpace;t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;
    guides.set(type,t);scanDetail();
    return true;
  }catch(e){console.warn('Keeping the paint of '+type,e);return false;}
}
const near=(list=[])=>list.reduce((all,[x,y,z,r])=>all.max(smoothstep(r,r*.15,positionGeometry.sub(vec3(x,y,z)).length())),float(0));
const made=new WeakMap();
// A rival's blue cloth and paint is red (as in refreshNodes of src/render-assets.js). It is turned before dust and snow lie on it, which
// would hide what was blue, and before snow, which is a little blue itself. faded: 1 where a duller blue counts too.
export function livery(rgb,faded=float(0)){
  const s=rgb.clamp(0,1).pow(1/2.2),blue=s.b.greaterThan(s.r.add(mix(float(.07),float(.016),faded))).and(s.b.greaterThan(s.g.add(mix(float(.031),float(.012),faded))));
  return blue.select(vec3(s.b.mul(1.15).min(1),s.g.mul(.55),s.r.mul(.6)).pow(2.2),rgb);
}
const WALLS=fixedTable(scanNames.map(n=>+/^(ashlar|masonry|limestone|sandstone|sandrock|mudbrick|adobe|adobe_worn|limewash|brick|paving)$/.test(n)),'float');
// { on: 1 where a scan covers the paint, paint, rgb, rough, metal, open, normal } of one building's sheet
export function guided(map,type,{outside,open,close},team=false){
  const known=made.get(map)||{};if(known[team])return known[team];
  const mark=texture(guides.get(type)).level(0),code=mark.r.mul(255).round(),grain=code.div(64).floor(),layer=code.sub(grain.mul(64)),on=smoothstep(.4,.6,layer);
  const id=int(layer.sub(1).max(0)),x=grain.equal(1),z=grain.equal(2),dyed=grain.equal(3).select(1,0);
  const bare=texture(map).bias(float(-.44)).rgb,paint=team?livery(bare,dyed):bare,light=dot(bare,vec3(.3,.59,.11)),mean=mark.g.mul(mark.g).max(.004);
  const line=light.div(mean).clamp(.22,1.7),carve=line.pow(.72);
  const s=scanned(id,{lying:{side:x.or(z).select(1,0),top:x.select(1,0)}}),own=SCANNED[type];
  const height=s.height.mul(smoothstep(.2,.8,line).mul(.75).add(.25)),wood=layer.sub(1).sub(scanId.timber).abs().lessThan(.5).select(1,0).mul(dyed.oneMinus());
  // Dyed cloth, painted doors and emblems keep their colour, a little quieter, on the grain of the scan.
  const dye=mix(vec3(light),paint,.84).mul(s.rgb.div(scanTone(id)).clamp(.3,2).pow(.8));
  const metal=s.metal.mul(dyed.mul(.6).oneMinus()),w=weathered({...s,metal,rgb:mix(mix(s.rgb,paint.mul(dot(s.rgb,vec3(.3,.59,.11)).div(light.max(.02))),float(own.lend??.35)).mul(carve),dye,dyed),height},{...outside,open,wood,swept:dyed.mul(.6),soot:near(own.soot),damp:near(own.damp),metal});
  const wall=on.mul(WALLS.element(id)).mul(dyed.oneMinus());                     // stone, brick and plaster, for a building that is faced anew (crown-stone.js)
  const out={on,wall,paint,line,...w,height,normal:(k,base)=>s.normal(k,base),hollow:cavity({height})};
  known[team]=out;made.set(map,known);return out;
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
  sultanhan:{
    of:{0xcc894e:['adobe',.95],0xffdeb1:['sandstone',1.14],0xe5b686:['sandstone',.92],0xc3a17e:['sandstone',.9],0xe4c297:['sandstone',1.05],0xbb9572:['sandrock',.92],0xcbaa7d:['sandstone',.96],0xab825b:['sandstone',.8],0x683824:['timber_dark',1.5],
      0x311d1c:['adobe',.12],0x704027:['timber_dark',1.5],0x86553b:['timber',.7],0x986039:['sandstone',.7],0xad532b:['terracotta',1],0xce8144:['terracotta',1.25],0xe3aa3e:['bronze',1.3],0x806344:['timber',.9],0xf9d6a1:['linen',.95]},
    rest:['sandstone',1.02],
  },
  ulughbeg:{
    of:{0xffdeb1:['sandstone',1.16],0xe5b686:['sandstone',.94],0xcc894e:['brick',.96],0x683824:['timber_dark',1.5],0x311d1c:['brick',.10],0x98603f:['paving',.8],0x965130:['brick',.72],0x835131:['timber',.8],0xad7340:['timber',1],0xda9030:['bronze',1.3],
      0xe3aa3e:['bronze',1.3],0x704027:['timber_dark',1.5],0xffedc4:['sandstone',1.2],0x806344:['timber',.9]},
    rest:['brick',1.05],
  },
};
export async function landmarkScans(type,lods){
  const plan=scansOn&&LANDMARK[type];if(!plan)return null;
  await scanPreview();scanDetail();
  // Glaze, paint and dyed cloth: blue, green and madder red keep their colour on a faint grain.
  const dyed=(r,g,b)=>b>r||g>r||r>6*g;
  const known=Object.entries(plan.of).map(([hex,to])=>({rgb:new T.Color(+hex),to}));
  for(const geo of lods){
    const {color,position}=geo.attributes,n=color.count,kind=new Float32Array(4*n);
    for(let i=0;i<n;i++){
      const r=color.getX(i),g=color.getY(i),b=color.getZ(i),hit=known.find(({rgb})=>Math.abs(rgb.r-r)+Math.abs(rgb.g-g)+Math.abs(rgb.b-b)<.013);
      const [name,tone]=hit?hit.to:plan.rest,own=hit?1:.74+(r*.3+g*.59+b*.11)*.62;   // no two bricks quite the same
      kind.set([scanId[name],tone*own,plan.part?.(position.getX(i),position.getY(i),position.getZ(i))||0,hit?0:+dyed(r,g,b)],4*i);
    }
    geo.setAttribute('_scan',new T.BufferAttribute(kind,4));
  }
  return plan;
}
export function landmarkSurface(plan,{outside,open}){
  const kind=attribute('_scan','vec4'),id=int(kind.x.add(.5)),flat=scanned(id),s=plan.round?either(kind.z.greaterThan(.5).select(1,0),scannedRound(id,plan.round(kind.z)),flat):flat;
  // Brick from one kiln: the reds and yellows of the scan are drawn together.
  const light=vec3(.3,.59,.11),even=scanTone(id).mul(dot(s.rgb,light).div(dot(scanTone(id),light)));
  const own=attribute('color','vec3').mul(s.rgb.div(scanTone(id)).clamp(.5,1.6).pow(.4)).mul(.72);
  const w=weathered({...s,rgb:mix(mix(s.rgb,even,.55).mul(kind.y),own,kind.w),rough:mix(s.rough,float(.42),kind.w)},{...outside,open,swept:kind.w.mul(.7),metal:s.metal});
  return {...w,height:s.height,hollow:cavity(s),normal:s.normal};
}

// The observatory's walls share one painted sheet of four by four fields (assets/materials/arcade.webp). Three fields of stone and brick are
// laid with scans, keeping the drawn joints; the wood of doors and lattices takes the grain and keeps its colours; the tile is the paint.
export function arcadeSurface(paint,at,air){
  const f=at.mul(4),row=f.y.lessThan(1),ashlar=row.and(f.x.lessThan(1)),brick=row.and(f.x.greaterThanEqual(1)).and(f.x.lessThan(2)),plain=row.and(f.x.greaterThanEqual(2)).and(f.x.lessThan(3));
  const board=f.x.lessThan(1).and(f.y.greaterThanEqual(3)).or(f.x.lessThan(1.5).and(f.y.greaterThanEqual(1)).and(f.y.lessThan(3)));
  const id=board.select(int(scanId.timber),brick.select(int(scanId.adobe),int(scanId.sandstone))),on=ashlar.or(brick).or(plain).or(board).select(1,0);
  const s=scanned(id),light=dot(paint,vec3(.3,.59,.11)),line=light.div(ashlar.select(.465,brick.select(.336,.654))).clamp(.2,1.5);
  const stone=mix(s.rgb,paint.mul(dot(s.rgb,vec3(.3,.59,.11)).div(light.max(.02))),.35).mul(line.pow(.85)),wood=paint.mul(s.rgb.div(scanTone(id)).clamp(.35,1.8).pow(.8));
  const w=weathered({...s,rgb:mix(paint,board.select(wood,stone),on),height:mix(float(.7),s.height,on),metal:float(0)},{...air,swept:mix(float(.8),board.select(.6,0),on)});
  return {...w,on,hollow:mix(float(1),cavity(s),on),normal:s.normal};
}

// The hand-built props (tools/market.mjs) lay their finishes by tile coordinates. Each finish of src/surface-library.js: its scan, that
// scan's repeats to one of the finish, and how far the colour given to the piece holds against the scan's own.
const FINISH={limestone:['sandstone',.75,.5],sandstone:['sandstone',.55,.4],ashlar:['ashlar',.9,.4],adobe:['adobe',.14,.9],timber:['timber',1.2,.35],oak:['timber',1.2,.35],
  reed:['thatch',.8,.4],linen:['linen',.8,.75],leather:['leather',.75,.6],cotton:['linen',.6,.85],steel:['iron',.1,.45]};
const props=fixedTable(Object.keys(finishes).map(k=>{const f=FINISH[k];return f?new T.Vector4(scanId[f[0]],f[1],f[2],1):new T.Vector4(0,1,1,0);}),'vec4');
export function propSurface(slice,q,paint){
  const row=props.element(int(slice)),id=int(row.x.add(.5)),s=scannedBy(id,q.mul(row.y).mul(vec2(1,-1))),light=vec3(.3,.59,.11),tone=scanTone(id);
  const grain=s.rgb.div(tone).clamp(.25,2.2),dull=mix(vec3(dot(paint,light)),paint,.86),rgb=mix(tone.mul(dot(paint,light).div(dot(tone,light)).clamp(.55,1.5)),dull,row.z).mul(grain);
  return {...s,rgb,on:row.w,kept:row.z};
}

// Civic layers (src/civic-materials.js) and what stands in for them: the scan, its repeats to one of the layer, how far the layer's own
// colour holds (1 for dyed cloth), and 1 where the grain of the layer runs the other way. The rest keep their pictures: tile, carving,
// leaves, food, and earth and field stone, which are scans already.
const CIVIC={clay:['sandrock',1.0,.12],limewash:['limewash',1.1,0],lime_coat:['limewash',.92,0],limestone:['sandstone',.74,.3],sandstone_light:['ashlar',.8,0],yard_wall:['brick',1.25,.4],
  yard_cope:['sandstone',.7,.1],yard_floor:['sandstone',1.05,.9],paving:['paving',1.2,.75],yard_beam:['timber',1.7,0],boards:['planks',.8,0,1],oldwood:['timber',1.5,0],cedar:['timber_dark',1.6,.5],
  thatch:['thatch',2.3,.6],terracotta:['terracotta',.33,0],burlap:['canvas',1.6,.1],sack_weave:['canvas',2.4,.1],stone_split:['sandrock',.45,0],awning:['linen',7,1],banner:['linen',3,1],
  kilim:['linen',3,1],leather:['leather',1.5,.2],iron:['iron',.3,0],iron_forged:['iron',.3,0],
  masonry:['masonry',.62,.25],masonry_light:['masonry',.62,.35],blocks:['masonry',.7,.25],brick:['brick',1.56,.2],flags:['sandstone',.9,1],hewn:['sandrock',.7,.2],straw_clay:['sandrock',.87,.2],hearth_clay:['adobe',.45,.5],
  stucco:['limewash',.4,.3],stucco_dark:['adobe',.3,.5],palm_board:['planks',.56,.4,1],blue_boards:['planks',.5,1,1],hide_tan:['leather',2,.5],bellows_hide:['leather',1.5,.5],
  steel:['iron',.35,1],anvil_steel:['iron',.2,1],brass:['bronze',.25,1],gold:['bronze',.25,1],carpet:['linen',5,1],pennant:['linen',2.5,1],crest:['linen',2.5,1]};
let swaps;
export function civicSurface(layer,uv,own,{outside,open,type,team}){
  if(team)own={...own,rgb:livery(own.rgb)};
  swaps||=fixedTable(civicNames.map(n=>{const f=CIVIC[n];return f?new T.Vector4(scanId[f[0]]+1,f[1],f[2],f[3]||0):new T.Vector4(0,1,1,0);}),'vec4');
  const row=swaps.element(int(layer)),on=row.x.greaterThan(.5).select(1,0),id=int(row.x.sub(.5).max(0)),s=scannedBy(id,uv.mul(row.y),row.w),tone=scanTone(id),place=SCANNED[type]||{};
  const rgb=mix(s.rgb,own.rgb.mul(mix(vec3(1),s.rgb.div(tone).clamp(.3,2),row.z.mul(.45).oneMinus())),row.z),wood=row.x.sub(1+scanId.timber).abs().lessThan(.5).select(1,0);
  const laid={on,...weathered({...s,rgb:mix(own.rgb,rgb,on),rough:mix(own.rough,s.rough,on),height:mix(float(.7),s.height,on),metal:mix(own.metal,s.metal,on)},
    {...outside,open,swept:mix(float(.8),row.z.mul(.6),on),wood,soot:near(place.soot),damp:near(place.damp),metal:mix(own.metal,s.metal,on)}),height:mix(float(.7),s.height,on),xy:s.xy,relief:on.mul(row.z.mul(.55).oneMinus()),hollow:mix(float(1),cavity(s),on)};    // what keeps its picture keeps some of its joints
  const gilt=gilding(type);if(!gilt)return laid;
  return {...laid,rgb:mix(laid.rgb,gilt.rgb,gilt.on),rough:mix(laid.rough,gilt.rough,gilt.on),metal:mix(laid.metal,gilt.metal,gilt.on),
    relief:laid.relief.mul(gilt.on.oneMinus()),hollow:mix(laid.hollow,float(1),gilt.on)};
}
