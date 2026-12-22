// Dynamic diffuse GI for a tile-based city. Rasterise roofs, vegetation
// and ground to diffuse surface samples, bake visibility between them and
// probes, then transport sunlight and local emission through those links.
// This approximation has no knowledge of the interiors under a roof.
import { sandHeight } from './elevation.js';
import { MAP_W as W, MAP_H as H, TERRAIN } from './defs.js';
const N=W*H,COUNT=4*N,DIRS=12;
export const PROBE_STEP=1.25, PROBE_BASE=.18;
const palette=[
  [.64,.42,.225],[.18,.27,.078],[.036,.14,.16],[.27,.203,.15],[.104,.19,.05],
  [.57,.367,.215],[.087,.31,.367],[.41,.148,.085],[.35,.235,.164]
];
const azimuths=Array.from({length:DIRS},(_,i)=>i*Math.PI*2/DIRS);
const dirX=azimuths.map(Math.cos),dirY=azimuths.map(Math.sin);
const rays=azimuths.map((_,k)=>[1,2,3.3,4.7,6.6,9].map(distance=>{
  const x=Math.round(dirX[k]*distance),y=Math.round(dirY[k]*distance);
  return [x,y,1/Math.sqrt(x*x+y*y)];
}));

export function surfaces(s,heights={}) {
  const z=new Float32Array(N),t=s.map.terrain.slice(),glow=new Uint8Array(N);
  for(let i=0;i<N;i++) {
    if(t[i]===TERRAIN.ROCK)z[i]=.64;
    else if(t[i]===TERRAIN.PALM)z[i]=.78; // open canopy
    else if(t[i]===TERRAIN.FERTILE)z[i]=.026;
    else z[i]=sandHeight(s.map,i);
  }
  for(const b of s.buildings.values()) {
    if(b.type==='road'||b.type==='canal'||b.type==='pitch'||b.type==='killingpit')continue;
    const h=(b.type==='aqueduct'?.44:heights[b.type]||1.05)*Math.min(1,.26+1.4*b.hp/b.maxHp);
    const i=b.type==='reservoir'||b.type==='madrasa'||b.type==='guremir'||b.type==='shahizinda'?6:
      b.type==='alai'?7:b.type==='woodcutter'||b.type==='granary'?8:5;
    for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++){
      const n=y*W+x;
      t[n]=i;z[n]=h;
      glow[n]=b.fire?255:b.type==='blacksmith'?59:b.type==='bakery'?28:0;
    }
  }
  for(const fire of s.fires || [s.campfire])if(fire)glow[fire.y*W+fire.x]=146;
  return {z,t,glow};
}

// Bake the solid angle covered by the first visible horizon and the
// direction of the open sky. Probes inside a solid stay dark to prevent
// filtering light from the other side of a fortification.
export function bakeTransport(source){
  const {z}=source;
  const links=new Uint16Array(COUNT*DIRS),weights=new Float32Array(COUNT*DIRS);
  const visibility=new Float32Array(COUNT),bent=new Uint8Array(4*COUNT);
  for(let layer=0;layer<4;layer++){
    const height=PROBE_BASE+PROBE_STEP*layer;
    for(let n=0;n<N;n++){
      const k=n+N*layer,x=n%W,y=(n/W)|0;
      const inside=z[n]>height+.03;
      let a=0,dx=0,dz=0;
      for(let j=0;j<DIRS;j++) {
        const offsets=rays[j];
        let slope=0,hit=n,falloff=1;
        for(let l=0;l<offsets.length;l++){
          const [u,v,r]=offsets[l];
          if(x+u<0 || x+u>=W || y+v<0 || y+v>=H)break;
          const i=n+u+W*v,q=(z[i]-height)*r;
          if(q>slope){hit=i;slope=q;falloff=r;}
          if(slope>1.3 || z[i]>height+.63)break;
        }
        const blocked=slope*slope/(1+slope*slope);
        a+=blocked;dx-=dirX[j]*blocked;dz-=dirY[j]*blocked;
        const p=k*DIRS+j;
        links[p]=hit;weights[p]=inside?0:(.19*falloff+.81*blocked)/DIRS;
      }
      visibility[k]=inside?.24:1-a/DIRS;
      const p=4*k;
      bent[p]=Math.round(127.5+230*dx/DIRS);
      bent[p+1]=Math.round(127.5+230*dz/DIRS);
      bent[p+2]=Math.min(255,Math.round(z[n]*42));
      bent[p+3]=inside?0:255;
    }
  }
  return {source,links,weights,visibility,bent};
}

function directField({z,t,glow},light){
  const field=new Float32Array(N*3),[sx,sy,sz]=light;
  const reach=1/Math.max(.15,Math.sqrt(sx*sx+sz*sz));
  const taps=Array.from({length:12},(_,i)=>{
    const d=(i+1)*reach;
    return [Math.round(d*sx),Math.round(d*sz),sy*d];
  });
  for(let i=0;i<N;i++){
    const x=i%W,y=(i/W)|0;
    let beam=1;
    for(const [u,v,h] of taps){
      if(x+u<0||x+u>=W||y+v<0||y+v>=H)break;
      const delta=z[i+u+W*v]-z[i]-h;
      if(delta>-.24)beam=Math.min(beam,Math.max(0,.5-delta*2));
      if(!beam)break;
    }
    const a=palette[t[i]],q=.20+.8*beam;
    field[3*i]=a[0]*q+glow[i]/255;
    field[3*i+1]=a[1]*q+glow[i]/650;
    field[3*i+2]=a[2]*q+glow[i]/2300;
  }
  return field;
}
export function solveProbes(cache,light,bounces=2){
  const {source,links,weights,visibility}=cache;
  const primary=directField(source,light),field=primary.slice();
  const out=new Uint8Array(COUNT*4);
  // Jacobi transport between exposed surfaces. Primary light is injected
  // only once per iteration. A reflectance below one bounds total energy.
  for(let pass=1;pass<bounces;pass++) {
    const prev=field.slice();
    for(let n=0;n<N;n++){
      const height=Math.min(3,Math.floor(source.z[n]/PROBE_STEP+.5));
      const first=(height*N+n)*DIRS,albedo=palette[source.t[n]];
      let r=0,g=0,b=0;
      for(let j=first;j<first+DIRS;j++){
        const w=weights[j],i=3*links[j];
        r+=prev[i]*w;g+=prev[i+1]*w;b+=prev[i+2]*w;
      }
      field[3*n]=primary[3*n]+.83*r*albedo[0];
      field[3*n+1]=primary[3*n+1]+.83*g*albedo[1];
      field[3*n+2]=primary[3*n+2]+.83*b*albedo[2];
    }
  }
  for(let k=0;k<COUNT;k++) {
    const n=k%N;
    const c=visibility[k]*(.57-.06*Math.floor(k/N));
    let r=c*field[3*n],g=c*field[3*n+1],b=c*field[3*n+2];
    for(let j=k*DIRS;j<(k+1)*DIRS;j++){
      const w=weights[j],i=3*links[j];
      r+=field[i]*w;g+=field[i+1]*w;b+=field[i+2]*w;
    }
    out[4*k]=Math.min(255,Math.round(255*r));
    out[4*k+1]=Math.min(255,Math.round(255*g));
    out[4*k+2]=Math.min(255,Math.round(255*b));
    out[4*k+3]=Math.round(255*visibility[k]);
  }
  return out;
}
