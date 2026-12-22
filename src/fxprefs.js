// Look-only preferences shared by the renderer, the HUD and the sound (Options > Graphics). They never touch the simulation,
// so they can differ between the players of one online battle.
let weather = true; try { weather = localStorage.getItem('oasiskeep.weather') !== 'off'; } catch (e) { /* storage blocked */ }
// weather effects: the sandstorm's dust veil over the view, the dust whirling through it and its howling wind. Off: the
// storm still happens (bowmen see less, work is slower, the message still comes), it just isn't drawn or heard.
export const weatherFx = () => weather;
export function setWeatherFx(on) { weather = !!on; try { localStorage.setItem('oasiskeep.weather', on ? 'on' : 'off'); } catch (e) { /* storage blocked */ } }

export const LIGHT = ['Cycle','Daylight','Sunset','Moonlight'];
let sky = 'Cycle';
try { const stored = localStorage.getItem('oasiskeep.lighting'); if (LIGHT.includes(stored)) sky = stored; } catch {}
export const lighting = () => sky;
export function setLighting(value) {
  if (!LIGHT.includes(value)) return;
  sky = value;
  try { localStorage.setItem('oasiskeep.lighting',sky); } catch {}
}
const ease = (lo,hi,x) => {
  const u=Math.max(0,Math.min(1,(x-lo)/(hi-lo))); return u*u*(3-2*u);
};
// Daylight lasts longest. The brief night favours contrast over darkness.
// This is entirely visual. A player can hold a favourite hour in the options.
export function skyAt(time, mode=sky) {
  const phase = mode === 'Daylight' ? 0 : mode === 'Sunset' ? .29 : mode === 'Moonlight' ? .5 : ((time+4)%360)/360;
  const a=phase*2*Math.PI;
  const elevation = Math.cos(a)*.67+.26;
  const day = ease(-.23,.12,elevation), warm=1-ease(.004,.56, Math.abs(elevation));
  return { phase, day, warm, lamps:1-ease(-.04,.24,elevation),
    azimuth:-.98-.92*Math.sin(a), height:.35+.55*ease(-.02,.92,elevation)+.38*(1-day) };
}

// A shower lasts 24 simulation seconds. Shallow depressions keep their water
// for a little while after the drops stop, including when a save is loaded.
export function moisture(time,rainUntil,enabled=true) {
  if(!enabled || !(rainUntil>0))return 0;
  const left=rainUntil-time;
  return ease(0,6,24-left)*ease(-28,0,left);
}

// Short exposures by default. Camera effects never change photo exports,
// aim points or fonts. Disabling weather also turns off heat refraction.
export const SHUTTERS=['Off','Subtle','Cinema'];
export const MIRAGE=['Auto','On','Off'];
const read=(key,list)=>{
  try{const v=localStorage.getItem('oasiskeep.'+key);if(list.includes(v))return v;}catch{}
  return list[0];
};
let exposure=read('shutter',SHUTTERS),shimmer=read('mirage',MIRAGE);
export const shutterMode=()=>exposure;
export const mirageMode=()=>shimmer;
export function motionPrefs(shutter,mirage){
  if(SHUTTERS.includes(shutter))exposure=shutter;
  if(MIRAGE.includes(mirage))shimmer=mirage;
  try{
    localStorage.setItem('oasiskeep.shutter',exposure);
    localStorage.setItem('oasiskeep.mirage',shimmer);
  }catch{}
}
// How much dust, smoke and sparks the player wants. Auto follows the graphics profile. Large fires always show.
export const PARTICLES=['Auto','Few','Off'];
let particles=read('particles',PARTICLES);
export const particleMode=()=>particles;
export function setParticles(mode){
  if(!PARTICLES.includes(mode))return;
  particles=mode;try{localStorage.setItem('oasiskeep.particles',mode);}catch{}
}
export function cameraEffects(profile,still,limited){
  const shift=weather&&shimmer!=='Off'&&(shimmer==='On'||['Cinematic','Ultra'].includes(profile));
  return {blur:still||limited?0:exposure==='Cinema'?.5:exposure==='Subtle'?.22:0,
    heat:!still&&!limited&&shift};
}
export function risingHeat(hour,season,wet,cloud,storm,snow){
  return hour.day*ease(.62,.85,hour.height)*[.62,1,.48,.12][season]*
    (1-wet)*(1-cloud)*(1-storm)*(1-snow);
}
