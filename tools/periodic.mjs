// A seam cut through a region of similar colour preserves the outlines of
// gravel and cracked clay better than averaging the whole overlap. Work in a
// transposed buffer on the second pass. Pin the ends of the second cut to the
// same column to preserve continuity across the first join.
function join(data,w,h,overlap) {
  const size=w-overlap, stride=3*w, middle=overlap>>1;
  const margin=Math.max(3,overlap>>3);
  const out=Buffer.alloc(size*h*3), parent=new Int8Array(overlap*h);
  let cost=new Float64Array(overlap).fill(Infinity);
  let next=new Float64Array(overlap).fill(Infinity);
  cost[middle]=0;
  for(let y=0;y<h;y++) {
    for(let x=margin;x<overlap-margin;x++) {
      let best=x;
      if(cost[x-1]<cost[best])best=x-1;
      if(cost[x+1]<cost[best])best=x+1;
      const i=y*stride+3*x, j=i+size*3;
      const dr=data[i]-data[j],dg=data[i+1]-data[j+1],db=data[i+2]-data[j+2];
      const slope=data[i+4]-data[i-2]-data[j+4]+data[j-2];
      next[x]=cost[best]+.25*dr*dr+.6*dg*dg+.15*db*db+.14*slope*slope+(best===x?0:16);
      parent[y*overlap+x]=best-x;
    }
    const tmp=cost;cost=next;next=tmp;
  }
  let cut=middle;
  const radius=Math.min(6,margin-1);
  for(let y=h-1;y>=0;y--) {
    const dst=y*size*3,src=y*stride;
    data.copy(out,dst,src+size*3,src+(size+cut-radius)*3);
    data.copy(out,dst+(cut+radius)*3,src+(cut+radius)*3,src+size*3);
    for(let x=cut-radius;x<cut+radius;x++){
      const t=(x-cut+radius)/(2*radius),a=t*t*(3-2*t);
      for(let k=0;k<3;k++){
        const i=src+x*3+k;
        out[dst+x*3+k]=Math.round(data[i]*a+data[i+size*3]*(1-a));
      }
    }
    cut+=parent[y*overlap+cut];
  }
  return out;
}
function transpose(data,w,h) {
  const out=Buffer.alloc(data.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=3*(y*w+x),j=3*(x*h+y);
    out[j]=data[i];out[j+1]=data[i+1];out[j+2]=data[i+2];
  }
  return out;
}
export function periodic(rgb,n) {
  if(!Buffer.isBuffer(rgb) || n<256 || rgb.length!==n*n*3)throw Error('Expected square RGB8 data.');
  const overlap=Math.max(16,n>>4),size=n-overlap;
  const a=join(rgb,n,n,overlap);
  const b=join(transpose(a,size,n),n,size,overlap);
  return {data:transpose(b,size,size),size};
}
