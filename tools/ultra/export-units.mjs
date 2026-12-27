import { openLab } from '../fidelity/lab.mjs';
import { writeFileSync } from 'node:fs';
// node tools/ultra/export-units.mjs <dir> [kind ...]
const out=process.argv[2],only=process.argv.slice(3);
const l=await openLab({width:400,height:300,quiet:true});
const kinds=await l.page.evaluate(async()=>{const A=lab.assets,D=lab.defs;for(const k of [...Object.keys(D.UNITS),...A.LIVING])A.wantUnit(k);
 lab.stage('footmen');await lab.settle(6);for(const k of [...Object.keys(D.UNITS),...A.LIVING])A.wantUnit(k);await lab.settle(7);
 return [...Object.keys(D.UNITS),...A.LIVING].flatMap(k=>[k,k+'@rider',k+'@torch']).filter(k=>A.getUnitModel(k)?.frames?.idle?.attributes&&!A.getUnitModel(k).gear);});
for(const k of only.length?kinds.filter(k=>only.includes(k)):kinds){
 const r=await l.page.evaluate(async k=>{
  const T=await import('three/webgpu'),TSL=await import('three/tsl');const m=lab.assets.getUnitModel(k),g=m.frames.idle,map=m.mat[0].map||null,R=lab.R._dbg.renderer;
  const b64=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s);};
  const f=a=>{if(!a)return null;const o=new Float32Array(a.count*a.itemSize);for(let i=0;i<a.count;i++)for(let c=0;c<a.itemSize;c++)o[i*a.itemSize+c]=a.getComponent(i,c);return b64(o);};
  const res={pos:f(g.attributes.position),nor:f(g.attributes.normal),uv:f(g.attributes.uv),wcol:f(g.attributes._wcol),col:f(g.attributes.color),idx:b64(Uint32Array.from(g.index?g.index.array:[...Array(g.attributes.position.count).keys()]))};
  if(map){const w=map.image.width,h=map.image.height,rt=new T.RenderTarget(w,h,{depthBuffer:false});rt.texture.colorSpace=T.SRGBColorSpace;
   const mat=new T.NodeMaterial();mat.fragmentNode=TSL.vec4(TSL.pow(TSL.texture(map,TSL.uv().flipY?TSL.uv():TSL.uv()).rgb,TSL.vec3(1/2.2)),1);
   rt.texture.colorSpace=T.NoColorSpace;const q=new T.QuadMesh(mat);const old=R.getRenderTarget();R.setRenderTarget(rt);q.render(R);R.setRenderTarget(old);
   const px=await R.readRenderTargetPixelsAsync(rt,0,0,w,h);const row=px.length/h;const c=document.createElement('canvas');c.width=w;c.height=h;const im=new ImageData(w,h);
   for(let y=0;y<h;y++)im.data.set(px.subarray(y*row,y*row+w*4),y*w*4);c.getContext('2d').putImageData(im,0,0);res.png=c.toDataURL('image/png').split(',')[1];res.w=w;res.h=h;res.flipY=map.flipY;rt.dispose();}
  return res;},k);
 const n=k.replace('@','_');for(const a of ['pos','nor','uv','wcol','col','idx'])if(r[a])writeFileSync(`${out}/${n}.${a}`,Buffer.from(r[a],'base64'));
 if(r.png)writeFileSync(`${out}/${n}.png`,Buffer.from(r.png,'base64'));console.log(k,r.w,r.h,r.flipY);
}
await l.close();
