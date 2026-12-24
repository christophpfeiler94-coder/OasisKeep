import * as THREE from 'three';
import { texture, vec3, mix, smoothstep } from 'three/tsl';
import { MAP_W, MAP_H } from './defs.js';
import { YARDS } from './stores.js';

// Local ambient shadows survive even when the sun's shadow map is off.
// Cache a footprint in model space. Sample only the base of each mesh, then
// stamp that silhouette on the terrain, keeping open yards and arches clear.
const samples = 8, W = MAP_W * samples, H = MAP_H * samples;
const bases = new WeakMap();
function baseOf(g) {
  if (bases.has(g)) return bases.get(g);
  const pts = [], a = g.attributes.position, seen = new Set();
  for (let i=0;i<a.count;i++) {
    const y = a.getY(i);
    if (y > .29) continue;
    const x = Math.round(a.getX(i)*samples), z = Math.round(a.getZ(i)*samples);
    const k=x*512+z;
    if (!seen.has(k)) { seen.add(k); pts.push(x,z); }
  }
  bases.set(g,pts);
  return pts;
}
const brush = [];
for (let y=-5;y<=5;y++) for (let x=-5;x<=5;x++) {
  const d=x*x+y*y;
  if (d > 25) continue;
  brush.push([x,y,Math.round(255*Math.exp(-d*.33)),Math.round(255*Math.exp(-d*.085))]);
}
export function createFootprint() {
  const atlas = new THREE.DataTexture(new Uint8Array(W*H*2), W,H,THREE.RGFormat);
  atlas.magFilter=THREE.LinearFilter; atlas.minFilter=THREE.LinearMipmapLinearFilter;
  atlas.generateMipmaps=true; atlas.needsUpdate=true;
  const shade = (color, uv, grain, land) => {
    const mask = texture(atlas,uv);
    const dirt = mask.g.mul(smoothstep(.15,.83,grain).mul(.56).add(.24)).mul(land);
    const occlusion = mask.r.mul(.43).add(mask.g.mul(.12));
    return mix(color,vec3(.39,.227,.113).mul(grain.mul(.48).add(.73)),dirt).mul(occlusion.oneMinus());
  };
  function paint(records) {
    const data=atlas.image.data;
    data.fill(0);
    function dab(a,b,weight=1) {
      for (const [dx,dy,o,d] of brush) {
        const x=a+dx,y=b+dy;
        if (x<0 || y<0 || x>=W || y>=H) continue;
        const i=(y*W+x)*2;
        data[i]=Math.max(data[i],o*weight);
        data[i+1]=Math.max(data[i+1],d*weight);
      }
    }
    for (const { b,mesh,real } of records.values()) {
      if (['canal','pitch','killingpit'].includes(b.type)) continue;
      const x = (b.x+b.w/2)*samples, y = (b.y+b.h/2)*samples;
      if (b.type === 'aqueduct') { dab(x,y); continue; }
      if (real && mesh) {
        const low=YARDS[b.type]?.4:1; // a knee-high wall darkens little ground: a wide dark ring makes the yard float
        const pts = baseOf(mesh.geometry), c=Math.round(Math.cos(mesh.rotation.y)), s=Math.round(Math.sin(mesh.rotation.y));
        // a flight of stairs is stretched and moved up to its wall
        const moved=b.type === 'stairs', k=moved ? mesh.scale.x : 1;
        const ox=moved ? mesh.position.x*samples : x, oy=moved ? mesh.position.z*samples : y;
        for (let i=0;i<pts.length;i+=2) dab(Math.round(ox+c*k*pts[i]+s*pts[i+1]), Math.round(oy+c*pts[i+1]-s*k*pts[i]),low);
      } else {
        const weight=b.type === 'road' ? .38 : .9;
        for (let u=0;u<b.w*samples;u+=2) for (let v=0;v<b.h*samples;v+=2) dab(b.x*samples+u+1,b.y*samples+v+1,weight);
      }
    }
    atlas.needsUpdate=true;
  }
  return { paint, shade, atlas };
}
