// Tileable fractal coverage. Also used for the sun projection and samples
// along the view ray, keeping the visible clouds and their shade in sync.
export function cloudNoise(size){
  const sum=new Float32Array(size*size);
  let seed=57617;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
  const smooth=u=>u*u*(3-2*u);
  for(const [n,gain] of [[4,.43],[8,.255],[16,.155],[32,.09],[64,.052],[128,.024],[256,.014]]){
    const data=Float32Array.from({length:n*n},rand);
    for(let y=0;y<size;y++){
      const v=y*n/size,iy=Math.floor(v),t=smooth(v-iy),j=iy*n,k=((iy+1)%n)*n;
      for(let x=0;x<size;x++){
        const u=x*n/size,i=Math.floor(u),a=smooth(u-i),b=(i+1)%n;
        sum[y*size+x]+=gain*((1-t)*((1-a)*data[j+i]+a*data[j+b])+t*((1-a)*data[k+i]+a*data[k+b]));
      }
    }
  }
  return Uint8Array.from(sum,x=>Math.max(0,Math.min(255,Math.round(128+(x-.5)*318))));
}
export function hazeSettings(day,warm,wet,storm,detail,weather){
  const dust=storm*.94+warm*.34;
  return {density:(.0021+wet*.0026+dust*.0038)*(.68+.32*day),
    coverage:weather?.55-.20*wet+.08*storm:1.04,
    strength:detail&&weather?(.21+.21*wet)*(1-.83*storm)*(.44+.56*day):0,
    scatter:.008+warm*.02+.011*wet+.042*storm,
    clouds:detail&&weather?(.49+.44*wet)*(1-.75*storm):0};
}
