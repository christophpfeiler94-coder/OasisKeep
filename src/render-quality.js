// Project the longest side in drawing-buffer pixels. Wider hysteresis than one
// dynamic-resolution step prevents switching back and forth during a zoom.
export function buildingLevel(pixels, previous = 0) {
  if (pixels >= (previous === 0 ? 310 : 370)) return 0;
  if (pixels >= (previous === 2 ? 155 : 125)) return 1;
  return 2;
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
