// The sprites of the effects, painted in code: 8 x 5 cells. Each cell stores thickness (alpha), which way
// its surface faces (red, green) and how deep inside or how hot a spot is (blue), so render-vfx.js can light them like the rest
// of the world: bright on the sun's side, dark at night, orange over a fire.
export const CELL=128, COLS=8, ROWS=5;
export const FRAME={smoke:0,dust:8,ring:12,glow:13,chip:14,splinter:16,spark:18,glint:19,flame:20,scorch:24,crater:25,wave:26,
  drop:27,crown:28,ripple:29,leaf:30,grains:31,
  glancing:32,jet:33,spray:34,foam:35,cinder:36,seal:37,shard:38,sprayDust:39};

const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
const step=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const TAU=Math.PI*2;
function noise(seed){                                   // smooth value noise on a 64 x 64 lattice
  const L=new Float32Array(4096);let h=seed*7919+17|0;
  for(let i=0;i<4096;i++){h=Math.imul(h^h>>>15,0x2c1b3c6d)+0x9e3779b9|0;const v=Math.imul(h^h>>>13,0x297a2d39);L[i]=((v^v>>>16)>>>0)/4294967296;}
  const at=(x,y)=>{
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
    const p=(j&63)*64,q=(j+1&63)*64,l=i&63,r=i+1&63;
    return (L[p+l]*(1-a)+L[p+r]*a)*(1-b)+(L[q+l]*(1-a)+L[q+r]*a)*b;
  };
  return {at,fbm(x,y,n=4){let s=0,k=.5,t=0;for(let o=0;o<n;o++){s+=k*at(x+o*17.3,y+o*9.1);t+=k;k*=.52;x*=2.03;y*=2.03;}return s/t;},L};
}
// Each painter gets x, y in -1..1 (y up) and returns through `o`: a thickness, h height for the normal, b the blue channel.
function smoke(n,k,wisp){
  // round billows on round billows: big lobes, small ones on their skin, all of it thinning out towards the edge
  const lobes=[];
  for(let i=0;i<22;i++){
    const big=i<6,a=big?i/6*TAU+n.L[i+k*31]*1.1:n.L[i+k*31]*TAU,r=big?(i?.24+.2*n.L[i+200+k*31]:.04):.2+.42*n.L[i+200+k*31];
    lobes.push([r*Math.cos(a),r*Math.sin(a)*.94,big?.36+.14*n.L[i+400+k*31]:.13+.15*n.L[i+400+k*31]]);
  }
  return (x,y,o)=>{
    const q=wisp?.42:.2,wx=x+q*(n.fbm(x*2.6+5,y*2.6+k*7,4)-.5),wy=y+q*(n.fbm(x*2.6+31,y*2.6+k*7,4)-.5);
    let d=0,h=0;
    for(const [lx,ly,r] of lobes){const t=1-((wx-lx)**2+(wy-ly)**2)/(r*r);if(t>0){d+=t*(r>.3?.5:.16);h=Math.max(h,Math.sqrt(t)*r);}}
    const f=n.fbm(wx*4+k*11,wy*4+3,4),edge=1-step(.42,.99,Math.hypot(x,y)),t=clamp(d*(.62+.76*f))*edge;
    o.a=(wisp?.82:1)*(1-Math.exp(-t*t*(wisp?3:3.1)))*step(.99,.72,Math.hypot(x,y));
    if(wisp)o.a*=clamp(.2+(n.fbm(wx*2.2+40,wy*3.4+k*3,4)-.3)*2.4);
    o.h=h*1.15+f*.09;o.b=clamp(.34+h*1.05+(f-.5)*.4);
  };
}
function chip(n,k){                                     // a broken stone: flat facets
  const sides=5+k%2,pts=[];for(let i=0;i<sides;i++)pts.push([i/sides*TAU+n.L[i+k*7]*.6,.44+.3*n.L[i+k*7+20]]);
  return (x,y,o)=>{
    let d=9,face=0;for(let i=0;i<sides;i++){const [a,r]=pts[i],q=r-(x*Math.cos(a)+y*Math.sin(a));if(q<d){d=q;face=i;}}
    o.a=step(0,.05,d);const [a]=pts[face],bevel=d<.24?1:0;
    o.nx=bevel*Math.cos(a)*.7;o.ny=bevel*Math.sin(a)*.7;o.b=.62+.24*n.at(x*9+k*5,y*9);
  };
}
const splinter=(n,k)=>(x,y,o)=>{                        // a torn sliver of wood
  const w=(.13+.07*n.at(y*5+k*9,2))*(1-Math.abs(y)**3)-.05*Math.max(0,n.at(x*14+k,y*3)-.5),off=x-.1*Math.sin(y*2+k);
  o.a=step(0,.035,w-Math.abs(off))*(Math.abs(y)<.86?1:0);o.nx=clamp(off/.16,-1)*.8;o.ny=0;o.b=.5+.45*n.at(x*26,y*2.2+k*4);
};
function flame(n,k){                                    // a tongue: wide and hot below, licking off to points above
  return (x,y,o)=>{
    const v=(y+1)/2,sway=(n.fbm(v*2.4+k*13,k*3.7,3)-.5)*.9*v,w=.52*Math.sqrt(clamp(v*7))*Math.pow(clamp(1-v),.72);
    const q=(x-sway+(n.at(x*3+k,y*3.4+k*5)-.5)*.3*v)/Math.max(.02,w),f=n.fbm(x*4+k*9,y*2.6-k*5,4);
    const t=clamp((1-q*q)*(1.25-.5*v)+(f-.5)*1.5*(.25+v))*step(1,.9,Math.abs(x))*step(-1,-.86,y);
    o.a=step(.12,.7,t);o.b=clamp(t*1.25-.42*v);o.h=0;
  };
}
const ring=(n,r0,w,rough)=>(x,y,o)=>{
  const r=Math.hypot(x,y),a=Math.atan2(y,x),c=Math.cos(a)*2.6,s=Math.sin(a)*2.6,f=n.fbm(c+9,s+9,4),g=n.fbm(x*5+3,y*5+8,4);
  const d=(r-r0-(f-.5)*rough*.34)/(w*(r<r0?1.5:1));
  o.a=Math.exp(-d*d)*(rough?clamp(.25+(g-.32)*2.1*rough):1)*step(1,.93,r);o.h=o.a*.5+g*.2*rough;o.b=.5+.4*g;
};
function specks(n,k,count,size,streak){                 // many small grains; streak: thrown outwards
  const list=[];for(let i=0;i<count;i++){const a=n.L[i*3+k]*TAU,r=Math.sqrt(n.L[i*3+k+1])*.86;list.push([r*Math.cos(a),r*Math.sin(a),size*(.4+n.L[i*3+k+2]),a]);}
  return (x,y,o)=>{
    let a=0;for(const [px,py,s,q] of list){const dx=x-px,dy=y-py;if(Math.abs(dx)>.24||Math.abs(dy)>.24)continue;
      const u=(dx*Math.cos(q)+dy*Math.sin(q))/(1+streak),v=-dx*Math.sin(q)+dy*Math.cos(q),d=1-(u*u+v*v)/(s*s);if(d>a)a=d;}
    o.a=step(0,.6,a);o.h=a*.4;o.b=.7;
  };
}
// A sheet of droplets or grit seen end-on. Individual fingers of spray
// taper from a bright broken crest. Positive y follows the velocity.
function spray(n,seed,wet){
  return (x,y,o)=>{
    const v=(y+1)*.5, width=wet?.37+.56*v:.14+.46*v, side=x/width;
    const jets=n.at(side*8+seed,v*3), grain=n.at(x*47+seed,y*34);
    if(wet){
      // Narrow streams split as they rise. Cut holes into the thin top
      // edge, leaving a dense skirt where the sheet meets the surface.
      const fold=n.at(side*4+seed,v*1.9),rim=.61+.34*fold;
      const sheet=step(1,.41,Math.abs(side))*step(.02,.23,v)*step(rim+.03,rim-.19,v);
      o.a=sheet*clamp((jets+grain*.66+.5-v*.92)*1.62);
      o.h=sheet*(.25+.46*fold+.19*grain);o.b=.47+.31*grain+.22*v;
      return;
    }
    const body=step(1,.12,Math.abs(side))*step(0,.39,v)*step(.97,.53,v);
    o.a=body*clamp((jets+grain*.58-.51)*2.8);
    o.h=body*(.34+jets*.32);
    o.b=.26+.53*grain;
  };
}
// The eight-pointed tile pattern repeats around two interlaced squares.
// The wider trace keeps the ornament legible from the strategy camera.
function seal(x,y,o){
  const r=Math.hypot(x,y),a=Math.atan2(y,x);
  const diamond=(Math.abs(x)+Math.abs(y))*Math.SQRT1_2;
  const d=Math.min(Math.max(Math.abs(x),Math.abs(y)),diamond);
  const ink=(delta,w)=>1-step(w*.46,w,Math.abs(delta));
  const edge=ink(r-.89,.018)+ink(r-.82,.028)*(.55+.45*Math.cos(32*a));
  const star=ink(d-.54,.024)+.5*ink(d-.475,.013);
  const petal=ink(r-.35-.085*Math.cos(8*a),.02);
  o.a=clamp(edge+star+petal+.23*ink(r-.63,.24));
  o.b=.55+.45*o.a;
}
export function paintSprites(size=CELL){
  const data=new Uint8Array(size*COLS*size*ROWS*4),W=size*COLS,o={a:0,h:0,b:0,nx:0,ny:0},height=new Float32Array(size*size);
  const n=noise(5),put=(cell,f,bump=1.5)=>{
    const cx=cell%COLS*size,cy=(cell/COLS|0)*size;
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      o.a=o.h=o.nx=o.ny=0;o.b=.5;f((i+.5)/size*2-1,1-(j+.5)/size*2,o);
      const at=((cy+j)*W+cx+i)*4;height[j*size+i]=o.h;
      data[at]=Math.round((o.nx*.5+.5)*255);data[at+1]=Math.round((o.ny*.5+.5)*255);data[at+2]=Math.round(clamp(o.b)*255);
      data[at+3]=i&&j&&i<size-1&&j<size-1?Math.round(clamp(o.a)*255):0;
    }
    if(!bump)return;
    for(let j=1;j<size-1;j++)for(let i=1;i<size-1;i++){ // the way the surface leans, from the height
      const x=(i+.5)/size*2-1,y=1-(j+.5)/size*2,k=size*bump*.05,at=((cy+j)*W+cx+i)*4;
      const nx=(height[j*size+i-1]-height[j*size+i+1])*k+x*.62,ny=(height[(j+1)*size+i]-height[(j-1)*size+i])*k+y*.62;
      const l=Math.max(1,Math.hypot(nx,ny));data[at]=Math.round((nx/l*.5+.5)*255);data[at+1]=Math.round((ny/l*.5+.5)*255);
    }
  };
  for(let k=0;k<8;k++)put(FRAME.smoke+k,smoke(n,k,false));
  for(let k=0;k<4;k++)put(FRAME.dust+k,smoke(n,k+8,true));
  put(FRAME.ring,ring(n,.66,.2,1),.7);
  put(FRAME.glow,(x,y,o)=>{const r=Math.min(1,x*x+y*y);o.a=(1-r)**2.4;o.b=o.a;},0);
  put(FRAME.chip,chip(n,0),0);put(FRAME.chip+1,chip(n,1),0);
  put(FRAME.splinter,splinter(n,0),0);put(FRAME.splinter+1,splinter(n,1),0);
  put(FRAME.spark,(x,y,o)=>{const w=.2*(1-Math.abs(y)**1.5)*(.72+.28*step(-.6,.3,y));o.a=w>0?Math.exp(-((x/w)**2)*2.2)*step(1,.7,Math.abs(y)):0;o.b=o.a*step(-1.1,.4,y);},0);
  put(FRAME.glint,(x,y,o)=>{const r=Math.hypot(x,y),c=.012/(Math.abs(x*y)*7+.012+r*r*.05);o.a=clamp((c*.75+Math.exp(-r*r*46))*(1-step(.2,.96,r)));o.b=o.a;},0);
  for(let k=0;k<4;k++)put(FRAME.flame+k,flame(n,k),0);
  put(FRAME.scorch,(x,y,o)=>{const r=Math.hypot(x,y),f=n.fbm(x*2.6+4,y*2.6+4,5),g=n.fbm(x*7,y*7+9,3);o.a=clamp((1.02-r*1.12+(f-.5)*1.25)*1.35)*step(.99,.7,r)*(.72+.42*g);o.h=g*.2;o.b=.25+.5*g;});
  put(FRAME.crater,(x,y,o)=>{const r=Math.hypot(x,y),a=Math.atan2(y,x),rays=n.fbm(Math.cos(a)*5+20,Math.sin(a)*5+20,4),g=n.fbm(x*6+7,y*6,4);
    const pit=Math.exp(-((r/.3)**2)),rim=Math.exp(-(((r-.36-.1*(rays-.5))/.1)**2)),ej=step(.3,.45,r)*(1-step(.42+.5*rays,.62+.5*rays,r));
    o.a=clamp(pit*.9+rim*.65+ej*(g*.9-.12))*step(1,.86,r);o.h=rim*.9-pit*.6+g*.14;o.b=.3+.6*clamp(rim+ej*.5)+.1*g;},2.6);
  put(FRAME.wave,ring(n,.84,.07,0),1);
  put(FRAME.drop,(x,y,o)=>{const r=Math.hypot(x*1.5,y);o.a=step(.62,.4,r);o.h=Math.sqrt(Math.max(0,.4-r*r));o.b=.6+.4*step(.3,0,Math.hypot(x+.16,y-.2));});
  put(FRAME.crown,(x,y,o)=>{const v=(y+1)/2,u=Math.abs(x),f=n.at(x*7+3,1.5),g=n.fbm(x*6,y*4+4,4),h=.34+.55*f*(1-(u-.42)**2);o.a=clamp((g*1.7-.35))*step(h+.12,h-.2,v)*step(.98,.62,u*(1.35-.55*v))*step(-1,-.9,y);o.h=g*.4;o.b=.65+.35*g;});
  put(FRAME.ripple,(x,y,o)=>{const r=Math.hypot(x,y),q=n.fbm(x*3+2,y*3+2,3);o.a=(Math.exp(-(((r-.8)/.06)**2))+.6*Math.exp(-(((r-.56)/.05)**2))+.35*Math.exp(-(((r-.34)/.05)**2)))*clamp(q*2-.3)*step(1,.9,r);o.h=o.a*.4;o.b=.8;});
  put(FRAME.leaf,(x,y,o)=>{const w=.2*(1-y*y)*(1-.3*y),q=x-.22*(1-y*y);o.a=step(0,.06,w-Math.abs(q))*(Math.abs(y)<.9?1:0);o.nx=clamp(q*4,-1);o.b=Math.abs(q)<.02?.9:.6;},0);
  put(FRAME.grains,specks(n,7,64,.045,1.4));
  put(FRAME.glancing,(x,y,o)=>{
    const r=Math.hypot(x,y),u=Math.abs(x),v=Math.abs(y);
    const edge=Math.exp(-v*(19+70*u))+.58*Math.exp(-u*(28+86*v));
    o.a=clamp((edge+.62*Math.exp(-r*r*39))*step(.97,.16,r));
    o.b=step(.93,.04,r);
  },0);
  // Stretch these in flight. White-hot tip, thin tail and torn edges.
  put(FRAME.jet,(x,y,o)=>{
    const v=(y+1)*.5,w=.055+.19*v**3;
    o.a=Math.exp(-((x/w)**2))*step(0,.56,v)*step(.98,.82,v);
    o.b=.15+.85*step(.08,.84,v);
  },0);
  put(FRAME.spray,spray(n,11,true),.32);
  put(FRAME.foam,(x,y,o)=>{
    const r=Math.hypot(x,y),f=n.fbm(x*8+18,y*8,3),grain=n.at(x*38,y*38);
    const froth=step(.93,.37,r+(f-.5)*.49)*step(.11,.42,r)*step(1,.84,r);
    o.a=froth*clamp((f+grain*.39-.47)*3.2);o.h=froth*f*.23;o.b=.55+grain*.45;
  },.48);
  put(FRAME.cinder,(x,y,o)=>{
    const v=(y+1)*.5,f=n.fbm(x*6+31,y*5,3);
    const edge=1-Math.abs(x+.4*(f-.5))/.52;
    o.a=clamp((edge+f-.73)*2.5)*step(0,.52,v)*step(1,.81,v);
    o.b=clamp(v+f-.38);
  },0);
  put(FRAME.seal,seal,0);
  put(FRAME.shard,(x,y,o)=>{
    const edge=Math.min(.59-x+.16*y,x+.36+y*.43,.56-y-.31*x,y+.68-.42*x);
    o.a=step(0,.032,edge);o.h=edge*.48;o.b=.42+.42*step(.13,.01,edge)+.1*n.at(x*16,y*13);
  });
  put(FRAME.sprayDust,spray(n,37,false),.42);
  return {data,width:W,height:size*ROWS};
}
