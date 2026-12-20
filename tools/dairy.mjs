import { Bench,pi,tau,finish,dark,rectangle } from './meshcraft.mjs';
import { limestone,plaster,clay,coping,wood,stone,shade,screen,banner,tablet } from './iwan.mjs';
import { honey,cedar,brass,bronze,crate,pot } from './market.mjs';
import { goatBody,goatHead } from './livestock.mjs';
import { yard,trough,herd,collar,graze } from '../src/herd.js';
import { Euler } from 'three';

const beam=finish(0x87512a,'timber',.32,.72),cut=finish(0xc39561,'endgrain',1,.84);
const whitewash=finish(0xe3b883,'adobe',.784,.88),base=finish(0xa87e54,'rock',.493,.79);
const rope=finish(0xca9e61,'rope',.068,.74);
const straw=finish(0xe1b45d,'reed',.538,.91),grass=finish(0xa19a44,'reed',.362,.78);
const earth=finish(0xcaa16b,'dirt',.713,.94);

function rail(g,a,b,r,m=beam){
  g.post(a,b,r,m,g.count(10,7,5),r*.895,cut);
}
function tie(g,x,y,z,r){
  if(g.fine)for(const d of [-.013,0,.013])g.ring([x,y+d,z],r,.007,rope,10,5);
  else if(g.mid)g.post([x,y-.017,z],[x,y+.017,z],r+.007,rope,7);
}
function footing(g,length,height){
  // Broken stone in two offset lifts beneath the mud plaster.
  if(!g.mid){
    g.block([0,height*.5,0],[length,height,.224],base);
    return;
  }
  for(let j=0;j<2;j++){
    const count=Math.round(length/.183)+j;
    const w=length/count;
    for(let i=0;i<count;i++){
      const d=.203+g.rand()*.039;
      const y=(j+.5)*height/2;
      g.transform([(i+.5-count*.5)*w,y,0],[(g.rand()-.5)*.084,0,(g.rand()-.5)*.081],1,()=>{
        g.block([0,0,0],[w*1.011,height*.519,d],dark(base,.818+g.rand()*.437),g.fine?.024:.009);
      });
    }
  }
}

function hut(g){
  g.block([0,.777,0],[1.032,1.554,.97],whitewash,.036);
  for(let i=0;i<4;i++)g.at([0,0,0],i*pi/2,()=>{
    const r=i%2?.46:.418;
    g.at([0,0,r],0,()=>footing(g,i%2?.888:1.04,.225));
    g.block([0,1.493,r+.049],[1.036,.138,.087],plaster,g.fine?.021:0);
    if(i%2||i===2){
      const x=i===1?.194:-.154;
      for(let j=-1;j<2;j++){
        const u=x+j*.134;
        tablet(g,u,1.119,r+.068,.074,.143,shade);
        if(g.mid)g.block([u,1.271,r+.057],[.108,.048,.077],wood,.006);
      }
    }
  });
  const n=g.count(8,6,4);
  for(let i=-3;i<=3;i++){
    const x=i*.137;
    g.post([x,1.372,-.56],[x,1.365,.577],.037,dark(beam,.89+.18*g.rand()),n,.035,cut);
  }
  g.block([0,1.556,0],[1.076,.071,1.018],plaster,g.fine?.023:0);
  g.block([0,1.593,0],[.945,.013,.88],dark(earth,.89));
  if(g.fine){
    for(let k=0;k<37;k++){
      const a=g.rand()*pi,r=g.rand()*.392,s=.015+g.rand()*.044;
      g.ball([Math.cos(a)*r,1.598,Math.sin(a)*r],[s,s*.321,s*.65],clay,6,4);
    }
  }
  g.at([.047,0,.492],0,()=>{
    const width=.448,h=.903;
    g.block([0,h*.5,.014],[.498,h,.056],shade);
    for(let i=0;i<6;i++)g.block([(i-2.5)*width/6,.457,.053],[width/6-.003,h,.026],
      dark(beam,.886+g.rand()*.29),g.fine?.002:0);
    for(const s of [-1,1])g.block([s*.263,.453,.039],[.063,.908,.098],cedar,g.fine?.009:0);
    for(const y of [.136,.702,.944]){
      g.block([0,y,.077],[y>.9?.702:.46,.069,.043],dark(wood,.811),g.fine?.008:0);
      if(g.fine)for(const x of [-.188,-.037,.037,.188])
        g.post([x,y,.098],[x,y,.11],.012,bronze,7);
    }
    g.block([0,.037,.119],[.598,.074,.292],limestone,g.fine?.014:0);
    if(g.mid){
      g.block([.009,.489,.084],[.104,.097,.023],cedar);
      g.transform([.028,.45,.115],[pi*.5,0,0],1,()=>g.ring([0,0,0],.035,.007,brass,10,5));
      g.post([.025,.483,.088],[.025,.483,.116],.013,brass,7);
      tablet(g,0,1.04,.018,.213,.217,screen);
      g.block([0,1.019,.024],[.288,.045,.086],limestone,.005);
    }
    g.post([.311,1.245,.071],[.536,1.245,.071],.013,cedar,7);
    g.beam([.346,1.24,-.009],[.362,1.245,.071],.021,.021,honey);
    tablet(g,.422,.934,.072,.191,.312,banner);
  });
}

function shelter(g){
  const n=g.count(9,6,4);
  g.block([-.486,.667,-1.301],[1.795,1.334,.152],whitewash,g.mid?.022:0);
  g.at([-.489,0,-1.303],0,()=>footing(g,1.82,.262));
  g.at([-1.29,0,-.833],pi/2,()=>{
    g.block([0,.544,0],[1.029,1.088,.139],whitewash,g.mid?.019:0);
    for(const s of [-1,1]){
      g.patch([-.514,1.087,.069*s],[.514,1.087,.069*s],[.514,1.315,.069*s],[-.514,1.11,.069*s],whitewash,null,s<0);
    }
    g.beam([-.514,1.102,0],[.514,1.316,0],.094,.157,whitewash,.009);
    footing(g,1.14,.229);
  });
  for(const x of [-1.277,-.49,.29]){
    const z=-.257;
    rail(g,[x,0,z],[x,1.111,z],.05);
    if(g.mid){
      for(const side of [-1,1]){
        if(x<-1&&side===-1||x>0&&side===1)continue;
        rail(g,[x,.774,z],[x+side*.247,1.048,z],.031);
      }
      rail(g,[x,.78,z],[x,1.087,-.638],.033);
      tie(g,x,.84,z,.049);
      tie(g,x,.11,z,.053);
    }
  }
  rail(g,[-1.398,1.028,-.257],[.371,1.028,-.257],.051);
  g.transform([-.519,1.239,-.763],[.204,0,0],1,()=>{
    for(let i=-5;i<=5;i++){
      const x=i*.162;
      g.post([x,-.062,-.667],[x,-.068,.689],.042,beam,n,.038,cut);
    }
    const w=1.798;
    g.block([0,0,0],[w,.078,1.22],dark(straw,.71));
    const bundles=g.count(41,17,7);
    for(let i=0;i<bundles;i++){
      const width=w/bundles,x=(i+.5)*width-w*.5,z=.623+.061*g.rand();
      const left=x-width*.51,right=x+width*.51;
      const tint=dark(straw,.811+g.rand()*.22);
      const h=.053+g.rand()*.018;
      g.patch([left,h,z],[right,h,z],[right,h,-.624],[left,h,-.624],
        tint,rectangle(width,1.271,g.rand()*.25,g.rand()*.061));
      g.patch([left,-.034,z],[right,-.034,z],[right,h,z],[left,h,z],dark(straw,.749));
      for(const s of [-1,1]){
        const u=s===-1?left:right;
        g.patch([u,-.039,z],[u,-.039,-.621],[u,h,-.621],[u,h,z],tint,null,s<0);
      }
      if(g.fine)for(let k=0;k<10;k++){
        const u=x+(g.rand()-.5)*width;
        const b=z-.025+g.rand()*.071;
        const colour=dark(straw,.75+.33*g.rand());
        const end=-.035-g.rand()*.108;
        const path=[[u,h+.002,b-.254],[u+.003,h+.001,b-.073],[u+.004,.039,b],[u+.009,end,b+.03+g.rand()*.04]];
        const v=u+.017*(g.rand()-.5);
        g.tube([[v,h,-.624],[v+.002,h+.004,-.24],[v-.003,h+.003,.172],[u,h+.004,b-.123]],
          .004,dark(colour,.77+g.rand()*.42),4);
        g.tube(path,[.0051,.0055,.0048,.0029],colour,4);
      }
    }
    for(const z of [-.46,-.106,.201,.524]){
      rail(g,[-.931,.077,z],[.924,.077,z],.023,cedar);
      if(g.mid)for(const x of [-.818,-.324,.152,.807]){
        g.tube([[x,.038,z-.041],[x,.094,z-.023],[x+.009,.107,z],[x,.084,z+.022],[x,.042,z+.036]],.0067,rope,5);
      }
    }
    if(g.mid)for(let i=-2;i<=2;i++){
      const x=i*.414;
      g.tube([[x,-.047,-.612],[x,.073,-.636],[x,.102,-.461],[x,.104,.528],[x,.067,.642],[x,.053,.69],[x,-.062,.653],[x,-.083,.511]],.009,rope,6);
    }
  });
}

function fence(g,w,count,gate=false){
  const n=g.count(8,6,5);
  for(let i=0;i<=count;i++){
    const x=(i/count-.5)*w;
    const h=.373+g.rand()*.061,t=.019*(g.rand()-.5);
    rail(g,[x,0,0],[x+t,h,.01],.035);
    if(g.mid){
      tie(g,x+t,.309,.007,.035);
      tie(g,x,.111,.003,.035);
    }
    if(i===count)continue;
    const span=w/count;
    if(gate&&i===(count-1)/2){
      for(const s of [-1,1])g.block([s*(span*.5-.043),.223,0],[.039,.379,.034],beam);
      for(const y of [.09,.203,.335])g.block([0,y,.031],[span-.054,.069,.036],honey,g.fine?.005:0);
      g.beam([.204,.082,.046],[-.204,.351,.046],.045,.04,beam,g.fine?.004:0);
      if(g.mid){
        g.block([-.21,.306,.026],[.128,.032,.054],cedar,g.fine?.003:0);
        for(const y of [.086,.305])g.post([.212,y,.032],[.212,y,.068],.015,brass,n);
      }
    }else{
      for(const [k,y] of [0,.101,.207].entries()){
        const a=g.rand()*.027+.089+y,b=g.rand()*.026+.088+y;
        const depth=k%2?-.031:.031;
        const tint=dark(honey,.814+g.rand()*.29);
        g.post([x-.05,a,depth],[x+span+.039,b,depth],.023,tint,n,.021,cut);
        if(g.fine&&k!==1){
          g.tube([[x-.028,a+.021,.047],[x+.021,a+.021,.06],[x+.034,a,.027],
            [x+.033,a-.026,-.012],[x,a-.039,-.042],[x-.027,a-.019,-.026],
            [x-.025,a-.018,.04],[x+.028,a+.021,.053]],.0048,rope,5);
        }
      }
    }
  }
}

function basin(g){
  const [x,,z,w,d]=trough;
  g.at([x,0,z],0,()=>{
    const h=.171;
    g.block([0,.045,0],[w+.108,.086,d+.087],dark(base,.69),.007);
    for(const dir of [-1,1]){
      g.at([0,0,dir*(d*.5+.021)],0,()=>{
        g.block([0,h*.5-.005,0],[w+.069,h-.009,.039],base);
        const count=g.count(6,4,1);
        for(let i=0;i<count;i++){
          const dx=(w+.085)/count;
          g.block([(i+.5-count*.5)*dx,h-.035,0],[dx-.002,.066,.049],dark(limestone,.83+.17*g.rand()),g.mid?.005:0);
        }
      });
      g.block([dir*(w*.5+.021),h*.5,0],[.049,h,d],limestone,g.mid?.007:0);
    }
  });
}
function strawBales(g){
  for(const [x,y,z] of [[-.227,0,-1.006],[-.186,0,-.667],[-.202,.239,-.859]]){
    g.at([x,y,z],g.rand()*.043-.021,()=>{
      g.block([0,.121,0],[.704,.244,.326],dark(straw,.924),.029);
      for(const x of [-.205,.205])g.transform([x,.122,0],[0,0,pi/2],1,()=>{
        g.block([0,0,0],[.251,.021,.329],rope,.003);
      });
      if(g.fine){
        for(let i=0;i<37;i++){
          const x=(g.rand()-.5)*.546,y=.024+g.rand()*.189,z=.164+g.rand()*.002;
          g.post([x,y,z],[x+.095,y+.014*(g.rand()-.5),z+.003],.003,dark(straw,.822+.26*g.rand()),4);
        }
      }
    });
  }
}
function ground(g){
  g.block([0,yard*.5,0],[2.835,yard,2.822],earth,.009);
  if(!g.mid)return;
  // Sparse hay and stones, with bare tracks through the gate.
  for(let k=0;k<g.count(157,27);k++){
    const x=(g.rand()-.5)*2.631,z=g.rand()*1.969-.648;
    if(z<-.293&&x>.382||Math.abs(x-trough[0])<.347&&Math.abs(z-trough[2])<.226)continue;
    if(g.rand()>.43){
      const size=g.rand()*.107+.034;
      g.at([x,yard+.003,z],tau*g.rand(),()=>g.post([-size*.5,0,0],[size*.5,0,.005],.0029,
        dark(straw,.811+g.rand()*.222),4,.002));
    }else{
      const s=.008+g.rand()*.033;
      g.ball([x,yard-.004,z],[s,s*.683,s*.764],dark(base,.892+.337*g.rand()),6,3);
    }
  }
  for(const [x,z,r] of [[1.229,.636,.146],[-1.222,.83,.116],[-1.247,.15,.142],[.578,-.159,.088],
    [-.574,1.193,.104],[.814,1.128,.121],[.341,.335,.113],[.059,-.248,.074]]){
    for(let i=0;i<g.count(21,8);i++){
      const a=i*2.39,b=.35+g.rand()*.91;
      const m=dark(grass,.631+.46*g.rand());
      g.at([x,yard,z],a,()=>{
        const A=[-.011,0,.034],B=[.011,0,.034],C=[.007,b*r*.65,.063],
          D=[-.007,b*r*.65,.063],E=[.003,b*r,.081+g.rand()*.049];
        for(const flip of [true,false]){
          g.patch(A,B,C,D,m,null,flip);
          g.face([D,C,E],m,null,flip);
        }
      });
    }
  }
}
function animals(level,elements){
  const body=new Bench(level,902);
  herd.forEach((animal,index)=>{
    const {x,z,yaw,size,coat}=animal;
    body.transform([x,yard,z],[0,yaw,0],size,()=>goatBody(body,coat));
    if(level<2){
      const head=new Bench(level,921+index);
      goatHead(head,coat);elements['head'+index+level]=head;
    }else{
      const rotation=new Euler();
      graze(rotation,index,0);
      body.transform(collar(animal),rotation.toArray().slice(0,3),size,()=>goatHead(body,coat));
    }
  });
  elements['herd'+level]=body;
}
export function goatfarm(g,elements){
  ground(g);
  g.at([0,yard,0],0,()=>{
    shelter(g);
    g.at([.844,0,-.887],0,()=>hut(g));
    strawBales(g);
    basin(g);
    g.at([0,0,1.329],0,()=>fence(g,2.655,5,true));
    g.at([-1.326,0,.514],pi*.5,()=>fence(g,1.606,3));
    g.at([1.325,0,.455],-pi*.5,()=>fence(g,1.741,4));
    if(g.mid){
      g.at([.42,0,-.188],.192,()=>pot(g,'jar'));
      g.at([1.132,0,-.176],-.13,()=>crate(g,true));
      g.at([1.132,.016,-.176],-.13,()=>pot(g,'pot'));
    }
  });
  animals(g.level,elements);
}
