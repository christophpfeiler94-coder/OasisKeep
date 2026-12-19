// Bake a small amount of indirect-light occlusion into mesh vertices.
// One voxel field per distinct model. It is built on the LOD worker and
// discarded after the bake. The byte per vertex is shared by all three LODs.
const R = 44, layer = R * R;
const rays = [];
for (let i=0;i<30;i++) {
  const z = (i + .5) / 15 - 1, r = Math.sqrt(1-z*z), a = i * 2.3999632297;
  rays.push([Math.sin(a)*r, Math.cos(a)*r, z]);
}
export function shelterBake(position, normal, index) {
  const n = position.length / 3;
  const values = new Uint8Array(n).fill(255);
  if (!normal || n === 0 || !index?.length) return values;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) {
    const k = i % 3;
    lo[k] = Math.min(lo[k], position[i]); hi[k] = Math.max(hi[k], position[i]);
  }
  const scale = (R-3)/Math.max(.0001, hi[0]-lo[0], hi[1]-lo[1], hi[2]-lo[2]);
  const occ = new Uint8Array(R*layer), p = new Float32Array(position.length);
  for (let i=0;i<p.length;i++) p[i] = 1.5 + (position[i] - lo[i%3])*scale;
  const cell = (x,y,z) => (x|0) + (y|0)*R + (z|0)*layer;
  for (let i=0;i<index.length;i+=3) {
    const a=3*index[i], b=3*index[i+1], c=3*index[i+2];
    const x=p[a], y=p[a+1], z=p[a+2];
    const u=p[b]-x, v=p[b+1]-y, w=p[b+2]-z, l=p[c]-x, m=p[c+1]-y, h=p[c+2]-z;
    const steps = Math.max(1,Math.ceil(Math.max(Math.abs(u),Math.abs(v),Math.abs(w),Math.abs(l),Math.abs(m),Math.abs(h))*1.28));
    for (let j=0;j<=steps;j++) for (let k=0;k<=steps-j;k++) {
      const t=j/steps, s=k/steps;
      occ[cell(x+u*t+l*s,y+v*t+m*s,z+w*t+h*s)] = 1;
    }
  }
  const reach = [1.01,2,3,4,5,6,7,8];
  for (let i=0;i<n;i++) {
    const k=i*3, nx=normal[k], ny=normal[k+1], nz=normal[k+2];
    const x=p[k]+nx*.79, y=p[k+1]+ny*.79, z=p[k+2]+nz*.79;
    let obscured=0, sum=0;
    for (const [u,v,w] of rays) {
      const cosine=nx*u+ny*v+nz*w;
      if (cosine<=.07) continue;
      sum += cosine;
      for (let j=0;j<reach.length;j++) {
        const d=reach[j], a=x+u*d, b=y+v*d, c=z+w*d;
        if (b < 1) { obscured += cosine*.67; break; }
        if (a<0 || c<0 || a>=R || b>=R || c>=R) break;
        if (occ[cell(a,b,c)]) { obscured += cosine*(1-.115*j); break; }
      }
    }
    if (sum) values[i]=Math.round(255-164*obscured/sum);
  }
  return values;
}
