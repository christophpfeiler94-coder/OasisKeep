import * as T from 'three';
import { abs, attribute, texture, int, float, vec2, vec3, mix, select, smoothstep, dot, cross, normalize, max, length, fract, floor, pow,
  dFdx, dFdy, uv, normalView, normalWorldGeometry, positionView, positionWorld } from 'three/tsl';
import { materialSheet } from './material-sheets.js';
import { readPack, joinLayers, civicPaint, civicNormal, civicRoughness, civicMetal } from './civic-materials.js';
import { roofSnow, snowTint } from './render-snow.js';
import { buildingLight, rampartLight } from './bounce-light.js';
import { lamplight, cloudField, lanternPower, flameTime } from './light-field.js';
import { hearthGlow } from './hearth-glow.js';
import { glossySky } from './render-reflections.js';
import { fetchAgain } from './fetch-again.js';
import { gilding } from './gilding.js';

// The upper levels of the keep are built of the roads' own stone. Each has a set of sheets, SETS below: `ark` and `honey`; the monuments have `timurid`.
// The Ark Citadel, the keep's third level, is built of the marble of the finest royal road (RESEARCH.roads level II): the same
// stones, laid in the same herringbone, with the same inlaid border (tools/ark/gen_marble.py). What is not marble, such as brass,
// cedar and carpets, comes from the materials all great buildings share (src/civic-materials.js).
// _tile holds u, v, material, roughness. Materials from MARBLE on are this file's own sheets, in the order of LAYERS;
// a roughness of LIT and more marks lamp glass and windows, which shine at night.
// The second level is laid in the travertine bricks of the first royal road, upright as they lie there (tools/kurgan/gen_honey.py).
// first: what is drawn before the sheets are there. slant: the bond runs across the wall on the slant.
export const LAYERS=['bond','ashlar','trims','jali','girih','medal','relief','gate','dome','islimi'];
const HONEY=['bond','ashlar','trims','jali','girih','medal','gate','dome'];
// The monuments, the Kalyan Minaret and Shah-i-Zinda, are of rubbed buff brick and glazed tile (tools/timurid/gen_tiles.py).
const TIMURID=['paving','brick','hazar_a','hazar_b','hazar_c','trims','mosaic','girih','carved','panels','dome','glaze','bannai','loess'];
export const MARBLE=200,LIT=4;
function sheet(t,srgb){
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=16;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}
const shelter=attribute('_shelter','float');
export const shared=attribute('_tile','vec4').z.lessThan(MARBLE-.5);
let transcoder=null;
export function setMarbleTranscoder(loader){transcoder=loader;}
// metal: the sheen of polished stone, which brick has not. lapis: from which share of blue on a colour is a rival's red.
function stones(set,LAYERS,tone,slant,{metal=.11,lapis=[.86,1.14]}={}){
const flat=(rgba,srgb)=>sheet(new T.DataArrayTexture(new Uint8Array(4*LAYERS.length).map((_,i)=>rgba[i%4]),1,1,LAYERS.length),srgb);
const paint=texture(flat(tone,true)),relief=texture(flat([128,128,90,200],false));
paint.mergeable=relief.mergeable=false;
const at=name=>new URL('../assets/materials/'+set+'-'+name,import.meta.url);
const resolution=()=>paint.value.image.width;
const swap=(node,t)=>{const old=node.value;node.value=t;old.dispose();};
const planes=async(name,n,planar,srgb)=>{
  const t=new T.DataArrayTexture(await materialSheet(at(name),n,LAYERS.length,1,planar),n,n,LAYERS.length);t.generateMipmaps=true;return sheet(t,srgb);
};
let first,full,retry=0;
async function small(){
  const [c,r]=await Promise.all([planes('small.webp',128,false,true),planes('surface-small.webp',128,true,false)]);
  if(resolution()>1)return;
  swap(paint,c);swap(relief,r);
}
async function large(){
  const colour=async()=>{
    const response=await fetchAgain(at('colour.bin'));
    if(!response.ok)throw Error('Missing marble');
    const pack=readPack(await response.arrayBuffer());
    if(pack.layers!==LAYERS.length)throw Error('Unexpected number of marble sheets');
    return sheet(joinLayers(await Promise.all(pack.files.map(f=>new Promise((ok,no)=>transcoder.parse(f,ok,no))))),true);
  };
  const [c,r]=await Promise.all([colour(),planes('surface.webp',512,true,false)]);
  await first;swap(paint,c);swap(relief,r);
}
// The small sheets are there before the citadel is shown; the full ones follow by themselves.
const preview=()=>first||=small().catch(e=>{first=null;console.warn('Marble preview unavailable',e);});
function detail(){
  if(!transcoder||retry>performance.now())return Promise.resolve();
  return full||=large().catch(e=>{full=null;retry=performance.now()+30000;console.warn('Using the current marble',e);});
}

const COLUMNS=8,ROWS=16;                                                    // the single stones on the first sheet
const hash=p=>{const a=fract(vec3(p.x,p.y,p.x).mul(.1031)),b=a.add(dot(a,a.yzx.add(33.33)));return fract(b.x.add(b.y).mul(b.z));};
// The herringbone is never the same twice: the first sheet holds single stones, each with its half of the joint, and every place
// in the bond is dealt one of them, turned one way or the other. One stone is two wide and one high in the turned grid a, b.
let laid;
function marble(){
  if(laid)return laid;
  const tile=attribute('_tile','vec4'),own=select(tile.z.greaterThan(MARBLE-.5),float(1),float(0)),layer=int(tile.z.sub(MARBLE).add(.5).max(0));
  const dealt=select(layer.equal(int(0)),own,float(0));
  const p=tile.xy,q=slant?vec2(p.x.add(p.y),p.y.sub(p.x)).mul(Math.SQRT1_2):p,i=q.x.floor(),j=q.y.floor(),r=i.sub(j).sub(i.sub(j).div(4).floor().mul(4));
  const lying=r.lessThan(1.5),top=r.lessThan(2.5),start=select(lying,vec2(i.sub(r),j),vec2(i,select(top,j.sub(1),j)));
  const along=select(lying,q.x.sub(start.x),q.y.sub(start.y)).mul(.5),across=select(lying,q.y.sub(start.y),q.x.sub(start.x));
  const key=start.add(select(lying,vec2(.31,7.7),vec2(53.1,.9))),deal=hash(key),shade=hash(key.add(41.3)),lean=hash(key.yx.sub(23.7));
  const cell=deal.mul(COLUMNS*ROWS*.9999).floor(),turn=vec2(select(fract(deal.mul(977)).greaterThan(.5),1,-1),select(fract(deal.mul(331)).greaterThan(.5),1,-1));
  const f=vec2(along,across).clamp(.002,.998).sub(.5).mul(turn).add(.5),stone=f.add(vec2(cell.mod(COLUMNS),floor(cell.div(COLUMNS)))).div(vec2(COLUMNS,ROWS));
  const gx=dFdx(p),gy=dFdy(p),qx=dFdx(q),qy=dFdy(q),per=vec2(.5/COLUMNS,1/ROWS),lay=v=>select(lying,v,v.yx).mul(per);
  const uv=mix(p,stone,dealt),dx=mix(gx,lay(qx),dealt).mul(.8),dy=mix(gy,lay(qy),dealt).mul(.8);
  const colour=paint.sample(uv).depth(layer).grad(dx,dy).rgb,s=relief.sample(uv).depth(layer).grad(dx.mul(1.4),dy.mul(1.4));
  // From far off a stone is smaller than a pixel: there it must not differ from its neighbour.
  const near=smoothstep(.35,1.1,max(length(qx),length(qy))).oneMinus(),apart=near.mul(dealt);
  const slope=s.rg.sub(128/255).mul(2),set=slope.mul(turn).add(vec2(shade,lean).sub(.5).mul(.035)),A=select(lying,set.x,set.y),B=select(lying,set.y,set.x);
  const bonded=slant?vec2(A.sub(B),A.add(B)).mul(Math.SQRT1_2):vec2(A,B);
  return laid={tile,own,layer,dealt,colour,s,apart,shade,lean,gx,gy,slope:mix(slope,bonded,dealt)};
}
const SAND=vec3(.50,.315,.145);
// Colour, roughness and shade of the stone, weathered by where it stands.
function weathered({dust,rain,wetness},rival){
  const m=marble(),h=m.s.a,w=positionWorld,lying=smoothstep(.55,.85,normalWorldGeometry.y);
  // Along a wall, whichever way it faces. Measured by its normal this would race round the towers and draw stripes on them.
  const run=w.x.sub(w.z.mul(.83));
  // Broad, faint clouds as on the road, and on walls the paths the winter rain takes.
  const place=mix(vec2(run.mul(.09).add(w.x.mul(.013)),w.y.mul(.16)),w.xz.mul(.09),lying),broad=cloudField(place),fine=cloudField(place.mul(3.7).add(.37));
  const tone=mix(vec3(.925,.925,.94),vec3(1.06,1.05,1.025),broad.mul(.6).add(fine.mul(.4))).mul(mix(float(1),mix(.90,1.09,m.shade),m.apart)).mul(mix(vec3(1),mix(vec3(1.025,1,.955),vec3(.98,1,1.03),m.lean),m.apart));
  const streak=smoothstep(.52,.78,cloudField(vec2(run.mul(1.31),w.y.mul(.045).add(.2)))).mul(lying.oneMinus());
  const blown=fine.sub(.5),low=smoothstep(.0,.34,w.y.add(blown.mul(.36)).add(h.sub(.7).mul(.12))).oneMinus();
  const joint=smoothstep(.05,.45,h).oneMinus();
  // Close up the honed face has a grain finer than the sheets hold.
  const honed=cloudField(mix(vec2(run.mul(1.7),w.y.mul(2.1)),w.xz.mul(1.9),lying)).sub(.5).mul(smoothstep(.003,.011,max(length(dFdx(w)),length(dFdy(w)))).oneMinus());
  const sand=low.mul(dust.mul(1.4).add(.46)).add(joint.mul(.07)).add(lying.mul(fine).mul(.08)).clamp(0,.72);
  const stone=(rival?jasper(m):m.colour).mul(tone).mul(honed.mul(.16).add(1)).mul(mix(vec3(1),vec3(.80,.775,.735),streak.mul(.42)));
  const soaked=rain.max(low.mul(wetness)),grain=h.mul(.5).add(fine.mul(.5));
  return {stone:mix(stone,SAND.mul(h.mul(.25).add(.82)),sand),sand,soaked,grain,streak,cavity:smoothstep(.0,.55,h).mul(.22).add(.78)};
}
// The sheet of the model is its baked shade; the alpha is the light its lamps throw at night.
// In a rival's citadel the lapis is red jasper; the turquoise of the domes stays.
const jasper=({colour:c,layer})=>mix(c,vec3(c.b.mul(1.4),c.g.mul(.42),c.r.mul(.55)),select(layer.equal(int(LAYERS.indexOf('dome'))),float(0),smoothstep(...lapis,c.b.div(max(c.r.mul(1.15),c.g).add(.004)))));
// The floor of the court's pools: white vines on lapis within a margin of marble, which a rival has in jasper. The water asks for the
// colour of the point q of the world that lies under it (basinWater in render-basin.js); uv is the place in the basin. A bowl is plain marble.
const poolFloor=(w,d,rival)=>q=>{
  const at=q.sub(positionWorld.xz).add(uv()),rim=vec2(w/2,d/2).sub(abs(at)),edge=rim.x.min(rim.y),vine=int(LAYERS.indexOf('islimi'));
  const vines=paint.sample(at.div(w*1.6).add(.25)).depth(vine).rgb,plain=paint.sample(at.mul(1.1).add(.31)).depth(int(LAYERS.indexOf('ashlar'))).rgb;
  const joint=smoothstep(.002,.004,abs(edge.sub(w*.1))).mul(.55).add(.45);
  return select(uv().x.greaterThan(5),vec3(.78,.74,.66),mix(plain,rival?jasper({colour:vines,layer:vine}):vines,smoothstep(w*.1,w*.1+.003,edge)).mul(joint));
};
function colour(map,weather,rival=false,type){
  const m=marble(),baked=texture(map).rgb,shade=mix(baked.mul(1.12),pow(baked,vec3(.75)).mul(1.22),m.own),f=weathered(weather,rival),snow=roofSnow(f.grain,shelter);
  const gilt=gilding(type),shared=gilt?mix(civicPaint(),gilt.rgb,gilt.on):civicPaint();
  return snowTint(mix(shared,f.stone,m.own).mul(shade).mul(f.soaked.mul(.20).oneMinus()),snow,f.grain);
}
function dress(mat,weather){
  const m=marble(),f=weathered(weather),rgb=colour(mat.map,weather,false,mat.userData.building),gilt=gilding(mat.userData.building),light=texture(mat.map).a,snow=roofSnow(f.grain,shelter),calm=snow.max(f.sand.mul(.6)).oneMinus();
  const n=normalView,p=dFdx(positionView),q=dFdy(positionView),a=cross(q,n),b=cross(n,p),U=a.mul(m.gx.x).add(b.mul(m.gy.x)),V=a.mul(m.gx.y).add(b.mul(m.gy.y));
  const k=max(max(dot(U,U),dot(V,V)),1e-20).inverseSqrt(),slope=m.slope.mul(calm).mul(1.15);
  const facing=normalize(mix(civicNormal(gilt?calm.mul(gilt.on.oneMinus()):calm),normalize(n.add(U.mul(k).mul(slope.x)).add(V.mul(k).mul(slope.y))),m.own));mat.normalNode=facing;
  // Where the surface turns within a pixel, as at a joint seen from afar, the gloss widens instead of glittering.
  const tx=dFdx(facing),ty=dFdy(facing),turns=dot(tx,tx).add(dot(ty,ty)).mul(.5).min(.2);
  const lit=smoothstep(LIT-.6,LIT-.4,m.tile.w),rough=mix(gilt?mix(civicRoughness,gilt.rough,gilt.on):civicRoughness,m.s.b.add(f.streak.mul(.08)),m.own).sub(f.soaked.mul(.2));
  mat.roughnessNode=mix(mix(rough,float(.92),f.sand.mul(m.own)),float(.82),snow).pow2().pow2().add(turns).pow(.25).clamp(.14,.98);
  mat.metalnessNode=mix(gilt?mix(civicMetal.mul(.85),gilt.metal,gilt.on):civicMetal.mul(.85),f.sand.oneMinus().mul(metal),m.own).mul(snow.oneMinus()).mul(lit.oneMinus());
  const shine=lit.mul(mix(float(1),smoothstep(.10,.32,m.s.a).oneMinus(),m.own));      // behind a pierced screen only the holes
  const {sky,bounce,near}=mat.userData.rampart?rampartLight(shelter):buildingLight(),beat=flameTime.mul(5.1).add(positionWorld.x.mul(3)).sin().mul(.035).add(flameTime.mul(2.3).add(positionWorld.z.mul(2)).sin().mul(.05)).add(1);
  const thrown=vec3(1,.50,.17).mul(light.mul(light)).mul(1.5).add(vec3(1.0,.56,.20).mul(shine).mul(2.1)).mul(lanternPower).mul(beat);
  mat.emissiveNode=lamplight().mul(rgb.mul(.89).add(.11)).add(bounce.mul(shelter).add(near).mul(rgb)).add(thrown.mul(rgb.add(shine.mul(.35))));
  if(/^bakery/.test(mat.userData.building))mat.emissiveNode=mat.emissiveNode.add(hearthGlow(rgb,float(0)).emissive);  // the coals glow by day as well
  mat.aoNode=sky.mul(shelter).mul(mix(float(1),f.cavity,m.own));
  mat.envNode=glossySky();                                                   // polished stone mirrors a little of the sky, as the road does
}
return {layers:LAYERS,resolution,preview,detail,colour,dress,poolFloor};
}
export const SETS={ark:stones('ark',LAYERS,[214,205,186,255],true),honey:stones('honey',HONEY,[202,183,158,255],false),
  timurid:stones('timurid',TIMURID,[180,128,84,255],false,{metal:0,lapis:[1.25,1.6]})};
