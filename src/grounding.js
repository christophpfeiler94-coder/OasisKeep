// Foot placement is visual. Never feed pose data or the camera back into
// simulation paths. Model X faces forwards and its Z points to the right.
const cap=(x,limit)=>Math.max(-limit,Math.min(limit,x));
export function groundFrame(out,at,x,z,dir,radius=.18) {
  const xSlope=cap((at(x+radius,z)-at(x-radius,z))/(radius*2),.595);
  const zSlope=cap((at(x,z+radius)-at(x,z-radius))/(radius*2),.595);
  const c=Math.cos(dir),s=Math.sin(dir);
  out.along=c*xSlope+s*zSlope;out.across=c*zSlope-s*xSlope;
  out.height=at(x,z);
  return out;
}

// Knee bend after a fall is always nonnegative. Use the other half of the
// existing highp float to pack a standing actor's two ground gradients.
// 22 bits fit exactly in a float32, including at the most oblique pitches.
export function footCode(along,across,lean=0) {
  // Feet remain planted during a lunge. Convert the contact plane into
  // the pitched instance's local frame before sending it to the shader.
  if(lean){
    const c=Math.cos(lean),s=Math.sin(lean),d=c+along*s;
    along=(along*c-s)/d;across/=d;
  }
  if(Math.abs(along)+Math.abs(across)<.006)return 0;
  const fixed=x=>1024+Math.round(cap(x,.99)*1024);
  return -(1+fixed(along)*2048+fixed(across));
}
export function wheelAngles(out,along,across) {
  const pitch=out.pitch=Math.atan(along);
  out.roll=-Math.atan(across*Math.cos(pitch));
  return out;
}

// Bilinear dune support at the subcell centre. The old nearest sample
// caused a vertical step each time a foot crossed a quarter of a tile.
export function duneHeight(grid,W,H,x,y,res){
  if(x<0||y<0||x>=W||y>=H)return 0;
  const stride=W*res;
  const u=Math.max(0,x*res-.5),v=Math.max(0,y*res-.5);
  const a=u|0,b=v|0,du=u-a,dv=v-b;
  const i=a+b*stride,j=a+1<stride?1:0,k=b+1<H*res?stride:0;
  return (grid[i]*(1-du)+grid[i+j]*du)*(1-dv)+(grid[i+k]*(1-du)+grid[i+k+j]*du)*dv;
}

// Apply the same pitch, roll then world heading as the vehicle mesh.
// Converts a seat in scaled vehicle coordinates into a world location.
export function seatAt(out,lx,ly,lz,x,y,z,dir,pitch,roll) {
  const c=Math.cos(pitch),s=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
  const a=ly*cr-lz*sr,side=ly*sr+lz*cr,f=lx*c-a*s;
  out.x=x+Math.cos(dir)*f-Math.sin(dir)*side;
  out.y=y+lx*s+a*c;
  out.z=z+Math.sin(dir)*f+Math.cos(dir)*side;
  return out;
}
