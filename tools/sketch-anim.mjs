// Quick contact sheets of unit poses without a browser: the shipping bakes, deformed as the pose shader does it and drawn by a
// small z-buffer. Left limbs are tinted blue, right limbs red, held gear ochre; the line is the ground and its ticks stand still.
// node tools/sketch-anim.mjs out.png kind walk|attack|rest|<set>|a>b [frames] [yaw]
import sharp from 'sharp';
import { pathToFileURL } from 'node:url';
import { unitBakes } from './unit-bakes.mjs';
import { through } from '../src/motion.js';

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// render-poses.js setupPosition, for one vertex
function deform(o,x,y,z,twist,knee,sway){
  const w=smooth(.16,.37,y)*twist,c=Math.cos(w),s=Math.sin(w),k=knee*smooth(.03,.19,y),duck=k*smooth(.14,.3,y);
  o[0]=x*c-z*s+k*.095-duck*.145+sway*smooth(.19,.45,y);o[1]=y-duck*.145;o[2]=z*c+x*s;
}
export function canvas(w,h){
  const rgb=new Uint8Array(w*h*3).fill(236),depth=new Float32Array(w*h);
  return {w,h,rgb,depth,async save(file){await sharp(Buffer.from(rgb.buffer),{raw:{width:w,height:h,channels:3}}).png().toFile(file);}};
}
// cell: {x,y,size}; view: yaw about the vertical, 0 = from the side with +X to the right
export function drawPose(img,cell,um,p,{yaw=0,span=1.2,base=.12,cx=0}={}){
  const a=um.frames[p.from],b=um.frames[p.to]||a,m=p.mix||0,A=a.attributes.position.array,B=b.attributes.position.array;
  const wc=um.frames.idle.attributes._wcol,I=um.frames.idle.attributes.position,n=a.attributes.position.count,ix=(um.lo?.idle||a).index?.array;
  const S=new Float32Array(n*3),o=[0,0,0],cy=Math.cos(yaw),sy=Math.sin(yaw),k=cell.size/span;
  const cl=Math.cos(p.lean||0),sl=Math.sin(p.lean||0),cr=Math.cos(p.roll||0),sr=Math.sin(p.roll||0);
  const cd=Math.cos(p.dir||0),sd=Math.sin(p.dir||0);
  for(let i=0;i<n;i++){
    deform(o,A[i*3]*(1-m)+B[i*3]*m,A[i*3+1]*(1-m)+B[i*3+1]*m,A[i*3+2]*(1-m)+B[i*3+2]*m,p.twist||0,p.knee||0,p.sway||0);
    let x=o[0]*cl-o[1]*sl*-1,y=o[1]*cl-o[0]*sl,z=o[2]; // incline(): pitch about the feet, + tips the head forward
    const yy=y*cr-z*-sr*-1;z=z*cr+y*sr*-1;y=yy;
    const X=x*cd-z*sd+(p.x||0),Z=x*sd+z*cd+(p.z||0);
    S[i*3]=cell.x+cell.size/2+(X*cy-Z*sy-cx)*k;S[i*3+1]=cell.y+cell.size*(1-base)-(y+(p.y||0))*k;S[i*3+2]=X*sy+Z*cy;
  }
  const {w,rgb,depth}=img,tri=ix?ix.length:n,x0=cell.x,x1=cell.x+cell.size-1,y0=cell.y,y1=cell.y+cell.size-1;
  for(let t=0;t<tri;t+=3){
    const i=ix?ix[t]:t,j=ix?ix[t+1]:t+1,l=ix?ix[t+2]:t+2;
    const ax=S[i*3],ay=S[i*3+1],az=S[i*3+2],bx=S[j*3],by=S[j*3+1],bz=S[j*3+2],qx=S[l*3],qy=S[l*3+1],qz=S[l*3+2];
    const area=(bx-ax)*(qy-ay)-(by-ay)*(qx-ax);if(!area)continue;
    const nx=(by-ay)*(qz-az)/k**0-(bz-az)*(qy-ay),ny=(bz-az)*(qx-ax)-(bx-ax)*(qz-az);
    const nz=area/k,len=Math.hypot(nx,ny,nz)||1;
    const f=.42+.5*Math.abs(nz)/len+.18*(ny*Math.sign(area)/len<0?0:1);
    const gear=wc&&wc.getW(i)>.5,h=I.getY(i),side=I.getZ(i);
    const col=gear?[205,150,60]:Math.abs(side)<.012||h>(um.mount?.5:.29)&&Math.abs(side)<(um.mount?.2:.1)?[175,172,165]:side>0?[205,110,100]:[95,135,205];
    const lx=Math.max(x0,Math.floor(Math.min(ax,bx,qx))),hx=Math.min(x1,Math.ceil(Math.max(ax,bx,qx)));
    const ly=Math.max(y0,Math.floor(Math.min(ay,by,qy))),hy=Math.min(y1,Math.ceil(Math.max(ay,by,qy)));
    for(let y=ly;y<=hy;y++)for(let x=lx;x<=hx;x++){
      const u=((bx-x)*(qy-y)-(by-y)*(qx-x))/area,v=((qx-x)*(ay-y)-(qy-y)*(ax-x))/area,r=1-u-v;
      if(u<-.001||v<-.001||r<-.001)continue;
      const d=u*az+v*bz+r*qz+10,at=y*w+x;
      if(d<=depth[at])continue;
      depth[at]=d;for(let c=0;c<3;c++)rgb[at*3+c]=Math.min(255,col[c]*f*1.15);
    }
  }
}
export function ground(img,cell,{span=1.2,base=.12,tick=0,step=.25}={}){
  const y=Math.round(cell.y+cell.size*(1-base)),k=cell.size/span;
  for(let x=cell.x;x<cell.x+cell.size;x++)for(let c=0;c<3;c++)img.rgb[(y*img.w+x)*3+c]=90;
  for(let q=-6;q<7;q++){const x=Math.round(cell.x+cell.size/2+(q*step-tick)*k);
    if(x>=cell.x&&x<cell.x+cell.size)for(let j=0;j<7;j++)for(let c=0;c<3;c++)img.rgb[((y+j)*img.w+x)*3+c]=60;}
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
  const [file,kinds,what,count=12,yaws='0,1.57']=process.argv.slice(2),bakes=await unitBakes();
  const list=kinds.split(','),angles=yaws.split(',').map(Number),size=+process.env.CELL||190,n=+count;
  const img=canvas(size*n,size*list.length*angles.length);
  list.forEach((kind,row)=>{
    const um=bakes[kind],big=um.mount?1.7:um.frames.idle.boundingSphere.radius>.6?1.5:.95;
    const keys=um[what]||um.sets?.[what]||(what.includes('>')?what.split('>'):[what]);
    for(let i=0;i<n;i++){
      const pos=i/n*keys.length,f=Math.floor(pos),q=(angle,v)=>{
        const cell={x:i*size,y:(row*angles.length+v)*size,size};
        ground(img,cell,{span:big,tick:what==='walk'?(i/n)*(um.gait||1.12)/1.3:0});
        drawPose(img,cell,um,through({from:keys[f],to:keys[(f+1)%keys.length],mix:pos-f},what==='attack'&&um.between),{yaw:angle,span:big});
      };
      angles.forEach(q);
    }
  });
  await img.save(file);process.exit();
}
