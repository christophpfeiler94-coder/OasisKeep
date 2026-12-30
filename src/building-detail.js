import { faced, layeredWall } from './crown-stone.js';
import { lamplight, localLight, daylight } from './light-field.js';
import * as THREE from 'three';
import { roofSnow, snowTint } from './render-snow.js';
import { attribute, texture, positionGeometry, positionWorld, positionView, materialNormal,
  vec3, float, smoothstep, length, dFdx, dFdy, max, clamp, mix, uniform, dot, cross, normalize } from 'three/tsl';

import { glossySky } from './render-reflections.js';
import { finishes } from './surface-library.js';
import { projectedFinish, surfaceCavity } from './render-surfaces.js';
import { civicPaint, civicNormal, civicRoughness, civicMetal, civicTile, civicLayerAt } from './civic-materials.js';
import { hearthGlow } from './hearth-glow.js';
import { fortColour, dressFort } from './fort-stone.js';
import { SETS } from './ark-marble.js';
import { guided, livery, landmarkSurface, civicSurface } from './scan-buildings.js';
import { lightDirection } from './render-water.js';
import { buildingLight } from './bounce-light.js';

export const surfaceQuality = uniform(1);
export const dustAmount = uniform(.14);
export const rainAmount = uniform(0);
export const groundWetness = uniform(0);
export const outside = { dust: dustAmount, rain: rainAmount, wetness: groundWetness, day: daylight, get sun() { return lightDirection; } }; // asked for later: the water imports this file too
const p = positionGeometry, footprint = max(length(dFdx(p)), length(dFdy(p)));
const close = float(1).sub(smoothstep(.004, .022, footprint)).mul(surfaceQuality);
// Keep the painted colour and material identity of every building.
// The second layer is measured in world tiles and independent of atlas
// resolution. Sway marks the cloth pieces, including flags and awnings.
// A sheet is read once for each pixel, however many of a material's channels ask for it: they have to share the node.
const sheets=new WeakMap(),softer=new WeakMap();
const once=(known,map,make)=>{if(!known.has(map))known.set(map,make());return known.get(map);};
export const sheetOf=map=>once(sheets,map,()=>texture(map));
const paintOf=map=>once(softer,map,()=>texture(map).bias(float(-.44)));
const shown=new Map();
const wood=new Set(['stockpile']);
const stone=new Set(['dungeon','granary','stables','teafarm','chaikhana','chapel','quarry','well']);
const adobe=new Set(['bazaar','hovel']);
// covered: 1 where another surface lies over this one; there it is not read at all. It belongs to one sheet, map.
const under=new WeakMap();
function surface(f,map,covered){
  const type=f.building,key=type+(f.cloth?':cloth':''),surfaces=covered?once(under,map,()=>new Map()):shown;
  if(!surfaces.has(key)){
    const index=wood.has(type)?finishes.oak:stone.has(type)?finishes.sandstone:
      adobe.has(type)?finishes.adobe:type==='mercpost'?finishes.linen:finishes.limestone;
    const fabric=f.cloth?attribute('_sway','vec4').x.greaterThanEqual(0):null;
    const id=fabric?fabric.select(finishes.linen,index):index;
    const rate=index===finishes.linen?3.4:index===finishes.adobe?.83:index===finishes.oak?1.54:1.28;
    const swatch=projectedFinish(id,fabric?fabric.select(3.4,rate):rate,undefined,undefined,covered?.lessThan(.999));
    surfaces.set(key,swatch);
  }
  return surfaces.get(key);
}
const shelter = attribute('_shelter', 'float');
const foot = smoothstep(.015,.39,positionWorld.y).oneMinus();

// Gradients are taken on the projected surface, avoiding any dependence on
// chart tangents. Use the glTF normal underneath the microrelief.
export function microNormal(height, strength) {
  const N = materialNormal, dx = dFdx(positionView), dy = dFdy(positionView);
  const u = cross(dy, N), v = cross(N, dx);
  const det = dot(dx,u);
  const grad = u.mul(dFdx(height)).add(v.mul(dFdy(height))).mul(det.sign()).div(max(det.abs(),1e-8));
  return normalize(N.sub(clamp(grad.mul(strength),-.27,.27).mul(close)));
}
function ceramic(rgb) {
  // Glazed turquoise tiles are smoother than ochre stone. Metal trim has
  // a warm, concentrated highlight. Muted plaster stays matte.
  return smoothstep(.036,.235, rgb.b.max(rgb.g).sub(rgb.r)).mul(.88);
}
function tint(col, layer, fade) {
  const shade = foot.mul(.20).add(shelter.oneMinus().mul(.19));
  const dust = foot.mul(dustAmount).mul(layer.r.add(.33));
  const base = col.mul(shade.oneMinus()).mul(layer.r.sub(.5).mul(fade).add(1));
  const soaked=rainAmount.max(foot.mul(groundWetness));
  const surface=mix(base,vec3(.39,.227,.107),dust.mul(.46)).mul(soaked.mul(.15).oneMinus());
  return snowTint(surface,roofSnow(layer.r,shelter),layer.r);
}
// The painted buildings whose surfaces are laid with scans (src/scan-buildings.js).
const laid=(map,flags)=>guided(map,flags.building,{outside,open:shelter,close},!!flags.team);
// How much of a spot is masonry, for a building that gets a new face (crown-stone.js).
export const masonryOf=(map,flags)=>flags.guide?laid(map,flags).wall:flags.tiled?layeredWall():float(1);
export function buildingColor(map,flags) {
  if(flags.fort)return fortColour(map,outside,flags.building);
  if(flags.marble)return SETS[flags.marble].colour(map,outside,flags.team);
  if(flags.guide){
    const s=laid(map,flags),detail=surface(flags,map,s.on).sample,kept=tint(s.paint,detail,close.mul(.5).add(.06));
    return mix(kept,snowTint(s.rgb.mul(shelter.oneMinus().mul(.19).oneMinus()),roofSnow(s.height,shelter),s.height),s.on);
  }
  if(flags.scans){
    const s=swapped(flags.building,!!flags.team),{rgb:sheet,own}=swappedPaint(map,s,flags.building),rgb=flags.team?livery(sheet):sheet,detail=surface(flags,map,s.on.mul(own)).sample,h=mix(detail.r,s.height,s.on);
    return mix(tint(rgb,detail,close.mul(.35).add(.05)),snowTint(rgb,roofSnow(h,shelter),h),s.on.mul(own));
  }
  const detail=surface(flags).sample;
  if(flags.tiled)return tint(GLOWS.has(flags.building)?forgePaint(map).paint:tiledPaint(map),detail,close.mul(.35).add(.05));
  const color = paintOf(map).rgb;
  const contrast = clamp(color.sub(texture(map).bias(float(1)).rgb), -.07, .07);
  return tint(color.add(contrast.mul(.44).mul(close)).max(0), detail, close.mul(.77).add(.08));
}
// The far side alone would cast a shadow that starts a step behind a low wall, with a strip of lit sand between: the yard would
// seem to float. Both sides are drawn into the shadow map, so the shadow starts at the foot.
export function dressBuilding(mat) {
  mat.shadowSide = THREE.DoubleSide;
  if(mat.userData.fort)return dressFort(mat,outside);
  if(mat.userData.marble)return SETS[mat.userData.marble].dress(mat,outside);
  if(mat.userData.scans)return dressSwapped(mat);
  if(mat.userData.tiled)return dressCivic(mat);
  if(mat.userData.guide)return dressScanned(mat);
  const rgb = sheetOf(mat.map).rgb, glaze = mat.userData.building==='mercpost' ? float(0) : mat.userData.cloth ?
    ceramic(rgb).mul(attribute('_sway','vec4').x.lessThan(0).select(1,0)) : ceramic(rgb); // blue cloth is not glazed tile
  const swatch=surface(mat.userData),detail=swatch.sample;
  mat.normalNode = swatch.normal(close.mul(.51));
  const cap=roofSnow(detail.r,shelter);
  mat.roughnessNode = mix(clamp(detail.a.mul(.55).add(.36).sub(glaze.mul(.39)).sub(rainAmount.mul(.22)), .25,.98),.82,cap);
  mat.metalnessNode = glaze.mul(.105).mul(cap.oneMinus());
  const {sky,bounce,near}=buildingLight();
  mat.emissiveNode = lamplight().mul(rgb.mul(.89).add(.11)).add(bounce.mul(shelter).add(near).mul(rgb));
  mat.aoNode = sky.mul(shelter).mul(surfaceCavity(detail)).mul(foot.mul(.16).oneMinus());
}
function dressScanned(mat) {
  const s=laid(mat.map,mat.userData),swatch=surface(mat.userData,mat.map,s.on),detail=swatch.sample,cap=roofSnow(s.height,shelter);
  const kept=ceramic(s.paint).mul(mat.userData.cloth?attribute('_sway','vec4').x.lessThan(0).select(1,0):1);
  const carved=microNormal(s.line.min(1.15).mul(.006),1);                                  // joints and edges of the paint, pressed into the surface
  mat.normalNode=mix(swatch.normal(close.mul(.51)),s.normal(close.mul(.85).add(.1).mul(cap.oneMinus()),carved),s.on).normalize();
  const rough=mix(clamp(detail.a.mul(.55).add(.36).sub(kept.mul(.39)).sub(rainAmount.mul(.22)),.25,.98),s.rough,s.on);
  mat.roughnessNode=mix(rough,.82,cap);
  mat.metalnessNode=mix(kept.mul(.105),s.metal,s.on).mul(cap.oneMinus());
  const rgb=mix(s.paint,s.rgb,s.on),{sky,bounce,near}=buildingLight();
  mat.emissiveNode=lamplight().mul(rgb.mul(.89).add(.11)).add(bounce.mul(shelter).add(near).mul(rgb));
  mat.aoNode=sky.mul(shelter).mul(mix(surfaceCavity(detail),s.hollow,s.on)).mul(foot.mul(.16).oneMinus());
  mat.envNode=glossySky();
}
// Repeating materials are sharp by themselves; their sheet is the baked shade. Where its alpha is 0 the sheet is the paint
// itself: the keep's banners, carvings and timber (tools/citadel/keep_dress.py).
function tiledPaint(map){
  const sheet=sheetOf(map);
  return sheet.rgb.mul(mix(vec3(1),civicPaint(),sheet.a));
}
// In the sheets of the forge, the iron mine, the garden, the bakery, the market, the bathhouse and the keep the alpha is the firelight or lamplight that falls there (src/hearth-glow.js).
const GLOWS=new Set(['blacksmith','ironmine','spearmaker','siegeworks','garden','keep','bakery','market','bathhouse']);
function forgePaint(map,paint=civicPaint()){
  const sheet=sheetOf(map);
  return hearthGlow(sheet.rgb.mul(1.43).mul(paint),sheet.a); // clean material stands at .7 there
}
function dressCivic(mat) {
  const fire=GLOWS.has(mat.userData.building)?forgePaint(mat.map):null;
  const rgb=fire?fire.paint:tiledPaint(mat.map),own=fire?float(1):sheetOf(mat.map).a,swatch=surface(mat.userData),detail=swatch.sample;
  mat.normalNode=swatch.normal(close.mul(.22),civicNormal(own));
  const cap=roofSnow(detail.r,shelter);
  mat.roughnessNode=mix(clamp(mix(float(.82),civicRoughness,own).add(detail.a.sub(.7).mul(.3)).sub(rainAmount.mul(.22)),.2,.98),.82,cap);
  mat.metalnessNode=civicMetal.mul(.85).mul(own).mul(cap.oneMinus());
  const {sky,bounce,near}=buildingLight();
  const glow=lamplight().mul(rgb.mul(.89).add(.11)).add(bounce.mul(shelter).add(near).mul(rgb));
  mat.emissiveNode=fire?glow.add(fire.emissive):glow;
  mat.aoNode=sky.mul(shelter).mul(foot.mul(.16).oneMinus());
  mat.envNode=glossySky(); // metal needs something to mirror
}
// A building of the civic layers with scans in their place (src/scan-buildings.js); the baked shade stays as it is.
const swaps=new Map();
function swapped(type,team=false){
  const key=type+team;
  if(!swaps.has(key))swaps.set(key,civicSurface(civicLayerAt,civicTile,{rgb:civicPaint(),rough:civicRoughness,metal:civicMetal},{outside,open:shelter,type,team}));
  return swaps.get(key);
}
function swappedPaint(map,s,type){                                             // own: 0 where the sheet is the paint itself
  if(GLOWS.has(type)){const fire=forgePaint(map,s.rgb);return {rgb:fire.paint,own:float(1),fire};}
  const sheet=sheetOf(map);return {rgb:sheet.rgb.mul(mix(vec3(1),s.rgb,sheet.a)),own:sheet.a};
}
function dressSwapped(mat){
  const s=swapped(mat.userData.building),{rgb,own,fire}=swappedPaint(mat.map,s,mat.userData.building),cap=roofSnow(s.height,shelter);
  mat.normalNode=civicNormal(own.mul(cap.oneMinus()),s);
  mat.roughnessNode=mix(mix(float(.82),s.rough,own),.82,cap);
  mat.metalnessNode=s.metal.mul(own).mul(cap.oneMinus());
  const {sky,bounce,near}=buildingLight();
  const glow=lamplight().mul(rgb.mul(.89).add(.11)).add(bounce.mul(shelter).add(near).mul(rgb));
  mat.emissiveNode=fire?glow.add(fire.emissive):glow;
  mat.aoNode=sky.mul(shelter).mul(mix(float(1),s.hollow,own)).mul(foot.mul(.16).oneMinus());
  mat.envNode=glossySky();
}
export function masonryMaterial(baked=false) {
  const mat = new THREE.MeshStandardNodeMaterial({shadowSide:THREE.DoubleSide});
  const color = attribute('color','vec3'), glaze = ceramic(color);
  const metal = smoothstep(.24,.47,color.r.sub(color.g)).mul(smoothstep(.2,.36,color.g.sub(color.b)));
  const paint = mix(color.mul(vec3(.82,.77,.71)), color.mul(vec3(.45,.55,.72)), glaze);
  const swatch=projectedFinish(baked?finishes.sandstone:finishes.limestone,baked?.91:1.6);
  const ashlar=swatch.sample;
  const colour = tint(paint,ashlar,close.mul(.76).add(.45)).mul(surfaceCavity(ashlar));
  mat.colorNode = baked ? faced(colour) : colour;
  const cap=roofSnow(ashlar.r,shelter);
  mat.roughnessNode = mix(clamp(ashlar.a.sub(glaze.mul(.48)).sub(rainAmount.mul(.21)).sub(metal.mul(.35)), .26,.98),.82,cap);
  mat.metalnessNode = metal.mul(.59).add(glaze.mul(.13)).mul(cap.oneMinus());
  mat.normalNode = swatch.normal(close.mul(.81));
  const {sky,bounce}=localLight();
  mat.emissiveNode = lamplight().add(bounce.mul(shelter)).mul(paint);
  if(baked){
    const bounced=attribute('_bounce','vec3').mul(paint).mul(daylight.mul(.85).add(.15)).mul(sky);
    mat.emissiveNode=mat.emissiveNode.add(bounced);
  }
  mat.aoNode = sky.mul(shelter).mul(surfaceCavity(ashlar));
  return mat;
}
// The aqueducts and their lifting gear in the same scans: `_scan` names the material of every part (src/aqueduct-kit.js).
export function waterworksMaterial(){
  const mat=new THREE.MeshStandardNodeMaterial({shadowSide:THREE.DoubleSide}),s=landmarkSurface({},{outside,open:shelter}),cap=roofSnow(s.height,shelter);
  const {sky,bounce}=localLight();
  mat.colorNode=snowTint(s.rgb.mul(shelter.oneMinus().mul(.22).oneMinus()),cap,s.height);
  mat.roughnessNode=mix(s.rough,.82,cap);
  mat.normalNode=s.normal(close.mul(.85).add(.1).mul(cap.oneMinus()));
  mat.emissiveNode=lamplight().add(bounce.mul(shelter)).mul(s.rgb);
  mat.aoNode=sky.mul(shelter).mul(s.hollow);
  mat.envNode=glossySky();
  return mat;
}
// The same in the stone of the keep's upper levels. Nothing is baked for them: the shade is the shelter's.
export function waterworksStone(level,rival){
  const set=SETS[level>2?'ark':'honey'],mat=new THREE.MeshStandardNodeMaterial({shadowSide:THREE.DoubleSide});
  const bare=new THREE.DataTexture(new Uint8Array([225,225,225,0]),1,1);bare.colorSpace=THREE.SRGBColorSpace;bare.needsUpdate=true;
  mat.map=bare;mat.userData.rampart=true;set.dress(mat,outside);mat.colorNode=set.colour(bare,outside,rival);
  return mat;
}
// The dynasty landmarks in scanned brick, wood and metal (src/scan-buildings.js).
export function landmarkMaterial(plan){
  const mat=new THREE.MeshStandardNodeMaterial({shadowSide:THREE.DoubleSide}),s=landmarkSurface(plan,{outside,open:shelter}),cap=roofSnow(s.height,shelter);
  const {sky,bounce}=localLight(),indirect=attribute('_bounce','vec3').mul(daylight.mul(.85).add(.15)).mul(sky);
  mat.colorNode=snowTint(faced(s.rgb).mul(shelter.oneMinus().mul(.16).oneMinus()),cap,s.height);
  mat.roughnessNode=mix(s.rough,.82,cap);
  mat.metalnessNode=s.metal.mul(cap.oneMinus());
  mat.normalNode=s.normal(close.mul(.85).add(.1).mul(cap.oneMinus()));
  mat.emissiveNode=lamplight().add(bounce.mul(shelter)).add(indirect).mul(s.rgb);
  mat.aoNode=sky.mul(shelter).mul(s.hollow);
  mat.envNode=glossySky();
  return mat;
}
