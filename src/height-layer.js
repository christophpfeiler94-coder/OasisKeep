// The supplied terrain tiles are albedo. Estimate relative heights in
// texture space without baking the source's overall colour into the relief.
// Broad gradients have little influence. Wrap neighbours across tile edges.
export function heightLayer(rgba,n,target,offset=0,stride=1) {
  const values=new Float32Array(n*n);
  for(let i=0;i<values.length;i++) {
    const j=i*4;
    values[i]=.25*rgba[j]+.61*rgba[j+1]+.14*rgba[j+2];
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,l=(x+n-6)%n,r=(x+6)%n,t=(y+n-6)%n,b=(y+6)%n;
    const base=(values[y*n+l]+values[y*n+r]+values[t*n+x]+values[b*n+x]+
      values[t*n+l]+values[t*n+r]+values[b*n+l]+values[b*n+r])*.125;
    target[offset+i*stride]=Math.max(3,Math.min(252,Math.round(128+(values[i]-base)*2.1)));
  }
  return target;
}
