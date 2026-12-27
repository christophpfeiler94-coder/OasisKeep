// The finish of the Ultra picture: a film curve with open shadows and a long shoulder, cool shade against warm light, contact
// shadows traced along the sun over the depth buffer, and a faint glow on what is truly bright.
import { Fn, vec2, vec3, vec4, float, uniform, dot, mix, max, pow, exp, log2, clamp, smoothstep, screenUV, screenCoordinate, interleavedGradientNoise, saturation } from 'three/tsl';
import { sss } from 'three/addons/tsl/display/SSSNode.js';

export const dials={exposure:uniform(1.16),contrast:uniform(1.13),colour:uniform(.9),contact:uniform(.5)};
const luma=vec3(.2126,.7152,.0722);
// Contrast about middle grey in stops, then a shoulder that never clips. Mostly on the brightness, so that hues hold.
const film=Fn(([x])=>{
  const c=max(x,vec3(1e-5)),k=pow(c.div(.18),vec3(dials.contrast)).mul(.18);
  const w=float(5.2),knee=float(.42),over=max(k.sub(knee),vec3(0)),room=float(1).sub(knee);
  return k.min(vec3(knee)).add(over.mul(over.div(w.mul(w)).add(1)).mul(room).div(over.add(room)));
});
export const ultraGrade=Fn(([c])=>{
  const scene=max(c.rgb,vec3(0)).mul(vec3(1.012,1,.985)).mul(dials.exposure).toVar();
  const l=max(dot(scene,luma),1e-5).toVar();
  const each=film(scene),whole=scene.mul(film(vec3(l)).r.div(l));
  const col=mix(whole,each,.62).toVar();
  const v=dot(col,luma);
  col.mulAssign(mix(vec3(.93,.985,1.09),vec3(1.02,1,.972),smoothstep(.02,.42,v)));
  const out=saturation(clamp(col,0,1),dials.colour);
  const vignette=smoothstep(.5,1.05,screenUV.sub(.5).mul(vec2(1.2,1)).length());
  const dither=interleavedGradientNoise(screenCoordinate.xy).sub(.5).div(300);
  return vec4(max(out.mul(mix(float(1),float(.88),vignette)).add(dither.mul(out.sqrt())),vec3(0)),c.a);
});
export function contactShadow(depth,camera,sun){
  const node=sss(depth,camera,sun);
  node.maxDistance.value=.2;node.thickness.value=.04;node.shadowIntensity.value=1;node.quality.value=.4;node.resolutionScale=.46;
  return node;
}
export function ultraLook({sun,effects}){
  return {id:'ultra',grade:ultraGrade,contact:(depth,camera)=>contactShadow(depth,camera,sun()),strength:dials.contact,
    glow:effects==='high'?{strength:.09,radius:.42,threshold:1.05,scale:.3,limit:6}:null};
}
