// Bake the UV charts used by tools/blender-grove.py, with a matching
// tangent normal, roughness and occlusion sheet. No generator runs in game.
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const manifest=JSON.parse(await readFile(new URL('./grove-sources.json',import.meta.url)));
const root=process.argv[2]||'artifacts/grove';
await mkdir(root,{recursive:true});
for(const [file,[url,hash]] of Object.entries(manifest)){
  const path=join(root,file);
  let bytes=await readFile(path).catch(()=>null);
  const local=!!bytes;
  if(!local){
    const req=await fetch('https://dl.polyhaven.org/file/ph-assets/'+url,
      {headers:{'user-agent':'OasisKeep vegetation builder/1.0 (https://github.com/christophpfeiler94-coder/OasisKeep)'}});
    if(!req.ok)throw Error('Missing source '+file);
    bytes=new Uint8Array(await req.arrayBuffer());
  }
  if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('Incorrect source '+file);
  if(!local)await writeFile(path,bytes);
}
const W=4096, raw={width:W,height:W,channels:4};
const diffuse=Buffer.alloc(W*W*4),relief=Buffer.alloc(W*W*4);
const clamp=x=>Math.max(0,Math.min(255,Math.round(x))),unit=x=>Math.min(1,Math.max(0,x));
let seed=5117;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function rgb(x,y,r,g,b,a=255){
  const k=4*(W*y+x);
  // Keep the gutter colour in the lossy WebP. A completely transparent
  // pixel can become transparent black and darken filtered edges.
  diffuse[k]=clamp(r);diffuse[k+1]=clamp(g);diffuse[k+2]=clamp(b);diffuse[k+3]=Math.max(2,clamp(a));
}
function surface(x,y,nx=128,ny=128,rough=172,ao=255){
  const k=4*(W*y+x);
  relief[k]=clamp(nx);relief[k+1]=clamp(ny);relief[k+2]=clamp(rough);relief[k+3]=clamp(ao);
}
const read=(file,w,h)=>sharp(join(root,file+'.jpg')).resize(w,h,{fit:'fill'}).toColourspace('srgb').removeAlpha().raw().toBuffer();
async function photo(name,x0,y0,w,h,tint,cut=false){
  const stem=name+'_';
  const base=await read(stem+'diff_'+(name==='palm_tree_bark'?'4k':'2k'),w,h);
  const norm=await read(stem+'nor_gl_2k',w,h),arm=await read(stem+'arm_2k',w,h);
  const alpha=cut?await read(stem+'alpha_2k',w,h):null;
  // Repeat a narrow gutter beyond the cylindrical seam to keep unrelated
  // colours out as the GPU descends through the mip chain.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=cut?x:((x-16+w-32)%(w-32))*w/(w-32)|0;
    const i=(u+y*w)*3;
    const lum=base[i]*.26+base[i+1]*.64+base[i+2]*.10;
    const tone=c=>((base[i+c]-lum)*(name==='tree_bark_03'?.38:.93)+lum)*tint[c];
    if(alpha&&alpha[i]<12)rgb(x+x0,y+y0,116,132,62,0);
    else rgb(x+x0,y+y0,tone(0),tone(1),tone(2),alpha?alpha[i]:255);
    surface(x+x0,y+y0,norm[i],norm[i+1],arm[i+1],arm[i]);
  }
}
await photo('palm_tree_bark',0,0,2048,4096,[1,.927,.817]);
await photo('tree_bark_03',2048,0,1024,1024,[.83,.705,.566]);
await photo('shrub_03',3072,0,1024,1024,[.92,1.03,.96],true);

// Narrow, longitudinally ridged leaflets and fibrous cut leaf bases.
const bark=await read('palm_bark_diff_2k',512,1024);
const disp=await read('palm_bark_disp_2k',512,1024);
for(let y=0;y<1024;y++)for(let x=0;x<512;x++){
  const i=3*(y*512+x);
  const X=x+2560,Y=y+3072;
  rgb(X,Y,bark[i]*1.64,bark[i+1]*1.53,bark[i+2]*1.31);
  surface(X,Y,128+(disp[i]-disp[i+3]||0)*2,128+(disp[i+1536]-disp[i]||0)*2,198,219+disp[i]*.12);
}
for(let n=0;n<4;n++){
  const lines=Array.from({length:128},()=>rand()-.5);
  for(let y=0;y<1024;y++)for(let x=0;x<128;x++){
    const X=x+2048+128*n,Y=y+3072;
    const t=1-y/1024,mid=x-64-1.6*Math.sin(y*.007+n);
    const edge=(Math.abs(mid)/64)**4;
    const vein=Math.exp(-.052*mid*mid);
    const veinlets=lines[x]*.19+.078*Math.sin(mid*.81+t*3.1)+.09*(rand()-.5);
    const fleck=Math.sin(mid*.43-.02*y)*Math.sin(mid*.31+y*.018+n);
    const dust=unit((t-.882)*7+edge*.38+fleck*.21);
    const f=.84+veinlets+.21*vein+edge*.09+t*.068;
    const r=(113+17*Math.sin(n))*f+dust*59;
    const g=(143+17*Math.cos(n))*f+dust*9;
    rgb(X,Y,r,g,(64+14*Math.sin(n*.6))*f+dust*8);
    surface(X,Y,128+vein*mid*11+veinlets*71+mid*.28,128+(rand()-.5)*8,135+dust*51+veinlets*76,246);
  }
}

// Mid and far fronds wrap over curved ribs. Rasterise tapered pinnae
// separately to retain thin gaps and a readable silhouette at distance.
function blade(x0,y0,x1,y1,w,col,bend,rough=164){
  const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
  for(let k=0;k<len;k+=.64){
    const t=k/len,b=bend*Math.sin(t*Math.PI);
    const scale=w*(.52+.48*Math.sin(Math.PI*t)**.54)*(1-t**6);
    const shade=.78+.22*t+Math.sin(k*.46)*.018;
    for(let j=-scale;j<=scale;j+=.73){
      const x=Math.round(x0+ux*k-uy*(b+j)),y=Math.round(y0+uy*k+ux*(b+j));
      if(x<2048||x>=W||y<1024||y>=3072)continue;
      const s=j/Math.max(1,scale),v=shade+(Math.abs(s)<.14?.15:0)+.032*Math.sin(16*s);
      rgb(x,y,col[0]*v,col[1]*v,col[2]*v);
      surface(x,y,128-uy*s*49,128-ux*s*49,rough+15*s,218+37*t);
    }
  }
}
for(let chart=0;chart<2;chart++){
  const x0=2048+1024*chart,mid=x0+512;
  const green=chart?[138,152,72]:[125,151,72];
  for(let y=1024;y<3072;y++)for(let x=x0;x<x0+1024;x++){
    rgb(x,y,...green,0);surface(x,y);
  }
  const count=chart?34:39;
  for(let sign of [-1,1])for(let i=0;i<count;i++){
    const t=i/count;
    const y=2889-1741*t+sign*7;
    const size=(136+319*Math.sin(Math.PI*(t+.06)*.94)**.68)*(1-.43*t*t)*(.843+.155*rand())*(1-.66*t**8);
    const slope=92+113*rand()+121*t;
    const color=green.map((c,k)=>c*(.82+rand()*.32)+t*(k===0?13:0));
    // Narrow the upper pinnae into a spear. Clamping all their endpoints
    // to the same chart edge produces a cut-off silhouette against the sky.
    const rise=Math.min(slope,(y-1040)*(.763+.054*Math.sin(13*i)));
    blade(mid,y,mid+size*sign,y-rise,(11+rand()*11)*(1-.36*t**9),color,(rand()-.19)*64);
  }
  blade(mid,3051,mid,1045,22,[166,153,79],0,192);
}

// Compound sprays made from isolated photographic leaves and dry twigs.
// The masks and the game mesh share the same root and branching points.
async function cutouts(name,res){
  return {rgb:await read(name+'_diff_'+res,1024,1024),alpha:await read(name+'_alpha_'+res,1024,1024)};
}
const leaf=await cutouts('island_tree_01_leaves','1k');
const brush=await cutouts('wild_rooibos_bush','2k');
const leaves=[[10,16,152,530],[165,14,350,409],[363,23,506,384],[522,45,674,381],[704,8,848,443]];
const dry=[[13,380,265,1010],[280,521,478,1013],[485,678,597,1009]];
for(let n=0;n<4;n++){
  const ox=3072+(n%2)*512,oy=3072+(n>>1)*512;
  const dead=n===3;
  for(let y=oy;y<oy+512;y++)for(let x=ox;x<ox+512;x++){
    rgb(x,y,...(dead?[143,117,64]:[106,127,59]),0);surface(x,y);
  }
  function stamp(source,[l,t,r,b],x,y,size,w,a,v){
    const c=Math.cos(a),s=Math.sin(a);
    const signed=source===brush?1:-1;
    const left=Math.max(0,Math.floor(x-size-w)),right=Math.min(512,x+size+w);
    for(let j=Math.max(0,Math.floor(y-size-w));j<Math.min(512,y+size+w);j++)for(let i=left;i<right;i++){
      const u=.5+((i-x)*c+(j-y)*s)/w;
      const h=((i-x)*s-(j-y)*c)/size;
      if(u<=0||u>=1||h<=0||h>=1)continue;
      const p=3*(Math.floor(l+(r-l)*u)+1024*Math.floor(b-(b-t)*h));
      const alpha=source.alpha[p];
      if(alpha<60)continue;
      rgb(i+ox,j+oy,source.rgb[p]*v,source.rgb[p+1]*v*(dead?1:1.074),source.rgb[p+2]*v,alpha);
      const tilt=(u-.5)*68*signed;
      surface(i+ox,j+oy,128+c*tilt,128-s*tilt,149+32*u,203+52*h);
    }
  }
  function twig(x,y,l,a,w){
    const tx=Math.sin(a),ty=-Math.cos(a);
    for(let k=0;k<l;k+=.75)for(let j=-w*(1-k/l);j<=w*(1-k/l);j+=.7){
      const u=Math.round(x+k*tx+j*ty),v=Math.round(y+k*ty-j*tx);
      if(u>0&&u<512&&v>0&&v<512)rgb(ox+u,oy+v,123,92,55);
    }
    for(let i=0;i<8;i++){
      const d=(.17+.083*i)*l;
      for(let side of [-1,1]){
        const direction=a+side*(.33+.36*rand());
        const length=(.17+rand()*.16)*l;
        stamp(leaf,leaves[Math.floor(rand()*5)],x+tx*d,y+ty*d,length,length*.44,direction,.96+rand()*.36);
      }
    }
  }
  if(dead){
    for(let i=-4;i<=4;i++)stamp(brush,dry[(i+4)%3],256,487,413-Math.abs(i*29),171,i*.176,.84+rand()*.56);
  }else{
    const lean=(n-1)*.14;
    twig(255,482,439,lean,6);
    for(let i=0;i<4;i++)for(let sign of [-1,1]){
      const d=76+i*67;
      twig(256+d*Math.sin(lean),482-d*Math.cos(lean),213-i*19,
        sign*(1.09-i*.12)+lean*.77+rand()*.19,3.8);
    }
  }
}
// Raw linear R/G store tangent-space X/Y, B roughness and A occlusion.
// Resize as independent channels so the cavity channel never weights detail.
async function pack(name,source,side,quality){
  const path=fileURLToPath(new URL('../assets/materials/'+name+'.webp',import.meta.url));
  let pipeline=sharp(source,{raw});
  if(side!==W&&source===relief){
    // Drop the alpha interpretation before filtering XY and roughness.
    // An occluded texel is still a valid surface normal.
    const colour=Buffer.alloc(W*W*3),ao=Buffer.alloc(W*W);
    for(let i=0;i<ao.length;i++){
      for(let j=0;j<3;j++)colour[i*3+j]=source[i*4+j];
      ao[i]=source[i*4+3];
    }
    const resample=(bytes,channels)=>sharp(bytes,{raw:{...raw,channels}}).resize(side,side,{kernel:'lanczos3'});
    const result=await resample(colour,3).raw().toBuffer(),mask=await resample(ao,1).greyscale().raw().toBuffer();
    pipeline=sharp(result,{raw:{width:side,height:side,channels:3}})
      .joinChannel(mask,{raw:{width:side,height:side,channels:1}});
  }else if(side!==W)pipeline=pipeline.resize(side,side,{kernel:'lanczos3'});
  const info=await pipeline.webp({quality,alphaQuality:source===relief?92:100,effort:5,smartSubsample:true}).toFile(path);
  console.log(name,side,info.size);
}
await pack('grove-small',diffuse,1024,90);
await pack('grove-surface-small',relief,512,83);
await pack('grove-surface',relief,2048,91);
await pack('grove',diffuse,4096,91);
