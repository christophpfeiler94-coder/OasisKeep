// Project the longest side in drawing-buffer pixels. Wider hysteresis than one
// dynamic-resolution step prevents switching back and forth during a zoom.
export function buildingLevel(pixels, previous = 0) {
  if (pixels >= (previous === 0 ? 310 : 370)) return 0;
  if (pixels >= (previous === 2 ? 155 : 125)) return 1;
  return 2;
}

// Ultra's own levels, by how many pixels wide the building is drawn at most (src/building-worker.js makes them): 1 is the first of
// them, 0 none. A building keeps its level a little past the border, so that it does not flicker between two.
// They keep the shape, not the paint and the soft shade between corners: above 190 pixels domes, flags and friezes are seen to smear.
export const AFAR=[190,110,60];
export function afarLevel(pixels, previous = 0) {
  for(let i=AFAR.length-1;i>=0;i--)if(pixels<AFAR[i]*(previous>i?1:.92))return i+1;
  return 0;
}
// Of the usual shape and Ultra's own the one with fewer triangles.
export function lighter(md, level, afar) {
  const usual=md.lods?.[level]||md.geo,own=afar?md.afar?.[afar-1]:null;
  return own&&own.index.count<usual.index.count?own:usual;
}

// Limit supersampling to a UHD pixel budget, preserving native density on
// larger monitors and the canvas aspect ratio on ultrawide displays.
export function sharpRatio(width, height, density) {
  return Math.max(density, Math.min(3, Math.sqrt(3840 * 2160 / (width * height))));
}

export const AO_MODES=['Auto','High','Cinematic','Off'];
export function aoSettings(mode, pixels, low=false) {
  if (mode==='Off' || low && mode==='Auto') return null;
  const [resolution,samples,maxPixels]=mode==='Cinematic'?[1,30,6220800]:
    mode==='High'?[.75,18,3686400]:[.5,9,1474560];
  return {resolution:Math.min(resolution,Math.sqrt(maxPixels/Math.max(1,pixels))),samples};
}

export const TERRAIN_LAYERS=['sand','grass','rock','mud','water','road','wadi','farm'];
// Each layer retains a small mip chain. Charge four 2K slots for the 4K
// desert. Hysteresis spans one DRS step to avoid churn while zooming.
export function textureBudget(ppu,low,ultra,current=0) {
  if(low)return 0;
  if(ultra)return 11;
  if(ppu>(current>=9?105:124))return 9;
  return ppu>(current>0?60:76)?6:0;
}
export function textureRequests(budget,cam,a,b,w,h,previous=[]) {
  if(!budget)return [];
  const radius=Math.min(Math.max(5,Math.ceil(cam.dist*1.13)),Math.max(w,h));
  const score={sand:1,grass:0,rock:0,mud:0,water:0,road:0,wadi:0,farm:0};
  for(let y=Math.max(0,Math.floor(cam.y-radius));y<Math.min(h,cam.y+radius);y++)
    for(let x=Math.max(0,Math.floor(cam.x-radius));x<Math.min(w,cam.x+radius);x++) {
      const i=4*(y*w+x);
      const r=1/(1+((x+.5-cam.x)**2+(y+.5-cam.y)**2)*.18);
      score.grass+=a[i]*r;score.rock+=a[i+1]*r;score.mud+=a[i+2]*r;
      score.water+=a[i+3]*r*1.6;score.road+=b[i]*r;score.wadi+=b[i+1]*r;score.farm+=b[i+2]*r;
    }
  for(const key of previous)score[key]*=1.35;
  const order=TERRAIN_LAYERS.slice(1).filter(k=>score[k]>0).sort((a,b)=>score[b]-score[a]);
  return ['sand',...order.slice(0,budget-4)];
}

// Quality profiles tune GPU work independently of simulation and picking.
// All but the explicit Max detail override keep screen-space model LODs.
export const PROFILES={
  Auto:     {resolution:'auto',  shadows:'auto',shadowSize:4096,ao:'Auto',     grade:true, lod:1,   mirror:512, reflectTo:22,particles:1,   description:'Adjusts resolution as the battle grows.'},
  Low:      {resolution:'1080p', shadows:'off', shadowSize:1024,ao:'Off',      grade:false,lod:.68, mirror:0,   reflectTo:0, particles:.45, description:'Up to 1080p. Light models, compact textures and sky reflections.'},
  Medium:   {resolution:'1440p', shadows:'auto',shadowSize:2048,ao:'Off',      grade:true, lod:.86, mirror:384, reflectTo:16,particles:.70, description:'Up to 1440p. Local reflections and 2K sun shadows.'},
  High:     {resolution:'smooth',shadows:'on',  shadowSize:4096,ao:'Auto',     grade:true, lod:1.04,mirror:640, reflectTo:24,particles:1,   description:'Up to native resolution, a little less while frames come late. Contact shadows and higher detail nearby.'},
  Ultra:    {resolution:'sharp', shadows:'on',  shadowSize:4096,ao:'High',     grade:true, lod:1.22,mirror:1024,reflectTo:32,particles:1,   description:'Up to 4K. Two shadow cascades, high GTAO and detailed reflections.'},
  Cinematic:{resolution:'sharp', shadows:'on',  shadowSize:4096,ao:'Cinematic',grade:true, lod:1.46,mirror:1536,reflectTo:40,particles:1,   description:'Full textures, three shadow cascades, screen traces and bloom. Demanding at 4K.'},
};
export const RESOLUTIONS=['auto','smooth','native','1080p','1440p','sharp'];
export function fixedRatio(width,height,density,mode) {
  if(mode==='sharp')return sharpRatio(width,height,density);
  if(mode==='native'||mode==='smooth')return density;                    // smooth: the most it may take (steady.js)
  const pixels=mode==='1080p'?1920*1080:2560*1440;
  return Math.min(density,Math.sqrt(pixels/Math.max(1,width*height)));
}
export function reflectionSize(profile,dist,low,max) {
  if (low || dist>40)return 0;
  if (max)return Math.max(1024,profile.mirror);
  return dist<profile.reflectTo?profile.mirror:0;
}
export function profileMatch(profile,settings) {
  return ['resolution','shadows','ao','grade'].every(key=>settings[key]===profile[key]) && settings.detail==='auto';
}

// Keep the highest sampling density around the point of interest, even
// when changing the lens. Dropping far-map resolution saves depth memory.
export const cascadePixels=profile=>profile==='Cinematic'?[4096,4096,2048]:
  profile==='Ultra'?[4096,2048]:[];
export function splits(zoom,layers){
  const front=Math.max(9,Math.min(80,zoom)*1.25);
  const mid=Math.min(110,front*1.7+6);
  const far=Math.min(160,front*2.35+26);
  return layers===2?[front,far]:[front,mid,far];
}

export function plantLevel(height,previous=0) {
  if(height>(previous===0?94:126))return 0;
  if(height>(previous===2?39:28))return 1;
  return 2;
}

export const AA_METHODS=['Auto','MSAA','SMAA','FXAA','TAA','FSR 1','TAAU','Off'];
export const LIGHT_PASSES=['Auto','Off','SSGI','SSR','Both'];
export function effects(profile,aa,light,still=false,low=false){
  if(!LIGHT_PASSES.includes(light))light='Auto';
  if(!AA_METHODS.includes(aa))aa='Auto';
  if(light==='Auto')light=profile==='Cinematic'&&!low?'Both':'Off';
  if(aa==='Auto')aa=light==='Off'?'MSAA':'SMAA';
  // A single photo has no motion history. Render every pixel at its output
  // resolution, even when the interactive view uses an upscaler.
  if(still&&['TAA','TAAU','FSR 1'].includes(aa))aa='MSAA';
  return {aa,light,bounce:light==='Both'||light==='SSGI',mirror:light==='Both'||light==='SSR',
    temporal:aa==='TAA'||aa==='TAAU',scale:['FSR 1','TAAU'].includes(aa)?.75:1,
    samples:aa==='MSAA'?4:0};
}
