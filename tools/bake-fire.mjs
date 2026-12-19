// Offline, seeded smoke and flame solver. No game state, GPU, external
// textures or development dependencies are required. node tools/bake-fire.mjs
import { writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { WIDTH as X, HEIGHT as Y, FRAMES, BYTES, offset } from '../src/combustion.js';

const Z=X,P=X*Y,N=P*Z,field=()=>new Float32Array(N);
const [u,v,w,heat,soot,rx,ry,rz,curl,div]=Array.from({length:10},field);
let p=field(),next=field();
const state=[u,v,w,heat,soot],buffer=state.map(field);
const max=Math.max,min=Math.min,sqrt=Math.sqrt;
let seed=11293;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
function grid(fn){
  for(let z=1;z<Z-1;z++)for(let y=1;y<Y-1;y++){
    let i=z*P+y*X+1;
    for(let x=1;x<X-1;x++,i++)fn(i,x,y,z);
  }
}

// A shifting bed of coals. Hot gas entering at a few narrow jets
// creates separate tongues as cooler air is pulled in between them.
function feed(t){
  for(let j=0;j<12;j++){
    const a=2.4*j+.09*Math.sin(t*.25+j);
    const r=(j%3)*3.1+.75*Math.cos(t*.17+j);
    const x0=X*.5+Math.cos(a)*r,z0=Z*.5+Math.sin(a)*r;
    const k=.48+.31*Math.sin(t*.39+1.6*j)+.21*rand();
    const vx=(rand()-.5)*.8,vz=(rand()-.5)*.8;
    for(let z=Math.floor(z0)-5;z<=z0+5;z++)for(let x=Math.floor(x0)-5;x<=x0+5;x++)for(let y=1;y<=5;y++){
      const d=(x-x0)**2+(z-z0)**2+(y-1.6)**2,fall=max(0,1-d/(8+10*k));
      if(!fall)continue;
      const i=x+y*X+z*P,amount=fall*k;
      heat[i]=max(heat[i],(.69+.72*k)*fall);
      v[i]=max(v[i],(.65+1.35*k)*fall);
      u[i]+=vx*amount;w[i]+=vz*amount;
    }
  }
}

function forces(){
  grid(i=>{
    const a=rx[i]=.5*(w[i+X]-w[i-X]-v[i+P]+v[i-P]);
    const b=ry[i]=.5*(u[i+P]-u[i-P]-w[i+1]+w[i-1]);
    const c=rz[i]=.5*(v[i+1]-v[i-1]-u[i+X]+u[i-X]);
    curl[i]=sqrt(a*a+b*b+c*c);
  });
  // Vorticity confinement counters the diffusion of the transport step.
  grid((i,x,y,z)=>{
    const a=curl[i+1]-curl[i-1],b=curl[i+X]-curl[i-X],c=curl[i+P]-curl[i-P];
    const normal=.38/(sqrt(a*a+b*b+c*c)+1e-5);
    const f=heat[i],s=soot[i],lift=.29*f-.018*s;
    const noise=min(1,f*2.7+.26*s);
    u[i]+=(b*rz[i]-c*ry[i])*normal+noise*(rand()-.51)*.23;
    v[i]+=(c*rx[i]-a*rz[i])*normal+noise*(rand()-.5)*.21+lift;
    w[i]+=(a*ry[i]-b*rx[i])*normal+noise*(rand()-.49)*.23;
  });
}
function project(){
  grid(i=>{
    div[i]=.5*(u[i+1]-u[i-1]+v[i+X]-v[i-X]+w[i+P]-w[i-P]);
  });
  // Jacobi pressure solve with open boundaries, warm-started at the
  // previous pressure. Project onto an approximately divergence-free flow.
  for(let k=0;k<14;k++){
    grid(i=>{next[i]=(p[i+1]+p[i-1]+p[i+X]+p[i-X]+p[i+P]+p[i-P]-div[i])/6;});
    [p,next]=[next,p];
  }
  grid(i=>{
    u[i]-=.5*(p[i+1]-p[i-1]);
    v[i]-=.5*(p[i+X]-p[i-X]);
    w[i]-=.5*(p[i+P]-p[i-P]);
  });
}
function transport(){
  // Semi-Lagrangian advection with trilinear interpolation.
  grid((i,x,y,z)=>{
    const a=max(0,min(X-1.001,x-u[i])),b=max(0,min(Y-1.001,y-v[i])),c=max(0,min(Z-1.001,z-w[i]));
    const sx=a%1,sy=b%1,sz=c%1,j=(a|0)+(b|0)*X+(c|0)*P;
    for(let m=0;m<5;m++){
      const f=state[m];
      const lower=(f[j]*(1-sx)+f[j+1]*sx)*(1-sy)+(f[j+X]*(1-sx)+f[j+X+1]*sx)*sy;
      const upper=(f[j+P]*(1-sx)+f[j+P+1]*sx)*(1-sy)+(f[j+P+X]*(1-sx)+f[j+P+X+1]*sx)*sy;
      buffer[m][i]=lower*(1-sz)+upper*sz;
    }
  });
  grid(i=>{
    u[i]=buffer[0][i]*.985;v[i]=buffer[1][i]*.993;w[i]=buffer[2][i]*.985;
    const t=buffer[3][i];
    heat[i]=max(0,t*.977-.011);
    soot[i]=min(1,buffer[4][i]*.989+.083*max(0,1-Math.abs(t-.34)*3.25));
  });
}
function snapshot(){
  const out=new Uint8Array(2*N);
  grid((i,x,y,z)=>{
    const fade=min(1,(Y-1-y)/14,min(x,X-1-x,z,Z-1-z)*.2);
    out[2*i]=Math.round(255*min(1,heat[i]*1.05)*fade);
    out[2*i+1]=Math.round(255*soot[i]*fade);
  });
  return out;
}
const frames=[],warm=72,seam=11;
for(let t=0;t<warm+FRAMES+seam;t++){
  feed(t);forces();project();transport();
  if(t>=warm)frames.push(snapshot());
  if(!(t%20))console.log('Simulated step',t);
}
const out=new Uint8Array(BYTES);
for(let f=0;f<FRAMES;f++){
  const t=min(1,(f+.5)/seam),k=t*t*(3-2*t);
  grid((i,x,y,z)=>{
    const j=offset(x,y,z,f);
    for(let c=0;c<2;c++){
      const a=frames[f][2*i+c],b=f<seam?frames[FRAMES+f][2*i+c]:a;
      // Match the precision of the rendered density, reserving an
      // extra bit for the much brighter emission channel.
      const levels=c===0?63:31;
      out[j+c]=Math.round(255*Math.round((b+(a-b)*k)*levels/255)/levels);
    }
  });
}
const file=gzipSync(out,{level:9});
await writeFile(new URL('../assets/vfx/embers.bin',import.meta.url),file);
console.log('Flame volume',out.length,'bytes, compressed to',file.length);
