import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { PROBE_SIDE as size, PROBE_STRIDE as stride, PROBE_STEPS as steps,
  probeRoughness, probeDirection, directionUV } from '../src/probe-layout.js';

test('the reflection atlas covers every octant including the lower hemisphere and both poles',()=>{
  for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)for(let k=-6;k<=6;k++){
    const length=Math.hypot(i,j,k);
    if(!length)continue;
    const uv=directionUV(i,j,k);
    assert.ok(uv.every(t=>t>=0&&t<=1));
    const [x,y,z]=probeDirection(...uv);
    assert.ok(Math.hypot(x-i/length,y-j/length,z-k/length)<1e-10);
  }
  for(let i=0;i<stride;i++){
    const t=(i-.5)/size;
    const vectors=[[-.5/size,t],[1+.5/size,t],[t,-.5/size],[t,1+.5/size]].map(uv=>probeDirection(...uv));
    for(const v of vectors)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-10);
  }
});
test('both GGX captures have independent roughness levels and softer highlights at larger roughness',async()=>{
  const {data,info}=await sharp(new URL('../assets/materials/sky-gloss.webp',import.meta.url).pathname)
    .raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height,info.channels],[stride*2,stride*steps,3]);
  const peak=[];
  for(let i=0;i<2;i++){
    const high=[];
    for(let k=0;k<steps;k++){
      if(k)assert.ok(probeRoughness(k)>probeRoughness(k-1));
      let max=0;
      for(let y=1;y<=size;y++)for(let x=1;x<=size;x++){
        const o=3*(i*stride+x+info.width*(k*stride+y));
        max=Math.max(max,data[o],data[o+1],data[o+2]);
      }
      high.push(max);
    }
    assert.ok(high.every((v,i)=>!i||high[i-1]>v));
    assert.ok(high[0]>2*high.at(-1));peak.push(high);
  }
  assert.notDeepEqual(...peak);
});
