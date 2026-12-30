import * as T from 'three';
import { attribute, texture, int, float, vec2, vec3, mix, smoothstep, dot, cross, normalize, max, fract, floor, dFdx, dFdy,
  normalView, normalWorldGeometry, materialNormal, positionView, positionWorld } from 'three/tsl';
import { materialSheet } from './material-sheets.js';
import { readPack, joinLayers } from './civic-materials.js';
import { roofSnow, snowTint } from './render-snow.js';
import { scanId, scanned } from './scan-library.js';
import { lamplight, cloudField } from './light-field.js';
import { rampartLight } from './bounce-light.js';
import { fetchAgain } from './fetch-again.js';

// Walls, towers, gates, stairs and bridges are laid of one family of stone (tools/stone/). Its sheets hold single stones, each
// with its own half of the joint round it, and the shader deals them out: course and place decide which picture a stone gets, so
// no two stretches of wall are alike, a wall of any length costs no texture, and courses run on from a wall into tower and gate.
// _stone holds: along the course, height, kind (see KIND), wet (1 under an edge the rain runs off).
export const fortLayers=5,fortRelief=6;                                      // relief has one more: streaks, blotches, grain, drift
const KIND=[ // columns and rows of stones on a sheet; the size of a stone in tiles
  [6,12,.25,.115],  // 1 ashlar; its courses are high, low and middling by turns, .345 for the three
  [3,6,.5,.23],     // 2 rough foot, two courses high
  [6,8,.25,.1875],  // 3 paving
  [8,8,1,1],        // 4 one square stone to a face
  [1,1,.7,.7],      // 5 plain dressed stone, no joints
];
export const fortStone=[.56,.44,.31];                                       // its mean tone, for what is drawn before the sheets are there
function sheet(t,srgb){
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=16;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}
const flat=(rgba,count,srgb)=>sheet(new T.DataArrayTexture(new Uint8Array(4*count).map((_,i)=>rgba[i%4]),1,1,count),srgb);
const paint=texture(flat([186,157,124,255],fortLayers,true)),relief=texture(flat([128,128,214,190],fortRelief,false));
paint.mergeable=relief.mergeable=false;
const at=name=>new URL('../assets/materials/fort-'+name,import.meta.url);
export const fortResolution=()=>paint.value.image.width;
const swap=(node,t)=>{const old=node.value;node.value=t;old.dispose();};
const planes=async(name,n,count,planar,srgb)=>{
  const t=new T.DataArrayTexture(await materialSheet(at(name),n,count,1,planar),n,n,count);t.generateMipmaps=true;return sheet(t,srgb);
};
let transcoder=null,first,full,retry=0;
export function setFortTranscoder(loader){transcoder=loader;}
async function small(){
  const [c,r]=await Promise.all([planes('small.webp',128,fortLayers,false,true),planes('surface-small.webp',128,fortRelief,true,false)]);
  if(fortResolution()>1)return;
  swap(paint,c);swap(relief,r);
}
async function large(){
  const colour=async()=>{
    const response=await fetchAgain(at('colour.bin'));
    if(!response.ok)throw Error('Missing masonry');
    const pack=readPack(await response.arrayBuffer());
    if(pack.layers!==fortLayers)throw Error('Unexpected number of masonry sheets');
    return sheet(joinLayers(await Promise.all(pack.files.map(f=>new Promise((ok,no)=>transcoder.parse(f,ok,no))))),true);
  };
  const [c,r]=await Promise.all([colour(),planes('surface.webp',1024,fortRelief,true,false)]);
  await first;swap(paint,c);swap(relief,r);
}
// The small sheets are there before the first wall is shown; the full ones follow by themselves.
export const fortPreview=()=>first||=small().catch(e=>{first=null;console.warn('Masonry preview unavailable',e);});
export function fortDetail(){
  if(!transcoder||retry>performance.now())return Promise.resolve();
  return full||=large().catch(e=>{full=null;retry=performance.now()+30000;console.warn('Using the current masonry',e);});
}

// Both sides are worked out once and blended: a branch would have the shader compiler write everything below it out again.
const either=(c,a,b)=>mix(typeof b==='number'?float(b):b,typeof a==='number'?float(a):a,float(c));
const hash=p=>{const a=fract(vec3(p.x,p.y,p.x).mul(.1031)),b=a.add(dot(a,a.yzx.add(33.33)));return fract(b.x.add(b.y).mul(b.z));};
const pick=(kind,i)=>{let v=float(KIND[4][i]);for(let k=3;k>=0;k--)v=either(kind.lessThan(k+1.5),float(KIND[k][i]),v);return v;};
// The quarry's colour: warmer than the pictures the stones were cut from, between the sand and the citadel.
const QUARRY=vec3(1.52,1.30,.91);
let laid;
// Where this pixel lies in the masonry: everything the material needs of it, worked out once.
export function masonry(){
  if(laid)return laid;
  const stone=attribute('_stone','vec4'),shelter=attribute('_shelter','float').clamp(0,1);
  const code=stone.z.add(.5).floor(),single=code.greaterThan(15.5),rest=code.sub(either(single,16,0)),own=rest.greaterThan(7.5),kind=rest.sub(either(own,8,0));
  const block=kind.greaterThan(3.5).and(kind.lessThan(4.5)),plain=kind.greaterThan(4.5),bonded=kind.lessThan(3.5);
  const size=vec2(pick(kind,2),pick(kind,3));
  // Flat faces are laid by their place in the world: along the wall and up, or over the ground when they lie.
  const N=normalWorldGeometry,lying=N.y.abs().greaterThan(.7),side=normalize(vec2(N.z,N.x.negate()).add(1e-6)),xz=positionWorld.xz;
  const run=either(own,stone.x.mul(size.x),either(lying,xz.x,dot(xz,side))),up=either(lying.and(own.not()),xz.y,stone.y);
  const q=either(block,stone.xy,vec2(either(own,stone.x,run.div(size.x)),up.div(size.y)));
  const third=up.div(.345),turn=third.fract().mul(.345),middle=turn.greaterThan(.135),low=turn.greaterThan(.23),ashlar=kind.lessThan(1.5);
  const rise=either(low,turn.sub(.23).div(.115),either(middle,turn.sub(.135).div(.095),turn.div(.135)));
  const row=either(ashlar,third.floor().mul(3).add(either(low,2,either(middle,1,0))),q.y.floor()),plane=either(own,float(0),either(lying,float(3),floor(dot(xz,N.xz)))),line=row.add(plane.mul(19));
  // Joints stand half a stone over the course below, and never quite where the measure would put them.
  const s=q.x.add(either(bonded,row.mul(.5).fract(),0)),slip=i=>hash(vec2(i,line)).sub(.5).mul(.26);
  const near=s.add(.5).floor(),here=near.add(slip(near)),right=s.greaterThanEqual(here),dir=either(right,1,-1),there=near.add(dir).add(slip(near.add(dir)));
  const whole=either(right,s.sub(here).div(there.sub(here)),s.sub(there).div(here.sub(there))),first=either(right,near,near.sub(1));
  // Here and there two short stones take the place of a long one.
  const pair=ashlar.and(hash(vec2(first.add(11.9),line.add(3.3))).lessThan(.27)),along=either(pair,whole.mul(2).fract(),whole),place=either(pair,first.add(whole.mul(2).floor().mul(.5)),first);
  const id=either(block,q.x.mul(.5).floor(),place),key=either(block,either(single,float(5),dot(xz.floor(),vec2(7,131))),line);
  const deal=hash(vec2(id.add(.37),key.add(.71))),shade=hash(vec2(id.add(41.3),key.sub(17.9))),warm=hash(vec2(id.sub(23.1),key.add(57.7))),lean=hash(vec2(id.add(7.7),key.add(131.3)));
  const cols=either(pair,float(8),pick(kind,0)),rows=either(pair,float(8),pick(kind,1));
  const cell=deal.mul(cols).mul(rows).mul(.9999).floor(),back=either(plain,float(1),either(fract(deal.mul(977)).greaterThan(.5),1,-1));
  const f=either(plain,vec2(q.x,q.y.negate()),vec2(either(block,q.x.sub(id.mul(2)).sub(.5),along).clamp(0,1),either(block,q.y,either(ashlar,rise,q.y.fract())).oneMinus()));
  const on=f=>vec2(either(back.lessThan(0),f.x.oneMinus(),f.x).add(cell.mod(cols)),f.y.add(floor(cell.div(cols)))).div(vec2(cols,rows)),spot=on(f);
  const per=vec2(cols,rows),gx=dFdx(q),gy=dFdy(q),finer=vec2(either(pair,2,1),1).div(per).mul(.85),dx=gx.mul(finer),dy=gy.mul(finer);
  const layer=int(either(pair,float(3.5),kind.sub(.5)).max(0)),colour=paint.sample(spot).depth(layer).grad(dx,dy).rgb.mul(QUARRY),r=relief.sample(spot).depth(layer).grad(dx,dy);
  // What stands between this spot and the sun, a finger's breadth away: the edge of the stone above throws its shadow into the joint.
  const shadow=sun=>{
    const facing=dot(sun,N),way=either(lying,vec2(sun.x,sun.z),vec2(dot(sun.xz,side),sun.y)).mul(.0105).div(facing.max(.22)),span=either(block,vec2(.15,.13),size.mul(either(pair,vec2(.5,1),vec2(1))));
    const g=f.add(way.mul(vec2(1,-1)).div(span)),other=relief.sample(on(either(plain,g,g.clamp(.003,.997)))).depth(layer).grad(dx,dy).a;
    return smoothstep(.06,.46,other.sub(r.a)).mul(smoothstep(.0,.2,facing));
  };
  return laid={shadow,shelter,stone,kind,single,block,plain,bonded,run,up,q,gx,gy,back,colour,r,shade,warm,lean,xz,lying};
}
const SAND=vec3(.50,.315,.145);
// Colour, relief, roughness and cavity of the masonry, weathered by where it stands. foot, rain and so on are the building's own.
export function fortress({dust,rain,wetness,sun,day}){
  const m=masonry(),h=m.r.a,own=either(m.plain,either(m.single,.8,0),1),height=either(m.block.and(m.lying),float(1),m.stone.y);
  const veil=relief.sample(vec2(m.run.mul(.83),m.up.mul(.42))).depth(int(5)),broad=relief.sample(vec2(m.run.mul(.115),m.up.mul(.23).add(.31))).depth(int(5));
  // No two stones out of the quarry are the same.
  const tone=mix(float(1),mix(.76,1.17,m.shade),own),hue=mix(vec3(1),mix(vec3(1.06,.985,.84),vec3(.95,1.0,1.12),m.warm),own);
  // A few were replaced later, and some come from a redder or a darker bed.
  const odd=mix(vec3(1),either(m.lean.greaterThan(.93),vec3(1.17,1.16,1.14),either(m.lean.lessThan(.05),vec3(.93,.80,.68),either(m.lean.lessThan(.11),vec3(.70,.69,.70),vec3(1)))),own);
  const clouds=broad.a.sub(.5).mul(.34).add(veil.g.sub(.5).mul(.26)).add(1);
  const joint=smoothstep(.02,.42,h).oneMinus().mul(either(m.plain,0,1));
  const streak=veil.r.mul(m.stone.w.clamp(0,1)),upright=either(m.lying,0,1);
  let base=m.colour.mul(tone).mul(hue).mul(odd).mul(clouds).mul(m.shadow(sun).mul(day.mul(.40).add(.14)).oneMinus());
  base=mix(base,base.mul(vec3(.43,.40,.385)),streak.mul(.74));                // where the rain runs down
  // Sand blown against the foot, and dust that stays in the joints and on what lies flat.
  const blown=cloudField(m.xz.mul(.29)),low=smoothstep(.0,.30,height.add(blown.sub(.5).mul(.26)).add(h.sub(.7).mul(.10))).oneMinus();
  const damp=smoothstep(.12,.46,height.add(veil.g.sub(.5).mul(.34))).oneMinus().mul(either(m.lying,0,1));      // the ground's moisture, a hand higher than the sand
  base=base.mul(mix(vec3(1),vec3(.76,.73,.70),damp));
  const sand=low.mul(.62).mul(dust.mul(1.6).add(.62)).add(joint.mul(.10)).add(either(m.lying,1,0).mul(veil.g).mul(.16)).clamp(0,.72);
  base=mix(base,SAND.mul(h.mul(.25).add(.80)).mul(clouds),sand);
  const soaked=rain.max(low.mul(wetness)),grain=h.mul(.5).add(veil.b.mul(.5)),snow=roofSnow(grain,m.shelter);
  const close=m.shelter.oneMinus().mul(.36),colour=snowTint(base.mul(close.oneMinus()).mul(soaked.mul(.20).oneMinus()),snow,grain);
  const cavity=smoothstep(.0,.66,h).mul(.55).add(.45),edge=either(m.plain,float(1),cavity);
  const rough=mix(m.r.b.add(streak.mul(.04)).sub(soaked.mul(upright.mul(.10).add(.12))),float(.93),sand).clamp(.3,.98);
  return {colour,rough:mix(rough,float(.82),snow),cavity:edge,snow,sand};
}
// The relief follows the course, whatever the way the triangles were cut. Every stone was set by hand: a hair out of true.
export function fortNormal(calm){
  const m=masonry(),n=normalView,p=dFdx(positionView),q=dFdy(positionView),a=cross(q,n),b=cross(n,p);
  const U=a.mul(m.gx.x).add(b.mul(m.gy.x)),V=a.mul(m.gx.y).add(b.mul(m.gy.y));
  const slope=m.r.rg.sub(128/255).mul(either(m.plain,1.3,2.5)).mul(vec2(m.back,1)).add(either(m.plain,vec2(0),vec2(m.shade,m.lean).sub(.5).mul(vec2(.17,.22)))).mul(calm);
  const u=U.mul(max(dot(U,U),1e-20).inverseSqrt()),v=V.mul(max(dot(V,V),1e-20).inverseSqrt());
  return normalize(n.add(u.mul(slope.x)).sub(v.mul(slope.y)));
}
// Where the sheet's alpha is 0 a piece shows its own paint: timber, iron, cloth, tiles and carving.
// The watchtower's sheet is black under its roof, where nobody was to look: there it shows real timber.
const beamed=rgb=>{const wood=scanned(scanId.timber_dark,{lying:{side:0,top:1}});return mix(wood.rgb.mul(1.5),rgb,smoothstep(.015,.075,dot(rgb,vec3(.3,.59,.11))));};
export function fortColour(map,weather,building=''){
  const {colour}=fortress(weather);
  if(!map)return colour;
  const sheet=texture(map),own={rgb:building==='watchtower'?beamed(sheet.rgb):sheet.rgb,a:sheet.a},{shelter}=masonry(),snow=roofSnow(float(.5),shelter);
  return mix(snowTint(own.rgb.mul(shelter.mul(.25).add(.75)).mul(weather.rain.mul(.15).oneMinus()),snow,float(.5)),colour.mul(mix(own.rgb,vec3(1),snow)),own.a); // on stone the sheet is white but for the lines of the carving
}
export function dressFort(mat,weather){
  const f=fortress(weather),own=mat.map?texture(mat.map):null,{shelter}=masonry(),{sky,bounce,near}=rampartLight(shelter);
  const stone=own?own.a:float(1),blend=(a,b)=>own?mix(a,b,stone):b;
  const set=fortNormal(f.snow.max(f.sand.mul(.5)).oneMinus());
  mat.normalNode=own?normalize(materialNormal.add(set.sub(normalView).mul(stone))):set;  // carving keeps the relief of its sheet
  mat.roughnessNode=blend(mix(float(.80),float(.82),f.snow),f.rough);
  const rgb=fortColour(mat.map,weather,mat.userData.building);
  mat.emissiveNode=lamplight().mul(rgb.mul(.89).add(.11)).add(bounce.mul(shelter).add(near).mul(rgb));
  mat.aoNode=sky.mul(shelter).mul(blend(float(1),f.cavity));
}
// Merlons along both edges of a wall with the walk between them, or one row through its whole thickness as walls had it before.
export const TWIN_BATTLEMENTS=true;
// The wall comes in pieces (see wall_pieces in tools/stone/build.py): the straight stretch is the model, the rest is the kit that
// src/render.js builds joins from. far holds the same with fewer corners.
export function splitPieces(geo){
  const piece=geo.attributes._piece;
  if(!piece)return null;
  const index=geo.index.array,lists=[];
  for(let i=0;i<index.length;i+=3)(lists[piece.getX(index[i])]||=[]).push(index[i],index[i+1],index[i+2]);
  geo.deleteAttribute('_piece');
  const cut=list=>{
    const g=new T.BufferGeometry();
    for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);
    g.setIndex(list);g.computeBoundingBox();g.computeBoundingSphere();return g;
  };
  const kit=o=>({run:cut([...lists[o],...lists[o+(TWIN_BATTLEMENTS?5:6)]]),pier:cut(lists[o+1]),side:cut(lists[o+2]),post:cut(lists[o+3]),step:cut(lists[o+4])});
  const near=kit(0);
  geo.setIndex(near.run.index);
  return {...near,far:kit(8)};
}
// The simplifier keeps patterns straight: paint by its place on the sheet, stone by its place in the wall.
export function fortPattern(geo){
  const {_stone:s,uv}=geo.attributes,out=new Float32Array(s.count*2);
  for(let i=0;i<s.count;i++){const own=s.getZ(i)>7.5,painted=s.getZ(i)<.5;out.set(painted?[uv.getX(i),uv.getY(i)]:[own?s.getX(i)/60:0,0],2*i);}
  return out;
}
// The bridge comes from the workshop, made of parts (src/render-workshop.js): those of stone learn here how they are laid.
// Upright faces of some size show courses, posts one stone to a course, slabs and voussoirs are each a stone of their own.
export function masonryParts(geo){
  const {position:p,normal:n,_finish:f,_paint:c}=geo.attributes,N=p.count,ix=geo.index?.array||Array.from({length:N},(_,i)=>i),own=Array.from({length:N},(_,i)=>i);
  const root=i=>{while(own[i]!==i)i=own[i]=own[own[i]];return i;};
  for(let i=0;i<ix.length;i+=3){const a=root(ix[i]);own[root(ix[i+1])]=a;own[root(ix[i+2])]=a;}
  const parts=new Map(),stone=new Float32Array(4*N),shelter=new Float32Array(N),mean=[.60,.355,.155];
  for(let i=0;i<N;i++){
    const r=root(i),lying=Math.abs(n.getY(i))>.7,a=!lying&&Math.abs(n.getX(i))>Math.abs(n.getZ(i))?p.getZ(i):p.getX(i),b=lying?p.getZ(i):p.getY(i);
    let q=parts.get(r);if(!q)parts.set(r,q={id:parts.size,lying,a0:9,a1:-9,b0:9,b1:-9,at:[]});
    q.a0=Math.min(q.a0,a);q.a1=Math.max(q.a1,a);q.b0=Math.min(q.b0,b);q.b1=Math.max(q.b1,b);q.at.push([i,a,b]);shelter[i]=f.getW(i);
    if(Math.round(f.getX(i)*255)<2){const k=Math.min(1.2,Math.max(.75,(c.getX(i)*.3+c.getY(i)*.59+c.getZ(i)*.11)/.42));c.setXYZ(i,...mean.map(v=>v*k));}
  }
  for(const q of parts.values()){
    const w=q.a1-q.a0,h=q.b1-q.b0,laid=!q.lying&&h>.15,long=Math.max(w,h);    // courses count from a little higher up: no sand is blown up here
    const u=Math.min(1,Math.max(.3,w/Math.max(h,.02)*1.6)),v=Math.min(1,Math.max(.3,h/Math.max(w,.02)*1.6)); // long pieces show a strip, so that nothing is stretched
    for(const [i,a,b] of q.at)stone.set(long>.2&&Math.min(w,h)<.1?[(w>h?a:b)/KIND[0][2],1.265+.115*(w>h?(b-q.b0)/(h||1):(a-q.a0)/(w||1)),9,0]: // copings: one course, whose joints run round the edge
      laid?[w>.2?a/KIND[0][2]:7*q.id+.14+.72*(a-q.a0)/w,b+1.035,w>.2?9:25,0]:
      long<.03?[q.id+.3,b+1.4,29,0]:[2*q.id+.5+(1-u)/2+u*(a-q.a0)/(w||1),(1-v)/2+v*(b-q.b0)/(h||1),28,0],4*i);
  }
  geo.setAttribute('_stone',new T.BufferAttribute(stone,4));geo.setAttribute('_shelter',new T.BufferAttribute(shelter,1));
}
