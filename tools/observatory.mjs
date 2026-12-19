// Original game-scale stonework. Build with node tools/observatory.mjs.
// Every texel is evaluated in the roof plane. This is a new 4096 atlas,
// including the inlaid meridian and the 360 divisions on the perimeter.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { writeFile } from 'node:fs/promises';
const root=new URL('../assets/materials/',import.meta.url);
const pi=Math.PI,tau=2*pi,N=4096,down=4,side=N/down;
const rgb=Buffer.alloc(N*N*3),surface=new Float32Array(side*side*4);
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>x*x*(3-2*x);
const mod=(x,n)=>x-n*Math.floor(x/n);
function grain(x,y){
  let h=(Math.imul(x,0x68e31da4)^Math.imul(y,0xb5297a4d))|0;
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function noise(x,y,k){
  x*=k;y*=k;
  const a=Math.floor(x),b=Math.floor(y),t=smooth(x-a),s=smooth(y-b);
  return (grain(a,b)*(1-t)+grain(a+1,b)*t)*(1-s)+
    (grain(a,b+1)*(1-t)+grain(a+1,b+1)*t)*s-.5;
}
const limestones=[0xd4a374,0xd3a87e,0xd5a274,0xc7996f,0xddb283,0xd5a780,0xd9aa79,0xd09d6e];
const gold=0xf6c764,high=0xffdb8a,edge=0x875226,mid=0xbf8238,ivory=0xffe6af;
const turquoise=0x24adae,green=0x157179,blue=0x125385,lapis=0x172d54,ink=0x0b243d;
const byte=x=>Math.min(255,Math.max(0,Math.round(x)));
// Soft contact beneath the armillary, tripod, books, globe and standard.
function shade(x,z,r){
  const pool=(a,b,w,d)=>clamp(1.33-((x-a)/w)**2-((z-b)/d)**2);
  return 1-.27*smooth(clamp((r-1.42)/.168))-.29*pool(-.91,.46,.31,.29)
    -.23*pool(-.98,-.45,.186,.19)-.18*pool(-.10,.85,.39,.39)
    -.25*pool(.20,.35,.246,.197)-.24*pool(-.055,-.54,.21,.33);
}
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=((i+.5)/N-.5)*3.2,z=((j+.5)/N-.5)*3.2;
  const r=Math.sqrt(x*x+z*z);
  if(r>1.615)continue;
  const angle=Math.atan2(z,x),deg=angle*180/pi+180;
  const broad=noise(x,z,7), sand=noise(x,z,41), pits=noise(x,z,180);
  const freckle=grain(i,j)-.5;
  const coarse=sand*.005+pits*.003+freckle*.0005;
  let col=0,rough=.81,metal=0,h=.62,occlusion=1,fade=1,grainScale=1;
  const stone=(c,d,t)=>{
    col=c;
    const lip=smooth(clamp((d+coarse-.0016)/.0052));
    h=.26+.38*lip+.055*t;
    occlusion=.81+.19*lip;
    fade=(.63+.37*lip+.065*Math.sin(lip*pi))*(.96+t*.075);
    rough=.89-.13*lip;
  };
  const glaze=c=>{col=c;h=.656;rough=.31;grainScale=.57;metal=0;occlusion=1;fade=1;};
  const brass=(c=gold)=>{col=c;h=.726;metal=.75;rough=.32;grainScale=.48;occlusion=1;fade=1;};
  // A staggered circular bond, cut to the same radii as the parapet.
  const row=Math.min(5,Math.floor(r/.2));
  const sectors=[4,8,12,16,20,24][row];
  const rot=angle/tau*sectors+row*.43;
  const inward=.2*Math.abs(mod(r/.2+.5,1)-.5);
  const gap=Math.min(inward,r*tau/sectors*Math.abs(mod(rot+.5,1)-.5));
  const t=grain(Math.floor(rot),row+473);
  stone(limestones[Math.floor(t*8)],gap,t);
  if(r>=1.15){
    // Lapis degree scale, brass ticks and glazed eight-point star border.
    const sector=Math.floor(deg/7.5), tick=Math.round(deg);
    const step=(deg-tick)*pi/180*r;
    const local=mod(deg,7.5)*pi/180*r;
    if(r<1.244){
      glaze(lapis);
      if(r<1.163||r>1.233)brass(r<1.154||r>1.24?edge:gold);
      else if(Math.abs(step)<(tick%5===0?.0035:.0016)&&r>(tick%10===0?1.168:tick%5===0?1.187:1.209))brass(high);
    }else if(r<1.437){
      const U=local-3.75*pi/180*r,V=r-1.3405;
      const shape=Math.min(Math.max(Math.abs(U),Math.abs(V)),(Math.abs(U)+Math.abs(V))*.707107);
      const border=Math.min(local,7.5*pi/180*r-local,r-1.244,1.437-r);
      glaze(turquoise);
      if(border<.0027){glaze(ink);h=.49;}
      else if(shape<.019)glaze(turquoise);
      else if(shape<.026)brass(high);
      else if(shape<.045)glaze(sector%2?blue:green);
      else if(shape<.051)glaze(ivory);
      else if(shape<.068)glaze(lapis);
      else if(shape<.073)brass();
      else if(Math.abs(V)>.079)glaze(ink);
    }else if(r<1.463)brass(r>1.457||r<1.441?edge:gold);
    else {
      const along=r*pi/180*mod(deg,5);
      stone(limestones[sector%8],Math.min(along,5*pi/180*r-along,r-1.463),grain(Math.floor(deg/5),12));
    }
  }
  // The straight scale parallels the surviving quadrant. A sun and its
  // sixteen points sit on the open west end, clear of the book stand.
  const sx=x+.585,sz=z+.396;
  const east=sx*.970143-sz*.242536,north=sx*.242536+sz*.970143;
  const d=Math.sqrt(east*east+north*north);
  if(r<1.152&&Math.abs(east)<.029){
    const u=Math.abs(east);
    if(u>.025)brass(edge);
    else if(u>.021)brass();
    else if(u>.009)glaze(lapis);
    else brass(u<.004?high:mid);
  }
  if(d<.427){
    const a=Math.atan2(east,north),fold=Math.abs(mod(a+pi/16,pi/8)-pi/16);
    const major=Math.round(a/(pi/8))%2===0;
    const spoke=d*(Math.cos(fold)+Math.sin(fold)*(major?4.35:2.8));
    const s=mod(a*48/pi+.5,1)-.5;
    glaze(lapis);
    if(d>.411)brass(d>.422?edge:gold);
    else if(d>.356){
      if(Math.abs(s)<.068&&d>(Math.round(a*48/pi)%6===0?.361:.382))brass(high);
      else glaze(green);
    }else if(d>.345)brass();
    else if(d<.065)brass(d<.050?gold:mid);
    else if(d<.08)glaze(blue);
    else if(d<.09)brass(high);
    else if(spoke<(major?.338:.241)){
      if(mod(a+pi/16,pi/8)<pi/16)brass(major?high:ivory);
      else brass(major?mid:gold);
    }else if(d<.196)glaze(turquoise);
    else if(d<.209)glaze(ivory);
    else if(d<.229)glaze(blue);
    else if(d>.268&&d<.298&&fold>.145)brass();
  }
  const patina=Math.max(0,Math.abs(sand+pits*.28)-.43);
  const pigment=(17*broad+16*sand+17*pits+freckle*9-88*patina)*grainScale;
  const g=(i+j*N)*3;
  rgb[g]=byte((col>>>16)*fade+pigment);
  rgb[g+1]=byte((col>>8&255)*fade+pigment);
  rgb[g+2]=byte((col&255)*fade+pigment*.94);
  const k=((i>>2)+(j>>2)*side)*4;
  surface[k]+=clamp(h+grainScale*(sand*.043+pits*.126-patina*.47));
  surface[k+1]+=clamp(rough+grainScale*(broad*.115+pits*.13));
  surface[k+2]+=metal;
  surface[k+3]+=clamp(occlusion*shade(x,z,r));
}
const base=sharp(rgb,{raw:{width:N,height:N,channels:3}});
async function bake(name,img,settings){
  const to=new URL('observatory'+name+'.webp',root);
  const data=await img.webp(settings).toBuffer();
  await writeFile(to,data);
  console.log(fileURLToPath(to),data.length);
}
await bake('-small',base.clone().resize(1024),{quality:92,smartSubsample:true});
await bake('',base.clone(),{quality:94,smartSubsample:true});
const packed=Buffer.from(surface.map(x=>byte(x*255/(down*down))));
await bake('-surface',sharp(packed,{raw:{width:side,height:side,channels:4}}),{lossless:true});
