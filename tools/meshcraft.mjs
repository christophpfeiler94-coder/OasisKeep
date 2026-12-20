// Indexed, UV-aware modelling tools for the workshop. All dimensions are
// in map tiles. +Y is up. Each batch can include many different finishes.
import { Vector3,Matrix4,Quaternion,Euler,Matrix3 } from 'three';
import { gzipSync } from 'node:zlib';
import { writeFile } from 'node:fs/promises';
import { finishes,finishId,inlayId } from '../src/surface-library.js';
import { shelterBake } from '../src/occlusion.js';
export const pi=Math.PI,tau=2*pi;
export const v=a=>new Vector3(...a);
export const lerp=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x));
const abs=n=>Math.abs(n);
const unit=(a,b)=>v(b).sub(v(a)).normalize();
const distance=(a,b)=>v(b).distanceTo(v(a));
const sat=x=>Math.min(1,Math.max(0,x));
const byte=x=>Math.round(sat(x)*255);
const identity=[0,0,0];
export const seedRand=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
export const rotate=(a,n)=>a.slice(n).concat(a.slice(0,n));
const plain=[[0,0],[1,0],[1,1],[0,1]];
export const rectangle=(w,h,x=0,y=0)=>plain.map(([u,v])=>[x+u*w,y+v*h]);
export function finish(col,layer='limestone',tile=.67,rough=.79,metal=0){
  const raw=typeof layer==='number';
  if(!raw&&!Object.hasOwn(finishes,layer))throw Error('Unknown finish '+layer);
  const id=raw?layer:finishId(finishes[layer]);
  if(!Number.isInteger(id)||id<0||id>=32)throw Error('Invalid finish '+id);
  const c=[col>>>16&255,col>>>8&255,col&255];
  return {c,id,tile,rough,metal};
}
export function dark(m,k){
  return {...m,c:m.c.map(x=>Math.max(0,Math.min(255,Math.round(x*k))))};
}
export function sample(m,x,y){
  if(m.chart)return m.chart(x,y);
  const [s,t]=Array.isArray(m.tile)?m.tile:[m.tile,m.tile];
  return [(m.u||0)+x/s,(m.v||0)+y/t];
}
export const crest=m=>({...m,team:true});
// Encode a cropped trim chart in the same UV attribute as repeating
// materials. Charts are padded and used with a clamp-to-edge sampler.
export function panel(cut,rough=.31,metal=.08,col=0xffffff){
  const [x,y,w,h]=cut,b=3;
  return {...finish(col,inlayId,1,rough,metal),chart:(u,v)=>[
    (x+b+u*(w-2*b))/4096,1-(y+h-b-v*(h-2*b))/4096
  ]};
}
export class Bench{
  constructor(level=0,seed=1341){
    this.level=level;this.fine=level===0;this.mid=level<=1;
    this.pos=[];this.norm=[];this.uv=[];this.col=[];this.style=[];this.index=[];
    this.rand=seedRand(seed);this.matrix=new Matrix4();this.normals=new Matrix3();
  }
  count(a,b,c){return this.fine?a:this.mid?b:c;}
  transform(origin,rot,scale,fn){
    const pm=this.matrix,pn=this.normals;
    const q=rot?.isQuaternion?rot:new Quaternion().setFromEuler(new Euler(...(rot||identity),'YXZ'));
    const s=typeof scale==='number'?[scale,scale,scale]:scale||[1,1,1];
    this.matrix=pm.clone().multiply(new Matrix4().compose(v(origin),q,v(s)));
    this.normals=new Matrix3().getNormalMatrix(this.matrix);
    fn();
    this.matrix=pm;this.normals=pn;
  }
  at(origin,angle,fn){this.transform(origin,[0,angle,0],1,fn);}
  axis(a,b,fn){
    const q=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),unit(a,b));
    this.transform(a,q,1,()=>fn(distance(a,b)));
  }
  vertex(point,n,uv,m,light=1){
    const p=v(point).applyMatrix4(this.matrix),N=v(n).applyNormalMatrix(this.normals);
    const i=this.pos.length/3;
    this.pos.push(p.x,p.y,p.z);this.norm.push(N.x,N.y,N.z);
    this.col.push(...m.c);this.style.push(m.id+(m.team?32:0),byte(m.rough),byte(m.metal),byte(light));
    this.uv.push(...uv);
    return i;
  }
  // Polygon winding is counterclockwise from the visible side.
  face(points,m,uv=null,flip=false,light=1){
    const [a,b,c]=points,U=unit(a,b),N=U.clone().cross(unit(a,c)).normalize();
    if(N.lengthSq()<1e-8){
      if(points.length===4)return this.face([a,c,points[3]],m,uv&&[uv[0],uv[2],uv[3]],flip,light);
      return;
    }
    const V=N.clone().cross(U);
    if(flip)N.negate();
    const start=this.pos.length/3,n=N.toArray();
    for(let i=0;i<points.length;i++){
      const delta=v(points[i]).sub(v(a));
      const [x,y]=uv?.[i]||[delta.dot(U),delta.dot(V)];
      this.vertex(points[i],n,sample(m,x,y),m,Array.isArray(light)?light[i]:light);
    }
    for(let i=1;i<points.length-1;i++){
      if(flip)this.index.push(start,start+i+1,start+i);
      else this.index.push(start,start+i,start+i+1);
    }
  }
  patch(a,b,c,d,m,uv=null,flip=false,light=1){this.face([a,b,c,d],m,uv,flip,light);}
  // Six planar charts. A chamfer is one cut (no rounded-box subdivision).
  block(center,size,m,bevel=0){
    const t=size.map(x=>x*.5),b=Math.min(bevel,Math.min(...t)*.79);
    const point=(d,x,y,z)=>rotate([x,y,z],(3-d)%3).map((w,j)=>w+center[j]);
    for(let d=0;d<3;d++){
      const [x,y,z]=rotate(t,d);
      for(const side of [-1,1]){
        const face=plain.map(([u,v])=>point(d,(u*2-1)*(x-b),(v*2-1)*(y-b),z*side));
        if(d===1&&!m.chart)this.face(rotate(face,1),m,null,side<0);
        else this.face(face,m,m.chart?plain:null,side<0);
        if(b>0)for(const edge of [-1,1]){
          const A=(u,s)=>point(d,(x-b)*u,edge*(y-b*s),side*(z-b*(1-s)));
          this.patch(A(-1,0),A(1,0),A(1,1),A(-1,1),m,null,edge*side>0);
        }
      }
    }
    if(b>0)for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
      const points=[0,1,2].map(d=>[x,y,z].map((s,k)=>center[k]+s*(t[k]-(k===d?0:b))));
      this.face(points,m,null,x*y*z<0);
    }
  }
  beam(a,b,w,d,m,bevel=0){
    this.axis(a,b,len=>this.block([0,len*.5,0],[w,len,d],m,bevel));
  }
  // A section is [radius,height, optional material for the next course].
  // Distance down the section measures V. The seam at 2π is split.
  turn(center,section,sides,m,opts={}){
    const {smooth=false,angle=0,range=tau,warp,uv,close=false}=opts;
    const at=(i,k)=>{
      const [r,h]=section[k],a=angle+range*i/sides;
      const p=[Math.cos(a)*r,h,-Math.sin(a)*r];
      const q=warp?warp(p,a,k):p;
      return q.map((n,j)=>n+center[j]);
    };
    const bisect=(j,k)=>{
      const a=section[j],b=section[k],x=b[1]-a[1],y=a[0]-b[0],d=Math.hypot(x,y)||1;
      return [x/d,y/d];
    };
    const last=section.length-1;
    let travelled=0;
    for(let k=0;k<last;k++){
      const [r,h,paint]=section[k],[R,H]=section[k+1],style=paint||m;
      const len=Math.hypot(H-h,R-r),w=(r+R)*.5*range;
      if(len<1e-8||w<1e-8)continue;
      const normal=(a,b)=>{
        let [X,Y]=bisect(k,k+1);
        if(smooth){
          const j=k+b,other=b?j+1:j-1;
          if(other>=0&&other<=last){
            const [x,y]=b?bisect(j,other):bisect(other,j);
            if(x*X+y*Y>.12){X+=x;Y+=y;}
          }
        }
        return [X*Math.cos(a),Y,-X*Math.sin(a)];
      };
      let prev;
      for(let i=0;i<=sides;i++){
        const a=angle+range*i/sides;
        const row=[0,1].map(b=>{
          const point=at(i,k+b),n=normal(a,b);
          const coord=uv?uv(i/sides,k+b,point):[i/sides*w,travelled+len*b];
          return this.vertex(point,n,sample(style,...coord),style);
        });
        if(i>0){
          if(r>0)this.index.push(prev[0],row[0],row[1]);
          if(R>0)this.index.push(prev[0],row[1],prev[1]);
        }
        prev=row;
      }
      travelled+=len;
    }
    if(close){
      for(const k of [0,last]){
        const style=(k===0?opts.bottom:opts.top)||m,r=section[k][0];
        if(!r)continue;
        const ring=Array.from({length:sides},(_,i)=>at(i,k));
        const uv=ring.map(q=>{
          const u=q[0]-center[0],v=center[2]-q[2];
          return style.id===finishes.endgrain||style.chart?[.5+.47*u/r,.5+.47*v/r]:[u,v];
        });
        const centre=center.slice();
        centre[1]+=section[k][1];
        const top=k===last,N=[0,top?1:-1,0];
        const origin=style.id===finishes.endgrain||style.chart?[.5,.5]:[0,0];
        const middle=this.vertex(centre,N,sample(style,...origin),style);
        const ids=ring.map((q,i)=>this.vertex(q,N,sample(style,...uv[i]),style));
        for(let i=0;i<sides;i++){
          const a=ids[i],b=ids[(i+1)%sides];
          this.index.push(middle,top?a:b,top?b:a);
        }
      }
    }
  }
  post(a,b,r,m,n=10,end=r,cap=null){
    this.axis(a,b,len=>this.turn(identity,[[r,0],[end,len]],n,m,{close:true,top:cap,bottom:cap}));
  }
  ball(center,radii,m,n=10,k=6){
    const radius=Math.max(...radii);
    const profile=Array.from({length:k+1},(_,i)=>{
      const a=pi*(i/k-.5);
      return [i===0||i===k?0:Math.cos(a)*radius,Math.sin(a)*radius];
    });
    this.transform(center,null,radii.map(v=>v/radius),()=>this.turn(identity,profile,n,m,{smooth:true}));
  }
  ring(center,radius,r,m,n=16,sides=5,range=tau,angle=0){
    const section=Array.from({length:sides+1},(_,i)=>{
      const a=tau*i/sides;
      return [radius+r*Math.cos(a),r*Math.sin(a)];
    });
    this.turn(center,section,n,m,{smooth:true,range,angle});
  }
  // Parallel transport keeps a swept cross-section from twisting at bends.
  tube(path,r,m,n=6){
    let before,axis=null,along=0;
    // Center U on sharp tapers. If all the circumferential growth
    // starts at zero, the tail end of the last sector shears badly.
    const offset=Array.isArray(r)&&Math.max(...r)>2*Math.min(...r)?pi:0;
    for(let i=0;i<path.length;i++){
      const tangent=unit(path[Math.max(0,i-1)],path[Math.min(path.length-1,i+1)]);
      if(!axis)axis=abs(tangent.y)>.9?new Vector3(1,0,0):new Vector3(0,1,0);
      const side=tangent.clone().cross(axis).normalize();
      axis=side.clone().cross(tangent).normalize();
      if(i)along+=distance(path[i-1],path[i]);
      const radius=typeof r==='number'?r:r[i],row=[];
      for(let j=0;j<=n;j++){
        const angle=j*tau/n;
        const normal=axis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side,Math.sin(angle));
        const p=v(path[i]).addScaledVector(normal,radius);
        const id=this.vertex(p.toArray(),normal.toArray(),sample(m,(angle-offset)*radius,along),m);
        row.push(id);
        if(i&&j)this.index.push(before[j-1],before[j],id,before[j-1],id,row[j-1]);
      }
      before=row;
    }
  }
}

// Separate the streams so gzip sees contiguous arrays with the same scale.
// Every row has an integral number of bytes, including alignment padding.
export async function publish(collection,name){
  const header=Buffer.alloc(8);
  const wear=!!Object.values(collection)[0]?.wear;
  header.write(wear?'OWS2':'OWS1');header.writeUInt32LE(Object.keys(collection).length,4);
  const chunks=[header];
  for(const [key,g] of Object.entries(collection)){
    const n=g.pos.length/3,m=g.index.length;
    const valid=arr=>arr.every(Number.isFinite);
    if(!!g.wear!==wear||wear&&(g.wear.length!==4*n||!valid(g.wear)))throw Error('Incorrect edge stream '+key);
    if(!n||!m||key.length>27||n>250000||m>9*n||m%3||g.index.some(i=>i<0||i>=n)||
      ![g.pos,g.uv,g.norm,g.col,g.style].every(valid)||g.uv.length!==2*n||g.norm.length!==3*n||
      g.col.length!==3*n||g.style.length!==4*n)throw Error('Invalid mesh '+key+' '+[n,m]);
    const max=g.pos.reduce((max,v)=>Math.max(max,Math.abs(v)),.01);
    const scale=2**Math.floor(Math.log2(32760/max));
    const a=Buffer.alloc(40);a.write(key);
    a.writeUInt32LE(n,28);a.writeUInt32LE(m,32);a.writeFloatLE(scale,36);
    const occ=shelterBake(g.pos,g.norm,g.index);
    const style=Uint8Array.from(g.style);
    for(let i=0;i<n;i++)style[i*4+3]=Math.round(style[i*4+3]*(.21+.79*occ[i]/255));
    const Index=n<65536?Uint16Array:Uint32Array;
    const index=Index.from(g.index);
    const pos=Int16Array.from(g.pos,x=>Math.round(x*scale));
    const norm=Int8Array.from(g.norm,x=>Math.round(127*Math.max(-1,Math.min(x,1))));
    chunks.push(a,Buffer.from(pos.buffer),Buffer.from(norm.buffer),Buffer.from(g.col),
      Buffer.from(style.buffer),Buffer.from(Float32Array.from(g.uv).buffer),
      ...(wear?[Buffer.from(g.wear)]:[]),Buffer.from(index.buffer),Buffer.alloc((4-index.byteLength%4)%4));
    console.log(key,n,'vertices',m/3,'triangles');
  }
  const bytes=gzipSync(Buffer.concat(chunks),{level:9});
  await writeFile(new URL('../assets/models/'+name+'.bin',import.meta.url),bytes);
  console.log(name,bytes.length,'bytes');
}
