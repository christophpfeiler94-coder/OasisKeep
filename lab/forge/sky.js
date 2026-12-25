// Evening air over a dusty plain: sunlight scattered once by air and dust, a little extra for light scattered again.
const R0=6371e3,Hr=8000,Hm=1300,RAY=[5.8e-6,13.5e-6,33.1e-6],OZ=[.65e-6,1.88e-6,.085e-6],TOP=R0+60e3,SUN=22;
const f16=typeof Float16Array!=='undefined'?a=>new Uint16Array(new Float16Array(a).buffer):a=>{const o=new Uint16Array(a.length),f=new Float32Array(1),u=new Uint32Array(f.buffer);for(let i=0;i<a.length;i++){f[0]=a[i];const x=u[0],e=(x>>>23&255)-112;o[i]=e<=0?0:e>30?0x7bff:e<<10|x>>>13&1023;}return o;};
export function makeSky(height,azimuth,dust=1){
  const mie=1.25e-5*dust,s=[Math.cos(height)*Math.sin(azimuth),Math.sin(height),Math.cos(height)*Math.cos(azimuth)],W=256,H=96,out=new Float32Array(W*H*4);
  const exit=(y,c)=>{const r=R0+y,b=r*c;return -b+Math.sqrt(b*b-r*r+TOP*TOP);};
  const depth=(y0,c)=>{const L=exit(y0,c),r=R0+y0;let a=0,b=0,o=0,n=14,p=0;for(let i=0;i<n;i++){const q=((i+1)/n)**2*L,t=(p+q)/2,d=q-p;p=q;const h=Math.sqrt(r*r+t*t+2*r*t*c)-R0;if(h<-200)return null;a+=Math.exp(-h/Hr)*d;b+=Math.exp(-h/Hm)*d;o+=Math.max(0,1-Math.abs(h-25000)/15000)*d;}return [a,b,o];};
  const pass=d=>d?RAY.map((r,k)=>Math.exp(-(r*d[0]+mie*1.1*[.92,1,1.12][k]*d[1]+OZ[k]*d[2]))):[0,0,0];
  // light of the sun by height above the ground, tabulated
  const cache=new Map();const sunAt=(y,c)=>{const a=Math.round(Math.sqrt(y/60e3)*60),b=Math.round((c+.2)*160),k=a*1000+b;if(!cache.has(k))cache.set(k,pass(depth((a/60)**2*60e3,b/160-.2)));return cache.get(k);};
  const hg=(c,g)=>(1-g*g)/(4*Math.PI*Math.pow(1+g*g-2*g*c,1.5));
  for(let j=0;j<H;j++){const v=(j+.5)/H,e=v*v*Math.PI/2,ce=Math.cos(e),se=Math.sin(e);
    for(let i=0;i<W;i++){const a=((i+.5)/W-.5)*2*Math.PI,d=[Math.cos(a)*ce,se,Math.sin(a)*ce],mu=d[0]*s[0]+d[1]*s[1]+d[2]*s[2],pr=3/(16*Math.PI)*(1+mu*mu),pm=hg(mu,.76)*.9+hg(mu,.93)*.06+hg(mu,-.2)*.04;
      const L=exit(0,Math.max(se,.002)),n=18;let p=0,x=0,y=0,z=0;const c=[0,0,0];
      for(let q=0;q<n;q++){const e1=((q+1)/n)**2*L,t=(p+e1)/2,dt=e1-p;p=e1;const X=d[0]*t,Y=R0+Math.max(se,.002)*t,Z=d[2]*t,r=Math.hypot(X,Y,Z),h=Math.max(0,r-R0),a1=Math.exp(-h/Hr)*dt,b1=Math.exp(-h/Hm)*dt,o1=Math.max(0,1-Math.abs(h-25000)/15000)*dt;
        x+=a1/2;y+=b1/2;z+=o1/2;const T=pass([x,y,z]),S=sunAt(h,(X*s[0]+Y*s[1]+Z*s[2])/r);x+=a1/2;y+=b1/2;z+=o1/2;
        for(let k=0;k<3;k++)c[k]+=T[k]*(S[k]*(RAY[k]*a1*pr+mie*b1*pm*[1,.93,.80][k])+(.030+.105*S[k])*(RAY[k]*a1+mie*b1*.8)*1.15*Math.max(.1,s[1]+.22));}
      const o=4*(j*W+i);for(let k=0;k<3;k++)out[o+k]=c[k]*SUN;out[o+3]=1;}}
  const T=pass(depth(0,s[1])),rise=Math.min(1,Math.max(0,(height*57.3+.6)/1.2)),E=T.map(x=>x*SUN*rise*Math.max(.25,1));
  // the average light and where it comes from, for whatever has no light map
  const avg=[0,0,0],dir=[[0,0,0],[0,0,0],[0,0,0]];let w=0;
  for(let j=0;j<H;j+=3)for(let i=0;i<W;i+=4){const v=(j+.5)/H,e=v*v*Math.PI/2,k=Math.cos(e)*v,a=((i+.5)/W-.5)*2*Math.PI,d=[Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)],o=4*(j*W+i);w+=k;for(let c=0;c<3;c++){avg[c]+=out[o+c]*k;for(let q=0;q<3;q++)dir[q][c]+=out[o+c]*k*d[q];}}
  const sandy=[.52,.35,.19],up=[0,0,0];for(let c=0;c<3;c++){avg[c]/=w;for(let q=0;q<3;q++)dir[q][c]/=w;up[c]=sandy[c]*(avg[c]*.95+E[c]*Math.max(0,s[1])/Math.PI*.8);}
  const sh=[avg.map((x,c)=>(x+up[c])/2),dir[0],dir[1].map((x,c)=>x-up[c]*.5),dir[2]];
  return {raw:out,data:f16(out),W,H,sun:s,E,sh,mean:avg};
}
