// Timber siege train. Components are built in their own hinge space,
// avoiding baked vertex copies for successive wheel and beam angles.
import { finish,dark,pi,tau,rectangle,lerp,crest } from './meshcraft.mjs';
import { pushBars,pushGrip,winch } from '../src/siege-crew.js';
import { pot } from './market.mjs';
import { banner } from './iwan.mjs';
import { rigPlans,straps,drop,ramHinge,spoon,cup,axle,tip,weight,cord,
  landing,plank,hoist,wheelRadius as R } from '../src/engines.js';

const both=[-1,1],origin=[0,0,0];
const oak=finish(0xae7444,'oak',.399,.69),heart=finish(0x714021,'timber',.389,.82);
const pine=finish(0xc89359,'timber',.555,.8),end=finish(0x9a6a44,'endgrain',1,.76);
const iron=finish(0x534b43,'steel',.247,.49,.79),edges=finish(0x8c8174,'steel',.197,.34,.81);
const black=finish(0x302a25,'steel',.265,.58,.67),brass=finish(0xd29c47,'steel',.118,.37,.79);
const rope=finish(0xd5a663,'rope',.081,.78),lacing=finish(0xe3b778,'linen',.068,.73);
const hide=finish(0x984725,'leather',.396,.8),shag=finish(0x753719,'leather',.348,.78);
const blue=crest(finish(0x163955,'linen',.14,.79)),rock=finish(0x817566,'rock',.21,.88);
const zRot=[pi/2,0,0],xRot=[0,0,-pi/2];
const bevel=g=>g.fine?.0036:0;
const shaded=(g,m,span=.23)=>dark(m,1+(g.rand()-.5)*span);
const beam=(g,a,b,w,d,m=oak)=>g.beam(a,b,w,d,shaded(g,m),bevel(g));
const dowel=(g,a,b,r,m=oak)=>g.post(a,b,r,m,g.count(14,9,6));
function pin(g,p,d,r=.009,m=edges){
  const to=p.map((v,i)=>v+d[i]*r*.73);
  g.post(p,to,r,m,g.count(7,5,4),r*.81);
}
function cloth(g,x,y,z,w,h,side=1){
  g.at([x,y,z],side===1?0:pi,()=>{
    const at=(u,v)=>[w*(u-.5),h*(v-1),.006*Math.sin(10*u+v)*Math.sin(pi*u)*(1-v)+.003];
    const nx=g.count(9,4,1),ny=g.count(4,2,1);
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      const uv=rectangle(1/nx,1/ny,i/nx,j/ny),a=uv.map(t=>at(...t));
      g.face(a,banner,uv);g.face(a,banner,uv,true,.64);
    }
    dowel(g,[-w*.57,0,.005],[w*.57,0,.005],.009,heart);
    if(g.mid)for(const d of both)g.ball([d*w*.56,0,.005],[.013,.013,.013],brass,7,4);
  });
}
function wind(g,a,b,r,n=5){
  const size=Math.hypot(...a.map((x,i)=>b[i]-x));
  g.axis(a,b,()=>{
    if(!g.fine){g.post(origin,[0,size,0],r,rope,8);return;}
    // A continuous helical winding with free ends tucked into the wood.
    const path=[];
    for(let i=0;i<=n*12;i++){
      const t=i/(n*12),q=t*n*tau;
      path.push([r*Math.cos(q),size*t,-r*Math.sin(q)]);
    }
    g.tube(path,.55*size/n,rope,5);
  });
}
function wheel(g){
  const n=g.count(32,16,12);
  g.transform(origin,zRot,1,()=>{
    const section=(r,R,d,m)=>g.turn(origin,[[r,-d],[R,-d],[R,d],[r,d],[r,-d]],n,m);
    // Eight ash felloes with their joints showing, and a thin iron hoop shrunk on round them. The tread is rubbed bright.
    if(g.fine){
      for(let i=0;i<8;i++){
        const d=.027;
        g.turn(origin,[[.106,-d+.004],[.11,-d],[.1325,-d],[.1325,d],[.11,d],[.106,d-.004],[.106,-d+.004]],
          5,shaded(g,oak,.3),{range:pi/4-.009,angle:i*pi/4+.004});
      }
    }else section(.106,.1325,.027,oak);
    if(g.mid)g.turn(origin,[[.1325,-.0262],[.1362,-.0262],[.1378,-.0238],[R-.0008,-.019,edges],[R-.0008,.019],[.1378,.0238],[.1362,.0262],[.1325,.0262],[.1325,-.0262]],g.count(48,24,16),iron);
    else section(.1325,R,.0262,iron);
    if(g.fine){
      for(let i=0;i<16;i++){                                   // rose-headed nails through the hoop, one either side of every joint
        const a=(i>>1)*pi/4+(i%2?.09:-.09),x=Math.cos(a),z=-Math.sin(a),y=i%2?.008:-.008;
        g.post([x*(R-.0035),y,z*(R-.0035)],[x*R,y,z*R],.0052,iron,6,.0034);
      }
      for(let i=0;i<8;i++)g.at(origin,i*pi/4,()=>{               // a dog across each joint of the rim, clinched at both ends
        g.block([.1195,.0275,0],[.0075,.0022,.03],iron);
        for(const s of both)pin(g,[.1195,.028,s*.0115],[0,1,0],.003,edges);
      });
    }
    for(let i=0;i<8;i++)g.at(origin,tau*(i+.5)/8,()=>{
      g.block([.071,0,0],[.085,.029,.017],shaded(g,pine),bevel(g));
      if(g.fine)g.block([.048,0,0],[.022,.032,.02],oak,.002);
    });
    const prof=g.fine?[[.034,-.04],[.044,-.035],[.044,-.023,iron],[.041,-.015],[.039,.02,iron],
      [.04,.022,iron],[.04,.034],[.034,.037],[.031,.045,iron],[.021,.046,black],[.021,.055,brass],[.017,.06]]:
      [[.033,-.039],[.04,-.023],[.04,.022,iron],[.032,.04,edges],[.021,.055]];
    g.turn(origin,prof,g.count(20,10,8),oak,{close:true,top:iron,bottom:heart});
    if(g.mid)pin(g,[0,.054,0],[0,1,0],.011,brass);
    if(g.fine)g.post([-.025,.052,0],[.026,.052,0],.0032,iron,6);
  });
}
function chassis(g,kind,back,front,w,h=.186){
  const {axles,track}=rigPlans[kind];
  for(const [i,[x,z]] of pushBars[kind].entries())for(const s of both){
    const y=pushGrip.height;
    const min=i?w-.015:z-.096;
    dowel(g,[x,y,min*s],[x,y,(z+.098)*s],.0145,heart);
    if(i){
      beam(g,[x,h,w*s],[x,y,(z-.1)*s],.033,.034);
      beam(g,[x+.139,h,w*s],[x,y,(z-.116)*s],.027,.024);
    }
    if(g.mid)for(const d of both){
      const offset=z+d*pushGrip.span;
      g.post([x,y,s*(offset-.022)],[x,y,s*(offset+.022)],.016,rope,g.count(10,6));
    }
    if(g.mid)pin(g,[x,y,s*(z+.096)],[0,0,s],.017,brass);
  }
  const l=front-back;
  for(const z of [-w,w]){
    g.block([(back+front)/2,h,z],[l,.082,.068],shaded(g,oak),bevel(g));
    for(const x of axles){
      g.block([x,h-.021,z],[.079,.12,.074],iron,bevel(g));
      if(g.mid)for(const s of both)pin(g,[x+s*.021,h+.018,z+Math.sign(z)*.036],[0,0,Math.sign(z)],.0065);
    }
    if(g.mid)for(const x of [back+.05,front-.05])
      g.block([x,h,z],[.027,.087,.072],black,bevel(g)*.55);
  }
  for(const x of axles){
    dowel(g,[x,R,-track],[x,R,track],.028,heart);
    if(g.mid)for(const s of both)g.post([x,R,s*(w+.025)],[x,R,s*(track-.03)],.032,iron,g.count(10,6));
  }
  for(const x of [back+.028,front-.028])g.block([x,h+.01,0],[.043,.061,2*w+.027],pine,bevel(g));
}
function studs(g,p,r,count,m=edges){
  for(let i=0;i<count;i++){
    const a=tau*(i+.5)/count,c=Math.cos(a),s=Math.sin(a);
    pin(g,[p[0],p[1]+r*c,p[2]+r*s],[0,c,s],.0053,m);
  }
}
function ramHead(g){
  const n=g.count(22,12,8),r=.091;
  g.transform(origin,xRot,1,()=>{
    g.turn(origin,[[.085,-.543],[r,-.518],[.088,-.099],[.092,.36],[.086,.468]],n,heart,
      {close:true,top:end,bottom:end,warp:([x,y,z],a)=>[x*(1+.013*Math.sin(7*a)),y,z]});
    for(const x of [-.505,.294,.388])g.turn(origin,[[r+.001,x-.022],[r+.006,x-.018],
      [r+.006,x+.018],[r+.001,x+.022]],n,iron,{close:true});
    const profile=g.mid?[[.09,.427],[.1,.432,edges],[.1,.445],[.105,.449],[.105,.513,edges],
      [.103,.526],[.029,.634,edges],[.014,.646]]:[[.099,.421],[.103,.526,edges],[.012,.646]];
    g.turn(origin,profile,g.count(10,10,8),iron,{close:true,top:edges});
  });
  if(g.fine){
    for(const x of [-.505,.294,.389,.464,.504])studs(g,[x,0,0],x<.42?.096:.104,10);
    for(let i=0;i<10;i++)g.transform(origin,[i*tau/10,0,0],1,()=>{
      g.beam([.524,.103,0],[.629,.032,0],.005,.007,edges);
      pin(g,[.545,.092,0],[.46,.82,0],.004,brass);
    });
  }
  for(const x of straps)wind(g,[x-.034,0,0],[x+.034,0,0],.094,5);
}
function strap(g){
  for(const s of both){
    const z=s*.089;
    g.post([0,.012,z],[0,-drop-.022,z],.0145,rope,g.count(12,7,4));
    if(g.fine){
      for(let i=0;i<4;i++){
        const path=[];
        for(let j=0;j<=32;j++){
          const a=tau*(j/8+i*.25);
          path.push([Math.cos(a)*.0105,-drop*j/32,z+Math.sin(a)*.0105]);
        }
        g.tube(path,.0068,shaded(g,rope),5);
      }
      for(const y of [-.038,-drop+.028])wind(g,[0,y-.017,z],[0,y+.016,z],.019,4);
    }
  }
  if(g.mid)g.post([0,0,-.101],[0,0,.101],.018,iron,10);
}

function canopy(g,x0,x1,y,w,h,panels,colour,standard=false){
  // Separate lapped skins with a rolled edge, contrasting hand stitches
  // and a little catenary sag between purlins.
  const length=x1-x0,L=Math.hypot(w,h),dx=length/panels;
  for(const s of both){
    const moment=s*Math.atan2(w,-h);
    g.transform([x0,y,0],[moment,0,0],1,()=>{
      const point=(x,d,b=0)=>{
        const u=(x%dx)/dx;
        return [x,d,-s*(b-.009*Math.sin(pi*u)**2*Math.sin(pi*d/L)
          +.0019*Math.sin(x*64+d*12)-.002*Math.sin(d*28))];
      };
      for(let j=0;j<panels;j++){
        const m=shaded(g,colour,.18),nx=g.count(8,3,1),ny=g.count(6,2,1);
        for(let i=0;i<nx;i++)for(let k=0;k<ny;k++){
          const a=(j+i/nx)*dx,b=k/ny*L;
          const uv=rectangle(dx/nx,L/ny,a,b);
          const face=uv.map(([x,d])=>point(x,d)),cut=uv.map(([x,v])=>[x/dx-j,v/L]);
          const skin=uv.map(([x,v])=>[x+j*.127,v+j*.223]);
          if(standard&&j===(panels>>1)){
            const art=uv.map(([x,v])=>[s===1?x/dx-j:1-x/dx+j,1-v/L]);
            g.panel(face,banner,art,s>0,cut,dx,L);
          }else g.panel(face,m,skin,s>0,cut,dx,L);
          g.panel(face,dark(m,.68),skin,s<0,cut,dx,L,.66);
        }
        if(!g.mid)continue;
        // The binding follows the hem exactly, including its folds.
        const border=(x,d,u,v,r,metal)=>{
          const path=[];
          for(let i=0;i<=nx;i++)path.push(point(x+i/nx*u,d+i/nx*v,.002));
          g.tube(path,r,metal,5);
        };
        border(j*dx,L,dx,0,.0063,shag);
        border(j*dx,0,0,L,.0057,shag);
        if(g.fine){
          for(let i=0;i<16;i++){
            const t=(i+.5)/16*L;
            const x=j*dx+.009;
            g.post(point(x,t,.002),point(x+.003,t+.012,.002),.0014,lacing,4);
          }
          for(let i=0;i<10;i++){
            const x=(j+(i+.5)/10)*dx;
            g.post(point(x,L-.014,.002),point(x+.009,L-.013,.002),.00155,rope,4);
          }
          for(let i=0;i<3;i++)pin(g,point(j*dx+.014,L*(.11+i*.398)),[0,0,-s],.006,brass);
        }
      }
      if(g.mid){
        dowel(g,[0,L,s*.014],[length,L,s*.014],.0145,heart);
        for(let j=0;j<=panels;j++)dowel(g,[j*dx,0,s*.018],[j*dx,L+.013,s*.018],.013,oak);
      }
    });
  }
  dowel(g,[x0-.024,y+.006,0],[x1+.024,y+.006,0],.021,heart);
}
function ram(g){
  chassis(g,'ram',-.56,.346,.198);
  for(const s of both){
    const side=s*.198;
    for(const x of rigPlans.ram.axles){
      beam(g,[x,.207,side],[x,.711,.076*s],.065,.063);
      g.block([x,.253,.189*s],[.073,.04,.073],iron,bevel(g));
      if(g.mid){
        g.block([x,.563,.12*s],[.069,.036,.079],iron,bevel(g));
        for(const y of [.253,.563])pin(g,[x,y,s*(.283-.22*y)],[0,.2,s],.009,brass);
      }
    }
    beam(g,[-.518,.606,s*.107],[.303,.606,s*.107],.049,.038,heart);
    if(g.mid){
      beam(g,[-.453,.218,side],[.232,.604,s*.11],.026,.025,heart);
      beam(g,[.232,.218,side],[-.453,.604,s*.11],.026,.025,heart);
    }
    beam(g,[-.533,.189,side],[-.565,pushGrip.height,s*.155],.031,.031,oak);
    cloth(g,-.1,.612,s*.264,.135,.172,s);
  }
  for(const x of rigPlans.ram.axles){
    g.block([x,.684,0],[.055,.043,.217],pine,bevel(g));
    for(const s of both)beam(g,[x,.614,.238*s],[x,.785,0],.034,.036);
  }
  g.block([-.112,.688,0],[.904,.065,.074],heart,bevel(g));
  for(const x of straps){
    dowel(g,[x,ramHinge,-.154],[x,ramHinge,.154],.022,iron);
    if(g.mid)for(const s of both)pin(g,[x,ramHinge,s*.154],[0,0,s],.015,brass);
  }
  canopy(g,-.57,.352,.826,.3,.213,5,hide,true);
}

export const machineParts={wheel,ram,head:ramHead,strap};

function handwheel(g){
  const r=winch.r-.005,n=g.count(24,12,8),side=1;
  g.transform(origin,zRot,1,()=>{
    if(g.mid)g.ring(origin,r,.011,heart,n,6);
    for(let i=0;i<3;i++)g.at(origin,i*pi/3,()=>{
      g.block([0,0,0],[r*2+.042,.014,.015],oak,bevel(g));
      if(g.fine)for(const d of both)pin(g,[d*r,.008*side,0],[0,side,0],.0042,brass);
    });
    g.post([0,-.026,0],[0,.026,0],.025,iron,10);
    g.post([r+.005,0,0],[r+.005,side*.069,0],.011,heart,g.count(9,7,5));
    pin(g,[0,side*.025,0],[0,side,0],.015,brass);
  });
}
function catapult(g){
  chassis(g,'catapult',-.531,.481,.229);
  const [x,y]=spoon;
  for(const s of both){
    const z=s*.198;
    beam(g,[-.464,.23,z],[.422,.23,z],.05,.072,heart);
    for(const k of [-.201,.32])beam(g,[k,.25,z],[.092,.618,z],.037,.046);
    beam(g,[.109,.223,z],[.109,.715,z],.057,.059,pine);
    if(g.mid){
      for(const h of [.311,.564,.67]){
        g.block([.109,h,z],[.064,.03,.066],iron,bevel(g));
        pin(g,[.109,h,z+s*.033],[0,0,s],.007,brass);
      }
      cloth(g,-.163,.464,s*.234,.149,.198,s);
      beam(g,[-.23,.46,z],[-.278,.234,z],.018,.018);
      beam(g,[-.094,.46,z],[-.043,.448,z],.017,.017);
    }
    beam(g,[-.506,.192,s*.22],[-.55,pushGrip.height,s*.168],.032,.035);
    g.block([x,y,z],[.128,.128,.085],oak,bevel(g));
    if(g.mid){
      g.block([x,y,z+s*.042],[.1,.111,.008],iron,bevel(g));
      if(g.fine)for(const dx of both)for(const dy of both)
        pin(g,[x+.041*dx,y+.041*dy,z+s*.047],[0,0,s],.0066,edges);
    }
    wind(g,[x,y,s*.047],[x,y,s*.152],.053,9);
    dowel(g,[x,winch.y,s*.201],[x,winch.y,s*.295],.025,iron);
  }
  g.block([.103,.664,0],[.056,.087,.455],oak,bevel(g));
  g.block([.067,.664,0],[.026,.082,.226],shag,bevel(g));
  for(const s of both)wind(g,[.087,.664,s*.051],[.087,.664,s*.104],.059,5);
  dowel(g,[x,y,-.287],[x,y,.287],.028,iron);
  if(g.mid){
    // Winding drum and a rack of replacement missiles.
    dowel(g,[-.341,.208,-.201],[-.341,.208,.201],.034,heart);
    wind(g,[-.341,.208,-.063],[-.341,.208,.063],.041,12);
    for(let i=0;i<5;i++)g.block([.223+i*.048,.226,0],[.045,.032,.403],shaded(g,oak),bevel(g));
    for(const x of [.196,.45])g.block([x,.259,0],[.024,.047,.39],heart,bevel(g));
    for(const z of [-.115,0,.115])shot(g,[.312,.295,z]);
  }
}
function lever(g){
  const [x,y]=cup;
  g.block([-.218,0,0],[.585,.049,.067],shaded(g,oak),bevel(g));
  for(const X of [-.395,-.228,-.058])g.block([X,0,0],[.027,.058,.075],iron,bevel(g));
  if(g.fine)for(const X of [-.395,-.228,-.058])for(const s of both)pin(g,[X,0,.037*s],[0,0,s],.0057,brass);
  const profile=[[.031,-.018],[.053,-.01,iron],[.073,.022],[.081,.059,edges],[.067,.061,heart],[.049,.03],[.019,.02]];
  g.turn([x,y-.055,0],profile,g.count(22,12,7),oak,{close:true});
  if(g.mid){
    g.ring([x,y-.006,0],.077,.006,iron,g.count(22,12),5);
    for(let i=0;i<8;i++)g.at([x,y,0],tau*i/8,()=>pin(g,[.078,-.01,0],[1,0,0],.0045,brass));
  }
}
function shot(g,c=origin){
  const n=g.count(14,9,6),k=g.count(8,5,4);
  const section=Array.from({length:k+1},(_,i)=>{
    const a=pi*(i/k-.5);
    return [i===0||i===k?0:.056*Math.cos(a),.055*Math.sin(a)];
  });
  g.turn(c,section,n,rock,{warp:([x,y,z],a,j)=>{
    const f=1+.046*Math.cos(a*4+j)*Math.sin(j*pi/k);
    return [f*x,y*f,f*z];
  }});
}
Object.assign(machineParts,{catapult,lever,shot,winch:handwheel});

function line(g){
  // The runtime stretches this along local X. The towers retain the
  // same cable sockets as the deck travels between the two stops.
  g.post(origin,[1,0,0],.0084,rope,g.count(8,6,4));
}
function bridge(g){
  const n=g.count(13,10,5);
  for(let i=0;i<n;i++){
    const x=(i+.5)*plank/n;
    g.block([x,.002,0],[plank/n-.002,.036,.47],shaded(g,oak,.33),bevel(g));
    if(g.fine)for(const d of both)pin(g,[x,.019,d*.185],[0,1,0],.0058,iron);
  }
  for(const s of both){
    beam(g,[0,-.033,s*.189],[plank-.012,-.033,s*.189],.044,.045,heart);
    for(const x of [.028,plank-.057]){
      g.block([x,.001,s*.183],[.031,.043,.115],iron,bevel(g));
      g.post([x,0,s*.211],[x,0,s*.255],.018,edges,g.count(12,7,5));
      if(g.mid){
        pin(g,[x,0,s*.254],[0,0,s],.012,brass);
        g.block([x,-.029,s*.188],[.072,.061,.05],iron,bevel(g));
      }
    }
  }
  g.block([plank-.009,.001,0],[.024,.042,.48],iron,bevel(g));
  if(g.mid)for(const z of [-.11,0,.11]){
    g.block([.124,-.023,z],[.225,.015,.023],iron,bevel(g));
    if(g.fine)for(let i=0;i<4;i++)pin(g,[.043+i*.054,-.031,z],[0,-1,0],.0064,edges);
  }
}
function panelled(g,x0,x1,y0,y1,z,s){
  const n=g.count(6,4,2),h=(y1-y0)/n;
  for(let i=0;i<n;i++){
    const y=y0+h*(i+.5);
    g.block([(x0+x1)/2,y,z],[x1-x0,h-.001,.032],shaded(g,oak),bevel(g));
    if(g.fine)for(const x of [x0+.055,x1-.055])pin(g,[x,y,z+s*.016],[0,0,s],.006,black);
  }
}
function siegeTower(g){
  chassis(g,'siegetower',-.582,.56,.314,.208);
  // A through opening in the upper deck for the ladder.
  const beams=[-.469,.061,.414];
  for(const s of both){
    const z=s*.294,outer=s*.332;
    for(const x of beams){
      const offset=x<0?-.026:.025;
      beam(g,[x+offset,.216,s*.313],[x,1.51,z],.057,.06,pine);
      for(const y of [.262,.785,1.082,1.432]){
        const u=(1.51-y)/1.294;
        const Z=z+.019*s*u;
        g.block([x+offset*u,y,Z],[.073,.043,.073],iron,bevel(g));
        if(g.mid)pin(g,[x+offset*u,y,Z+s*.036],[0,0,s],.011,edges);
      }
    }
    for(const y of [.295,.794,1.105,1.411])beam(g,[-.513,y,z],[.459,y,z],.035,.051,heart);
    for(const [a,b] of [[-.477,.069],[.07,.428]]){
      for(const d of both)beam(g,[a,.517-d*.239,z],[b,.517+d*.239,z],.036,.036);
      if(g.mid)beam(g,[a,.82,z],[b,1.099,z],.035,.035);
    }
    for(const x of [-.468,.066,.415])g.block([x,1.482,z],[.072,.047,.072],black,bevel(g));
    for(const [x0,x1] of [[-.464,.068],[.068,.42]])panelled(g,x0,x1,.818,1.086,s*.279,s);
    // Heavy wet hides hang over the sloping lower frame. Undulating
    // hems and proud battens break up the repeating horizontal seams.
    const n=g.count(10,4,1),h=.17;
    for(let i=0;i<3;i++){
      const mat=shaded(g,i===0?shag:hide,.29);
      const at=(u,v)=>[-.457+.514*u,.324+i*.169+v*h-.018*Math.sin(pi*u)*(1-v),
        s*(.355-i*.005-.014*v+.005*Math.cos(u*22+i)+.004*Math.sin(u*19-v*2))];
      const edge=[];
      for(let j=0;j<=n;j++){
        const a=at(j/n,0),b=at(j/n,1);
        edge.push(a);
        if(j<n){
          const c=at((j+1)/n,1),d=at((j+1)/n,0);
          g.panel([a,d,c,b],mat,rectangle(.514/n,h,j*.514/n+i*.156,i*.191),s<0,
            rectangle(1/n,1,j/n),.514,h);
        }
      }
      if(g.mid)g.tube(edge,.006,shag,5);
      dowel(g,[-.518,.312+i*.169,outer],[.099,.312+i*.169,outer],.02,heart);
      if(g.fine)for(let j=0;j<7;j++)pin(g,at(.09+j*.137,.925),[0,0,s],.0055,brass);
    }
    // Crenellated side screens. Leave real sight slits between shields.
    const nBoards=g.count(16,12,8),w=.876/nBoards;
    for(let i=0;i<nBoards;i++){
      const high=i%4<3,h=high?.281:.168;
      g.block([-.46+(i+.5)*w,1.101+h*.5,s*.28],[w-.002,h,.036],shaded(g,oak,.4),bevel(g));
      if(g.fine&&high)pin(g,[-.467+(i+.5)*w,1.334,s*.297],[0,0,s],.0062,edges);
    }
    cloth(g,.215,1.336,s*.368,.258,.405,s);
    dowel(g,[.069,1.333,z],[.069,1.333,s*.381],.015,heart);
    dowel(g,[.363,1.333,z],[.363,1.333,s*.381],.015,heart);
    // A bronze sheave carries each cable clear of the upper wall.
    const [x,y]=hoist;
    g.transform([x,y,s*.228],zRot,1,()=>{
      g.post([0,-.028,0],[0,.029,0],.044,iron,g.count(16,10,6));
      if(g.mid)g.ring(origin,.043,.006,brass,16,5);
    });
    beam(g,[.381,.731,z],[.517,.825,.228*s],.037,.041);
    beam(g,[-.543,.216,.303*s],[-.611,pushGrip.height,.263*s],.035,.044);
  }
  dowel(g,[...hoist,-.33],[...hoist,.33],.016,iron);
  dowel(g,[...landing,-.285],[...landing,.285],.023,iron);
  for(const x of [-.47,.412]){
    for(const y of [.29,.768,1.416])g.block([x,y,0],[.048,.052,.599],shaded(g,heart),bevel(g));
    if(x>0)for(let i=0;i<8;i++){
      const z=(i-3.5)*.069;
      g.block([.445,.516,z],[.052,.423,.067],shaded(g,oak),bevel(g));
      if(g.mid)for(const y of [.352,.691])pin(g,[.47,y,z],[1,0,0],.007,edges);
    }
  }
  for(const side of both){
    dowel(g,[-.567,.134,side*.124],[-.211,1.049,side*.124],.018,oak);
    g.block([-.282,.804,side*.203],[.435,.035,.15],oak,bevel(g));
  }
  const n=g.count(10,7,5);
  for(let i=0;i<n;i++){
    const t=i/(n-1),[x,y]=lerp([-.55,.178],[-.235,.969],t);
    dowel(g,[x,y,-.149],[x,y,.149],.012,shaded(g,pine));
  }
  for(let i=0;i<8;i++)
    g.block([-.049+(i+.5)*.07,.804,0],[.068,.035,.585],shaded(g,oak),bevel(g));
  for(let i=0;i<8;i++)g.block([-.468,1.19,(i-3.5)*.066],[.035,.365,.064],shaded(g,oak),bevel(g));
  if(g.mid)for(const z of [-.136,.136])beam(g,[-.499,1.36,z],[-.499,1.013,z],.031,.03);
}
Object.assign(machineParts,{siegetower:siegeTower,bridge,line});

function trebuchet(g){
  const [x,y]=axle;
  for(const s of both){
    const z=s*.272;
    g.block([-.019,.048,z],[1.405,.096,.073],heart,bevel(g));
    for(const k of [-.637,-.335,.062,.46,.604]){
      g.block([k,.052,z],[.039,.102,.079],iron,bevel(g));
      if(g.mid)pin(g,[k,.053,z+.039*s],[0,0,s],.009,edges);
    }
    beam(g,[-.479,.089,z],[x,y,z],.069,.061,oak);
    beam(g,[.576,.089,z],[x,y,z],.072,.061,oak);
    beam(g,[x,.077,z],[x,y,z],.067,.07,pine);
    if(g.mid){
      beam(g,[-.456,.161,z],[.51,.161,z],.038,.074,heart);
      beam(g,[-.139,.524,z],[.257,.524,z],.04,.074,heart);
      beam(g,[x,.172,z],[x-.192,.505,z],.036,.054);
      beam(g,[x,.172,z],[x+.174,.506,z],.036,.054);
      for(const h of [.153,.526,.71])g.block([x,h,z],[.074,.039,.08],iron,bevel(g));
      for(const k of [-.457,.551])g.block([k,.118,z],[.112,.045,.089],iron,bevel(g));
      wind(g,[x,y,s*.145],[x,y,s*.227],.047,6);
      if(g.fine)for(const h of [.157,.526,.71,.793,.843])pin(g,[x,h,z+.046*s],[0,0,s],.009,brass);
    }
    g.block([x,y,z],[.116,.131,.095],oak,bevel(g));
    g.block([x,y+.065,z],[.12,.021,.1],iron,bevel(g));
    g.post([x,y,z],[x,y,z+.089*s],.037,iron,g.count(14,9,6));
    pin(g,[x,y,z+.089*s],[0,0,s],.026,brass);
    cloth(g,x,.723,z+s*.068,.184,.284,s);
    for(const d of both)dowel(g,[x+d*.096,.723,z],[x+d*.096,.723,z+s*.077],.014,heart);
    // Windlass mounted between two short trunnion blocks behind the
    // throwing cradle. Leave the centre runway clear for the sling.
    g.block([-.541,.252,z],[.071,.365,.063],oak,bevel(g));
    g.block([-.541,winch.y,z],[.079,.054,.072],iron,bevel(g));
  }
  for(const x of [-.435,.614])g.block([x,.049,0],[.067,.067,.655],shaded(g,oak),bevel(g));
  dowel(g,[x,y,-.374],[x,y,.374],.031,iron);
  for(const s of both){
    dowel(g,[-.541,winch.y,s*.121],[-.541,winch.y,s*.365],.023,heart);
    wind(g,[-.541,winch.y,s*.143],[-.541,winch.y,s*.204],.033,5);
    beam(g,[-.701,.015,s*.101],[-.423,.072,s*.101],.025,.023,oak);
  }
}
function arm(g){
  beam(g,[tip-.018,0,0],[weight+.047,0,0],.066,.062,oak);
  beam(g,[-.264,0,0],[weight+.038,0,0],.076,.079,heart);
  for(const x of [tip+.029,tip+.143,-.279,-.088,.08,weight-.059]){
    const r=x<-.264?.077:.088;
    g.block([x,0,0],[.037,r,r],iron,bevel(g));
    if(g.fine)for(const s of both)pin(g,[x,0,s*r*.5],[0,0,s],.0075,brass);
  }
  for(const x of [tip,weight]){
    const w=x===tip?.063:.159;
    g.post([x,0,-w],[x,0,w],.018,edges,g.count(18,9,6));
    if(g.mid)for(const s of both)pin(g,[x,0,w*s],[0,0,s],.012,brass);
  }
  if(g.mid)wind(g,[tip+.056,0,0],[tip+.115,0,0],.047,6);
}
function weightBox(g){
  const y=-.231,w=.137;
  const n=g.count(5,3,1);
  // Open counterweight basket with individual stones and iron straps.
  for(const s of both){
    beam(g,[0,-.224,s*w],[0,.016,s*w],.038,.03,oak);
    if(g.mid){
      pin(g,[0,-.203,s*(w+.016)],[0,0,s],.01,brass);
      g.block([0,-.035,s*w],[.046,.043,.039],iron,bevel(g));
    }
    for(let i=0;i<n;i++){
      const h=y+((i+.5)/n-.5)*.177;
      g.block([0,h,s*.109],[.286,.177/n-.0014,.029],shaded(g,oak,.32),bevel(g));
      g.block([s*.128,h,0],[.029,.177/n-.0014,.19],shaded(g,pine,.31),bevel(g));
    }
    for(const d of both){
      g.block([s*.098,y,d*.125],[.023,.197,.018],iron,bevel(g));
      if(g.mid)for(const k of both)pin(g,[s*.098,y+k*.064,d*.134],[0,0,d],.007,edges);
    }
    g.block([s*.098,y-.095,0],[.023,.014,.265],iron,bevel(g));
  }
  g.block([0,y-.078,0],[.26,.018,.213],heart,bevel(g));
  g.block([0,y,0],[.232,.105,.191],rock,bevel(g));
  for(let i=-1;i<=1;i++)for(const d of both)shot(g,[i*.069,y+.054+g.rand()*.018,d*.044]);
}
function sling(g){
  for(const s of both){
    // Split the cord into two cheeks embracing the stone. Its centre
    // follows the same circle used by the ballistic handoff.
    g.tube([[0,.01,s*.052],[0,-cord+.051,s*.06],[0,-cord-.014,s*.06],
      [0,-cord-.049,s*.043],[0,-cord-.058,0]],.008,rope,g.count(9,5,4));
    if(g.fine)for(const y of [-.033,-cord+.065])wind(g,[0,y-.01,s*.057],[0,y+.01,s*.057],.011,3);
  }
  g.transform([0,-cord,0],[0,0,-pi/2],1,()=>{
    const r=.063,n=g.count(10,6,4);
    g.turn(origin,[[r,-.048],[r,.048],[r-.009,.048],[r-.009,-.048],[r,-.048]],n,shag,
      {range:pi*.77,angle:-pi*.385});
    if(g.mid)for(const s of both)g.ring([0,s*.044,0],r,.004,lacing,n,4,pi*.77,-pi*.385);
  });
}
Object.assign(machineParts,{trebuchet,arm,sling,weight:weightBox});

function packed(g){
  chassis(g,'trebuchet@packed',-.601,.486,.19);
  for(let i=0;i<5;i++)g.block([-.055,.239,(i-2)*.082],[1.045,.033,.08],shaded(g,oak),bevel(g));
  for(const s of both){
    beam(g,[.27,.152,.176*s],[.722,.135,.022*s],.042,.045);
    for(let i=0;i<3;i++)g.block([-.063,.279+.052*i,s*.199],[1.05,.05,.024],shaded(g,oak),bevel(g));
    for(const x of [-.54,-.068,.398]){
      g.block([x,.32,s*.214],[.035,.199,.022],iron,bevel(g));
      if(g.mid)for(const y of [.253,.328,.394])pin(g,[x,y,s*.225],[0,0,s],.0065,edges);
    }
    for(const i of [0,1]){
      const z=s*(i?.124:.047);
      beam(g,[-.623,.294,z],[.487,.294,z],.07,.062,pine);
      beam(g,[-.587,.367,z],[.482,.367,z],.074,.078);
    }
  }
  g.ring([.751,.135,0],.039,.009,iron,g.count(18,9,7),6);
  g.block([-.065,.396,0],[1.021,.038,.374],heart,bevel(g));
  // Counterweight box laid across the foot of the arm.
  for(const y of [.45,.511])g.block([.234,y,0],[.293,.059,.325],shaded(g,oak),bevel(g));
  for(const x of [.133,.31]){
    for(const s of both){
      g.block([x,.479,s*.166],[.023,.139,.014],iron,bevel(g));
      if(g.mid)for(const y of [.44,.514])pin(g,[x,y,s*.174],[0,0,s],.006,brass);
    }
    g.block([x,.546,0],[.023,.015,.343],iron,bevel(g));
  }
  // Rolls of leather, folded cheek timbers, tie-downs and draw pole.
  for(const s of both)dowel(g,[-.529,.468,s*.122],[.062,.468,s*.122],.052,shag);
  beam(g,[-.615,.459,0],[.521,.605,0],.086,.072,pine);
  for(const x of [-.482,-.249,.199,.457]){
    const y=.459+.146*((x+.615)/1.136);
    g.transform([x,y,0],[0,0,.128],1,()=>g.block(origin,[.037,.095,.082],iron,bevel(g)));
  }
  for(const x of [-.447,-.126,.345]){
    const y=.511+.146*((x+.615)/1.136),h=x>0?.553:.528;
    const path=[[x,.225,-.207],[x,.407,-.218],[x,h-.019,-.181],[x,h,-.14],[x,y,-.039],[x,y,.039],
      [x,h,.14],[x,h-.019,.181],[x,.407,.218],[x,.225,.207]];
    for(let i=0;i<g.count(3,2,1);i++)g.tube(path.map(([x,y,z])=>[x+i*.01,y,z]),.0064,rope,g.count(7,5,4));
  }
  for(const s of both){
    dowel(g,[.011,.32,s*.213],[.011,.813,s*.213],.013,heart);
    g.ball([.011,.816,s*.213],[.024,.028,.024],brass,g.count(12,7,5),5);
    cloth(g,.011,.773,s*.229,.131,.189,s);
    beam(g,[-.561,.191,s*.147],[-.619,pushGrip.height,s*.148],.034,.033);
  }
}
function flask(g){g.transform([0,-.055,0],null,.585,()=>pot(g,'naphthapot'));}
Object.assign(machineParts,{'trebuchet@packed':packed,flask});
