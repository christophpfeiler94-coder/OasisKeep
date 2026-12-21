// node tools/bake-skins.mjs path/to/original/assets/models [engineer hakim ...]
// The input is never the previous output. Avoid another encode of an
// already reprojected surface. See docs/asset-fidelity.md for the revision.
import { readFile,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { unwrapModel } from '../src/model-stream.js';
import { skinDocument } from './remap-skin.mjs';
import { robe } from './robe-cloth.mjs';

// Original GLBs at 70d842e. Do not feed a previously baked WebP back
// through the sampler, even from a directory with the expected name.
const originals={
  engineer:'1cb503cf2c725536c64f911af6e4a6f0d94a2176256207740242453c01180d7a',
  hakim:'5bd5968c2f8a77507761b8fad7bd5c609f6ce5c4bd7727aa7e5fcc0b65836a09',
  dervish:'137c7c4e8ec3227c4ec0f888001cd7f4ecefd1e7fb97008cdac034369d2d0722',
  horse:'8f563738aa7c83b1f0b2a92015d474e6f3a49c318576adfa5d61fd4e09dfbbce',
  camel:'614e16608e2d8ff3487498405d51ffc0d0728d1d08d387aa49c86c2fae6a3392'
};
const [folder,...only]=process.argv.slice(2);
if(!folder)throw Error('Provide the original model directory');
const size=2048;
const byte=x=>Math.round(Math.max(0,Math.min(255,x)));

// Conservative texel coverage on both sides of each chart. Clamp the
// barycentric coordinates to that triangle before sampling the source.
async function transfer(kind,{position,uv,indices,albedo},{chart,ix}){
  const decoded=await sharp(albedo).removeAlpha().raw().toBuffer({resolveWithObject:true});
  if(decoded.info.width!==size||decoded.info.height!==size||decoded.info.channels!==3)
    throw Error('Unexpected image size');
  const src=decoded.data,scale=size/65535,N=size*size;
  const dst=Buffer.alloc(N*3),coverage=new Float32Array(N).fill(-1.1);
  function tex(x,y,out){
    const U=Math.max(0,Math.min(size-1.00001,x)),V=Math.max(0,Math.min(size-1.00001,y));
    const i=Math.floor(U),j=Math.floor(V),u=U-i,v=V-j;
    const a=3*(j*size+i),b=a+size*3;
    for(let k=0;k<3;k++)out[k]=(src[a+k]*(1-u)+src[a+k+3]*u)*(1-v)+(src[b+k]*(1-u)+src[b+k+3]*u)*v;
  }
  const paint=kind!=='dervish';
  const rgb=[0,0,0];
  for(let f=0;f<ix.length;f+=3){
    const a=ix[f]*2,b=ix[f+1]*2,c=ix[f+2]*2;
    const x0=chart[a]*scale-.5,y0=chart[a+1]*scale-.5;
    const x1=chart[b]*scale-.5,y1=chart[b+1]*scale-.5;
    const x2=chart[c]*scale-.5,y2=chart[c+1]*scale-.5;
    const ex=x1-x0,ey=y1-y0,fx=x2-x0,fy=y2-y0,det=ex*fy-ey*fx;
    if(Math.abs(det)<.00001)continue;
    const minX=Math.max(0,Math.floor(Math.min(x0,x1,x2))),minY=Math.max(0,Math.floor(Math.min(y0,y1,y2)));
    const maxX=Math.min(size-1,Math.ceil(Math.max(x0,x1,x2))),maxY=Math.min(size-1,Math.ceil(Math.max(y0,y1,y2)));
    const W=Math.abs(det)/Math.hypot(x1-x2,y1-y2),U=Math.abs(det)/Math.hypot(fx,fy),V=Math.abs(det)/Math.hypot(ex,ey);
    const i=indices[f],j=indices[f+1],k=indices[f+2];
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const A=x-x0,B=y-y0,target=y*size+x;
      let u=(A*fy-B*fx)/det,v=(ex*B-ey*A)/det,w=1-u-v;
      const dist=Math.min(w*W,u*U,v*V);
      if(dist<=coverage[target])continue;
      coverage[target]=dist;
      w=Math.max(w,0);u=Math.max(u,0);v=Math.max(v,0);
      const inv=1/(u+v+w);u*=inv;v*=inv;w*=inv;
      const interp=(array,stride,d)=>array[stride*i+d]*w+array[stride*j+d]*u+array[stride*k+d]*v;
      tex(interp(uv,2,0)*scale-.5,interp(uv,2,1)*scale-.5,rgb);
      const out=paint?robe(kind,interp(position,3,0),interp(position,3,1),interp(position,3,2),
        rgb[0],rgb[1],rgb[2]):rgb;
      for(let d=0;d<3;d++)dst[3*target+d]=byte(out[d]);
    }
  }
  // Expand colours before encoding. The gutter protects the edges from
  // WebP chroma filtering and the first few levels of mip reduction.
  const queue=new Int32Array(N),filled=Uint8Array.from(coverage,p=>p>-1.1+1e-5?1:0);
  let head=0,end=0;
  for(let i=0;i<N;i++)if(filled[i]&&(!filled[i-1]||!filled[i+1]||!filled[i-size]||!filled[i+size]))queue[end++]=i;
  for(let step=0;step<12;step++){
    const stop=end;
    while(head<stop){
      const i=queue[head++];
      for(const j of [i-1,i+1,i-size,i+size]){
        if(j<0||j>=N||filled[j]||Math.abs(j%size-i%size)>1)continue;
        filled[j]=1;queue[end++]=j;
        dst[j*3]=dst[i*3];dst[j*3+1]=dst[i*3+1];dst[j*3+2]=dst[i*3+2];
      }
    }
  }
  return sharp(dst,{raw:{width:size,height:size,channels:3}})
    .sharpen({sigma:.83,m1:.64,m2:.91,x1:3,y2:14,y3:13})
    .webp({quality:91,smartSubsample:true,effort:5}).toBuffer();
}
const sources=new Map();
for(const name of only.length?only:Object.keys(originals)){
  if(!Object.hasOwn(originals,name))throw Error('No sewing pattern for '+name);
  const input=await readFile(join(folder,name+'.js'),'utf8');
  const hash=createHash('sha256').update(unwrapModel(input),'base64').digest('hex');
  if(hash!==originals[name])throw Error('Expected the original '+name+' from 70d842e');
  sources.set(name,input);
}
for(const [name,input] of sources){
  const src=await skinDocument(input);
  const remap=src.chartSkin();
  const texture=await transfer(name,src,remap);
  const built=src.save(remap,texture);
  const restored=await skinDocument(built);
  if(!texture.equals(restored.albedo))throw Error('Texture did not survive GLB packing');
  await writeFile(new URL('../assets/models/'+name+'.js',import.meta.url),built);
  console.log(name,src.indices.length/3,'triangles,',src.position.length/3,'→',restored.position.length/3,
    'vertices,',input.length,'→',built.length,'bytes');
}
