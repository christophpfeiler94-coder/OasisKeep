import { temperature } from './sky-probe.js';

export const optics={
  curve:'Oasis',stock:'Neutral',sensor:24,mode:'As in game',ev:0,iso:100,shutter:250,aperture:8,
  focus:'Deep',kelvin:6500,glow:0,flare:0,grain:0,vignette:0,distortion:0,fringe:0,sharp:0,
};
export const STOCKS=['Neutral','Amber','Jade','Silver'];
export const CURVES=['Oasis','ACES','AgX','Linear'];
export const focalLength=(fov,sensor)=>sensor/(2*Math.tan(fov*Math.PI/360));
export const ev100=({iso,shutter,aperture})=>Math.log2(aperture**2*shutter*100/iso);
export const exposure=p=>2**(p.ev+(p.mode==='Manual'?ev100(optics)-ev100(p):0));

// The aperture is in f-stops and focus depth is in game tiles. A standing
// unit is about half a tile. The optional tabletop effect scales the whole
// scene down for macro photography, leaving the camera and sensor unchanged.
export function apertureScale(fov,height,p) {
  const f=focalLength(fov,p.sensor),millimetres=p.focus==='Miniature'?370:3400;
  return {near:f/millimetres,radius:height*.5*f*f/(p.aperture*millimetres*p.sensor)};
}
export function balance(k){
  const white=temperature(k),neutral=temperature(6500);
  const a=white.map((v,i)=>neutral[i]/Math.max(.15,v));
  const luma=a[0]*.2126+a[1]*.7152+a[2]*.0722;
  return a.map(x=>x/luma);
}

// Generate a 3D colour cube in perceptual space. Index red first, then
// green and blue, matching Data3DTexture. Black and white stay neutral.
export const CUBE=24;
export function stockLut(name,n=CUBE) {
  const lut=new Uint8Array(4*n**3);
  const pack=x=>Math.round(255*Math.max(0,Math.min(1,x)));
  for(let b=0;b<n;b++)for(let g=0;g<n;g++)for(let r=0;r<n;r++){
    const c=[r/(n-1),g/(n-1),b/(n-1)],i=4*((b*n+g)*n+r);
    const y=c[0]*.24+c[1]*.68+c[2]*.08,w=4*y*(1-y);
    let sat=1,contrast=0,low,high;
    switch(name){
    case 'Amber':
      low=[.036,.009,-.026];high=[.096,.015,-.085];sat=.91;contrast=.2;break;
    case 'Jade':
      low=[-.078,.053,.06];high=[.076,.042,-.067];sat=.81;contrast=.17;break;
    case 'Silver':
      low=[-.019,.004,.029];high=[.014,.003,-.012];sat=.03;contrast=.34;break;
    }
    for(let j=0;j<3;j++){
      const colour=y+(c[j]-y)*sat;
      const offset=low?(low[j]*(1-y)+high[j]*y+(y-.5)*contrast)*w:0;
      lut[i+j]=pack(colour+offset);
    }
    lut[i+3]=255;
  }
  return lut;
}
