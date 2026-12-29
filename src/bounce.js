// Sunlight that comes back from sand and masonry into the shade, worked out once for every building model on the LOD worker.
// The model is turned into small blocks. For eight quarters of the sky the sun is let onto every free side of a block and onto
// the ground around; from each point of the mesh a sheaf of rays then gathers what those surfaces give back, over two bounces.
// A point keeps eight numbers, one for each quarter; the renderer blends the two beside the sun (src/bounce-light.js).
export const QUARTERS=8,FULL=.5;                 // the largest share of the open sun that a byte can hold
export const SAND=.44;                           // what sand gives back
const RES=60,HEIGHT=.72,MASONRY=.36;             // blocks along the longest side, slope of the sun, what buildings give back
const sphere=n=>Array.from({length:n},(_,i)=>{const y=(i+.5)*2/n-1,r=Math.sqrt(1-y*y),a=i*2.3999632297+.37;return [r*Math.cos(a),y,r*Math.sin(a)];});
export const suns=Array.from({length:QUARTERS},(_,q)=>{const a=q*2*Math.PI/QUARTERS,l=Math.hypot(1,HEIGHT);return [Math.sin(a)/l,HEIGHT/l,Math.cos(a)/l];});
const SIDES=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];

// The blocks of a model, with a free layer all round. The ground is the lower end of the first layer.
export function blocks(position,index){
  const lo=[Infinity,0,Infinity],hi=[-Infinity,0,-Infinity];
  for(let i=0;i<position.length;i++){const k=i%3;if(k!==1)lo[k]=Math.min(lo[k],position[i]);hi[k]=Math.max(hi[k],position[i]);}
  const size=Math.max(1e-4,hi[0]-lo[0],hi[1],hi[2]-lo[2])/RES;
  const nx=Math.ceil((hi[0]-lo[0])/size)+3,ny=Math.ceil(hi[1]/size)+2,nz=Math.ceil((hi[2]-lo[2])/size)+3;
  const from=[lo[0]-1.5*size,0,lo[2]-1.5*size],full=new Uint8Array(nx*ny*nz);
  const at=(i,k)=>(position[3*i+k]-from[k])/size;
  for(let t=0;t<index.length;t+=3){
    const a=index[t],b=index[t+1],c=index[t+2],x=at(a,0),y=at(a,1),z=at(a,2);
    const u=at(b,0)-x,v=at(b,1)-y,w=at(b,2)-z,l=at(c,0)-x,m=at(c,1)-y,n=at(c,2)-z;
    const steps=Math.max(1,Math.ceil(Math.max(Math.hypot(u,v,w),Math.hypot(l,m,n),Math.hypot(l-u,m-v,n-w))*1.3));
    for(let j=0;j<=steps;j++)for(let k=0;k<=steps-j;k++){
      const s=j/steps,q=k/steps,Y=y+v*s+m*q;
      if(Y>=0&&Y<ny)full[(x+u*s+l*q|0)+nx*((Y|0)+ny*(z+w*s+n*q|0))]=1;
    }
  }
  return {full,nx,ny,nz,size,from};
}

export function bounceBake(position,normal,index,extra=[]){
  const count=position.length/3,none=()=>[new Uint32Array(count*2),...extra.map(e=>new Uint32Array(e.position.length/3*2))];
  if(!normal||!count||!index?.length)return none();
  const {full,nx,ny,nz,size,from}=blocks(position,index),sy=nx,sz=nx*ny;
  // Follows a ray to the first block it enters. The result: 6*block+side, -1 the sky, -2 the ground (its place in gx, gz).
  let gx=0,gz=0;
  function trace(x,y,z,dx,dy,dz,free=0){
    let i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
    const px=dx>0?1:-1,py=dy>0?1:-1,pz=dz>0?1:-1,ix=dx?Math.abs(1/dx):1e9,iy=dy?Math.abs(1/dy):1e9,iz=dz?Math.abs(1/dz):1e9;
    let tx=(dx>0?i+1-x:x-i)*ix,ty=(dy>0?j+1-y:y-j)*iy,tz=(dz>0?k+1-z:z-k)*iz;
    for(;;){
      let side,t;
      if(tx<ty&&tx<tz){i+=px;t=tx;tx+=ix;side=dx>0?1:0;}
      else if(ty<tz){j+=py;t=ty;ty+=iy;side=dy>0?3:2;}
      else{k+=pz;t=tz;tz+=iz;side=dz>0?5:4;}
      if(j<0){gx=x+dx*t;gz=z+dz*t;return -2;}
      if(i<0||k<0||i>=nx||k>=nz||j>=ny){
        if(dy>=-1e-4)return -1;
        const g=-y/dy;gx=x+dx*g;gz=z+dz*g;return -2;
      }
      const c=i+sy*j+sz*k;
      if(full[c]&&t>=free)return 6*c+side;
    }
  }
  // first light: the open sides of the blocks, then the ground as far as the shadow of the building may reach
  const faces=new Int32Array(full.length*6).fill(-1),open=[];
  for(let k=1;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const c=i+sy*j+sz*k;if(!full[c])continue;
    for(let f=0;f<6;f++){const [a,b,d]=SIDES[f];if(j+b<0||full[c+a+sy*b+sz*d])continue;faces[6*c+f]=open.length;open.push([i+.5+a*.502,j+.5+b*.502,k+.5+d*.502,f]);}
  }
  const pad=Math.ceil(ny/HEIGHT)+1,gw=nx+2*pad,gh=nz+2*pad,Q=QUARTERS;
  const ground=new Float32Array(gw*gh*Q),lit=new Float32Array(open.length*Q);
  for(let q=0;q<Q;q++){
    const [x,y,z]=suns[q];
    for(let n=0;n<open.length;n++){const [a,b,c,f]=open[n],s=SIDES[f],cos=s[0]*x+s[1]*y+s[2]*z;if(cos>1e-3&&trace(a,b,c,x,y,z)===-1)lit[n*Q+q]=cos*MASONRY;}
    for(let k=0;k<gh;k++)for(let i=0;i<gw;i++){
      const a=i-pad+.5,c=k-pad+.5;let free=true;
      if(a>0&&c>0&&a<nx&&c<nz)free=!full[(a|0)+sz*(c|0)]&&trace(a,.01,c,x,y,z)===-1;
      else{                                       // from outside: to the edge of the blocks first
        let t0=0,t1=1e9;
        for(const [p,d,n] of [[a,x,nx],[c,z,nz]]){if(Math.abs(d)<1e-6){if(p<0||p>n)t1=-1;}else{const u=-p/d,v=(n-p)/d;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));}}
        if(t1>t0+.02&&(t0+.01)*y<ny-.01)free=trace(a+x*(t0+.01),(t0+.01)*y,c+z*(t0+.01),x,y,z)===-1;
      }
      ground[(i+gw*k)*Q+q]=free?y*SAND:0;
    }
  }
  const wide=suns[0][1]*SAND,sum=new Float64Array(Q);
  function gather(x,y,z,nX,nY,nZ,rays,lit,free){
    sum.fill(0);let all=0;
    for(const [u,v,w] of rays){
      const cos=nX*u+nY*v+nZ*w;if(cos<=.03)continue;
      all+=cos;const hit=trace(x,y,z,u,v,w,free);
      if(hit===-1)continue;
      if(hit===-2){
        const i=Math.floor(gx)+pad,k=Math.floor(gz)+pad;
        if(i<0||k<0||i>=gw||k>=gh)for(let q=0;q<Q;q++)sum[q]+=cos*wide;
        else for(let q=0,o=(i+gw*k)*Q;q<Q;q++)sum[q]+=cos*ground[o+q];
      }else{const n=faces[hit];if(n>=0)for(let q=0,o=n*Q;q<Q;q++)sum[q]+=cos*lit[o+q];}
    }
    if(all)for(let q=0;q<Q;q++)sum[q]/=all;
  }
  const coarse=sphere(40),twice=lit.slice();
  for(let n=0;n<open.length;n++){
    const [a,b,c,f]=open[n],s=SIDES[f];gather(a,b,c,...s,coarse,lit,0);
    for(let q=0;q<Q;q++)twice[n*Q+q]+=sum[q]*MASONRY;
  }
  const rays=sphere(count>90000?64:96);
  return [{position,normal},...extra].map(({position:P,normal:N})=>{
    const n=P.length/3,out=new Uint8Array(n*Q),known=new Map();
    for(let i=0;i<n;i++){
      const a=3*i,l=Math.hypot(N[a],N[a+1],N[a+2])||1,u=N[a]/l,v=N[a+1]/l,w=N[a+2]/l;
      const x=(P[a]-from[0])/size,y=P[a+1]/size,z=(P[a+2]-from[2])/size;
      const key=[x*4,y*4,z*4,u*6,v*6,w*6].map(Math.round).join();       // points on a seam are there several times
      const same=known.get(key);if(same!==undefined){out.copyWithin(i*Q,same*Q,same*Q+Q);continue;}
      known.set(key,i);
      // Off the surface by more than a block, so that the point does not see the block it lies in.
      const X=x+u*1.2,Y=Math.max(.02,y+v*1.2),Z=z+w*1.2;
      if(X<0||Z<0||X>=nx||Z>=nz||Y>=ny){if(v<.95)for(let q=0;q<Q;q++)out[i*Q+q]=Math.round(255/FULL*wide*(1-v)/2);continue;}
      gather(X,Y,Z,u,v,w,rays,twice,1);
      for(let q=0;q<Q;q++)out[i*Q+q]=Math.min(255,Math.round(sum[q]/FULL*255));
    }
    for(let i=0;i<out.length;i++)if(!out[i])out[i]=1;                   // a zero means: not worked out yet
    return new Uint32Array(out.buffer);
  });
}
