import * as T from 'three';
import { Fn, If, struct, texture, int, vec3, vec4, dFdx, dFdy, dot, cross, normalize, clamp,
  normalGeometry, positionGeometry, positionView, materialNormal } from 'three/tsl';
import { materialSheet } from './material-sheets.js';
import { layers } from './surface-library.js';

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
  const data=await materialSheet(url,n,layers,2);
  if(surfaceResolution()>=n)return;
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
// One axis nearly always wins outright; the others are then not read. when: a condition under which the surface is seen at all.
const Finish=struct({grain:'vec4',lean:'vec3'});
export function projectedFinish(id,scale,p=positionGeometry,N=normalGeometry,when=null){
  const a=N.abs().pow(5),w=a.div(a.x.add(a.y).add(a.z).max(1e-6));
  const q=p.mul(scale);
  const read=Fn(()=>{
    const sample=vec4(0).toVar(),slope=vec3(0).toVar();
    const ways=[[q.zy,w.x,c=>vec3(0,c.b,c.g)],[q.xz,w.y,c=>vec3(c.g,0,c.b)],[q.xy,w.z,c=>vec3(c.g,c.b,0)]].map(([at,k,lean])=>
      ({at:at.toVar(),k:k.toVar(),lean,dx:dFdx(at).toVar(),dy:dFdy(at).toVar()}));
    const all=()=>ways.forEach(({at,k,lean,dx,dy},i)=>If(k.greaterThan(.01),()=>{
      const c=sampleFinish(id,at).grad(dx,dy).toVar();
      sample.addAssign(c.mul(k));slope.addAssign(lean(c.mul(2).sub(1)).mul(k));
    }));
    if(when)If(when,all);else all();
    return Finish(sample,slope);
  })();
  const sample=read.get('grain'),slope=read.get('lean');
  return {sample,normal:(strength,base)=>slopeNormal(slope,p,strength,base)};
}
function slopeNormal(slope,p,strength,n=materialNormal){
  const dx=dFdx(positionView),dy=dFdy(positionView);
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
