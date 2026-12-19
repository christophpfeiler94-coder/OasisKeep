// The close-up grass tile contains both dark soil and light petals. The
// yellow tips of fine blades should not read as deep crevices next to the
// flowers. Estimate the low relief of the canopy separately from its colour.
const byte=v=>Math.max(0,Math.min(255,Math.round(v)));
const sat=v=>Math.max(0,Math.min(1,v));
export function meadowNormals(rgb,n){
  if(rgb.length!==3*n*n||n<4)throw Error('Expected square RGB grass.');
  const out=Buffer.alloc(4*n*n),h=new Float32Array(n*n);
  for(let i=0;i<n*n;i++){
    const r=rgb[i*3],g=rgb[i*3+1],b=rgb[i*3+2];
    const green=sat((g-r+19)/46)*sat((g-b)/56);
    const petal=sat((b-77)/96)*sat((r-125)/83);
    h[i]=.32*sat((r+2*g+b-93)/430)+.48*green+.23*petal;
    out[i*4+2]=byte(215-40*green-15*petal);
  }
  // Wrap all taps so the normal at the seam agrees with the albedo there.
  const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,l=at(x-1,y),r=at(x+1,y),t=at(x,y-1),b=at(x,y+1);
    const tl=at(x-1,y-1),tr=at(x+1,y-1),bl=at(x-1,y+1),br=at(x+1,y+1);
    const nx=(2*(l-r)+tl+bl-tr-br)*.57,ny=(2*(b-t)+bl+br-tl-tr)*.57;
    const gain=127/Math.hypot(nx,ny,1);
    out[4*i]=byte(128+gain*nx);out[4*i+1]=byte(128+gain*ny);
    const neighbours=.125*(l+r+t+b+tl+tr+bl+br);
    out[4*i+3]=byte(249-116*Math.max(0,neighbours-h[i]));
  }
  return out;
}
