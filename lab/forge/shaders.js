// All of the light. `common` is shared: the live view and the path tracer look at the same triangles, materials, sun, sky and fire.
export const LM=1024,GLM=512;
export const common=/*wgsl*/`
struct View{ eye:vec4f, right:vec4f, up:vec4f, fwd:vec4f, res:vec4f, sun:vec4f, sunE:vec4f, air:vec4f, opt:vec4f, jit:vec4f, vp:mat4x4f, old:mat4x4f, oldEye:vec4f, sh:array<vec4f,4> };
// eye.w lens radius, right.w focus distance, up.w time, fwd.w frame; res xy size, z pixel angle, w seed; sun.w cos of the disc;
// sunE.w heat of the fire; air x haze, y yard smoke, z far haze, w plume; opt x bounce, y wear, z materials, w air on; jit zw row range
struct Mat{ tint:vec4f, k:vec4f };          // tint.w: 0 image colour, 1 flat colour; k: roughness, metal, let-through, kind
struct Hit{ t:f32, u:f32, v:f32, id:u32 };
struct Surf{ p:vec3f, g:vec3f, n:vec3f, col:vec3f, rough:f32, metal:f32, thin:f32, glow:vec3f, lm:vec3f };
@group(0) @binding(0) var<uniform> V:View;
@group(0) @binding(1) var<storage,read> nodes:array<vec4f>;
@group(0) @binding(2) var<storage,read> tris:array<vec4f>;
@group(0) @binding(3) var<storage,read> att:array<u32>;
@group(0) @binding(4) var<storage,read> mats:array<Mat>;
@group(0) @binding(5) var<storage,read> lamps:array<vec4f>;   // x triangle, y running share, z area
@group(0) @binding(6) var colours:texture_2d_array<f32>;
@group(0) @binding(7) var reliefs:texture_2d_array<f32>;
@group(0) @binding(8) var sheet:texture_2d<f32>;
@group(0) @binding(9) var wear:texture_2d<f32>;
@group(0) @binding(10) var sky:texture_2d<f32>;
@group(0) @binding(11) var tiled:sampler;
@group(0) @binding(12) var edge:sampler;
@group(0) @binding(13) var baked:texture_2d_array<f32>;
const PI=3.14159265;
const EYE=vec3f(.50,.20,.05);
const FIELD=8.4;
const HEARTH=vec3f(.602,1.17,-1.274);
var<private> seed:u32;
fn pcg()->u32{ seed=seed*747796405u+2891336453u; let w=((seed>>((seed>>28u)+4u))^seed)*277803737u; return (w>>22u)^w; }
fn rnd()->f32{ return f32(pcg()>>8u)/16777216.; }
fn rnd2()->vec2f{ let a=rnd(); return vec2f(a,rnd()); }
fn start(p:vec2u,s:u32){ seed=p.x*1973u+p.y*9277u+s*26699u; seed=pcg()^(p.y<<16u); seed=pcg(); }
fn hash3(p:vec3f)->f32{ let q=vec3u(vec3i(p)+vec3i(4096)); var h=q.x*374761393u+q.y*668265263u+q.z*2147483647u; h=(h^(h>>13u))*1274126177u; return f32((h^(h>>16u))&0xffffffu)/16777215.; }
fn noise(p:vec3f)->f32{ let i=floor(p); let f=p-i; let w=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3f(1,0,0)),w.x),mix(hash3(i+vec3f(0,1,0)),hash3(i+vec3f(1,1,0)),w.x),w.y),
    mix(mix(hash3(i+vec3f(0,0,1)),hash3(i+vec3f(1,0,1)),w.x),mix(hash3(i+vec3f(0,1,1)),hash3(i+vec3f(1,1,1)),w.x),w.y),w.z); }
fn fbm(p:vec3f)->f32{ return noise(p)*.52+noise(p*2.03+3.1)*.27+noise(p*4.1+7.7)*.14+noise(p*8.3+1.3)*.07; }
fn luma(c:vec3f)->f32{ return dot(c,vec3f(.2126,.7152,.0722)); }
fn unoct(w:u32)->vec3f{ let e=unpack2x16snorm(w); var n=vec3f(e,1.-abs(e.x)-abs(e.y)); let t=max(-n.z,0.); n.x-=select(-t,t,n.x>=0.); n.y-=select(-t,t,n.y>=0.); return normalize(n); }

fn slab(lo:vec3f,hi:vec3f,o:vec3f,inv:vec3f,far:f32)->f32{ let a=(lo-o)*inv; let b=(hi-o)*inv; let c=min(a,b); let d=max(a,b); let n=max(max(c.x,c.y),max(c.z,0.)); let f=min(min(d.x,d.y),min(d.z,far)); return select(1e30,n,n<=f); }
fn walk(o:vec3f,d:vec3f,far:f32,any:bool)->Hit{
  var h=Hit(far,0.,0.,0xffffffffu); let inv=1./select(d,vec3f(1e-8),abs(d)<vec3f(1e-8));
  var stack:array<u32,40>; var sp=0; var node=0u;
  loop{
    let b=node*4u; let l0=nodes[b]; let l1=nodes[b+1u]; let r0=nodes[b+2u]; let r1=nodes[b+3u];
    var tl=slab(l0.xyz,l1.xyz,o,inv,h.t); var tr=slab(r0.xyz,r1.xyz,o,inv,h.t);
    var next=0xffffffffu;
    for(var s=0;s<2;s++){
      let first=select(tr,tl,s==0); if(first>=1e30){continue;}
      let n=bitcast<u32>(select(r1.w,l1.w,s==0)); if(n==0u){continue;}
      let first_=bitcast<u32>(select(r0.w,l0.w,s==0));
      for(var i=first_;i<first_+n;i++){
        let e1=tris[i*3u+1u].xyz; let e2=tris[i*3u+2u].xyz; let q=cross(d,e2); let det=dot(e1,q); if(abs(det)<1e-12){continue;}
        let k=1./det; let s0=o-tris[i*3u].xyz; let u=dot(s0,q)*k; if(u<0.||u>1.){continue;}
        let r=cross(s0,e1); let v=dot(d,r)*k; if(v<0.||u+v>1.){continue;}
        let t=dot(e2,r)*k; if(t>0.&&t<h.t){ h=Hit(t,u,v,i); if(any){return h;} }
      }
      if(s==0){tl=1e30;}else{tr=1e30;}
    }
    let il=bitcast<u32>(l0.w); let ir=bitcast<u32>(r0.w);
    if(tl<1e30&&tr<1e30){ if(tl<tr){next=il;stack[sp]=ir;}else{next=ir;stack[sp]=il;} sp++; }
    else if(tl<1e30){next=il;} else if(tr<1e30){next=ir;}
    else { if(sp==0){break;} sp--; next=stack[sp]; }
    node=next;
  }
  return h;
}
fn blocked(o:vec3f,d:vec3f,far:f32)->bool{ return walk(o,d,far,true).id!=0xffffffffu; }

fn skyAt(d:vec3f)->vec3f{ let e=clamp(asin(clamp(d.y,-1.,1.))/(PI*.5),0.,1.); return textureSampleLevel(sky,edge,vec2f(atan2(d.z,d.x)/(2.*PI)+.5,sqrt(e)),0.).rgb; }
// thin high cloud, only drawn where one looks at the sky itself
fn heaven(d:vec3f)->vec3f{
  var c=skyAt(d); if(d.y<.015){return c;}
  let q=d.xz/(d.y+.11); let r=vec3f(q.x*.55+q.y*.35,q.y*1.55-q.x*.5,2.)+vec3f(3.,V.up.w*.002,0.); let wisp=fbm(r*1.3+fbm(r*2.7)*1.6);
  let k=smoothstep(.40,.72,wisp)*smoothstep(.015,.16,d.y)*.85; let toward=pow(max(dot(d,V.sun.xyz),0.),5.);
  return mix(c,c*.78+V.sunE.rgb*vec3f(1.,.72,.60)*(.040+.12*toward),k);
}
fn hot(c:vec3f)->f32{ return clamp((c.r-c.b-.05)/.29,0.,1.); }
fn beat()->f32{ let t=V.up.w; return 1.+.05*sin(t*7.7)+.04*sin(t*12.9+1.3)+.06*sin(t*2.1); }

fn surface(h:Hit,o:vec3f,d:vec3f,cone:f32)->Surf{
  var s:Surf; let i=h.id; let a=i*16u; let e1=tris[i*3u+1u].xyz; let e2=tris[i*3u+2u].xyz; let w=1.-h.u-h.v;
  s.p=tris[i*3u].xyz+e1*h.u+e2*h.v; s.g=normalize(cross(e1,e2));
  var n=normalize(unoct(att[a])*w+unoct(att[a+1u])*h.u+unoct(att[a+2u])*h.v);
  if(dot(s.g,n)<0.){s.g=-s.g;} let back=dot(s.g,d)>0.;
  let t0=vec2f(bitcast<f32>(att[a+6u]),bitcast<f32>(att[a+7u])); let ta=vec2f(bitcast<f32>(att[a+8u]),bitcast<f32>(att[a+9u]))-t0; let tb=vec2f(bitcast<f32>(att[a+10u]),bitcast<f32>(att[a+11u]))-t0;
  let uv=t0+ta*h.u+tb*h.v; let id=att[a+12u]; let l=id&255u; let m=mats[l]; let lod=log2(max(cone*bitcast<f32>(att[a+13u])/sqrt(max(abs(dot(s.g,d)),.12)),1e-3))-.8;
  var c=textureSampleLevel(colours,tiled,uv,l,lod).rgb; let r=textureSampleLevel(reliefs,tiled,uv,l,lod-1.).rgb; let raw=c;
  s.rough=clamp(r.b*m.k.x,.05,1.); s.metal=m.k.y; s.thin=m.k.z; s.lm=vec3f(-1.); let kind=u32(m.k.w); let near=1.-smoothstep(.0015,.02,cone);
  if(m.tint.w>.5){c=m.tint.rgb;}else{c*=m.tint.rgb;}
  // relief
  let det=ta.x*tb.y-tb.x*ta.y;
  if(abs(det)>1e-12&&V.opt.z>0.){ let T=(e1*tb.y-e2*ta.y)/det; let B=(e2*ta.x-e1*tb.x)/det; let q=(r.rg*2.-1.)*V.opt.z*select(1.55,2.4,kind==1u);
    let tt=normalize(T-n*dot(T,n)); let bb=normalize(B-n*dot(B,n)); n=normalize(n+tt*q.x-bb*q.y); }
  let big=fbm(s.p*vec3f(.9,1.3,.9)+4.); let dust=vec3f(.50,.335,.185);
  if((id&256u)!=0u){
    let su=unpack2x16unorm(att[a+3u]); let sv=su*w+unpack2x16unorm(att[a+4u])*h.u+unpack2x16unorm(att[a+5u])*h.v; s.lm=vec3f(sv,0.);
    let shade=textureSampleLevel(sheet,edge,sv,max(lod-2.,0.)).rgb*1.43; let ls=max(luma(shade),.02);
    c*=mix(vec3f(1.),shade/ls,.7)*pow(min(ls,1.25),.62);                                       // keep the soot and stains, not the painted-in shadow
    let wr=textureSampleLevel(wear,edge,sv,max(lod-2.,0.)).rg; let k=V.opt.y; let cav=wr.r*k; let bare=smoothstep(.35,.95,wr.g+(big-.5)*.5)*k;
    if(kind==2u){                                                                              // fire: the coals and what lies in them
      let q=hot(raw)*textureSampleLevel(sheet,edge,sv,0.).r; let e0=raw.r*(.35+raw.g*2.2); let e=vec3f(1.,.20+.17*min(e0,1.6),.020+.035*min(e0,1.6)*min(e0,1.6))*e0*select(.62,1.7,m.k.y>.5);
      s.metal=0.; let bed=1.+.45*sin(s.p.x*7.+s.p.z*4.+V.up.w*1.9)*sin(s.p.z*8.-s.p.x*2.5-V.up.w*1.3);
      s.glow=e*hot(raw)*V.sunE.w*bed*beat(); c=mix(c,vec3f(.03),hot(raw)); s.rough=.9;
    }else{
      if(s.metal>.5){ let rust=smoothstep(.70,.96,r.b)*.7+cav*.30; s.metal=1.-clamp(rust,0.,1.); c=mix(c,vec3f(.13,.062,.03),clamp(rust,0.,.85)*.6); c=mix(c,max(c,vec3f(.42,.40,.37)),bare*.8*(1.-clamp(rust,0.,1.))); s.rough=mix(s.rough,.26,bare*.75); }
      else{ c*=1.-cav*.42; c=mix(c,min(c*1.32+.02,vec3f(.8)),bare*.55); }
      c*=1.+(big-.5)*.30*k;
      // splashed and blown earth at the foot of every wall, a little on whatever faces up
      let out=select(0.,1.,s.p.x<-2.63||s.p.x>2.6||s.p.z<-2.35||s.p.z>2.02); let foot=smoothstep(.95,.02,s.p.y+(big-.5)*1.1)*mix(.28,.78,out);
      let lie=smoothstep(.62,.97,s.g.y)*smoothstep(.36,.7,fbm(s.p*3.1+9.))*mix(.62,.18,s.metal)*select(.75,.35,s.p.y<.4&&out<.5);
      let q=clamp(max(foot,lie)+cav*.22,0.,.9)*k*select(1.,.25,m.k.z>0.||kind==3u); c=mix(c,dust*(.75+.5*big),q*.72); s.rough=mix(s.rough,.95,q); s.metal*=1.-q*.8;
      // water marks below the roof edges
      let run=smoothstep(.52,.78,noise(vec3f((s.p.x+s.p.z)*7.,s.p.y*.35,3.)))*smoothstep(.9,2.5,s.p.y)*(1.-abs(s.g.y))*out; c*=1.-run*.30*k;
    }
  }else{
    if((id&512u)!=0u&&l==u32(V.oldEye.w)){ s.lm=vec3f(s.p.xz/FIELD*.5+.5,1.); }
    if(kind==1u){
      let c2=textureSampleLevel(colours,tiled,uv.yx*.37+.21,l,lod-1.4).rgb; c=mix(c,c2,.42)*(1.+(fbm(s.p*vec3f(.55,.55,.55))-.5)*.34);
      let walked=smoothstep(3.4,.4,length(max(abs(s.p.xz-vec2f(.35,2.9))-vec2f(1.1,.1),vec2f(0.))))*.42*V.opt.y; c=mix(c,vec3f(.13,.095,.07),walked*(.5+.7*fbm(s.p*2.3+2.)));  // trodden soot at the way in
      s.rough=.96;
    }else if(kind==4u){ c=mix(c*.62,c*1.25,t0.x*w+.5*uv.y)*(.75+.5*hash3(floor(s.p*9.))); s.rough=.5; }
    else if(kind==5u){ c*=.7+.6*hash3(floor(s.p*11.)); }
    else { c*=.75+.5*big; }
  }
  if(V.opt.z<=0.){s.rough=.85;s.metal*=.0;}
  s.col=clamp(c,vec3f(.004),vec3f(.86));
  if(back){s.g=-s.g;n=-n;} let f=dot(n,-d); if(f<.02){n=normalize(n-d*(.03-f));}
  s.n=n; return s;
}
fn basis(n:vec3f)->mat3x3f{ let s=select(-1.,1.,n.z>=0.); let a=-1./(s+n.z); let b=n.x*n.y*a; return mat3x3f(vec3f(1.+s*n.x*n.x*a,s*b,-s*n.x),vec3f(b,s+n.y*n.y*a,-n.y),n); }
fn cosine(n:vec3f)->vec3f{ let r=rnd2(); let a=2.*PI*r.x; let q=sqrt(r.y); return normalize(basis(n)*vec3f(cos(a)*q,sin(a)*q,sqrt(max(1.-r.y,0.)))+n*1e-3); }
fn toSun()->vec3f{ let r=rnd2(); let c=1.-r.x*(1.-V.sun.w); let s=sqrt(1.-c*c); let a=2.*PI*r.y; return basis(V.sun.xyz)*vec3f(cos(a)*s,sin(a)*s,c); }
fn ggx(n:vec3f,v:vec3f,l:vec3f,rough:f32,f0:vec3f)->vec3f{ let h=normalize(v+l); let a=max(rough*rough,.004); let nh=max(dot(n,h),0.); let nv=max(dot(n,v),1e-3); let nl=max(dot(n,l),0.); let q=nh*nh*(a*a-1.)+1.;
  let D=a*a/(PI*q*q); let k=a*.5; let G=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.); return D*G*(f0+(1.-f0)*pow(1.-max(dot(v,h),0.),5.)); }
fn f0of(s:Surf)->vec3f{ return mix(vec3f(.035),s.col,s.metal); }
// light leaving towards v for light arriving from l (the cosine included)
fn respond(s:Surf,v:vec3f,l:vec3f)->vec3f{
  let nl=dot(s.n,l); let gl=dot(s.g,l); let base=s.col*(1.-s.metal)/PI;
  if(gl<=0.){ return base*s.thin*max(-nl,0.); }
  if(nl<=0.){return vec3f(0.);}
  return (base*(1.-s.thin)*(1.-.04)+ggx(s.n,v,l,s.rough,f0of(s)))*nl;
}
// one coal, picked by how much it shines
fn fire(s:Surf,v:vec3f)->vec3f{
  let n=arrayLength(&lamps); let r=rnd(); var a=0u; var b=n-1u; loop{ if(a>=b){break;} let m=(a+b)/2u; if(lamps[m].y<r){a=m+1u;}else{b=m;} }
  let L=lamps[a]; let share=L.y-select(lamps[max(a,1u)-1u].y,0.,a==0u); let i=u32(L.x); var q=rnd2(); if(q.x+q.y>1.){q=1.-q;}
  let e1=tris[i*3u+1u].xyz; let e2=tris[i*3u+2u].xyz; let p=tris[i*3u].xyz+e1*q.x+e2*q.y; let to=p-s.p; let d2=dot(to,to); let dist=sqrt(d2); let l=to/dist;
  if(dist>14.){return vec3f(0.);} let k=respond(s,v,l); if(luma(k)<=0.){return vec3f(0.);}
  let cs=abs(dot(normalize(cross(e1,e2)),l)); let side=select(-1.,1.,dot(s.g,l)>0.); if(blocked(s.p+s.g*side*.0015,l,dist-.004)){return vec3f(0.);}
  let g=surface(Hit(dist,q.x,q.y,i),s.p,l,.004).glow; return k*g*cs*L.z/(max(d2,.004)*share);
}
// the flames themselves, as a soft ball of light over the coals
fn flameLight(s:Surf,v:vec3f)->vec3f{ let c=HEARTH+vec3f((rnd()-.5)*.55,.05+rnd()*.24,(rnd()-.5)*.36); let to=c-s.p; let d2=dot(to,to); let dist=sqrt(d2); if(dist>14.){return vec3f(0.);} let l=to/dist; let k=respond(s,v,l); if(luma(k)<=0.){return vec3f(0.);}
  let side=select(-1.,1.,dot(s.g,l)>0.); if(blocked(s.p+s.g*side*.0015,l,dist)){return vec3f(0.);} return k*vec3f(1.,.42,.11)*V.sunE.w*.85*beat()/(d2+.03); }
fn sunOn(s:Surf,v:vec3f)->vec3f{ let l=toSun(); let k=respond(s,v,l); if(luma(k)<=0.||V.sunE.g<=0.){return vec3f(0.);} let side=select(-1.,1.,dot(s.g,l)>0.); if(blocked(s.p+s.g*side*(.0015+length(s.p-V.eye.xyz)*2e-5),l,900.)){return vec3f(0.);} return k*V.sunE.rgb; }

// ---- air: dust near the ground, smoke in the yard, far haze, the plume, the flames
fn phase(c:f32,g:f32)->f32{ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5)); }
fn boxed(o:vec3f,d:vec3f,lo:vec3f,hi:vec3f,far:f32)->vec2f{ let inv=1./select(d,vec3f(1e-6),abs(d)<vec3f(1e-6)); let a=(lo-o)*inv; let b=(hi-o)*inv; let c=min(a,b); let e=max(a,b); return vec2f(max(max(c.x,c.y),max(c.z,0.)),min(min(e.x,e.y),min(e.z,far))); }
fn thick(p:vec3f)->f32{ let w=vec3f(V.up.w*.10,-V.up.w*.03,V.up.w*.05); let q=p-vec3f(.6,2.3,.2); return V.air.x*exp(-max(p.y,0.)*.42)*(.25+1.5*fbm(p*.55+w))+V.air.y*exp(-dot(q,q)*.28)*(.1+1.8*smoothstep(.3,.75,fbm(p*1.5+w*3.))); }
struct Air{ add:vec3f, let_:f32 };
fn air(o:vec3f,d:vec3f,t:f32)->Air{
  if(V.opt.w<=0.){return Air(vec3f(0.),1.);}
  let c=dot(d,V.sun.xyz); let ph=phase(c,.72)*.62+phase(c,-.15)*.38; let amb=skyAt(normalize(vec3f(d.x,.35,d.z)))*.30+V.sh[0].rgb*.18;
  let near=min(t,16.); var trans=1.; var add=vec3f(0.); let n=5; let j=rnd(); let pick=u32(rnd()*f32(n)); var dt=near/f32(n);
  for(var i=0;i<n;i++){ let p=o+d*(f32(i)+j)*dt; let k=thick(p); let a=1.-exp(-k*dt); 
    if(u32(i)==pick){ let l=V.sun.xyz; if(!blocked(p,l,60.)){ add+=trans*a*f32(n)*V.sunE.rgb*ph; }
      let to=HEARTH+vec3f(0.,.15,0.)-p; let dd=dot(to,to); if(dd<16.){ let q=to/sqrt(dd); if(!blocked(p,q,sqrt(dd))){add+=trans*a*f32(n)*vec3f(1.,.42,.11)*V.sunE.w*1.1/(4.*PI*(dd+.05))*beat();} } }
    add+=trans*a*amb; trans*=1.-a; }
  let far=max(min(t,2500.)-near,0.); let y=o.y+d.y*near; let H=26.; let od=V.air.z*exp(-max(y,0.)/H)*select((1.-exp(-far*d.y/H))/(d.y/H),far,abs(d.y)<1e-4); let a=1.-exp(-max(od,0.));
  if(t<1e8){ add+=trans*a*(skyAt(normalize(vec3f(d.x,.03,d.z)))*.92+V.sunE.rgb*ph*.10); trans*=1.-a; }
  // smoke from the chimney, bending away on the evening wind
  let b=boxed(o,d,vec3f(-.1,4.45,-3.6),vec3f(9.,11.5,.8),t); if(b.y>b.x&&V.air.w>0.){ let st=(b.y-b.x)/14.; let k0=rnd(); var T=1.; var S=vec3f(0.);
    for(var i=0;i<14;i++){ let p=o+d*(b.x+(f32(i)+k0)*st); let h=p.y-4.5; if(h<0.){continue;} let ax=vec2f(.40+h*.52+h*h*.055,-2.07+h*.10+.18*sin(h*1.3-V.up.w*.8)); let r=.11+h*.155; let q=(p.xz-ax)/r; let f=1.-dot(q,q)*.75; if(f<=0.){continue;}
      let nn=fbm(vec3f((p.x-ax.x)/r*.9+3.,h*1.5-V.up.w*.9,(p.z-ax.y)/r*.9)*1.25/(.6+r*.25)); let den=max(f*1.25-1.25*(1.-nn)-.02,0.)*V.air.w/(.30+h*.45); let a=1.-exp(-den*st); let deep=exp(-max(f,0.)*1.4*(1.-max(dot(vec3f(q.x,0.,q.y),V.sun.xyz),0.))); S+=T*a*(V.sunE.rgb*deep*(.10+ph*.45)+amb*.95)*.8; T*=1.-a; }
    add=add+trans*S; trans*=T; }
  // the flames
  let f=boxed(o,d,HEARTH+vec3f(-.42,-.12,-.32),HEARTH+vec3f(.42,.62,.32),t); if(f.y>f.x&&V.sunE.w>0.){ let st=(f.y-f.x)/12.; let k0=rnd(); var S=vec3f(0.);
    for(var i=0;i<12;i++){ let p=o+d*(f.x+(f32(i)+k0)*st)-HEARTH; let h=(p.y+.12)/.74; let w=vec3f(p.x*7.5,p.y*4.-V.up.w*3.4,p.z*7.5); let bend=(noise(w*.7)-.5)*.24*h; let q=vec2f((p.x+bend)/.34,p.z/.25); let tongues=noise(w)*.65+noise(w*2.1+5.)*.35;
      let den=smoothstep(.0,.35,(1.-dot(q,q))*(1.05-h)-.92+tongues*1.05*(1.-h*.25)); S+=den*mix(vec3f(1.,.27,.03),vec3f(1.,.13,.01),clamp(h*1.5,0.,1.))*st; }
    add+=trans*S*V.sunE.w*.75*beat(); }
  return Air(add,trans);
}
fn ray(px:vec2f)->vec3f{ let q=px/V.res.xy*2.-1.; return normalize(V.fwd.xyz+V.right.xyz*q.x-V.up.xyz*q.y); }
`;

export const raster=common+/*wgsl*/`
struct O{ @builtin(position) p:vec4f, @location(0) @interpolate(flat) id:u32 };
@vertex fn vs(@builtin(vertex_index) i:u32)->O{ let t=i/3u; let k=i%3u; var p=tris[t*3u].xyz; if(k==1u){p+=tris[t*3u+1u].xyz;} if(k==2u){p+=tris[t*3u+2u].xyz;} var o:O; o.p=V.vp*vec4f(p,1.); o.id=t+1u; return o; }
@fragment fn fs(o:O)->@location(0) u32{ return o.id; }
`;
// Air for the live view, worked out for one pixel in every block of four. Which of the four changes from picture to picture.
const triangleAt=/*wgsl*/`
fn meet(i:u32,o:vec3f,d:vec3f)->Hit{ let e1=tris[i*3u+1u].xyz; let e2=tris[i*3u+2u].xyz; let P=cross(d,e2); let k=1./dot(e1,P); let s0=o-tris[i*3u].xyz; let r=cross(s0,e1); let u=clamp(dot(s0,P)*k,0.,1.); let v=clamp(dot(d,r)*k,0.,1.-u); return Hit(max(dot(e2,r)*k,.01),u,v,i); }
`;
export const mist=common+triangleAt+/*wgsl*/`
@group(1) @binding(0) var ids:texture_2d<u32>;
@group(1) @binding(1) var out:texture_storage_2d<rgba16float,write>;
@group(1) @binding(2) var dist:texture_storage_2d<r32float,write>;
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) q:vec3u){
  if(any(q.xy>=textureDimensions(out))){return;} let f=u32(V.res.w); let p=min(q.xy*2u+vec2u(f&1u,((f>>1u)^f)&1u),vec2u(V.res.xy)-1u); start(q.xy,f);
  let id=textureLoad(ids,p,0).r; let d=ray(vec2f(p)+.5+V.jit.xy); var t=1e9; if(id!=0u){t=meet(id-1u,V.eye.xyz,d).t;}
  let a=air(V.eye.xyz,d,t); textureStore(out,q.xy,vec4f(min(a.add,vec3f(400.)),a.let_)); textureStore(dist,q.xy,vec4f(t));
}`;
// The live view: the triangle in every pixel comes from the ordinary graphics pipeline; sun shadows and shiny reflections are traced; bounced light is read from the light map.
export const live=common+triangleAt+/*wgsl*/`
@group(1) @binding(0) var ids:texture_2d<u32>;
@group(1) @binding(1) var out:texture_storage_2d<rgba16float,write>;
@group(1) @binding(2) var dist:texture_storage_2d<r32float,write>;
@group(1) @binding(3) var mist:texture_2d<f32>;
@group(1) @binding(4) var mistAt:texture_2d<f32>;
// the four nearest air values, weighed by nearness and by how alike their distance is, so that no haze leaks round an edge
fn airAt(p:vec2u,t:f32)->Air{ if(V.opt.w<=0.){return Air(vec3f(0.),1.);}
  let top=vec2i(textureDimensions(mist))-1; let f=(vec2f(p)+.5)*.5-.5; let b=vec2i(floor(f)); let w=f-floor(f); var s=vec4f(0.); var k=0.;
  for(var i=0;i<4;i++){ let o=vec2i(i&1,i>>1u); let g=clamp(b+o,vec2i(0),top); let far=textureLoad(mistAt,g,0).r; let e=mix(1.-w,w,vec2f(o)); let c=(e.x*e.y+.01)/(.02+abs(far-t)/max(far,t)); s+=textureLoad(mist,g,0)*c; k+=c; }
  s/=k; return Air(s.rgb,s.a); }
fn ambient(n:vec3f)->vec3f{ return max(V.sh[0].rgb+V.sh[1].rgb*n.x+V.sh[2].rgb*n.y+V.sh[3].rgb*n.z,vec3f(0.)); }
fn bounced(s:Surf)->vec4f{ if(s.lm.x>=0.){ let e=textureSampleLevel(baked,edge,s.lm.xy,u32(s.lm.z),0.); return vec4f(e.rgb*(1.+.45*(s.n.y-s.g.y)),e.a); }
  return vec4f(ambient(s.n)*.8,0.); }
const EMBER=vec3f(1.,.40,.10);
fn soft(s:Surf)->vec3f{ let e=bounced(s); return s.col*(1.-s.metal*.9)*(mix(ambient(s.n)*.62,e.rgb,V.opt.x)+EMBER*e.a*beat()); }
fn seen(o:vec3f,d:vec3f)->vec3f{ let h=walk(o,d,400.,false); if(h.id==0xffffffffu){return skyAt(d);} let s=surface(h,o,d,h.t*V.res.z*3.); return soft(s)+s.glow+sunOn(s,-d); }
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) q:vec3u){
  let size=vec2u(V.res.xy); if(any(q.xy>=size)){return;} start(q.xy,u32(V.res.w));
  let id=textureLoad(ids,q.xy,0).r; let d=ray(vec2f(q.xy)+.5+V.jit.xy); let o=V.eye.xyz; var c=vec3f(0.); var t=1e9; var flag=0.;
  if(id==0u){ c=heaven(d); let k=dot(d,V.sun.xyz); c+=V.sunE.rgb*(smoothstep(cos(.0052),cos(.0040),k)*900.+exp((k-1.)*2600.)*1.6); }
  else{ let h=meet(id-1u,o,d); t=h.t;
    let s=surface(h,o,d,t*V.res.z); c=s.glow*EYE+sunOn(s,-d)+soft(s);
    if(s.metal>.35||s.rough<.4){ let F=f0of(s)+(1.-f0of(s))*pow(1.-max(dot(s.n,-d),0.),5.)*(1.-s.rough); var m=reflect(d,normalize(s.n+(cosine(s.n)-s.n)*s.rough*s.rough*.6)); if(dot(m,s.g)<.01){m=normalize(m+s.g*(.03-dot(m,s.g)));} c+=F*min(seen(s.p+s.g*.002,m),vec3f(30.)); }
  }
  let a=airAt(q.xy,t); c=c*a.let_+a.add; let f=boxed(o,d,HEARTH+vec3f(-.42,-.12,-.32),HEARTH+vec3f(.42,.62,.32),t); if(f.y>f.x){flag=1.;}
  textureStore(out,q.xy,vec4f(min(c,vec3f(400.)),flag)); textureStore(dist,q.xy,vec4f(t));
}`;
export const taa=/*wgsl*/`
${common.slice(common.indexOf('struct View'),common.indexOf('struct Mat'))}
@group(0) @binding(0) var<uniform> V:View;
@group(0) @binding(1) var now:texture_2d<f32>;
@group(0) @binding(2) var dist:texture_2d<f32>;
@group(0) @binding(3) var hist:texture_2d<f32>;
@group(0) @binding(4) var smp:sampler;
@group(0) @binding(5) var out:texture_storage_2d<rgba16float,write>;
fn sq(c:vec3f)->vec3f{ return c/(1.+max(c.r,max(c.g,c.b))); } fn un(c:vec3f)->vec3f{ return c/max(1.-max(c.r,max(c.g,c.b)),.002); }
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) q:vec3u){
  let size=vec2i(V.res.xy); let p=vec2i(q.xy); if(any(p>=size)){return;}
  let c4=textureLoad(now,p,0); let c=sq(c4.rgb); var lo=c; var hi=c; var m=c; var m2=c*c; var near=1e10; var np=p;
  for(var y=-1;y<=1;y++){for(var x=-1;x<=1;x++){ let g=clamp(p+vec2i(x,y),vec2i(0),size-1); let t=textureLoad(dist,g,0).r; if(t<near){near=t;np=g;} if(x==0&&y==0){continue;} let k=sq(textureLoad(now,g,0).rgb); lo=min(lo,k); hi=max(hi,k); m+=k; m2+=k*k; }}
  m/=9.; let sd=sqrt(max(m2/9.-m*m,vec3f(0.)));
  let f=(vec2f(p)+.5)/V.res.xy*2.-1.; let d=normalize(V.fwd.xyz+V.right.xyz*f.x-V.up.xyz*f.y); let w=V.eye.xyz+d*min(near,5000.); let h=V.old*vec4f(w,1.); let uv=h.xy/h.w*vec2f(.5,-.5)+.5;
  let still=V.jit.z>.5; var old=vec4f(c,0.); var a=1.;
  if(all(uv>=vec2f(0.))&&all(uv<=vec2f(1.))&&V.jit.w>.5&&h.w>0.){ if(still){old=textureLoad(hist,p,0);}else{old=textureSampleLevel(hist,smp,uv,0.);}
    var n=old.a; if(!still){ old=vec4f(clamp(old.rgb,max(lo-.004,m-sd*1.35),min(hi+.004,m+sd*1.35)),n); n=min(n,9.); } a=1./(n+1.); if(c4.a>.5){a=max(a,.22);} a=max(a,select(.08,.018,still)); }
  textureStore(out,p,vec4f(mix(old.rgb,c,a),min(1./a,64.)));
}`;
// Bounced light: every texel of the forge and the yard sends out a few rays each frame. What they hit already carries the light found
// so far, so light keeps bouncing without extra rays. rgb is sun and sky, a is the fire, which flickers by itself.
export const bounce=common+/*wgsl*/`
@group(1) @binding(0) var<storage,read> list:array<vec4u>;     // texel, triangle, packed barycentrics, chart
@group(1) @binding(1) var<storage,read_write> sum:array<vec4f>;
struct Job{ start_:u32, count:u32, keep:f32, stride:u32 }; @group(1) @binding(2) var<uniform> J:Job;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) q:vec3u){
  let i=J.start_+q.x*J.stride; if(i>=J.count){return;} let T=list[i]; start(vec2u(T.x,i),u32(V.res.w)); let b=unpack2x16unorm(T.z);
  let e1=tris[T.y*3u+1u].xyz; let e2=tris[T.y*3u+2u].xyz; var g=normalize(cross(e1,e2)); let a=T.y*16u; let n=normalize(unoct(att[a])*(1.-b.x-b.y)+unoct(att[a+1u])*b.x+unoct(att[a+2u])*b.y); if(dot(g,n)<0.){g=-g;}
  let p=tris[T.y*3u].xyz+e1*b.x+e2*b.y; var s:Surf; s.p=p; s.g=g; s.n=g; s.col=vec3f(1.); s.rough=1.; s.thin=mats[att[a+12u]&255u].k.z; let o=p+g*.003;
  var side=1.; if(rnd()<s.thin){side=-1.;}
  let d=cosine(g*side); let h=walk(p+g*.003*side,d,400.,false); var L=vec4f(0.);
  if(h.id==0xffffffffu){ L=vec4f(skyAt(d),0.); }
  else{ let k=surface(h,o,d,h.t*.06); let mapped=k.lm.x>=0.; var e=vec4f(V.sh[0].rgb*.8,0.); if(mapped){e=textureSampleLevel(baked,edge,k.lm.xy,u32(k.lm.z),0.);} let c=k.col*(1.-k.metal*.55);
    L=vec4f(sunOn(k,-d)+c*e.rgb,luma(c)*e.a*1.25); }
  let f=fire(s,g)+flameLight(s,g); L.a+=min(f.r,60.)*.965; L=min(L,vec4f(vec3f(60.),200.));
  let old=sum[T.x]; if(old.x<0.){sum[T.x]=L;}else{sum[T.x]=mix(L,old,J.keep);}
}`;
export const smooth=/*wgsl*/`
@group(0) @binding(0) var<storage,read> sum:array<vec4f>;
@group(0) @binding(1) var<storage,read> chart:array<u32>;
@group(0) @binding(2) var out:texture_storage_2d_array<rgba16float,write>;
@group(0) @binding(3) var<uniform> R:vec4u;   // layer width, layer, offset, reach
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) q:vec3u){
  let n=i32(R.x); let p=vec2i(q.xy); let size=${LM};
  if(R.y==1u){ // the yard's map is half as large: enlarge it here so that both fit one texture
    let f=(vec2f(p)+.5)*.5-.5; let b=vec2i(floor(f)); let w=f-floor(f); var s=vec4f(0.); var k=0.;
    for(var y=-1;y<=2;y++){for(var x=-1;x<=2;x++){ let g=clamp(b+vec2i(x,y),vec2i(0),vec2i(n-1)); let e=vec2f(f32(x),f32(y))-w; let c=exp(-dot(e,e)*.8); let v=sum[R.z+u32(g.y*n+g.x)]; if(v.x>=0.){s+=v*c;k+=c;} }}
    textureStore(out,p,1,s/max(k,1e-4)); return; }
  let i=u32(p.y*n+p.x); let id=chart[i]; if(id==0u){textureStore(out,p,0,vec4f(0.));return;} var s=vec4f(0.); var k=0.; let r=i32(R.w);
  for(var y=-r;y<=r;y++){for(var x=-r;x<=r;x++){ let g=p+vec2i(x,y); if(any(g<vec2i(0))||any(g>=vec2i(n))){continue;} let j=u32(g.y*n+g.x); if(chart[j]!=id){continue;} let c=exp(-f32(x*x+y*y)*.35); s+=max(sum[j],vec4f(0.))*c; k+=c; }}
  textureStore(out,p,0,s/k);
}`;
// The photo: full paths of light, a real lens, nothing read from a map.
export const paths=common+/*wgsl*/`
@group(1) @binding(0) var<storage,read_write> film:array<vec4f>;
@group(1) @binding(1) var<uniform> area:vec4u;   // first row, samples
fn sample(q:vec2u)->vec3f{
  let r=rnd2(); let j=vec2f(sqrt(-2.*log(max(r.x,1e-6)))*vec2f(cos(6.28318*r.y),sin(6.28318*r.y)))*.42; var d=ray(vec2f(q)+.5+j); var o=V.eye.xyz;
  let focus=o+d*(V.right.w/dot(d,normalize(V.fwd.xyz))); let k=rnd2(); let R=V.eye.w*sqrt(k.x); o+=normalize(V.right.xyz)*cos(6.28318*k.y)*R+normalize(V.up.xyz)*sin(6.28318*k.y)*R; d=normalize(focus-o);
  var c=vec3f(0.); var w=vec3f(1.); var sharp=true; var cone=V.res.z;
  for(var b=0;b<6;b++){
    let h=walk(o,d,3000.,false); let miss=h.id==0xffffffffu; let t=select(h.t,1e9,miss);
    if(b==0){ let a=air(o,d,t); c+=a.add; w*=a.let_; }
    if(miss){ if(b==0){ let e=dot(d,V.sun.xyz); c+=w*(heaven(d)+V.sunE.rgb*(smoothstep(cos(.0052),cos(.0040),e)*900.+exp((e-1.)*2600.)*1.6)); }else{ c+=w*skyAt(d); } break; }
    let s=surface(h,o,d,h.t*cone); if(sharp){c+=w*s.glow*select(vec3f(1.),EYE,b==0);}   // seen directly, the coals keep their colour as they would to the eye
    var l=sunOn(s,-d)+fire(s,-d)+flameLight(s,-d); if(b>0){l=min(l,vec3f(12.));} c+=w*l;
    if(b==5){break;}
    let F=f0of(s)+(1.-f0of(s))*pow(1.-max(dot(s.n,-d),0.),5.)*(1.-s.rough*.8); let ps=clamp(luma(F)/(luma(F)+luma(s.col)*(1.-s.metal)+1e-4),.06,1.); o=s.p;
    if(rnd()<ps){ let u=rnd2(); let al=max(s.rough*s.rough,.004); let ct=sqrt((1.-u.x)/(1.+(al*al-1.)*u.x)); let st=sqrt(max(1.-ct*ct,0.)); let m=basis(s.n)*vec3f(cos(6.28318*u.y)*st,sin(6.28318*u.y)*st,ct); let v=-d; d=reflect(d,m); if(dot(d,s.g)<=.001){break;}
      let nl=max(dot(s.n,d),1e-3); let nv=max(dot(s.n,v),1e-3); let q=al*.5; w*=F/ps*clamp(nl*nv*max(dot(v,m),0.)/(max(ct,1e-3)*nv*((nv*(1.-q)+q)*(nl*(1.-q)+q))),0.,1.6); o+=s.g*.0015; sharp=s.rough<.35; cone=max(cone,s.rough*.1); }
    else{ var side=1.; if(rnd()<s.thin){side=-1.;} w*=s.col*(1.-s.metal)/(1.-ps); d=cosine(s.n*side); if(dot(d,s.g)*side<=0.){d=reflect(d,s.g);} o+=s.g*side*.0015; sharp=false; cone=.08; }
    let q=max(w.r,max(w.g,w.b)); if(b>1){ if(rnd()>min(q,.95)){break;} w/=min(q,.95); }
  }
  let m=max(c.r,max(c.g,c.b)); return select(vec3f(0.),c*min(1.,90./max(m,1e-4)),m==m);
}
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) g:vec3u){
  let q=vec2u(g.x,g.y+area.x); if(any(q>=vec2u(V.res.xy))){return;} start(q,u32(V.res.w)+area.z*7919u); let i=q.y*u32(V.res.x)+q.x; var c=vec3f(0.);
  for(var k=0u;k<area.y;k++){ c+=sample(q); } film[i]+=vec4f(c,f32(area.y));
}`;
// How deep a spot lies in a corner (r) and how much it stands out as an edge (g); baked once.
export const wearing=common+/*wgsl*/`
@group(1) @binding(0) var<storage,read> list:array<vec4u>;
@group(1) @binding(1) var<storage,read_write> sum:array<vec4f>;
struct Job{ start_:u32, count:u32, keep:f32, stride:u32 }; @group(1) @binding(2) var<uniform> J:Job;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) q:vec3u){
  let i=J.start_+q.x; if(i>=J.count){return;} let T=list[i]; start(vec2u(T.x,i),u32(V.res.w)); let b=unpack2x16unorm(T.z);
  let e1=tris[T.y*3u+1u].xyz; let e2=tris[T.y*3u+2u].xyz; var g=normalize(cross(e1,e2)); let a=T.y*16u; if(dot(g,unoct(att[a])+unoct(att[a+1u])+unoct(att[a+2u]))<0.){g=-g;} let p=tris[T.y*3u].xyz+e1*b.x+e2*b.y;
  var c=vec4f(0.); for(var k=0;k<16;k++){ let h=walk(p+g*.002,cosine(g),.22,false); if(h.id!=0xffffffffu){c.x+=1.-h.t/.22;} let d=cosine(-g); let m=walk(p-g*.004,d,.05,false); if(m.id!=0xffffffffu){c.y+=1.-m.t/.05;} }
  sum[T.x]+=c/16.;
}`;
export const picture=/*wgsl*/`
@group(0) @binding(0) var a:texture_2d<f32>;
@group(0) @binding(1) var glow:texture_2d<f32>;
@group(0) @binding(2) var smp:sampler;
@group(0) @binding(3) var photo:texture_2d<f32>;
struct P{ size:vec4f, look:vec4f, more:vec4f }; @group(0) @binding(4) var<uniform> P_:P;   // size xy, z photo share, w exposure; look: bloom, grain, vignette, time; more: 1 camera look
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{ return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.); }
fn h(p:vec2f)->f32{ return fract(sin(dot(p,vec2f(12.9898,78.233)))*43758.5453); }
fn agx(v:vec3f)->vec3f{ let m=mat3x3f(vec3f(.842479,.0423283,.0423757),vec3f(.0784336,.878469,.0784336),vec3f(.0792237,.0791661,.879142)); var x=clamp((log2(max(m*v,vec3f(1e-9)))+12.47393)/16.5,vec3f(0.),vec3f(1.)); let y=x*x; let z=y*y;
  x=15.5*z*y-40.14*z*x+31.96*z-6.868*y*x+.4298*y+.1191*x-.00232; let l=dot(x,vec3f(.2126,.7152,.0722)); x=pow(max(x,vec3f(0.)),vec3f(1.14,1.16,1.20)); x=l+(x-l)*1.30;
  let o=mat3x3f(vec3f(1.19688,-.0528969,-.0529716),vec3f(-.0980209,1.1519,-.0980435),vec3f(-.0990297,-.0989612,1.15107)); return clamp(o*x,vec3f(0.),vec3f(1.)); }
fn un(c:vec3f)->vec3f{ return c/max(1.-max(c.r,max(c.g,c.b)),.002); }
@fragment fn fs(@builtin(position) p:vec4f)->@location(0) vec4f{
  let q=vec2i(p.xy); var c=un(textureLoad(a,q,0).rgb); if(P_.size.z>0.){ c=mix(c,max(textureLoad(photo,q,0).rgb*(c+.004)-.004,vec3f(0.)),P_.size.z); }
  let uv=p.xy/P_.size.xy; let b=textureSampleLevel(glow,smp,uv,0.).rgb; c=mix(c,b,P_.look.x); c*=P_.size.w; let r=(uv-.5)*vec2f(P_.size.x/P_.size.y,1.)/1.1; let v=dot(r,r); c*=1.-P_.look.z*v;
  var o=vec3f(0.); if(P_.more.x>.5){o=agx(c);}else{o=pow(clamp(c/(1.+c*.6),vec3f(0.),vec3f(1.)),vec3f(1./2.2));}
  let g=(h(p.xy+fract(P_.look.w)*61.)+h(p.xy*1.37+17.+fract(P_.look.w)*37.)-1.)*P_.look.y; o+=g*(.35+.65*(1.-o)); return vec4f(o,1.);
}`;
// Light that spreads inside a real lens: a chain of halved pictures, added up again.
export const glare=/*wgsl*/`
@group(0) @binding(0) var src:texture_2d<f32>; @group(0) @binding(1) var add:texture_2d<f32>; @group(0) @binding(2) var smp:sampler; @group(0) @binding(3) var out:texture_storage_2d<rgba16float,write>;
fn un(c:vec3f)->vec3f{ return c/max(1.-max(c.r,max(c.g,c.b)),.002); }
fn blur(t:texture_2d<f32>,uv:vec2f,r:f32)->vec3f{ let x=r/vec2f(textureDimensions(t)); var c=textureSampleLevel(t,smp,uv,0.).rgb*4.; for(var i=0;i<4;i++){ let s=vec2f(f32(i&1)*2.-1.,f32(i>>1u)*2.-1.); c+=textureSampleLevel(t,smp,uv+s*x,0.).rgb*2.; } c+=textureSampleLevel(t,smp,uv+vec2f(x.x*2.,0.),0.).rgb+textureSampleLevel(t,smp,uv-vec2f(x.x*2.,0.),0.).rgb+textureSampleLevel(t,smp,uv+vec2f(0.,x.y*2.),0.).rgb+textureSampleLevel(t,smp,uv-vec2f(0.,x.y*2.),0.).rgb; return c/16.; }
@compute @workgroup_size(8,8) fn first(@builtin(global_invocation_id) q:vec3u){ let s=vec2f(textureDimensions(out)); let uv=(vec2f(q.xy)+.5)/s; textureStore(out,q.xy,vec4f(min(un(blur(src,uv,1.)),vec3f(120.)),1.)); }
@compute @workgroup_size(8,8) fn down(@builtin(global_invocation_id) q:vec3u){ let s=vec2f(textureDimensions(out)); textureStore(out,q.xy,vec4f(blur(src,(vec2f(q.xy)+.5)/s,1.),1.)); }
@compute @workgroup_size(8,8) fn up(@builtin(global_invocation_id) q:vec3u){ let s=vec2f(textureDimensions(out)); let uv=(vec2f(q.xy)+.5)/s; textureStore(out,q.xy,vec4f(mix(textureSampleLevel(add,smp,uv,0.).rgb,blur(src,uv,1.),.62),1.)); }
`;

// Clears the last grain of the photo. The live picture already knows every brick and shadow edge, so only the difference between the
// two is smoothed, along surfaces of like brightness; with more light samples the filter closes by itself.
export const clean=/*wgsl*/`
@group(0) @binding(0) var guide:texture_2d<f32>; @group(0) @binding(1) var src:texture_2d<f32>; @group(0) @binding(2) var<storage,read> film:array<vec4f>; @group(0) @binding(3) var<uniform> K:vec4f; @group(0) @binding(4) var out:texture_storage_2d<rgba16float,write>;
fn un(c:vec3f)->vec3f{ return c/max(1.-max(c.r,max(c.g,c.b)),.002); }
fn at(p:vec2i)->vec3f{ let s=vec2i(textureDimensions(guide)); let q=clamp(p,vec2i(0),s-1); let f=film[u32(q.y*s.x+q.x)]; return clamp((f.rgb/max(f.a,1.)+.004)/(un(textureLoad(guide,q,0).rgb)+.004),vec3f(0.),vec3f(12.)); }
@compute @workgroup_size(8,8) fn first(@builtin(global_invocation_id) g:vec3u){ let p=vec2i(g.xy); var c=at(p); var top=vec3f(0.); var sum=vec3f(0.); for(var y=-1;y<=1;y++){for(var x=-1;x<=1;x++){ if(x!=0||y!=0){let k=at(p+vec2i(x,y)); sum+=k; top=max(top,k);} }}
  c=mix(c,min(c,mix(top,sum/8.*2.2,.6)),K.y); let l=un(textureLoad(guide,p,0).rgb); textureStore(out,p,vec4f(c,log(dot(l,vec3f(.3,.5,.2))+.01))); }
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) g:vec3u){ let p=vec2i(g.xy); let s=vec2i(textureDimensions(src)); let c=textureLoad(src,p,0); var a=c.rgb; var w=1.; let st=i32(K.x); let lc=dot(c.rgb,vec3f(.33));
  for(var y=-2;y<=2;y++){for(var x=-2;x<=2;x++){ if(x==0&&y==0){continue;} let q=p+vec2i(x,y)*st; if(any(q<vec2i(0))||any(q>=s)){continue;} let k=textureLoad(src,q,0); let d=(dot(k.rgb,vec3f(.33))-lc)/(lc+.15); let e=k.a-c.a;
    let v=exp(-f32(x*x+y*y)*.32-d*d/(K.z*K.z)-abs(e)*2.6); a+=k.rgb*v; w+=v; }}
  textureStore(out,p,vec4f(a/w,c.a)); }
`;
