// The gear that learned upgrades put into the soldiers' hands (src/outfits.js): composite bows, winged spearheads, watered blades.
// Hand space as in forge.mjs: grip at the origin, +Y along limbs, shaft or blade, +Z away from the archer.
// Surfaces of finish 25 are the working steel. How it is polished, blued or watered depends on the smith's level and is set in the game.
import { finish,dark,crest,tau,pi } from './meshcraft.mjs';
const O=[0,0,0],both=[-1,1],{sin,cos,min,max,abs,hypot}=Math;
export const WATERED=25,EMBER=26;
const keen=finish(0xe6e5e1,WATERED,.16,.2,.9),plate=finish(0xb4b8ba,WATERED,.16,.27,.88),spine=finish(0x7d8184,WATERED,.16,.34,.85);
const iron=finish(0x4a4a4d,'steel',.1,.46,.78),bright=finish(0xb9bcbd,'steel',.1,.3,.86);
// the metal of the Observatory's instruments (instrument-kit.mjs)
const gold=finish(0xf1bd62,'steel',.13,.285,.81),pale=finish(0xffdc87,'steel',.13,.23,.76),bronze=finish(0xc47a35,'steel',.13,.34,.79);
const birch=finish(0xc98435,'timber',.21,.5),bark=finish(0x7c431b,'timber',.21,.62),maple=finish(0xd9ae6c,'timber',.2,.52);
const horn=finish(0x1d1916,'leather',.3,.24),sinew=finish(0xb48a55,'rope',.05,.74),hide=finish(0x6b2f17,'leather',.095,.58),hidedark=finish(0x4a2010,'leather',.095,.6);
const bone=finish(0xf3e4c0,'limestone',.2,.34),bonedark=finish(0xc9ae7c,'limestone',.2,.42);
const teal=finish(0x0f5a66,'faience',.2,.2,.05),deep=finish(0x0a3d48,'faience',.2,.22,.05),silk=finish(0x8e1730,'brocade',.05,.5),silkdark=finish(0x64101f,'brocade',.05,.55);
const cornel=finish(0x74492c,'timber',.3,.5),ebony=finish(0x2a1a12,'oak',.143,.4),ash=finish(0xc08d50,'timber',.32,.6);
const court=crest(finish(0x133e6c,'brocade',.101,.6));
const mix=(a,b,t)=>a+(b-a)*t,step=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const lathe=(g,profile,n=10,m=iron,o={})=>g.turn(O,profile,n,m,{close:true,smooth:true,...o});

// A smooth line through points [y,z], and its direction.
function spline(points,n){
  const at=i=>points[max(0,min(points.length-1,i))],out=[];
  for(let k=0;k<=n;k++){
    const u=k/n*(points.length-1),i=min(points.length-2,u|0),t=u-i,[a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)];
    out.push(a.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)));
  }
  return out;
}
// The grain of folded steel runs in waves.
const warp=([u,v],a,[x,y])=>a?[u+a*(sin(y*95+x*40)+.5*sin(y*211-x*90)),v+a*sin(x*120+y*60)]:[u,v];
// A skin over a grid of points, smooth within one material and with an edge where two meet. point(i,j) → [x,y,z]; paint(i,j) → material of a cell.
function skin(g,rows,cols,point,paint,flip=false){
  const P=Array.from({length:rows+1},(_,i)=>Array.from({length:cols+1},(_,j)=>point(i,j))),cache=new Map();
  const round=hypot(...P[0][0].map((v,k)=>v-P[0][cols][k]))<1e-7||hypot(...P[rows>>1][0].map((v,k)=>v-P[rows>>1][cols][k]))<1e-7;
  // Turn the skin the right way out by itself: away from its own axis, or for one face of a flat piece to the side it lies on.
  {let sum=0;const mid=[0,1,2].map(k=>P.flat().reduce((a,p)=>a+p[k],0)/P.flat().length);
    for(let i=0;i<rows;i++){const c=round?[0,1,2].map(k=>P[i].slice(0,cols).reduce((a,p)=>a+p[k],0)/cols):[mid[0],mid[1],0];
      for(let j=0;j<cols;j++){const a=P[i][j],u=P[i+1][j].map((v,k)=>v-a[k]),w=P[i][j+1].map((v,k)=>v-a[k]);
        const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],o=a.map((v,k)=>round?v-c[k]:k===2?v:0);sum+=n[0]*o[0]+n[1]*o[1]+n[2]*o[2];}}
    if(abs(sum)>1e-12&&(sum<0)!==flip){if(process.env.DEBUG)console.log('turned',rows,cols,round);flip=sum<0;}}
  const len=P.map(row=>{let s=0;return row.map((p,j)=>s+=j?hypot(...p.map((v,k)=>v-row[j-1][k])):0);});
  const run=P[0].map((_,j)=>{let s=0;return P.map((row,i)=>s+=i?hypot(...row[j].map((v,k)=>v-P[i-1][j][k])):0);});
  const vert=(i,j,m)=>{
    let own=cache.get(m);if(!own)cache.set(m,own=new Map());
    const key=i*1000+j;if(own.has(key))return own.get(key);
    const a=P[max(0,i-1)][j],b=P[min(rows,i+1)][j],c=P[i][j?j-1:round?cols-1:0],d=P[i][j<cols?j+1:round?1:cols];
    const u=b.map((v,k)=>v-a[k]),w=d.map((v,k)=>v-c[k]);
    let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=hypot(...n)||1;n=n.map(v=>v/l*(flip?-1:1));
    const t=Array.isArray(m.tile)?m.tile:[m.tile,m.tile],id=g.vertex(P[i][j],n,warp(m.long?[run[j][i]/t[0],len[i][j]/t[1]]:[len[i][j]/t[0],run[j][i]/t[1]],m.wave,P[i][j]),m,m.light??1);
    own.set(key,id);return id;
  };
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const m=paint(i,j);if(!m)continue;
    const a=vert(i,j,m),b=vert(i+1,j,m),c=vert(i+1,j+1,m),d=vert(i,j+1,m);
    g.index.push(...(flip?[a,c,b,a,d,c]:[a,b,c,a,c,d]));
  }
}

// ---------- bows ----------
// One limb after the other: horn on the belly, a line of maple at the side, sinew under bark or lacquer on the back.
function bow(g,o){
  const N=o.rows,S=16,line=spline(o.line,N),long=o.line.at(-1)[0];
  for(const s of both){
    const C=line.map(([y,z])=>[y*s,z]),T=C.map((_,i)=>{const a=C[max(0,i-1)],b=C[min(N,i+1)],l=hypot(b[0]-a[0],b[1]-a[1]);return [(b[0]-a[0])/l*s,(b[1]-a[1])/l*s];});
    const out=(i,j,k=1)=>{ // out of the limb: the back is j = S/4, the belly 3S/4
      const y=abs(C[i][0]),[w,d]=o.size(y),a=tau*j/S,c=cos(a),q=sin(a),f=(x,e)=>Math.sign(x)*abs(x)**e;
      const x=f(c,.72)*w*k,h=f(q,.72)*d*k,n=[-T[i][1],T[i][0]];
      return [x,C[i][0]+n[0]*h,C[i][1]+n[1]*h];
    };
    const wide=j=>{const a=tau*(j+.5)/S;return sin(a)>.42?'back':sin(a)<-.42?'belly':'side';};
    skin(g,N,S,(i,j)=>out(i,j%S),(i,j)=>o.paint(abs(C[i][0]+C[i+1][0])/2,wide(j),i,j),s<0);
    // the end of the tip
    const e=C[N],w=o.size(long);g.ball([0,e[0],e[1]],[w[0]*.98,w[0]*.9,w[1]*.98],o.tip,9,5);
    for(const [y0,y1,m,turns,k] of o.wraps){ // bindings, wound turn by turn
      const at=y=>{let i=1;while(i<N&&line[i][0]<y)i++;const t=(y-line[i-1][0])/(line[i][0]-line[i-1][0]);return i-1+min(1,max(0,t));},R=turns*3;
      skin(g,R,S,(r,j)=>{const u=at(mix(y0,y1,r/R)),i=min(N-1,u|0),t=u-i,a=out(i,j%S),b=out(i+1,j%S),c=[0,...C[i].map((v,q)=>mix(v,C[i+1][q],t))],h=k*(r%3===1?1.05:1);return a.map((v,q)=>{const p=mix(v,b[q],t);return c[q]+(p-c[q])*h+(q!==1?Math.sign(p-c[q])*.0007:0);});},()=>m,s<0);
    }
    o.more?.(g,s,(y,x,h)=>{ // a point on the back of the limb: y along, x across (−1..1), h above it
      let i=1;while(i<N&&line[i][0]<y)i++;const t=(y-line[i-1][0])/(line[i][0]-line[i-1][0]),c=[mix(C[i-1][0],C[i][0],t),mix(C[i-1][1],C[i][1],t)],n=[-T[i][1],T[i][0]],[w,d]=o.size(y);
      const lift=d*(1-abs(x)**2.78)**.36+h;return [x*w,c[0]+n[0]*lift,c[1]+n[1]*lift];
    });
  }
}
const limb=(grip,w,d,knee,tip)=>y=>{
  const a=step(grip*.75,grip*1.7,y),b=step(knee*.62,knee,y),c=step(knee,tip,y);
  return [mix(mix(.0112,w,a),mix(.0072,.0056,c),b),mix(mix(.0138,d,a),mix(.0092,.0064,c),b)];
};
// Composite Bows I: the bowyer's honest work. Birch bark over sinew, black horn, bone tips, a leather grip.
function bow1(g){
  bow(g,{rows:52,line:[[0,0],[.045,.002],[.09,.007],[.135,.006],[.175,-.008],[.21,-.031],[.243,-.055],[.272,-.069],[.3,-.066],[.334,-.046]],
    size:limb(.045,.0158,.0084,.272,.334),tip:bone,
    paint:(y,side,i)=>y<.047?(i%4===3?hidedark:hide):y>.262?(side==='belly'?bonedark:bone):side==='belly'?horn:side==='side'?maple:(i*7%11)<2?bark:birch,
    wraps:[[.040,.056,sinew,5,1.06],[.238,.274,sinew,10,1.08]]});
}
// Composite Bows II: a bow for the king's own archers. Longer, deeper in the curve, lacquered teal under gold scrolls.
function bow2(g){
  bow(g,{rows:58,line:[[0,0],[.045,.005],[.092,.016],[.14,.02],[.187,.007],[.23,-.022],[.268,-.054],[.3,-.074],[.332,-.071],[.36,-.052],[.386,-.024]],
    size:limb(.045,.0172,.0088,.3,.386),tip:bone,
    paint:(y,side)=>y<.036?gold:y>.292?(side==='belly'?bonedark:bone):side==='belly'?horn:side==='side'?gold:teal,
    wraps:[[.034,.05,silk,5,1.1],[.272,.306,silk,9,1.1],[.352,.364,gold,2,1.12]],
    more(g,s,on){
      // one vine to each limb, a leaf in every bend, and a medallion in the middle of the back
      const vine=[],y0=.06,y1=.262;
      for(let k=0;k<=54;k++){const t=k/54;vine.push(on(mix(y0,y1,t),sin(t*pi*7)*.56,.0004));}
      g.tube(vine,.00125,pale,4);
      for(let k=0;k<7;k++){
        const t=(k+.5)/7,x=sin(t*pi*7),y=mix(y0,y1,t);
        for(const d of [-1,1])g.tube([on(y,x*.5,.0004),on(y+d*.0055,x*.12,.0007),on(y+d*.0065,-x*.3,.0004)],[.0012,.0021,.0005],gold,4);
      }
      for(const [y,r] of [[.112,.0068],[.206,.0056]]){const c=on(y,0,0);g.ball(c,[r,r*1.5,.0022],gold,12,5);g.ball(on(y,0,.0018),[r*.45,r*.7,.0012],silk,8,4);}
      // engraving on the grip
      for(let k=0;k<4;k++){const y=.005+k*.008;for(const x of both)g.tube([[x*.004,y*s,.0138],[x*.0098,(y+.004)*s,.0085],[x*.0112,(y+.008)*s,0]],.0008,bronze,4);}
    }});
}

// The limbs of a crossbow, sized by the man (his height is 1): they come out of the binding on the tiller, which stays.
const stout=(w,d,knee,tip)=>y=>{const b=step(knee*.55,knee,y),c=step(knee,tip,y);return [mix(mix(w,w*.88,y/knee),mix(.0078,.0058,c),b),mix(mix(d,d*.8,y/knee),mix(.0078,.0054,c),b)];};
function prod1(g){
  bow(g,{rows:46,line:[[.012,0],[.045,0],[.08,-.005],[.115,-.017],[.15,-.036],[.178,-.05],[.202,-.051],[.226,-.037]],
    size:stout(.0152,.0088,.178,.226),tip:bone,
    paint:(y,side,i)=>y>.176?(side==='belly'?bonedark:bone):side==='belly'?horn:side==='side'?maple:(i*7%11)<2?bark:birch,
    wraps:[[.026,.046,sinew,6,1.09],[.158,.186,sinew,9,1.09]]});
}
function prod2(g){
  bow(g,{rows:50,line:[[.012,0],[.045,.002],[.082,0],[.12,-.013],[.156,-.034],[.186,-.053],[.212,-.056],[.236,-.044],[.254,-.022]],
    size:stout(.0168,.0094,.188,.254),tip:bone,
    paint:(y,side)=>y>.186?(side==='belly'?bonedark:bone):side==='belly'?horn:side==='side'?gold:teal,
    wraps:[[.026,.034,gold,2,1.14],[.034,.044,silk,4,1.1],[.17,.196,silk,8,1.1],[.226,.236,gold,2,1.14]],
    more(g,s,on){
      const vine=[],y0=.05,y1=.162;for(let k=0;k<=40;k++){const t=k/40;vine.push(on(mix(y0,y1,t),sin(t*pi*5)*.56,.0004));}
      g.tube(vine,.00115,pale,4);
      for(let k=0;k<5;k++){const t=(k+.5)/5,x=sin(t*pi*5),y=mix(y0,y1,t);
        for(const d of both)g.tube([on(y,x*.5,.0004),on(y+d*.005,x*.12,.0007),on(y+d*.006,-x*.3,.0004)],[.0011,.0019,.0005],gold,4);}
    }});
}
// Gold on the sides of the old tiller: nut at the origin, x to the side, y up, z ahead.
const TILLER=[[-.2,.0147],[-.1,.0132],[-.05,.0142],[-.03,.0148],[.03,.0148],[.06,.0118],[.1,.0097],[.14,.0107]];
const broad=z=>{let i=1;while(i<TILLER.length-1&&TILLER[i][0]<z)i++;const [a,b]=[TILLER[i-1],TILLER[i]];return mix(a[1],b[1],min(1,max(0,(z-a[0])/(b[0]-a[0]))));};
function tiller2(g){
  for(const s of both){
    for(const [a,b,k] of [[-.19,-.055,5],[.05,.135,4]]){
      const at=(t,y)=>{const z=mix(a,b,t);return [s*(broad(z)+.0006),y,z];},P=[];
      for(let i=0;i<=k*8;i++)P.push(at(i/(k*8),sin(i/8*pi)*.0062));
      g.tube(P,.0011,pale,4);
      for(let i=0;i<k;i++){const t=(i+.5)/k,c=at(t,-sin((i+.5)*pi)*.0042);g.ball(c,[.0009,.0026,.0038],i%2?gold:bone,8,4);}
      for(const t of [-.03,1.03])g.ball(at(t,0),[.0012,.0042,.0042],gold,8,4);
    }
  }
}

// ---------- blades ----------
// A flat blade with a ridge, ground edges and its own outline: rows of [y, half width, half thickness, centre x].
function flat(g,rows,mats=[keen,plate,spine]){
  const cut=[-1,-.74,-.2,0,.2,.74,1],hi=[0,.5,.86,1,.86,.5,0];
  for(const s of both)skin(g,rows.length-1,6,(i,j)=>{const [y,w,d,x=0]=rows[i];return [x+cut[j]*w,y,s*(hi[j]*d+.00015)];},(i,j)=>mats[min(j,5-j)],s>0);
}
// A wing or lug: a curved horn between two outlines, thick in the middle.
function wing(g,side,low,high,d,m=plate){
  const n=low.length-1;
  for(const s of both)skin(g,n,4,(i,j)=>{const t=j/4,h=[0,.8,1,.8,0][j]*mix(d,.0008,i/n);return [side*mix(low[i][0],high[i][0],t),mix(low[i][1],high[i][1],t),s*(h+.0001)];},(i,j)=>j===0||j===3?keen:m,(s>0)===(side>0));
}
const curl=(pts,n=9)=>spline(pts,n);
// Spearheads. The socket's foot is at y = 0, where the shaft ends.
const leaf=(y0,y1,w,d,waist=.34,shoulder=.24)=>{
  const out=[];for(let k=0;k<=20;k++){const t=k/20,e=t<shoulder?mix(waist,1,step(0,shoulder,t)):(1-((t-shoulder)/(1-shoulder))**1.55);out.push([mix(y0,y1,t),max(.0004,w*e),mix(d,.0009,t**1.4)]);}return out;
};
function damask(g,y0,y1,r,n){ // gold scrolls laid into a socket
  for(let a=0;a<n;a++){const path=[];for(let k=0;k<=22;k++){const t=k/22,b=tau*a/n+.55*sin(t*tau*1.5);path.push([cos(b)*r(t),mix(y0,y1,t),sin(b)*r(t)]);}g.tube(path,.0009,pale,4);}
}
function spear0(g){ // no wings yet: the plain head, for a shaft that is new before its iron is
  lathe(g,[[.0126,-.03],[.0131,-.026],[.0108,.01],[.0082,.032],[.006,.045]],12,iron);flat(g,leaf(.03,.166,.0195,.006));
}
function cap(g){lathe(g,[[.0002,-.036],[.007,-.032],[.0118,-.012],[.0122,.012],[.0112,.016]],12,iron);}
function spear1(g){
  lathe(g,[[.0128,-.034],[.0131,-.03],[.0112,.014],[.0086,.036],[.006,.05]],12,iron);
  g.ring([0,-.03,0],.0128,.0016,bright,14,5);
  flat(g,leaf(.034,.182,.0215,.0062));
  for(const s of both)wing(g,s,curl([[.004,.012],[.018,.013],[.029,.02],[.034,.031]]),curl([[.004,.03],[.016,.027],[.026,.029],[.0342,.0325]]),.0044,iron);
}
function spear2(g){
  lathe(g,[[.0138,-.05],[.0142,-.045],[.0122,-.012],[.0116,-.004]],12,iron);
  g.ring([0,-.045,0],.0138,.0018,gold,16,5);
  g.ball([0,.004,0],[.0168,.0126,.0168],gold,14,8);for(const y of [-.007,.015])g.ring([0,y,0],.0118,.0022,bronze,14,5);
  lathe(g,[[.0112,.015],[.0098,.03],[.007,.058]],12,iron);
  flat(g,leaf(.044,.22,.0275,.007,.36,.27));
  for(const s of both)wing(g,s,curl([[.004,.018],[.022,.019],[.039,.028],[.047,.05]]),curl([[.004,.047],[.019,.042],[.031,.042],[.0472,.0515]]),.0052);
}
function spear3(g){
  lathe(g,[[.0152,-.072],[.0158,-.066],[.0136,-.02],[.013,-.008]],14,iron);
  damask(g,-.061,-.014,t=>mix(.0157,.0138,t),4);
  for(const [y,r] of [[-.067,.0152],[-.008,.0132],[.001,.0132]])g.ring([0,y,0],r,.0021,gold,16,5);
  lathe(g,[[.0128,-.004],[.0108,.02],[.0078,.07]],12,iron);
  flat(g,leaf(.06,.274,.0325,.0078,.3,.26));
  for(const s of both){
    const low=[[.004,.008],[.026,.006],[.05,.018],[.0625,.056]],high=[[.004,.05],[.022,.044],[.039,.04],[.0628,.058]];
    wing(g,s,curl(low,12),curl(high,12),.0062,iron);
    // gold along the rim of the crescents and up into the blade
    for(const d of both){
      g.tube(curl([[.007,.03],[.024,.026],[.043,.031],[.0575,.052]],12).map(([x,y],i)=>[s*x,y,d*mix(.0062,.0022,i/12)]),[...Array(12).fill(.0013),.0004],pale,4);
      g.tube(curl([[.004,.058],[.012,.075],[.017,.1],[.007,.132]],10).map(([x,y],i)=>[s*x,y,d*mix(.0066,.0068,i/10)*(1-.35*x/.02)]),[.0013,.0013,.0013,.0013,.0013,.0012,.0011,.001,.0009,.0007,.0004],pale,4);
      g.ball([s*.0245,.027,d*.0056],[.0042,.0042,.0016],gold,8,4);
    }
  }
}
// The golden counterweight of an Immortal: a pomegranate over the foot of the shaft, its middle at y = 0.
function apple(g){
  lathe(g,[[.0118,-.034],[.0145,-.029],[.0118,-.024],[.014,-.021],[.0225,-.013],[.0262,0],[.0225,.014],[.0135,.023],[.0118,.026],[.0152,.032],[.0118,.038]],16,gold);
  for(let i=0;i<8;i++){const a=tau*i/8;g.tube([[cos(a)*.0145,-.021,sin(a)*.0145],[cos(a)*.0228,-.0125,sin(a)*.0228],[cos(a)*.0264,.001,sin(a)*.0264],[cos(a)*.0222,.0145,sin(a)*.0222],[cos(a)*.014,.0225,sin(a)*.014]],.0012,pale,4);}
  lathe(g,[[.0002,-.044],[.0072,-.042],[.0112,-.036],[.0112,-.03]],12,gold);
}
function hoop(g){lathe(g,[[.0112,-.0125],[.0132,-.01],[.0128,-.004],[.0142,0],[.0128,.004],[.0132,.01],[.0112,.0125]],14,gold);}
// The shaft of cornel wood, made to measure in the game: it reaches from y = 0 to y = 1 and only its length is stretched.
function shaft(g){lathe(g,[[.0106,0],[.0114,.12],[.0114,.6],[.0102,1]],12,{...cornel,tile:[.3,.3]});}
function bands(g){for(const [y,m] of [[-.012,gold],[0,court],[.012,gold]])g.turn([0,y,0],[[.0112,-.0055],[.0131,-.004],[.0131,.004],[.0112,.0055]],12,m,{smooth:true});}
function buttspike(g){ // its collar takes the shaft at y = 0, the point is down
  lathe(g,[[.0002,-.118],[.0052,-.088],[.0085,-.05],[.0092,-.032],[.0128,-.028],[.0142,-.02],[.0128,-.012],[.0116,-.008],[.0126,.03],[.0112,.034]],12,bright);
  for(const y of [-.02,.024])g.ring([0,y,0],.0128,.0021,gold,14,5);
}

// Shamshirs: rows bend back along a circle; hilt, langets and a pistol grip whose cap turns towards the edge.
function sabre(g,o){
  const n=30,L=o.length,back=t=>-o.curve*t*t*(1+.35*t),rows=[];
  for(let k=0;k<=n;k++){const t=k/n,w=o.width*(1-.2*t+.12*Math.exp(-(((t-.74)/.13)**2)))*(t>.86?Math.sqrt(max(0,1-((t-.86)/.14)**1.7)):1);rows.push([back(t),.058+t*(L-.058),max(.0003,w),mix(.0043,.0016,t)]);}
  const cols=[-1,-.66,-.6,-.2,-.14,.3,1],hi=[.8,1,.42,.42,1,.9,.03];
  for(const s of both)skin(g,n,6,(i,j)=>{const [x,y,w,d]=rows[i],f=i>n*.72?1:hi[j];const tilt=2*o.curve*(i/n)/(L-.058);return [x+cols[j]*w,y+cols[j]*w*tilt,s*(j===2||j===3?f:hi[j])*d];},(i,j)=>j===5?keen:j===2?o.groove:j===1||j===3?spine:plate,s>0);
  skin(g,n,1,(i,j)=>{const [x,y,w,d]=rows[i];return [x-w,y-w*2*o.curve*(i/n)/(L-.058),(j?-1:1)*.8*d];},()=>spine,true);
  // the grip, oval, its cap leaning forward
  const G=spline([[.047,0],[.02,.001],[-.01,0],[-.034,-.001],[-.05,.006],[-.058,.017]],22);
  skin(g,22,12,(i,j)=>{const [y,x]=G[i],a=tau*j/12,w=mix(.0108,.0128,step(8,18,i))*(i>19?Math.sqrt(max(.02,1-((i-19)/3)**2)):1),q=i/22>.7?(i/22-.7)/.3:0;return [x+cos(a)*w*(1-.35*q),y-cos(a)*w*.9*q,sin(a)*.0092*(i>19?Math.sqrt(max(.02,1-((i-19)/3)**2)):1)];},()=>o.grip);
  for(const y of [.02,-.018])for(const s of both)g.ball([0,y,s*.0092],[.0026,.0026,.0014],o.trim,8,4);
  g.ring([.013,-.055,0],.0042,.0014,o.trim,10,5);
  // quillons with buds, a cross with langets over blade and grip
  for(const s of both){
    g.tube([[0,.053,0],[s*.02,.0535,0],[s*.043,.0545,0],[s*.056,.0555,0]],[.0072,.0058,.0044,.004],o.trim,8);
    g.ball([s*.06,.056,0],[.0066,.0056,.0056],o.trim,9,6);g.ball([s*.0675,.0563,0],[.0032,.003,.003],o.trim,7,4);
    for(const d of both){const p=[[-.012,.053],[-.005,.066],[0,.086],[.005,.066],[.012,.053],[.005,.044],[0,.028],[-.005,.044]];for(let k=0;k<8;k++){const a=p[k],b=p[(k+1)%8];g.face([[0,.054,d*.0128],[...a,d*(abs(a[0])>.01?.008:.0098)],[...b,d*(abs(b[0])>.01?.008:.0098)]],o.trim,null,d>0);}}
  }
  o.more?.(g,t=>{const i=min(n,Math.round(t*n));return rows[i];});
}
const inlay=(g,at,t0,t1,k,m)=>{for(const s of both){
  const path=[];for(let i=0;i<=26;i++){const t=mix(t0,t1,i/26),[x,y,w,d]=at(t);path.push([x+w*(.12+.34*sin(i/26*pi*k)),y,s*(d*.98)]);}
  g.tube(path,[...Array(26).fill(.0011),.0004],m,4);
  for(let q=0;q<k;q++){const [x,y,w,d]=at(mix(t0,t1,(q+.5)/k));g.ball([x+w*.12,y,s*d],[.0024,.0042,.001],m,7,4);}
}};
const sabre1=g=>sabre(g,{length:.556,curve:.075,width:.0205,groove:dark(spine,.82),grip:ebony,trim:bright});
const sabre2=g=>sabre(g,{length:.566,curve:.088,width:.0218,groove:finish(0x1d4a86,'steel',.16,.24,.84),grip:bone,trim:gold,more:(g,at)=>inlay(g,at,.03,.2,2,pale)});
const sabre3=g=>sabre(g,{length:.576,curve:.1,width:.0238,groove:finish(0x3a3230,'steel',.16,.3,.84),grip:ebony,trim:gold,more(g,at){
  inlay(g,at,.03,.42,5,pale);
  g.ball([.012,-.057,0],[.0105,.0072,.0096],gold,10,6);g.ball([0,.054,.0132],[.0042,.0042,.0026],silk,8,5);g.ball([0,.054,-.0132],[.0042,.0042,.0026],silk,8,5);
  // a tassel of crimson silk at the cap
  g.tube([[.013,-.06,0],[.02,-.075,.002],[.018,-.09,.001]],.0016,silk,5);g.ball([.018,-.094,.001],[.0042,.005,.0042],gold,8,5);
  g.tube([[.018,-.097,.001],[.0185,-.112,.001],[.019,-.131,0]],[.0038,.0062,.0048],silk,8);
}});

// ---------- the halberd's head, over its own haft: the socket runs from y = 0 to .1, the blade looks along +X ----------
const folded=m=>({...m,tile:[.07,.13],wave:.09}),axeEdge=folded(keen),axePlate=folded(plate),axeSpine=folded(spine);
function axe(g,o){
  lathe(g,[[.014,-.012],[.0155,-.006],[.0162,.0],[.0158,.098],[.017,.106],[.0128,.112]],12,iron);
  for(const y of [-.004,.104])g.ring([0,y,0],.0158,.0024,o.trim,16,5);
  const n=28,R=o.reach,h=o.height; // web, body and a long hollow-ground edge with horns
  for(const s of both)skin(g,n,6,(i,j)=>{const t=i/n*2-1,u=[0,.2,.44,.68,.86,.95,1][j],e=mix(.028,h*(t>0?.86:1),u**1.7),x=mix(.008,R*(1-.13*t*t),u)-(t<0?.012*t*t*u*u*-1:0);return [x,.05+t*e*(1-.0*u)-(t<0?.012*u*t*t:0),s*[.0125,.0085,.0056,.0046,.0032,.0018,.0001][j]];},(i,j)=>j>4?axeEdge:j<2?iron:j===4?axePlate:axeSpine,s>0);
  for(const s of both){ // close the web above and below
    skin(g,6,1,(j,k)=>{const u=[0,.2,.44,.68,.86,.95,1][j],e=mix(.028,h*(s>0?.86:1),u**1.7),x=mix(.008,R*.87,u)+(s<0?.012*u*u:0),d=[.0125,.0085,.0056,.0046,.0032,.0018,.0001][j];return [x,.05+s*e-(s<0?.012*u:0),(k?-1:1)*d];},()=>spine,s<0);
  }
  // the pick behind it
  const P=curl([[-.008,.052],[-.04,.056],[-.075,.047],[-.1,.024]],10);
  skin(g,10,8,(i,j)=>{const a=tau*j/8,r=mix(.0135,.0006,(i/10)**.9);return [P[i][0],P[i][1]+cos(a)*r,sin(a)*r*.7];},()=>plate);
  for(const s of both){g.ball([0,.05,s*.0158],[.0066,.0066,.0032],o.trim,10,5);
    if(o.scroll){g.tube(curl([[.02,.05],[.042,.066],[.062,.088],[.084,.098]],14).map(([x,y],i)=>[x,y,s*mix(.0092,.0044,i/14)]),.0012,pale,4);g.tube(curl([[.02,.05],[.042,.034],[.062,.012],[.084,-.002]],14).map(([x,y],i)=>[x,y,s*mix(.0092,.0044,i/14)]),.0012,pale,4);
      g.tube(Array.from({length:19},(_,i)=>{const a=tau*i/18;return [.062+cos(a)*.0105,.05+sin(a)*.0105,s*.0058];}),.0011,pale,4);}}
}
const axe1=g=>axe(g,{trim:bright,reach:.134,height:.084}),axe2=g=>axe(g,{trim:gold,reach:.142,height:.094}),axe3=g=>axe(g,{trim:gold,reach:.15,height:.106,scroll:true});

// ---------- arrows: the nock at the origin, the head ahead of y = .5 ----------
function arrow(g,o){
  const bolt=o.bolt,up=bolt?-.33:0,fat=bolt?1.22:1; // a bolt: short and stout, two vanes, the same heads
  lathe(g,[[.0064*fat,0],[.0066*fat,.004],[.0062*fat,.013]],8,horn);
  lathe(g,[[.0054*fat,.012],[.0056*fat,.2+up*.4],[.0052*fat,.505+up]],8,{...o.wood,tile:[.2,.3]});
  for(const [a,b] of [[.015,.026],bolt?[.082,.09]:[.119,.128],[.484+up,.503+up]])g.turn(O,[[.0055*fat,a],[.0066*fat,a+.001],[.0066*fat,b-.001],[.0055*fat,b]],8,o.tie,{smooth:true});
  for(let i=0;i<(bolt?2:3);i++)g.at(O,bolt?pi*i:tau*i/3,()=>{ // vanes, barred across
    const n=7,top=t=>.005+.0205*Math.sqrt(max(0,1-((t-.16)/.86)**2));
    for(const s of both)skin(g,n,2,(k,j)=>{const t=k/n;return [mix(.0052,top(t),j/2),.026+t*(bolt?.058:.095)-(j/2)*.012,s*.0003];},k=>o.vanes[k%o.vanes.length],s<0);
  });
  g.at([0,up,0],0,()=>head(g,o));
}
function head(g,o){
  if(o.head==='bodkin'){
    lathe(g,[[.0066,.5],[.0062,.518],[.0046,.527]],8,iron);
    const B=[[.522,.0042],[.536,.0078],[.553,.0064],[.603,.0002]];
    skin(g,3,4,(i,j)=>{const a=tau*j/4;return [cos(a)*B[i][1],B[i][0],sin(a)*B[i][1]];},(i,j)=>j%2?plate:keen,true);
  }else if(o.head==='barbed'){
    lathe(g,[[.0068,.5],[.0066,.52],[.005,.54]],8,iron);
    for(const s of both)for(const d of both){const p=[[0,.532,.005],[s*.0225,.512,.0003],[s*.0135,.556,.0012],[0,.604,.0002],[s*.009,.533,.0032]].map(([x,y,z])=>[x,y,z*d]);
      g.face([p[0],p[4],p[2]],plate,null,s*d<0);g.face([p[4],p[1],p[2]],keen,null,s*d<0);g.face([p[0],p[2],p[3]],plate,null,s*d<0);}
  }else{ // three blades, gold at the root
    lathe(g,[[.007,.498],[.0072,.503],[.006,.521],[.0045,.6]],9,iron);
    for(const y of [.503,.519])g.ring([0,y,0],.0066,.0014,gold,10,4);
    for(let i=0;i<3;i++)g.at(O,tau*i/3+.3,()=>{for(const s of both){const f=(p,m)=>g.face(p.map(([x,y,z])=>[x,y,z*s]),m,null,s<0);
      f([[.003,.52,.0014],[.0165,.533,.0008],[.0145,.548,.0006],[.003,.548,.0012]],gold);f([[.003,.548,.0012],[.0145,.548,.0006],[.0008,.612,.0002]],plate);f([[.0165,.533,.0008],[.0185,.536,.0001],[.0008,.614,0],[.0145,.548,.0006]],keen);}});
  }
}
const barred=[finish(0xb9a684,'cotton',.05,.82),finish(0x57412e,'cotton',.05,.82)],swan=[finish(0xe9e4d6,'cotton',.05,.8),finish(0xe9e4d6,'cotton',.05,.8),finish(0x23262b,'cotton',.05,.8)],royal=[finish(0x9c1a30,'cotton',.05,.72),finish(0x9c1a30,'cotton',.05,.72),finish(0xe2ad4c,'cotton',.05,.6)];
const arrow1=g=>arrow(g,{head:'bodkin',wood:ash,tie:sinew,vanes:barred});
const arrow2=g=>arrow(g,{head:'barbed',wood:cornel,tie:sinew,vanes:swan});
const arrow3=g=>arrow(g,{head:'three',wood:finish(0x2f2620,'timber',.3,.36),tie:silk,vanes:royal});
const bolt1=g=>arrow(g,{bolt:true,head:'bodkin',wood:ash,tie:sinew,vanes:barred}),bolt2=g=>arrow(g,{bolt:true,head:'barbed',wood:cornel,tie:sinew,vanes:swan});
const bolt3=g=>arrow(g,{bolt:true,head:'three',wood:finish(0x2f2620,'timber',.3,.36),tie:silk,vanes:royal});
const EMBERS=[finish(0xff8a2a,EMBER,.05,.8),finish(0xd8380c,EMBER,.05,.8)];
function tow(g){ // pitch-soaked tow behind the head
  const n=24;skin(g,n,9,(i,j)=>{const t=i/n,a=tau*(j%9)/9+t*2,r=.006+.0125*sin(pi*min(1,t*1.02))**.7*(1+.14*sin(i*2.1+j*2.3));return [cos(a)*r,.432+t*.066,sin(a)*r];},(i,j)=>i<5||i>18?sinew:(i*5+j*3)%7<3?(i*3+j)%4?EMBERS[1]:EMBERS[0]:finish(0x17100c,'rope',.05,.8),true);
}
export const arsenal={bow1,bow2,prod1,prod2,tiller2,bolt1,bolt2,bolt3,apple,hoop,spear0,cap,spear1,spear2,spear3,shaft,bands,buttspike,sabre1,sabre2,sabre3,axe1,axe2,axe3,arrow1,arrow2,arrow3,tow};
