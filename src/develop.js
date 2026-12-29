// The sums behind a developed picture (src/darkroom.js): where each sample looks from, where its light comes from. No Three, no DOM.
export const SAMPLES=400;                                      // one direction of light, one spot on the sun and one shift of the camera each
export const LAYERS=4;                                         // surfaces kept one behind the other along a direction
const fract=x=>x-Math.floor(x);
// Evenly spread pairs, whatever the count (Roberts' R2 sequence). Each use takes its own start.
export const spread=(i,shift=0)=>[fract(.5+shift+i*.7548776662466927),fract(.5+shift*1.7+i*.5698402909980532)];
// Lines through the scene, each named by its upper end. Every direction of the half sphere is equally likely, so a surface that sees
// light of strength L along it gets 2*L*cos (times its own colour) on average. Flat along the ground there is nothing to be found.
export function skyward(i){
  const [u,v]=spread(i),y=.03+.97*u,r=Math.sqrt(1-y*y),a=v*2*Math.PI;
  return [r*Math.cos(a),y,r*Math.sin(a)];
}
const disc=(u,v)=>{const r=Math.sqrt(u),a=v*2*Math.PI;return [r*Math.cos(a),r*Math.sin(a)];};
// The sun is half a degree wide: that is what makes shadows softer the further they fall.
export const SUN=.00465;
export function sunward([x,y,z],i,size=SUN){
  const l=Math.hypot(x,y,z),d=[x/l,y/l,z/l],[a,b]=disc(...spread(i,.37)).map(v=>v*size);
  const h=Math.hypot(d[0],d[2])||1,s=h<1e-6||d[0]===0&&d[2]===0?[1,0,0]:[d[2]/h,0,-d[0]/h];
  const t=[d[1]*s[2]-d[2]*s[1],d[2]*s[0]-d[0]*s[2],d[0]*s[1]-d[1]*s[0]];
  const out=d.map((v,k)=>v+s[k]*a+t[k]*b),n=Math.hypot(...out);
  return out.map(v=>v/n);
}
// A shift within the pixel, a bell two pixels wide: smooth edges without a blur.
const tent=u=>u<.5?Math.sqrt(2*u)-1:1-Math.sqrt(2-2*u);
export const nudge=i=>spread(i,.71).map(tent);
// A lens gathers light over its whole opening. blur: {near,radius} of apertureScale (optics.js), pixel: focal length in pixels.
// Moves the eye by (x,y) tiles across the lens and slides the picture back so that what is in focus stays where it is.
export function throughLens(i,focus,blur,pixel){
  const open=blur.radius*focus/(Math.max(.08,focus-blur.near)*pixel);
  const [x,y]=disc(...spread(i,.13)).map(v=>v*open);
  return {x,y,slideX:-x*pixel/focus,slideY:y*pixel/focus};
}
// How far around the focus light is collected, and half the size of the view along a direction that holds all of it.
export const TALL=9;
export const reach=dist=>Math.max(12,Math.min(80,dist*1.25+7));
export const frameOf=(r,up)=>({wide:r,high:Math.min(r,r*up+TALL*Math.sqrt(1-up*up))});
// The game fills its shade with nearly as much light from the sky as the sun brings, for a picture that is easy to read. Outdoors the
// sky gives about a third of it when the sun is high and almost as much as the sun when it is low. sun, open: brightness of level
// ground from the sun and, in the game, from the sky. height: sine of the sun's height. The film is exposed longer to make up for it.
export function daylightOf(sun,open,height){
  const sky=sun*Math.min(1.2,.3*(.67/Math.max(.12,height))**1.6);
  return {sky,gain:Math.min(1.6,Math.max(1,((sun+open*.75)/(sun+sky))**.8))};
}
