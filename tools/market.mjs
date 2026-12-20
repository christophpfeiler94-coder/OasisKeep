import { Bench,finish,panel,crest,dark,pi,tau,rectangle,lerp } from './meshcraft.mjs';
import { chart } from './faience.mjs';

export const bronze=finish(0xae6b31,'steel',.12,.42,.66);
export const brass=finish(0xe3aa49,'steel',.098,.31,.68);
export const silver=finish(0xb9c2c1,'steel',.125,.34,.68);
const iron=finish(0x4a4540,'steel',.15,.42,.62);
export const honey=finish(0xc89155,'oak',.22,.62);
export const cedar=finish(0x85502b,'timber',.23,.72);
export const cord=finish(0xd5ab6e,'linen',.051,.72);
const leather=finish(0x794229,'leather',.105,.65);
const willow=finish(0xc9995c,'wicker',.19,.67),rim=finish(0xa67236,'reed',.162,.71);
const blue=finish(0x194978,'cotton',.06,.22),turq=finish(0x168f8e,'cotton',.062,.22);
const ochre=finish(0xd18450,'limestone',.16,.65);
const ivory=finish(0xf0d6aa,'cotton',.074,.44);
const scarlet=finish(0xb5452b,'brocade',.13,.46);
const plait=panel(chart.braid),leaves=panel(chart.vine);

function band(g,center,r,s,y,h,paint,repeat,n){
  const count=Math.max(1,Math.round(n/repeat));
  for(let i=0;i<repeat;i++){
    g.turn(center,[[r,y],[s,y+h]],count,paint,{
      angle:tau*i/repeat,range:tau/repeat,uv:(u,k)=>[u,k]
    });
  }
}
function handle(g,x,y,w,h,r,mat){
  const path=[];
  const n=g.count(12,8,4);
  for(let j=0;j<=n;j++){
    const t=j*pi/n;
    path.push([x+w*Math.sin(t)**.86,y+h*(1-Math.cos(t))*.5,0]);
  }
  g.tube(path,r,mat,g.count(8,6,4));
}
export function pot(g,type){
  const oil=type==='naphthapot',jar=type==='jar';
  const base=oil?scarlet:jar?ochre:ivory,trim=oil?brass:turq;
  const n=g.count(32,18,10);
  const form=g.mid?
    [[.044,0,trim],[.052,.008,trim],[.053,.019],[.066,.034],[.081,.067],[.084,.09],
      [.082,.133],[.075,.154],[.057,.175],[.038,.184],[.036,.203,trim],[.043,.21,trim],
      [.042,.221,trim],[.031,.221,dark(ochre,.68)],[.028,.187,dark(ochre,.49)],[0,.168]]:
    [[.049,0],[.083,.07,blue],[.081,.139],[.037,.19],[.04,.218,trim],[0,.218]];
  g.turn([0,0,0],form,n,base,{smooth:true,close:true});
  if(g.mid){
    if(oil){
      band(g,[0,0,0],.085,.0834,.088,.045,crest(panel(chart.banner)),6,n);
    }else{
      band(g,[0,0,0],.085,.0834,.088,.045,jar?leaves:plait,3,n);
    }
    for(const [h,r] of [[.084,.084],[.136,.0818],[.164,.067],[.054,.075]])g.ring([0,h,0],r,.0034,trim,n,4);
    if(g.fine){
      g.ring([0,.146,0],.0795,.0021,brass,n,5);
      g.ring([0,.072,0],.0823,.0021,brass,n,5);
      for(let j=0;j<20;j++){
        g.at([0,.16,0],j*tau/20,()=>{
          g.face([[.0718,0,.006],[.0718,0,-.006],[.0556,.0178,0]],j%2?blue:trim);
        });
      }
    }
  }
  if(!oil){
    for(const k of [0,pi])g.at([0,0,0],k,()=>handle(g,.03,.155,.069,.046,.0063,jar?ochre:blue));
  }else{
    g.post([0,.213,0],[0,.24,0],.038,leather,n,.031);
    g.ring([0,.223,0],.041,.006,cord,n,5);
    g.tube([[.017,.235,0],[.026,.255,0],[.043,.257,.01],[.056,.254,.024]],.006,cord,6);
    if(g.mid)for(let k=0;k<4;k++){
      g.at([0,0,0],pi*.5*k,()=>g.tube([[.042,.221,0],[.04,.191,0],[.06,.177,0],[.078,.155,0],[.086,.137,0],
        [.088,.082,0],[.078,.054,0],[.069,.033,0],[.041,.006,0]],.0033,cord,5));
    }
  }
}
export function wicker(g){
  const n=g.count(32,16,9);
  g.turn([0,0,0],[[.081,0],[.095,.019],[.119,.09,rim],[.109,.091],[.09,.022]],n,willow,
    {close:true,uv:(u,k)=>[u*willow.tile*3,[0,.019,.09,.101,.17][k]]});
  if(g.mid){
    g.ring([0,.089,0],.114,.008,rim,n,5);
    g.ring([0,.018,0],.091,.005,rim,n,4);
    for(const k of [0,pi])g.at([0,0,0],k,()=>{
      const path=Array.from({length:10},(_,i)=>[.111+.014*Math.sin(i*pi/9),.085+.035*Math.sin(i*pi/9),-.029+.058*i/9]);
      g.tube(path,.004,cord,5);
    });
  }
  if(g.fine){
    for(let i=0;i<19;i++)g.at([0,0,0],tau*i/19,()=>{
      g.post([.093,.017,0],[.118,.09,0],.0025,cord,5);
      g.tube([[.111,.082,0],[.106,.094,0],[.116,.098,.003],[.123,.091,.005],[.118,.08,.008]],.0024,cord,4);
    });
  }
}

function rug(g){
  const n=g.count(21,10,3),m=g.count(11,5,2);
  const point=(u,v)=>[(u-.5)*.696,.008+.005*Math.cos(4*pi*u+v)+.0023*Math.sin(v*18-14*u)+.011*(u**11+(1-u)**10),(.5-v)*.45];
  const carpet=panel(chart.rug,.79,0);
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const a=i/n,b=j/m,c=(i+1)/n,d=(j+1)/m;
    const P=[point(a,b),point(c,b),point(c,d),point(a,d)];
    g.face(P,carpet,rectangle(c-a,d-b,a,b));
    if(g.mid)g.face(P,scarlet,null,true);
  }
  if(g.mid)for(const e of [0,1]){
    const count=g.fine?54:15;
    for(let i=0;i<count;i++){
      const A=point(e,(i+.5)/count);
      const B=[A[0]+(e*2-1)*(.012+.009*g.rand()),A[1]*.45,A[2]+(g.rand()-.5)*.01];
      g.post(A,B,.0021,cord,4,.0013);
    }
  }
}
export function crate(g,open=false){
  const wood=dark(cedar,1.22),b=g.fine?.0017:0;
  if(!g.mid){
    g.block([0,.062,0],[.22,.124,.144],wood);
    for(const y of [.018,.111])g.block([0,y,0],[.224,.02,.15],honey);
    return;
  }
  for(const z of [-1,1])for(const x of [-1,1])g.block([x*.095,.066,z*.059],[.019,.13,.021],cedar,b);
  for(let k=0;k<3;k++){
    const y=k*.045+.021;
    for(const side of [-1,1]){
      g.block([0,y,.072*side],[.22,.04,.011],dark(honey,.87+g.rand()*.23),b);
      g.block([.108*side,y,0],[.011,.04,.144],dark(wood,.91+g.rand()*.19),b);
      if(g.fine){
        for(const x of [-.094,.094])g.post([x,y,.077*side],[x,y,.079*side],.0035,iron,6);
      }
    }
  }
  for(let j=0;j<4;j++)for(const y of open?[.006]:[.006,.131]){
    g.block([0,y,(j-1.5)*.034],[.207,.01,.033],dark(honey,.81+g.rand()*.24),b);
  }
  if(!open)for(const side of [-1,1]){
    g.beam([-.098,.012,.08*side],[.098,.12,.08*side],.018,.009,cedar,b);
  }
}
function sack(g,flour=false){
  const cloth=finish(flour?0xefe3c5:0xb89968,'linen',.185,.84);
  const dye=flour?blue:scarlet,n=g.count(48,22,10);
  const rows=[[.052,0],[.068,.011],[.073,.022],[.08,.055],[.081,.084],[.075,.128],
    [.07,.148],[.057,.17],[.036,.19],[.023,.197],[.019,.209],[.027,.22],
    [.033,.23],[.026,.231,dark(cloth,.72)],[.016,.218,dark(cloth,.56)],[0,.216]];
  const warp=([x,y,z],a)=>{
    const ripples=1+(.02+.14*(y/.23)**4)*Math.sin(7*a+.8*Math.cos(9*y))+.019*Math.sin(a*4-12*y);
    return [x*ripples+.009*Math.sin(16*y),y+(y/.23)**4*.005*Math.cos(7*a),z*ripples*.89];
  };
  g.turn([0,0,0],rows,n,cloth,{warp,smooth:true,close:true});
  g.ring([-.001,.202,0],.021,.006,cord,n,5);
  if(g.mid){
    g.ring([-.001,.211,0],.022,.0038,cedar,n,5);
    for(const side of [-1,1]){
      g.tube([[.018,.205,0],[.033,.197,.012*side],[.055,.177,.024*side],
        [.066,.154,.034*side],[.06,.135,.043*side]],.0026,cord,6);
      if(g.fine){
        const angle=side>0?0:pi;
        g.tube(rows.slice(0,10).map(([r,h])=>warp([(r+.0009)*side,h,0],angle)),.00145,cord,5);
      }
    }
    g.ball([.022,.206,0],[.006,.006,.007],cord,7,5);
    for(const r of [0,pi])g.at([.009,.095,0],r,()=>{
      const p=(x,y)=>[x,y,.075-2*x*x-.092*y];
      const A=p(0,-.036),B=p(.027,0),C=p(0,.032),D=p(-.027,0);
      g.patch(A,B,C,D,dye);
      if(g.fine){
        for(const [i,j] of [[A,B],[B,C],[C,D],[D,A]])g.post(i,j,.0015,cord,4);
        for(let i=0;i<7;i++){
          const a=tau*i/7;
          g.post([0,0,.076],[.015*Math.cos(a),.018*Math.sin(a),.076-.0017*Math.sin(a)],.0016,cord,5);
        }
      }
    });
  }
}
function lamp(g){
  const n=g.count(24,12,8),screen=panel(chart.screen,.47,.21);
  g.turn([0,0,0],[[.057,0],[.066,.012],[.056,.028],[.049,.135],[.064,.14],[.052,.158],[.012,.186],[.008,.199]],n,bronze,{close:true});
  if(g.mid){
    for(let i=0;i<8;i++){
      g.at([0,0,0],i*pi/4,()=>{
        g.patch([-.026,.024,.059],[.026,.024,.059],[.026,.137,.059],[-.026,.137,.059],screen,rectangle(1,1));
        g.post([-.024,.019,.06],[-.024,.151,.06],.004,brass,g.fine?7:4);
      });
    }
    for(const y of [.017,.142])g.ring([0,y,0],.063,.005,brass,n,5);
    g.transform([0,.207,0],[pi/2,0,0],1,()=>g.ring([0,0,0],.017,.003,brass,13,5));
  }
}

function leaf(g,pos,size,a,tint){
  g.at(pos,a,()=>{
    const [w,h,l]=size;
    const A=[0,0,0],B=[w,h*.33,-l*.47],C=[0,h,-l],D=[-w,h*.42,-l*.43];
    const E=[0,h*.53+.004,-l*.5];
    for(const s of [false,true]){
      for(const face of [[A,B,E],[E,B,C],[E,C,D],[A,E,D]]){
        g.face(face,face.includes(B)?tint:dark(tint,.81),null,s);
      }
    }
    if(g.fine)g.tube([A,E,C],.00047,dark(tint,1.42),3);
  });
}
function basket(g,fruit){
  wicker(g);
  const produce=fruit?finish(0x9f4621,'leather',.085,.46):finish(0x63903a,'cotton',.098,.58);
  const n=g.count(21,12,8),h=g.mid?.112:.142;
  g.turn([0,0,0],[[.099,.071],[.103,.091],[.071,h-.008],[0,h]],n,dark(produce,g.mid?.55:.78),{smooth:true});
  if(g.mid){
    // Fill the rim first. Upper layers are scattered on a smaller footprint.
    const count=fruit?g.count(39,21):g.count(123,44);
    const rim=fruit?14:28;
    for(let i=0;i<count;i++){
      const outside=i<rim,a=outside?tau*i/rim:i*2.39996,r=outside?.091:.083*Math.sqrt((i-rim)/(count-rim));
      const x=Math.cos(a)*r,z=Math.sin(a)*r;
      const y=(fruit?.138:.125)-r*r*5.25+.009*g.rand();
      const M=dark(produce,.71+.54*g.rand());
      if(fruit)g.transform([x,y,z],[g.rand()-.5,-a,.17+g.rand()*.43],1,()=>{
        g.ball([0,0,0],[.0185,.016,.027],M,g.fine?8:6,g.fine?5:3);
        if(g.fine)g.post([0,0,.023],[0,0,.028],.005,cord,5,.003);
      });
      else leaf(g,[x,y,z],[.013,.003+.022*g.rand(),.033+.013*g.rand()],outside?-.24-a:tau*g.rand(),M);
    }
  }
}

function ingots(g,gold){
  const m=gold?finish(0xfac25c,'steel',.06,.29,.61):finish(0x939fa5,'steel',.06,.39,.56);
  for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){
    const z=(j-1+i*.5)*.064,y=.045*i;
    const mat=dark(m,.9+.14*g.rand());
    const profile=g.mid?[[0,.003],[.004,0],[.04,.007],[.045,.012]]:[[0,0],[.045,.009]];
    const layers=profile.map(([h,b])=>{
      const w=.11-b,d=.032-b,c=.003;
      return [[w-c,h,d],[-w+c,h,d],[-w,h,d-c],[-w,h,-d+c],
        [-w+c,h,-d],[w-c,h,-d],[w,h,-d+c],[w,h,d-c]];
    });
    g.at([(g.rand()-.5)*.014,y,z],(g.rand()-.5)*.024,()=>{
      g.face(layers[0],mat);
      g.face(layers.at(-1),mat,null,true);
      for(let t=1;t<layers.length;t++)for(let k=0;k<8;k++){
        const [A,B]=layers.slice(t-1,t+1),s=(k+1)%8;
        g.patch(A[k],A[s],B[s],B[k],t===1?dark(mat,.81):mat,null,true);
      }
      if(g.fine){
        const seal=dark(mat,.6);
        for(const x of [-.064,.064])g.at([x,.045,0],0,()=>{
          g.ring([0,0,0],.0145,.0017,seal,10,4);
          for(let k=0;k<3;k++)g.at([0,0,0],k*pi/3,()=>g.block([0,0,0],[.021,.0018,.003],seal));
        });
        g.post([0,.045,0],[0,.046,0],.013,seal,8);
        g.post([0,.046,0],[0,.047,0],.009,mat,4);
      }
    });
  }
}
function limestone(g){
  const stone=finish(0xc9a374,'limestone',.24);
  for(let j=0;j<3;j++)for(const r of [-1,1]){
    g.at([0,.026+j*.05,0],j===1?pi/2:0,()=>{
      g.block([0,0,r*.058],[.238,.051,.115],dark(stone,.9+g.rand()*.172),g.fine?.0046:0);
    });
  }
}
function firewood(g){
  const log=finish(0x875738,'palm',.213),end=finish(0xe4b579,'endgrain',1);
  const n=g.count(14,8,6);
  for(let j=0;j<3;j++)for(let i=0;i<3-j;i++){
    const z=(i-(2-j)*.5)*.073,y=j*.064+.038;
    g.post([-.152-g.rand()*.031,y,z],[.152+g.rand()*.023,y,z],.0378,dark(log,.74+.5*g.rand()),n,.035,end);
  }
  for(const x of [-.092,.092]){
    const path=!g.mid?[[.002,-.116],[.204,0],[.002,.116],[.002,-.116]]:[[.032,-.114],[.056,-.112],[.12,-.076],[.189,-.036],[.204,-.02],
      [.207,0],[.202,.021],[.19,.035],[.112,.08],[.058,.11],[.037,.114],
      [.019,.111],[.007,.102],[.001,.088],[.001,-.088],[.009,-.099],[.032,-.114]];
    g.tube(path.map(([y,z])=>[x,y,z]),.0056,cord,g.count(6,5,4));
    if(g.mid)g.ball([x,.206,0],[.01,.007,.008],honey,7,5);
  }
}
function sheaf(g){
  const straw=finish(0xe2ad50,'reed',.225),n=g.count(19,11,7);
  g.transform([-.15,.077,0],[0,0,-pi/2],[1,1,1.24],()=>{
    const profile=[[.073,0],[.082,.041],[.064,.08],[.071,.14],[.065,.228],[.079,.282],[.077,.3]];
    g.turn([0,0,0],profile,n,straw,{close:true,uv:(u,k)=>[u*.45,profile[k][1]],warp:([x,y,z],a)=>
      [x,y+.004*Math.sin(13*a),z]});
    for(const y of [.08,.228])g.ring([0,y,0],.064,.008,leather,n,5);
    if(g.mid){
      const count=g.count(49,16);
      for(let k=0;k<count;k++){
        const a=k*tau/count,h=.298+.028*g.rand();
        const p=(r,u)=>[Math.cos(a)*r,u,Math.sin(a)*r];
        const m=dark(straw,.77+g.rand()*.35);
        g.tube([p(.074,-.005*g.rand()),p(.084,.041),p(.064,.08),p(.073,.14),
          p(.064,.228),p(.079+.005*g.rand(),h)],.0024,m,4);
        if(g.fine)g.post(p(.079,h-.009),p(.081+.01*g.rand(),h+.022*g.rand()),.0033,m,5,.0018);
      }
      for(let k=0;k<g.count(63,21);k++){
        const a=k*2.39996,r=.078*Math.sqrt(k/g.count(63,21)),x=r*Math.cos(a),z=r*Math.sin(a);
        const m=dark(straw,.76+g.rand()*.4);
        g.post([x,.296,z],[x*1.03,.306+.029*g.rand(),z*1.03],.0068,m,5,.0035);
        if(g.fine)g.post([x*.91,.003,z*.91],[x*.92,-.017*g.rand(),z*.92],.0042,m,5);
      }
    }
  });
}
function weaponCrate(g){
  crate(g,true);
  for(const x of [-.066,0,.066]){
    g.transform([x*.74,.013,0],[.06,-.2+x*5,-x*1.66],1,()=>{
      g.block([0,.057,0],[.029,.11,.015],leather);
      g.block([0,.113,0],[.03,.009,.019],bronze);
      const blade=[[.013,.115,0],[0,.115,-.0048],[-.013,.115,0],[0,.115,.0048]];
      for(let k=0;k<4;k++){
        const a=blade[k],b=blade[(k+1)%4],top=p=>[p[0]*1.15,.197,p[2]];
        g.patch(a,b,top(b),top(a),k%2?dark(silver,.73):silver);
      }
      g.block([0,.197,0],[.064,.012,.017],brass,g.fine?.002:0);
      g.post([0,.194,0],[0,.249,0],.008,leather,8);
      g.ball([0,.25,0],[.011,.012,.011],brass,7,5);
      if(g.mid)for(let i=0;i<5;i++)g.ring([0,.209+i*.008,0],.008,.0016,cord,8,4);
    });
  }
}
function shafts(g,bows){
  const n=g.count(13,9,5);
  for(let j=0;j<3;j++){
    if(bows){
      const h=.012+.024*j;
      const path=Array.from({length:n+1},(_,i)=>{
        const x=i/n*2-1;
        return [x*.17,h,-.052+.123*x*x-.018*Math.cos(x*7)];
      });
      g.tube(path,.009,dark(cedar,.85+.25*g.rand()),6);
      if(g.mid)g.post(path[0],path[n],.0011,cord,4);
      for(const i of [1,n-1])g.ball(path[i],[.009,.011,.01],brass,6,4);
    }else{
      const h=j===1?.036:.013,z=(j-1)*.025;
      g.post([-.213,h,z],[.155,h,z],.0078,cedar,6);
      g.post([.15,h,z],[.17,h,z],.009,brass,6);
      g.post([.167,h,z],[.185,h,z],.008,silver,4,.016);
      g.post([.185,h,z],[.232,h,z],.016,silver,4,0);
    }
  }
  for(const x of [-.071,.071]){
    if(bows)g.block([x,.036,-.018],[.023,.073,.03],leather,.002);
    else g.block([x,.022,0],[.018,.042,.076],leather,.002);
  }
}
export function tray(g,bread=true){
  const w=bread?.136:.124,d=bread?.086:.082;
  g.block([0,.009,0],[2*w,.018,2*d],cedar,g.fine?.002:0);
  for(const k of [-1,1]){
    g.block([0,.024,d*k],[2*w,.029,.009],honey);
    g.block([w*k,.024,0],[.009,.029,2*d],honey);
  }
}
export function loaves(g){
  // Raised rim, pressed centre and chekich stamp of an obi non.
  const flour=finish(0xf0bd78,'limestone',.089,.78);
  const gold=finish(0xdb8836,'adobe',.09,.6);
  const toast=finish(0x9b4917,'adobe',.09,.68);
  const rows=[[.052,0,flour],[.06,.004,flour],[.063,.014,flour],[.061,.022,gold],
    [.056,.029,gold],[.047,.031,gold],[.038,.029,gold],[.031,.02,toast],[.029,.015,flour],[.022,.013,gold],[.019,.015,gold]];
  for(let i=0;i<3;i++){
    const n=g.count(36,16,9);
    g.transform([i===2?.007:(i-.5)*.127,.018+(i===2?.029:0),i===2?.014:-.008],
      [i===2?.07:0,i*1.1,0],[1,1,1.08],()=>{
      g.turn([0,0,0],rows,n,gold,{smooth:true,close:true,warp:([x,y,z],a,k)=>
        [x,y+(k>=2&&k<8?.0019*Math.cos(a*12)+.0007*Math.sin(a*7):0),z]});
      if(g.mid){
        g.ring([0,.015,0],.014,.0014,toast,n,4);
        for(let k=0;k<8;k++)g.at([0,.015,0],k*pi/4,()=>g.post([.003,0,0],[.011,0,0],.0011,toast,4));
      }
      if(g.fine)for(let k=0;k<43;k++){
        g.at([0,.031,0],k*2.39996,()=>{
          const x=.04+g.rand()*.013,h=.0306+.0018*Math.cos(k*2.39996*12);
          g.post([x,h-.031,0],[x+.0018,h-.0306,.001],.0011,k%7?flour:toast,4,.00076);
        });
      }
    });
  }
}
function fish(g){
  tray(g,false);
  const back=finish(0x41616b,'leather',.08,.32,.16),scales=finish(0xa6bab8,'wicker',.055,.29,.43);
  const fin=finish(0xb76739,'linen',.072,.45);
  for(let i=-1;i<=1;i++)g.at([0,.042,i*.047],i===0?pi:0,()=>{
    const n=g.count(14,9,6);
    const profile=[[.002,-.109],[.011,-.1],[.018,-.083],[.023,-.067],[.026,-.036],
      [.025,-.009],[.021,.02],[.013,.051],[.007,.071],[.008,.078]];
    g.transform([0,0,0],[0,0,-pi/2],[.86,1,.84],()=>{
      const start=g.col.length;
      g.turn([0,0,0],profile,n,scales,{smooth:true,close:true});
      // Blend dark back to a pearl belly using the turned section's tilt.
      for(let j=start;j<g.col.length;j+=3){
        const y=g.pos[j+1]-.042;
        const tint=lerp(back.c,[232,227,202],Math.min(1,Math.max(0,.41-y*27)));
        for(let c=0;c<3;c++)g.col[j+c]=tint[c];
      }
    });
    const tail=[[.069,-.002,0],[.113,-.019,0],[.1,.003,0],[.115,.021,0]];
    const crest=[[-.043,.021,0],[-.016,.031,0],[.006,.019,0]];
    for(const s of [false,true]){
      g.face(tail.slice(0,3),fin,null,s);g.face([tail[0],tail[2],tail[3]],fin,null,s);
      g.face(crest,back,null,s);
    }
    if(g.mid)for(const side of [-1,1]){
      g.ball([-.085,.004,side*.014],[.0047,.0047,.003],goldEye,7,5);
      g.ball([-.085,.004,side*.016],[.003,.003,.0019],iron,6,4);
      const wing=[[-.057,.001,side*.016],[-.019,-.009,side*.025],[-.042,-.011,side*.017]];
      g.face(wing,fin,null,side>0);
      if(g.fine)g.tube([[-.074,.009,.014*side],[-.066,.001,.019*side],[-.07,-.009,.016*side]],.001,back,4);
    }
  });
}
const goldEye=finish(0xecc362,'cotton',.04,.21);
function cheese(g){
  const rind=finish(0xdb9d39,'leather',.153,.64),cream=finish(0xffdf8a,'limestone',.115,.63);
  const n=g.count(33,19,10),t=.887*tau;
  for(const k of [0,1]){
    const profile=[[0,0,rind],[.094,0,rind],[.103,.008,rind],[.103,.062,rind],[.097,.071,rind],[0,.071]];
    const range=k?tau-t:t;
    g.at(k?[.022,.006,.008]:[0,0,0],k?t:0,()=>{
      g.turn([0,0,0],profile,k?Math.max(3,Math.round(n/6)):n,rind,{range});
      for(const angle of [0,range]){
        const face=(r,y)=>[Math.cos(angle)*r,y,-Math.sin(angle)*r];
        g.patch(face(0,0),face(.1,0),face(.1,.07),face(0,.07),cream,null,angle>0);
      }
    });
  }
  if(g.mid){
    g.ring([0,.071,0],.049,.0024,dark(rind,.7),20,4,t);
    g.post([0,.071,0],[0,.072,0],.03,cream,8);
  }
}

const home=[0,0,0];
export const props={
  bzpot:g=>g.transform(home,null,1.105,()=>pot(g,'pot')),
  naphthapot:g=>g.transform(home,null,1.54,()=>pot(g,'naphthapot')),
  bzcrate:g=>g.transform(home,null,[1.48,1.2,1.45],()=>crate(g,true)),
  bzsack:g=>g.transform(home,null,[1,1.35,.86],()=>sack(g)),
  bzlamp:lamp,bzbasket:g=>g.transform(home,null,[1,.74,1],()=>wicker(g)),bzrug:rug
};
export const cargo={
  crate:g=>crate(g),bread:g=>{tray(g);loaves(g);},fish,cheese,
  tea:g=>basket(g,false),dates:g=>basket(g,true),
  flour:g=>sack(g,true),sack:g=>sack(g),jar:g=>pot(g,'jar'),
  wood:firewood,stone:limestone,iron:g=>ingots(g,false),gold:g=>ingots(g,true),
  swords:g=>g.transform(home,null,[1,.83,1],()=>weaponCrate(g)),spears:g=>shafts(g,false),bows:g=>shafts(g,true),wheat:sheaf
};
export function goods(level){
  const models={};
  for(const [name,fn] of Object.entries({...props,...cargo})){
    const g=new Bench(level,141);
    fn(g);
    models[name+level]=g;
  }
  return models;
}
