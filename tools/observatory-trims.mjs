// Pixel-space trim sheet shared by the wall model and atlas authoring tool.
// Each strip has its own UV island. Texture V increases up the building.
export const WIDTH=4096, BORDER=6;
export const cuts={
  blocks:[0,0,1024,1024],brick:[1024,0,1024,1024],limestone:[2048,0,1024,1024],field:[3072,0,1024,1024],
  gate:[0,1024,1536,2048],screen:[1536,1024,768,1024],shutter:[2304,1024,768,1024],sun:[3072,1024,1024,1024],
  frieze:[1536,2048,1536,512],flowers:[1536,2560,1536,512],vine:[3072,2048,1024,1024],
  cedar:[0,3072,1024,1024],brass:[1024,3072,512,512],turquoise:[1536,3072,512,512],
  lapis:[1024,3584,512,512],slate:[1536,3584,512,512],
  braid:[2048,3072,2048,256],chain:[2048,3328,2048,256],graduations:[2048,3584,2048,256],wedge:[2048,3840,2048,256]
};
export const atlasUV=(tile,u,v)=>{
  const [x,y,w,h]=cuts[tile];
  const inner=(p,n)=>BORDER+(n-2*BORDER)*Math.min(1,Math.max(0,p));
  return [(x+inner(u,w))/WIDTH,(y+inner(1-v,h))/WIDTH];
};
