// Historical interpretations at strategy-game scale. Rebuild the game
// meshes with tools/bake-monuments.mjs. +Z is the front of each facade.
import * as T from 'three';
import {block,round,face,turn,diamond} from '../src/architecture.js';
import {merge} from '../src/render-models.js';
const pi=Math.PI;
const pale=0xffdeb1,plaster=0xe5b686,clay=0xcc894e,dark=0x683824,inside=0x311d1c,
  brass=0xe3aa3e,ivory=0xffedc4,lapis=0x163f78,indigo=0x172956,sky=0x279cb4,
  teal=0x1bc8bd,red=0xb04027,ash=0x806344,cypress=0x355b39;
const brick=i=>[0xc68345,0xd09559,0xd99d60,0xe2a95c,0xd7823a,0xe1ad71,0xe4b575][Math.abs(i*13+1)%7];
const stone=i=>[0xd7b180,0xe3ba89,0xe1bc93,0xd4a974,0xcab088,0xd9bf90][Math.abs(13*i)%6];
const ring=(r,i,n,fn)=>turn(fn(i),Math.sin(i*2*pi/n)*r,Math.cos(i*2*pi/n)*r,2*pi*i/n);
const spin=(p,x,z,n,r,fn)=>{for(let i=0;i<n;i++)p.push(...turn(ring(r,i,n,fn),x,z));};
const dome=(c,x,y,z,r,h,lod,small=false)=>{
  const n=small?[12,8,6][lod]:[40,24,12][lod];
  const g=new T.SphereGeometry(r,n,n/2,0,2*pi,0,pi/2);
  return {g,c,p:[x,y,z],s:[1,h/r,1]};
};
function rod(c,a,b,r,n=6){
  const A=new T.Vector3(...a),B=new T.Vector3(...b);
  const g=new T.CylinderGeometry(r,r,A.distanceTo(B),n);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize()));
  return {c,g,p:A.lerp(B,.5).toArray()};
}
function course(p,n,w,y,z,h,c){
  const dx=w/n;
  for(let i=0;i<n;i++)p.push(block(c(i),(i+.5-n/2)*dx,y,z,dx-.008,h,.045));
}
// Two-centred pointed arch, with a continuous extruded soffit. The profile
// interpolates between a round head and a lancet by changing its rise.
function arc(t,w,h,y=0){
  const side=Math.sign(t),a=Math.abs(t)*pi*.5;
  return [side*w*.5*Math.sin(a),y+h*(Math.cos(a)-.31*Math.sin(a)*(1-Math.sin(a)))];
}
function opening(w,top,spring,rise,depth,lod,c=plaster,edging=pale,band=.07,base=0){
  const n=[16,8,6][lod],r=w/2,x=r+band;
  const p=[block(c,-r-band*.5,base,0,band,spring-base,depth),
    block(c,r+band*.5,base,0,band,spring-base,depth)];
  const contour=[[-x,top],[-x,spring]];
  for(let i=0;i<=n;i++)contour.push(arc(2*i/n-1,w,rise,spring));
  contour.push([x,spring],[x,top]);
  p.push(face(c,contour,0,depth));
  if(lod===2)return p;
  const shell=(t,b)=>arc(t,w+2*b,rise+b,spring);
  const k=band*.93;
  for(let i=0;i<n;i++){
    const a=2*i/n-1+.003,b=2*(i+1)/n-1-.003;
    p.push(face(i%2?edging:c,[shell(a,0),shell(b,0),shell(b,k),shell(a,k)],0,depth+.045,lod===0?.002:0));
  }
  for(const a of [-1,1]){
    p.push(block(edging,a*(r+band*.5),spring-.05,0,band+.045,.055,depth+.054));
    if(!lod)p.push(block(edging,a*(r+band*.5),base+.01,0,band+.035,.074,depth+.062));
  }
  return p;
}
function finial(x,y,z,scale=1){
  return [round(brass,x,y,z,.055*scale,.14*scale,8,.014*scale),
    {g:new T.SphereGeometry(.041*scale,7,5),c:brass,p:[x,y+.128*scale,z]},
    round(brass,x,y+.155*scale,z,.029*scale,.11*scale,6,.001)];
}
function samanid(lod){
  const p=[block(dark,0,0,0,3.8,.075,3.8),block(clay,0,.074,0,3.69,.105,3.69),
    block(0xa4572b,0,.174,0,2.77,2.28,2.77),
    block(dark,0,2.454,0,3.44,.084,3.44),block(clay,0,2.534,0,3.55,.058,3.55),
    round(clay,0,2.58,0,1.58,.22,12,1.425),round(dark,0,2.789,0,1.42,.06,24),
    round(pale,0,2.842,0,1.437,.041,28),dome(0xd6914f,0,2.88,0,1.38,1.13,lod),
    ...finial(0,3.987,0,.77)];
  if(lod<2){
    // Raised circular brick courses on the crown.
    const n=lod?4:13;
    for(let i=1;i<=n;i++){
      const a=i*.45*pi/n,r=Math.cos(a)*1.38;
      p.push({g:new T.TorusGeometry(r,.012,4,lod?24:48),c:brick(i),r:[pi/2,0,0],p:[0,2.88+1.13*Math.sin(a),0]});
    }
  }
  for(let side=0;side<4;side++){
    const a=[block(inside,0,.17,1.40,1.6,1.89,.043),
      ...turn(opening(1.13,2.10,1.227,.67,.308,lod,brick(5),pale,.151,.172),0,1.545),
      block(0xb77639,0,2.082,1.499,3.28,.374,.207),block(pale,0,2.045,1.6,3.51,.055,.22)];
    for(const k of [-1,1]){
      const x=k*1.14;
      a.push(block(0x9d542d,x,.175,1.48,.913,1.888,.26),block(0xcd8448,x,.18,1.628,.746,1.85,.068));
      if(!lod){
        // Woven terracotta panels. Alternating projecting and recessed
        // bricks turn the pattern into real shadows at a grazing angle.
        for(let j=0;j<15;j++){
          for(let i=0;i<5;i++){
            const light=(i+j)%2;
            a.push(block(brick(i+3*j),x+(i-2)*.128,.237+j*.118,1.68+light*.024,light?.106:.06,.097,.076,
              [0,0,light?pi/4:0]));
            if(!light)a.push(block(pale,x+(i-2)*.128,.27+j*.118,1.721,.112,.027,.02));
          }
        }
        for(const t of [-1,1])a.push(block(brick(2),x+t*.345,.19,1.702,.042,1.84,.086));
      }else if(lod===1)for(let y=0;y<4;y++)a.push(diamond(brick(4),x,.45+y*.43,1.67,.27,.078));
    }
    if(lod<2){
      const n=8;
      for(let j=0;j<n;j++){
        const x=(j-(n-1)*.5)*.394;
        a.push(block(inside,x,2.10,1.614,.304,.341,.072),
          ...turn(opening(.246,2.45,2.26,.14,.155,1,brick(j),pale,.068,2.10),x,1.696));
      }
      for(let j=0;j<5;j++)a.push(block(0x704027,(j-2)*.188,.192,1.422,.173,1.043,.045));
      for(const h of [.38,.87,1.18])a.push(block(brass,0,h,1.471,.94,.037,.036));
      for(const x of [-.11,.11])a.push(diamond(brass,x,.654,1.47,.062,.032));
      if(!lod)for(const y of [.182,2.017,2.502])course(a,25,3.35,y,1.75,.058,brick);
    }
    a.push(round(clay,1.504,.166,1.51,.224,2.302,lod?8:16,.152),
      round(pale,1.504,2.43,1.51,.215,.205,12),
      dome(clay,1.504,2.63,1.51,.235,.198,lod,true));
    if(lod<2)a.push(...finial(1.504,2.825,1.51,.47));
    if(!lod)for(let i=0;i<14;i++)a.push(round(brick(i+2),1.504,i*.16+.245,1.51,.226-i*.005,.048,16));
    p.push(...turn(a,0,0,side*pi/2));
  }
  return p;
}

function caravanserai(lod){
  const n=lod?8:16;
  const p=[block(ash,0,0,0,6.94,.09,6.94),block(plaster,0,.085,0,6.85,.052,6.85)];
  // The barrel-vaulted winter hall closes the north side. Slit windows
  // face the steppe, a deep entrance opens towards the summer courtyard.
  p.push(block(0xc3a17e,0,.13,-2.14,6.72,1.52,2.4),
    block(ash,0,1.606,-2.14,6.81,.089,2.48),
    block(0xe4c297,0,1.693,-2.14,6.86,.125,2.52));
  for(let i=-2;i<=2;i++)p.push({
    g:new T.CylinderGeometry(.56,.56,2.33,lod===0?16:8,1,false,0,pi*2),
    c:stone(i+2),p:[i*1.25,1.541,-2.14],r:[pi/2,0,0]});
  p.push(round(ash,0,1.76,-1.98,.779,.486,n,.71),round(pale,0,2.142,-1.98,.76,.14,n),
    dome(0xbb9572,0,2.268,-1.98,.707,.568,lod),...finial(0,2.814,-1.98));
  for(const s of [-1,1]){
    p.push(block(0xcbaa7d,s*3.189,.13,1.12,.34,1.263,4.36),
      block(0xab825b,s*2.83,1.29,1.12,1.146,.092,4.36),
      block(plaster,s*2.83,1.376,1.10,1.193,.103,4.49),
      block(stone(s+5),s*2.011,.133,3.126,2.59,1.264,.43),
      block(pale,s*2.013,1.348,3.126,2.676,.139,.549));
    for(let i=0;i<5;i++){
      const z=2.76-.797*i;
      p.push(...turn(opening(.592,1.372,.811,.372,.296,lod,stone(i+2),pale,.101,.136),s*2.394,z,-s*pi/2));
      if(lod<2){
        p.push(block(inside,s*3.357,.637,z,.037,.429,.113),
          block(dark,s*3.014,.142,z,.033,.69,.384),
          block(stone(i),s*3.403,.138,z-.305,.181,1.219,.164));
        for(const y of [.26,.82,1.125])p.push(block(stone(i+1),s*3.382,y,z,.04,.031,.75));
      }
    }
    for(let i=0;i<3;i++){
      const x=s*(1.105+i*.865);
      p.push(block(stone(i+3),x,.119,3.367,.229,1.26,.195));
      if(lod<2)p.push(block(dark,x+.376*s,.79,3.348,.104,.361,.032));
      if(lod===0){
        p.push(block(inside,x,.835,-3.352,.132,.468,.023));
        for(const y of [.359,.766,1.231])p.push(block(stone(i),x,y,-3.37,.845,.054,.072));
      }
    }
    if(lod!==2)for(let i=0;i<9;i++){
      const x=s*(.87+.28*i);
      p.push(block(stone(i),x,1.476,3.122,.186,.202,.398),
        block(stone(i),s*3.216,1.476,2.687-.423*i,.29,.202,.2));
    }
    for(const z of [-3.1,3.1]){
      const h=z<0?1.87:1.55;
      p.push(round(stone(s+3),s*3.118,.128,z,.364,h,n,.255),
        round(ash,s*3.118,h-.058,z,.325,.093,n),
        round(pale,s*3.118,h+.032,z,.31,.169,n));
    }
    if(!lod){
      const inlay=[];
      for(const y of [.32,.58,1.227])course(inlay,8,2.15,y,3.347,.045,i=>stone(i+Math.round(y)));
      p.push(...turn(inlay,s*2.098,0));
      for(let j=0;j<8;j++){
        const z=2.595-j*.415;
        p.push(block(0x86553b,s*2.82,1.476,z,.664,.013,.028));
      }
    }
  }
  // An inset muqarnas gate. Offset courses and serrated stone rings
  // reduce the opening at each depth. Leave the gate passage clear.
  function gate(y,h,w,z,entrance){
    const t=entrance?2.54:2.245;
    const g=opening(w,t,y,h,.57,lod,pale,clay,.294,.13);
    for(const s of [-1,1]){
      const post=w*.5+.348;
      g.push(block(stone(2),s*post,.133,0,.194,t-.13,.68),
        block(ash,s*post,.133,.067,.265,.231,.717),
        block(stone(3),s*post,t-.096,.019,.286,.179,.761));
      if(lod<2){
        g.push(block(teal,s*post,.403,.357,.066,t-.532,.058));
        for(let i=0;i<7;i++)g.push(diamond(i%2?lapis:pale,s*post,.53+i*.237,.408,.081,.033));
        if(entrance)g.push(diamond(lapis,s*.48,2.167,.305,.242,.05),
          diamond(teal,s*.48,2.167,.337,.184,.023),diamond(brass,s*.48,2.167,.353,.088,.017));
      }
    }
    g.push(block(ash,0,t,.02,w+.974,.087,.804),block(pale,0,t+.077,.02,w+1.05,.076,.812));
    if(!entrance)g.push(block(inside,0,.131,-.276,w+.085,1.628,.092));
    if(!lod){
      for(let j=0;j<4;j++)for(let i=0;i<11-2*j;i++){
        const d=.094;
        g.push(round(stone(i+j),d*(i-5+j),1.69+j*.119+Math.abs(i-5+j)*.014,.07*j-.133,.016,.205,5,.078));
      }
      course(g,14,w+.929,t-.075,.363,.067,i=>i%2?lapis:teal);
      for(const s of [-1,1])g.push(block(brass,s*.529,.24,-.104,.056,.683,.053));
    }
    p.push(...turn(g,0,z));
  }
  gate(1.19,.86,1.12,3.04,true);
  // A pair of striped market awnings, with timber struts and a weighted hem.
  if(lod!==2)for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const z=1.84-i*.29,col=i%2?0xf9d6a1:(s===-1?red:0x287f78);
      p.push(block(col,s*1.94,1.179,z,.842,.034,.291,[0,0,s*.269]),
        block(col,s*1.544,.956,z,.035,.131,.29));
    }
    for(const z of [-.536,1.895])p.push(round(dark,s*1.564,.142,z,.035,1.006,6),
      rod(ash,[s*1.56,1.089,z],[s*2.35,1.312,z],.032));
  }
  gate(1.112,.69,1.05,-.715,false);
  // Raised kiosk at the heart of the courtyard.
  const cz=1.008;
  spin(p,0,cz,4,.485,i=>[
    ...opening(.674,1.029,.595,.312,.264,lod,stone(i),pale,.155,.13),
    block(ash,0,1.014,0,1.336,.068,.386),
    block(plaster,0,1.08,-.022,1.164,.678,.23),
    block(dark,0,1.184,.101,.286,.397,.036),
    block(pale,0,1.742,.016,1.263,.113,.311)]);
  p.push(block(0x986039,0,1.836,cz,1.332,.079,1.332),
    round(teal,0,1.897,cz,.537,.086,n),
    dome(lapis,0,1.978,cz,.515,.347,lod),...finial(0,2.306,cz,.754));
  if(lod!==2)for(let i=0;i<8;i++){
    p.push(block(stone(i),-1.534+i*.129,.136,cz,.143,.119*(i+1),.581));
  }
  if(!lod){
    for(let i=0;i<=6;i++){
      p.push(round(0xad532b,1.708+.115*(i%2),.136,-.297+i*.22,.082,.135,9,.109),
        round(0xce8144,1.708+.115*(i%2),.267,-.297+i*.22,.109,.065,9,.061),
        round(dark,1.708+.115*(i%2),.332,-.297+i*.22,.059,.011,9));
    }
    for(const x of [-1.4,1.406]){
      p.push(block(red,x,.141,2.466,.69,.012,.996));
      for(let j=0;j<3;j++)p.push(block(brass,x,.154,2.184+j*.282,.149,.007,.149,[0,pi/4,0]));
      for(const side of [-1,1])p.push(block(ivory,x+side*.277,.154,2.466,.035,.005,.914));
    }
  }
  return p;
}

function observatory(lod){
  const n=lod===0?48:lod===1?32:16;
  const p=[
    round(ash,0,0,0,2.964,.12,n),
    round(plaster,0,.115,0,2.873,.164,n,2.808),
    round(indigo,0,.27,0,2.66,1.947,n),
    round(sky,0,1.327,0,2.729,.238,n),
    round(0x98603f,0,2.211,0,2.719,.099,n),
    round(teal,0,2.308,0,2.753,.164,n),
    round(ivory,0,2.463,0,2.778,.069,n),
    round(0x965130,0,2.525,0,2.658,.029,n),
    round(0x477b88,0,2.55,0,2.407,.015,n),
    round(lapis,0,2.56,0,2.031,.02,n),
    round(plaster,0,2.577,0,1.872,.028,n)];
  if(lod===0)for(let i=0;i<32;i++){
    const a=pi*i/16;
    p.push(rod(i%4?ivory:brass,[Math.sin(a)*1.88,2.579,Math.cos(a)*1.88],
      [Math.sin(a)*2.399,2.577,Math.cos(a)*2.399],.021,5));
  }
  spin(p,0,0,24,2.663,i=>{
    const tint=i%2?teal:sky;
    const q=[block(lapis,0,.277,-.016,.715,1.057,.134),
      block(0x835131,.305,.268,.024,.091,1.954,.14),
      block(sky,0,1.529,-.011,.687,.707,.119)];
    if(lod===2){
      q.push(block(inside,0,.354,.073,.384,.842,.091),block(plaster,0,1.616,.045,.276,.545,.064));
    }else{
      q.push(block(inside,0,.279,.049,.427,.921,.056),
        ...turn(opening(.392,1.324,.908,.308,.136,1,tint,pale,.101,.281),0,.119),
        block(plaster,0,1.537,.054,.542,.661,.064),
        block(indigo,0,1.617,.097,.438,.474,.045),
        diamond(sky,0,1.86,.13,.257,.038),diamond(ivory,0,1.86,.154,.158,.031),
        diamond(lapis,0,1.86,.176,.092,.025));
      if(!lod)q.push(block(brass,.311,.304,.106,.024,1.948,.023),
        block(brass,0,.319,.087,.032,.573,.035),
        block(brass,0,.594,.085,.38,.037,.036),
        diamond(ivory,0,1.443,.081,.097,.046),
        diamond(brass,0,2.373,.108,.087,.042),
        block(indigo,0,2.542,0,.664,.172,.12),
        block(ivory,0,2.698,0,.65,.043,.15));
    }
    return q;
  });
  const door=opening(.674,1.681,.967,.512,.41,lod,lapis,teal,.194,.118);
  p.push(block(indigo,0,.103,2.693,1.013,1.578,.21),
    ...turn(door,0,2.758),block(brass,0,1.678,2.743,1.171,.064,.502));
  // A pair of graduated brass rails follows the north–south meridian.
  // The cutaway makes the buried instrument visible from the game camera.
  p.push(block(inside,0,2.619,0,.521,.048,4.267));
  for(const s of [-1,1]){
    const x=s*.274,y=2.723;
    p.push(block(0xad7340,x,2.681,-.24,.148,.072,3.682),
      block(indigo,x,2.676,-1.747,.138,1.359,.179));
    const arc=t=>[-1.761+3.475*(1-Math.cos(t*1.537)),4.047-1.29*Math.sin(t*1.537)];
    const section=[],count=[33,15,7][lod];
    for(let i=0;i<=count;i++)section.push(arc(i/count));
    for(let i=count;i>=0;i--){
      const [z,y]=arc(i/count);section.push([z,y-.131]);
    }
    p.push(...turn([face(0xda9030,section,0,.156,lod?0:.012)],x,0,-pi/2));
    if(lod<2){
      const samples=lod?12:38;
      for(let i=1;i<samples;i++){
        const [z,h]=arc(i/samples);
        p.push(block(i%5?ivory:indigo,x+s*.085,h-.104,z,.019,i%5?.038:.082,.019));
        if(i%8===0 && h>y+.085)p.push(round(brass,x,y,z,.04,h-y-.07,6));
      }
      p.push(block(brass,x,4.045,-1.741,.199,.067,.229));
    }
  }
  p.push(block(brass,0,4.114,-1.741,.812,.063,.17),block(indigo,0,4.173,-1.741,.056,.12,.064));
  if(lod<2){
    // Armillary sphere on the viewing terrace.
    const x=1.338,z=.107,h=3.37;
    p.push(round(ash,x,2.58,z,.289,.147,10),round(brass,x,2.69,z,.106,.411,9,.071),
      {g:new T.SphereGeometry(.118,10,7),c:teal,p:[x,h,z]});
    for(let i=0;i<4;i++)p.push({g:new T.TorusGeometry(.367-i*.022,.022,5,22),c:i%2?brass:ivory,p:[x,h,z],r:[i*.72,.46*i,.129]});
    p.push(rod(brass,[x-.311,h-.36,z],[x+.311,h+.36,z],.017));
  }
  return p;
}
export function geometry(name,level){
  return merge(({mausoleum:samanid,sultanhan:caravanserai,ulughbeg:observatory})[name](level));
}
