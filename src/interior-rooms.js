// What stands in the rooms one can walk into, trade by trade. furnish(plan, seed) answers a Kit (interior-kit.js): the walls, the
// furniture, the lamps, the openings the light comes through and the boxes that are in the way. Pieces are built with the wall at
// their back; no two houses of a kind are alike, because the dice of a room are thrown from the number of its building.
import * as T from 'three';
import { Kit, M, carpet, cloth, marble, of, tiles } from './interior-kit.js';
import { depthOf } from './interior-plans.js';
import { outward } from './house-walk.js';
import { SLAB } from './storeys.js';

const PI=Math.PI,V=(x,y,z)=>new T.Vector3(x,y,z);
const RED=[.36,.035,.022],INDIGO=[.030,.055,.17],GREEN=[.035,.12,.055],SAFFRON=[.55,.25,.04],CREAM=[.60,.50,.35],PLUM=[.16,.03,.06],TEAL=[.02,.17,.18];
const WASH=[of('limewash',[1.02,.98,.9]),of('limewash',[1.05,.9,.72]),of('limewash',[.95,.98,.96])];

// ---------- pieces ----------
const jug=(k,s,mat,x,y,z)=>k.turned([[0,0],[.032,0],[.052,.03],[.058,.065],[.045,.10],[.022,.125],[.020,.145],[.030,.155],[.026,.156],[.016,.145],[0,.12]],mat,x,y,z,{scale:s,sides:26,smooth:2});
const bowl=(k,s,mat,x,y,z)=>k.turned([[0,0],[.022,0],[.024,.006],[.045,.022],[.055,.040],[.051,.040],[.040,.024],[0,.010]],mat,x,y,z,{scale:s,sides:26,smooth:2});
const jar=(k,s,mat,x,y,z)=>k.turned([[0,0],[.045,0],[.075,.05],[.085,.11],[.075,.17],[.050,.20],[.052,.215],[.060,.22],[.052,.222],[.042,.205],[0,.19]],mat,x,y,z,{scale:s,sides:30,smooth:2});
const CLAYS=[M.clay,of('terracotta',[1.2,1.25,1.3]),of('terracotta',[.8,.8,.85]),of('limewash',[.9,.8,.62])],GLAZED=[of('limewash',[.06,.34,.40],{polish:.9}),of('limewash',[.05,.12,.42],{polish:.9}),of('limewash',[.95,.9,.78],{polish:.9})];
const some=(k,s,x,y,z)=>{const c=k.rnd(),mat=k.pick(k.rnd()<.35?GLAZED:CLAYS);if(c<.4)jug(k,s,mat,x,y,z);else if(c<.7)jar(k,s*.62,mat,x,y,z);else{bowl(k,s,mat,x,y,z);if(k.rnd()<.5)bowl(k,s,k.pick(GLAZED),x,y+.012*s,z);}};
function bigJar(k,x,z,s=1,mat=k.pick(CLAYS)){jar(k,1.25*s,mat,x,0,z);k.turned([[0,0],[.066,0],[.068,.010],[.015,.018],[.018,.034],[0,.036]],M.wood,x,.272*s,z,{scale:s});k.stop(.19*s,.27*s,.19*s,x,0,z);}
function table(k,w,d,h=.24,x=0,z=d/2+.02,mat=M.wood){
  k.block(w,.018,d,{...mat,lie:2},x,h-.018,z);for(const a of [-1,1]){for(const b of [-1,1])k.block(.022,h-.018,.022,mat,x+a*(w/2-.02),0,z+b*(d/2-.02));k.block(.014,.03,d-.05,mat,x+a*(w/2-.02),h-.05,z);}
  k.block(w-.05,.03,.012,{...mat,lie:2},x,h-.05,z+d/2-.02);k.block(w-.05,.03,.012,{...mat,lie:2},x,h-.05,z-d/2+.02);k.stop(w,h,d,x,0,z);
}
function stool(k,x,z,h=.15,s=1){k.turned([[0,h-.018],[.058*s,h-.018],[.062*s,h-.009],[.058*s,h],[0,h]],M.wood,x,0,z);for(let i=0;i<3;i++){const a=i*2.094+.4;k.span(V(x+Math.cos(a)*.055*s,0,z+Math.sin(a)*.055*s),V(x+Math.cos(a)*.035*s,h-.01,z+Math.sin(a)*.035*s),.0075,M.dark,7);}k.stop(.11*s,h,.11*s,x,0,z);}
function bench(k,w,x=0,z=.10,h=.15){k.block(w,.022,.11,M.woodLie,x,h-.022,z);for(const a of [-1,1])k.block(.022,h-.02,.10,M.wood,x+a*(w/2-.05),0,z);k.stop(w,h,.11,x,0,z);}
function shelf(k,w,rows,fill,y0=.22,gap=.15,deep=.085){
  for(const a of [-1,1])k.block(.018,y0+gap*rows,deep,M.dark,a*(w/2-.009),0,deep/2);
  for(let i=0;i<=rows-1;i++){const y=y0+gap*i;k.block(w,.014,deep,M.woodLie,0,y,deep/2);for(let x=-w/2+.06;x<w/2-.045;x+=k.between(.075,.115))fill(x,y+.014,deep*.5);}
  k.block(w,.016,deep+.01,M.woodLie,0,y0+gap*rows,deep/2);k.stop(w,y0+gap*rows,deep,0,0,deep/2);
}
const board=(k,w,y,fill,deep=.075)=>{k.block(w,.013,deep,M.woodLie,0,y,deep/2);for(const a of [-1,1])k.block(.014,.05,deep*.8,M.dark,a*(w/2-.05),y-.05,deep*.4);for(let x=-w/2+.05;x<w/2-.035;x+=k.between(.075,.12))fill(x,y+.013,deep*.52);};
function chest(k,w=.30,d=.16,h=.15,x=0,z=d/2+.015,mat=M.dark){
  k.block(w,h*.62,d,{...mat,lie:1},x,0,z);k.solid(new T.CylinderGeometry(d/2,d/2,w,16,1,false,0,PI),{...mat,lie:0},x,h*.62,z,0,0,PI/2,V(.72,1,1));
  for(const a of [-.36,0,.36]){k.block(.016,h*.63,d+.006,M.iron,x+a*w,0,z,0,0,0,.001);k.solid(new T.CylinderGeometry(d/2+.004,d/2+.004,.016,16,1,false,0,PI),M.iron,x+a*w,h*.62,z,0,0,PI/2,V(.72,1,1));}
  k.block(.026,.034,.010,M.brass,x,h*.5,z+d/2+.003);k.stop(w,h,d,x,0,z);
}
function bed(k,len=.64,d=.30,colour=k.pick([RED,INDIGO,GREEN,PLUM]),y=.105){
  const z=d/2+.015;k.block(len,.024,d,M.woodLie,0,y-.024,z);for(const a of [-1,1])for(const b of [-1,1])k.block(.024,y+(a<0?.10:.03),.024,M.dark,a*(len/2-.012),0,z+b*(d/2-.012));k.block(.014,.07,d-.03,M.dark,-len/2+.012,y+.005,z);
  k.pillow(len-.05,.05,d-.03,M.linen,.005,y,z);k.pillow(len*.62,.052,d-.012,cloth(...colour),len*.14,y+.012,z);k.block(len*.10,.007,d-.012,cloth(...CREAM),-len*.155,y+.054,z);k.pillow(.095,.055,d*.62,cloth(...CREAM),-len/2+.075,y+.035,z,0,0,.12);k.stop(len,y+.06,d,0,0,z);
}
function cushions(k,n,w,z=.06,y=0,tone=null){for(let i=0;i<n;i++)k.pillow(w/n*.94,.055,.12,cloth(...(tone||k.pick([RED,INDIGO,SAFFRON,TEAL,PLUM]))),-w/2+(i+.5)*w/n,y,z,0,k.between(-.05,.05));}
function divan(k,w,colour=RED,d=.24){
  k.block(w,.085,d,M.woodLie,0,0,d/2+.005);k.block(w-.01,.012,.006,M.brass,0,.055,d+.004);k.pillow(w-.01,.05,d-.01,cloth(...colour),0,.083,d/2+.01);
  const n=Math.max(2,Math.round(w/.17));for(let i=0;i<n;i++)k.pillow(w/n*.95,.05,.13,cloth(...k.pick([INDIGO,SAFFRON,CREAM,TEAL,PLUM])),-w/2+(i+.5)*w/n,.17,.045,PI/2-.25,0,0);k.stop(w,.13,d,0,0,d/2);
}
function hearth(k,w=.36,h=.95,power=.12){ // a chimney breast with a fire under a round hood
  const d=.15,o=w*.60,mouth=.20,s=new T.Shape([[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]].map(p=>new T.Vector2(...p))),hole=[[-o/2,.03],[o/2,.03]];for(let i=0;i<=12;i++){const t=i/12*PI;hole.push([Math.cos(t)*o/2,.03+mouth*.55+Math.sin(t)*mouth*.45]);}
  s.holes.push(new T.Path(hole.map(p=>new T.Vector2(...p))));k.solid(new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:2,curveSegments:8}),M.plaster,0,0,0);
  k.block(o+.02,mouth+.06,.01,M.soot,0,.02,.006);for(const a of [-1,1])k.block(.004,mouth,d-.01,M.soot,a*(o/2+.001),.03,d/2);k.block(w+.05,.022,d+.10,M.brick,0,0,d/2+.045);k.block(w+.05,.022,d+.045,M.woodLie,0,mouth+.085,d/2+.02);
  for(let i=0;i<4;i++)k.rod(.012,o*.72,M.soot,k.between(-.02,.02),.045+(i>1?.02:0),.05+(i%2)*.045,0,k.between(-.3,.3),PI/2);k.pillow(o*.8,.03,.10,M.ember,0,.022,.075);
  for(const [x,z,q] of [[-.035,.07,.085],[-.012,.055,.12],[.012,.08,.10],[.034,.06,.115],[.058,.08,.07],[-.06,.075,.065],[0,.095,.06]])k.flame(x*o/.2,.04,z,q);
  k.lamp(0,.12,d+.035,power,{size:.05,colour:[1,.54,.24],flicker:.22});k.fires.push(V(0,.10,.07).applyMatrix4(k.at).toArray());k.stop(w,h,d,0,0,d/2);k.stop(w+.05,.02,.07,0,0,d+.05);
  k.rod(.004,.16,M.iron,0,mouth-.02,.08,0,0,PI/2);jug(k,.72,M.copper,-w*.32,mouth+.107,d*.6);bowl(k,.8,k.pick(GLAZED),w*.28,mouth+.107,d*.6);
}
function lampOn(k,x,y,z,power=.045){ // a little oil lamp with its flame
  k.turned([[0,0],[.020,0],[.024,.004],[.008,.012],[.010,.024],[.026,.034],[.030,.044],[.018,.052],[0,.053]],M.brass,x,y,z);k.rod(.005,.03,M.brass,x+.028,y+.045,z,0,0,-1.1,.004,6);k.flame(x+.042,y+.052,z,.034);k.lamp(x+.042,y+.085,z,power,{size:.028});
}
function hanging(k,x,y,z,top,power=.075,big=1){ // a pierced brass lamp on chains
  k.rod(.0022,top-y-.03*big,M.brass,x,(top+y+.03*big)/2,z,0,0,0,.0022,5);k.turned([[0,-.05],[.008,-.045],[.014,-.036],[.030,-.024],[.036,-.012]],M.brass,x,y,z,{scale:big});k.turned([[.036,.030],[.030,.040],[.012,.052],[.006,.062],[0,.064]],M.brass,x,y,z,{scale:big});
  for(let i=0;i<8;i++){const a=i*PI/4;k.rod(.0022*big,.044*big,M.brass,x+Math.cos(a)*.034*big,y+.009*big,z+Math.sin(a)*.034*big,0,0,0,.0022*big,5);}k.ring(.036*big,.003*big,M.brass,x,y-.012*big,z,PI/2);k.ring(.036*big,.003*big,M.brass,x,y+.030*big,z,PI/2);
  k.flame(x,y-.012*big,z,.036*big);k.lamp(x,y+.005,z,power,{size:.05*big});
}
function sconce(k,a=.55,power=.05){k.block(.03,.05,.008,M.brass,0,a-.04,.004);k.span(V(0,a-.02,.005),V(0,a,.05),.004,M.brass,6);k.turned([[0,0],[.018,.002],[.022,.012],[.010,.012],[0,.008]],M.brass,0,a-.004,.055);k.rod(.008,.03,M.linen,0,a+.02,.055);k.flame(0,a+.034,.055,.030);k.lamp(0,a+.055,.065,power,{size:.028});}
function torch(k,a=.62,power=.09){k.span(V(0,a-.12,.01),V(0,a,.06),.011,M.dark,8);k.ring(.017,.004,M.iron,0,a-.03,.047,.9);k.pillow(.036,.03,.036,M.soot,0,a-.008,.062);k.flame(0,a+.005,.062,.10);k.flame(.01,a+.004,.058,.075);k.lamp(0,a+.06,.085,power,{size:.045,colour:[1,.54,.24],flicker:.2});}
function hung(k,w,h,y,mat,rod=true){const n=22,g=new T.PlaneGeometry(w,h,n,1),P=g.attributes.position;for(let i=0;i<P.count;i++)P.setZ(i,Math.sin(P.getX(i)/w*PI*7)*.006*(P.getY(i)<0?1.3:.5));g.computeVertexNormals();k.solid(g,mat,0,y-h/2,.016);if(rod){k.rod(.007,w+.06,M.dark,0,y+.004,.014,0,0,PI/2);for(const a of [-1,1])k.ball(.011,M.brass,a*(w/2+.034),y+.004,.014);}}
function tapestry(k,w,h,y,colour){const g=V(w/2,h/2,0),c=[V(-w/2,y-h,.008),V(w/2,y-h,.008),V(w/2,y,.008),V(-w/2,y,.008)];k.face(c,carpet(...colour),[V(-w/2,0,h/2),V(w/2,0,h/2),V(w/2,0,-h/2),V(-w/2,0,-h/2)],g);k.rod(.008,w+.05,M.dark,0,y+.002,.010,0,0,PI/2);}
const spear=(k,x,y,z,len,lean=0,roll=0)=>{k.put(x,y,z,0,()=>{k.rod(.0065,len,M.wood,0,len/2*Math.cos(lean),-len/2*Math.sin(lean)*0,0,0,roll,.006,8);k.solid(new T.ConeGeometry(.014,.075,4),M.steel,-Math.sin(roll)*(len/2+.035),len/2+Math.cos(roll)*(len/2+.035),0,0,0,roll,V(1,1,.35));k.rod(.009,.02,M.brass,-Math.sin(roll)*len*.5,len/2+Math.cos(roll)*len*.5,0,0,0,roll);});};
function spearRack(k,w,n,len=.68){k.block(w,.02,.09,M.woodLie,0,.02,.055);for(const y of [.30,.50])k.block(w,.020,.022,M.woodLie,0,y,.045);for(const a of [-1,1])k.block(.022,.54,.024,M.dark,a*(w/2-.011),0,.045);for(let i=0;i<n;i++)spear(k,-w/2+(i+.6)*w/(n+.2),.03,.064+k.between(-.004,.004),len*k.between(.96,1.03),0,k.between(-.03,.03));k.stop(w,.6,.10,0,0,.05);}
function sword(k,x,y,z,len=.34,roll=PI){k.put(x,y,z,0,()=>{const s=new T.Shape();s.moveTo(-.010,0);s.quadraticCurveTo(-.012,len*.6,.012,len);s.quadraticCurveTo(.014,len*.5,.010,0);const g=new T.ExtrudeGeometry(s,{depth:.0035,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:1,curveSegments:10});k.solid(g,M.steel,0,0,0,0,0,roll);const c=Math.cos(roll),q=Math.sin(roll);k.block(.052,.010,.012,M.brass,0,-.005,.002,0,0,roll);k.rod(.007,.060,M.leather,q*.036,-c*.036,.002,0,0,roll);k.ball(.011,M.brass,q*.070,-c*.070,.002);});}
function roundShield(k,x,y,z,r,colour){k.put(x,y,z,0,()=>{const g=[];for(let i=8;i>=0;i--){const t=i/8;g.push([r*t,.045*(1-t*t)*r/.12]);}k.turned(g,of('leather',colour,{polish:.3}),0,0,0,{sides:32,rx:PI/2});k.ring(r,.006,M.iron,0,0,.002);k.turned([[.032,0],[.026,.012],[.012,.020],[0,.022]],M.brass,0,0,.040*r/.12,{rx:PI/2});for(let i=0;i<8;i++)k.ball(.0055,M.brass,Math.cos(i*PI/4)*r*.86,Math.sin(i*PI/4)*r*.86,.016);});}
function bow(k,x,y,z,s=1,roll=0){k.put(x,y,z,0,()=>{const c=new T.CatmullRomCurve3([[.035,-.24],[.0,-.215],[-.045,-.12],[-.028,0],[-.045,.12],[0,.215],[.035,.24]].map(([a,b])=>V(a*s,b*s,0)));k.solid(new T.TubeGeometry(c,26,.0065*s,7),M.wood,0,0,0,0,0,roll);k.solid(new T.TubeGeometry(new T.LineCurve3(V(.026*s,-.23*s,0),V(.026*s,.23*s,0)),1,.0013,4),M.linen,0,0,0,0,0,roll);k.rod(.0095*s,.05*s,M.leather,-.028*s*Math.cos(roll),-.028*s*Math.sin(roll),0,0,0,roll);});}
function arrows(k,n,x,y,z,up=true){for(let i=0;i<n;i++){const a=k.rnd()*6.28,r=Math.sqrt(k.rnd())*.026,X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r,t=k.between(-.05,.05);if(up){k.rod(.0024,.30,M.wood,X,y+.15,Z,t,0,k.between(-.06,.06),.0024,5);for(let f=0;f<3;f++)k.block(.0016,.045,.012,cloth(...k.pick([CREAM,RED,CREAM])),X,y+.245,Z,t,f*2.09,0,0);}else{k.rod(.0024,.30,M.wood,x,y+.004+Math.sqrt(k.rnd())*.018,z+k.between(-.03,.03),0,k.between(-.05,.05),PI/2,.0024,5);}}}
function quiver(k,x,z,s=1){k.turned([[0,0],[.030,0],[.034,.16],[.038,.17],[.034,.17],[.028,.16],[0,.03]],M.leather,x,0,z,{scale:s});k.ring(.034*s,.004,M.brass,x,.145*s,z,PI/2);arrows(k,11,x,.02,z);k.stop(.075,.2,.075,x,0,z);}
function barrel(k,x,z,s=1,open=false){k.turned([[0,0],[.058,0],[.070,.05],[.074,.09],[.070,.13],[.058,.18],[.053,.18],[.053,open?.15:.172],[0,open?.15:.172]],{...M.wood},x,0,z,{scale:s,sides:20});for(const [y,r] of [[.03,.0665],[.09,.075],[.15,.0665]])k.ring(r*s,.004*s,M.iron,x,y*s,z,PI/2);k.stop(.145*s,.18*s,.145*s,x,0,z);}
function crate(k,x,z,s=1,yaw=0,y=0){k.put(x,y,z,yaw,()=>{const w=.20*s,h=.15*s,d=.15*s;for(let i=0;i<4;i++){k.block(w,h/4-.004,.010,M.plankLie,0,i*h/4,d/2);k.block(w,h/4-.004,.010,M.plankLie,0,i*h/4,-d/2);k.block(.010,h/4-.004,d,M.plankLie,-w/2,i*h/4,0);k.block(.010,h/4-.004,d,M.plankLie,w/2,i*h/4,0);}for(const a of [-1,1])for(const b of [-1,1])k.block(.018,h,.018,M.wood,a*w*.44,0,b*d*.42);k.block(w,.008,d,M.plankLie,0,h-.012,0);k.stop(w,h,d);});}
function sacks(k,n,w,name='carry:flour'){for(let i=0;i<n;i++){const x=-w/2+(i+.5)*w/n;k.prop(name,x,0,.10+k.between(0,.04),k.rnd()*6,k.between(.95,1.12));}k.stop(w,.22,.18,0,0,.10);}
function books(k,w,rows,h=.13,y0=.06,deep=.095){
  for(const a of [-1,1])k.block(.022,y0+rows*h+.03,deep+.01,M.dark,a*(w/2-.011),0,deep/2);k.block(w+.02,.026,deep+.026,M.darkLie,0,y0+rows*h+.01,deep/2);k.block(w,y0,deep,M.darkLie,0,0,deep/2);k.block(w-.02,rows*h,.008,M.darkLie,0,y0,.005);
  for(let r=0;r<rows;r++){const y=y0+r*h;k.block(w-.03,.010,deep,M.darkLie,0,y-.002,deep/2);let x=-w/2+.03;while(x<w/2-.045){
    if(k.rnd()<.13){for(let i=0;i<4;i++)k.rod(.0075,deep*.8,of('linen',[1,.9,.7]),x+.014+(i%2)*.016,y+.017+(i>>1)*.014,deep*.45,PI/2);x+=.05;continue;}
    if(k.rnd()<.10){const t=k.between(.012,.018);for(let i=0;i<3;i++)k.block(.062,t,.07,of('leather',k.pick([[1.6,1.1,1],[.6,.9,1.6],[.8,1.3,.8]]),{polish:.35}),x+.036,y+.008+i*t,deep*.5,0,k.between(-.15,.15));x+=.078;continue;}
    const t=k.between(.010,.022),q=k.between(.070,.105),lean=k.rnd()<.08?.18:0;k.block(t,q,.066,of('leather',k.pick([[1.35,.62,.5],[.42,.62,1.5],[.6,1.05,.62],[1.5,1.35,1.1],[2.3,1.95,1.4],[.8,.45,.65],[.9,.75,.6],[.35,.7,.75]]),{polish:.35}),x+t/2,y+.008,deep*.55,0,0,-lean,0);k.block(t*1.02,.0035,.067,M.brass,x+t/2,y+.008+q*.78,deep*.55+.0006,0,0,-lean,0);x+=t+.0016+lean*.1;}}
  k.stop(w,y0+rows*h+.03,deep+.01,0,0,deep/2);
}
function lectern(k,x,z,yaw){k.put(x,0,z,yaw,()=>{k.block(.12,.02,.12,M.darkLie);k.block(.03,.24,.03,M.dark,0,.02,0);k.block(.17,.012,.13,M.darkLie,0,.255,0,.45);k.block(.075,.010,.095,of('linen',[1.05,.97,.8]),-.038,.272,.002,.45,0,.05);k.block(.075,.010,.095,of('linen',[1.05,.97,.8]),.038,.272,.002,.45,0,-.05);k.stop(.13,.3,.13);});}
function desk(k,x,z,yaw,w=.36){k.put(x,0,z,yaw,()=>{table(k,w,.20,.23,0,0,M.dark);for(let i=0;i<3;i++)k.block(.075,.0025,.10,of('linen',[1.1,1,.82]),k.between(-.09,.09),.231+i*.002,k.between(-.03,.03),0,k.between(-.5,.5),0,0);k.block(.055,.02,.075,of('leather',[2,1,.8],{polish:.3}),-w*.34,.231,.01,0,.3);k.turned([[0,0],[.014,0],[.016,.014],[.008,.022],[.006,.020],[0,.012]],GLAZED[1],w*.30,.231,-.04);k.rod(.0016,.07,M.linen,w*.31,.27,-.04,.2,0,-.5,.0006,4);lampOn(k,w*.36,.231,.05,.05);stool(k,0,-.19,.13);});}
function pillar(k,x,z,h,r=.055,mat=M.stone){k.put(x,0,z,0,()=>{k.block(r*2.7,.045,r*2.7,mat);k.turned([[r*1.3,.045],[r*1.38,.06],[r*1.1,.075],[r*1.2,.09],[r*1.0,.105]],mat);k.rod(r,h-.27,mat,0,.105+(h-.27)/2,0,0,0,0,r*.90,24);k.turned([[r*.9,0],[r*1.02,.01],[r*.92,.025],[r*1.05,.05],[r*1.5,.11],[r*1.55,.12]],mat,0,h-.165,0,{sides:24});k.block(r*3.2,.045,r*3.2,mat,0,h-.045,0);k.stop(r*2.5,h,r*2.5);});}
/** A round arch between two pillars; it stands along x, w from middle to middle. */
function archway(k,w,h,mat,thick=.10,r=.055){const o=w-r*2.2,s=new T.Shape([[-w/2,0],[-o/2,0]].map(p=>new T.Vector2(...p)));for(let i=16;i>=0;i--){const t=i/16*PI;s.lineTo(Math.cos(t)*o/2,Math.sin(t)*Math.min(o/2,h*.86));}s.lineTo(w/2,0);s.lineTo(w/2,h);s.lineTo(-w/2,h);s.closePath();k.solid(new T.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false,curveSegments:16}),mat,0,0,-thick/2);}
function candles(k,n,w,y,z){for(let i=0;i<n;i++){const h=k.between(.03,.07),x=-w/2+(i+.5)*w/n;k.rod(.008,h,of('linen',[1.2,1.1,.9]),x,y+h/2,z);k.flame(x,y+h,z,.026);}k.lamp(0,y+.10,z+.03,.03+.008*n,{size:.05});}
function armillary(k,s=1){k.turned([[0,0],[.09,0],[.09,.012],[.03,.03],[.016,.06],[.020,.12],[.012,.16],[0,.16]],M.brass,0,0,0,{scale:s});for(const [r,a,b,c] of [[.125,0,0,0],[.12,0,PI/2,0],[.115,PI/2,0,.41],[.105,PI/2,0,-.2],[.09,.6,.8,0]])k.ring(r*s,.0035*s,M.brass,0,.285*s,0,a,b,c);k.ball(.030*s,GLAZED[1],0,.285*s,0);k.span(V(-.06*s,.17*s,-.05*s),V(.06*s,.40*s,.05*s),.0025*s,M.brass,5);k.stop(.18*s,.4*s,.18*s);}
function globe(k,s=1){k.turned([[0,0],[.075,0],[.07,.015],[.02,.03],[.014,.10],[.03,.125]],M.dark,0,0,0,{scale:s});k.ball(.075*s,of('limewash',[.10,.22,.42],{polish:.8}),0,.20*s,0);k.ring(.084*s,.004*s,M.brass,0,.20*s,0,PI/2);k.ring(.084*s,.004*s,M.brass,0,.20*s,0,0,.4,0);k.stop(.16*s,.28*s,.16*s);}
function throne(k,s=1){k.block(.30,.03,.26,M.darkLie,0,0,.16);k.block(.24,.12,.20,M.dark,0,.03,.14);k.pillow(.21,.045,.18,cloth(...RED),0,.148,.15);k.block(.24,.44,.03,M.dark,0,.03,.045);k.solid(new T.CylinderGeometry(.12,.12,.03,24,1,false,0,PI),M.dark,0,.47,.045,PI/2,PI/2,0);k.pillow(.18,.05,.26,cloth(...RED),0,.29,.062,PI/2,0,0);for(const a of [-1,1]){k.block(.026,.10,.19,M.dark,a*.118,.15,.14);k.ball(.017,M.brass,a*.118,.258,.225);k.ball(.02,M.brass,a*.118,.50,.045);}k.ring(.045,.005,M.brass,0,.52,.064);k.stop(.30,.5,.26,0,0,.13);}
const goodsShelf=(k,names,s=.6)=>(x,y,z)=>k.prop(k.pick(names),x,y,z,k.between(-.3,.3),s);

// ---------- walls, windows and ceilings ----------
const doorHoles=(p,side)=>{const sill=p.sill??p.doors[0].y0;return p.doors.filter(d=>d.face===side&&Math.abs(d.y0-sill)<.1).map(d=>({a:side%2?d.z:d.x,y:0,w:d.half*2,h:d.y1-sill,arch:!!d.arch,kind:'door',deep:depthOf(p,d)}));};
const window_=(a,y=.46,w=.15,h=.19,arch=true)=>({a,y,w,h,arch,kind:'window',deep:.075});
const niche=(a,y=.26,w=.14,h=.20,more={})=>({a,y,w,h,arch:true,kind:'niche',deep:.075,...more});
function shell(k,p,h,mat,holes,{base=null,floor=M.stone,sides=[mat,mat,mat,mat]}={}){for(let s=0;s<4;s++)k.wall(s,h,sides[s],[...doorHoles(p,s),...(holes[s]||[])],base);k.floor(floor);for(const [s,list] of Object.entries(holes))for(const q of list)if(q.kind==='niche'&&!q.empty)k.on(+s,q.a,()=>{for(const x of q.w>.17?[-.05,.05]:[0])some(k,.72,x,q.y+.001,-q.deep*.5);});return k;}
const skirting=(k,p,mat,h=.05)=>{const r=k.room,hole=doorHoles(p,0)[0];for(const [s,a,w] of [[1,(r.z0+r.z1)/2,r.z1-r.z0],[2,(r.x0+r.x1)/2,r.x1-r.x0],[3,(r.z0+r.z1)/2,r.z1-r.z0]])if(!doorHoles(p,s).length)k.on(s,a,()=>k.block(w,h,.012,mat,0,0,.004));if(hole){const l=hole.a-hole.w/2-r.x0,q=r.x1-hole.a-hole.w/2;if(l>.02)k.on(0,r.x0+l/2,()=>k.block(l,h,.012,mat,0,0,.004));if(q>.02)k.on(0,r.x1-q/2,()=>k.block(q,h,.012,mat,0,0,.004));}};

// ---------- the rooms ----------
const ROOMS={
  hovel(k,p){
    const {x0,x1,z0,z1}=k.room,wash=k.pick(WASH);shell(k,p,p.h,wash,{1:[window_(-.62,.36,.13,.15)],2:[niche(-.62,.27),niche(-.02,.25,.20,.16)],3:[window_(-.50,.38,.12,.14)]},{floor:of('adobe',[.9,.92,.95])});k.beams(p.h);
    k.on(3,z0+.20,()=>hearth(k,.32,p.h,.10));k.on(2,x1-.36,()=>bed(k,.60,.27));k.rug(.40,.27,carpet(...k.pick([RED,INDIGO,GREEN])),-.30,-.50,k.between(-.12,.12));
    k.put(-.10,0,-.40,.2,()=>{k.turned([[0,.085],[.10,.085],[.105,.095],[.10,.10],[0,.10]],M.wood);k.turned([[.05,0],[.03,.04],[.05,.086]],M.dark);k.prop('carry:bread',0,.10,.01,.4,.42);bowl(k,.7,GLAZED[1],-.06,.10,-.03);k.stop(.18,.1,.18);});
    k.on(1,-.33,()=>{bigJar(k,-.0,.11,.92);});k.on(0,.10,()=>{chest(k,.26,.14,.13);});k.on(2,-.30,()=>{board(k,.34,.44,(x,y,z)=>some(k,.62,x,y,z));k.prop('prop:bzbasket',-.02,0,.13,1,.9);});
    k.prop('prop:bzpot',x0+.12,0,z1-.12,1,.72).stop(.15,.17,.15,x0+.12,0,z1-.12);hanging(k,-.32,p.h-.17,-.58,p.h,.05,.8);
  },
  house(k,p){
    const {x0,x1,z0,z1}=k.room,colour=k.pick([RED,INDIGO,GREEN]);shell(k,p,p.h,k.pick(WASH),{1:[window_(-.60,.42)],2:[niche(-.45),niche(-.22,.26,.14,.20),window_(.42,.44)],3:[window_(-.42,.42,.13,.16)]},{floor:of('paving'),base:{h:.16,mat:of('limewash',[.75,.42,.26])}});k.beams(p.h);
    k.on(3,z0+.22,()=>hearth(k,.36,p.h,.12));k.on(1,-.60,()=>bed(k,.58,.30,colour));k.rug(.62,.38,carpet(...colour),-.18,-.56);
    k.put(-.10,0,-.60,0,()=>{table(k,.34,.20,.20,0,0);k.prop('carry:bread',.05,.20,0,.5,.45);jug(k,.72,M.copper,-.11,.20,-.03);bowl(k,.8,GLAZED[0],-.03,.20,.04);bowl(k,.7,GLAZED[2],.13,.20,-.05);});stool(k,-.34,-.56);stool(k,-.10,-.42,.14);
    k.on(2,.10,()=>shelf(k,.34,3,(x,y,z)=>some(k,.70,x,y,z)));k.on(0,.18,()=>chest(k,.32,.16,.15));k.on(0,.52,()=>{ // a loom with the cloth on it
      for(const a of [-1,1])k.block(.022,.52,.03,M.dark,a*.15,0,.10);for(const y of [.05,.46])k.rod(.013,.32,M.wood,0,y,.10,0,0,PI/2);k.block(.26,.17,.004,cloth(...colour),0,.07,.10);for(let i=0;i<26;i++)k.rod(.0011,.24,M.linen,-.125+i*.01,.35,.10,0,0,0,.0011,4);k.stop(.32,.5,.05,0,0,.10);});
    k.prop('prop:bzpot',x0+.12,0,z1-.12,1,.9).stop(.17,.2,.17,x0+.12,0,z1-.12);hanging(k,-.10,p.h-.24,-.58,p.h-.03,.075);k.on(0,.35,()=>sconce(k,.52,.03));
  },
  villa(k,p){
    const {x0,x1,z0,z1}=k.room;shell(k,p,p.h,of('limewash',[1.04,1,.94]),{1:[window_(-.70,.46,.17,.24),window_(-.34,.46,.17,.24)],2:[niche(-.62,.30,.15,.26,{back:tiles()}),niche(-.10,.30,.15,.26,{back:tiles()}),niche(.36,.30,.15,.26,{back:tiles()})],3:[window_(-.66,.46,.16,.22)]},{floor:marble(.92,.92,.95,.75),base:{h:.22,mat:tiles()}});
    k.beams(p.h,M.dark,of('planks',[1.3,1.0,.75],{polish:.4,lie:2}),.15);for(let s=1;s<4;s++)k.on(s,s===2?(x0+x1)/2:(z0+z1)/2,()=>k.block(s===2?x1-x0:z1-z0,.018,.018,M.darkLie,0,.22,.004));
    k.on(2,-.13,()=>divan(k,1.02,RED));k.on(1,-.62,()=>divan(k,.40,INDIGO));k.rug(.86,.46,carpet(...RED),-.10,-.42);k.rug(.36,.24,carpet(...INDIGO),.38,-.20,.1);
    k.put(-.12,0,-.45,.3,()=>{k.turned([[0,.105],[.12,.105],[.128,.115],[.12,.122],[0,.120]],M.brass,0,0,0,{sides:28});for(let i=0;i<4;i++){const a=i*PI/2;k.span(V(Math.cos(a)*.09,0,Math.sin(a)*.09),V(-Math.cos(a)*.09,.105,-Math.sin(a)*.09),.006,M.dark,6);}jug(k,.75,M.brass,-.04,.12,-.03);for(const [x,z] of [[.05,.03],[-.05,.06],[.06,-.05]])bowl(k,.45,GLAZED[1],x,.12,z);k.prop('carry:dates',.0,.12,.05,0,.33);k.stop(.22,.12,.22);});
    k.on(3,-.30,()=>{chest(k,.34,.17,.17);lampOn(k,.10,.17,.09,.045);});k.on(0,.30,()=>books(k,.34,3));k.on(3,-.66,()=>hearth(k,.30,p.h,.08));hanging(k,-.10,p.h-.30,-.44,p.h-.03,.11,1.25);k.prop('prop:bzpot',x1-.13,0,z1-.12,1,.95).stop(.18,.2,.18,x1-.13,0,z1-.12);k.on(0,-.02,()=>tapestry(k,.20,.34,.66,INDIGO));
  },
  woodcutter(k,p){
    const {x0,x1,z0,z1}=k.room;shell(k,p,p.h,M.plank,{1:[window_(-.60,.42)],2:[window_(-.30,.44,.16,.16)],3:[]},{floor:of('planks',[.8,.8,.82],{lie:2}),base:{h:.12,mat:of('sandrock')}});k.beams(p.h,M.wood);
    k.on(2,-.66,()=>{k.prop('store:wood',0,0,.13,0,.95);k.prop('store:wood',.01,.13,.12,PI,.85);k.stop(.40,.26,.25,0,0,.13);});
    k.on(1,-.62,()=>hearth(k,.32,p.h,.11));k.on(2,-.12,()=>bed(k,.56,.25,GREEN));k.on(0,-.05,()=>{table(k,.34,.17,.24);k.prop('axe',-.02,.262,.10,.3,1);k.prop('carry:bread',.12,.24,.09,1,.4);board(k,.36,.48,(x,y,z)=>some(k,.6,x,y,z));});
    k.put(-.28,0,-.43,.4,()=>{k.rod(.07,.15,M.wood,0,.075,0,0,0,0,.066,16);k.stop(.13,.15,.13);});k.on(3,-.48,()=>{for(const y of [.40,.52])k.block(.30,.022,.02,M.darkLie,0,y,.01);for(const [x,l] of [[-.10,.34],[0,.30],[.10,.36]]){k.rod(.007,l,M.wood,x,.42,.035,0,0,.04);k.block(.055,.034,.012,M.steel,x+.018,.42+l*.42,.035,0,0,.04);}});
    k.prop('carry:wood',x0+.17,0,z1-.44,.2,.8);hanging(k,-.38,p.h-.22,-.60,p.h-.02,.06,.9);k.rug(.34,.24,carpet(...GREEN),-.12,-.58);
  },
  bakery(k,p){
    const {x0,x1,z0,z1}=k.room;shell(k,p,p.h,of('limewash',[1.03,.98,.9]),{1:[window_(-.68,.40,.15,.18)],2:[window_(-.02,.42,.15,.17)],3:[]},{floor:of('terracotta',[1.1,1.15,1.1])});k.beams(p.h);
    k.on(3,-.63,()=>{ // the oven, a low dome of clay with a fire at its back
      const R=.235;k.block(.54,.16,.42,M.brick,0,0,.20);k.turned([[R,0],[R*1.0,.05],[R*.92,.12],[R*.72,.19],[R*.4,.235],[0,.25]],M.adobe,0,.16,.19,{sides:28});k.block(.20,.19,.10,M.adobe,0,.16,.40,0,0,0,.03);k.solid(new T.CircleGeometry(.066,20),M.soot,0,.245,.4515);k.block(.132,.075,.004,M.soot,0,.17,.4508,0,0,0,0);k.pillow(.11,.030,.006,M.ember,0,.172,.454);for(const x of [-.028,.004,.032])k.flame(x,.182,.455,.060);
      for(let i=0;i<9;i++){const t=(i+.5)/9*PI;k.block(.030,.022,.026,M.brick,Math.cos(t)*.083,.243+Math.sin(t)*.083-.011,.448,0,0,t,.003);}k.rod(.055,p.h-.38,M.adobe,0,.38+(p.h-.38)/2,.12,0,0,0,.05,14);k.lamp(0,.22,.53,.13,{size:.05,colour:[1,.54,.24],flicker:.22});k.stop(.54,.42,.42,0,0,.20);k.stop(.22,.34,.06,0,0,.43);});
    k.put(-.10,0,-.66,0,()=>{table(k,.46,.20,.25,0,0);for(let i=0;i<6;i++)k.ball(k.between(.020,.025),of('limewash',[1.2,1.05,.8]),-.17+i%3*.055,.262,-.045+(i/3|0)*.055,.7);k.block(.15,.0015,.12,of('limewash',[1.3,1.25,1.15]),.10,.2505,.01,0,.2,0,0);k.rod(.014,.17,M.wood,.10,.268,.02,0,.5,PI/2);});
    k.on(2,.24,()=>shelf(k,.30,3,goodsShelf(k,['carry:bread'],.38),.20,.14,.12));k.on(1,-.60,()=>{shelf(k,.40,3,goodsShelf(k,['carry:bread','store:bread'],.36),.18,.14,.13);});k.on(0,-.52,()=>sacks(k,4,.52));k.on(0,.32,()=>{k.prop('prop:bzbasket',0,0,.11,1,1);k.prop('carry:bread',0,.035,.11,.7,.62);});
    k.on(2,-.42,()=>{for(const [x,l] of [[-.06,.50],[.02,.54]]){k.rod(.006,l,M.wood,x,l/2,.03,-.05);k.block(.085,.10,.006,M.wood,x,l-.03,.018,-.05,0,0,.002);}});hanging(k,-.02,p.h-.18,-.50,p.h-.02,.055,.85);
  },
  fletcher(k,p){
    const {x0,x1,z0,z1}=k.room;shell(k,p,p.h,k.pick(WASH.slice(0,2)),{1:[window_(-.74,.44)],2:[window_(-.50,.46,.16,.18),window_(.50,.46,.16,.18)],3:[window_(-.74,.44)]},{floor:of('planks',[.9,.9,.9],{lie:2})});k.beams(p.h);
    k.on(2,.0,()=>{for(const [y,n] of [[.58,5]])for(let i=0;i<n;i++)bow(k,-.27+i*.135,.44,.022,.92,k.between(-.05,.05));for(const y of [.32,.58])k.block(.70,.016,.016,M.darkLie,0,y,.006);bench(k,.60,0,.09,.13);arrows(k,14,-.12,.13,.09,false);arrows(k,14,.14,.13,.09,false);});
    k.on(3,-.74,()=>{table(k,.36,.18,.24);arrows(k,16,0,.24,.10,false);k.prop('carry:bows',.05,.24,.08,.1,.6);k.block(.05,.010,.018,M.steel,-.13,.24,.13,0,.6);});stool(k,-.58,-.66,.15);
    k.on(1,-.74,()=>shelf(k,.38,3,(x,y,z)=>{if(k.rnd()<.6)arrows(k,9,x,y,z);else some(k,.6,x,y,z);},.12,.17,.10));quiver(k,.62,-.58);quiver(k,.53,-.55,.95);k.on(0,-.40,()=>{barrel(k,-.12,.12,.9,true);arrows(k,26,-.12,.04,.12);barrel(k,.05,.11,.8,true);for(let i=0;i<7;i++)k.rod(.006,.44,M.wood,.05+k.between(-.03,.03),.25,.11+k.between(-.03,.03),k.between(-.08,.08),0,k.between(-.08,.08));});
    k.on(2,-.50,()=>chest(k,.26,.15,.14));hanging(k,.05,p.h-.20,-.72,p.h-.02,.07);
  },
  granary(k,p){
    const {x0,x1,z0,z1}=k.room;shell(k,p,p.h,of('mudbrick'),{1:[window_(-.74,.50,.12,.14)],2:[window_(.0,.52,.13,.14),window_(.62,.52,.13,.14)],3:[window_(-.74,.50,.12,.14)]},{floor:of('planks',[.85,.85,.85],{lie:2})});k.beams(p.h);
    for(const [a,b] of [[.22,.58],[.58,.94]])k.put((a+b)/2,0,-.84,0,()=>{const w=b-a;for(let i=0;i<4;i++)k.block(w,.052,.014,M.plankLie,0,i*.056,.13);for(const s of [-1,1])k.block(.018,.24,.26,M.plank,s*w/2,0,0);k.pillow(w-.01,.20,.27,of('thatch',[1.5,1.35,.9]),0,.05,0);for(let i=0;i<60;i++)k.ball(.005,of('thatch',[1.8,1.5,.9]),k.between(-w/2+.03,w/2-.03),.23+k.between(-.01,.012),k.between(-.09,.09));k.stop(w,.24,.27);});
    k.on(3,-.74,()=>sacks(k,3,.40));k.on(2,-.60,()=>sacks(k,4,.50));k.on(2,-.60,()=>{k.prop('carry:flour',-.06,.20,.10,1.2,.95);k.prop('carry:flour',.08,.20,.11,3,.95);},0);k.on(2,-.12,()=>{bigJar(k,-.12,.12,1.2);bigJar(k,.09,.11,1.0);});
    k.on(0,.10,()=>{k.prop('carry:wheat',0,0,.12,.2,.95);k.prop('carry:wheat',-.02,.13,.12,.35,.9);k.stop(.34,.28,.2,0,0,.11);});k.on(0,.55,()=>{barrel(k,-.10,.11);crate(k,.12,.10);});k.put(-.02,0,-.62,.3,()=>{k.prop('prop:bzbasket',0,0,0,0,.85);});k.on(3,-.56,()=>sconce(k,.50,.04));hanging(k,.30,p.h-.20,-.70,p.h-.02,.05,.9);
    k.on(0,.86,()=>{k.rod(.006,.50,M.wood,0,.25,.04,-.08);for(let i=-1;i<2;i++)k.rod(.003,.10,M.wood,i*.018,.53,.02,-.08);});
  },
  armoury(k,p){
    const {x0,x1,z0,z1}=k.room,m=(z0+z1)/2;shell(k,p,p.h,of('ashlar',[.92,.92,.95]),{1:[window_(-.40,.66,.14,.20)],2:[window_(-.42,.68,.14,.20),window_(.42,.68,.14,.20)],3:[window_(-.40,.66,.14,.20)]},{floor:of('paving',[.9,.9,.92],{polish:.2})});k.beams(p.h,M.dark);
    k.on(3,-.40,()=>spearRack(k,.66,11));k.on(1,-.40,()=>{for(const y of [.30,.52])k.block(.68,.020,.020,M.darkLie,0,y,.008);for(let i=0;i<7;i++)sword(k,-.27+i*.09,.53,.028,.36,PI);k.block(.68,.03,.12,M.darkLie,0,.02,.06);for(let i=0;i<5;i++)k.prop('carry:armor',-.26+i*.13,.05,.065,0,.52);k.stop(.68,.2,.13,0,0,.06);});
    k.on(2,0,()=>{for(let i=0;i<5;i++)roundShield(k,-.46+i*.23,.50,.010,.095,[[2.8,.55,.4],[.5,.7,1.6],[2.8,.55,.4],[.5,.7,1.6],[2.8,.55,.4]][i]);k.block(1.10,.022,.16,M.woodLie,0,.20,.08);for(const a of [-1,0,1])k.block(.03,.20,.14,M.dark,a*.5,0,.08);for(let i=0;i<5;i++)helmet(k,-.42+i*.21,.222,.08);k.stop(1.10,.22,.16,0,0,.08);});
    k.put(0,0,-.42,0,()=>{table(k,.50,.22,.24,0,0,M.dark);k.prop('carry:swords',-.02,.24,.0,.35,.9);k.block(.07,.028,.022,of('sandstone',[.7,.72,.75]),-.17,.24,.06,0,.4);});
    k.on(0,-.56,()=>{barrel(k,0,.11,1,true);for(let i=0;i<6;i++)spear(k,k.between(-.03,.03),.05,.11+k.between(-.03,.03),.60,0,k.between(-.09,.09));});k.on(0,.56,()=>crate(k,0,.11,1.2));k.on(0,.32,()=>torch(k,.62,.09));k.on(0,-.32,()=>torch(k,.62,.09));hanging(k,0,p.h-.36,-.42,p.h-.05,.09,1.2);
  },
  spears(k,p){
    const {x0,x1,z0,z1}=k.room,m=(x0+x1)/2;shell(k,p,p.h,k.pick(WASH),{1:[window_(-.70,.46)],2:[window_(m,.50,.16,.16)],3:[]},{floor:of('planks',[.85,.85,.85],{lie:2})});k.beams(p.h);
    k.on(3,-.62,()=>spearRack(k,.52,9));k.on(2,m,()=>{table(k,.56,.18,.24);for(let i=0;i<6;i++)k.solid(new T.ConeGeometry(.013,.075,4),M.steel,-.20+i*.05,.248,.09+k.between(-.02,.02),PI/2,k.between(-.3,.3),0,V(1,1,.4));k.rod(.016,.03,of('sandstone',[.6,.62,.66]),.16,.255,.10);for(let i=0;i<5;i++)k.rod(.0065,.52,M.wood,.02,.247+i*.004,.13+i*.004,0,0,PI/2);});
    k.on(1,-.44,()=>{barrel(k,0,.11,1,true);for(let i=0;i<9;i++)k.rod(.0065,.56,M.wood,k.between(-.035,.035),.31,.11+k.between(-.035,.035),k.between(-.07,.07),0,k.between(-.07,.07));});k.on(1,-.76,()=>{for(let i=0;i<2;i++)roundShield(k,-.06+i*.20,.32+i*.10,.010,.08,[2.4,.6,.4]);});k.put(m,0,-.60,0,()=>stool(k,0,0,.15));k.on(0,.72,()=>chest(k,.24,.14,.13));k.on(0,.13,()=>sconce(k,.52,.05));hanging(k,m,p.h-.20,-.60,p.h-.02,.06,.9);
  },
  chapel(k,p){
    const {x0,x1,z0,z1}=k.room,m=(x0+x1)/2,c=(z0+z1)/2;shell(k,p,p.h,of('limewash',[1.06,1.03,.97]),{1:[window_(-.62,.50,.15,.24),window_(-.32,.50,.15,.24)],2:[niche(m,.10,.30,.62,{back:tiles(),deep:.12,empty:true}),window_(m-.44,.50,.15,.24),window_(m+.44,.50,.15,.24)],3:[window_(-.62,.50,.15,.24),window_(-.32,.50,.15,.24)]},{floor:marble(.95,.95,.98,.75),base:{h:.26,mat:tiles()}});
    k.dome(p.h,m,c,.34,.32,of('limewash',[1.06,1.03,.97]),of('limewash',[.35,.62,.72],{polish:.3}),{eye:.07,ring:M.brass});
    k.on(2,m,()=>{for(const a of [-1,1])k.put(a*.185,0,.02,0,()=>{const W=of('limewash',[1.08,1.06,1.02],{polish:.5});k.rod(.018,.56,W,0,.28,0,0,0,0,.016,16);k.block(.05,.03,.05,W,0,.56,0);k.block(.05,.03,.05,W);});k.ring(.172,.013,M.brass,0,.57,.012,0,0,0,PI);candles(k,5,.24,.10,-.05);});
    k.rug(.70,.42,carpet(...RED),m,c+.02);for(let i=0;i<3;i++)k.rug(.17,.28,carpet(...[INDIGO,GREEN,INDIGO][i]),m-.44+i*.44,-.20);lectern(k,m+.26,z0+.16,-.4);k.on(3,-.46,()=>bench(k,.42));k.on(1,-.46,()=>books(k,.40,2));hanging(k,m,p.h-.22,c,p.h+.34,.13,1.5);k.on(0,x0+.2,()=>sconce(k,.52,.035));k.on(0,x1-.2,()=>sconce(k,.52,.035));
  },
  bath(k,p){
    const {x0,x1,z0,z1}=k.room,c=(z0+z1)/2;shell(k,p,p.h,of('limewash',[1.0,1.02,.98]),{1:[window_(-.28,.52),window_(.10,.52)],3:[window_(c,.52)]},{floor:marble(.9,.93,.95,.75),base:{h:.34,mat:tiles()}});
    k.dome(p.h,.42,c,.33,.26,of('limewash',[1.0,1.02,.98]),of('limewash',[1,1.02,1]),{eye:.075});
    k.put(.46,0,c,0,()=>{const w=.66,d=.62;for(const [x,z,a,b] of [[0,d/2,w,.05],[0,-d/2,w,.05],[-w/2,0,.05,d+.05],[w/2,0,.05,d+.05]]){k.block(a,.13,b,tiles(.9,1,1),x,0,z,0,0,0,.004);k.block(a+.016,.018,b+.016,marble(1.12,1.12,1.1,.7),x,.13,z);}const q=[V(-w/2,.115,d/2),V(w/2,.115,d/2),V(w/2,.115,-d/2),V(-w/2,.115,-d/2)];k.face(q,M.water,q);k.stop(w+.06,.15,d+.06);});
    k.on(1,c,()=>{k.turned([[.04,0],[.05,.03],[.03,.05],[0,.05]],M.brass,0,.30,.03,{rx:PI/2});k.rod(.006,.17,of('limewash',[.5,.8,.85],{polish:1}),0,.22,.065);});
    k.on(3,c,()=>{k.block(.62,.13,.16,tiles(),0,0,.08);k.block(.63,.016,.17,marble(1.12,1.12,1.1,.7),0,.13,.083);k.stop(.63,.15,.17,0,0,.08);for(let i=0;i<3;i++)k.block(.10,.022,.075,cloth(...[CREAM,TEAL,CREAM][i]),-.18,.146+i*.022,.08,0,.05*i);jug(k,.8,M.copper,.06,.146,.08);bowl(k,1,M.brass,.18,.146,.08);});
    k.on(2,-.52,()=>{for(const [x,q] of [[-.09,CREAM],[.08,TEAL]])k.put(x,0,0,0,()=>hung(k,.13,.26,.52,cloth(...q),false));k.rod(.006,.40,M.brass,0,.525,.014,0,0,PI/2);});k.on(0,-.52,()=>{bigJar(k,-.08,.11,1);k.prop('prop:bzbasket',.12,0,.11,1,.8);});
    k.steam=[[.46,.16,c],[.60,.16,c+.12],[.32,.16,c-.12]].map(v=>V(...v).applyMatrix4(k.at).toArray());k.on(0,.42,()=>sconce(k,.56,.045));k.on(2,.42,()=>sconce(k,.56,.045));hanging(k,-.42,p.h-.24,c,p.h,.06);
  },
  dungeon(k,p){
    const {x0,x1,z0,z1}=k.room,wall=of('sandrock',[.62,.64,.68]),y=k.vault(p.h,.30,wall,{mat:of('ashlar',[.6,.6,.62]),step:.50,r:.024});shell(k,p,y,wall,{},{floor:of('paving',[.62,.64,.68],{polish:.3})});
    for(const s of [-1,1])for(let i=0;i<1;i++){const a=s*.52;k.put(a,0,-.64,0,()=>{const w=.50;for(let j=0;j<=9;j++)k.rod(.0065,y+.16,M.iron,-w/2+j*w/9,(y+.16)/2,0,0,0,0,.0065,7);for(const h of [.05,.32,.58])k.block(w,.016,.014,M.iron,0,h,0);k.block(.06,.07,.02,M.iron,.02,.29,.01);k.stop(w,p.h,.02);k.stop(.02,p.h,.25,-s*w/2,0,-.12);for(let j=0;j<5;j++)k.rod(.0065,y+.2,M.iron,-s*w/2,(y+.2)/2,-.02-j*.05,0,0,0,.0065,7);});
      k.on(2,a,()=>{k.pillow(.30,.05,.15,of('thatch',[1,.95,.75]),0,0,.10);for(const x of [-.08,.08]){k.ring(.016,.004,M.iron,x,.42,.012);for(let j=0;j<7;j++)k.ring(.008,.0024,M.iron,x,.40-j*.0125,.014,0,j%2*PI/2);k.ring(.017,.004,M.iron,x,.30,.018,PI/2);}bowl(k,.7,M.clay,.18,0,.14);});}
    k.on(3,-.34,()=>{table(k,.26,.16,.22,0,.10,M.dark);k.prop('relic:cup',.05,.26,.10,0,.075);for(let i=0;i<4;i++)k.ring(.010,.002,M.iron,-.06+i*.01,.225,.10+i*.005,PI/2,0,.2*i);lampOn(k,-.05,.22,.06,.03);});stool(k,-.50,-.32,.14);k.on(1,-.36,()=>{barrel(k,-.06,.11);crate(k,.13,.10,.8);});k.on(0,.42,()=>torch(k,.44,.10));k.on(0,-.42,()=>torch(k,.44,.10));k.on(2,0,()=>torch(k,.46,.07));
  },
  hall(k,p){ // the lord's own: columns, a throne on steps, banners, a long table
    const {x0,x1,z0,z1}=k.room,W=x1-x0,D=z1-z0,big=W>2.5,grand=W>4,low=p.h<1,stone=big?marble(1.12,1.1,1.06,.6):marble(1,.95,.86,.3),n=big?grand?4:3:2,side=grand?1.0:big?W*.27:W*.31,hs=big?p.h-(p.h>1.7?.55:.42):p.h-.24,wy=grand?1.30:big?.92:.40,wh=grand?.62:big?.36:.22,step=D/n,zs=Array.from({length:n},(_,i)=>z0+(i+.5)*step);
    const windows=zs.map(z=>window_(z,wy,big?.24:.17,wh));shell(k,p,p.h,big?of('limewash',[1.02,.98,.92]):of('masonry',[.98,.97,.95]),{1:windows,3:windows,2:big?[window_(-side-.1,wy,.24,wh),window_(side+.1,wy,.24,wh)]:[]},{floor:big?marble(.8,.82,.86,.85):of('paving',[.95,.95,.95],{polish:.3}),base:big?{h:.34,mat:tiles()}:{h:.10,mat:of('sandrock',[.8,.8,.82])}});k.beams(p.h,M.dark,of('planks',[1.25,1,.8],{polish:.3,lie:2}),big?.26:.18);
    const posts=[z0+.02,...zs.slice(0,-1).map(z=>z+step/2),z1-.02];const up=p.up?.gallery&&p.up.floors[0].y-k.floorAt; // under a gallery the columns end at its edge, and light posts go on to the roof
    for(const s of [-1,1]){for(const z of posts.slice(1,-1)){pillar(k,s*side,z,up?up-SLAB-.09:hs,big?.075:.055,stone);if(up)k.turned([[.030,0],[.030,.30],[.036,.31],[.022,.34],[.020,(p.h-up)*.6],[.024,p.h-up-.10],[.040,p.h-up-.05],[.040,p.h-up]],M.dark,s*side,up,z,{sides:12});}if(!up)for(let i=0;i<posts.length-1;i++){const a=posts[i],b=posts[i+1];k.put(s*side,hs,(a+b)/2,PI/2,()=>archway(k,b-a,p.h-hs-.04,stone,big?.13:.10,big?.075:.055));}}
    const dais=big?.62:.42,steps=big?3:2;for(let i=0;i<steps;i++){const w=side*1.5+(steps-i)*.08,d=dais-i*.09;k.put(0,0,z0,0,()=>{k.block(w,.045,d,stone,0,i*.045,d/2);});}k.dais={w:side*1.5+.08,z:z0+dais,h:steps*.045};
    k.put(0,steps*.045,0,0,()=>{k.on(2,0,()=>throne(k,1));for(const s of [-1,1])k.on(2,s*.28,()=>{k.turned([[0,0],[.045,0],[.04,.012],[.010,.03],[.010,.34],[.05,.36],[.055,.385],[.03,.38],[0,.37]],M.brass,0,0,.16);k.pillow(.07,.025,.07,M.ember,0,.365,.16);k.flame(0,.385,.16,.085);k.flame(.014,.38,.165,.06);k.lamp(0,.45,.17,big?.22:.12,{size:.05,colour:[1,.56,.26],flicker:.18});k.stop(.08,.4,.08,0,0,.16);});});
    k.on(2,0,()=>k.put(0,0,.0,0,()=>tapestry(k,big?.62:.46,big?Math.min(.95,p.h*.55):.30,big?Math.min(1.62,p.h-.14):.75,RED)));k.rug(big?.52:.34,D-dais-.22,carpet(...RED),0,(z0+dais+z1)/2);
    const banner=(s,z)=>k.on(s,z,()=>{hung(k,big?.20:.13,big?.52:.30,grand?1.0:big?.74:p.h-.10,cloth(...k.pick([RED,INDIGO])));});for(const z of posts.slice(1,-1)){banner(1,z);if(big)banner(3,z);}
    if(big)for(const s of [-1,1]){const x=s*(side+(W/2-side)/2+.02);k.put(x,0,.15,PI/2,()=>{table(k,1.05,.26,.25,0,0,M.dark);for(let i=0;i<4;i++){const u=-.38+i*.25;k.turned([[0,0],[.05,.0],[.056,.006],[.0,.004]],M.brass,u,.25,0);k.prop(k.pick(['carry:bread','carry:dates','carry:cheese']),u,.254,0,k.rnd()*6,.40);bowl(k,.55,k.pick(GLAZED),u+.10,.25,.07);jug(k,.6,M.brass,u+.12,.25,-.06);}bench(k,1.0,0,.21);bench(k,1.0,0,-.21);});}
    else{k.on(1,-.62,()=>{table(k,.44,.18,.24,0,.11,M.dark);k.prop('carry:bread',.08,.24,.10,.3,.42);jug(k,.7,M.brass,-.10,.24,.08);bowl(k,.8,GLAZED[1],0,.24,.13);});k.on(3,-.62,()=>{chest(k,.30,.16,.16);});k.on(0,.64,()=>spearRack(k,.34,6,.62));k.on(1,-.02,()=>{for(const [x,y] of [[-.11,.44],[.11,.44]])roundShield(k,x,y,.010,.085,[2.8,.5,.35]);sword(k,0,.66,.02,.24,PI);k.pillow(.001,.001,.001,M.linen);barrel(k,0,.11);});}
    if(big)for(const s of [-1,1])for(const z of [z0+.35])k.put(s*(W/2-.35),0,z,0,()=>{chest(k,.42,.22,.22,0,0);k.prop(s>0?'relic:camel':'relic:cup',0,.31,0,s*.5,.17);});
    for(const z of big?[z0+D*.42,z0+D*(grand?.70:.66)]:[(z0+z1)/2+.1])hanging(k,0,p.h-(big?Math.min(.70,p.h*.33):.13),z,p.h-(big?.06:.02),big?.30:.16,big?2.2:1);
  },
  palace(k,p){ // the sovereign's own rooms: long and low divans, a bed of state, books
    const {x0,x1,z0,z1}=k.room,c=(z0+z1)/2;shell(k,p,p.h,of('limewash',[1.06,1.0,.90]),{1:[window_(c,.44,.18,.34)],2:[niche(-1.02,.36,.16,.30,{back:tiles()}),window_(-.52,.44,.18,.34),niche(0,.36,.24,.42,{back:tiles()}),window_(.52,.44,.18,.34)],3:[window_(c,.44,.18,.34)]},{floor:marble(.92,.90,.86,.8),base:{h:.30,mat:tiles()}});k.beams(p.h,M.dark,of('planks',[1.3,1,.8],{lie:2,polish:.3}),.18);
    k.on(2,0,()=>divan(k,.92,RED));k.on(3,c-.02,()=>{bed(k,.56,.32,INDIGO,.10);});k.on(2,.86,()=>books(k,.40,4));k.on(0,-.52,()=>chest(k,.36,.17,.17));k.on(0,.52,()=>{table(k,.40,.18,.24,0,.10,M.dark);k.prop('relic:astrolabe',-.09,.33,.09,.4,.15);lampOn(k,.12,.24,.09,.06);});
    k.rug(.92,.34,carpet(...INDIGO),0,-1.96);k.put(1.22,0,z0+.16,0,()=>globe(k,.9));hanging(k,-.02,p.h-.34,-2.02,p.h-.03,.12,1.7);hanging(k,-.86,p.h-.30,-2.02,p.h-.03,.085,1.1);k.on(0,1.18,()=>sconce(k,.56,.05));k.on(0,-.98,()=>sconce(k,.56,.05));
  },
  barracks(k,p){
    const {x0,x1,z0,z1}=k.room,m=(z0+z1)/2;shell(k,p,p.h,of('mudbrick',[1.05,1.05,1.05]),{1:[window_(-.95,.60),window_(-.50,.60)],2:[-.93,-.31,.31,.93].map(a=>window_(a,.66,.15,.18)),3:[window_(-.95,.60),window_(-.50,.60)]},{floor:of('paving',[.95,.95,.95]),base:{h:.18,mat:of('sandrock',[.85,.85,.85])}});k.beams(p.h,M.dark);
    for(const a of [-.90,-.30,.30,.90])k.on(2,a,()=>{for(const y of [.10,.40])k.put(0,y-.10,0,0,()=>{const n=k.boxes.length;bed(k,.54,.26,y<.2?RED:INDIGO,.105);if(y>.2)k.boxes.length=n;});for(const s of [-1,1])for(const z of [.03,.26])k.block(.024,.56,.024,M.dark,s*.258,0,z);k.stop(.54,.5,.27,0,0,.14);});
    k.on(3,-.62,()=>spearRack(k,.52,9));k.on(1,-.62,()=>{for(const y of [.32,.50])k.block(.56,.018,.018,M.darkLie,0,y,.008);for(let i=0;i<3;i++)roundShield(k,-.19+i*.19,.42,.012,.085,[2.6,.5,.35]);for(let i=0;i<4;i++)helmet(k,-.20+i*.13,.165,.08);k.block(.56,.02,.15,M.woodLie,0,.145,.08);for(const a of [-1,1])k.block(.03,.15,.13,M.dark,a*.24,0,.08);k.stop(.56,.17,.15,0,0,.08);});
    k.put(0,0,-.66,0,()=>{table(k,.62,.22,.24,0,0);for(let i=0;i<3;i++){bowl(k,.7,M.wood,-.20+i*.18,.24,.05);}k.prop('carry:bread',.0,.24,-.03,.2,.45);jug(k,.8,M.clay,.22,.24,-.03);k.prop('carry:cheese',-.18,.24,-.04,.4,.45);});for(const s of [-1,1])k.put(0,0,-.66+s*.19,0,()=>bench(k,.58,0,0));
    k.on(0,-.55,()=>{chest(k,.30,.16,.15,-.20);chest(k,.30,.16,.15,.16);});k.on(0,.55,()=>{barrel(k,-.18,.11);crate(k,.04,.10);k.prop('carry:armor',.22,0,.11,.2,.9);});k.on(0,-.32,()=>torch(k,.56,.08));k.on(0,.32,()=>torch(k,.56,.08));hanging(k,-.62,p.h-.32,m,p.h-.05,.08,1.1);hanging(k,.62,p.h-.32,m,p.h-.05,.08,1.1);
  },
  teahouse(k,p){
    const {x0,x1,z0,z1}=k.room,m=(x0+x1)/2;shell(k,p,p.h,of('limewash',[1.05,.97,.84]),{1:[window_(-1.50,.44,.17,.24)],2:[-.62,-.10,.42,.94,1.42].map((a,i)=>i%2?niche(a,.44,.18,.24,{back:tiles()}):window_(a,.44,.18,.24)),3:[window_(-1.50,.44,.17,.24)]},{floor:of('planks',[1.05,1,.95],{lie:2,polish:.35}),base:{h:.24,mat:tiles()}});k.beams(p.h,M.dark,of('planks',[1.3,1,.8],{lie:2,polish:.3}));
    for(const [a,q] of [[-.42,RED],[.42,INDIGO],[1.26,RED]])k.on(2,a,()=>divan(k,.72,q));for(const [x,q] of [[-.42,INDIGO],[.42,RED],[1.26,GREEN]]){k.rug(.62,.30,carpet(...q),x,-1.47);k.put(x,0,-1.47,0,()=>{k.turned([[0,.085],[.10,.085],[.106,.093],[.10,.10],[0,.098]],M.brass,0,0,0,{sides:26});for(let i=0;i<3;i++){const t=i*2.09;k.span(V(Math.cos(t)*.07,0,Math.sin(t)*.07),V(Math.cos(t)*.04,.086,Math.sin(t)*.04),.006,M.dark,6);}jug(k,.62,M.copper,-.02,.099,-.03);for(let i=0;i<3;i++)bowl(k,.42,GLAZED[i],.05*Math.cos(i*1.6+.4),.099,.05*Math.sin(i*1.6+.4));k.stop(.18,.1,.18);});for(const s of [-1,1])k.pillow(.15,.06,.15,cloth(...k.pick([SAFFRON,TEAL,PLUM])),x+s*.22,.006,-1.44,0,s*.2);}
    k.on(0,.62,()=>{table(k,.72,.20,.27,0,.12,M.dark);k.put(-.20,.27,.12,0,()=>{k.turned([[0,0],[.06,0],[.05,.02],[.075,.07],[.085,.13],[.07,.18],[.03,.20],[.022,.24],[.03,.245],[0,.27]],M.copper,0,0,0,{sides:26});k.span(V(.08,.06,0),V(.125,.075,0),.006,M.brass,7);for(const s of [-1,1])k.ring(.02,.004,M.brass,s*.0,.15,s*.085);});for(let i=0;i<6;i++)bowl(k,.45,k.pick(GLAZED),.02+(i%3)*.06,.27,.08+(i/3|0)*.06);k.prop('carry:tea',.28,.27,.12,0,.5);});k.on(0,.62,()=>board(k,.70,.56,(x,y,z)=>some(k,.66,x,y,z)));k.on(0,1.30,()=>hearth(k,.34,p.h,.11));k.on(0,-.68,()=>{k.prop('store:tea',0,0,.16,0,.8);k.stop(.28,.14,.26,0,0,.16);});
    for(const x of [-.42,.42,1.26])hanging(k,x,p.h-.26,-1.47,p.h-.03,.085,1.15);
  },
  library(k,p){
    const {x0,x1,z0,z1}=k.room,m=(z0+z1)/2;shell(k,p,p.h,of('limewash',[1.04,1,.93]),{1:[window_(-1.25,.92,.20,.34),window_(-.45,.92,.20,.34)],2:[-1.05,-.35,.35,1.05].map(a=>window_(a+.05,.96,.20,.34)),3:[window_(-1.25,.92,.20,.34),window_(-.45,.92,.20,.34)]},{floor:marble(.86,.86,.9,.75)});k.beams(p.h,M.dark,of('planks',[1.2,.95,.75],{lie:2,polish:.3}),.22);
    for(const a of [-1.12,-.62,-.12,.38,.88,1.34])k.on(2,a,()=>books(k,a>1?.40:.48,4));for(const s of [1,3])for(const a of [-1.24,-.80,-.34])k.on(s,a,()=>books(k,.42,4));
    for(const x of [-.62,.66]){k.rug(.80,.56,carpet(...(x<0?RED:INDIGO)),x,-.86);desk(k,x-.16,-.88,x<0?.0:.15,.40);}k.put(.02,0,-1.02,0,()=>{globe(k,1.25);});lectern(k,.02,-.62,PI);k.on(0,-.80,()=>{table(k,.62,.24,.24,0,.14,M.dark);k.put(-.16,.24,.14,0,()=>armillary(k,.62));k.prop('relic:astrolabe',.10,.33,.12,.5,.17);for(let i=0;i<4;i++)k.block(.09,.018,.065,of('leather',k.pick([[2,1,.8],[.6,.8,1.8],[.8,1.4,.8]]),{polish:.35}),.23,.24+i*.018,.15,0,k.between(-.3,.3));});
    for(const x of [-.50,.60])hanging(k,x,p.h-.62,-.82,p.h-.05,.17,1.7);k.on(0,-.32,()=>sconce(k,.62,.04));k.on(0,.34,()=>sconce(k,.62,.04));
  },
  observatory(k,p){
    const {x0,x1,z0,z1}=k.room,m=(x0+x1)/2,c=(z0+z1)/2,wall=of('limewash',[.98,.98,1.0]);shell(k,p,p.h,wall,{1:[window_(-.70,1.10,.18,.34),window_(.60,1.10,.18,.34)],2:[window_(m-.75,1.10,.18,.34),window_(m+.75,1.10,.18,.34)],3:[window_(-.70,1.10,.18,.34),window_(.60,1.10,.18,.34)]},{floor:marble(.80,.83,.9,.75),base:{h:.30,mat:tiles(.8,.9,1.15)}});
    k.ceiling(of('limewash',[.05,.10,.27],{polish:.35}),p.h);for(let i=0;i<190;i++){const x=k.between(x0+.04,x1-.04),z=k.between(z0+.04,z1-.04),b=k.rnd();if(!(k.holes||[]).some(q=>x>q[0]-.02&&x<q[1]+.02&&z>q[2]-.02&&z<q[3]+.02))k.ball(b<.7?.005:b<.93?.008:.013,M.brass,x,p.h-.001,z,.5);}
    for(const [r,t] of [[.98,.007],[.66,.005],[.30,.005]])k.ring(r,t,M.brass,m,p.h-.002,c,PI/2);for(let i=0;i<12;i++){const t=i*PI/6;k.span(V(m+Math.cos(t)*.30,p.h-.002,c+Math.sin(t)*.30),V(m+Math.cos(t)*.98,p.h-.002,c+Math.sin(t)*.98),.0025,M.brass,5);}
    for(const [r,w] of [[.80,.012],[.62,.006],[.30,.010]])k.solid(new T.RingGeometry(r-w,r,64),M.brass,m,.003,c,-PI/2);for(let i=0;i<12;i++){const t=i*PI/6;k.block(.18,.002,.006,M.brass,m+Math.cos(t)*.71,.002,c+Math.sin(t)*.71,0,-t,0,0);}
    k.put(m,0,c,0,()=>{k.turned([[0,0],[.22,0],[.22,.05],[.17,.05],[.17,.10],[0,.10]],marble(),0,0,0,{sides:32});k.stop(.40,.1,.40);k.put(0,.10,0,.4,()=>armillary(k,1.75));});
    k.put(m-.72,0,c-.62,.7,()=>{ // a great quadrant to take the height of a star
      const s=new T.Shape();s.moveTo(0,0);s.lineTo(.55,0);s.absarc(0,0,.55,0,PI/2,false);s.lineTo(0,0);const h=new T.Path();h.moveTo(.05,.05);h.lineTo(.46,.05);h.absarc(.05,.05,.41,0,PI/2,false);h.lineTo(.05,.05);s.holes.push(h);k.solid(new T.ExtrudeGeometry(s,{depth:.018,bevelEnabled:false,curveSegments:24}),M.brass,-.27,.08,-.009);k.span(V(-.25,.10,.02),V(.14,.46,.02),.008,M.brass,8);k.block(.62,.05,.20,M.darkLie,0,.03,0);k.block(.04,.03,.20,M.dark,-.25,0,0);k.block(.04,.03,.20,M.dark,.25,0,0);k.stop(.6,.62,.16);});
    k.on(1,-.05,()=>books(k,.62,4));k.on(3,.0,()=>books(k,.62,4));k.on(2,m,()=>{table(k,.74,.24,.25,0,.14,M.dark);k.prop('relic:astrolabe',-.18,.36,.13,.3,.22);for(let i=0;i<3;i++)k.block(.16,.002,.11,of('linen',[1.05,.92,.68]),.10,.25+i*.002,.14,0,i*.3,0,0);lampOn(k,.30,.25,.10,.06);});desk(k,m+.70,c+.62,.8,.38);k.put(m-.72,0,c+.70,0,()=>globe(k,1.4));k.on(0,x1-.35,()=>sconce(k,.58,.05));for(const x of [m-.34,m+.34])hanging(k,x,p.h-.62,c,p.h-.01,.13,1.5);
  },
  temple(k,p){
    const {x0,x1,z0,z1}=k.room,W=x1-x0,D=z1-z0,c=(z0+z1)/2,q=-1.42,wall=of('limewash',[1.06,1.04,.98]),zs=[z0+D*.17,z0+D*.5,z0+D*.83];shell(k,p,p.h,wall,{1:zs.map(z=>window_(z,1.0,.28,.58)),2:[niche(0,.06,.62,1.12,{back:tiles(),deep:.16,empty:true}),window_(-1.05,1.0,.28,.58),window_(1.05,1.0,.28,.58)],3:zs.map(z=>window_(z,1.0,.28,.58))},{floor:marble(.92,.94,.98,.75),base:{h:.52,mat:tiles()}});
    k.dome(p.h,0,q,.76,.62,wall,of('limewash',[.16,.36,.46],{polish:.5}),{eye:.16,drum:.12,ring:M.brass});for(let j=0;j<4;j++)for(let i=0;i<24;i++){const t=(i+(j%2)*.5)/24*6.283,e=.20+j*.26,R=.75;k.ball(.012-.0018*j,M.brass,Math.cos(t)*Math.cos(e)*R,p.h+.12+Math.sin(e)*.61,q+Math.sin(t)*Math.cos(e)*R);}
    const px=1.08,pz=[c-1.08,c-.36,c+.36,c+1.08],hs=1.60;for(const s of [-1,1]){for(const z of pz)pillar(k,s*px,z,hs,.075,marble(1.15,1.14,1.12,.6));for(let i=0;i<3;i++)k.put(s*px,hs,(pz[i]+pz[i+1])/2,PI/2,()=>archway(k,.72,p.h-hs-.002,wall,.13,.075));}
    k.on(2,0,()=>{for(const a of [-1,1]){k.rod(.030,1.0,marble(.4,.62,.66,.8),a*.355,.50,.03,0,0,0,.028,18);k.block(.09,.05,.09,of('limewash',[1.08,1.06,1.02],{polish:.5}),a*.355,1.0,.03);k.block(.09,.05,.09,of('limewash',[1.08,1.06,1.02],{polish:.5}),a*.355,0,.03);}k.ring(.34,.022,M.brass,0,.88,.015,0,0,0,PI);candles(k,7,.46,.07,-.06);});
    k.put(.86,0,z0+.42,0,()=>{for(let i=0;i<6;i++)k.block(.22,.075*(i+1),.09,M.dark,0,0,.38-i*.09);k.block(.24,.02,.20,M.darkLie,0,.45,-.13);for(const a of [-1,1])k.block(.014,.17,.66,M.dark,a*.115,.24,.14,.70);k.stop(.24,.5,.62,0,0,.12);});
    for(let r=0;r<3;r++)for(let i=0;i<5;i++)k.rug(.26,.44,carpet(...(i+r)%2?INDIGO:RED),-.68+i*.34,c-.62+r*.56);k.rug(.60,.40,carpet(...GREEN),0,z0+.34);for(const s of [1,3])k.on(s,c,()=>{books(k,.50,3);});lectern(k,-.72,z0+.36,.4);
    k.put(0,0,q,0,()=>{for(const r of [.40,.24]){k.ring(r,.008,M.brass,0,p.h-.86+(r<.3?.08:0),0,PI/2);for(let i=0;i<(r>.3?16:9);i++){const t=i/(r>.3?16:9)*6.283;k.turned([[0,0],[.013,.004],[.017,.02],[.010,.02],[0,.010]],GLAZED[2],Math.cos(t)*r,p.h-.86+(r<.3?.08:0),Math.sin(t)*r);k.flame(Math.cos(t)*r,p.h-.845+(r<.3?.08:0),Math.sin(t)*r,.032);}}for(let i=0;i<4;i++){const t=i*PI/2;k.span(V(Math.cos(t)*.40,p.h-.86,Math.sin(t)*.40),V(0,p.h-.35,0),.003,M.brass,5);}k.rod(.004,1.20,M.brass,0,p.h+.25,0,0,0,0,.004,6);k.lamp(0,p.h-.80,0,.62,{size:.40,flicker:.05});});for(const z of [z0+D*.3,z0+D*.72])for(const s of [-1,1])if(!p.up.ladders.some(l=>Math.hypot(l.x-s*1.42,l.z-z)<.3))hanging(k,s*1.42,1.92,z,p.h-.02,.12,1.5);
  },
  dairy(k,p){
    const {x0,x1,z0,z1}=k.room,m=(x0+x1)/2;shell(k,p,p.h,of('limewash',[1.05,1.03,.96]),{1:[window_(-1.05,.46)],2:[window_(m-.32,.50,.16,.18),window_(m+.32,.50,.16,.18)],3:[]},{floor:of('paving',[1,1,1],{polish:.25})});k.beams(p.h);
    k.on(3,-1.06,()=>shelf(k,.62,4,goodsShelf(k,['carry:cheese','store:cheese'],.40),.12,.15,.12));k.on(2,m,()=>{table(k,.66,.22,.25,0,.13);k.prop('carry:cheese',-.18,.25,.13,.3,.85);k.prop('carry:cheese',.18,.25,.12,1.4,.7);for(let i=0;i<3;i++)bowl(k,.9,k.pick(CLAYS),0+i*.012,.25+i*.018,.13);});k.on(1,-.98,()=>{barrel(k,-.18,.11,1.1);barrel(k,.0,.11,1);bigJar(k,.17,.11,1);});
    k.put(m-.02,0,-1.02,0,()=>{k.turned([[0,0],[.075,0],[.062,.12],[.052,.24],[.056,.25],[.046,.25],[0,.235]],M.wood,0,0,0,{sides:18});for(const y of [.04,.13,.21])k.ring(.074-.105*y,.0045,M.iron,0,y,0,PI/2);k.rod(.007,.30,M.wood,0,.36,0,.06);k.stop(.15,.25,.15);});stool(k,m+.22,-.92,.13);for(let i=0;i<4;i++)k.put(m-.24+i*.16,p.h-.10,-1.18,0,()=>{k.rod(.0015,.08,M.linen,0,0,0,0,0,0,.0015,4);k.turned([[0,0],[.026,.004],[.040,.026],[.037,.052],[.018,.082],[.007,.096],[.013,.108],[0,.106]],cloth(.72,.68,.58),0,-.14,0,{smooth:2});});
    k.on(0,.32,()=>sacks(k,2,.24,'prop:bzsack'));k.on(0,1.12,()=>{k.prop('carry:milk',0,0,.12,0,1);k.stop(.22,.14,.16,0,0,.12);});hanging(k,m,p.h-.22,-1.02,p.h-.02,.06);
  },
  tea(k,p){
    const {x0,x1,z0,z1}=k.room,m=(x0+x1)/2,c=(z0+z1)/2;shell(k,p,p.h,of('limewash',[1.04,1,.88]),{1:[window_(-.38,.40,.18,.24)],2:[window_(-.36,.42,.18,.22),niche(.04,.36,.16,.22),window_(.44,.42,.18,.22)],3:[window_(-.38,.40,.18,.24)]},{floor:of('planks',[1.05,1,.95],{lie:2,polish:.3})});k.beams(p.h);
    k.on(2,.40,()=>shelf(k,.44,2,(x,y,z)=>some(k,.62,x,y,z),.12,.14));k.on(3,-.36,()=>{table(k,.44,.20,.24);k.prop('carry:tea',-.09,.24,.11,0,.62);k.prop('carry:tea',.10,.24,.11,1,.55);});k.on(2,-.30,()=>{for(let i=0;i<3;i++)k.prop('prop:bzbasket',-.17+i*.17,0,.12,i,.75);k.stop(.50,.09,.18,0,0,.12);});
    k.rug(.56,.36,carpet(...GREEN),-.05,c+.02);k.put(-.05,0,c,.2,()=>{k.turned([[0,.08],[.095,.08],[.10,.088],[.095,.095],[0,.094]],M.wood,0,0,0,{sides:24});k.turned([[.045,0],[.03,.04],[.045,.081]],M.dark);jug(k,.6,M.copper,0,.094,0);for(let i=0;i<4;i++)bowl(k,.38,GLAZED[i%3],Math.cos(i*1.57)*.06,.094,Math.sin(i*1.57)*.06);k.stop(.17,.1,.17);});for(const [x,z,q] of [[-.26,c,SAFFRON],[.16,c+.03,TEAL],[-.05,c+.19,PLUM]])k.pillow(.15,.055,.14,cloth(...q),x,.006,z,0,k.rnd());
    for(let i=0;i<7;i++)k.put(x0+.16+i*.19,p.h-.07,z1-.10,0,()=>{for(let j=0;j<6;j++)k.span(V(0,.03,0),V(k.between(-.025,.025),-.12,k.between(-.025,.025)),.0022,of('thatch',[.35,.75,.3]),4);k.pillow(.055,.10,.055,of('thatch',[.28,.62,.22]),0,-.13,0);});k.on(0,-.40,()=>{k.prop('store:tea',0,0,.15,0,.75);k.stop(.27,.14,.25,0,0,.15);});k.on(1,-.34,()=>chest(k,.28,.15,.14));hanging(k,-.05,p.h-.20,c,p.h-.02,.075);
  },
  fisher(k,p){
    const {x0,x1,z0,z1}=k.room;shell(k,p,p.h,M.plank,{1:[window_(-.66,.42)],2:[window_(-.56,.42),window_(.20,.42)],3:[window_(-.66,.42)]},{floor:of('planks',[.8,.82,.85],{lie:2})});k.beams(p.h,M.wood);
    k.on(2,-.58,()=>{table(k,.44,.18,.24);k.prop('carry:fish',-.08,.24,.10,.2,.7);k.prop('carry:fish',.12,.24,.09,1.7,.6);k.block(.10,.010,.02,M.steel,.0,.24,.15,0,.5);});k.on(2,.20,()=>bed(k,.54,.25,TEAL));k.on(3,-.66,()=>{ // a net hung up to dry
      for(let i=0;i<=12;i++){const x=-.20+i*.034;k.span(V(x,.58,.02),V(x*.94+.01,.12,.05),.0013,M.rope,4);}for(let j=0;j<=11;j++){const y=.58-j*.040;k.span(V(-.20,y,.022+j*.0025),V(.20,y+.004,.022+j*.0025),.0013,M.rope,4);}k.rod(.008,.48,M.wood,0,.585,.018,0,0,PI/2);for(let i=0;i<6;i++)k.ball(.014,M.wood,-.18+i*.07,.13,.05);});
    k.on(1,-.66,()=>hearth(k,.30,p.h,.09));k.rod(.006,.70,M.rope,-.20,p.h-.10,-.64,0,0,PI/2);for(let i=0;i<7;i++)k.put(-.50+i*.10,p.h-.105,-.64,k.between(1.3,1.8),()=>{k.pillow(.030,.12,.012,of('iron',[4,4.4,4.6],{polish:.45}),0,-.125,0);k.solid(new T.ConeGeometry(.018,.03,4),of('iron',[4,4.2,4.4]),0,-.135,0,0,0,0,V(1,1,.3));});
    k.on(0,.16,()=>{barrel(k,-.10,.11,1);k.prop('prop:bzbasket',.13,0,.12,1,.95);k.prop('carry:fish',.13,.03,.12,.5,.6);});k.on(0,-.62,()=>{for(let i=0;i<3;i++)k.rod(.006,.56,M.wood,-.04+i*.05,.28,.03+i*.01,-.05);bigJar(k,.08,.12,.8);});hanging(k,-.18,p.h-.30,-.60,p.h-.02,.06,.9);k.rug(.36,.24,carpet(...TEAL),.10,-.56);
  },
};
function helmet(k,x,y,z,s=1){k.turned([[.045,0],[.047,.018],[.043,.045],[.030,.070],[.012,.088],[.006,.105],[0,.112]],M.steel,x,y,z,{scale:s,sides:22});k.ring(.046*s,.0045*s,M.brass,x,y+.006*s,z,PI/2);}


// ---------- stairs, ladders and what is up there ----------
function flight(k,s,base){ // boards between two strings, with a rail on the side of the room
  const [ox,oz]=outward(s.way),len=ox?s.x1-s.x0:s.z1-s.z0,w=ox?s.z1-s.z0:s.x1-s.x0,rise=s.y1-s.y0,n=Math.max(4,Math.round(rise/.058)),run=len/n,mx=(s.x0+s.x1)/2-ox*len/2,mz=(s.z0+s.z1)/2-oz*len/2,yaw=Math.atan2(ox,oz),a=Math.atan2(rise,len),l=Math.hypot(rise,len);
  k.put(mx,s.y0-base,mz,yaw,()=>{ // rises along +z from here
    for(let i=0;i<n;i++){const y=(i+1)*rise/n;k.block(w-.016,.016,run+.014,M.plankLie,0,y-.016,(i+.5)*run-.006,0,0,0,.005);k.block(w-.02,rise/n-.014,.008,M.wood,0,y-rise/n,(i)*run+.006,0,0,0,.001);}
    for(const e of [-1,1])k.solid(new T.BoxGeometry(.018,.075,l),{...M.darkLie},e*(w/2-.009),rise/2-.012,len/2,-a);
    const r=k.room,out=[-1,1].filter(e=>{const x=mx+Math.cos(yaw)*e*(w/2+.06),z=mz-Math.sin(yaw)*e*(w/2+.06);return x>r.x0+.02&&x<r.x1-.02&&z>r.z0+.02&&z<r.z1-.02;}); // no rail against a wall
    for(const e of out){const x=e*(w/2-.010);k.solid(new T.BoxGeometry(.020,.016,l-.02),M.woodLie,x,rise/2+.235,len/2,-a);const m=Math.max(3,Math.round(len/.12));for(let i=0;i<=m;i++){const z=.012+(len-.024)*i/m;baluster(k,x,z/len*rise+.012,z,.225,i%m===0);}}
  });
}
function baluster(k,x,y,z,h,post=false){if(post){k.block(.028,h+.022,.028,M.dark,x,y,z);k.ball(.017,M.brass,x,y+h+.034,z);}else k.turned([[.0045,0],[.009,h*.12],[.0055,h*.24],[.0095,h*.5],[.0055,h*.76],[.009,h*.88],[.0045,h]],M.wood,x,y,z,{sides:8});}
/** A rail along an open edge, y high at its foot. */
function rail(k,x0,z0,x1,z1,y){const l=Math.hypot(x1-x0,z1-z0);if(l<.08)return;const n=Math.max(2,Math.round(l/.068)),g=Math.max(1,Math.round(l/.62));k.put(x0,y,z0,Math.atan2(-(z1-z0),x1-x0),()=>{k.block(l,.016,.024,M.woodLie,l/2,.244,0);k.block(l,.014,.018,M.darkLie,l/2,.012,0);for(let i=0;i<=n;i++){const x=l*i/n;if(!Array.from({length:g+1},(_,j)=>j*l/g).some(q=>Math.abs(q-x)<.02))baluster(k,x,.024,0,.222);}for(let j=0;j<=g;j++)baluster(k,j*l/g,0,0,.262,true);});}
function rungs(k,l,base,roof){ // a ladder: it stands a hand's breadth before him and looks a little out of the floor above
  const [ox,oz]=outward(l.way),lean=l.lean||0,top=l.y1-l.y0+(roof?-.02:.16);k.put(l.x,l.y0-base,l.z,Math.atan2(ox,oz),()=>{
    const d=l.half-.022,at=y=>V(0,y,d+lean*y/(l.y1-l.y0));for(const e of [-1,1]){const a=at(0),b=at(top);a.x=b.x=e*.066;k.span(a,b,.0105,M.wood,8);}
    for(let y=.075;y<top-.03;y+=.082){const c=at(y);k.rod(.0065,.132,M.wood,0,c.y,c.z,0,0,PI/2,.0065,7);for(const e of [-1,1])k.ring(.0125,.0028,M.rope,e*.066,c.y,c.z,PI/2);}
  });
}
function upstairs(k,p){
  const base=k.floorAt,u=p.up,ground=k.room;
  u.floors.forEach((f,i)=>{
    const y=f.y-base,above=u.floors[i+1]?.holes||(u.hatch?[u.ladders.find(l=>l.y1===u.deck).hole]:[]),boards=p.kind==='temple'||p.kind==='library'?of('planks',[1.15,.9,.72],{lie:2,polish:.45}):M.plankLie;
    for(const h of f.holes){k.well(h,y-SLAB,y,M.darkLie);k.put(0,y,0,0,()=>{for(const [a,b,c,d] of [[h[0],h[2],h[1],h[2]],[h[0],h[3],h[1],h[3]]])k.block(b===undefined?0:c-a+.02,.012,.016,M.darkLie,(a+c)/2,-.004,b);for(const x of [h[0],h[1]])k.block(.016,.012,h[3]-h[2]+.02,M.darkLie,x,-.004,(h[2]+h[3])/2);});}
    for(const s of u.stairs)if(s.y1===f.y){const [x0,x1,z0,z1]=s.hole,r=ground,g=.012;for(const [face,a] of [[0,[x0,z1+g,x1,z1+g]],[1,[x1+g,z0,x1+g,z1]],[2,[x0,z0-g,x1,z0-g]],[3,[x0-g,z0,x0-g,z1]]]){const near=face===0?r.z1-z1:face===1?r.x1-x1:face===2?z0-r.z0:x0-r.x0;if(face!==s.way&&near>.05)rail(k,...a,y);}}
    if(u.gallery){
      const rim=of('timber_dark',[1.3,1.1,.95],{polish:.3,lie:2});
      for(const q of f.rects){k.sheet(q,f.holes,y,boards);k.sheet(q,f.holes,y-SLAB,M.plankLie,false);const w=q[1]-q[0],d=q[3]-q[2],x=w<d,n=Math.max(2,Math.round((x?d:w)/.21)),was=k.holes;k.holes=f.holes;
        for(let j=0;j<n;j++){const c=x?q[2]+(j+.5)*d/n:q[0]+(j+.5)*w/n;for(const [a,b] of x?k.spans(q[0],q[1],c,'x'):k.spans(q[2],q[3],c,'z'))if(x)k.block(b-a,.032,.026,M.darkLie,(a+b)/2,y-SLAB-.030,c);else k.block(.026,.032,b-a,M.darkLie,c,y-SLAB-.030,(a+b)/2);}k.holes=was;
        slab(k,q,f.holes,y);}
      for(const [a,b,c,d] of f.rails){const l=Math.hypot(c-a,d-b);k.block(Math.max(.022,c-a+.022),SLAB+.045,Math.max(.022,d-b+.022),rim,(a+c)/2,y-SLAB-.045,(b+d)/2);const m=[(a+c)/2,(b+d)/2],on=(x,z)=>f.rects.some(r=>x>r[0]&&x<r[1]&&z>r[2]&&z<r[3]),s=c>a?[0,on(m[0],m[1]+.1)?1:-1]:[on(m[0]+.1,m[1])?1:-1,0];if(l>.05)rail(k,a+s[0]*.012,b+s[1]*.012,c+s[0]*.012,d+s[1]*.012,y);}
      k.put(0,y,0,0,()=>UP[p.kind]?.(k,p,f));
    }else{
      const [x0,x1,z0,z1]=f.rects[0],was=[k.holes,k.pit,k.room];k.holes=above;k.pit=f.holes;k.room={x0,x1,z0,z1};slab(k,f.rects[0],f.holes,y);
      k.put(0,y,0,0,()=>UP[p.kind](k,{...p,h:f.h,sill:f.y,first:false},f,i));[k.holes,k.pit,k.room]=was;
    }
  });
  for(const s of u.stairs)flight(k,s,base);for(const l of u.ladders)rungs(k,l,base,l.y1===u.deck);
  const top=u.ladders.find(l=>l.y1===u.deck);if(top){const last=u.floors.at(-1),y=u.gallery||!last?p.h:last.y-base+last.h;k.well(top.hole,y,u.deck-base+.002,M.dark,top.hatch);}
}
// Light does not go through a floor: the pieces round its holes, as boxes that throw shadows and that he does not bump into.
function slab(k,[x0,x1,z0,z1],holes,y){
  let left=[[x0,x1,z0,z1]];for(const [a,b,c,d] of holes)left=left.flatMap(([e,f,g,h])=>a>=f||b<=e||c>=h||d<=g?[[e,f,g,h]]:[[e,Math.max(a,e),g,h],[Math.min(b,f),f,g,h],[Math.max(a,e),Math.min(b,f),g,Math.max(c,g)],[Math.max(a,e),Math.min(b,f),Math.min(d,h),h]].filter(q=>q[1]-q[0]>.01&&q[3]-q[2]>.01));
  for(const [a,b,c,d] of left){k.stop(b-a,SLAB-.012,d-c,(a+b)/2,y-SLAB+.004,(c+d)/2);k.boxes.at(-1).floor=true;}
}
const UP={
  hall(k,p,f,i){
    const {x0,x1,z0,z1}=k.room;
    if(!p.up.gallery){ // the lord's own chamber
      shell(k,p,p.h,k.pick(WASH),{1:[window_(-.10,.34,.15,.22)],2:[window_(-.52,.36,.15,.22),window_(.56,.36,.15,.22)],0:[window_(.42,.36,.15,.22),niche(-.34,.28,.13,.2)]},{floor:M.plankLie,base:{h:.24,mat:tiles()}});k.beams(p.h,M.dark,of('planks',[1.25,1,.8],{polish:.3,lie:2}),.18);
      k.on(2,.06,()=>{bed(k,.74,.36,RED,.12);});k.on(2,.06,()=>tapestry(k,.40,.26,.68,INDIGO));k.rug(.62,.40,carpet(...RED),.10,-.32,.04);k.on(1,.20,()=>chest(k,.34,.17,.17));k.on(0,.72,()=>books(k,.40,3));desk(k,.14,.18,PI,.36);stool(k,.14,.03,.15);k.on(0,-.02,()=>{k.put(0,0,0,0,()=>{});sconce(k,.52,.05);});
      k.prop('relic:cup',.27,.29,.18,0,.10);k.on(1,-.80,()=>sconce(k,.52,.05));k.on(3,.28,()=>sconce(k,.50,.05));lampOn(k,.02,.23,.20,.06);k.on(1,.12,()=>roundShield(k,0,.50,.012,.08,[2.8,.5,.35]));return;
    }
    const W=x1-x0,grand=W>4,edge=grand?1.0:.93,mid=(edge+x1)/2; // the gallery round the throne hall
    for(const [s,z] of grand?[[1,-1.70],[1,-.55],[1,.6],[3,-.35],[3,.75]]:[[1,-1.45],[1,-.45],[3,-1.45],[3,-.40]])k.on(s,z,()=>{const c=k.rnd();if(c<.35)books(k,.52,3);else if(c<.6)divan(k,.62,k.pick([RED,INDIGO]));else if(c<.8)chest(k,.42,.20,.19);else spearRack(k,.44,8,.60);});
    for(const s of [-1,1])for(const z of grand?[-1.2,.1]:[-.95])k.rug(.34,.62,carpet(...(s>0?RED:INDIGO)),s*(mid-.04),z);
    k.on(0,grand?.95:.45,()=>{table(k,.52,.24,.24,0,.16,M.dark);k.block(.40,.003,.17,of('linen',[1.05,.92,.68]),0,.241,.16,0,.05);lampOn(k,.19,.24,.12,.06);k.block(.07,.02,.09,of('leather',[2,1,.8],{polish:.3}),-.18,.243,.18,0,.3);});
    for(const s of [1,3])for(const z of grand?[-1.12,.05]:[-.95])k.on(s,z,()=>sconce(k,.52,.06));k.on(1,z1-.55,()=>sconce(k,.52,.06));
  },
  library(k){
    for(const a of [-.65,.05,.75])k.on(2,a,()=>books(k,.44,5));for(const s of [1,3])k.on(s,-.85,()=>books(k,.50,5));
    k.rug(.62,.24,carpet(...INDIGO),.05,-1.30);k.rug(.26,.62,carpet(...RED),-1.18,-.80);k.rug(.26,.62,carpet(...RED),1.27,-.84);desk(k,-.68,-.20,PI,.36);stool(k,-.68,-.36);lampOn(k,-.80,.23,-.20,.06);k.on(3,-.22,()=>chest(k,.26,.15,.14));
    for(const a of [-.31,.43])k.on(2,a,()=>k.put(0,0,0,0,()=>{}));k.on(0,-.40,()=>sconce(k,.56,.05));k.on(2,-1.32,()=>sconce(k,.56,.05));k.on(2,1.42,()=>sconce(k,.56,.05));lectern(k,.42,-1.22,PI);
  },
  observatory(k,p){
    const {x0,x1,z0,z1}=k.room;k.on(2,(x0+x1)/2,()=>{table(k,.62,.24,.24,0,.14,M.dark);k.prop('relic:astrolabe',-.16,.36,.13,.3,.22);k.block(.26,.003,.18,of('linen',[1.05,.92,.68]),.10,.241,.14,0,.08);lampOn(k,.26,.24,.10,.06);});
    k.on(1,-.05,()=>books(k,.62,4));k.on(3,-.30,()=>books(k,.56,4));k.put(1.0,0,.92,0,()=>globe(k,1.5));k.put(-.92,0,-.96,0,()=>armillary(k,.95));k.rug(.34,.66,carpet(...INDIGO),.98,-.05);k.rug(.66,.30,carpet(...INDIGO),.04,-.84);desk(k,.30,1.16,PI,.38);stool(k,.30,.98);k.on(1,-1.05,()=>sconce(k,.54,.05));k.on(0,.72,()=>sconce(k,.54,.05));
  },
  temple(k,p){
    const {x0,x1,z0,z1}=k.room;for(const s of [-1,1])for(let i=0;i<4;i++)k.rug(.26,.44,carpet(...(i%2?GREEN:RED)),s*1.42,-1.92+i*.52);for(let i=0;i<3;i++)k.rug(.26,.40,carpet(...(i%2?INDIGO:RED)),-.05+i*.32,.05);
    for(const [s,z] of [[1,-.98],[3,-.98]])k.on(s,z,()=>books(k,.44,3));k.on(0,.66,()=>divan(k,.80,GREEN));lectern(k,.42,-.42,0);k.put(.10,0,.62,0,()=>{table(k,.30,.20,.13,0,0,M.dark);lampOn(k,.08,.13,0,.05);k.block(.08,.02,.06,of('leather',[.6,1.3,.8],{polish:.35}),-.05,.13,0,0,.3);});k.on(0,-.02,()=>sconce(k,.56,.06));k.on(0,1.35,()=>sconce(k,.56,.06));
  },
  tower(k,p,f,i){
    const {x0,x1,z0,z1}=k.room,wide=x1-x0>.8,stone=of('masonry',[.95,.94,.92]),busy=s=>doorHoles(p,s).length>0,slit=a=>window_(a,.36,.09,.26);
    const holes={};for(let s=0;s<4;s++)holes[s]=busy(s)?[]:wide?[slit(0)]:i%2===s%2?[slit(0)]:[];shell(k,p,p.h,stone,holes,{floor:M.plankLie});k.beams(p.h,M.dark,M.plankLie,.16);
    const clear=(x,z)=>!p.doors.some(d=>{if(Math.abs(d.y0-p.sill)>.1)return false;const [ox,oz]=outward(d.face);return Math.hypot(x-(ox?ox*x1:d.x),z-(oz?oz*z1:d.z))<.30;})&&!p.up.ladders.some(l=>Math.hypot(l.x-x,l.z-z)<.20);
    if(wide){for(const [x,z,fn] of [[-.45,-.45,(x,z)=>{barrel(k,x,z,.85,true);arrows(k,22,x,.05,z);}],[.45,-.45,(x,z)=>crate(k,x,z,.8)],[-.45,.45,(x,z)=>quiver(k,x,z,1)],[.46,.46,(x,z)=>stool(k,x,z)]])if(clear(x,z))fn(x,z);}
    const s=[2,0,3,1].find(s=>!busy(s))??2;k.on(s,wide?-.24:0,()=>torch(k,.55,wide?.10:.07));if(wide&&!busy((s+1)%4))k.on((s+1)%4,.24,()=>{bow(k,0,.52,.012,.9,.2);});
  },
};
ROOMS.tower=(k,p)=>{ // the foot of a tower: its stores
  const {x0,x1,z0,z1}=k.room,wide=x1-x0>.8,stone=of('masonry',[.92,.90,.87]),face=p.doors[0].face,tall=p.h>1.2,holes={};for(let s=0;s<4;s++)holes[s]=s===face||!wide?[]:[window_(0,tall?.74:.46,.09,.24)];
  shell(k,p,p.h,stone,holes,{floor:of('paving',[.9,.9,.9])});k.beams(p.h,M.dark,M.plankLie,.16);
  const [ox,oz]=outward(face),clear=(x,z)=>Math.hypot(x-(ox?ox*x1:p.doors[0].x),z-(oz?oz*z1:p.doors[0].z))>.30&&!p.up.ladders.some(l=>l.y0<p.doors[0].y0+.1&&Math.hypot(l.x-x,l.z-z)<.22);
  const e=x1-.10;if(wide)for(const [x,z,fn] of [[-e,-e,(x,z)=>barrel(k,x,z)],[-e+.17,-e,(x,z)=>barrel(k,x,z,.85)],[e-.02,-e,(x,z)=>crate(k,x,z)],[-e,e,(x,z)=>bigJar(k,x,z,.8)],[e-.02,e,(x,z)=>crate(k,x,z,.85)]])if(clear(x,z))fn(x,z);
  const back=(face+2)%4;k.on(back,wide?-.20:-.17,()=>torch(k,.52,wide?.14:.09));if(wide)k.on(face%2?0:1,-.02,()=>{if(tall)spearRack(k,.44,8);});if(tall)k.on(face%2?2:3,.0,()=>{spearRack(k,.44,8,.6);});if(tall)k.on(back,.30,()=>torch(k,.52,.12));
};
export const KINDS=Object.keys(ROOMS);
/** The whole room of a building. Walls stand on the sill of its door. */
export function furnish(plan,seed=1){
  const [x0,x1,z0,z1]=plan.room,k=new Kit({x0,x1,z0,z1},seed),floor=plan.doors[0].y0;k.at.makeTranslation(0,floor,0);k.floorAt=floor;
  if(plan.up){const u=plan.up;k.holes=u.gallery||!u.floors.length?u.ladders.filter(l=>l.y1===u.deck).map(l=>l.hole):u.floors[0].holes;}
  ROOMS[plan.kind](k,plan);if(plan.up)upstairs(k,plan);
  k.high=plan.up?plan.up.deck-.025+(plan.kind==='temple'?1.0:0):floor+plan.h+(plan.kind==='chapel'?.40:plan.kind==='bath'?.34:0);
  // the few steps of a lord's dais are walked up, not into
  k.raised=k.dais?[{x0:-k.dais.w/2,x1:k.dais.w/2,z0,z1:k.dais.z,h:k.dais.h}]:[];
  return k;
}
