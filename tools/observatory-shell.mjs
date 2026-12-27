// A purpose-built exterior in the coordinate system of the original
// observatory. All three detail levels share the meridian, cornice,
// entrance and windows. Only the small relief work is reduced at distance.
import * as T from 'three';
import { DECK } from '../src/observatory-deck.js';
import { atlasUV } from './observatory-trims.mjs';

const rad=Math.PI/180;
const polar=(a,r,y)=>[DECK.x+Math.cos(a*rad)*r,y,DECK.z+Math.sin(a*rad)*r];
const joint=[.508,DECK.height,.139];
const mix=(l,r,t)=>l+(r-l)*t;
const chart=[[0,0],[1,0],[1,1],[0,1]];
const upright=[[0,1],[0,0],[1,0],[1,1]];
const crop=(w,h,x=0,y=0)=>chart.map(([u,v])=>[x+u*w,y+v*h]);
const vector=(A,B)=>B.map((v,i)=>v-A[i]);
const travel=(A,B)=>Math.hypot(...vector(A,B));
const at=(A,B,t)=>A.map((v,i)=>mix(v,B[i],t));
// Square charts have a physical size, including on narrow returns. Large
// faces use multiple complete charts, small faces take a proportional crop.
const span={blocks:.672,brick:.716,limestone:.45,brass:.122,slate:.34,cedar:.46,lapis:.28,turquoise:.28};
// In each local frame, X is right as seen by someone outside the wall,
// Y is vertical, and positive Z projects into the street.
function flat(A,B){
  const [dx,,dz]=vector(A,B),L=travel(A,B);
  return (x,y,z=0)=>[A[0]+(x*dx-z*dz)/L,y,A[2]+(x*dz+z*dx)/L];
}
const offset=(p,X,Y,Z)=>(x,y,z=0)=>p(x+X,y+Y,z+Z);
const plane=(a,r)=>{
  const c=Math.cos(a*rad),s=Math.sin(a*rad);
  return (x,y,z=0)=>[DECK.x+c*(r+z)+s*x,y,DECK.z+s*(r+z)-c*x];
};

// `survey` collects every face by the name of its material instead, for the Stone Mason, who lays
// the same building in other stone (tools/stonemason/observatory.py).
export function arcade(level=0,survey=null){
  const fine=level===0,mid=level<=1;
  const pos=[],colour=[],uv=[],finish=[],index=[];
  let part='Walls';
  function face(tile,points,tex=chart,tone=1,lamp=0){
    if(survey){survey.push({part,tile,points,tex,lamp});return;}
    if(tex===chart&&span[tile]&&points.length===4){
      const [a,b,c,d]=points,unit=span[tile];
      const u=Math.max(travel(a,b),travel(c,d))/unit,v=Math.max(travel(b,c),travel(d,a))/unit;
      const nx=Math.ceil(u),ny=Math.ceil(v);
      if(mid&&(nx>1||ny>1)){
        const point=(x,y)=>at(at(a,b,x/nx),at(d,c,x/nx),y/ny);
        const sample=crop(Math.min(1,u/nx),Math.min(1,v/ny));
        for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
          face(tile,[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],sample,tone,lamp);
        }
        return;
      }
      tex=crop(Math.min(1,u),Math.min(1,v));
    }
    const base=pos.length/3;
    const c=Array.isArray(tone)?tone:[tone,tone,tone];
    for(let i=0;i<points.length;i++){
      pos.push(...points[i]);colour.push(...c);
      uv.push(...atlasUV(tile,...tex[i]));
      finish.push(lamp>0?lamp:0,lamp<0?-lamp:0);
    }
    index.push(base,base+1,base+2);
    if(points.length===4)index.push(base,base+2,base+3);
  }
  function panel(p,tile,l,r,b,t,d=0,tex=chart,tone=1,lamp=0){
    face(tile,[p(l,b,d),p(r,b,d),p(r,t,d),p(l,t,d)],tex,tone,lamp);
  }
  // Mouldings and ledges run the entire width of a bay. Their hidden
  // backs can be omitted while their exposed returns remain solid.
  function ledge(p,tile,l,r,b,t,q,d,tex=chart,tone=1,cap='limestone'){
    panel(p,tile,l,r,b,t,d,tex,tone);
    face(cap,[p(l,t,d),p(r,t,d),p(r,t,q),p(l,t,q)],chart,tone);
    face(cap,[p(l,b,q),p(r,b,q),p(r,b,d),p(l,b,d)],chart,tone*.83);
  }
  function box(p,tile,l,r,b,t,q,d,tex=chart,tone=1,ends=tile,back=true){
    ledge(p,tile,l,r,b,t,q,d,tex,tone,ends);
    if(back)panel(p,ends,r,l,b,t,q,chart,tone);
    face(ends,[p(l,b,q),p(l,b,d),p(l,t,d),p(l,t,q)],chart,tone);
    face(ends,[p(r,b,d),p(r,b,q),p(r,t,q),p(r,t,d)],chart,tone);
  }

  // Every arch is cut into the front face. Fit the spandrel to its outer
  // profile and unwrap each stone and reveal by distance along its curve.
  // This keeps the key stone as sharp as the straight jambs below it.
  function lancet(p,{width,bottom,spring,apex,radius,top,depth,screen,field='vine',hue=1,light=.5,door=false}){
    const n=door?[12,6,3][level]:[6,3,2][level];
    const rise=apex-spring;
    const shape=(scale,z)=>{
      const r=radius*scale;
      const half=[[-r,bottom,z]];
      for(let j=0;j<=n;j++){
        const s=j/n;
        half.push([r*(s*s-1),spring+rise*scale*s*(1.34-.34*s),z]);
      }
      return [...half,...half.slice(0,-1).reverse().map(([x,y,d])=>[-x,y,d])];
    };
    const contour=shape(1,0),r=radius;
    const draw=(tile,pts,uv,tone=hue,lamp=0)=>face(tile,pts.map(v=>p(...v)),uv,tone,lamp);
    // Flat rectangles are planar even where the facade bends. The UV
    // coordinates of the spandrel are shared by all of its triangles.
    const capUV=([x,y])=>[x/(2*width)+.5,(y-top)/(2*width)+1];
    for(const side of [-1,1]){
      const l=side<0?-width:r,h=side<0?-r:width;
      panel(p,'blocks',l,h,bottom,spring,0,crop((h-l)*1.48,(spring-bottom)*1.45),hue);
      const points=[[l,spring],[h,spring],[h,top],[l,top]];
      draw(field,points,points.map(capUV));
    }
    for(let i=1;i<=2*n;i++){
      const a=contour[i],b=contour[i+1];
      const pts=[a,b,[b[0],top],[a[0],top]];
      draw(field,pts,pts.map(capUV));
    }
    const progress=[0];
    for(let i=1;i<contour.length;i++)progress.push(progress.at(-1)+travel(contour[i-1],contour[i]));
    const u=i=>(progress[i]-progress[1])/(progress.at(-2)-progress[1]);
    let prev=contour;
    function ring(scale,z,tile,stone,shade=hue){
      const next=shape(scale,z);
      for(let i=0;i<prev.length-1;i++){
        const side=i===0||i===prev.length-2;
        const L=side?0:u(i),R=side?1:u(i+1);
        const pts=[prev[i],next[i],next[i+1],prev[i+1]];
        const strip=[[L,1],[L,0],[R,0],[R,1]];
        draw(side&&stone?stone:tile,pts,side&&stone?chart:strip,shade);
      }
      prev=next;
    }
    if(fine||door){
      ring(.957,depth*.23,'limestone',null,.94);
      ring(.79,depth*.23,'wedge','blocks');
      ring(.767,depth*.16,'limestone',null,.97);
      ring(.742,depth*.16,door?'brass':'turquoise');
      ring(.727,depth*.035,'limestone');
      if(fine)ring(.669,0,'limestone','blocks',.93);
    }else if(mid){
      ring(.78,depth*.18,'wedge','blocks');
      ring(.67,0,'limestone');
    }
    ring(.607,-depth,'limestone','brick',.82*hue);
    if(mid||door)ring(.574,-depth,'cedar');
    const w=-prev[0][0],peak=prev[n+1][1];
    // Single planar projection with a pointed transom. The door carries
    // a separate screen in the arch so that its panels stay rectangular.
    const tex=([x,y])=>[.5+x/(2*w),.16+(y-spring)*.375/w];
    const h=door?spring:peak;
    panel(p,door?'gate':screen,-w,w,bottom,spring,-depth,crop(1,(spring-bottom)/(h-bottom)),1,door?0:light);
    const anchor=[0,spring,-depth];
    for(let i=1;i<=2*n;i++){
      const pts=[anchor,prev[i+1],prev[i]];
      const uv=pts.map(v=>door?tex(v):[.5+v[0]/(2*w),(v[1]-bottom)/(h-bottom)]);
      draw(screen,pts,uv,1,light);
    }
    // A solid stone sill covers the bottom edge of the recess.
    if(mid||door){
      const s=door?.045:.019;
      box(p,'limestone',-radius,radius,bottom-s,bottom,-depth-.003,depth*.34,chart,.95,'limestone',false);
    }else face('limestone',[p(-r,bottom,0),p(r,bottom,0),p(r,bottom,-depth),p(-r,bottom,-depth)]);
  }

  const roof=DECK.height,R=1.734;
  const slant=t=>t*t*(3-2*t);
  const radius=t=>R+slant(t)*.172;
  // Lay each panel on a true chord. Courses end on radial planes, with
  // identical vertices on neighbouring bays even on the expanding wing.
  function bay(i,a,b,start,end,wing){
    const l=polar(b,radius(end),0),r=polar(a,radius(start),0),w=travel(l,r)/2;
    const dl=vector(l,polar(b,radius(end)+1,0)),dr=vector(r,polar(a,radius(start)+1,0));
    const p=(x,y,z=0)=>{
      const u=(x/w+1)*.5;
      return [mix(l[0]+dl[0]*z,r[0]+dr[0]*z,u),y,mix(l[2]+dl[2]*z,r[2]+dr[2]*z,u)];
    };
    const h=x=>roof-.539*mix(slant(end),slant(start),(x/w+1)*.5);
    const bend=(x,y,z)=>p(x,h(x)+y,z);
    const base=wing?1.463:2.115;
    const jamb=.039;
    const stories=wing?2:3;
    const stripe=(i%2===0?'frieze':'flowers');
    function course(b,t,d,tile,tex=chart,tone=1){
      if(mid)ledge(p,tile,-w,w,b,t,-.009,d,tex,tone);
      else panel(p,tile,-w,w,b,t,0,tex,tone);
    }
    const cap=(tile,b,t,front=.008,back=-.185)=>{
      panel(bend,tile,-w,w,b,t,front);
      panel(bend,'blocks',w,-w,b,t,back,crop(.82,(t-b)*1.6),.82);
    };
    course(-.009,.095,.044,'blocks',crop(.96,.24),.77);
    if(fine)course(.095,.116,.056,'limestone');
    else course(.095,.116,.02,'limestone');
    for(let floor=0;floor<stories;floor++){
      const lo=.116+floor*.671,hi=lo+.608;
      const front=(i===3||i===4)&&floor<2;
      if(front){
        panel(p,'blocks',-w,w,lo,hi,-.04,chart);
      }else{
        const tint=1-.028*((5*i+2*floor+1)%5);
        const scale=1+((w-.226)*.7);
        const screen=(i+floor)%3===1?'shutter':'screen';
        const background=(i+floor)%3===0?'field':'vine';
        const light=[.036,.15,.98,.44,.03,.69,.79][(3*i+floor)%7];
        lancet(p,{width:w,bottom:lo+.053,spring:lo+.356,apex:hi-.019,top:hi,radius:.177*scale,
          depth:.072,screen,field:background,hue:tint,light});
        panel(p,'blocks',-w,w,lo,lo+.053,0,crop(.81,.125),.95);
        if(fine){
          // Projecting blue and gold imposts beside the heads of the arches.
          for(const s of [-1,1]){
            const centre=.149*s*scale;
            box(p,'turquoise',centre-.022,centre+.022,lo+.342,lo+.355,-.007,.021,chart,.87,'lapis',false);
            box(p,'limestone',centre-.026,centre+.026,lo+.355,lo+.367,-.007,.026,chart,1,'limestone',false);
          }
        }
      }
      if(floor<stories-1&&(!front||floor===1)){
        course(hi,hi+.063,.03,'braid');
        if(fine){
          ledge(p,'limestone',-w,w,hi-.009,hi+.005,.022,.041);
          ledge(p,'limestone',-w,w,hi+.057,hi+.07,.018,.042);
        }
      }
      // A single, continuous pier straddles the joint instead of a pair of
      // narrow strips laid on top of each other and prone to z-fighting.
      if(!front||i===3){
        const pier=plane(a,radius(start));
        if(mid){
          box(pier,'limestone',-jamb-.006,jamb+.006,lo,hi,-.013,.017,chart,.99,'limestone',false);
          if(fine){
            for(const b of [lo,hi-.026]){
              box(pier,'limestone',-jamb-.01,jamb+.01,b,b+.026,-.013,.031,chart,.95,'limestone',false);
            }
          }
        }
        const u=fine?.026:0;
        for(let j=0;j<2;j++){
          const y=mix(lo+u,hi-u,j/2),top=mix(lo+u,hi-u,(j+1)/2);
          panel(pier,stripe,-jamb,jamb,y,top,mid?.018:.007,upright);
        }
      }
    }
    const last=.116+(stories-1)*.671+.608;
    course(last,base,.027,'chain');
    if(wing){
      // A level arcade supports a sloping upper course. Only plain masonry
      // fills this varying area. Its brick rows stay at constant world Y.
      const t=h(-w)-.075,u=h(w)-.075;
      face('brick',[p(-w,base,0),p(w,base,0),p(w,u,0),p(-w,t,0)],
        [[0,0],[.72,0],[.72,(u-base)*1.41],[0,(t-base)*1.41]]);
      panel(p,'brick',w,-w,.011,base,-.16,chart,.68);
      face('brick',[p(w,base,-.16),p(-w,base,-.16),p(-w,t,-.16),p(w,u,-.16)],
        [[0,0],[.72,0],[.72,(t-base)*1.41],[0,(u-base)*1.41]],.75);
      if(i<21)seal(p,(u+t+2*base)/4,Math.min(.169,(t-base)*.39));
    }
    const rear=wing?-.16:-.197;
    cap('limestone',-.076,-.023,.045,rear);
    cap('lapis',-.023,.004,.03,rear);
    cap('frieze',.004,.145,.024,rear);
    if(mid){
      ledge(bend,'limestone',-w,w,-.046,-.032,-.01,.058);
      ledge(bend,'brass',-w,w,-.002,.007,.015,.037);
    }
    // The rear cap also closes the gap to the planar tiled terrace.
    const count=fine?3:1;
    for(let j=0;j<count;j++){
      const A=mix(-w,w,j/count),B=mix(-w,w,(j+1)/count);
      const shade=.99-.039*((i+j)%3);
      box(bend,'limestone',A,B,.145,.185,rear-.013,.054,chart,shade);
      if(fine){
        const k=.004;
        const crown=[[A,.185,.054],[B,.185,.054],[B,.185,rear-.013],[A,.185,rear-.013]];
        const top=[[A+k,.191,.054-k],[B-k,.191,.054-k],[B-k,.191,rear-.013+k],[A+k,.191,rear-.013+k]];
        for(let s=0;s<4;s++)face('limestone',[crown[s],crown[(s+1)%4],top[(s+1)%4],top[s]].map(v=>bend(...v)),chart,shade);
        face('limestone',top.map(v=>bend(...v)),chart,shade);
      }
    }
    if(!wing&&i>0&&i%3===0){
      const buttress=plane(a,R);
      // Keep the glazed face proud of both courses of coping. The full
      // rosette must remain visible where adjacent capstones meet below it.
      box(buttress,'limestone',-.103,.103,roof-.04,roof+.013,-.21,.074);
      box(buttress,'sun',-.093,.093,roof+.013,roof+.199,-.201,.064,chart,.98,'blocks');
      box(buttress,'limestone',-.103,.103,roof+.199,roof+.243,-.21,.077);
    }
    if(wing&&i===21||!wing&&i===0){
      const x=wing?-w:w;
      const q=wing?rear:.024,f=wing?.024:rear;
      face('blocks',[p(x,0,q),p(x,0,f),p(x,h(x)+.145,f),p(x,h(x)+.145,q)]);
      const pillar=plane(wing?b:a,wing?radius(end):R);
      box(pillar,'limestone',-.054,.054,.03,h(x)+.19,rear-.025,.054,chart,.96,'blocks');
      const stops=wing?5:7;
      for(let j=0;j<stops;j++){
        const lo=.03+(h(x)+.16)*j/stops,hi=.03+(h(x)+.16)*(j+1)/stops;
        panel(pillar,'flowers',-.048,.048,lo,hi,.056,upright);
      }
      box(pillar,'limestone',-.075,.075,h(x)+.185,h(x)+.239,rear-.037,.073);
    }
  }
  // Stepped solar medallions occupy the tapering space above the last
  // two-storey gallery. Each uses the same undistorted circular chart.
  function seal(p,y,r){
    const segments=fine?24:8;
    const point=(a,s)=>[Math.cos(a)*s,Math.sin(a)*s];
    for(let i=0;i<segments;i++){
      const a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments;
      function v(angle,s,z){
        const [u,w]=point(angle,r*s);
        return p(u,y+w,z);
      }
      const uv=t=>point(t,.5).map(x=>x+.5);
      face('sun',[p(0,y,.024),v(a,.87,.024),v(b,.87,.024)],[[.5,.5],uv(a),uv(b)]);
      face('limestone',[v(a,1,0),v(b,1,0),v(b,.94,.028),v(a,.94,.028)]);
      face('brass',[v(a,.94,.028),v(b,.94,.028),v(b,.87,.024),v(a,.87,.024)]);
    }
  }
  for(let i=0;i<17;i++)bay(i,20+15*i,35+15*i,0,0,false);
  for(let i=0;i<5;i++)bay(17+i,275+14.9*i,289.9+14.9*i,i/5,(i+1)/5,true);

  // Metal fittings are genuine round sections. At distance leave the
  // gold stitching and hinge plates in the painted cedar texture.
  function turned(p,tile,profile,sides,tone=1,lamp=0){
    const sample=(k,[h,r])=>p(r*Math.cos(k*2*Math.PI/sides),h,r*Math.sin(k*2*Math.PI/sides));
    for(let i=1;i<profile.length;i++)for(let j=0;j<sides;j++){
      const lo=profile[i-1],hi=profile[i];
      face(tile,[sample(j+1,lo),sample(j,lo),sample(j,hi),sample(j+1,hi)],chart,tone,lamp);
    }
  }
  function knocker(p,x,y,z){
    const ring=(a,t)=>{
      const r=.031+.005*Math.cos(t);
      return p(x+r*Math.cos(a),y+r*Math.sin(a),z+.005*Math.sin(t));
    };
    for(let j=0;j<20;j++)for(let i=0;i<6;i++){
      const a=j*Math.PI/10,b=a+Math.PI/10,t=i*Math.PI/3,u=t+Math.PI/3;
      face('brass',[ring(a,t),ring(b,t),ring(b,u),ring(a,u)]);
    }
    const pin=(a,b,c)=>p(x+a,y+.03-c,z-.017+b);
    turned(pin,'brass',[[-.002,.021],[.007,.021],[.012,.013],[.022,.013],[.026,.007]],10);
  }
  function portal(){
    const p=plane(80,1.883),sill=.106;
    const d=.142;
    lancet(p,{width:.46,bottom:sill,spring:.735,apex:1.168,radius:.412,top:1.198,depth:d,
      screen:'shutter',field:'field',light:.88,door:true});
    panel(p,'blocks',-.46,.46,0,sill);
    box(p,'chain',-.488,.488,1.198,1.298,-.345,.03,chart,1,'blocks');
    box(p,'limestone',-.565,.565,1.29,1.337,-.353,.04);
    box(p,'blocks',-.53,.53,1.334,1.36,-.352,.019,crop(1,.129));
    for(const s of [-1,1]){
      const x=.498*s;
      box(p,'limestone',x-.053,x+.053,0,1.29,-.36,.017,chart,1,'blocks',false);
      for(let j=0;j<4;j++)panel(p,'frieze',x-.045,x+.045,.093+j*.285,.378+j*.285,.018,upright);
      box(p,'blocks',x-.063,x+.063,.005,.12,-.36,.037,crop(.28,.28));
      if(mid){
        const trim=.436*s;
        box(p,'turquoise',trim-.01,trim+.01,sill,1.195,-.01,.021,chart,1,'lapis',false);
        box(p,'limestone',x-.071,x+.071,1.226,1.261,-.351,.039);
        box(p,'brass',x-.063,x+.063,1.24,1.248,.035,.041);
        box(p,'cedar',.23*s-.012,.23*s+.012,sill,.734,-d-.004,-d+.012);
        // Lanterns hang from brass brackets on either side of the arch.
        box(p,'brass',x-.011,x+.011,.82,.836,.015,.096);
        const light=offset(p,x,.64,.084);
        turned(light,'brass',[[-.019,.005],[.016,.031],[.025,.036]],8);
        turned(light,'limestone',[[.025,.032],[.096,.032]],8,.84,-1);
        turned(light,'brass',[[.096,.037],[.104,.036],[.129,.008],[.187,.006]],8);
        if(fine){
          for(let j=0;j<8;j++){
            const cx=.032*Math.cos(j*Math.PI/4),cz=.032*Math.sin(j*Math.PI/4);
            box(light,'brass',cx-.002,cx+.002,.022,.097,cz-.002,cz+.002);
          }
          knocker(p,s*.052,.408,-d+.02);
          for(const y of [.23,.443,.66]){
            const u=.172*s;
            box(p,'slate',u-.047,u+.047,y-.008,y+.008,-d,-d+.005);
            for(const q of [-1,1])box(p,'brass',u+.035*q-.004,u+.035*q+.004,y-.004,y+.004,-d+.004,-d+.009);
          }
        }
      }
    }
    if(mid){
      box(p,'cedar',-.007,.007,sill,.733,-d,-d+.006);
      box(p,'cedar',-.242,.242,.727,.749,-d-.004,-d+.012);
    }
    for(let i=0;i<3;i++){
      const w=.399-i*.029;
      box(p,'limestone',-w,w,i*.036-.002,i*.036+.034,-.01,.103-.035*i);
    }
  }
  part='Portal';
  portal();
  part='Walls';

  const start=polar(DECK.first,DECK.radius,0),end=polar(DECK.last,DECK.radius,0);
  // Face the inner arcade into the sighting slot.
  function returns(A,B,count){
    const length=travel(A,B),p=flat(A,B);
    const span=length/count;
    for(let i=0;i<count;i++){
      const q=offset(p,(i+.5)*span,0,0);
      for(let j=0;j<3;j++){
        const bottom=.096+.66*j;
        if(!mid)panel(q,'brick',-span/2,span/2,bottom,bottom+.66);
        else{
          lancet(q,{width:span/2,bottom:bottom+.035,spring:bottom+.333,apex:bottom+.548,
            top:bottom+.58,radius:span*.386,depth:.088,screen:'screen',field:'brick',hue:.88,light:(i+j)%3===1?.4:.018});
          panel(q,'blocks',-span/2,span/2,bottom,bottom+.035);
          ledge(q,'blocks',-span/2,span/2,bottom+.58,bottom+.66,-.014,.016,crop(.8,.144));
        }
      }
      panel(q,'blocks',-span/2,span/2,.014,.096,0,crop(.86,.153),.77);
      ledge(q,'chain',-span/2,span/2,2.076,roof,-.03,.024);
    }
    box(p,'limestone',0,length,roof-.004,roof+.017,-.022,.038);
    if(mid){
      const posts=Math.ceil(length/.213);
      for(let i=0;i<=posts;i++){
        const t=i*length/posts;
        box(p,'brass',t-.01,t+.01,roof+.015,roof+.12,-.002,.02);
        if(fine){
          box(p,'brass',t-.017,t+.017,roof+.017,roof+.034,-.008,.026);
          turned(offset(p,t,roof+.13,.009),'brass',[[0,.013],[.011,.016],[.024,.005]],8);
        }
      }
      box(p,'brass',-.016,length+.016,roof+.115,roof+.134,-.005,.023);
    }
  }
  const corner=[joint[0],0,joint[2]];
  returns(start,corner,2);
  returns(corner,end,4);

  // A pair of engraved rails descends in a quadrant. The scale follows
  // arc length on both sides, with an open, dark sight line in the middle.
  function sextant(){
    const slices=[48,16,6][level];
    const X=.54,Z=-1.569,x1=1.113,z1=-.021;
    const run=Math.hypot(x1-X,z1-Z),dx=(x1-X)/run,dz=(z1-Z)/run;
    const angle=t=>.08+1.39*t;
    const at=(t,x,v=0)=>{
      const a=angle(t);
      const u=(Math.sin(a)-Math.sin(.08))/(Math.sin(1.47)-Math.sin(.08));
      const y=(Math.cos(a)-Math.cos(1.47))/(Math.cos(.08)-Math.cos(1.47));
      const r=u*run+Math.sin(a)*v;
      return [X+dx*r+dz*x,.093+2.031*y+Math.cos(a)*v,Z+dz*r-dx*x];
    };
    const ground=v=>[v[0],.015,v[2]];
    const count=fine?4:2;
    for(let i=0;i<slices;i++){
      const a=i/slices,b=(i+1)/slices,A=a*count%1,B=A+count/slices;
      const ribbon=(x,u,v,w,tile,tone=1)=>{
        face(tile,[at(b,x,v),at(b,u,w),at(a,u,w),at(a,x,v)],[[B,0],[B,1],[A,1],[A,0]],tone);
      };
      ribbon(-.095,.095,0,0,'slate',.73);
      for(const s of [-1,1]){
        const x=s*.175;
        const hi=at(s>0?a:b,x),lo=at(s>0?b:a,x);
        // The tall support has a bond independent of the slope. Split the
        // height into stone lifts rather than stretching one stone upwards.
        const m=fine?4:1;
        const atLift=(p,k)=>[p[0],.015+(p[1]-.015)*k/m,p[2]];
        for(let j=0;j<m;j++){
          const pts=[atLift(hi,j),atLift(lo,j),atLift(lo,j+1),atLift(hi,j+1)];
          const u=i%slices/slices*3%1,v=u+3/slices;
          face('blocks',pts,[[u,0],[v,0],[v,Math.min(1,lo[1]*1.8/m)],[u,Math.min(1,hi[1]*1.8/m)]],.82);
        }
        const l=s<0?x:.095,r=s<0?-.095:x;
        ribbon(l,l,0,.052,'brass');
        ribbon(l,r,.052,.052,'graduations');
        ribbon(r,r,.052,0,'brass');
        if(mid)ribbon(s*.038-.005,s*.038+.005,.002,.002,'brass');
      }
    }
    for(const t of [0,1]){
      const x=t?.175:-.175;
      const v=at(t,-x),w=at(t,x);
      face('blocks',[ground(v),ground(w),w,v]);
      for(const s of [-1,1]){
        const l=s*x,r=l-s*x*.08/.175;
        const L=Math.min(l,r),R=Math.max(l,r);
        const a=t?L:R,b=t?R:L;
        face('brass',[at(t,a),at(t,b),at(t,b,.052),at(t,a,.052)]);
      }
    }
  }
  part='Sextant';
  sextant();
  part='Walls';

  // Floor in the open channel, including a low curved threshold at
  // ground level. The 4 x 4 building footprint remains unchanged.
  const floor=y=>[DECK.x,y,DECK.z];
  const base=(a,y)=>polar(a,radius(Math.min(1,Math.max(0,(a-275)/74.5)))-.04,y);
  for(let i=0;i<42;i++){
    const a=274+i*106/42,b=274+(i+1)*106/42;
    const A=base(a,.022),B=base(b,.022);
    const points=[floor(.022),B,A];
    face('blocks',points,points.map(([x,,z])=>[(x+.15)/2.04,(z+1.9)/2.46]),.73);
    if(b>349){
      face('blocks',[base(b,-.009),base(a,-.009),A,B],crop(.2,.07),.66);
    }
  }
  const geo=new T.BufferGeometry();
  for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['color',colour,3],['_finish',finish,2]]){
    geo.setAttribute(name,new T.Float32BufferAttribute(data,size));
  }
  geo.setIndex(index);
  geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo;
}
