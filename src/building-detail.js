import { lamplight, localLight, daylight } from './light-field.js';
import * as THREE from 'three';
import { roofSnow, snowTint } from './render-snow.js';
import { attribute, texture, positionGeometry, positionWorld, positionView, materialNormal,
  vec3, float, smoothstep, length, dFdx, dFdy, max, clamp, mix, uniform, dot, cross, normalize } from 'three/tsl';

import { glossySky } from './render-reflections.js';
import { finishes } from './surface-library.js';
import { projectedFinish, surfaceCavity } from './render-surfaces.js';
import { civicPaint, civicNormal, civicRoughness, civicMetal } from './civic-materials.js';
import { hearthGlow } from './hearth-glow.js';
import { fortColour, dressFort } from './fort-stone.js';
import { SETS } from './ark-marble.js';
import { lightDirection } from './render-water.js';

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
const surfaces=new Map();
const wood=new Set(['siegeworks','spearmaker','stockpile']);
const stone=new Set(['market','dungeon','granary','stables','teafarm','chaikhana','chapel','quarry','well']);
const adobe=new Set(['shahizinda','bazaar','kalyan','wheatfarm','hovel','hovel2','hovel3']);
function surface(f){
  const type=f.building,key=type+(f.cloth?':cloth':'');
  if(!surfaces.has(key)){
    const index=wood.has(type)?finishes.oak:stone.has(type)?finishes.sandstone:
      adobe.has(type)?finishes.adobe:type==='mercpost'?finishes.linen:finishes.limestone;
    const fabric=f.cloth?attribute('_sway','vec4').x.greaterThanEqual(0):null;
    const id=fabric?fabric.select(finishes.linen,index):index;
    const rate=index===finishes.linen?3.4:index===finishes.adobe?.83:index===finishes.oak?1.54:1.28;
    const swatch=projectedFinish(id,fabric?fabric.select(3.4,rate):rate);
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
export function buildingColor(map,flags) {
  if(flags.fort)return fortColour(map,outside);
  if(flags.marble)return SETS[flags.marble].colour(map,outside,flags.team);
  const detail=surface(flags).sample;
  if(flags.tiled)return tint(GLOWS.has(flags.building)?forgePaint(map).paint:tiledPaint(map),detail,close.mul(.35).add(.05));
  const color = texture(map).bias(float(-.44)).rgb;
  const contrast = clamp(color.sub(texture(map).bias(float(1)).rgb), -.07, .07);
  return tint(color.add(contrast.mul(.44).mul(close)).max(0), detail, close.mul(.77).add(.08));
}
// The far side alone would cast a shadow that starts a step behind a low wall, with a strip of lit sand between: the yard would
// seem to float. Both sides are drawn into the shadow map, so the shadow starts at the foot.
export function dressBuilding(mat) {
  mat.shadowSide = THREE.DoubleSide;
  if(mat.userData.fort)return dressFort(mat,outside);
  if(mat.userData.marble)return SETS[mat.userData.marble].dress(mat,outside);
  if(mat.userData.tiled)return dressCivic(mat);
  const rgb = texture(mat.map).rgb, glaze = mat.userData.building==='mercpost' ? float(0) : mat.userData.cloth ?
    ceramic(rgb).mul(attribute('_sway','vec4').x.lessThan(0).select(1,0)) : ceramic(rgb); // blue cloth is not glazed tile
  const swatch=surface(mat.userData),detail=swatch.sample;
  mat.normalNode = swatch.normal(close.mul(.51));
  const cap=roofSnow(detail.r,shelter);
  mat.roughnessNode = mix(clamp(detail.a.mul(.55).add(.36).sub(glaze.mul(.39)).sub(rainAmount.mul(.22)), .25,.98),.82,cap);
  mat.metalnessNode = glaze.mul(.105).mul(cap.oneMinus());
  const {sky,bounce}=localLight();
  mat.emissiveNode = lamplight().mul(rgb.mul(.89).add(.11)).add(bounce.mul(rgb).mul(shelter));
  mat.aoNode = sky.mul(shelter).mul(surfaceCavity(detail)).mul(foot.mul(.16).oneMinus());
}
// Repeating materials are sharp by themselves; their sheet is the baked shade. Where its alpha is 0 the sheet is the paint
// itself: the keep's banners, carvings and timber (tools/citadel/keep_dress.py).
function tiledPaint(map){
  const sheet=texture(map);
  return sheet.rgb.mul(mix(vec3(1),civicPaint(),sheet.a));
}
// In the sheets of the forge and the iron mine the alpha is the firelight or lamplight that falls there (src/hearth-glow.js).
const GLOWS=new Set(['blacksmith','ironmine']);
function forgePaint(map){
  const sheet=texture(map);
  return hearthGlow(sheet.rgb.mul(1.43).mul(civicPaint()),sheet.a); // clean material stands at .7 there
}
function dressCivic(mat) {
  const fire=GLOWS.has(mat.userData.building)?forgePaint(mat.map):null;
  const rgb=fire?fire.paint:tiledPaint(mat.map),own=fire?float(1):texture(mat.map).a,swatch=surface(mat.userData),detail=swatch.sample;
  mat.normalNode=swatch.normal(close.mul(.22),civicNormal(own));
  const cap=roofSnow(detail.r,shelter);
  mat.roughnessNode=mix(clamp(mix(float(.82),civicRoughness,own).add(detail.a.sub(.7).mul(.3)).sub(rainAmount.mul(.22)),.2,.98),.82,cap);
  mat.metalnessNode=civicMetal.mul(.85).mul(own).mul(cap.oneMinus());
  const {sky,bounce}=localLight();
  const glow=lamplight().mul(rgb.mul(.89).add(.11)).add(bounce.mul(rgb).mul(shelter));
  mat.emissiveNode=fire?glow.add(fire.emissive):glow;
  mat.aoNode=sky.mul(shelter).mul(foot.mul(.16).oneMinus());
  mat.envNode=glossySky(); // metal needs something to mirror
}
export function masonryMaterial(baked=false) {
  const mat = new THREE.MeshStandardNodeMaterial({shadowSide:THREE.DoubleSide});
  const color = attribute('color','vec3'), glaze = ceramic(color);
  const metal = smoothstep(.24,.47,color.r.sub(color.g)).mul(smoothstep(.2,.36,color.g.sub(color.b)));
  const paint = mix(color.mul(vec3(.82,.77,.71)), color.mul(vec3(.45,.55,.72)), glaze);
  const swatch=projectedFinish(baked?finishes.sandstone:finishes.limestone,baked?.91:1.6);
  const ashlar=swatch.sample;
  mat.colorNode = tint(paint,ashlar,close.mul(.76).add(.45)).mul(surfaceCavity(ashlar));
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
