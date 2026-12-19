import sky from '../assets/materials/sky-sh.js';

// Real second-order spherical harmonics, rotated about the globe's Y axis.
// Treat band two as a symmetric traceless quadratic form and rotate Q.
export function rotateSky(sh,angle,out=new Float64Array(27)){
  const s=Math.sin(angle),c=Math.cos(angle),u=.315392,v=.546274;
  for(let i=0;i<3;i++){
    const a=sh[i+6],b=sh[i+9],d=sh[i+12],e=sh[i+15];
    out[i]=sh[i];out[i+3]=sh[i+3];
    out[i+6]=c*a-s*b;out[i+9]=c*b+s*a;
    out[i+12]=c*d+s*e;out[i+15]=c*e-s*d;
    const xx=-u*sh[i+18]+v*sh[i+24],xy=v*sh[i+21],zz=2*u*sh[i+18],yy=-xx-zz;
    out[i+18]=(s*s*xx+c*c*zz-2*s*c*xy)/(2*u);
    out[i+21]=(c*s*(zz-xx)+(c*c-s*s)*xy)/v;
    out[i+24]=(c*c*xx+2*s*c*xy+s*s*zz-yy)/(2*v);
  }
  return out;
}
const rotated=new Float64Array(27);
export function lightProbe(hour,coefficients){
  const {day,azimuth,warm}=hour;
  rotateSky(sky.day,azimuth,rotated);
  for(let i=0;i<9;i++){
    const n=3*i;
    const component=j=>sky.night[n+j]*(1-day)+rotated[n+j]*day;
    coefficients[i].set(component(0)*(1+warm*.19),component(1)*(1-warm*.07),component(2)*(1-warm*.26));
  }
}

// Normalised linear RGB from a black-body approximation. CIE daylight
// chromaticity above 4000 K, Planckian locus below. Clipped to display gamut.
export function temperature(k){
  const t=Math.max(1800,Math.min(25000,k)),u=1000/t;
  const x=t<4000?-.2661239*u**3-.234358*u**2+.8776956*u+.17991:
    t<=7000?-4.607*u**3+2.9678*u**2+.09911*u+.244063:-2.0064*u**3+1.9018*u**2+.24748*u+.23704;
  const y=t>4000?-3*x*x+2.87*x-.275:t>2222?-.9549476*x**3-1.37418593*x*x+2.09137*x-.16748867:
    -1.1063814*x**3-1.3481102*x*x+2.18555832*x-.20219683;
  const a=x/y,b=(1-x-y)/y;
  const v=[3.2404542*a-1.5371385-.4985314*b,-.969266*a+1.8760108+.041556*b,.0556434*a-.2040259+1.0572252*b];
  const m=Math.max(...v);
  return v.map(q=>Math.max(0,q/m));
}
