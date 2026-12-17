// A tileable capillary spectrum. Integral frequencies ensure continuity.
// Each element represents the slope of a small patch of water, so it can also
// bend a ray of sunlight onto the bed. The accumulated ray density is saved in
// B. Only the optics move across the stationary gravel.
export function waveField(size = 256) {
  const count=size*size, out=new Uint8Array(count*4);
  const sx=new Float32Array(count), sz=new Float32Array(count);
  const density=new Float32Array(count), phase=new Float32Array(size);
  const tau=Math.PI*2;
  for(let i=0;i<size;i++) phase[i]=Math.sin(i/size*tau);
  let seed=709;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let k=0;k<76;k++) {
    const dir=(random()-.5)*(k<46?1.8:tau)+.43;
    const freq=3+random()**1.5*39;
    const u=Math.round(Math.cos(dir)*freq),v=Math.round(Math.sin(dir)*freq);
    const offset=Math.floor(random()*size),weight=1/(1+freq*.035);
    const wx=Math.cos(dir)*weight, wz=Math.sin(dir)*weight;
    for(let y=0;y<size;y++) {
      let ix=(offset+y*v+size*64)%size;
      for(let x=0;x<size;x++) {
        const s=phase[ix],i=y*size+x;
        sx[i]+=wx*s;sz[i]+=wz*s;ix=(ix+u+size)%size;
      }
    }
  }
  const at=(x,y)=>(y+size)%size*size+(x+size)%size;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const n=y*size+x;
    const u=x+sx[n]*.62,v=y+sz[n]*.62;
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
    density[at(i,j)]+=(1-a)*(1-b);density[at(i+1,j)]+=a*(1-b);
    density[at(i,j+1)]+=(1-a)*b;density[at(i+1,j+1)]+=a*b;
  }
  const pack=a=>Math.min(255,Math.max(0,Math.round(a)));
  for(let i=0;i<count;i++) {
    out[i*4]=pack(128+sx[i]*12);out[i*4+1]=pack(128+sz[i]*12);
    out[i*4+2]=pack(73*density[i]);
    out[i*4+3]=pack(128+88*(random()-.5));
  }
  return out;
}
