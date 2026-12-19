// Convolve the CC0 daylight and night skies with the GGX normal distribution.
// The bake is done once. The shaders interpolate these levels in linear light.
import { readFile,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { FloatType } from 'three';
import { PROBE_SIDE as size, PROBE_STRIDE as stride, PROBE_STEPS as levels,
  probeRoughness,probeDirection } from '../src/probe-layout.js';
const tau=2*Math.PI;
const pixels=Buffer.alloc(2*stride*levels*stride*3);
const files=['kloofendal_38d_partly_cloudy_puresky','qwantani_night_puresky'];
const clamp=x=>Math.max(0,Math.min(1,x));

function samples(k){
  // Hammersley points with the GGX inverse CDF. V=N in the split-sum
  // approximation. Store reflected directions and cosine weights.
  const alpha2=probeRoughness(k)**4, n=[24,64,128,160,192,256,320][k], out=[];
  for(let i=0;i<n;i++){
    let q=i,v=0,t=.5;
    while(q){v+=(q&1)*t;q>>=1;t*=.5;}
    const a=tau*(i+.5)/n;
    const c2=(1-v)/(1+(alpha2-1)*v),z=2*c2-1;
    if(z<=0)continue;
    const r=2*Math.sqrt(c2*(1-c2));
    out.push(Math.cos(a)*r,Math.sin(a)*r,z);
  }
  return new Float64Array(out);
}
for(let map=0;map<2;map++){
  const name=files[map], night=map===1;
  const buf=await readFile(join(process.argv[2]||'.',name+'_4k.hdr'));
  const {data,width,height}=new HDRLoader().setDataType(FloatType).parse(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
  let luma=0;
  for(let y=0;y<height/2;y+=4)for(let x=0;x<width;x+=4){
    const i=4*(y*width+x);
    luma+=(data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722)*Math.sin((y+2)*Math.PI/height);
  }
  // Match the diffuse SH sky and remove the sun from this prefilter.
  // The actual disk is evaluated by the moving directional light.
  const scale=2/(luma*(4*tau/width)*(4*Math.PI/height));
  const ground=night?[.024,.033,.066]:[.185,.101,.046];
  const tint=night?[.29,.43,.84]:[1,1,1];
  for(let k=0;k<levels;k++){
    const directions=samples(k);
    let maximum=0;
    for(let j=0;j<stride;j++)for(let i=0;i<stride;i++){
      const [nx,ny,nz]=probeDirection((i-.5)/size,(j-.5)/size);
      const length=Math.hypot(nx,nz);
      const tx=nz/length,tz=-nx/length,bx=ny*tz,by=length,bz=-ny*tx;
      let red=0,green=0,blue=0,sum=0;
      for(let d=0;d<directions.length;d+=3){
        const p=directions[d],q=directions[d+1],w=directions[d+2];
        const dy=ny*w+by*q;
        if(dy<=0){
          red+=ground[0]*w;green+=ground[1]*w;blue+=ground[2]*w;
        }else{
          const dx=nx*w+tx*p+bx*q,dz=nz*w+tz*p+bz*q;
          const u=Math.atan2(dx,dz)/tau+(night?1:1.5994);
          const v=Math.acos(Math.min(1,dy))/Math.PI;
          const off=4*(Math.floor(u%1*width)+width*Math.floor(v*height));
          red+=Math.min(3.9,data[off]*scale)*tint[0]*w;
          green+=Math.min(3.9,data[off+1]*scale)*tint[1]*w;
          blue+=Math.min(3.9,data[off+2]*scale)*tint[2]*w;
        }
        sum+=w;
      }
      const offset=3*(i+stride*map+stride*2*(j+stride*k));
      maximum=Math.max(maximum,red/sum,green/sum,blue/sum);
      const encode=v=>Math.round(255*Math.sqrt(clamp(v/sum/4)));
      pixels[offset]=encode(red);pixels[offset+1]=encode(green);pixels[offset+2]=encode(blue);
    }
    console.log(name,k,probeRoughness(k).toFixed(3),maximum.toFixed(3));
  }
}
const data=await sharp(pixels,{raw:{width:stride*2,height:stride*levels,channels:3}})
  .webp({lossless:true,effort:5}).toBuffer();
await writeFile(new URL('../assets/materials/sky-gloss.webp',import.meta.url),data);
console.log('bytes',data.length);
