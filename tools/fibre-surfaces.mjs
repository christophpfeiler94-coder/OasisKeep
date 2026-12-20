// Tileable relief fields for the herd, tack and soldiers. UVs follow
// the growth of the hair or the lay of the rope on each profile.
const pi=Math.PI,sin=Math.sin,cos=Math.cos,abs=Math.abs;
const tau=2*pi,sat=x=>Math.min(1,Math.max(0,x)),fract=x=>x-Math.floor(x);
const tent=x=>Math.sqrt(Math.max(0,1-x*x));
const smooth=x=>sat(x)**2*(3-2*sat(x));
function noise(x,y,n,salt=0){
  const u=x*n,v=y*n;
  const f=(i,j)=>{
    let a=((Math.floor(u)+i+n*3)%n)*1234861+((Math.floor(v)+j+n*3)%n)*81511273+salt;
    a=Math.imul(a^(a>>>13),0x2127599b);a=Math.imul(a^(a>>>16),0x7feb352d);
    return ((a^(a>>>16))>>>0)/4294967296-.5;
  };
  const t=smooth(fract(u)),s=smooth(fract(v));
  return (f(0,0)*(1-t)+f(1,0)*t)*(1-s)+(f(0,1)*(1-t)+f(1,1)*t)*s;
}
// Lay actual strokes on a torus, with tapered tips. Most hairs within
// one tuft bend the same way, but the shorter undercoat breaks up ridges.
function pelt(n,rand){
  const shade=new Float32Array(n*n),depth=new Float32Array(n*n);
  for(let i=0;i<27000;i++){
    const u=rand(),v=rand(),dx=noise(u,v,5)*.51+(rand()-.5)*.22;
    const curve=noise(u,v,8)*.26+(rand()-.5)*.1;
    const len=(.045+.125*rand())*n,r=1.1+rand()*1.23;
    const tint=.49+.47*(rand()-.5)+noise(u,v,7)*.34;
    for(let k=0;k<len;k++){
      const t=k/len;
      const x=u*n+dx*k+sin(pi*t)*len*curve*.4,y=(Math.floor(v*n)+k)%n;
      const w=r*Math.sqrt(1-t);
      for(let j=Math.ceil(x-w);j<=x+w;j++){
        const s=(j+n)%n+y*n,H=tent((j-x)/w),b=H*.93;
        shade[s]+=b*(tint+.13*t-.18*(1-H)-shade[s]);
        depth[s]+=b*(H*.25-.08*t-depth[s]);
      }
    }
  }
  return (u,v,grain)=>{
    const i=Math.floor(v*n)*n+Math.floor(u*n);
    return [shade[i]+grain*.064,depth[i],.77+grain*.11-depth[i]*.32];
  };
}
// One staggered row of small overlapping coverts with a central rachis.
function feather(u,v,grain){
  u+=.012*noise(u,v,8);
  v+=.023*noise(u,v,9);
  const row=Math.floor(v*4);
  let t=fract(v*4),x=abs(fract(u*6+row*.5)-.5)*2;
  const radius=x=>1-Math.sqrt(Math.max(0,1-x*x));
  let t2=t+.39*radius(x);
  if(t2>1){x=1-x;t--;t2=t+.39*radius(x);}
  const rachis=tent(x*20);
  const barbs=.058*sin(tau*(16*t+6*x-3*x*x+.79*noise(u,v,11)));
  const shadow=smooth(t2*4.6),tip=smooth((1-t2)*19);
  const h=(.42+.18*(1-x*x)+rachis*.19+barbs)*tip;
  return [.33+shadow*.17+barbs+.13*rachis+.1*tip-.13*x+.068*grain,h,.69+.13*grain-.23*rachis];
}
function link(u,v,grain){
  let h=0,highlight=0;
  // Rings run alternately under and over the adjacent row. Evaluate the
  // two nearest links above and below, never the entire sheet of mail.
  for(let j=-1;j<=1;j++){
    const row=Math.floor(v*16)+j,dir=row%2?1:-1;
    const x=fract(u*9+.5*row)-.5,y=(v*16-row-.5)*9/16;
    const X=x+y*.27*dir,Y=y-x*.16*dir;
    const rim=tent((Math.hypot(X/.409,Y/.454)-1)*6.26);
    if(!rim)continue;
    const z=.38+.39*rim+.37*x;
    if(z>h){h=z;highlight=rim;}
  }
  return [.116+.51*h+.215*highlight+grain*.122,h,.61-.23*highlight+.19*grain];
}
function lames(u,v,grain){
  const row=Math.floor(v*4);
  const x=fract(8*u+.5*row)-.5,y=fract(4*v);
  const edge=(.48-abs(x))-.093*Math.exp(-y*31);
  const bevel=smooth(edge*18)*smooth(y*24);
  const boss=tent(Math.hypot(x/.16,(y-.36)/.12));
  const lace=tent((abs(x)-.27)*22)*smooth((y-.673)*31);
  const hole=tent(Math.hypot((abs(x)-.27)/.076,(y-.715)/.057));
  const h=(.32+.36*y+.2*boss-.32*hole-.16*x*x)*bevel+lace*.25;
  return [.19+bevel*(.303+.161*y)+.19*boss-.211*hole+.28*lace+.18*grain,h,.45+.13*grain+lace*.24];
}
// The four strands meet on a diagonal and wind completely around the rope.
function twist(u,v,grain){
  const r=fract(4*u-3*v)-.5;
  const strand=tent(r*2),fibres=sin(tau*(23*u-21*v+strand*.36));
  const h=.71*strand+.058*fibres+.061*grain;
  return [.165+.664*h+.16*grain,h,.87+.11*grain-.25*h];
}
function stone(u,v,grain){
  const a=noise(u,v,5),b=noise(u,v,19),c=noise(u,v,48),d=noise(u,v,128);
  const seam=abs(noise(u+.034*b,v+.034*b,6))-.017;
  const crack=1-smooth(seam*39);
  const edge=smooth((abs(a+b*.1)-.089)*25);
  const h=.26*a+.25*b+.27*c+.14*d+.06*grain-.13*crack+.055*edge;
  return [.509+h*1.17,h,.8-h*.4];
}
function pores(u,v,grain){
  const a=noise(u,v,175),b=noise(u,v,26);
  const pore=smooth((-a-.263)*8),h=.053*grain-.103*pore+.023*b;
  return [.51+.083*b+h,h,.526-.127*b+.06*grain+.063*pore];
}
function dirt(u,v,grain){
  const a=noise(u,v,6),b=noise(u,v,23),d=noise(u,v,156);
  const c=noise(u+.021*b+.008*d,v+.019*b-.006*d,76)+.23*noise(u,v,93);
  const pebbles=tent((1-smooth((c+.17*b-.146)*3.54))*1.27);
  const h=.21*a+.074*b+.075*c+.104*d+.18*pebbles+.108*grain;
  return [.475+h+.157*grain,h,.86-.134*pebbles+.125*grain];
}
export function makeRelief(n,rand){
  return {fur:pelt(n,rand),feather,mail:link,lamellar:lames,rope:twist,rock:stone,skin:pores,dirt};
}
