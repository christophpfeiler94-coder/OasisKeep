// A sheltered, wind-driven spectrum on a periodic patch. Reuse an 8 second
// loop for the small gravity waves. Long swells, rain, wakes and the current
// have independent clocks. Time and space are both continuous at the seams.
export const SIDE=8, SIZE=64, FRAMES=64, PERIOD=8;
const tau=Math.PI*2;

// Inverse, radix-2 Cooley-Tukey transform, one row or column at a time.
// The final normalization is shared by the two passes.
function transform(n) {
  const re=new Float64Array(n*n),im=new Float64Array(n*n);
  const c=Float64Array.from({length:n},(_,i)=>Math.cos(tau*i/n));
  const s=Float64Array.from({length:n},(_,i)=>Math.sin(tau*i/n));
  const swap=[];
  for(let i=0,j=0;i<n;i++){
    if(i<j)swap.push(i,j);
    let b=n>>1;
    while(b && j&b){j^=b;b>>=1;}
    j|=b;
  }
  function line(base,stride){
    for(let i=0;i<swap.length;i+=2){
      const a=base+swap[i]*stride,b=base+swap[i+1]*stride;
      const r=re[a],v=im[a];re[a]=re[b];im[a]=im[b];re[b]=r;im[b]=v;
    }
    for(let m=1;m<n;m*=2)for(let start=0;start<n;start+=2*m){
      for(let j=0;j<m;j++){
        const a=base+(start+j)*stride,b=a+m*stride,h=j*n/(2*m);
        const r=re[b]*c[h]-im[b]*s[h],v=re[b]*s[h]+im[b]*c[h];
        re[b]=re[a]-r;im[b]=im[a]-v;re[a]+=r;im[a]+=v;
      }
    }
  }
  return {re,im,run(){
    for(let i=0;i<n;i++)line(i*n,1);
    for(let i=0;i<n;i++)line(i,n);
    for(let i=0;i<n*n;i++)re[i]/=n*n;
  }};
}

// Quantizing the dispersion frequency to 2π / period avoids a crossfade
// across independent wave fields, which would cause the lake to go flat.
export function spectrum() {
  const n=SIZE,m=n*n,fft=transform(n);
  const winds=[],h=new Float32Array(m*FRAMES);
  let seed=8185;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)+1)/4294967297;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i<n/2?i:i-n,v=j<n/2?j:j-n;
    const k=Math.hypot(u,v)*tau/SIDE;
    if(k===0 || k>n*.44*tau/SIDE)continue;
    const dot=(u*.92+v*.392)*tau/(SIDE*k);
    // Phillips spectrum with a short fetch and capillary damping.
    const power=Math.exp(-((3.45/k)**2)-(k*.072)**2)*(.09+dot**2)/(k**4)*(dot>0?1:.27);
    const amplitude=Math.sqrt(-2*power*Math.log(rand()));
    const omega=Math.max(1,Math.round(Math.sqrt(1.3*k*Math.tanh(k*.85))*PERIOD/tau));
    winds.push({amplitude,phase:tau*rand(),rate:omega*tau/FRAMES,
      index:j*n+i,opposite:(n-j)%n*n+(n-i)%n});
  }
  let energy=0;
  for(let f=0;f<FRAMES;f++){
    fft.re.fill(0);fft.im.fill(0);
    for(const w of winds){
      const phase=w.phase-f*w.rate;
      const r=w.amplitude*Math.cos(phase),v=w.amplitude*Math.sin(phase);
      // Include the conjugate of each travelling mode to obtain real heights.
      fft.re[w.index]+=r;fft.im[w.index]+=v;
      fft.re[w.opposite]+=r;fft.im[w.opposite]-=v;
    }
    fft.run();
    for(let i=0;i<m;i++){const a=fft.re[i];energy+=a*a;h[f*m+i]=a;}
  }
  const scale=.0035/Math.sqrt(energy/h.length);
  const pixels=new Uint8Array(h.length*4);
  const pack=a=>Math.min(255,Math.max(0,Math.round(a*255+128)));
  for(let f=0;f<FRAMES;f++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const p=f*m+j*n+i,b=p*4,x=h[p];
    const left=h[p+(i? -1:n-1)],right=h[p+(i===n-1?1-n:1)];
    const top=h[p+(j? -n:m-n)],bottom=h[p+(j===n-1?n-m:n)];
    const inverseStep=scale*n/(2*SIDE);
    pixels[b]=pack((left-right)*inverseStep/.18);
    pixels[b+1]=pack((top-bottom)*inverseStep/.18);
    pixels[b+2]=pack(x*scale/.032);
    pixels[b+3]=pack((4*x-left-right-top-bottom)*scale/.021);
  }
  return pixels;
}
