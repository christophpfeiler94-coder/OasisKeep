// What the siegeworks can teach, as pieces laid over the parts of the engines (engines.mjs): each is built in the hinge space of
// the part it sits on and drawn with that part's own movement (src/render-engines.js). Level 2 of a line contains level 1.
//   -f frames: iron on the timber, then wet hides   -w winches: gear and pinion   -b boulders: round stones, shod rams   -a axles
import { finish,dark,sample,pi,tau } from './meshcraft.mjs';
import { winch,drums } from '../src/siege-crew.js';
import { rigPlans,cup,tip,weight,cord,axle,wheelRadius as R,gears } from '../src/engines.js';

const both=[-1,1],origin=[0,0,0],{sin,cos,min,max,hypot}=Math;
const iron=finish(0x5d564f,'steel',.247,.44,.8),edges=finish(0x9a9084,'steel',.197,.32,.82),black=finish(0x302a25,'steel',.265,.55,.7);
const brass=finish(0xd29c47,'steel',.118,.34,.8),grease=finish(0x17120d,'leather',.3,.16);
const wet=finish(0x6f4227,'leather',.396,.34),wetdark=finish(0x4a2b1a,'leather',.348,.3),lacing=finish(0xe3b778,'linen',.068,.73);
const dressed=finish(0xa3967f,'rock',.33,.82),pale=finish(0xc9b893,'limestone',.3,.72);
const forged=finish(0x4d4843,'steel',.62,.5,.82),cast=finish(0x57514b,'steel',.7,.42,.82);
const zRot=[pi/2,0,0],xRot=[0,0,-pi/2],mix=(a,b,t)=>a+(b-a)*t;
const bevel=g=>g.fine?.0016:0;
function rivet(g,p,d,r=.0066,m=edges){if(g.mid)g.post(p,p.map((v,i)=>v+d[i]*r*.7),r,m,g.count(7,5,4),r*.7);}
// Iron hoops round a beam from a to b, at these fractions of its length. w and d as in Bench.beam.
function hoops(g,a,b,w,d,at,wide=.03){
  g.axis(a,b,len=>{for(const t of at){
    g.block([0,len*t,0],[w+.0095,wide,d+.0095],iron,bevel(g));
    if(g.fine)for(const s of both){rivet(g,[s*w*.27,len*t,d*.5+.0045],[0,0,1],.005);rivet(g,[s*w*.27,len*t,-d*.5-.0045],[0,0,-1],.005);}
  }});
}
// A plate nailed on a side that looks along z.
function plate(g,x,y,z,w,h,s,m=iron){
  g.block([x,y,z],[w,h,.007],m,bevel(g));
  if(g.fine)for(const i of both)for(const j of both)rivet(g,[x+i*(w*.5-.011),y+j*(h*.5-.011),z+s*.0035],[0,0,s]);
}
// A corner of two arms: along the beam and up the post.
function corner(g,x,y,z,s,dir,l=.13,h=.12,up=1){
  plate(g,x+dir*l*.5,y,z,l,.036,s);plate(g,x+dir*.018,y+up*h*.5,z+s*.0012,.036,h,s);
  if(g.fine)for(const t of [.35,.66]){rivet(g,[x+dir*l*t,y,z+s*.0035],[0,0,s]);rivet(g,[x+dir*.018,y+up*h*t,z+s*.0047],[0,0,s]);}
}
// A wet hide: at(u,v) lays it on, u along the edge it hangs from, v down (0..1). Its lower edge is that of a skin: legs and neck.
const ragged=(u,k)=>.9-.13*cos((u-.5)*tau*2)+.045*sin(u*tau*1.5+k*1.7)+.012*sin(u*tau*7+k*2.9);
function skin(g,at,k,w,h,m=wet){
  const nx=g.count(28,10,4),ny=g.count(14,6,3),hem=[],F=[];
  // folds that run down from the nails and open towards the hem
  const P=(i,j)=>{const u=i/nx,v=j/ny*ragged(u,k);return at(u,v,(1+sin(u*tau*(2.3+k%3*.4)+k*2.1+v*.8))*.0042*(.25+v)+.0014*sin(v*15-u*9+k*2)*v);};
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const e=[P(max(0,i-1),j),P(min(nx,i+1),j),P(i,max(0,j-1)),P(i,min(ny,j+1))],U=e[1].map((x,q)=>x-e[0][q]),V=e[3].map((x,q)=>x-e[2][q]);
    let n=[U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0]];const l=hypot(...n)||1;F.push({p:P(i,j),n:n.map(x=>x/l),u:i/nx,v:j/ny});
  }
  for(const back of [false,true]){
    const start=g.pos.length/3,w1=nx+1;
    for(const f of F){const q=dark(m,back?.6:1-.1*(.5+.5*sin(f.u*11+k*3+f.v*4)));g.vertex(f.p,back?f.n.map(x=>-x):f.n,sample(q,f.u*w+k*.31,f.v*h+k*.17),q,back?.7:1);}
    g.border(start,F.map(f=>[f.u,f.v]),w,h);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=start+j*w1+i,q=[a,a+1,a+w1+1,a,a+w1+1,a+w1];g.index.push(...(back?[q[0],q[2],q[1],q[3],q[5],q[4]]:q));}
  }
  if(!g.mid)return;
  for(let i=0;i<=nx;i++)hem.push(P(i,ny));
  g.tube(hem,.0042,wetdark,5);
  if(g.fine)for(let i=0;i<7;i++){const u=(i+.5)/7,a=at(u,.03,.004),b=at(u+.018,.09,.004);g.tube([a,b],.0021,lacing,4);}
}
// Over a beam that runs along x: from its far side over the top and down the near side.
const over=(x0,x1,y,z,s,top,drop)=>(u,v,b)=>{const q=v*(top+drop);
  return q<top?[mix(x0,x1,u),y+.004+b*.5+.003*sin(q/top*pi),z-s*(top-q)]:[mix(x0,x1,u),y-(q-top),z+s*(.006+b+.006*sin((q-top)/drop*pi))];};

const chassis=(g,kind,back,front,w,h=.186)=>{ // the lower frame every engine on wheels has
  for(const s of both){
    const z=s*(w+.0375);
    for(const [x,d] of [[back,1],[front,-1]]){g.block([x+d*.02,h,s*w],[.05,.0925,.0785],iron,bevel(g));plate(g,x+d*.085,h,z,.075,.05,s);}
    const [a,b]=[rigPlans[kind].axles[0],rigPlans[kind].axles.at(-1)];
    for(const t of [.36,.64])g.block([mix(a,b,t),h,s*w],[.03,.0915,.0775],iron,bevel(g));
    if(g.fine)for(const t of [.36,.64])for(const y of both)rivet(g,[mix(a,b,t),h+y*.025,s*(w+.0388)],[0,0,s]);
  }
};
const parts={};
// ---------- ironbound frames ----------
function catapultF(g,two){
  chassis(g,'catapult',-.531,.481,.229);
  for(const s of both){
    const z=s*.198;
    hoops(g,[-.201,.25,z],[.092,.618,z],.037,.046,[.24,.5,.76],.026);hoops(g,[.32,.25,z],[.092,.618,z],.037,.046,[.24,.5,.76],.026);
    hoops(g,[.109,.223,z],[.109,.715,z],.057,.059,[.38,.5,.62,.94],.026);
    g.block([.103,.664,s*.224],[.0665,.0965,.012],iron,bevel(g));g.block([.103,.664,s*.15],[.0655,.0955,.028],iron,bevel(g));
  }
  if(!two)return;
  for(const s of both){
    skin(g,over(-.225,-.03,.2285,s*.263,s,.07,.135),s>0?0:1,.2,.2);skin(g,over(-.045,.185,.2305,s*.264,s,.07,.14),s>0?3:2,.23,.2,dark(wet,.88));
  }
  // over the bar that stops the arm: behind it the arm strikes, so the skin hangs down in front
  for(const s of both)skin(g,(u,v,b)=>{const q=v*.24,z=mix(s*.05,s*.142,u);return q<.056?[.075+q,.7095+b*.5+.003*sin(q*56),z]:[.137+b+.004*sin(q*20),.7095-(q-.056),z];},s>0?4:5,.1,.24);
}
function leverF(g){
  for(const s of both){g.block([-.24,0,s*.0355],[.5,.021,.006],iron,bevel(g));if(g.fine)for(let i=0;i<7;i++)rivet(g,[-.46+i*.073,0,s*.0385],[0,0,s],.0052);}
  for(const x of [-.315,-.14])g.block([x,0,0],[.022,.0575,.0745],iron,bevel(g));
}
function roof(g,x,d,lift){const n=[.213/.368,.3/.368];return s=>[x,.826-.213*d+n[1]*lift,s*(.3*d+n[0]*lift)];}
function ramF(g,two){
  chassis(g,'ram',-.56,.346,.198);
  const x0=-.57,dx=.922/5;
  for(let j=0;j<=5;j++){const x=x0+j*dx+(j===0?.012:j===5?-.012:0);
    for(const s of both){
      const a=roof(g,x,.03,.0135)(s),b=roof(g,x,1.0,.0135)(s);g.beam(a,b,.024,.007,iron,bevel(g));
      if(g.fine)for(let i=1;i<6;i++){const p=roof(g,x,i/6,.017)(s),n=[0,.815,.579*s];rivet(g,p,n,.0058);}
      const e=roof(g,x,1,.0135)(s);if(g.mid)g.block([e[0],e[1]-.014,e[2]],[.025,.036,.012],iron,bevel(g));
    }
  }
  g.beam([x0-.026,.852,0],[.378,.852,0],.019,.05,iron,bevel(g));if(g.fine)for(let i=0;i<9;i++)rivet(g,[x0+.03+i*.108,.8615,0],[0,1,0],.0075);
  for(const s of both)for(const x of rigPlans.ram.axles)hoops(g,[x,.207,s*.198],[x,.711,.076*s],.065,.063,[.28,.46],.028);
  if(!two)return;
  // wet hides over the skins of the roof, down past the eaves; the middle one leaves the arms of its lord free
  let k=0;for(const s of both)for(const j of [0,1,3,4]){
    const a=x0+j*dx+.017,b=x0+(j+1)*dx-.017;
    skin(g,(u,v,q)=>{const d=.12+v*1.02,p=roof(g,mix(a,b,u),min(1,d),.012+q)(s);if(d>1)p[1]-=(d-1)*.33;return p;},k++,dx-.034,.38,k%2?wet:dark(wet,.86));
  }
}
function headF(g){g.transform(origin,xRot,1,()=>{for(const x of [-.2,.0,.17])g.turn(origin,[[.0925,x-.017],[.0985,x-.014],[.0985,x+.014],[.0925,x+.017]],g.count(22,12,8),iron,{close:true});});
  for(let i=0;i<4;i++)g.transform(origin,[pi/4+i*pi/2,0,0],1,()=>{g.block([-.02,.0955,0],[.6,.006,.02],iron,bevel(g));if(g.fine)for(let k=0;k<6;k++)rivet(g,[-.28+k*.104,.0985,0],[0,1,0],.0058);});}
function towerF(g,two){
  chassis(g,'siegetower',-.582,.56,.314,.208);
  for(const s of both){
    const z=s*.294;
    for(const x of [-.469,.061,.414]){const o=x<0?-.026:.025;hoops(g,[x+o,.216,s*.313],[x,1.51,z],.057,.06,[.16,.31,.52,.61,.79],.032);}
    for(const [x,d] of [[-.497,1],[.442,-1]])for(const y of [.8,1.105,1.411])corner(g,x,y,s*.3265,s,d,.12,.095,y>1.3?-1:1);
    for(const x of [-.2,.24])for(const y of [.794,1.105])g.block([x,y,z],[.03,.0445,.0605],iron,bevel(g));
  }
  for(const y of [.36,.52,.68]){g.block([.4735,y,0],[.007,.042,.56],iron,bevel(g));if(g.fine)for(let i=0;i<8;i++)rivet(g,[.477,y,(i-3.5)*.069],[1,0,0],.0068);}
  if(!two)return;
  let k=0;for(const s of both){
    for(const [a,b,top,h] of [[-.5,-.2,1.128,.33],[-.225,.09,1.122,.35],[.07,.452,1.126,.31]])
      skin(g,(u,v,q)=>[mix(a,b,u),top-v*h,s*(.334+.014*sin(v*pi)+q+.004*(k%2))],k++,b-a,h,k%2?wet:dark(wet,.85));
  }
  for(const [a,b] of [[-.29,.012],[-.012,.29]])skin(g,(u,v,q)=>[.486+.012*sin(v*pi)+q+(a<-.1?0:.006),.742-v*.4,mix(b,a,u)],k++,.3,.4,k%2?dark(wet,.9):wet);
}
function bridgeF(g){
  for(const x of [.2,.4,.58]){g.block([x,.0215,0],[.03,.007,.46],iron,bevel(g));if(g.fine)for(let i=0;i<6;i++)rivet(g,[x,.025,(i-2.5)*.078],[0,1,0],.0062);
    g.block([x,-.0195,0],[.03,.007,.33],iron,bevel(g));}

}
function trebuchetF(g,two){
  const [x,y]=axle;
  for(const s of both){
    const z=s*.272;
    hoops(g,[-.479,.089,z],[x,y,z],.069,.061,[.2,.4,.6,.8]);hoops(g,[.576,.089,z],[x,y,z],.072,.061,[.2,.4,.6,.8]);hoops(g,[x,.077,z],[x,y,z],.067,.07,[.34,.5,.75]);
    for(const [e,d] of [[-.7205,1],[.6825,-1]]){g.block([e+d*.018,.049,z],[.046,.1055,.083],iron,bevel(g));plate(g,e+d*.09,.049,z+s*.04,.09,.05,s);}
    for(const e of [-.479,.576])plate(g,e+(e<0?.03:-.03),.128,z+s*.0345,.12,.075,s);
    if(!two)continue;
    skin(g,over(-.15,.045,.5625,z+s*.037,s,.076,.17),s>0?0:2,.2,.25);skin(g,over(.03,.268,.5645,z+s*.038,s,.076,.18),s>0?1:3,.24,.25,dark(wet,.86));
    skin(g,over(-.43,-.12,.1995,z+s*.037,s,.076,.12),s>0?4:6,.3,.2,dark(wet,.9));skin(g,over(.13,.45,.1995,z+s*.037,s,.076,.12),s>0?5:7,.3,.2);
  }
}
function armF(g){
  for(const s of both){
    g.block([-.545,0,s*.034],[.44,.022,.006],iron,bevel(g));g.block([.055,0,s*.0425],[.56,.026,.006],iron,bevel(g));
    if(g.fine){for(let i=0;i<7;i++)rivet(g,[-.74+i*.065,0,s*.037],[0,0,s],.0056);for(let i=0;i<8;i++)rivet(g,[-.2+i*.073,0,s*.0455],[0,0,s],.0062);}
  }
  for(const x of [-.6,-.5,-.4])g.block([x,0,0],[.026,.0755,.0715],iron,bevel(g));for(const x of [-.185,.185])g.block([x,0,0],[.03,.0865,.0895],iron,bevel(g));
}
function weightF(g){
  for(const s of both){
    for(const h of [-.29,-.18])g.block([0,h,s*.1255],[.292,.02,.0062],iron,bevel(g));
    for(const h of [-.29,-.18])g.block([s*.1445,h,0],[.0062,.02,.246],iron,bevel(g));
    for(const d of both)g.block([s*.137,-.231,d*.119],[.022,.186,.022],iron,bevel(g));
    if(g.fine)for(const h of [-.29,-.18])for(const i of [-.05,.05])rivet(g,[i,h,s*.1286],[0,0,s]);
  }
}
function packedF(g,two){
  chassis(g,'trebuchet@packed',-.601,.486,.19);
  for(const s of both){
    for(const y of [.279,.383])g.block([-.063,y,s*.2125],[1.056,.02,.006],iron,bevel(g));
    for(const [x,d] of [[-.588,1],[.462,-1]])corner(g,x,.331,s*.2165,s,d,.12,.06,1);
    if(g.fine)for(let i=0;i<9;i++)for(const y of [.279,.383])rivet(g,[-.5+i*.11,y,s*.2155],[0,0,s],.0055);
    if(!two)continue;
    skin(g,over(-.52,-.24,.4175,s*.217,s,.075,.19),s>0?0:2,.28,.26);skin(g,over(-.27,-.075,.4195,s*.218,s,.075,.2),s>0?1:3,.2,.26,dark(wet,.86));skin(g,over(.1,.44,.4175,s*.217,s,.075,.18),s>0?5:4,.34,.26);
  }
}
// ---------- geared winches ----------
function gear(g,r,teeth,wide,m,arms,hub){
  g.transform(origin,zRot,1,()=>{
    const d=wide/2,root=r-.0055,n=g.count(teeth*2,teeth,14),y=g.y||0;
    const section=(a,b,k=d)=>g.turn([0,y,0],[[a,-k],[b,-k],[b,k],[a,k],[a,-k]],n,m);
    if(arms){section(root-.015,root);for(let i=0;i<arms;i++)g.at(origin,tau*i/arms,()=>g.block([(root-.01)/2,y,0],[root-.012,wide*.62,.0135],m,bevel(g)));
      if(g.fine)g.ring([0,y+d,0],root-.0075,.0022,edges,n,5);}
    else section(.004,root);
    g.turn([0,y,0],[[hub*.4,-d-.003],[hub,-d-.003],[hub,d+.004],[hub*.4,d+.006]],g.count(16,10,8),arms?black:iron,{close:true});
    if(g.mid)for(let i=0;i<teeth;i++)g.at(origin,tau*i/teeth,()=>{const w=pi*r/teeth;
      // a tooth, narrower at its tip
      const a=root-.001,b=r+.0045,p=[[a,-w*.56],[b,-w*.3],[b,w*.3],[a,w*.56]];
      g.face(p.map(([x,z])=>[x,y+d,z]),m,null,true);g.face(p.map(([x,z])=>[x,y-d,z]),m,null,false);
      for(const [i,j] of [[0,1],[1,2],[2,3]]){const [A,B]=[p[i],p[j]];g.face([[A[0],y-d,A[1]],[B[0],y-d,B[1]],[B[0],y+d,B[1]],[A[0],y+d,A[1]]],m,null,true);}
    });
  });
}
for(const L of [1,2]){
  const {r,teeth}=gears[L],m=L===2?brass:edges;
  parts['winch-w'+L]=g=>{g.y=-.034;gear(g,r,teeth,.017+.004*L,m,L===2?6:4,.027);g.y=0;};
  parts['pinion-w'+L]=g=>gear(g,r/3,teeth/3,.022+.004*L,L===2?edges:iron,0,.013);
  for(const kind of ['catapult','trebuchet'])parts[kind+'-w'+L]=g=>{
    const [x,z]=drums[kind],a=gears.at[kind],d=r*4/3,face=kind==='catapult'?.2275:.3035,px=x+cos(a)*d,py=winch.y+sin(a)*d;
    for(const s of both){
      plate(g,px,py,s*(face+.0035),.05,.05,s);g.post([px,py,s*face],[px,py,s*(z-.0155)],.0088,black,g.count(12,8,5));
      g.post([px,py,s*(z-.0165)],[px,py,s*(z-.0095)],.0135,L===2?brass:edges,g.count(12,8,5));
    }
  };
}
// ---------- hewn boulders ----------
function stone(g,c,r,L){
  const n=g.count(26,12,8),k=g.count(15,7,5);
  g.turn(c,Array.from({length:k+1},(_,i)=>{const a=pi*(i/k-.5);return [i===0||i===k?0:r*cos(a),r*sin(a)];}),n,L===2?pale:dressed,
    {smooth:L===2,warp:([x,y,z],a,j)=>{const f=1+(L===2?.004:.014)*sin(a*9+j*2.3)*sin(j*pi/k);return [x*f,y*f,z*f];}});
  if(L<2)return;
  for(const rot of [origin,xRot])g.transform(c,rot,1,()=>{const q=r+.0012;g.turn(origin,[[q-.004,-.0075],[q+.0016,-.0065],[q+.0016,.0065],[q-.004,.0075]],n,iron);});
  if(g.fine)for(const [x,y,z] of [[0,0,1],[0,0,-1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]])g.post([x,y,z].map((v,i)=>c[i]+v*r),[x,y,z].map((v,i)=>c[i]+v*(r+.0062)),.0085,edges,8,.0058);
}
function headB(g,L){
  const n=g.count(24,14,10);
  if(L===1){ // a shoe of iron forged to eight faces, with a bar along every edge
    const prof=[[.094,.398],[.112,.404],[.112,.43],[.107,.436],[.117,.535],[.084,.612],[.046,.668],[.0005,.67]];
    g.transform(origin,xRot,1,()=>{g.turn(origin,prof,8,forged,{close:true});g.turn(origin,[[.1,.4],[.119,.404],[.119,.428],[.1,.433]],g.count(32,16,8),iron);});
    for(let i=0;i<8;i++)g.transform(origin,[i*tau/8,0,0],1,()=>{
      for(let k=3;k<6;k++)g.beam([prof[k][1],0,prof[k][0]],[prof[k+1][1],0,prof[k+1][0]],.0135,.0135,iron,bevel(g));
      if(g.fine){for(const x of [.462,.508])rivet(g,[x,0,.1155+(x-.462)*.1],[0,0,1],.0068);rivet(g,[.57,0,.105],[.5,0,.8],.0062);}
      g.transform(origin,[tau/16,0,0],1,()=>rivet(g,[.416,0,.119],[0,0,1],.0085,brass));
    });
    g.transform(origin,xRot,1,()=>g.turn(origin,[[.05,.655],[.05,.672],[.032,.69],[.0005,.692]],g.count(16,10,8),forged,{smooth:true}));
    return;
  }
  // the ram itself, cast in iron, with horns and eyes of bronze
  g.transform(origin,xRot,1,()=>{
    g.turn(origin,[[.094,.36],[.111,.366,brass],[.111,.384],[.107,.39],[.111,.45]],n,iron,{close:true,smooth:true});
    if(g.mid)for(const x of [.372,.404])g.ring([0,x,0],.111,.0062,brass,n,6);
  });
  const lump=(c,r,rot,m=cast,a=26,b=16)=>g.transform(c,rot,1,()=>g.ball(origin,r,m,g.count(a,12,8),g.count(b,7,5)));
  lump([.45,0,0],[.075,.1085,.1085]);lump([.5,.012,0],[.105,.103,.096],[0,0,-.12]);lump([.585,-.012,0],[.084,.07,.062],[0,0,-.42]);
  lump([.634,-.04,0],[.05,.05,.047],[0,0,-.3]);lump([.52,.062,0],[.085,.045,.062],[0,0,-.24]);
  for(const s of both){
    lump([.578,.037,s*.052],[.019,.0155,.014],null,brass,12,8);if(g.fine){lump([.586,.039,s*.0605],[.0065,.0065,.0065],null,black,8,6);
      g.tube([[.555,.052,s*.05],[.578,.0565,s*.0595],[.602,.043,s*.05]],[.004,.0072,.003],iron,6);
      g.tube([[.668,-.028,s*.012],[.676,-.034,s*.023],[.668,-.044,s*.028]],[.002,.0044,.002],black,5);g.tube([[.678,-.058,0],[.66,-.066,s*.028],[.62,-.064,s*.044]],[.003,.003,.001],black,5);}
    // the horn: from the brow back, down and round to the front again, ringed all the way
    const path=[],rad=[],N=g.count(64,26,14);
    for(let i=0;i<=N;i++){const t=i/N,a=1.25+t*tau*1.12,q=mix(.074,.03,t**.8);path.push([.535+cos(a)*q,.012+sin(a)*q,s*mix(.066,.122,Math.sqrt(t))]);
      rad.push(mix(.0265,.0045,t**1.25)*(g.fine?1+.1*(i%4<2?1:-1):1));}
    g.tube(path,rad,brass,g.count(14,8,5));lump(path[0],[.03,.03,.03],null,brass,14,9);
  }
  if(g.fine)for(let i=0;i<14;i++){const a=i*2.4,q=.018+.0026*i;g.ball([.505+cos(a)*q*1.3,.104-q*q*3.1,sin(a)*q],[.0135,.0115,.0135],iron,8,5);} // the wool between the horns
}
for(const L of [1,2]){
  parts['shot-b'+L]=g=>stone(g,origin,L===2?.0575:.057,L);
  parts['catapult-b'+L]=g=>{for(const z of [-.121,0,.121])stone(g,[.312,.3005,z],.0605,L);}; // in the rack, over the rough ones
  parts['head-b'+L]=g=>headB(g,L);
}
// ---------- greased axles ----------
parts['wheel-a1']=g=>g.transform(origin,zRot,1,()=>{
  g.turn(origin,[[.03,-.045],[.0475,-.041],[.0475,-.022],[.043,-.018]],g.count(24,12,8),brass,{smooth:true});
  g.turn(origin,[[.0405,.018],[.0445,.021],[.0445,.03],[.037,.036],[.0325,.0445],[.0245,.048],[.0245,.058],[.0205,.064],[.011,.0675],[.0005,.068]],g.count(24,12,8),brass,{smooth:true});
  if(g.mid){g.ring([0,.0385,0],.0355,.0036,grease,24,6);g.ring([0,-.0435,0],.04,.005,grease,24,6);
    for(let i=0;i<8;i++)g.at(origin,tau*(i+.5)/8,()=>{g.block([.0975,0,0],[.0185,.0325,.0215],iron,bevel(g));if(g.fine)for(const s of both)rivet(g,[.0975,s*.016,0],[0,s,0],.0045);});
    for(const s of both)g.turn(origin,[[R-.004,s*.0185],[R+.0022,s*.0185+.0035],[R+.0022,s*.0185-.0035],[R-.004,s*.0185-.0035]].map(([r,y],i)=>[r,s*.0185+[-.0045,-.003,.003,.0045][i]]),g.count(48,24,16),edges);}
});
Object.assign(parts,Object.fromEntries([1,2].flatMap(L=>[['catapult',catapultF],['ram',ramF],['siegetower',towerF],['trebuchet',trebuchetF],['trebuchet@packed',packedF],
  ['lever',leverF],['head',headF],['bridge',bridgeF],['arm',armF],['weight',weightF]].filter(([,f])=>L===1||f.length>1).map(([k,f])=>[k+'-f'+L,g=>f(g,L===2)]))));
export const siegeGear=parts;
