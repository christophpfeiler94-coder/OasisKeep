// The two graphics modes. High Fidelity is the game's own look with all its presets and switches. Ultra Fidelity is a second
// set of materials, light and scenery (src/ultra/), fetched the first time it is chosen. Nothing here reaches the simulation.
export const FIDELITY=['high','ultra'];
export const FIDELITY_TEXT={
  high:'The full game picture, tuned to run smoothly on most computers.',
  ultra:'New surfaces on soldiers, buildings and ground, denser growth, deeper light and shadow. For strong graphics cards.',
};
// What can be tuned within Ultra. The first value of each is the default.
export const ULTRA_CHOICES={
  scale:['smooth','native','1440p','1080p','sharp'],
  shadows:['high','ultra','medium','off'],
  ao:['medium','high','ultra','off'],
  vegetation:['high','ultra','medium'],
  effects:['high','medium'],
};
export const ULTRA_LABELS={scale:'Render resolution',shadows:'Shadows',ao:'Ambient occlusion',vegetation:'Vegetation',effects:'Effects'};
const KEY='oasiskeep.fidelity',TUNE='oasiskeep.ultra';
const store=()=>{try{return globalThis.localStorage||null;}catch{return null;}};
export function savedFidelity(s=store()){
  try{const v=s?.getItem(KEY);return FIDELITY.includes(v)?v:'high';}catch{return 'high';}
}
export function saveFidelity(mode,s=store()){
  if(!FIDELITY.includes(mode))return;
  try{s?.setItem(KEY,mode);}catch{}
}
export function ultraOptions(raw){
  const out={};
  for(const k in ULTRA_CHOICES)out[k]=ULTRA_CHOICES[k].includes(raw?.[k])?raw[k]:ULTRA_CHOICES[k][0];
  return out;
}
export function savedUltra(s=store()){
  try{return ultraOptions(JSON.parse(s?.getItem(TUNE)||'null'));}catch{return ultraOptions();}
}
export function saveUltra(options,s=store()){
  try{s?.setItem(TUNE,JSON.stringify(ultraOptions(options)));}catch{}
}
// Can this machine draw Ultra? An empty answer means yes, otherwise the reason to show.
export function ultraBlocked({webgpu,software=false,textureSize=0,memory=8,mobile=false}={}){
  if(!webgpu)return 'Ultra needs the WebGPU renderer, which this browser or graphics card does not offer.';
  if(software)return 'Ultra needs a graphics card. This browser is drawing on the processor.';
  if(textureSize&&textureSize<8192)return 'Ultra needs a graphics card that takes 8K textures.';
  if(mobile||memory<4)return 'Ultra needs more graphics memory than this device has.';
  return '';
}
// The same shape as a preset of render-quality.js, so that the renderer reads it in the same places.
export function ultraQuality(o=ultraOptions()){
  const plants={medium:1.05,high:1.22,ultra:1.6}[o.vegetation];
  return {resolution:o.scale,shadows:o.shadows==='off'?'off':'on',shadowSize:4096,ao:{off:'Off',medium:'Auto',high:'High',ultra:'Cinematic'}[o.ao],grade:true,
    lod:plants,mirror:768,reflectTo:30,particles:1,description:FIDELITY_TEXT.ultra};
}
// Off keeps the maps of high, so that turning shadows off and on again builds nothing new.
export const ultraCascades=o=>({off:[3072,2048],medium:[2048,2048],high:[3072,2048],ultra:[4096,4096,2048]})[o.shadows];
// The pixel ratio Ultra begins with on a dense screen, before the first frames are measured.
export const ultraStart=(width,height,least=0)=>Math.max(least,Math.sqrt(2.1e6/Math.max(1,width*height)));
// The fewest pixels Ultra may fall back to while frames come late. Lower than High's: at the lake .8 of the pixel ratio saves about 4 of 20 ms.
export const ultraFloor=density=>density>1?.8:.75;
// Milliseconds the graphics card worked on a frame. Cards that draw in tiles (Apple's) run the passes of a frame at once, and each pass
// reports nearly the whole frame: the sum is then many times longer than the frame lasted, and the longest pass is the truth.
export function cardTime(sum,passes,frame){
  if(!(sum>frame*1.3)||!passes)return sum;
  let most=0;for(const ms of passes)if(ms>most)most=ms;
  return most||sum;
}
