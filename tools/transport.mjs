// Offline, deterministic diffuse transport for local architecture. This BLAS
// accepts a non-indexed triangle soup. It needs no GPU ray tracing support.
export function buildBVH(position) {
  const size=position.length/9;
  if(!Number.isInteger(size)||!size)throw new RangeError('Expected triangles');
  const indices=Uint32Array.from({length:size},(_,i)=>i);
  const mid=new Float32Array(size*3),tri=new Float32Array(position.length);
  for(let t=0;t<size;t++)for(let d=0;d<3;d++){
    const i=t*9+d,a=position[i],b=position[i+3],c=position[i+6];
    mid[t*3+d]=(a+b+c)/3;
    tri[i]=a;tri[i+3]=b-a;tri[i+6]=c-a;
  }
  const nodes=[];
  function divide(start,end,depth){
    const id=nodes.length, lo=[Infinity,Infinity,Infinity], hi=[-Infinity,-Infinity,-Infinity];
    const c0=lo.slice(),c1=hi.slice();
    for(let i=start;i<end;i++)for(let d=0;d<3;d++){
      const t=indices[i],k=t*9+d,x=mid[t*3+d];
      lo[d]=Math.min(lo[d],position[k],position[k+3],position[k+6]);
      hi[d]=Math.max(hi[d],position[k],position[k+3],position[k+6]);
      c0[d]=Math.min(c0[d],x);c1[d]=Math.max(c1[d],x);
    }
    const node={x0:lo[0]-1e-6,y0:lo[1]-1e-6,z0:lo[2]-1e-6,
      x1:hi[0]+1e-6,y1:hi[1]+1e-6,z1:hi[2]+1e-6,
      start,end,left:-1,right:-1,axis:0};
    nodes.push(node);
    if(end-start<=6 || depth>=46)return id;
    const extents=c0.map((v,i)=>c1[i]-v);
    const axis=node.axis=extents.indexOf(Math.max(...extents));
    const pivot=(c0[axis]+c1[axis])*.5;
    let centre=start;
    for(let k=start;k<end;k++)if(mid[indices[k]*3+axis]<pivot){
      const f=indices[centre];indices[centre++]=indices[k];indices[k]=f;
    }
    if(centre===end || centre===start)centre=(start+end)>>1;
    node.left=divide(start,centre,depth+1);
    node.right=divide(centre,end,depth+1);
    return id;
  }
  divide(0,size,0);
  const stack=new Int32Array(64),result={t:0,face:-1};
  // Two-sided Möller–Trumbore. The same result record is reused for every
  // ray. Read both fields before tracing the next segment of a path.
  function trace(x,y,z,dx,dy,dz,limit=Infinity){
    const ix=1/(dx||1e-25),iy=1/(dy||1e-25),iz=1/(dz||1e-25);
    let sp=1,best=limit,face=-1;stack[0]=0;
    while(sp){
      const n=nodes[stack[--sp]];
      const x0=(n.x0-x)*ix,x1=(n.x1-x)*ix,y0=(n.y0-y)*iy,y1=(n.y1-y)*iy,z0=(n.z0-z)*iz,z1=(n.z1-z)*iz;
      const enter=Math.max(0,Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1));
      const exit=Math.min(best,Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1));
      if(enter>exit)continue;
      if(n.left!==-1){
        const reverse=(n.axis===0?dx:n.axis===1?dy:dz)<0;
        stack[sp++]=reverse?n.left:n.right;
        stack[sp++]=reverse?n.right:n.left;continue;
      }
      for(let j=n.start;j<n.end;j++){
        const f=indices[j],k=f*9;
        const a=tri[k+3],b=tri[k+4],c=tri[k+5],d=tri[k+6],e=tri[k+7],g=tri[k+8];
        const px=dy*g-dz*e,py=dz*d-dx*g,pz=dx*e-dy*d;
        const det=a*px+b*py+c*pz;
        if(Math.abs(det)<1e-10)continue;
        const tx=x-tri[k],ty=y-tri[k+1],tz=z-tri[k+2];
        const u=(tx*px+ty*py+tz*pz)/det;
        if(u<0 || u>1)continue;
        const qx=ty*c-tz*b,qy=tz*a-tx*c,qz=tx*b-ty*a;
        const v=(dx*qx+dy*qy+dz*qz)/det;
        if(v<0 || u+v>1)continue;
        const t=(d*qx+e*qy+g*qz)/det;
        if(t>1e-5 && t<best){best=t;face=f;}
      }
    }
    result.t=best;result.face=face;
    return result;
  }
  return {trace,count:nodes.length};
}

// Cosine-weighted hemisphere, low-discrepancy sampling with a per-vertex
// rotation. The first segment measures short-range occlusion. Later segments
// collect colour from the reflecting brick, stone, metal and glazed tile.
export function bakeTransport(position,normal,colour,vertices,samples=32,bounces=2){
  const scene=buildBVH(position),out=new Uint8Array(vertices.length*4);
  const golden=.6180339887498949;
  let rays=0;
  for(let j=0;j<vertices.length;j++){
    const i=vertices[j]*3;
    const jitter=(Math.imul(i,0x9e3779b1)>>>0)/4294967296;
    let blocked=0,red=0,green=0,blue=0;
    for(let s=0;s<samples;s++){
      let x=position[i],y=position[i+1],z=position[i+2];
      let nx=normal[i],ny=normal[i+1],nz=normal[i+2];
      let r=1,g=1,b=1;
      for(let depth=0;depth<=bounces;depth++){
        const angle=(s*golden+jitter+depth*.3781)*Math.PI*2;
        const h=depth?((s+.5)*.41421356237+depth*.284+jitter)%1:(s+.5)/samples;
        const localX=Math.sqrt(h)*Math.cos(angle),localY=Math.sqrt(h)*Math.sin(angle),localZ=Math.sqrt(1-h);
        // Orthonormal frame from the normal, without a near-pole singularity.
        const sign=nz>=0?1:-1,k=-1/(sign+nz),v=nx*ny*k;
        const dx=(1+sign*nx*nx*k)*localX+v*localY+nx*localZ;
        const dy=sign*v*localX+(sign+ny*ny*k)*localY+ny*localZ;
        const dz=-sign*nx*localX-ny*localY+nz*localZ;
        x+=nx*.003;y+=ny*.003;z+=nz*.003;
        const {t,face}=scene.trace(x,y,z,dx,dy,dz,4);rays++;
        if(face===-1){
          if(depth){
            const light=.27+.73*Math.max(0,dy);
            red+=r*light;green+=g*light;blue+=b*light;
          }
          break;
        }
        if(!depth)blocked+=1/(1+t*2.7);
        if(depth===bounces)break;
        const f=face*9;
        x+=dx*t;y+=dy*t;z+=dz*t;
        const flip=dx*normal[f]+dy*normal[f+1]+dz*normal[f+2]>0?-1:1;
        nx=normal[f]*flip;ny=normal[f+1]*flip;nz=normal[f+2]*flip;
        r*=colour[f]*.85;g*=colour[f+1]*.85;b*=colour[f+2]*.85;
      }
    }
    out[4*j]=Math.round(255*(1-.68*blocked/samples));
    out[4*j+1]=Math.min(255,Math.round(1020*red/samples));
    out[4*j+2]=Math.min(255,Math.round(1020*green/samples));
    out[4*j+3]=Math.min(255,Math.round(1020*blue/samples));
  }
  return {pixels:out,rays};
}
