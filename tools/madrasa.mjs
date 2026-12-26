import { pi,tau,dark,finish,rectangle } from './meshcraft.mjs';
import { limestone,brick,clay,coping,plaster,stone,floor,blue,teal,screen,gate,braid,vine,
  rosette,mosaic,scroll,banner,rug,vault,tablet,paving,finial,drum,dome,pishtaq,
  gallery,stringCourse } from './iwan.mjs';
import { brass,bronze,cedar } from './market.mjs';
import { precincts } from '../src/precincts.js';

function cupola(g,r,h){
  const n=g.count(48,24,16);
  g.transform([0,0,0],null,[r,h,r],()=>{
    const courses=[[.93,0],[.93,.16,limestone],[.976,.19],[.94,.235],
      [.871,.267],[.874,.573],[.91,.614],[.91,.714,coping],[.945,.755,blue],[.945,.836,teal],[.918,.877]];
    g.turn([0,0,0],courses,n,brick,{close:true});
    drum(g,.93,.615,.134,vine,n,8);
    if(g.mid){
      const size=g.fine?.019:.028;
      for(let j=0;j<12;j++)g.at([0,.287,0],tau*(j+.5)/12,()=>{
        g.at([0,0,.941],0,()=>vault(g,.292,.283,.052,{mat:plaster,front:teal,back:screen,
          steps:g.count(4,2),start:.122,end:.25,trim:g.fine?coping:null}));
        if(g.fine)g.block([0,.008,.91],[.337,.036,.11],coping);
      });
      for(const y of [.612,.76])g.ring([0,y,0],.933,size,brass,n,4);
    }
    g.at([0,.865,0],0,()=>dome(g,.96,1.035,{ribs:28,repeats:7,mould:.06}));
  });
}

function minaret(g){
  const sides=g.count(32,16,10);
  const pieces=[
    [.276,0],[.266,.215,limestone],[.248,.259],[.226,.34],
    [.182,3.941,limestone],[.194,4.0,teal],[.212,4.08,blue],[.239,4.15,limestone],
    [.276,4.192],[.278,4.254],[.177,4.278],[.18,4.763],[.221,4.851],[.222,4.885,teal],[.253,4.92,blue],[.235,4.968]
  ];
  g.turn([0,0,0],pieces,sides,brick,{close:true});
  // Separate repeating barrel charts for the slowly tapering shaft.
  const R=y=>.226-(y-.34)*.044/3.601;
  for(let i=0;i<5;i++){
    const y=.385+i*.706;
    drum(g,R(y)+.002,y,.64,i%2?mosaic:scroll,sides,2,R(y+.64)+.002);
    if(g.mid)g.turn([0,0,0],[[R(y)+.009,y-.024],[R(y)+.009,y+.023]],sides,i%2?teal:limestone);
  }
  drum(g,.251,4.891,.071,vine,sides,4);
  if(g.mid){
    for(let i=0;i<8;i++){
      g.at([0,4.278,0],i*pi/4,()=>{
        g.at([0,0,.226],0,()=>vault(g,.178,.49,.032,{mat:limestone,back:screen,start:.25,end:.422,steps:g.count(5,3)}));
        if(g.fine)g.post([-.085,0,.22],[-.085,.46,.22],.018,coping,7);
      });
    }
    if(g.fine)for(let k=0;k<16;k++)g.at([0,4.18,0],k*pi/8,()=>{
      g.post([.229,0,0],[.22,-.093,0],.032,limestone,4,.013);
    });
  }
  g.at([0,4.958,0],0,()=>dome(g,.237,.342,{ribs:12,repeats:3}));
  g.post([0,5.291,0],[0,5.51,0],.021,brass,7,.009);
  if(g.mid)g.ball([0,5.462,0],[.031,.051,.031],brass,9,6);
}

function outside(g,len){
  const n=Math.max(2,Math.round(len/.976));
  const w=len/n;
  g.block([0,.18,.014],[len,.36,.15],stone);
  g.block([0,.372,.042],[len,.061,.14],coping);
  g.block([0,1.34,.005],[len,.072,.126],limestone);
  stringCourse(g,0,2.273,.064,len,.143,vine);
  for(let k=0;k<n;k++){
    const x=(k+.5)*w-len/2;
    g.at([x,.393,.041],0,()=>{
      g.block([-w/2,.987,.002],[.123,2.03,.166],limestone);
      if(g.mid)g.block([-w/2,.977,.097],[.051,1.874,.036],teal);
      for(const y of [.12,1.003]){
        g.at([0,y,.055],0,()=>{
          vault(g,.575*w,.754,.083,{mat:clay,front:brick,soffit:blue,back:screen,
            start:.377,end:.683,steps:g.count(6,3,2),trim:g.mid?teal:null,edging:.024});
          if(g.fine){g.block([0,.02,0],[.66*w,.05,.077],limestone);}
        });
      }
      if(g.fine)tablet(g,0,1.77,.028,.147,.147,rosette);
    });
  }
}
function wing(g,side){
  const len=5.39;
  const x=3.118*side;
  g.block([3.139*side,1.225,.94],[.976,2.45,len],brick);
  g.block([x,2.458,.94],[1.434,.16,len+.028],limestone);
  g.at([side*2.381,0,.94],-pi/2*side,()=>{
    for(const k of [0,1])g.at([0,k*1.16+.053,0],0,()=>gallery(g,len,6,1.145,.25,{window:k===1,balcony:k===1}));
    for(const y of [1.148,2.3])stringCourse(g,0,y,.04,len,.135,braid,8);
    g.block([0,2.548,-.028],[len,.096,.083],coping);
  });
  g.at([3.614*side,0,.94],pi/2*side,()=>outside(g,len));
  g.at([x,2.566,.94],side*pi/2,()=>{
    paving(g,0,0,0,len,1.386,floor,.378);
    // Keep the rain gutter and coping level over the recessed arcade.
    for(const z of [-.657,.657])g.block([0,.024,z],[len,.102,.083],coping);
    if(g.mid)for(let k=0;k<8;k++){
      const u=(k-3.5)*len/8;
      g.block([u,.063,.653],[.187,.183,.118],limestone);
      if(g.fine){
        g.block([u,.137,.653],[.21,.046,.128],coping,.006);
        g.post([u,.026,.612],[u,.026,.811],.027,stone,7);
      }
    }
  });
  g.at([3.02*side,0,3.679],0,()=>{
    g.block([0,1.29,-.107],[1.245,2.58,.22],limestone,.012);
    tablet(g,0,.23,.008,1.036,2.235,scroll,1,2);
    g.at([0,.256,.108],0,()=>vault(g,.875,2.081,.086,{mat:teal,front:dark(mosaic,.84),back:gate,start:1.04,end:1.74,trim:coping,edging:.031}));
    g.block([0,.093,0],[1.263,.188,.104],coping);
    g.block([0,2.539,0],[1.25,.126,.113],coping);
  });
}

function basin(g){
  const {x,y,z,w,d}=precincts.madrasa.water[0];
  g.block([x,y-.082,z],[w+.03,.062,d+.03],teal);
  for(let i=0;i<4;i++){
    const len=(i%2?d:w),gap=i%2?w:d;
    g.at([x,0,z],pi*i/2,()=>{
      g.block([0,.235,gap*.5+.039],[len+.16,.173,.082],limestone,.011);
      g.block([0,.318,gap*.5+.039],[len+.175,.04,.113],coping,.006);
      if(g.mid)stringCourse(g,0,.198,gap*.5+.09,len+.136,.087);
    });
  }
}
function plantBox(g,x,z){
  const soil=finish(0x865637,'adobe',.19);
  g.block([x,.205,z],[.535,.125,.535],soil);
  for(let j=0;j<4;j++)g.at([x,0,z],pi*j/2,()=>{
    g.block([.029,.212,.292],[.594,.159,.059],limestone,g.fine?.007:0);
    if(g.mid){
      g.block([.031,.288,.292],[.6,.035,.069],coping);
      tablet(g,0,.18,.323,.4,.082,vine);
    }
  });
}
function school(g){
  // Rear range and the main teaching hall, set behind the taller portal.
  g.block([0,1.291,-2.878],[7.239,2.582,1.666],brick);
  g.block([0,2.517,-2.803],[7.345,.157,1.902],limestone);
  g.at([0,0,-3.695],pi,()=>outside(g,7.23));
  for(const s of [-1,1]){
    g.block([s*3.018,1.205,-1.89],[1.2,2.41,.349],brick);
    g.at([3.615*s,0,-2.87],pi*.5*s,()=>outside(g,1.74));
    g.at([1.98*s,0,-1.746],0,()=>{
      for(const j of [0,1])g.at([0,.05+j*1.16,0],0,()=>gallery(g,.902,1,1.14,.294,{window:j===1,balcony:j===1}));
      stringCourse(g,0,2.331,.032,.903,.134,braid);
    });
    g.at([s*2.478,2.541,-2.741],0,()=>cupola(g,.832,.848));
  }
  g.block([0,3.004,-2.713],[2.665,.945,1.831],brick,.035);
  for(let k=0;k<4;k++){
    const w=k%2?1.833:2.665;
    g.at([0,0,-2.713],k*pi*.5,()=>{
      stringCourse(g,0,3.237,k%2?1.344:.932,w,.172);
      if(k===2)for(let i=-1;i<=1;i++)tablet(g,i*.795,2.65,.932,.55,.548,rosette);
    });
  }
  g.at([0,3.318,-2.685],0,()=>cupola(g,1.114,1.132));
  g.block([0,.1345,-1.661],[3.128,.281,.816],stone,g.mid?.012:0);
  paving(g,0,.282,-1.678,2.06,.711,limestone,.261);
  g.at([0,.282,-1.266],0,()=>pishtaq(g,2.951,3.494,.715));
  for(let j=0;j<3;j++)g.block([0,.047*(j+1),-.972-.113*j],[2.16-j*.104,.094*(j+1),.708-.064*j],floor,.012);
  if(g.mid)for(const s of [-1,1])g.at([s*.521,.282,-1.541],0,()=>{
    g.post([0,0,0],[0,.336,0],.012,brass,6);
    g.turn([0,0,0],[[.117,0],[.081,.091],[.103,.14],[.109,.302],[.133,.323],[.133,.375],[0,.468]],12,bronze);
    drum(g,.116,.147,.162,screen,12,4,.121);
  });
}

export function madrasa(g){
  g.block([0,.058,0],[7.84,.116,7.84],stone,g.mid?.019:0);
  paving(g,0,.15,0,7.74,7.74,limestone,.433);
  g.at([0,.15,0],0,()=>{
    school(g);
    for(const s of [-1,1]){
      wing(g,s);
      for(const z of [-3.519,3.455])g.at([s*3.481,0,z],0,()=>minaret(g));
    }
  });
  basin(g);
  for(const [x,z] of precincts.madrasa.trees)plantBox(g,x,z);
  for(const s of [-1,1]){
    const x=s*2.039;
    for(const z of [-.71,.66,2.03]){
      g.patch([x-.213,.157,z+1.24],[x+.213,.157,z+1.24],[x+.213,.157,z],[x-.213,.157,z],
        rug,rectangle(1,1).map(([x,y])=>[y,x]));
    }
    if(g.mid){
      g.at([s*2.309,.15,2.81],-s*.41,()=>{
        g.post([0,0,0],[0,2.098,0],.021,cedar,8);
        finial(g,2.09,.044);
        g.post([-.274,2.012,0],[.274,2.012,0],.017,brass,7);
        g.block([0,1.744,0],[.511,.535,.026],blue);
        for(const a of [0,pi])g.at([0,1.493,0],a,()=>tablet(g,0,0,.014,.489,.51,banner));
      });
    }
  }
  for(const z of [3.265,3.493,3.718])g.block([0,.156,z],[3.863,.022,.071],dark(stone,1.11));
}
