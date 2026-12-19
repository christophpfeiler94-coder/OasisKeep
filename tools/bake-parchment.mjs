// Grain for the illuminated campaign charts. Taking this out of the SVG
// filter graph avoids a full-size fractal noise render on every selection.
import sharp from 'sharp';
const N=768;
const grain=new Float32Array(N*N);
let seed=7781;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
const smooth=f=>f*f*(3-2*f);
function layer(xPeriod,yPeriod,strength){
  const pitch=Math.ceil(N/xPeriod)+1,rows=Math.ceil(N/yPeriod)+1;
  const knots=Float32Array.from({length:pitch*rows},random);
  for(let y=0;y<N;y++){
    const v=y/yPeriod,row=Math.floor(v),t=smooth(v-row);
    for(let x=0;x<N;x++){
      const u=x/xPeriod,col=Math.floor(u),s=smooth(u-col),k=row*pitch+col;
      grain[y*N+x]+=strength*((1-t)*((1-s)*knots[k]+s*knots[k+1])+t*((1-s)*knots[k+pitch]+s*knots[k+pitch+1]));
    }
  }
}
layer(122,111,30);
layer(49,44,32);
layer(13,11,68);
layer(6,5,50);
layer(14,1.3,25);
layer(1,1,55);
const pixels=Buffer.alloc(3*N*N);
for(let i=0;i<grain.length;i++){
  const g=grain[i];
  for(const [j,l] of [156,116,69].entries())pixels[3*i+j]=Math.min(255,Math.max(0,Math.round(l+g)));
}
const image=await sharp(pixels,{raw:{width:N,height:N,channels:3}})
  .webp({quality:65,effort:6}).toFile('assets/materials/parchment.webp');
console.log(image.size,'bytes');
