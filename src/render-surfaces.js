import * as T from 'three';
import { texture, int, vec3, dFdx, dFdy, dot, cross, normalize, clamp,
  normalGeometry, positionGeometry, positionView, materialNormal } from 'three/tsl';
import { layers, surfacePixels } from './surface-library.js';

// R modulates the base colour, GB hold a tangent normal, A holds roughness.
// Sampling a full layer per material keeps UV repeats inside their own mip
// chain. Bind the array once even on devices with a 16-sampler limit.
function arrayTexture(bytes,n){
  const t=new T.DataArrayTexture(bytes,n,n,layers);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.generateMipmaps=true;t.anisotropy=8;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}
const placeholder=new Uint8Array(layers*4);
for(let i=0;i<layers;i++)placeholder.set([128,128,128,189],i*4);
const bank=texture(arrayTexture(placeholder,1));
bank.mergeable=false;
const jobs=new Map(),retry=new Map();
export function surfaceResolution(){return bank.value.image.width;}
async function load(n){
  const url=new URL('../assets/materials/workshop'+(n===128?'-small':'')+'.webp',import.meta.url);
  const el=await new T.ImageLoader().loadAsync(url.href);
  if(surfaceResolution()>=n)return;
  if(el.width!==n*8||el.height!==n*layers/2)throw Error('Incorrect material sheet size');
  // One strip at a time limits peak readback memory during a 4K capture.
  const canvas=document.createElement('canvas');
  canvas.width=n*4;canvas.height=n;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const data=new Uint8Array(n*n*4*layers);
  for(let i=0;i<layers;i++){
    ctx.drawImage(el,(i%2)*4*n,(i>>1)*n,n*4,n,0,0,n*4,n);
    const pixels=ctx.getImageData(0,0,n*4,n).data;
    data.set(surfacePixels(n*4,n,pixels).bytes,i*n*n*4);
  }
  canvas.width=canvas.height=1;
  const old=bank.value;
  bank.value=arrayTexture(data,n);old.dispose();
}
export function loadSurfaces(close=false){
  const n=close?512:128;
  if(surfaceResolution()>=n||(retry.get(n)||0)>performance.now())return;
  if(!jobs.has(n)){
    jobs.set(n,load(n).catch(error=>{
      jobs.delete(n);retry.set(n,performance.now()+30000);
      console.warn('Using the current surface resolution',error);
    }));
  }
  return jobs.get(n);
}
export function sampleFinish(id,coord){
  return bank.sample(coord).depth(int(id));
}

// Project in model space. Compute the screen derivatives of this same
// surface in view space, so instances can pitch, roll, or scale unevenly
// without rotating their relief towards a fixed world direction.
export function projectedFinish(id,scale,p=positionGeometry,N=normalGeometry){
  const a=N.abs().pow(5),w=a.div(a.x.add(a.y).add(a.z).max(1e-6));
  const q=p.mul(scale);
  const x=sampleFinish(id,q.zy).mul(w.x),y=sampleFinish(id,q.xz).mul(w.y),z=sampleFinish(id,q.xy).mul(w.z);
  const sample=x.add(y).add(z);
  const slope=vec3(y.g.add(z.g),x.b.add(z.b),x.g.add(y.b)).mul(2).sub(w.oneMinus());
  return {sample,normal:strength=>slopeNormal(slope,p,strength)};
}
function slopeNormal(slope,p,strength){
  const n=materialNormal,dx=dFdx(positionView),dy=dFdy(positionView);
  const u=cross(dy,n),v=cross(n,dx);
  const det=dot(dx,u);
  const grad=u.mul(dot(dFdx(p),slope)).add(v.mul(dot(dFdy(p),slope)));
  const amp=det.sign().div(det.abs().max(1e-9)).mul(strength);
  return normalize(n.add(clamp(grad.mul(amp),-.42,.42)));
}

export function paintSurface(paint,sample,strength){
  return paint.mul(sample.r.sub(.5).mul(strength).add(1).max(.08));
}
export function surfaceCavity(sample){
  return sample.r.sub(.31).min(0).mul(.81).add(1);
}
