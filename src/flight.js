import { MAP_W, MAP_H } from './defs.js';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export const PHOTO_SIZES={screen:null,hd:[1920,1080],qhd:[2560,1440],uhd:[3840,2160]};

// The normal camera orbits a point on the ground. During photography the
// eye is independent so looking up or tilting cannot move the viewer.
export function orbitEye(cam){
  const reach=cam.dist*Math.cos(cam.pitch);
  return {x:cam.x+reach*Math.sin(cam.yaw),y:cam.y+reach*Math.cos(cam.yaw),
    h:cam.dist*Math.sin(cam.pitch),yaw:cam.yaw,pitch:cam.pitch,fov:36};
}
export function moveEye(eye,right,forward,lift=0,dolly=0){
  const sin=Math.sin(eye.yaw),cos=Math.cos(eye.yaw);
  const reach=forward+Math.cos(eye.pitch)*dolly;
  eye.x=clamp(eye.x+right*cos-reach*sin,-12,MAP_W+12);
  eye.y=clamp(eye.y-right*sin-reach*cos,-12,MAP_H+12);
  eye.h=clamp(eye.h+lift-dolly*Math.sin(eye.pitch),.18,90);
}
export function turnEye(eye,yaw,pitch){
  eye.yaw+=yaw; eye.pitch=clamp(eye.pitch+pitch,-1.45,1.565);
}
// Anchor shadows, reflected detail and streaming near the visible ground.
// For a shot at or above the horizon, keep the focus a short way ahead.
export function focusOf(eye) {
  const dist=clamp(eye.h/Math.max(.15,Math.sin(eye.pitch)),1.6,80);
  const reach=dist*Math.cos(eye.pitch);
  return {x:eye.x-reach*Math.sin(eye.yaw),y:eye.y-reach*Math.cos(eye.yaw),
    yaw:eye.yaw,pitch:eye.pitch,dist};
}
