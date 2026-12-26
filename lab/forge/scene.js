// The test scene: the game's own forge, a yard of real sand with drifts, ruts and footprints, dunes to the horizon and two date palms.
// Everything is triangles in metres (one game tile = 2.8 m), y up, the forge's open front towards +z.
export const TILE=2.8;
// Slots of the material table after the forge's own layers.
export const EXTRA={sand:0,stone:1,bark:2,frond:3,dry:4};

function rng(seed){let s=seed>>>0;return ()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function hash(x,y){let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296;}
function noise(x,y){const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
  return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b);}
function fbm(x,y,n=4){let s=0,a=.5;for(let i=0;i<n;i++){s+=a*noise(x,y);x=x*2.03+17.1;y=y*2.03+9.2;a*=.5;}return s;}

// Footprints from the front left to the way in, and back.
const steps=[];
{let x=-5.6,z=8.2;for(let i=0;i<19;i++){const t=i/18,X=mix(-5.6,.35,t)+Math.sin(t*4)*.5,Z=mix(8.4,2.75,t),dx=X-x||.1,dz=Z-z||-.1,l=Math.hypot(dx,dz),s=i%2?1:-1;
  steps.push([X-dz/l*.11*s,Z+dx/l*.11*s,dx/l,dz/l]);x=X;z=Z;}
 x=.4;z=2.8;for(let i=0;i<13;i++){const t=i/12,X=mix(.5,5.2,t),Z=mix(2.95,7.6,t*t*.6+t*.4),dx=X-x||.1,dz=Z-z||.1,l=Math.hypot(dx,dz),s=i%2?1:-1;steps.push([X-dz/l*.1*s,Z+dx/l*.1*s,dx/l,dz/l]);x=X;z=Z;}}
const box={x0:-2.72,x1:2.72,z0:-2.45,z1:2.2};             // the forge's plot
export function groundHeight(x,z){
  const dx=Math.max(box.x0-x,0,x-box.x1),dz=Math.max(box.z0-z,0,z-box.z1),d=Math.hypot(dx,dz),r=Math.hypot(x,z);
  let h=(fbm(x*.33+3,z*.33+7,3)-.44)*.34*ease(.2,3,d)+(fbm(x*1.7,z*1.7,3)-.44)*.05*ease(0,.8,d);
  // wind ripples, broken up, only where nobody walks
  const wild=ease(1.4,4.6,d)*ease(.36,.6,fbm(x*.21+40,z*.21,2)+.16),bend=fbm(x*.5,z*.5,3)*5;
  const p=(x*.55+z*.84)*7.4*2*Math.PI/6.2+bend*2.2+Math.sin(x*1.3)*.6,q=.5+.5*Math.sin(p+.55*Math.sin(p));
  h+=q*.026*wild;
  // sand banked up against the walls (north and west), thin at the kerb
  const west=x<box.x0?Math.exp(-d*1.9)*ease(-2.6,.8,-z+0)*.23:0,north=z<box.z0?Math.exp(-d*1.7)*.17:0,kerb=(z>box.z1||x>box.x1)?Math.exp(-d*5)*.055:0;
  h+=(west+north+kerb)*(.55+.9*fbm(x*1.1+5,z*1.1,3));
  // cart ruts past the front
  const line=z-(4.55+.22*Math.sin(x*.45)+x*.05);
  for(const o of [-.62,.62]){const u=(line-o)/.12;h+=(-.012*Math.exp(-u*u*.5))*ease(.25,.75,fbm(x*.8,o*9,3)+.2)*(.6+.6*noise(x*5,z*9));}
  if(d<7)for(const s of steps){const ax=x-s[0],az=z-s[1];if(ax*ax+az*az>.06)continue;const f=ax*s[2]+az*s[3],g=ax*s[3]-az*s[2],e=(f*f)/(.135*.135)+(g*g)/(.055*.055);
    h+=(-.019*Math.exp(-e*e*.8)+.006*Math.exp(-((Math.sqrt(e)-1.45)**2)*7))*(.5+.7*hash(s[0]*50|0,s[1]*50|0));}
  // dunes rise away from the yard
  const far=ease(11,70,r);
  if(far>0){const a=x*.0135+z*.006,b=z*.0135-x*.004,k=fbm(a+2.3,b+5.1,4),ridge=1-Math.abs(2*fbm(a*.8+9,b*1.6+3,3)-.95);h+=far*(k*7+Math.max(0,ridge-.35)**1.6*17-4.2);}
  return h;
}

class Mesh{
  constructor(){this.p=[];this.n=[];this.uv=[];this.t=[];this.i=[];this.m=[];}
  v(p,n,t,uv=[0,0]){this.p.push(...p);this.n.push(...n);this.uv.push(...uv);this.t.push(...t);return this.p.length/3-1;}
  f(a,b,c,m){this.i.push(a,b,c);this.m.push(m);}
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};

export const FIELD=8.4;                                       // half width of the finely modelled yard; it has a light map of its own
// No sand where the floor hides it. It has to reach well under the edge: between the kerb stones one can look below the floor.
export const underFloor=(x,z)=>x>box.x0+1.2&&x<box.x1-1.2&&z>box.z0+1.2&&z<box.z1-1.2;
function sand(M,base){
  const mat=base+EXTRA.sand,normal=(x,z,e)=>unit([groundHeight(x-e,z)-groundHeight(x+e,z),2*e,groundHeight(x,z-e)-groundHeight(x,z+e)]);
  const n=360,first=M.p.length/3;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const x=(i/n*2-1)*FIELD,z=(j/n*2-1)*FIELD;M.v([x,groundHeight(x,z),z],normal(x,z,.02),[x/2.3,z/2.3],[i/n,j/n]);}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=((i+.5)/n*2-1)*FIELD,z=((j+.5)/n*2-1)*FIELD;if(underFloor(x,z))continue;const a=first+j*(n+1)+i;M.f(a,a+n+1,a+1,mat);M.f(a+1,a+n+1,a+n+2,mat);}
  // rings outward: square, and the first one as fine as the yard's own edge, so that no gap opens between them
  let prev=null;const per=n*4,at=k=>{const s=Math.floor(k/n)%4,u=k%n/n*2-1;return s===0?[u,-1]:s===1?[1,u]:s===2?[-u,1]:[-1,-u];};
  for(let r=0;r<=74;r++){const R=FIELD*Math.pow(1.079,r),step=r<1?1:r<12?2:4,row=[];
    for(let k=0;k<per;k+=step){const c=at(k),x=c[0]*R,z=c[1]*R,l=Math.max(1,Math.hypot(c[0],c[1])*ease(0,14,r)+1-ease(0,14,r));const X=x/l,Z=z/l;
      row.push(M.v([X,groundHeight(X,Z),Z],normal(X,Z,Math.max(.04,R*.012)),[X/2.3,Z/2.3],[-1,-1]));}
    if(prev){const a=prev.length,b=row.length;for(let k=0;k<b;k++){const o=a/b;
      if(o===1){const c=prev[k],d=prev[(k+1)%a],e=row[k],f=row[(k+1)%b];M.f(c,d,e,mat);M.f(d,f,e,mat);}
      else{const c=prev[2*k],m=prev[2*k+1],d=prev[(2*k+2)%a],e=row[k],f=row[(k+1)%b];M.f(c,m,e,mat);M.f(m,f,e,mat);M.f(m,d,f,mat);}}}
    prev=row;}
}
function stones(M,base){
  const R=rng(5),mat=base+EXTRA.stone,t=(1+Math.sqrt(5))/2;
  const V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(unit);
  let F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const mid=new Map(),half=(a,b)=>{const k=a<b?a+'_'+b:b+'_'+a;if(!mid.has(k)){V.push(unit(V[a].map((x,i)=>x+V[b][i])));mid.set(k,V.length-1);}return mid.get(k);};
  F=F.flatMap(([a,b,c])=>{const d=half(a,b),e=half(b,c),f=half(c,a);return [[a,d,f],[d,b,e],[f,e,c],[d,e,f]];});
  for(let s=0;s<430;s++){
    const a=R()*6.283,far=R()**1.6*7.6,x=Math.cos(a)*(2.2+far)*1.1,z=Math.sin(a)*(2+far);if(x>box.x0-.05&&x<box.x1+.05&&z>box.z0-.05&&z<box.z1+.05)continue;
    const k=.009+.055*R()**5,q=[1,.55+.3*R(),.7+.3*R()],w=R()*6.283,c=Math.cos(w),d=Math.sin(w),y=groundHeight(x,z)+k*.12,sd=R()*99,first=M.p.length/3;
    for(const v of V){const j=.74+.5*noise(v[0]*1.7+sd,v[1]*1.7+v[2]*1.3),p=v.map((e,i)=>e*q[i]*k*j),n=unit(v.map((e,i)=>e/q[i]));
      M.v([x+p[0]*c-p[2]*d,y+p[1],z+p[0]*d+p[2]*c],[n[0]*c-n[2]*d,n[1],n[0]*d+n[2]*c],[(v[0]+sd)*.12,(v[1]+v[2])*.12],[-1,-1]);}
    for(const f of F)M.f(first+f[0],first+f[1],first+f[2],mat);
  }
}
// A date palm with real leaflets, so that its shadow is a palm's shadow.
function palm(M,base,X,Z,H,seed,lean=[.4,.1]){
  const R=rng(seed),Y=groundHeight(X,Z)-.1,bark=base+EXTRA.bark,leaf=base+EXTRA.frond,dry=base+EXTRA.dry;
  const axis=t=>[X+lean[0]*t*t,Y+H*t,Z+lean[1]*t*t],rows=Math.round(H/.085),seg=14;let last=null;
  for(let r=0;r<=rows;r++){const t=r/rows,c=axis(t),row=[],b=r%2;                                                // stubs of old fronds: a saw edge, turned every row
    for(let s=0;s<=seg;s++){const a=(s%seg+(Math.floor(r/2)%2)*.5)/seg*6.283,rad=(.17+.09*Math.exp(-t*9)+.03*ease(.8,1,t))*(b?1.0+.34*hash(s%seg,r)**1.5:.86+.1*hash(s%seg,r+9));
      row.push(M.v([c[0]+Math.cos(a)*rad,c[1]+(b?.055*hash(s%seg,r+3):0),c[2]+Math.sin(a)*rad],unit([Math.cos(a),b?.5:-.4,Math.sin(a)]),[s/seg*1.2,t*H*1.1],[-1,-1]));}
    if(last)for(let s=0;s<seg;s++){M.f(last[s],row[s],last[s+1],bark);M.f(last[s+1],row[s],row[s+1],bark);}last=row;}
  const top=axis(1),n=62;
  for(let i=0;i<n;i++){
    const age=i/n,a=i*2.39996+R()*.3,el=mix(1.35,-.75,age**.8)+(R()-.5)*.16,L=mix(1.5,2.75,Math.min(1,age*2.2))*(.9+.2*R())*H/6.4,old=age>.9,mat=old?dry:leaf;
    let p=[...top],e=el,twist=(R()-.5)*.7;const parts=20,droop=mix(.45,1.5,age)*(.8+.4*R());let before=null;
    for(let k=0;k<=parts;k++){
      const t=k/parts,d=[Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)],side=[-Math.sin(a),0,Math.cos(a)],up=cross(side,d).map(x=>-x);
      const w=mix(.035,.005,t),l=M.v(p.map((x,q)=>x-side[q]*w),unit(up),[t,0],[-1,-1]),r=M.v(p.map((x,q)=>x+side[q]*w),unit(up),[t,.05],[-1,-1]),u=M.v(p.map((x,q)=>x-up[q]*w),unit(up),[t,.1],[-1,-1]);
      if(before){const [x,y,z]=before;M.f(x,y,l,mat);M.f(y,r,l,mat);M.f(x,l,z,mat);M.f(z,l,u,mat);M.f(y,z,r,mat);M.f(z,u,r,mat);}before=[l,r,u];
      if(t>.13)for(const s of [-1,1])for(let h=0;h<2;h++){
        const len=.52*Math.sin(Math.PI*clamp(t*.86+.12))**.7*(.8+.35*R())*(H/6.4)*(old?.75:1),lift=.42+.25*(R()-.5)+twist*s*.5,sag=(old?.65:.22)+.2*R(),off=h*.5/parts*L;
        const q=p.map((x,o)=>x+d[o]*off),dir=unit(d.map((x,o)=>x*.72+side[o]*s*.78+up[o]*lift)),wd=unit(cross(dir,up)),W=.014;
        const m=q.map((x,o)=>x+dir[o]*len*.55),tip=q.map((x,o)=>x+dir[o]*len-(o===1?sag*len*.5:0)),nn=unit(cross(wd,dir));if(nn[1]<0)nn.forEach((_,o)=>nn[o]*=-1);
        const A=M.v(q.map((x,o)=>x-wd[o]*W*.5),nn,[t,.3],[-1,-1]),B=M.v(q.map((x,o)=>x+wd[o]*W*.5),nn,[t,.3],[-1,-1]),C=M.v(m.map((x,o)=>x-wd[o]*W),nn,[t,.6],[-1,-1]),D=M.v(m.map((x,o)=>x+wd[o]*W),nn,[t,.6],[-1,-1]),E=M.v(tip,nn,[t,1],[-1,-1]);
        M.f(A,B,C,mat);M.f(B,D,C,mat);M.f(C,D,E,mat);
      }
      p=p.map((x,o)=>x+d[o]*L/parts);e-=droop*L/parts/2.4*(1+t);
    }
  }
}
function tufts(M,base){
  const R=rng(77),mat=base+EXTRA.dry;
  for(let i=0;i<34;i++){const a=R()*6.283,d=3.6+R()*9,x=Math.cos(a)*d,z=Math.sin(a)*d;if(Math.abs(x)<3&&Math.abs(z)<2.7||Math.abs(z-4.5)<1)continue;const y=groundHeight(x,z),k=.6+R()*.9;
    for(let b=0;b<46;b++){const q=R()*6.283,l=(.1+.2*R())*k,o=R()*.09*k,s=.25+R()*.8,X=x+Math.cos(q)*o,Z=z+Math.sin(q)*o,w=.0035,c=Math.cos(q),e=Math.sin(q),n=unit([c*.6,.6,e*.6]);
      const A=M.v([X-e*w,y-.01,Z+c*w],n,[0,0],[-1,-1]),B=M.v([X+e*w,y-.01,Z-c*w],n,[0,0],[-1,-1]),C=M.v([X+c*l*s*.4-e*w,y+l*.6,Z+e*l*s*.4+c*w],n,[.5,.5],[-1,-1]),D=M.v([X+c*l*s*.4+e*w,y+l*.6,Z+e*l*s*.4-c*w],n,[.5,.5],[-1,-1]),E=M.v([X+c*l*s,y+l*(1-.3*s),Z+e*l*s],n,[1,1],[-1,-1]);
      M.f(A,B,C,mat);M.f(B,D,C,mat);M.f(C,D,E,mat);}}
}

const bytes=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;};
export function buildScene(file){
  const f=file[0],M=new Mesh(),base=f.layers.length;
  const qp=new Uint16Array(bytes(f.pos).buffer),qn=new Int8Array(bytes(f.nrm).buffer),qu=new Uint16Array(bytes(f.uv).buffer),qt=new Float32Array(bytes(f.tile).buffer),ql=bytes(f.lay),qi=new Uint32Array(bytes(f.idx).buffer);
  const count=ql.length;
  for(let i=0;i<count;i++){for(let k=0;k<3;k++){M.p.push(mix(f.lo[k],f.hi[k],qp[3*i+k]/65535)*TILE);M.n.push(qn[3*i+k]/127);}M.uv.push(qu[2*i]/65535,qu[2*i+1]/65535);M.t.push(qt[2*i],qt[2*i+1]);}
  for(let i=0;i<qi.length;i+=3){M.i.push(qi[i],qi[i+1],qi[i+2]);M.m.push(ql[qi[i]]);}
  const forge=M.m.length;
  sand(M,base);stones(M,base);tufts(M,base);
  palm(M,base,-4.9,-3.4,6.6,3,[.9,.3]);palm(M,base,5.6,-5.6,7.4,8,[-.3,.7]);palm(M,base,-7.6,-6.2,5.2,21,[-.7,.2]);
  for(const [x,z,h,s] of [[-31,-44,8,31],[-26,-48,7,32],[-35,-50,9,33],[24,-62,8,34]])palm(M,base,x,z,h,s,[.5,.4]);
  return {p:Float32Array.from(M.p),n:Float32Array.from(M.n),uv:Float32Array.from(M.uv),t:Float32Array.from(M.t),i:Uint32Array.from(M.i),m:Uint8Array.from(M.m),forge,base,lights:f.lights,rough:Array.from(new Float32Array(bytes(f.rough).buffer)),layers:f.layers};
}

// Binned SAH tree over all triangles. A node (16 floats) holds the boxes of its two children; a child index with a count is a leaf.
export function buildTree(p,index){
  const n=index.length/3,lo=new Float32Array(3*n),hi=new Float32Array(3*n),mid=new Float32Array(3*n),order=new Uint32Array(n);
  for(let i=0;i<n;i++){order[i]=i;for(let k=0;k<3;k++){const a=p[3*index[3*i]+k],b=p[3*index[3*i+1]+k],c=p[3*index[3*i+2]+k];lo[3*i+k]=Math.min(a,b,c);hi[3*i+k]=Math.max(a,b,c);mid[3*i+k]=(lo[3*i+k]+hi[3*i+k])/2;}}
  const nodes=new Float32Array(16*n),ints=new Uint32Array(nodes.buffer);let used=1;
  const B=16,bl=new Float32Array(3*B),bh=new Float32Array(3*B),bn=new Uint32Array(B),ra=new Float32Array(B);
  const bounds=(from,to)=>{const b=[1e30,1e30,1e30,-1e30,-1e30,-1e30];for(let q=from;q<to;q++){const i=3*order[q];for(let k=0;k<3;k++){if(lo[i+k]<b[k])b[k]=lo[i+k];if(hi[i+k]>b[k+3])b[k+3]=hi[i+k];}}return b;};
  const area=(a,b,c)=>a<0?0:a*b+b*c+c*a;
  function split(from,to){
    const cl=[1e30,1e30,1e30],ch=[-1e30,-1e30,-1e30];
    for(let q=from;q<to;q++){const i=3*order[q];for(let k=0;k<3;k++){const v=mid[i+k];if(v<cl[k])cl[k]=v;if(v>ch[k])ch[k]=v;}}
    let best=1e30,axis=-1,cut=0;
    for(let k=0;k<3;k++){const w=ch[k]-cl[k];if(w<1e-7)continue;const s=B*.9999/w;bl.fill(1e30);bh.fill(-1e30);bn.fill(0);
      for(let q=from;q<to;q++){const i=3*order[q],b=(mid[i+k]-cl[k])*s|0;bn[b]++;for(let e=0;e<3;e++){if(lo[i+e]<bl[3*b+e])bl[3*b+e]=lo[i+e];if(hi[i+e]>bh[3*b+e])bh[3*b+e]=hi[i+e];}}
      let x0=1e30,y0=1e30,z0=1e30,x1=-1e30,y1=-1e30,z1=-1e30,c=0;
      for(let b=B-1;b>0;b--){x0=Math.min(x0,bl[3*b]);y0=Math.min(y0,bl[3*b+1]);z0=Math.min(z0,bl[3*b+2]);x1=Math.max(x1,bh[3*b]);y1=Math.max(y1,bh[3*b+1]);z1=Math.max(z1,bh[3*b+2]);c+=bn[b];ra[b]=area(x1-x0,y1-y0,z1-z0)*c;}
      x0=y0=z0=1e30;x1=y1=z1=-1e30;c=0;
      for(let b=0;b<B-1;b++){x0=Math.min(x0,bl[3*b]);y0=Math.min(y0,bl[3*b+1]);z0=Math.min(z0,bl[3*b+2]);x1=Math.max(x1,bh[3*b]);y1=Math.max(y1,bh[3*b+1]);z1=Math.max(z1,bh[3*b+2]);c+=bn[b];
        if(!c||c===to-from)continue;const v=area(x1-x0,y1-y0,z1-z0)*c+ra[b+1];if(v<best){best=v;axis=k;cut=b;}}
    }
    if(axis<0)return (from+to)>>1;
    const s=B*.9999/(ch[axis]-cl[axis]);let a=from,b=to-1;
    while(a<=b){if(((mid[3*order[a]+axis]-cl[axis])*s|0)<=cut)a++;else{const t=order[a];order[a]=order[b];order[b--]=t;}}
    return a===from||a===to?(from+to)>>1:a;
  }
  const todo=[[0,0,n]];
  while(todo.length){const [node,from,to]=todo.pop(),m=split(from,to);
    [[from,m],[m,to]].forEach(([a,b],side)=>{const o=16*node+8*side,q=bounds(a,b);nodes[o]=q[0];nodes[o+1]=q[1];nodes[o+2]=q[2];nodes[o+4]=q[3];nodes[o+5]=q[4];nodes[o+6]=q[5];
      if(b-a<=3){ints[o+3]=a;ints[o+7]=b-a;}else{ints[o+3]=used;ints[o+7]=0;todo.push([used++,a,b]);}});}
  return {nodes:nodes.slice(0,16*used),order};
}
const pack16=(a,b)=>(((Math.round(a)&65535)|(Math.round(b)&65535)<<16)>>>0);
function oct(x,y,z){const s=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;let u=x/s,v=y/s;if(z<0){const a=(1-Math.abs(v))*(u>=0?1:-1);v=(1-Math.abs(u))*(v>=0?1:-1);u=a;}return pack16(clamp(u,-1,1)*32767,clamp(v,-1,1)*32767);}
// Triangles in tree order: 12 floats for the ray test, 16 words of attributes.
export function packTriangles(S,order){
  const n=order.length,tri=new Float32Array(12*n),att=new Uint32Array(16*n),af=new Float32Array(att.buffer),where=new Uint32Array(n);
  for(let q=0;q<n;q++){const o=order[q];where[o]=q;const a=S.i[3*o],b=S.i[3*o+1],c=S.i[3*o+2],v=k=>S.p.subarray(3*k,3*k+3),A=v(a),e=sub(v(b),A),g=sub(v(c),A);
    tri.set(A,12*q);tri.set(e,12*q+4);tri.set(g,12*q+8);
    [a,b,c].forEach((k,j)=>{att[16*q+j]=oct(S.n[3*k],S.n[3*k+1],S.n[3*k+2]);att[16*q+3+j]=S.uv[2*k]<0?0xffffffff:pack16(S.uv[2*k]*65535,S.uv[2*k+1]*65535);af[16*q+6+2*j]=S.t[2*k];af[16*q+7+2*j]=S.t[2*k+1];});
    att[16*q+12]=S.m[o]|(o<S.forge?256:S.uv[2*a]>=0?512:0);
    const ta=Math.abs((S.t[2*b]-S.t[2*a])*(S.t[2*c+1]-S.t[2*a+1])-(S.t[2*b+1]-S.t[2*a+1])*(S.t[2*c]-S.t[2*a])),wa=Math.hypot(...cross(e,g));
    af[16*q+13]=Math.sqrt(ta/Math.max(wa,1e-12))*1024;att[16*q+14]=o;}
  return {tri,att,where};
}
// Which spot of the forge each texel of its light map shows; two texels of margin copy their neighbour.
export function lightMapTexels(S,where,size){
  const id=new Int32Array(size*size).fill(-1),bu=new Float32Array(size*size),bv=new Float32Array(size*size),chart=new Uint32Array(size*size);
  const root=new Uint32Array(S.p.length/3).map((_,i)=>i),find=i=>{while(root[i]!==i)i=root[i]=root[root[i]];return i;};
  // vertices split only by their tile coordinates still share the sheet: join them by sheet position
  const seen=new Map(),key=k=>Math.round(S.uv[2*k]*65535)*65536+Math.round(S.uv[2*k+1]*65535);
  for(let q=0;q<3*S.forge;q++){const k=S.i[q],h=key(k);if(seen.has(h))root[find(k)]=find(seen.get(h));else seen.set(h,k);}
  for(let t=0;t<S.forge;t++){const a=find(S.i[3*t]);root[find(S.i[3*t+1])]=a;root[find(S.i[3*t+2])]=find(a);}
  for(let t=0;t<S.forge;t++){const [a,b,c]=[S.i[3*t],S.i[3*t+1],S.i[3*t+2]],x0=S.uv[2*a]*size,y0=S.uv[2*a+1]*size,x1=S.uv[2*b]*size-x0,y1=S.uv[2*b+1]*size-y0,x2=S.uv[2*c]*size-x0,y2=S.uv[2*c+1]*size-y0,d=x1*y2-x2*y1;if(Math.abs(d)<1e-9)continue;
    const X0=Math.max(0,Math.floor(x0+Math.min(0,x1,x2)-.5)),X1=Math.min(size-1,Math.ceil(x0+Math.max(0,x1,x2)+.5)),Y0=Math.max(0,Math.floor(y0+Math.min(0,y1,y2)-.5)),Y1=Math.min(size-1,Math.ceil(y0+Math.max(0,y1,y2)+.5)),ch=find(a);
    for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++){const px=x+.5-x0,py=y+.5-y0;let u=(px*y2-x2*py)/d,v=(x1*py-px*y1)/d;const inside=u>=0&&v>=0&&u+v<=1,k=y*size+x;
      if(!inside){if(id[k]>=0)continue;u=clamp(u);v=clamp(v);const s=u+v;if(s>1){u/=s;v/=s;}const ex=x1*u+x2*v-px,ey=y1*u+y2*v-py;if(ex*ex+ey*ey>1)continue;}
      id[k]=where[t];bu[k]=u;bv[k]=v;chart[k]=ch+1;}}
  for(let pass=0;pass<2;pass++){const old=id.slice();for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){const k=y*size+x;if(old[k]>=0)continue;for(const o of [-1,1,-size,size])if(old[k+o]>=0){id[k]=old[k+o];bu[k]=bu[k+o];bv[k]=bv[k+o];chart[k]=chart[k+o];break;}}}
  return {id,bu,bv,chart};
}
