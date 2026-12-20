import { Bench,finish,panel,dark,crest,pi,tau,rectangle } from './meshcraft.mjs';
import { chart } from './faience.mjs';
import { span,approach,deck,bridgeLevel } from '../src/crossing.js';

const honey=finish(0xd19a5f,'limestone',.43),light=finish(0xf0c88d,'limestone',.53);
const block=finish(0xc9894c,'sandstone',.38),joint=finish(0x865434,'ashlar',.53);
const blue=finish(0x154874,'faience',.15,.26),aqua=finish(0x16918b,'faience',.13,.25);
const gilt=finish(0xe4ac4d,'steel',.082,.27,.68),brown=finish(0x7d4827,'timber',.23);
const braid=panel(chart.braid),rose=panel(chart.rose);
export function crossing(level){
  const g=new Bench(level),n=g.count(21,13,9),b=g.fine?.002:0;
  const edge=span+approach;
  // The actual arch is hollow and has a coursed soffit. Larger slabs
  // are notched into the abutments where the keystone ring ends.
  const path=(x,t)=>[x*(.393+.051*t),.172*Math.sqrt(Math.max(0,1-x*x))+.01+.041*t];
  for(let i=0;i<n;i++){
    const a=2*i/n-1,r=2*(i+1)/n-1;
    const A=path(a,0),B=path(r,0),C=path(r,1),D=path(a,1);
    const mat=i===(n-1)*.5?light:dark(honey,.9+.14*g.rand());
    g.patch([...A,-.242],[...B,-.242],[...B,.242],[...A,.242],dark(mat,.76));
    for(const z of [-1,1]){
      g.patch([...A,z*.242],[...B,z*.242],[...C,z*.242],[...D,z*.242],mat,null,z<0);
      g.patch([...D,z*.242],[...C,z*.242],[C[0],.227,z*.242],[D[0],.227,z*.242],aqua,null,z<0);
      if(g.fine){
        g.beam([...A,z*.242],[...D,z*.242],.0021,.0021,joint);
        g.beam([...D,z*.243],[...C,z*.243],.007,.008,blue);
      }
    }
  }
  g.block([0,.228,0],[1,.018,.483],joint);
  for(const s of [-1,1]){
    g.at([0,0,0],s===1?0:pi,()=>{
      g.block([.452,.092,0],[.099,.266,.478],block);
      g.block([.482,.032,0],[.175,.064,.5],honey,b);
      const H=deck;
      g.patch([span,H-.018,-.24],[edge,-.015,-.24],[edge,-.015,.24],[span,H-.018,.24],block,null,true);
      for(const z of [-1,1]){
        g.face([[span,-.03,z*.235],[edge,-.03,z*.235],[edge,0,z*.235],[span,H-.017,z*.235]],honey,null,z<0);
        const inside=[span,H+.008,z*.217],outside=[edge,.012,z*.217];
        g.beam(inside,outside,.031,.034,light,b);
      }
      if(g.mid){
        // Three tile medallions set in each spandrel.
        for(const side of [-1,1])for(const [x,y,r] of [[.348,.178,.035],[.4,.136,.021],[.277,.202,.013]]){
          const pt=(a,d)=>[side*x+a,y+d,.244];
          g.patch(pt(0,-r),pt(r,0),pt(0,r),pt(-r,0),rose,rectangle(1,1));
        }
      }
      const z=.224;
      g.block([0,.25,z],[1.062,.047,.061],light,b);
      g.block([0,.315,z],[.953,.097,.04],block);
      for(const sign of [-1,1]){
        const face=z+sign*.0204;
        for(let i=0;i<3;i++){
          const x=-.445+i*.89/3;
          g.patch([x,.282,face],[x+.89/3,.282,face],[x+.89/3,.354,face],[x,.354,face],
            braid,rectangle(1,1),sign<0);
        }
      }
      for(const x of [-.228,.228])g.block([x,.368,z],[.455,.029,.064],light,b);
      for(const k of [-1,1]){
        const x=.49*k;
        g.block([x,.225,z],[.126,.434,.103],honey,b);
        g.block([x,.075,z],[.148,.069,.115],block,b);
        g.block([x,.415,z],[.15,.058,.116],light,b);
        if(g.mid){
          g.block([x,.283,z],[.134,.025,.11],light,b);
          for(const j of [1,-1]){
            const zz=z+j*.052;
            g.patch([x-.05,.299,zz],[x+.05,.299,zz],[x+.05,.393,zz],[x-.05,.393,zz],rose,rectangle(1,1),j<0);
          }
          g.block([x,.454,z],[.114,.023,.097],blue,b);
        }
        g.turn([x,.445,z],[[.038,0],[.049,.026],[.032,.053],[.004,.088]],g.count(14,9,5),gilt);
        if(g.fine){
          g.ring([x,.487,z],.04,.004,gilt,14);
          g.ball([x,.536,z],[.014,.016,.014],gilt);
        }
      }
      if(g.mid){
        g.block([0,.337,z],[.095,.148,.092],honey,b);
        g.block([0,.407,z],[.112,.028,.096],light,b);
        g.patch([-.039,.314,z+.0465],[.039,.314,z+.0465],[.039,.39,z+.0465],[-.039,.39,z+.0465],rose,rectangle(1,1));
        g.ball([0,.45,z],[.035,.039,.035],gilt,g.fine?12:6,5);
      }
    });
  }
  function pave(a,b,rows){
    for(let i=0;i<rows;i++){
      const A=a+(b-a)*i/rows,B=a+(b-a)*(i+1)/rows;
      const n=g.fine?(i%2===0?3:4):1;
      for(let j=0;j<n;j++){
        const s=j*.39/n-.195,t=(j+1)*.39/n-.195;
        const c=dark(light,.91+.11*g.rand());
        const P=(u,v)=>[u,bridgeLevel(u)+.0005,v];
        g.patch(P(A,s),P(B,s),P(B,t),P(A,t),c,null,true);
        if(g.fine){
          g.beam(P(A,s),P(B,s),.0025,.0017,joint);
          g.beam(P(A,s),P(A,t),.0025,.0022,joint);
        }
      }
    }
  }
  pave(-edge,-span,g.count(4,3,1));pave(-span,span,g.count(9,5,1));pave(span,edge,g.count(4,3,1));
  if(g.mid){
    // A slim standard tied to the outer parapet, with a returned hem.
    g.post([.257,.36,-.227],[.257,.731,-.227],.008,brown,9,.006);
    g.post([.242,.694,-.227],[.465,.694,-.227],.006,gilt,8);
    g.ball([.257,.738,-.227],[.014,.022,.014],gilt,9,5);
    const fabric=crest(panel(chart.banner,.72,0)),n=g.fine?10:4;
    for(let i=0;i<n;i++){
      const s=i/n,t=(i+1)/n;
      const p=(u,v)=>[.269+.185*u,.52+.17*v+.015*Math.cos(6*u)*(1-v),-.225+.008*Math.sin(u*11+v*.74)];
      const args=[p(s,0),p(t,0),p(t,1),p(s,1),fabric,rectangle(t-s,1,s)];
      g.patch(...args);g.patch(...args,true);
      if(g.fine)g.post(p(s,0),p(t,0),.002,gilt,5);
    }
  }
  return g;
}

const tree=finish(0x83624a,'palm',.414),cut=finish(0xd2ad7f,'endgrain',1,.84);
const fibre=finish(0xa98250,'linen',.068);
export function felled(level,log){
  const g=new Bench(level,272),n=g.count(36,18,9);
  const height=log?.937:.129,r=log?.131:.137;
  function stump(){
    const rows=log?g.count(14,7,3):g.count(5,3,2);
    const side=Array.from({length:rows+1},(_,i)=>{
      const f=i/rows;
      return [(log?1.044-.14*f:1.12-.182*f)*r,f*height];
    });
    const warp=([x,y,z],a,k)=>{
      const rim=k===rows||k===0&&log;
      const scar=.025*Math.sin(3*a+41*y)+.027*Math.sin(6*a-19*y)+.018*Math.cos(8*a);
      const scale=1+scar+(rim?.017:.006)*Math.cos(29*a+5*y);
      const scratch=rim?.004*Math.sin(19*a)+.003*Math.cos(11*a):.004*Math.sin(7*a+22*y);
      const kink=log?.006*Math.sin(y*7):0;
      return [x*scale+kink,y+scratch,z*scale];
    };
    g.turn([0,0,0],side,n,tree,{close:true,top:cut,bottom:cut,warp,
      uv:(u,k)=>[u*tree.tile*2,side[k][1]]});
    if(g.mid){
      // Fractured, fibrous remnants are attached to the bark, each
      // tapered and turned slightly down towards the previous scar.
      const count=log?g.count(82,15):g.count(17,9);
      for(let j=0;j<count;j++){
        const f=.07+g.rand()*.84,y=f*height,a=j*2.39996+.35*g.rand();
        const rad=r*(log?1.044-.14*f:1.12-.182*f);
        const point=(u,v,R)=>warp([rad*Math.cos(u)*R,v,-rad*Math.sin(u)*R],u,-1);
        const dx=.038+.121*g.rand(),len=.011+g.rand()*.018;
        const A=point(a-dx,y,1.005),B=point(a,y-len,.97),C=point(a+dx,y,1.008);
        const D=point(a,y+len*.48,1.029+g.rand()*.048),E=point(a-dx*.3,y+len,.978);
        const M=dark(tree,.81+.54*g.rand());
        g.face([A,B,D],M);g.face([D,B,C],M);
        g.face([A,D,E],dark(M,1.14));g.face([D,C,E],dark(M,1.14));
      }
      for(const sign of log?[1,-1]:[1]){
        const Y=sign===1?height:0,R=sign===1?(log?.904:.938):1.044;
        for(let j=0;j<12;j++){
          const a=j*tau/12,h=Y+sign*(.005+.011*g.rand());
          const p=(u,y,k)=>[Math.cos(u)*r*R*k,y,-Math.sin(u)*r*R*k];
          const A=p(a,Y-sign*.012,1),B=p(a+.054,Y-sign*.012,1),C=p(a+.035,h,.993);
          g.face([A,B,C],fibre,null,sign<0);
        }
      }
    }
  }
  if(log)g.transform([-height*.5,.135,0],[0,0,-pi/2],1,stump);
  else{
    stump();
    if(g.mid)for(let i=0;i<11;i++){
      const a=i*tau/11;
      g.at([0,0,0],a,()=>g.tube([[.12,.068,0],[.143,.027,0],[.163,-.009,0]],[.018,.018,.009],dark(tree,.84),6));
    }
  }
  return g;
}

export function palisade(level,arm){
  const g=new Bench(level,594),wood=finish(0x95623b,'timber',.283),heart=finish(0xdcaf72,'oak',.32);
  const tar=finish(0x573722,'timber',.21),rope=finish(0xd0a868,'wicker',.19);
  const n=g.count(11,8,5);
  function point(x,z,h,r){
    const shift=g.rand()*.31,grain=dark({...wood,v:shift},.79+g.rand()*.29);
    const blade=dark(heart,.71+g.rand()*.24);
    const off=()=>g.rand()*.017-.009;
    const dx=off(),dz=off();
    const profile=g.mid?[[r*1.08,-.071,tar],[r*1.02,.08],[r,.67],[r*.957,h,blade],[0,h+.166]]:
      [[r,-.07],[r,h,blade],[0,h+.161]];
    g.turn([x,0,z],profile,n,grain,{angle:7*shift,warp:([X,Y,Z],a,k)=>{
      const chip=k===profile.length-2?.019*Math.sin(4*a+shift*12):0;
      return [X+dx*Y,Y+chip,Z+dz*Y];
    },uv:(u,k)=>[(u-(k===profile.length-1?.5/n:0))*tau*r,profile[k][1]]});
    if(g.fine&&!arm){
      for(const y of [.23,.76]){
        g.ring([x+dx*y,y,z+dz*y],r*1.016,.005,rope,12,4);
        g.ring([x+dx*y,y+.012,z+dz*y],r*1.016,.005,rope,12,4);
      }
    }
  }
  if(arm){
    for(let i=0;i<3;i++)point(.129+i*.148,0,.878+g.rand()*.115,.076);
    for(const y of [.25,.648]){
      g.block([.25,y,.077],[.5,.054,.045],tar,g.fine?.003:0);
      if(g.mid)for(let i=1;i<=2;i++){
        const x=.129+i*.148;
        for(const s of [-1,1])g.post([x-s*.048,y+.041,.106],[x+s*.048,y-.04,.106],.0065,rope,5);
      }
    }
  }else{
    for(let i=0;i<5;i++){
      const a=tau*i/5;
      point(.105*Math.cos(a),.105*Math.sin(a),.898+g.rand()*.11,.067);
    }
    point(0,0,1.036,.051);
    for(const y of [.244,.678])g.ring([0,y,0],.166,.013,rope,g.count(19,12,8),g.count(6,4,3));
  }
  return g;
}
