// node tools/bake-joinery.mjs [local CC0 cache]
// Eight matching albedo, tangent normal, roughness and metallic tiles.
// Timber grain runs in V. All layers are independent, with no atlas bleed.
import { readFile,mkdir,writeFile } from 'node:fs/promises';
import { join,basename } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { stock,stockCount } from '../src/joinery.js';

const manifest=JSON.parse(await readFile(new URL('./joinery-sources.json',import.meta.url)));
const cache=process.argv[2]||'artifacts/joinery';
await mkdir(cache,{recursive:true});
const N=1024,L=N*N,tau=2*Math.PI;
const byte=x=>Math.round(Math.max(0,Math.min(255,x)));
const sat=x=>Math.max(0,Math.min(1,x));
const mix=(x,y,k)=>x+(y-x)*k;
const smooth=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u);};
const output=Buffer.alloc(3*L*stockCount);
const physics=Buffer.alloc(4*L*stockCount);
async function get([key,digest],turn){
  const filename=join(cache,basename(key));
  let bytes=await readFile(filename).catch(()=>null);
  const local=!!bytes;
  if(!local){
    const req=await fetch('https://dl.polyhaven.org/file/ph-assets/'+key,{
      headers:{'user-agent':'asset-build/1.0'}});
    if(!req.ok)throw Error('Missing CC0 scan '+key);
    bytes=new Uint8Array(await req.arrayBuffer());
  }
  if(createHash('sha256').update(bytes).digest('hex')!==digest)throw Error('Unexpected image bytes '+key);
  if(!local)await writeFile(filename,bytes);
  const p=sharp(bytes).removeAlpha().toColourspace('srgb').resize(N,N);
  if(turn)p.rotate(270);
  return p.raw().toBuffer();
}
async function scan(name,turn=false){
  const src=manifest[name];
  const [col,nor,arm]=await Promise.all([src.Diffuse,src.nor_gl,src.arm].map(q=>get(q,turn)));
  const mean=[0,0,0,0,0,0];
  const lum=new Float32Array(L),nx=new Float32Array(L),ny=new Float32Array(L);
  const rgb=Buffer.alloc(L*3),ao=new Float32Array(L),rough=new Float32Array(L),metal=new Float32Array(L);
  for(let i=0;i<L;i++){
    const j=3*((N-1-(i>>10))*N+i%N);
    for(let k=0;k<3;k++){
      rgb[i*3+k]=col[j+k];mean[k]+=col[j+k]/L;
    }
    lum[i]=.24*col[j]+.67*col[j+1]+.09*col[j+2];
    nx[i]=turn?127.5-nor[j+1]:nor[j]-127.5;
    ny[i]=turn?nor[j]-127.5:nor[j+1]-127.5;
    mean[3]+=nx[i]/L;mean[4]+=ny[i]/L;
    ao[i]=arm[j]/255;mean[5]+=ao[i]/L;
    rough[i]=arm[j+1]/255;metal[i]=arm[j+2]/255;
  }
  const grey=.24*mean[0]+.67*mean[1]+.09*mean[2];
  for(let i=0;i<L;i++){
    nx[i]=(nx[i]-mean[3])/127;ny[i]=(ny[i]-mean[4])/127;
    lum[i]-=grey;ao[i]-=mean[5];
  }
  return {rgb,mean,lum,nx,ny,ao,rough,metal};
}
function write(name,i,r,g,b,nx,ny,rough,metal){
  const layer=stock[name];
  const j=(i>>10)*4*N+i%N+2*L*2*(layer>>2)+N*(layer%4);
  output[j*3]=byte(r);output[j*3+1]=byte(g);output[j*3+2]=byte(b);
  const k=(i>>10)*8*N+i%N+8*L*(layer>>1)+4*N*(layer%2);
  const d=1/Math.sqrt(1+nx*nx+ny*ny);
  physics[k]=byte(127.5+127.5*d*nx);
  physics[k+N]=byte(127.5+127.5*d*ny);
  physics[k+2*N]=byte(rough*255);physics[k+3*N]=byte(metal*255);
}
let seed=173114;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function noise(w,h=w){
  const v=Float32Array.from({length:w*h},()=>random()*2-1);
  return (u,t)=>{
    let x=(u-Math.floor(u))*w,y=(t-Math.floor(t))*h;
    const i=Math.floor(x),j=Math.floor(y),k=(i+1)%w,p=j*w,q=(j+1)%h*w;
    x=smooth(0,1,x-i);y=smooth(0,1,y-j);
    return mix(mix(v[p+i],v[p+k],x),mix(v[q+i],v[q+k],x),y);
  };
}
const smudge=noise(8,7),dust=noise(37),grain=noise(274,7),crackle=noise(161);
const oak=await scan('rough_wood'),heart=await scan('dark_wood',true),pine=await scan('brown_planks_08',true);
const hide=await scan('fabric_leather_01'),pores=await scan('brown_leather');
const iron=await scan('metal_plate_02'),scale=await scan('rusty_metal_04'),rust=await scan('rust_coarse_01');
const offset=(i,x,y)=>((i+x)&1023)+(((i>>10)+y)&1023)*N;
const poresIndex=(i,d)=>((i*d)&1023)+(((i>>10)*d)&1023)*N;
function timber(name,wood,tint,fibre,strength,relief){
  for(let i=0;i<L;i++){
    const x=i%N/N,y=(i>>10)/N,j=poresIndex(i,2),z=(i+333*N+97)%L;
    const a=wood.lum[i],b=fibre.lum[j],c=wood.ao[i];
    const stain=smudge(x,y)+.52*dust(x,y)+.34*grain(x,y)+.13*crackle(x,y);
    const age=smooth(-15,35,a-.51*b+stain*15);
    const exposure=.95+.077*stain;
    const mod=(a*strength+.29*b+68*c+grain(x,y)*8+crackle(x,y)*3);
    const r=(tint[0]+mod*1.1+age*3)*exposure;
    const g=(tint[1]+mod*.99+age*8)*exposure;
    const bl=(tint[2]+mod*.847+age*15)*exposure;
    const normal=(d,e,axis)=>wood[axis][i]*relief+fibre[axis][j]*.52+
      (wood.lum[offset(i,-d,-e)]-wood.lum[offset(i,d,e)])*.0034+.039*pores[axis][z];
    write(name,i,r,g,bl,normal(1,0,'nx'),normal(0,1,'ny'),
      .41*wood.rough[i]+.415+.16*age+.066*stain-.19*c,0);
  }
}
timber('oak',oak,[160,106,65],heart,1.51,1.04);
timber('heart',heart,[106,59,30],oak,1.65,2.52);
timber('pine',pine,[183,129,76],oak,1.77,1.44);

for(let i=0;i<L;i++){
  const u=i%N/N,v=(i>>10)/N,j=poresIndex(i,3);
  const micro=crackle(u,v),broad=smudge(u,v),splash=dust(u,v);
  // Sun-baked hide with a lighter abraded nap on raised scales.
  const wear=smooth(-10,22,hide.lum[i]+pores.lum[j]+17*broad+7*splash);
  const leather=hide.lum[i]*1.51+pores.lum[j]*.66+10*broad+3.1*micro+15*hide.ao[i];
  write('hide',i,127+leather+39*wear,54+.82*leather+33*wear,25+.61*leather+21*wear,
    .82*hide.nx[i]+.68*pores.nx[j],.82*hide.ny[i]+.68*pores.ny[j],
    .19+.48*hide.rough[i]+.24*pores.rough[j]+.147*wear,0);
  const pit=rust.lum[i]*.062+scale.lum[i]*.019+.34*broad+.19*micro+.24*splash;
  const polish=iron.metal[i]*.6+scale.metal[i]*.32+.16*splash;
  // Forged iron: a warm charcoal scale from the hammer, rubbed grey where it is handled, with a thin brown bloom in the pits
  // only. Rust in broad patches read as camouflage on the wheels.
  const bloom=.62*smooth(.55,1.9,pit),hammer=scale.lum[i]*.34+iron.lum[i]*.8;
  const grey=86+hammer+10*polish+micro*6+5*broad;
  const worn=rust.lum[i]*.7+5*splash+5*micro;
  const dx=1.5*iron.nx[i]+.83*scale.nx[i]+1.49*rust.nx[i];
  const dy=1.5*iron.ny[i]+.83*scale.ny[i]+1.49*rust.ny[i];
  write('iron',i,mix(grey*1.03,99+worn,bloom),mix(grey*.97,70+worn*.78,bloom),
    mix(grey*.9,48+worn*.56,bloom),dx*.72,dy*.72,mix(.34+iron.rough[i]*.3-.05*polish,.78,bloom),mix(.62,.1,bloom));
  const patina=smooth(.68,1.97,pit-.57*splash-.6*broad+.29);
  const brass=iron.lum[i]*1.78+scale.lum[i]*.43+rust.lum[i]*.57+9*broad;
  write('brass',i,mix(211+brass,68+worn*.51,patina),mix(155+brass*.85,89+worn*.75,patina),
    mix(63+brass*.66,61+worn*.53,patina),dx*.84,dy*.84,
    .14+iron.rough[i]*.303+.293*patina,.89-.79*patina);
}

// Grain on the sawn ends is perpendicular to the long fibres. Saw marks,
// ray fleck, irregular growth and drying checks share one relief field.
function reliefTile(name,fn,strength){
  const h=new Float32Array(L),pigment=new Float32Array(4*L);
  for(let i=0;i<L;i++){
    const [r,g,b,f,d]=fn(i%N/N,(i>>10)/N,i);
    pigment.set([r,g,b,f],4*i);h[i]=d;
  }
  for(let i=0;i<L;i++){
    const p=i*4;
    write(name,i,pigment[p],pigment[p+1],pigment[p+2],
      strength*(h[offset(i,-1,0)]-h[offset(i,1,0)]),
      strength*(h[offset(i,0,-1)]-h[offset(i,0,1)]),pigment[p+3],0);
  }
}
const checks=Array.from({length:15},()=>[random()*tau,.129+random()*.29,random()*30,.003+random()*.006]);
reliefTile('end',(u,v,i)=>{
  const x=u-.456,y=v-.534,t=Math.atan2(y,x);
  const a=smudge(u,v),b=dust(u,v),c=crackle(u,v);
  const radius=Math.hypot(x,y)+.0065*a+.0017*b+.0008*c;
  const r=radius+.013*Math.sin(t*5+radius)*radius+.007*Math.sin(radius*19);
  const ring=Math.pow(.5+.5*Math.sin(tau*(49*r+.224*a+.5*Math.sin(33*r))),3);
  const fleck=Math.sin(227*t+b*r*4+.8*c);
  let split=0;
  for(const [angle,start,seed,width] of checks){
    const l=x*Math.cos(angle)+y*Math.sin(angle);
    if(l<start)continue;
    const distance=Math.abs(x*Math.sin(angle)-y*Math.cos(angle)+.0035*Math.sin(l*43+seed)+.0023*b+.0014*c);
    split=Math.max(split,1-smooth(0,width*smooth(start,.53,l),distance));
  }
  const tone=-ring*46+fleck*6+5*a+11*b+6*c+.49*oak.lum[i]-split*123;
  return [177+tone,122+.76*tone,75+.56*tone,.74+.1*ring+.15*split,
    .22*ring-.884*split+.03*c+.03*fleck+.0017*oak.lum[i]];
},.88);

// The coarse winding and finer yarns have opposing lays. There is an
// integral number of strands across each repeat so the ends meet.
reliefTile('hemp',(u,v,i)=>{
  const a=smudge(u,v),b=dust(u,v),c=crackle(u,v);
  const angle=tau*(u*5+v*3+.021*b+.008*c);
  const strand=Math.pow(.5+.5*Math.cos(angle),.236);
  const yarn=Math.sin(tau*(u*47-v*36+.053*b+.067*c)+1.2*Math.sin(angle));
  const fuzz=grain(u+v,v)+.5*random();
  const thread=31*yarn+13*fuzz+11*c+5*b+8*a+.27*oak.lum[i];
  const tone=61*(strand-.78)+thread*.7;
  return [199+tone,152+tone*.93,84+tone*.82,.79+.075*fuzz,.68*strand+.039*yarn+.016*fuzz];
},2.52);

async function save(name,pixels,w,h,c,n,quality){
  const buffer=await sharp(pixels,{raw:{width:w,height:h,channels:c}})
    .resize(w*n/N,h*n/N).webp({quality,effort:5,smartSubsample:true}).toBuffer();
  const suffix=n===N?'':'-small';
  const file='joinery'+name+suffix+'.webp';
  await writeFile(new URL('../assets/materials/'+file,import.meta.url),buffer);
  console.log(file,w*n/N,h*n/N,buffer.length);
}
for(const n of [256,N]){
  await save('',output,4*N,2*N,3,n,n===N?91:87);
  await save('-surface',physics,8*N,4*N,1,n,n===N?85:87);
}
