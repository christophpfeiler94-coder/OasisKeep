// The shape of a soldier's own helmet, measured from his mesh, so that a fitting can be beaten to it like a smith would:
// for each depth below the tip, how far the metal stands from the axis in every direction. Measured once per model.
// Same frame as sockets.js: the origin is the crown, he faces +X, bearings turn from +X towards +Z.
import { crown } from './sockets.js';

const TAU=Math.PI*2,AROUND=24,STEP=.005,ROWS=23;             // to .11 below the tip: the brow of every helmet in the game
const cache=new WeakMap();
export function helmetProfile(geometry){
  let fit=cache.get(geometry);if(fit)return fit;
  const {position:p,_wcol:w}=geometry.attributes,ix=geometry.index?.array,{at}=crown(geometry);
  const wide=geometry.userData.crownWidth||.18,n=ix?ix.length:p.count,table=new Float32Array(ROWS*AROUND);
  const x=[0,0,0],y=[0,0,0],z=[0,0,0];
  for(let t=0;t<n;t+=3){
    let skip=false,lo=9,hi=-9;
    for(let k=0;k<3;k++){
      const i=ix?ix[t+k]:t+k;
      y[k]=at.y-p.getY(i);lo=Math.min(lo,y[k]);hi=Math.max(hi,y[k]);
      if(Math.abs(p.getZ(i))>=wide||w&&w.getW(i)>.5)skip=true; // the weapon in his hand, or the shaft beside his head
      x[k]=p.getX(i)-at.x;z[k]=p.getZ(i)-at.z;
    }
    if(skip||hi<0||lo>(ROWS-1)*STEP)continue;
    for(let j=Math.max(0,Math.ceil(lo/STEP));j<ROWS&&j*STEP<=hi;j++){
      // cut the triangle level at this depth, then see which bearings the cut spans
      const d=j*STEP,cut=[];
      for(let k=0;k<3;k++){
        const b=(k+1)%3;
        if(y[k]<=d===y[b]<=d)continue;
        const f=(d-y[k])/(y[b]-y[k]);cut.push([x[k]+(x[b]-x[k])*f,z[k]+(z[b]-z[k])*f]);
      }
      if(cut.length<2)continue;
      const [[ax,az],[bx,bz]]=cut;
      for(let i=0;i<AROUND;i++){
        const c=Math.cos(i/AROUND*TAU),s=Math.sin(i/AROUND*TAU),sa=ax*s-az*c,sb=bx*s-bz*c;
        if(sa*sb>0||sa===sb)continue;
        const f=sa/(sa-sb),r=(ax+(bx-ax)*f)*c+(az+(bz-az)*f)*s;
        if(r>0&&r<.085)table[j*AROUND+i]=Math.max(table[j*AROUND+i],r);
      }
    }
  }
  // A quiver, a nose guard or a gap in the mesh is not the helmet: hold every reading near the middle one of its ring.
  for(let j=0;j<ROWS;j++){
    const row=table.subarray(j*AROUND,(j+1)*AROUND),seen=[...row].filter(v=>v>0).sort((a,b)=>a-b);
    const mid=seen.length?seen[seen.length>>1]:j?table[(j-1)*AROUND]:0;
    const held=[...row].map(v=>v?Math.min(mid*1.3+.002,Math.max(mid*.62,v)):mid);
    for(let i=0;i<AROUND;i++)row[i]=.5*held[i]+.25*(held[(i+1)%AROUND]+held[(i+AROUND-1)%AROUND]);
  }
  fit={radius(bearing,depth){
    const v=Math.max(0,Math.min(ROWS-1.001,depth/STEP)),j=Math.floor(v),f=v-j;
    const u=((bearing/TAU%1+1)%1)*AROUND,i=Math.floor(u)%AROUND,g=u-Math.floor(u),k=(i+1)%AROUND;
    const at=(row)=>table[row*AROUND+i]*(1-g)+table[row*AROUND+k]*g;
    return at(j)*(1-f)+at(j+1)*f;
  }};
  fit.neck=neckOf(fit);cache.set(geometry,fit);
  return fit;
}
// how far below its tip a helmet is as wide as the stem of a fitting: a flat cap at once, a tall spike well down
export function neckOf(fit,wide=.0085){
  for(let d=0;d<.06;d+=.001){
    let sum=0;for(let i=0;i<8;i++)sum+=fit.radius(i*TAU/8,d);
    if(sum/8>=wide)return d;
  }
  return .06;
}
