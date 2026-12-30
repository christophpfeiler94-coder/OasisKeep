import * as T from 'three';
import { Fn, If, struct, texture, int, float, vec2, vec3, vec4, mix, smoothstep, dFdx, dFdy, dot, cross, normalize, max, atan,
  positionGeometry, normalGeometry, positionWorld, positionView, normalWorldGeometry, materialNormal } from 'three/tsl';
import { materialSheet } from './material-sheets.js';
import { readPack, joinLayers } from './civic-materials.js';
import { cloudField } from './light-field.js';
import { SCANS } from './scan-table.js';
import { fetchAgain } from './fetch-again.js';
import { fixedTable } from './fixed-table.js';

// The town's scanned materials: real stone, clay, wood, cloth and metal (tools/scans/library.json, all CC0), one layer each of two
// texture arrays. Colour is the bare photograph; the surface sheet holds the tangent normal, the roughness and the height with its
// cavities. A building names its materials (src/scan-buildings.js) and brings no colour of its own but ornament.
export const scanNames=Object.keys(SCANS),scanLayers=scanNames.length;
export const scanId=Object.freeze(Object.fromEntries(scanNames.map((n,i)=>[n,i])));
const METRES=2.8;                                                            // of a tile, by the height of the people in it
const rows=Object.values(SCANS);
const facts=fixedTable(rows.map(s=>new T.Vector4(METRES/s.metres,s.relief,s.metal,0)),'vec4');
const tints=fixedTable(rows.map(s=>new T.Vector3(...s.tint)),'vec3');
const tones=fixedTable(rows.map(s=>new T.Vector3(...s.tone)),'vec3');
export const scanTone=id=>tones.element(int(id));
export const scanMetal=id=>facts.element(int(id)).z;

function sheet(t,srgb){
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}
const plain=(at,srgb)=>texture(sheet(new T.DataArrayTexture(new Uint8Array(rows.flatMap(at)),1,1,scanLayers),srgb));
const paint=plain(()=>[176,146,108,255],true),surface=plain(()=>[128,128,215,200],false);
paint.mergeable=surface.mergeable=false;
export const scanResolution=()=>paint.value.image.width;
const at=name=>new URL('../assets/materials/scan-'+name,import.meta.url);
const swap=(node,t)=>{const old=node.value;node.value=t;old.dispose();};
let transcoder=null,first,full,retry=0;
export function setScanTranscoder(loader){transcoder=loader;}
async function small(){
  const n=128,load=async(name,planar,srgb)=>{const t=new T.DataArrayTexture(await materialSheet(at(name),n,scanLayers,1,planar),n,n,scanLayers);t.generateMipmaps=true;return sheet(t,srgb);};
  const [c,s]=await Promise.all([load('small.webp',false,true),load('surface-small.webp',true,false)]);
  if(scanResolution()>1)return;
  swap(paint,c);swap(surface,s);
}
async function pack(name,srgb){
  const response=await fetchAgain(at(name));
  if(!response.ok)throw Error('Missing '+name);
  const pack=readPack(await response.arrayBuffer());
  if(pack.layers!==scanLayers)throw Error('Unexpected number of scans');
  return sheet(joinLayers(await Promise.all(pack.files.map(f=>new Promise((ok,no)=>transcoder.parse(f,ok,no))))),srgb);
}
async function large(){
  const [c,s]=await Promise.all([pack('colour.bin',true),pack('surface.bin',false)]);
  await first;swap(paint,c);swap(surface,s);
}
// The small sheets are there before the first building that needs them is shown; the full ones follow by themselves.
export const scanPreview=()=>first||=small().catch(e=>{first=null;console.warn('Preview of the scans unavailable',e);});
export function scanDetail(){
  if(!transcoder||retry>performance.now())return Promise.resolve();
  return full||=large().catch(e=>{full=null;retry=performance.now()+30000;console.warn('Using the current scans',e);});
}

// Laid on by place, from the three sides, at its real size. The axis a face looks along nearly always wins outright, and the other two
// are then not read at all. lying turns the grain of wood from upright to level: side on the upright faces, top on the level ones.
const across=(q,turn)=>mix(q,q.yx,float(turn));
function sides(id,p,N,lying){
  const a=N.abs().pow(6),w=a.div(a.x.add(a.y).add(a.z).max(1e-6)),scale=facts.element(int(id)).x;
  // A picture's rows run downwards, a wall's height up.
  return [[p.zy,w.x,lying.side],[p.xz,w.y,lying.top],[p.xy,w.z,lying.side]].map(([q,k,turn])=>({q:across(q.mul(scale),turn).mul(vec2(1,-1)),k,turn:float(turn)}));
}
const read=(sheet,id,{q,k},dx,dy)=>sheet.sample(q).depth(int(id)).grad(dx,dy).mul(k);
const Felt=struct({relief:'vec4',rough:'float'});
function gathering(sheet,id,plan,add){
  const ways=plan.map(s=>({...s,dx:dFdx(s.q).toVar(),dy:dFdy(s.q).toVar()}));
  ways.forEach((s,i)=>If(s.k.greaterThan(.01),()=>{add(read(sheet,id,s,s.dx,s.dy).toVar(),i,s.k,s.turn);}));
}
/** Only how high the surface stands at p, 0-1: for looking into its relief step by step. dx,dy: how p moves from pixel to pixel. */
export function scanHeight(id,p,N,lying,dx,dy){
  const all=float(0).toVar(),px=sides(id,dx,N,lying),py=sides(id,dy,N,lying);
  sides(id,p,N,lying).forEach((s,i)=>If(s.k.greaterThan(.2),()=>{all.addAssign(read(surface,id,s,px[i].q,py[i].q).w);}));
  return all;
}
// One scanned surface over a model: rgb in the town's tone, rough, height, metal, and normal(strength, base).
export function scanned(id,{p=positionGeometry,N=normalGeometry,lying={side:0,top:0}}={}){
  const plan=sides(id,p,N,lying),fact=facts.element(int(id));
  const colour=Fn(()=>{const all=vec4(0).toVar();gathering(paint,id,plan,c=>all.addAssign(c));return all;})();
  // xyz: the slope of the relief in the model's own space, w: height
  const felt=Fn(()=>{
    const relief=vec4(0).toVar(),rough=float(0).toVar();
    gathering(surface,id,plan,(c,i,k,lie)=>{
      const t=c.xy.sub(k.mul(.502)).mul(2),u=mix(t.x,t.y,lie),v=mix(t.y,t.x,lie);
      relief.addAssign(i===0?vec4(0,v,u,c.w):i===1?vec4(u,0,v,c.w):vec4(u,v,0,c.w));rough.addAssign(c.z);
    });
    return Felt(relief,rough);
  })();
  const relief=felt.get('relief'),rough=felt.get('rough');
  return {id,rgb:colour.rgb.mul(tints.element(int(id))),rough,height:relief.w,metal:fact.z,
    normal:(strength=1,base=materialNormal)=>tilt(relief.xyz.mul(fact.y),p,strength,base)};
}
function tilt(slope,p,strength,n){
  const dx=dFdx(positionView),dy=dFdy(positionView),u=cross(dy,n),v=cross(n,dx),det=dot(dx,u);
  const grad=u.mul(dot(dFdx(p),slope)).add(v.mul(dot(dFdy(p),slope)));
  const amp=det.sign().div(det.abs().max(1e-9)).mul(strength),d=grad.mul(amp);
  return normalize(n.add(d.mul(float(1).div(max(d.length().div(1.1),1)))));  // never steeper than about 48 degrees
}

// ---------- weather ----------
export const SAND=vec3(.50,.315,.145);
// Decades of wind, sun and little rain, by place in the world, so that no two buildings and no two walls of one weather alike.
//   dust   0-1, the sand in the air         open  how much sky a place sees (1 = all)
//   ledge  streaks below sills and eaves    wood  1 where the sun bleaches the grain
//   soot, damp   0-1 masks of a building's own fire and water      swept  1 where no sand is let lie
export function weathered(s,{dust,rain=float(0),wetness=float(0),open=float(1),ledge=float(1),wood=float(0),soot=float(0),damp=float(0),metal=float(0),swept=float(0)}){
  const P=positionWorld,N=normalWorldGeometry,upright=smoothstep(.75,.35,N.y.abs()),lying=smoothstep(.55,.9,N.y);
  const along=dot(P.xz,normalize(vec2(N.z,N.x.negate()).add(1e-5)));
  const broad=cloudField(vec2(P.x.add(P.y.mul(.7)),P.z.sub(P.y.mul(.6))).mul(.23)),fine=cloudField(vec2(P.x.sub(P.y),P.z.add(P.y.mul(1.3))).mul(1.13));
  const streaks=smoothstep(.52,.86,cloudField(vec2(along.mul(1.9).add(P.x.floor().mul(.13)),P.y.mul(.085)))).mul(upright);
  // Mineral bloom and old damp shift a wall's tone in broad clouds, which also breaks up the repeat of the scan.
  let rgb=s.rgb.mul(broad.sub(.5).mul(.42).add(fine.sub(.5).mul(.2)).add(1));
  rgb=mix(rgb,rgb.mul(vec3(1.05,.97,.86)),smoothstep(.45,.8,broad).mul(metal.oneMinus()).mul(.6));
  rgb=rgb.mul(mix(vec3(1),vec3(.60,.55,.50),streaks.mul(ledge).mul(.55).mul(metal.oneMinus())));
  // Sun-bleached timber: grey where it lies open, brown where it is sheltered.
  const grey=dot(rgb,vec3(.3,.59,.11)),bleach=wood.mul(lying.mul(.45).add(.25)).mul(open).mul(fine.mul(.6).add(.55)).clamp(0,.75);
  rgb=mix(rgb,vec3(grey).mul(vec3(1.22,1.10,.95)),bleach);
  // Sand is blown up against the foot, settles on what lies flat, and stays longest in the hollows of the surface.
  const hollow=smoothstep(.15,.95,s.height).oneMinus();
  const foot=smoothstep(.0,.42,P.y.add(fine.sub(.5).mul(.30)).add(broad.sub(.5).mul(.25))).oneMinus();
  const settled=lying.mul(open).mul(fine.mul(.6).add(broad.mul(.4))).mul(hollow.mul(.75).add(.25));
  const sand=foot.mul(hollow.mul(.45).add(.24)).add(settled.mul(.34)).mul(dust.mul(1.4).add(.55)).mul(swept.oneMinus()).clamp(0,.78);
  rgb=mix(rgb,SAND.mul(s.height.mul(.25).add(.80)),sand);
  const black=soot.mul(fine.mul(.5).add(.72)).clamp(0,1);
  rgb=mix(rgb,rgb.mul(vec3(.16,.135,.12)).add(.004),black.mul(.86));
  const wet=damp.mul(fine.mul(.6).add(.6)).clamp(0,1),soaked=rain.max(foot.mul(wetness)).max(wet.mul(.9));
  rgb=rgb.mul(soaked.mul(vec3(.36,.40,.42)).oneMinus());
  const rough=mix(s.rough,float(.94),sand.max(black.mul(.8))).sub(soaked.mul(.24)).clamp(.16,.98);
  return {rgb,rough,sand,streaks,black,metal:s.metal.mul(sand.max(black).oneMinus())};
}
export const cavity=s=>smoothstep(.12,.62,s.height).mul(.42).add(.58);
// A dome or a round shaft: courses run round the upright axis through at (the place against its centre) and up over the curve.
// radius, height and shaft (1 for straight sides) may be nodes; around is the number of repeats that go round, so the ends meet.
export function scannedRound(id,{at,radius,height,shaft=0,around},p=positionGeometry,N=normalGeometry){
  const fact=facts.element(int(id)),turn=atan(at.x,at.z),rise=atan(at.y.div(height),at.xz.length().div(radius)).mul(radius.add(height)).mul(.5);
  const q=vec2(turn.mul(around).div(2*Math.PI),mix(rise,at.y,shaft).mul(fact.x).negate());
  const far=vec2(atan(at.x.negate(),at.z.negate()).mul(around).div(2*Math.PI),q.y),seam=turn.abs().greaterThan(2).select(1,0);
  const dx=mix(dFdx(q),dFdx(far),seam),dy=mix(dFdy(q),dFdy(far),seam);
  const c=paint.sample(q).depth(int(id)).grad(dx,dy),s=surface.sample(q).depth(int(id)).grad(dx,dy);
  const east=normalize(vec3(at.z,0,at.x.negate()).add(1e-5)),up=cross(N,east),t=s.xy.sub(.502).mul(2),slope=east.mul(t.x).add(up.mul(t.y)).mul(fact.y);
  return {id,rgb:c.rgb.mul(tints.element(int(id))),rough:s.z,height:s.w,metal:fact.z,normal:(strength=1,base=materialNormal)=>tilt(slope,p,strength,base)};
}
// The same by a model's own tile coordinates, v downwards as in the picture. turn swaps the ways the grain runs. xy: the relief as a
// tangent-space normal map holds it, x along u and y against v.
export function scannedBy(id,uv,turn=0){
  const q=across(uv,turn),c=paint.sample(q).depth(int(id)),s=surface.sample(q).depth(int(id));
  return {id,rgb:c.rgb.mul(tints.element(int(id))),rough:s.z,height:s.w,metal:scanMetal(id),xy:mix(s.xy,s.yx.oneMinus(),float(turn))};
}
// Two scans as one, by a mask of 0 or 1.
export function either(on,a,b){
  const m=(x,y)=>mix(y,x,on);
  return {rgb:m(a.rgb,b.rgb),rough:m(a.rough,b.rough),height:m(a.height,b.height),metal:m(a.metal,b.metal),normal:(k,base)=>normalize(m(a.normal(k,base),b.normal(k,base)))};
}
