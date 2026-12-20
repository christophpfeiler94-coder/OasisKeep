// node tools/bake-workshop.mjs [cache]
// Free CC0 scans. Only the derived linear data is needed at runtime.
import { readFile,mkdir,writeFile } from 'node:fs/promises';
import { join,basename } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { makeRelief } from './fibre-surfaces.mjs';
import { finishes,layers } from '../src/surface-library.js';

const src=JSON.parse(await readFile(new URL('./workshop-sources.json',import.meta.url)));
const root=process.argv[2]||'artifacts/workshop';
await mkdir(root,{recursive:true});
const N=512,pixels=N*N,image=Buffer.alloc(4*pixels*layers);
const byte=x=>Math.max(0,Math.min(255,Math.round(x))),sat=x=>Math.max(0,Math.min(1,x));
function set(layer,x,y,a,b,c,d){
  const i=(layer*N+y)*N*4+x;
  image[i]=byte(a);image[i+N]=byte(b);image[i+2*N]=byte(c);image[i+3*N]=byte(d);
}
async function scan([file,digest]){
  const path=join(root,basename(file));
  let data=await readFile(path).catch(()=>null);
  const local=!!data;
  if(!local){
    const res=await fetch('https://dl.polyhaven.org/file/ph-assets/'+file,
      {headers:{'user-agent':'OasisKeep material builder (https://github.com/christophpfeiler94-coder/OasisKeep)'}});
    if(!res.ok)throw Error('Missing CC0 scan '+file);
    data=new Uint8Array(await res.arrayBuffer());
  }
  if(createHash('sha256').update(data).digest('hex')!==digest)throw Error('Wrong source '+file);
  if(!local)await writeFile(path,data);
  return sharp(data).resize(N,N).flip().removeAlpha().toColourspace('srgb').raw().toBuffer();
}
const samples={
  limestone:'sandstone_blocks_04',sandstone:'old_sandstone_02',ashlar:'white_sandstone_bricks',
  adobe:'clay_block_wall',timber:'rough_wood',oak:'oak_wood_planks',palm:'palm_tree_bark',reed:'reed_roof_04',
  linen:'rough_linen',leather:'brown_leather',brocade:'quatrefoil_jacquard_fabric',cotton:'cotton_jersey'
};
for(const [id,name] of Object.entries(samples)){
  const layer=finishes[id],files=src[name];
  const [col,nor,arm]=await Promise.all([files.Diffuse,files.nor_gl,files.arm].map(scan));
  const luma=new Float32Array(pixels);
  let sum=0,square=0,rough=0,tangent=0,cx=0,cy=0;
  for(let i=0;i<pixels;i++){
    const p=i*3;
    const value=Math.log(30+col[p]*.24+col[p+1]*.65+col[p+2]*.11)+Math.log(.38+.62*arm[p]/255);
    sum+=value;square+=value*value;rough+=arm[p+1];luma[i]=value;
    cx+=nor[p];cy+=nor[p+1];
    tangent+=nor[p]**2+nor[p+1]**2;
  }
  const mid=sum/pixels,dev=Math.sqrt(Math.max(square/pixels-mid*mid,0));
  const gain=Math.min(1100,36/Math.max(.001,dev));
  // Some source normals have a constant colour cast. A seamless
  // material must have zero net slope to avoid tilting a whole facade.
  cx/=pixels;cy/=pixels;
  const spread=Math.sqrt(Math.max(1,tangent/pixels-cx*cx-cy*cy));
  const normalGain=Math.min(6.5,35/spread);
  for(let i=0;i<pixels;i++){
    const p=i*3;
    const a=127.5+(luma[i]-mid)*gain;
    const x=i%N,y=Math.floor(i/N);
    const slope=spread<4?gain*.62:0;
    const dx=luma[y*N+(x+N-1)%N]-luma[y*N+(x+1)%N];
    const dy=luma[(y+N-1)%N*N+x]-luma[(y+1)%N*N+x];
    const u=(nor[p]-cx)*normalGain+dx*slope,v=(nor[p+1]-cy)*normalGain+dy*slope;
    // Transfer broad relief to the diffuse channel where the material
    // scan is nearly uniform, especially plain undyed linen and cotton.
    set(layer,i%N,Math.floor(i/N),a+(u+v)*(.19+(dev<.02?.39:0)),
      127.5+u,127.5+v,arm[p+1]);
  }
  console.log(id,dev.toFixed(3),'mean roughness',(rough/(pixels*255)).toFixed(2));
}

// Four original repeating fields. The cut timber is used radially, with
// a narrow guard band between the usable disc and the edge of the map.
let seed=19645;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const tau=2*Math.PI,fract=x=>x-Math.floor(x);
const pits=Array.from({length:96},()=>[rand(),rand(),.014+.082*rand()]);
const cuts=Array.from({length:17},()=>[rand()*tau,rand()*.42,rand()*.0022+.00038]);
function field(id,x,y,grain){
  const u=(x+.5)/N,v=(y+.5)/N;
  if(id==='endgrain'){
    // Date palm is a monocot. The cut reveals scattered vascular bundles
    // and a harder outer rim rather than a hardwood’s annual rings.
    const a=u-.505,b=v-.49,r=Math.hypot(a,b),w=Math.atan2(a,b);
    let notch=0;
    for(const [angle,start,width] of cuts){
      const cross=Math.sin(w-angle);
      if(Math.cos(w-angle)>0&&r>start)notch=Math.max(notch,sat(1-Math.abs(r*cross)/width));
    }
    const rind=sat((r-.395)*11+.3*Math.sin(w*31)+.17*grain);
    const fibre=sat((rand()-.95+.4*r)*4.3);
    const pore=fibre*fibre;
    const gouge=Math.pow(.5+.5*Math.sin(102*v+8*u+Math.sin(7*u)),12);
    const saw=Math.cos(v*512+12*u+Math.sin(12*u))*.049;
    const h=.63-.43*notch-.55*pore-.245*rind-.093*gouge+saw+.33*grain;
    return [h+.026*Math.sin(w*56),h*.51,.8+.16*grain];
  }
  if(id==='wicker'){
    const x=u*18,y=v*18,p=fract(x),q=fract(y);
    const a=Math.sin(p*Math.PI)**.38,b=Math.sin(q*Math.PI)**.38;
    const weave=Math.cos(Math.PI*(Math.floor(x)+Math.floor(y)));
    const h1=a*(.75+weave*.25*Math.cos(Math.PI*(q-.5)));
    const h2=b*(.75-weave*.25*Math.cos(Math.PI*(p-.5)));
    const strand=h1>h2?x:y,fibre=.049*Math.sin(tau*strand*6)+.02*Math.cos(tau*strand*10);
    const h=Math.max(h1,h2)+fibre+.06*grain;
    return [h-.22,h*.93,.63+fibre];
  }
  if(id==='steel'){
    let h=0;
    for(const [x,y,r] of pits){
      const dx=Math.abs(x-u),dy=Math.abs(y-v);
      const d=(Math.min(dx,1-dx)**2+Math.min(dy,1-dy)**2)/(r*r);
      if(d<1)h-=.112*(1-d)**2;
    }
    const s=.044*Math.sin(tau*v*81+Math.sin(u*tau*2))+.021*Math.sin(tau*v*116);
    return [.54+h+s+.17*grain,h*.61+s*.25+.076*grain,.39+grain*.17+s+.08*h];
  }
  const a=fract(u*2)-.5,b=fract(v*2)-.5,d=Math.hypot(a,b);
  const r=Math.max(Math.abs(a),Math.abs(b)),s=(Math.abs(a)+Math.abs(b))*Math.SQRT1_2;
  const star=Math.min(r,s),edge=Math.abs(star-.29),seam=Math.abs(Math.max(r,s)-.467);
  const bead=Math.exp(-((edge*77)**2))+.84*Math.exp(-((seam*98)**2));
  const glaze=.47+.174*Math.cos(tau*d*4)*Math.cos(8*Math.atan2(a,b))+.36*bead+.04*grain;
  return [glaze,.57+.102*bead+.022*grain,.21+.045*grain+.16*bead];
}
const oldSeed=seed,extras=makeRelief(N,rand);
seed=oldSeed;
for(const id of ['endgrain','wicker','steel','faience',...Object.keys(extras)]){
  const evaluate=extras[id]?(x,y)=>extras[id]((x+.5)/N,(y+.5)/N,rand()-.5):(x,y)=>field(id,x,y,rand()-.5);
  const z=new Float32Array(pixels),a=new Float32Array(pixels),r=new Float32Array(pixels);
  for(let i=0;i<pixels;i++)[a[i],z[i],r[i]]=evaluate(i%N,Math.floor(i/N));
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x;
    const dx=z[y*N+(x+N-1)%N]-z[y*N+(x+1)%N];
    const dy=z[((y+N-1)%N)*N+x]-z[((y+1)%N)*N+x];
    const k=127.5/Math.sqrt(dx*dx+dy*dy+.25);
    set(finishes[id],x,y,a[i]*255,127.5+dx*k,127.5+dy*k,r[i]*255);
  }
}
// Keep both dimensions within 8192 pixels, including on mobile.
const paired=Buffer.alloc(image.length);
for(let i=0;i<layers;i++)for(let y=0;y<N;y++){
  const src=4*N*(i*N+y),dst=8*N*((i>>1)*N+y)+(i%2)*4*N;
  image.copy(paired,dst,src,src+4*N);
}
for(const [n,suffix,quality] of [[N,'',84],[128,'-small',85]]){
  const output=await sharp(paired,{raw:{width:N*8,height:N*layers/2,channels:1}}).resize(8*n,n*layers/2)
    .webp({quality,effort:5}).toBuffer();
  await writeFile(new URL('../assets/materials/workshop'+suffix+'.webp',import.meta.url),output);
  console.log(n,output.length);
}
