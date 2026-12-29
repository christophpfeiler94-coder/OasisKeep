import { isRoad } from './paving.js';
import * as THREE from 'three';
import { texture, vec2, vec3, mix, smoothstep } from 'three/tsl';
import { MAP_W, MAP_H } from './defs.js';
import { daylight } from './light-field.js';
import { lightDirection } from './render-water.js';
import { YARDS } from './stores.js';
import { tileHash } from './core.js';

// Local ambient shadows survive even when the sun's shadow map is off.
// Cache a footprint in model space. Sample only the base of each mesh, then
// stamp that silhouette on the terrain, keeping open yards and arches clear.
// What lies flush with the ground (userData.flush: the iron mine's floor of ore dust) has no foot to darken.
const samples = 8, W = MAP_W * samples, H = MAP_H * samples;
const bases = new WeakMap();
function baseOf(g) {
  if (bases.has(g)) return bases.get(g);
  const pts = [], a = g.attributes.position, seen = new Set(), flush = g.userData.flush ?? -Infinity;
  for (let i=0;i<a.count;i++) {
    const y = a.getY(i);
    if (y > .29 || y < flush) continue;
    const x = Math.round(a.getX(i)*samples), z = Math.round(a.getZ(i)*samples);
    const k=x*512+z;
    if (!seen.has(k)) { seen.add(k); pts.push(x,z); }
  }
  bases.set(g,pts);
  return pts;
}
// Pits and trenches lie in the ground: the terrain is left out where they are. How far inside the opening a point lies, in tiles,
// negative outside. A trench runs on into its neighbours; the edge of a killing pit is broken, sand has slid over its stones.
export const TRENCH=.268, PIT=.405;
export function opening(type,joined,x,y,ragged=0){
  const box=(x0,x1,y0,y1)=>Math.min(x-x0,x1-x,y-y0,y1-y);
  if(type==='killingpit'){
    const r=.12,a=Math.max(0,Math.abs(x-.5)-PIT+r),b=Math.max(0,Math.abs(y-.5)-PIT+r);
    return (a||b?r-Math.hypot(a,b):Math.max(r,box(.5-PIT,.5+PIT,.5-PIT,.5+PIT)))-ragged*.05;
  }
  const lo=.5-TRENCH,hi=.5+TRENCH;
  let d=box(lo,hi,lo,hi);
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(joined(dx,dy))
    d=Math.max(d,box(lo+Math.min(0,dx),hi+Math.max(0,dx),lo+Math.min(0,dy),hi+Math.max(0,dy)));
  return d;
}
export const holeByte=d=>Math.round(255*Math.max(0,Math.min(1,.5+2*d)));

const brush = [];
for (let y=-5;y<=5;y++) for (let x=-5;x<=5;x++) {
  const d=x*x+y*y;
  if (d > 25) continue;
  brush.push([x,y,Math.round(255*Math.exp(-d*.33)),Math.round(255*Math.exp(-d*.085))]);
}
export function createFootprint() {
  const atlas = new THREE.DataTexture(new Uint8Array(W*H*4), W,H)   // contact shadow, trodden earth, opening;
  atlas.magFilter=THREE.LinearFilter; atlas.minFilter=THREE.LinearMipmapLinearFilter;
  atlas.generateMipmaps=true; atlas.needsUpdate=true;
  const shade = (color, uv, grain, land) => {
    const mask = texture(atlas,uv);
    // A sunlit wall throws light on the sand before it: on that side the foot is dark only close to the stones.
    const ahead = texture(atlas,uv.add(lightDirection.xz.normalize().mul(vec2(.55/MAP_W,.55/MAP_H)))).g;
    const sunny = mask.g.sub(ahead).max(0).div(mask.g.max(.05)).mul(daylight);
    const dirt = mask.g.mul(smoothstep(.15,.83,grain).mul(.56).add(.24)).mul(land).mul(sunny.mul(.4).oneMinus());
    const occlusion = mask.r.mul(.43).add(mask.g.mul(.12)).mul(sunny.mul(.7).oneMinus());
    return mix(color,vec3(.39,.227,.113).mul(grain.mul(.48).add(.73)),dirt).mul(occlusion.oneMinus());
  };
  // Leaving part of the ground out costs the graphics card its early depth test, so it only starts with the first pit.
  const grounds=[];
  let open=false;
  const cut=([m,uv])=>{m.maskNode=texture(atlas,uv).b.lessThan(.5);m.needsUpdate=true;};
  const pierce=(...materials)=>{grounds.push(...materials);if(open)materials.forEach(cut);};     // Ultra's grounds may come after the first pit
  function dig(pits,data){
    const trench=new Set(pits.filter(b=>b.type==='pitch').map(b=>b.y*MAP_W+b.x));
    for(const b of pits)for(let j=-3;j<samples+3;j++)for(let i=-3;i<samples+3;i++){
      const px=b.x*samples+i,py=b.y*samples+j;
      if(px<0||py<0||px>=W||py>=H)continue;
      const d=opening(b.type,(x,y)=>trench.has((b.y+y)*MAP_W+b.x+x),(i+.5)/samples,(j+.5)/samples,tileHash(px,py));
      const k=(py*W+px)*4,near=Math.exp(-((Math.min(0,d)/.2)**2));
      data[k]=Math.max(data[k],90*near);
      data[k+1]=Math.max(data[k+1],(150+90*tileHash(px+31,py))*near);
      data[k+2]=Math.max(data[k+2],holeByte(d));
    }
    if(pits.length&&!open){open=true;grounds.forEach(cut);}
  }
  // The mark one building leaves, as a small picture of its own. It is worked out once: what is built next door does not alter it.
  function stamp({ b,mesh,real },stands) {
    const size=Math.max(b.w,b.h)*samples+96,left=Math.floor((b.x+b.w/2)*samples-size/2),upper=Math.floor((b.y+b.h/2)*samples-size/2);
    const data=new Uint8Array(2*size*size);let x0=size,y0=size,x1=-1,y1=-1;
    function dab(a,b,weight=1) {
      for (const [dx,dy,o,d] of brush) {
        const x=a+dx,y=b+dy;
        const u=x-left,v=y-upper;
        if (x<0 || y<0 || x>=W || y>=H || u<0 || v<0 || u>=size || v>=size) continue;
        const i=(v*size+u)*2;
        if(u<x0)x0=u;if(u>x1)x1=u;if(v<y0)y0=v;if(v>y1)y1=v;
        data[i]=Math.max(data[i],o*weight);
        data[i+1]=Math.max(data[i+1],d*weight);
      }
    }
    const x = (b.x+b.w/2)*samples, y = (b.y+b.h/2)*samples;
    if (b.type === 'aqueduct' && !b.paved) dab(x,y);
    else if (stands) {
      const low=YARDS[b.type]?.4:1; // a knee-high wall darkens little ground: a wide dark ring makes the yard float
      const pts = baseOf(mesh.geometry), c=Math.round(Math.cos(mesh.rotation.y)), s=Math.round(Math.sin(mesh.rotation.y));
      // a flight of stairs is stretched and moved up to its wall
      const moved=b.type === 'stairs', k=moved ? mesh.scale.x : 1;
      const ox=moved ? mesh.position.x*samples : x, oy=moved ? mesh.position.z*samples : y;
      for (let i=0;i<pts.length;i+=2) dab(Math.round(ox+c*k*pts[i]+s*pts[i+1]), Math.round(oy+c*pts[i+1]-s*k*pts[i]),low);
    } else {
      const weight=isRoad(b) ? .52 : .9;
      for (let u=0;u<b.w*samples;u+=2) for (let v=0;v<b.h*samples;v+=2) dab(b.x*samples+u+1,b.y*samples+v+1,weight);
    }
    const w=Math.max(0,x1-x0+1),h=Math.max(0,y1-y0+1),mark=new Uint8Array(2*w*h);
    for(let v=0;v<h;v++)mark.set(data.subarray(2*((y0+v)*size+x0),2*((y0+v)*size+x0+w)),2*v*w);
    return {x:left+x0,y:upper+y0,w,h,mark};
  }
  const marks=new WeakMap();                                   // record -> its mark, and what it was worked out from
  function markOf(rec){
    const {b,mesh,real}=rec,stands=!!(real&&mesh),old=marks.get(rec);
    const from=[stands&&mesh.geometry,b.type,b.paved,b.x,b.y,b.w,b.h,stands&&mesh.rotation.y,stands&&mesh.position.x,stands&&mesh.position.z,stands&&mesh.scale.x];
    if(old&&from.every((v,i)=>v===old.from[i]))return old.mark;
    const mark=stamp(rec,stands);marks.set(rec,{from,mark});return mark;
  }
  function paint(records) {
    const data=atlas.image.data,pits=[];
    data.fill(0);
    for (const rec of records.values()) {
      const b=rec.b;
      if (b.type === 'pitch' || b.type === 'killingpit') { if (rec.real) pits.push(b); continue; }
      if (b.type === 'canal') continue;
      const {x,y,w,h,mark}=markOf(rec);
      for(let v=0,k=0;v<h;v++)for(let i=((y+v)*W+x)*4,end=i+w*4;i<end;i+=4,k+=2){
        if(mark[k]>data[i])data[i]=mark[k];
        if(mark[k+1]>data[i+1])data[i+1]=mark[k+1];
      }
    }
    dig(pits,data);
    atlas.needsUpdate=true;
  }
  return { paint, shade, pierce, atlas };
}
