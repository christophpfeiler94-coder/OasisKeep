// What each effect is made of. The names (dust, sparks, collapse ...) are what the rest of the game calls; the matter is in
// particles.js. Sizes in tiles (a soldier stands about .7 high), speeds in tiles a second. Restrained on purpose: dust stays
// low and thin where men fight, so an effect tells what happened and never hides who is there.
import { FRAME } from './vfx-atlas.js';

export const BUCKET_FLIGHT=.32;
export const SAND=[1.02,.76,.51], STONE=[.8,.7,.56], MORTAR=[1,.77,.55], WOOD=[.42,.27,.15], SOOT=[.085,.078,.075], PALE=[.8,.66,.49], WATER=[.62,.76,.8];
const DUG=[.80,.51,.27];                                // sand from below, not yet bleached
const GOLD=[2.3,1.62,.5], HEAL=[.75,2.0,.85], STEEL=[3.4,2.6,1.5], FLAME=[2.7,.66,.08], OIL=[.05,.035,.025];
const SILVER=[3.7,3.95,4.2], BRASS=[3.3,1.6,.37], CLAY=[.65,.24,.085], FOAM=[.88,1.08,1.12], JADE=[.26,1.84,1.4];
// dust of the ground a foot, a hoof or a stone comes down on; how much of it there is
export const GROUND={
  sand:{col:SAND,much:1}, grass:{col:[.56,.42,.24],much:.34,leaf:[.3,.36,.13]}, stone:{col:PALE,much:.4}, wood:{col:WOOD,much:.2},
  mud:{col:[.26,.19,.12],much:.12,wet:true}, snow:{col:[.92,.95,1],much:.8}, water:{col:WATER,much:0,water:true},
};
const TAU=Math.PI*2,{sin,cos,sqrt,min,max,hypot,ceil}=Math;
const hex=h=>[((h>>16)&255)/255,((h>>8)&255)/255,(h&255)/255];

export function createRecipes(P){
  const K=P.KINDS,R=P.random,put=P.spawn,sway=k=>(R()-.5)*k,pick=(a,b)=>a+R()*(b-a);
  const eye={x:0,y:0,dist:20,mag:1,calm:false,open:null,rich:0};      // open(x, z): no building stands there; rich: Ultra Fidelity (src/ultra/effects.js)
  const near=(x,z,k=1)=>hypot(x-eye.x,z-eye.y)<(eye.dist*.95+5)*k;    // on screen, more or less
  const heat=new Map(),rgb=h=>heat.get(h)||(heat.set(h,hex(h)),heat.get(h));
  const lit=(k,x,y,z,count,speed,up,col,size,life)=>{
    for(let i=0;i<count;i++){const a=R()*TAU,s=speed*pick(.35,1.1);put(k,x,y,z,s*cos(a),up*pick(.5,1.2),s*sin(a),life*pick(.7,1.2),size*pick(.7,1.3),size*.7,1,col);}
  };
  // Metal thrown back towards the attacker, with a bias to one side as the
  // blade skates off. Bright, short streaks let the shield stay readable.
  function glance(x,y,z,dx,dz,power,shield=false){
    if(eye.calm||!P.cap)return;
    const side=R()<.5?-1:1, size=sqrt(power)*eye.mag;
    const axis=Math.atan2(-dz,-dx)+side*.52;
    put(K.glancing,x,y,z,0,0,0,.19,.92*size,.24*size,.93,shield?BRASS:SILVER,0,side*pick(.27,.75));
    for(let i=0;i<ceil(power*5);i++){
      const a=axis+sway(1.95),v=pick(1.65,4.6)*sqrt(power);
      put(K.jet,x,y,z,v*cos(a),pick(.1,2.95),v*sin(a),pick(.17,.39),
        pick(.079,.12)*size,.021,.98,i%3?BRASS:STEEL,R()*.023);
    }
  }
  // Narrow fast jets of grit precede the slow dust cloud. A wall throws
  // them back at the engine. A ground strike pushes them forwards.
  function eject(x,y,z,dx,dz,w,wall,col){
    if(eye.calm||!P.cap)return;
    const axis=Math.atan2(-dz,-dx);
    for(let i=0;i<ceil(7*w);i++){
      const a=wall?axis+sway(2.77):i*2.4+sway(.58),speed=pick(2.4,5.1)*sqrt(w);
      const vx=cos(a)*speed+(wall?0:dx),vz=sin(a)*speed+(wall?0:dz);
      put(K.sprayDust,x,y+.09,z,vx,pick(wall?-.4:1.6,5.2)*sqrt(w),vz,
        pick(.33,.69),.23*w,.56*w,.88,col,R()*.055);
    }
  }
  const fx={
    eye,near,
    // ---------- smoke and fire ----------
    smoke(x,y,z,dark=false,big=1){
      if(!near(x,z,1.35))return;
      if(dark)put(K.soot,x+sway(.35*big),y,z+sway(.35*big),sway(.25),pick(.45,.8),sway(.25),pick(3.6,5.6),.5*big,pick(1.4,2.1)*big,.5,SOOT);
      else put(K.smoke,x,y,z,sway(.08),pick(.45,.7),sway(.08),pick(3.6,5.4),.13*big,pick(.85,1.25)*big,.36,PALE);
    },
    steam(x,y,z){if(near(x,z,1.2))put(K.steam,x,y,z,sway(.1),pick(.35,.5),sway(.1),pick(1.6,2.4),.14,.8,.36,[.88,.85,.8]);},
    torch(x,y,z){
      put(K.flame,x,y+.05,z,0,.1,0,pick(.36,.5),.24,.15,.9,FLAME);
      if(R()<.4)put(K.ember,x,y+.1,z,sway(.3),.5,sway(.3),pick(.5,.9),.035,.01,1,FLAME);
      if(eye.rich){put(K.flash,x,y+.02,z,0,.05,0,.2,.2,.15,.42,WHITE_HOT);if(R()<.12)put(K.soot,x,y+.3,z,sway(.1),.5,sway(.1),pick(1,1.6),.07,.34,.2,SOOT);}
    },
    fire(x,y,z,size=1){
      put(K.flame,x+sway(.12),y+.36*size,z+sway(.12),0,.5,0,pick(.5,.85),.95*size,.6*size,.8,FLAME);
      if(R()<.45)put(K.ember,x+sway(.3),y+.3,z+sway(.3),sway(.5),pick(.7,1.3),sway(.5),pick(.8,1.7),.045,.012,1,FLAME);
    },
    embers(x,y,z,count=3,spread=.5){
      for(let i=0;i<count;i++)put(K.ember,x+sway(spread),y,z+sway(spread),sway(.8),pick(.6,1.7),sway(.8),pick(1,2.4),pick(.03,.055),.012,1,FLAME);
    },
    // the light a fire throws on the ground round it: drawn for this frame only
    glow(x,z,size,power){P.trail(x,P.ground(x,z)+.05,z,0,0,0,size,FIRELIGHT,power,FRAME.glow);},
    // burnt ground: stays a while, then the wind covers it
    scorch(x,z,size,life=34,delay=0){put(K.scorch,x,P.ground(x,z)+.045,z,0,0,0,life*pick(.85,1.15),size,size*1.04,.74,SOOT,delay);},
    ignite(x,y,z,w=1){
      if(!near(x,z,1.4))return;
      put(K.flash,x,y+.2,z,0,.2,0,.28,.5*w,1.5*w,.5,FLAME);
      for(let i=0;i<4+3*w;i++)put(K.flame,x+sway(w*.8),y+pick(0,.3),z+sway(w*.8),0,.7,0,pick(.5,.9),.45,.9,.8,FLAME,i*.05);
      fx.embers(x,y+.3,z,5,w*.7);for(let i=0;i<3;i++)put(K.soot,x+sway(w*.5),y+.4,z+sway(w*.5),sway(.2),.9,sway(.2),pick(2.4,3.6),.3,1.3*w**.5,.5,SOOT,.15+i*.22);
    },
    doused(x,z,w=2,h=2,top=1,delay=0){
      if(!near(x,z,1.4))return;
      for(let i=0;i<3*w;i++)put(K.steam,x+sway(w*.8),top*pick(.4,.9),z+sway(h*.8),sway(.2),.6,sway(.2),pick(1.6,2.8),.3,1.3,.45,[.86,.86,.88],delay+i*.09);
      for(let i=0;i<4*w;i++)put(K.soot,x+sway(w*.6),top*pick(.4,.85),z+sway(h*.6),sway(.15),.4,sway(.15),pick(3,5),.26,1.35,.3,[.2,.19,.185],delay+.5+i*.42);
      fx.scorch(x,z,max(w,h)*1.8,40,delay);
    },
    // Inside the stone rim. As he draws back, a few beads follow the pail.
    scoop(x,y,z,dx,dz){
      if(!P.cap||!near(x,z,.8))return;
      put(K.ripple,x,y,z,0,0,0,.51,.055,.34,.86,FOAM);
      if(eye.calm)return;
      for(let i=0;i<8;i++){
        const side=sway(.73),back=pick(.21,.89);
        put(K.drop,x+sway(.1),y,z+sway(.1),-dx*back-dz*side,pick(1.6,2.36),-dz*back+dx*side,.44,.037,.018,.92,FOAM,.06+i*.05);
      }
    },
    // A broad leading edge, then narrower strands as the pail empties.
    // The rebound and steam share a contact time with the sound at the wall.
    bucketful(x,y,z,dx,dz,reach=.8,y1=.6){
      if(!P.cap||!near(x,z,1.1))return;
      const t=BUCKET_FLIGHT,hx=x+dx*(reach+.3),hz=z+dz*(reach+.3);
      const lanes=eye.calm?1:2,rows=eye.calm?3:6;
      for(let i=0;i<rows;i++)for(let j=-lanes;j<=lanes;j++){
        const edge=j/lanes,side=edge*(.68-.064*i)+sway(.12);
        const speed=reach/t*(1.04-.015*i)+sway(.12),up=(y1-y)/t+4.99*t-.22*edge*edge+sway(.16);
        const sheet=j===0||(!eye.calm&&i%2===0&&Math.abs(j)===1);
        put(sheet?K.stream:K.drop,x+dx*.3,y+sway(.04),z+dz*.3,dx*speed-dz*side,up,dz*speed+dx*side,
          t+.14,sheet?.156:.085,sheet?.115:.051,.95,sheet?FOAM:WATER,i*.019);
      }
      if(!eye.calm)for(let i=0;i<10;i++){
        const side=sway(3),back=pick(.48,1.28);
        put(K.drop,hx,y1,hz,-dx*back-dz*side,pick(.4,1.75),-dz*back+dx*side,.56,.077,.034,.96,FOAM,t+i*.009);
      }
      for(let i=0;i<(eye.calm?1:4);i++)put(K.steam,hx+sway(.25),y1,hz+sway(.25),-dx*.48,pick(.6,.9),-dz*.48,pick(1,1.65),.3,.96,.58,FOAM,t+i*.06);
    },
    // ---------- dust ----------
    dust(x,y,z,count=6,spread=1,size=.5,col=SAND){
      if(!near(x,z))return;
      for(let i=0;i<count;i++){
        const a=R()*TAU,s=pick(.35,1.15)*spread;
        put(K.dust,x+.1*cos(a),y,z+.1*sin(a),s*cos(a)*1.4,pick(.15,.5)*(.4+.6*spread),s*sin(a)*1.4,pick(.9,1.8),size*.4,size*pick(1.1,1.8),.72,col);
      }
    },
    // what a saw throws out below its cut, and what runs out of a tipped skin
    sawdust(x,y,z,count=4){
      if(!near(x,z,.7))return;
      for(let i=0;i<count;i++)put(K.chip,x+sway(.06),y,z+sway(.05),sway(.22),pick(-.3,.15),sway(.22),pick(.5,.8),pick(.014,.026),.012,.95,[.80,.60,.36]);
      if(R()<.5)put(K.dust,x,y-.05,z,sway(.1),-.12,sway(.1),pick(.6,1),.05,.2,.4,[.80,.64,.42]);
    },
    pourWater(x,y,z,dx=0,dz=0,count=5){
      if(!near(x,z,.7))return;
      for(let i=0;i<count;i++)put(K.drop,x+sway(.03),y+sway(.03),z+sway(.03),dx*pick(.2,.5)+sway(.08),pick(-.2,.1),dz*pick(.2,.5)+sway(.08),.45,pick(.025,.045),.025,.9,WATER);
    },
    debris(x,y,z,count=6,speed=2.5,col=STONE){lit(col[0]>1.35*col[2]&&col[2]<.36?K.splinter:K.chip,x,y,z,count,speed,3,col,.085,.95);},
    sparks(x,y,z,count=4,dx=0,dz=0){
      for(let i=0;i<count;i++){const a=R()*TAU,s=pick(.8,2.6);put(K.spark,x,y,z,s*cos(a)+dx*1.8,pick(.4,2.4),s*sin(a)+dz*1.8,pick(.22,.5),.095*eye.mag,.03*eye.mag,1,STEEL);}
    },
    // glowing scale jumps off the hot iron under the smith's hammer
    scale(x,y,z,count=11){
      if(!eye.calm)put(K.glancing,x,y,z,0,0,0,.17,.47*eye.mag,.11,.86,STEEL);
      put(K.flash,x,y,z,0,0,0,.15,.11*eye.mag,.25*eye.mag,.56,FLAME);
      for(let i=0;i<count;i++){const a=R()*TAU,s=pick(.35,1.7);put(K.spark,x,y,z,s*cos(a),pick(.3,1.9),s*sin(a),pick(.2,.5),pick(.022,.045)*eye.mag,.012*eye.mag,1,HOT_SCALE);}
    },
    ring(x,z,size=1.6,col=SAND){put(K.skirt,x,P.ground(x,z)+.06,z,0,0,0,.8,size*.45,size*1.5,.7,col);},
    dot(x,y,z,color,count=3){                            // goods set down: a few bits of them hop up
      if(!near(x,z))return;const c=typeof color==='number'?rgb(color):color;
      for(let i=0;i<count;i++)put(K.chip,x+sway(.1),y,z+sway(.1),sway(.8),pick(1.1,1.9),sway(.8),pick(.4,.62),.07,.05,1,c);
    },
    coins(x,y,z,count=4,spread=.3){for(let i=0;i<count;i++)put(K.glint,x+sway(spread),y+sway(.1),z+sway(spread),sway(.3),pick(.4,1),sway(.3),pick(.5,1),1.7*eye.mag*.2,.08,.9,GOLD,i*.05);},
    // Both rims kick material back and slightly out. On wet ground the
    // grains stick together and fall, instead of hanging in the air.
    wheel(ground,x,z,cs,sn,side,heavy){
      if(!P.cap||eye.calm||!near(x,z,.85)||ground==='stone'||ground==='wood')return;
      const g=GROUND[ground]||GROUND.sand;
      if(R()>(heavy?.92:.5)*(eye.dist>13?.52:1))return;
      const h=P.ground(x,z)+.036,spread=side*pick(.14,.37),back=pick(.19,.57);
      const vx=-cs*back-sn*spread,vz=-sn*back+cs*spread;
      if(g.wet||g.water){
        put(K.drop,x,h,z,vx,pick(.75,1.58),vz,.48,heavy?.041:.029,.019,.88,g.col);
        if(g.water)put(K.ripple,x,h,z,0,0,0,.68,.054,.43,.31,WATER);
      }else if(g.leaf){
        if(R()<.22)put(K.leaf,x,h,z,vx,pick(.58,1.24),vz,.61,.056,.031,.87,g.leaf);
      }else{
        const w=heavy?.51:.32;
        put(K.scuff,x,h,z,vx,pick(.1,.24),vz,pick(.52,1.03),.105,w,heavy?.53:.4,g.col);
        if(heavy&&R()<.37)put(K.grains,x,h,z,vx*1.65,.82,vz*1.65,.36,.15,.29,.74,g.col);
      }
    },
    // A foot or a hoof comes down. heavy: 0 a man, 1 a horse, 2 an elephant; pace: tiles a second
    footfall(ground,x,z,dir,heavy,pace){
      const g=GROUND[ground]||GROUND.sand;
      if(g.water){if(near(x,z,.8))fx.wade(x,z,heavy);return;}
      const far=eye.dist>26?.45:1,power=g.much*(heavy?1:.36)*min(1.3,pace/(heavy>1?1.1:heavy?2.6:2.1));
      if(R()>power*1.5*far||!near(x,z,.9))return;
      const c=cos(dir),s=sin(dir),y=P.ground(x,z)+.05,n=heavy>1?4:heavy?2:1;
      for(let i=0;i<n;i++){
        const side=sway(heavy>1?.5:.2),size=heavy>1?.8:heavy?.64:.24;
        put(K.scuff,x-side*s,y,z+side*c,-c*pace*pick(.1,.4)-side*s,pick(.12,.34)*(1+heavy*.4),-s*pace*pick(.1,.4)+side*c,
          pick(.8,1.4)*(1+heavy*.3),size*.4,size*pick(1.1,1.9),(heavy?.72:.5)*min(1,.45+g.much),g.col);
      }
      if(heavy===1&&R()<.4*g.much)put(K.grains,x,y+.05,z,-c*pace*.5,pick(.9,1.7),-s*pace*.5,.5,.2,.42,.9,g.col);
      if(heavy>1)for(let i=0;i<3;i++){const a=i*2.1+R();put(K.scuff,x,y,z,1.1*cos(a),.12,1.1*sin(a),.9,.24,.75,.55*g.much+.08,g.col);}
      if(g.leaf&&heavy&&R()<.5)put(K.leaf,x,y+.05,z,-c*pick(.4,1.2)+sway(.7),pick(.9,1.7),-s*pick(.4,1.2)+sway(.7),pick(.6,1),.07,.07,1,g.leaf);
      // A thin veil hangs behind riders and marching men, knee high and see-through, and drifts off down the wind.
      if(eye.rich&&g.much>.3&&R()<(heavy?.55:.3)*far)put(K.haze,x-c*.35+sway(.3),y+.05,z-s*.35+sway(.3),-c*pace*.12,.07,-s*pace*.12,pick(1.7,2.8),heavy?.42:.24,pick(.9,1.35)*(heavy?1.25:.8),(heavy?.3:.21)*g.much,g.col);
      if(g.wet)for(let i=0;i<1+heavy;i++)put(K.drop,x,y+.05,z,sway(1.4)-c*.5,pick(.7,1.4),sway(1.4)-s*.5,.5,.035,.035,1,g.col);
    },
    // ---------- water ----------
    wade(x,z,heavy=0){
      put(K.ripple,x,P.ground(x,z)+.03,z,0,0,0,1.1,.16,.8+.4*heavy,.26,WATER);
      for(let i=0;i<2+3*heavy;i++)put(K.drop,x,.05,z,sway(1.3),pick(.8,1.5+heavy*.4),sway(1.3),.6,.034,.03,.9,WATER);
    },
    splash(x,z,w=1,dx=0,dz=0){
      if(!near(x,z))return;
      const n=w>.6?16:3;
      if(w>.6){
        put(K.foam,x,.043,z,0,0,0,1.6,.3*w,2.6*w,.76,FOAM);
        put(K.crown,x,.42*w,z,0,.5,0,.55,.5*w,1.35*w,.75,WATER);
        put(K.crown,x,.3*w,z,0,.2,0,.42,.6*w,1.7*w,.5,WATER,.05);
        for(let i=0;i<4;i++)put(K.steam,x+sway(.5),.2,z+sway(.5),sway(1),.9,sway(1),.8,.3,1,.3,WATER,.05);
        if(!eye.calm)for(let i=0;i<10;i++){
          const a=i*2.4+sway(.38),v=pick(.95,2.85)*sqrt(w);
          const vx=v*cos(a)+dx*.58,vz=v*sin(a)+dz*.58,vy=pick(2.8,5.45)*sqrt(w),delay=R()*.065;
          const sx=x+.14*cos(a),sz=z+.14*sin(a);
          put(K.spray,sx,.08,sz,vx,vy,vz,pick(.29,.48),.24*w,.68*w,.67,FOAM,delay);
          put(K.bead,sx,.08,sz,vx*.93,vy*1.04,vz*.93,1.85,.092*w,.051*w,.96,FOAM,delay);
          put(K.drop,sx,.08,sz,vx*.68+sway(.4),vy*.87,vz*.68+sway(.4),1.5,.07*w,.038*w,.91,WATER,delay);
        }
        // Water rushing back into the cavity sends up a smaller central jet.
        put(K.crown,x,.31*w,z,0,1.7,0,.54,.39*w,.94*w,.62,FOAM,.26);
      }
      for(let i=0;i<n;i++){const a=R()*TAU,s=pick(.3,1.4)*w;put(K.drop,x,.08,z,s*cos(a),pick(1.6,4.2)*(.35+.65*w),s*sin(a),1.1,.05*(.6+.5*w),.03,.95,WATER);}
      put(K.ripple,x,.035,z,0,0,0,pick(1.16,1.5),.3*w,pick(2.12,2.7)*w,.4,WATER);if(w>.6)put(K.ripple,x,.036,z,0,0,0,1.9,.2,3.4*w,.23,WATER,.22);
    },
    // ---------- blows ----------
    // What a weapon meets: 'mail' steel on mail · 'steel' blade on blade · 'shield' · 'cloth' · 'hide' · 'stone' · 'wood'.
    // dx, dz: the way the blow goes. No blood anywhere.
    strike(what,x,y,z,dx=0,dz=0,force=1){
      if(!near(x,z))return;
      const back=(k,n,speed,up,col,size,life)=>{size*=1.5*eye.mag;for(let i=0;i<n;i++)put(k,x,y,z,-dx*speed*pick(.3,1)+sway(speed),up*pick(.4,1.2),-dz*speed*pick(.3,1)+sway(speed),life*pick(.7,1.2),size*pick(.7,1.3),size*.8,1,col);};
      switch(what){
        case 'steel':
          glance(x,y,z,dx,dz,force*1.25);
          put(K.flash,x,y,z,0,0,0,.15,.34*eye.mag,.12,.78,STEEL);
          fx.sparks(x,y,z,ceil(5*force),-dx*.5,-dz*.5);break;
        case 'mail':
          glance(x,y,z,dx,dz,force*.59);
          fx.sparks(x,y,z,ceil((2+R()*2)*force),-dx*.4,-dz*.4);break;
        case 'shield':
          glance(x,y,z,dx,dz,force*.56,true);
          back(K.splinter,ceil(2.6*force),1.8,1.7,WOOD,.097,.6);
          put(K.scuff,x,y,z,-dx*.7,.1,-dz*.7,.51,.18,.53,.73,[.72,.56,.38]);break;
        case 'hide':put(K.scuff,x,y,z,-dx*.5,.1,-dz*.5,.7,.16,.5,.36,SAND);break;
        case 'stone':back(K.chip,ceil(2*force),1.5,1.5,STONE,.06*sqrt(force),.9);for(let i=0;i<ceil(force);i++)put(K.dust,x,y,z,-dx*.9+sway(.6),.2,-dz*.9+sway(.6),pick(.8,1.4),.14*force,.5*sqrt(force),.7,MORTAR);if(R()<.6)fx.sparks(x,y,z,2,-dx*.6,-dz*.6);break;
        case 'wood':back(K.splinter,ceil(3*force),1.6,1.9,WOOD,.09*sqrt(force),1);for(let i=0;i<ceil(force);i++)put(K.dust,x,y,z,-dx*.8+sway(.5),.15,-dz*.8+sway(.5),pick(.8,1.3),.14*force,.45*sqrt(force),.64,[.66,.5,.33]);break;
        default:
          put(K.scuff,x,y,z,-dx*.4+sway(.3),.12,-dz*.4+sway(.3),.5,.1,.44,.6,[.86,.72,.54]);
          put(K.grains,x,y,z,-dx*.86,1,-dz*.86,.31,.16,.47,.86,PALE);
      }
    },
    meleeHit(x,y,z){fx.strike('mail',x,y,z);},
    // an iron ram-head or a stone aimed at a wall: the courses jump, dust runs down out of the joints
    batter(what,x,y,z,dx,dz){
      fx.strike(what,x,y,z,dx,dz,3);const col=what==='wood'?[.66,.5,.33]:MORTAR;
      if(what==='stone')glance(x-dx*.09,y,z-dz*.09,dx,dz,.85,true);
      for(let i=0;i<5;i++){const s=sway(1.3);put(K.dust,x-dz*s-dx*.08,y+pick(.1,.7),z+dx*s-dz*.08,-dx*pick(.1,.5),-.15,-dz*pick(.1,.5),pick(1,1.7),.14,.62,.34,col,R()*.18);}
      for(let i=0;i<4;i++)put(K.grains,x-dz*sway(1)-dx*.1,y+.5,z+dx*sway(1)-dz*.1,-dx*.4,0,-dz*.4,.6,.2,.3,.8,col,R()*.2);
    },
    charge(x,y,z,dx,dz,col=SAND,foot=false){              // a rider goes home: earth thrown on ahead of him
      if(!near(x,z))return;
      if(foot){for(let i=0;i<3;i++)put(K.dust,x+sway(.3),y+.07,z+sway(.3),dx*pick(.4,1.5)+sway(.8),pick(.2,.5),dz*pick(.4,1.5)+sway(.8),pick(.8,1.3),.24,pick(.6,1),.6,col);return;} // a man on foot: the blow shows its own sparks
      eject(x,y,z,dx,dz,.57,false,col);
      for(let i=0;i<5;i++)put(K.dust,x,y+.07,z,dx*pick(.6,2.6)+sway(1.3),pick(.2,.6),dz*pick(.6,2.6)+sway(1.3),pick(.9,1.6),.3,pick(.75,1.3),.68,col);
      put(K.grains,x,y+.15,z,dx*1.6,1.7,dz*1.6,.6,.3,.7,.9,col);fx.strike('shield',x,y+.45,z,-dx,-dz,1.6);fx.sparks(x,y+.5,z,3,dx*.5,dz*.5);
    },
    brace(x,y,z,dx,dz){fx.strike('wood',x,y+.4,z,dx,dz,1.6);fx.sparks(x,y+.5,z,4);put(K.grains,x,y+.1,z,0,1.4,0,.5,.3,.6,.8,SAND);},
    death(x,z,y=0,heavy=0,col=SAND){                       // he goes down a moment after the blow: the dust comes when he lands
      if(!near(x,z))return;const n=heavy>1?16:heavy?8:3,w=heavy>1?1.8:heavy?1.2:.6,when=heavy?.62:.42;
      for(let i=0;i<n;i++){const a=R()*TAU,s=pick(.4,1)*w;put(K.dust,x+.2*w*cos(a),y+.06,z+.2*w*sin(a),s*1.5*cos(a),pick(.1,.3)*w,s*1.5*sin(a),pick(.8,1.5)*sqrt(w),.22*w,pick(.65,1)*w,.68,col,when+R()*.08);}
    },
    // ---------- arrows ----------
    streak(x,y,z,dx,dy,dz){
      const length=eye.calm?.52:.94;
      P.trail(x,y,z,dx*length,dy*length,dz*length,.091*eye.mag,TRAIL,.62,FRAME.jet);
    },
    // A burning arrow: ragged tongues torn back off the lump of tow behind its head (tx, ty, tz: the way it flies), a deep red
    // one outside, a yellow one within and a scrap that has come loose. They change by the clock t and the arrow's own seed.
    // By day there is hardly a glow about it, in the dark there is (dark 0..1). tick: a few times a second it leaves smoke and
    // sparks along the way it has come, less for each when many fly (crowd). From high up it is drawn larger than it is.
    fireArrow(x,y,z,tx,ty,tz,tick,t=0,seed=0,dark=0,crowd=1){
      const a=eye.calm?0:t,far=max(1,min(2.2,eye.dist/11)),beat=a*15+seed*3.7,step=beat|0,tongue=k=>FRAME.flame+((step*3+k)&3);
      const lick=.5+.5*sin(beat*1.9+seed),flick=.82+.18*sin(beat*2.7+seed*5),h=hypot(tx,tz)||1,sx=-tz/h,sz=tx/h;
      const lay=(from,long,wide,sway,lift,col,power,frame)=>{ // a tongue: its root at the tow, its tip blown back, aside and up
        const dx=-tx*long+sx*sway,dy=-ty*long+lift,dz=-tz*long+sz*sway,q=.5-.1*wide/long;
        P.trail(x-tx*from+dx*q,y-ty*from+dy*q,z-tz*from+dz*q,dx,dy,dz,wide,col,power,frame);
      };
      const w=.05*far*sin(beat*.9+seed*2);
      P.trail(x-tx*.16,y-ty*.16,z-tz*.16,.004,.004,.004,(.4+.35*dark)*far,FIRELIGHT,(.1+.05*dark)*flick,FRAME.glow);
      if(crowd<90)lay(.45*far,1.15*far,.2*far,w*2,.1*far,WAKE,.26+.1*eye.rich,FRAME.smoke+((seed*5|0)&7)); // the smoke it draws after it
      lay(.05,(.52+.2*lick)*far,.27*far*flick,w,.05*far,EMBER_RED,.88,tongue(0));
      lay(.07,(.3+.1*(1-lick))*far,.14*far,-w*.5,.03*far,TOW,.95,tongue(1));
      if(crowd<90)lay((.5+.22*lick)*far,.26*far,.13*far*(1-lick*.5),w*2.2,.08*far,EMBER_RED,.7*(1-lick*.6),tongue(2));
      if(!tick||!near(x,z))return;
      const puffs=crowd<14?4:crowd<36?2:R()<.6?1:0;
      for(let i=0;i<puffs;i++){
        const back=(.45+(i+R())*.8/puffs)*far**.5;
        put(K.soot,x-tx*back+sway(.05),y-ty*back+.05,z-tz*back+sway(.05),tx*.7+sway(.12),.12,tz*.7+sway(.12),pick(.5,.9),.13*far**.5,pick(.36,.5)*far**.5,.13+.05*eye.rich,WAKE);
      }
      if(R()<(crowd<36?.8:.3))put(K.ember,x-tx*.3,y-ty*.3,z-tz*.3,tx*pick(1,4)+sway(.7),sway(.7),tz*pick(1,4)+sway(.7),pick(.25,.7),.03*far,.008,1,FLAME);
    },
    // Burning tow on an arrow that is still on the string (nock-fire.js): a tongue that stands up and licks about, a hot heart, and the
    // light round it. Drawn for this frame only, by the clock and not by chance, so that it flickers the same at any speed.
    nockFire(x,y,z,big,t,seed,dark,calm){
      const a=calm?0:t,flick=.84+.18*sin(a*17+seed*3)+.1*sin(a*29+seed*7),[wx,wz]=P.wind,m=big*(1+(eye.mag-1)*.6);
      const tongue=k=>FRAME.flame+(((a*11+seed*2.7+k)|0)&3),lick=.035*sin(a*5.3+seed*5)*m,w=.062*m,h=.085*m*flick;
      const dx=wx*.05*m+lick*sin(seed*9),dz=wz*.05*m+lick*cos(seed*9),up=(w+h)*.5-.022*m;                    // its foot sits in the tow
      P.trail(x,y+.01*m,z,.004,.004,.004,(.2+.24*dark)*m*(.92+.08*flick),FIRELIGHT,(.09+.08*dark)*flick,FRAME.glow);
      P.trail(x+dx*.5,y+up,z+dz*.5,dx,h,dz,w,TOW,.9,tongue(0));
      P.trail(x-dx*.2,y+up*.62,z-dz*.2,-dx*.6,h*.42,-dz*.6,w*.72,TOW,.7,tongue(1.6));
      P.trail(x,y+.008*m,z,.004,.012*m,.004,.05*m,WHITE_HOT,.5*flick,FRAME.glow);
      if(dark>.3)fx.glow(x,z,1.3*m,.07*dark*flick);
    },
    // now and then a spark climbs from it
    nockSpark(x,y,z){if(near(x,z))put(K.ember,x,y+.06,z,sway(.12),.35,sway(.12),pick(.35,.7),.02,.006,1,FLAME);},
    fireArrowLand(x,y,z,dx=0,dz=0){
      if(!near(x,z))return;
      put(K.flash,x,y+.05,z,0,0,0,.16,.2,.62,.55,FLAME);
      for(let i=0;i<2;i++)put(K.flame,x+sway(.1),y+.08,z+sway(.1),-dx*.2,.35,-dz*.2,pick(.3,.55),.2,.3,.85,FLAME,i*.05);
      fx.embers(x,y+.06,z,4,.16);
    },
    // the arrow stands in a wall or in the sand and burns down
    arrowBurns(x,y,z,left){
      if(!near(x,z,.9))return;
      if(R()<.62)put(K.flame,x+sway(.03),y+.07,z+sway(.03),0,.16,0,pick(.26,.44),.13+.11*left,.08,.85*Math.min(1,left*2.5),FLAME);
      if(R()<.07)put(K.ember,x,y+.1,z,sway(.25),.5,sway(.25),pick(.5,.9),.03,.01,1,FLAME);
      if(R()<.07)put(K.soot,x,y+.16,z,sway(.06),.4,sway(.06),pick(1.1,1.8),.07,.34,.2,SOOT);
    },
    arrowLand(x,y,z,what,dx=0,dz=0){
      if(!near(x,z,.9))return;
      if(what==='stone'||what==='wood'){fx.strike(what,x,y,z,dx,dz,.6);return;}
      if(what==='body')return;                             // the blow itself has its own effect
      const g=GROUND[what]||GROUND.sand;if(g.water){fx.splash(x,z,.3);return;}
      if(R()<.7)put(K.scuff,x,y+.03,z,dx*.4,.2,dz*.4,.7,.07,.34,.34*(.3+g.much),g.col);put(K.grains,x,y+.04,z,dx*.5,1,dz*.5,.35,.12,.24,.8*(.3+g.much),g.col);
    },
    // ---------- engines ----------
    launch(x,y,z,dx,dz,w=1){                               // the frame bucks: dust jumps from under the wheels, both sides
      if(!near(x,z))return;
      for(const s of [-1,1])for(let i=0;i<4*w;i++)put(K.dust,x-dz*s*.4*w+dx*sway(.7),y+.06,z+dx*s*.4*w+dz*sway(.7),-dz*s*pick(.3,1.2)-dx*.5,pick(.15,.45),dx*s*pick(.3,1.2)-dz*.5,pick(.8,1.5),.18,pick(.45,.8)*w,.7,SAND,i*.03);
      put(K.grains,x,y+.1,z,-dx*.6,1.4,-dz*.6,.5,.3,.6*w,.7,SAND);
    },
    boulderTrail(x,y,z,w=1){if(near(x,z))put(K.scuff,x+sway(.06),y,z+sway(.06),0,0,0,pick(.5,.8),.12*w,.42*w,.4,MORTAR);},
    // The live fuse stays on the spinning jar. The wake follows the tangent
    // of the shot, so it curls over the top of the arc even at high speed.
    fuse(x,y,z,tx,ty,tz,phase,tick,w=1){
      if(!P.cap||!near(x,z,1.45))return;
      const length=(.75+.11*sin(phase*8))*w;
      P.trail(x,y,z,tx*.16,ty*.16,tz*.16,.71*w,WHITE_HOT,.69,FRAME.glow);
      if(!eye.calm){
        P.trail(x-tx*.31*w,y-ty*.31*w+.04,z-tz*.31*w,
          tx*length,ty*length-.1,tz*length,.38*w,TOW,.98,FRAME.cinder);
      }
      if(!tick)return;
      put(K.smokeLit,x,y,z,tx*.26,.39,tz*.26,pick(.61,.96),.19*w,.56*w,.48,SOOT);
      if(!eye.calm)put(K.cinder,x,y,z,tx+sway(1),ty+.35,tz+sway(1),pick(.16,.42),.07*w,.018,.95,TOW);
    },
    // A stone comes down. w: 1 a catapult's, 1.6 a trebuchet's. what: the ground, or 'stone'/'wood' for a wall it strikes at
    // height y. dx, dz: the way it flew.
    boulderImpact(x,y,z,w=1,what='sand',dx=0,dz=0,wall=false){
      if(!near(x,z,1.3))return;
      const g=GROUND[what]||GROUND.sand;
      if(!wall&&g.water){fx.splash(x,z,1.15*w,dx,dz);return;}
      const col=wall&&what==='wood'?[.66,.5,.33]:wall?MORTAR:g.col,thick=wall?1:.55+.45*g.much;
      eject(x-dx*.1,y,z-dz*.1,dx,dz,w,wall,col);
      if(wall){
        for(let i=0;i<9*w;i++)put(K.plume,x-dx*.1,y+sway(.5),z-dz*.1,-dx*pick(.6,2.8)+sway(1.6),pick(-.1,1.1),-dz*pick(.6,2.8)+sway(1.6),pick(1.1,2.3),.32*w,pick(.9,1.5)*w,.75,col,R()*.06);
        for(let i=0;i<6*w;i++){const s=sway(1.6*w);put(K.dust,x-dz*s-dx*.12,y*pick(.4,1.2),z+dx*s-dz*.12,-dx*pick(.2,.8),-.35,-dz*pick(.2,.8),pick(1.4,2.6),.24,pick(.8,1.2),.62,col,.1+R()*.35);}
        fx.batter(what,x,y,z,dx,dz);lit(what==='wood'?K.splinter:K.chip,x-dx*.15,y,z-dz*.15,ceil(9*w),2.4,2.6,what==='wood'?WOOD:STONE,.1*sqrt(w),1.2);
        return;
      }
      if(!eye.calm)put(K.wave,x,y+.07,z,0,0,0,.34,.5,3.1*w,.5,col);                       // the shock runs over the ground first
      put(K.shade,x+.35*w,y+.04,z-.1,0,0,0,1.9,1.4*w,3.2*w,.4*thick,SHADE);            // the cloud keeps the sun off the sand
      put(K.crater,x,y+.05,z,0,0,0,26,1.5*w,1.55*w,.62*min(1,.4+g.much),col.map(c=>c*.72));
      for(let i=0;i<8*w;i++)put(K.plume,x+sway(.3),y+.08,z+sway(.3),dx*.5+sway(1.2),pick(1.1,3.4)*sqrt(w),dz*.5+sway(1.2),pick(1.2,2.3),.34*w,pick(1,1.6)*w,.8*thick,col,R()*.05);
      for(let i=0;i<13*w;i++){const a=R()*TAU,s=pick(1.8,3.7)*sqrt(w);put(K.dust,x+.25*cos(a),y+.07,z+.25*sin(a),s*cos(a)+dx*.9,pick(.1,.4),s*sin(a)+dz*.9,pick(1.1,2.2),.4*w,pick(.95,1.5)*w,.78*thick,col,R()*.05);}
      const fine=eye.rich?.5:1;                                                         // smaller grains, twice as many
      for(let i=0;i<6*w/fine;i++)put(K.grains,x+sway(.2),y+.1,z+sway(.2),dx*1.2+sway(2.4),pick(2,4.6)*sqrt(w),dz*1.2+sway(2.4),1.2,.24*fine,pick(.5,.9)*w*fine,.95,col);
      lit(K.chip,x,y+.15,z,ceil(7*w),2.3*sqrt(w),3.6,STONE,.075*w,1.3);
      if(g.leaf)lit(K.leaf,x,y+.1,z,7,2,2.6,g.leaf,.08,1.2);
      if(eye.rich&&!eye.calm){                                                          // clods that trail dust, and a skirt that rolls out along the ground
        for(let i=0;i<5*w;i++){
          const a=R()*TAU,v=pick(1.2,2.7)*sqrt(w),up=pick(2.6,4.4)*sqrt(w),vx=v*cos(a)+dx*.8,vz=v*sin(a)+dz*.8;
          put(K.chip,x,y+.12,z,vx,up,vz,1.5,pick(.09,.17)*w,.09*w,1,col.map(c=>c*.62));
          for(let j=1;j<4;j++){const t=j*.09;put(K.scuff,x+vx*t,y+.12+up*t-4.9*t*t,z+vz*t,vx*.25,up*.12,vz*.25,pick(.5,.9),.1*w,.36*w,.42,col,t);}
        }
        for(let i=0;i<10*w;i++){const a=i*2.4+sway(.4),v=pick(2.6,3.6)*sqrt(w);put(K.scuff,x+.5*w*cos(a),y+.06,z+.5*w*sin(a),v*cos(a),.05,v*sin(a),pick(1.1,1.8),.3*w,pick(.8,1.2)*w,.36*thick,col,.04);}
      }
      for(let i=0;i<3*w;i++)put(K.haze,x+sway(1.2),y+.25,z+sway(1.2),0,.1,0,pick(2.4,3.8),1*w,2.3*w,.4*thick,col,.3+R()*.4);
    },
    naphthaBurst(x,y,z,w=1){
      if(!near(x,z,1.4))return;
      const floor=P.ground(x,z);
      // The pot breaks high on a wall. Its burning contents fall in real
      // arcs, pooling at the foot of the wall after the first flash.
      if(!eye.calm){
        put(K.flash,x,y+.24,z,0,.1,0,.19,.54*w,2.25*w,.67,WHITE_HOT);
        for(let i=0;i<ceil(14*w);i++){
          const a=i*2.4+sway(.4),speed=pick(1.6,4.2)*sqrt(w);
          put(K.cinder,x,y+.16,z,speed*cos(a),pick(1.1,4.65)*sqrt(w),speed*sin(a),
            pick(.4,.96),pick(.1,.22)*w,.039,.92,i%3?FLAME:TOW,R()*.052);
        }
      }
      lit(K.shard,x,y+.1,z,ceil(8*w),3,3.8,CLAY,.16,1.7);
      put(K.halo,x,floor+.06,z,0,0,0,.96,2.4*w,4.2*w,.39,FLAME);
      for(let i=0;i<7*w;i++){
        const a=i*2.4,s=pick(.61,1.75);
        put(K.smokeLit,x,y+.31,z,s*cos(a),pick(1.17,2.4),s*sin(a),
          pick(1.45,2.29),.44*w,pick(1.4,1.94)*w,.69,SOOT,R()*.18);
      }
      for(let i=0;i<13*w;i++){const a=R()*TAU,s=pick(.6,3);put(K.flame,x,y+.22,z,s*cos(a),pick(.2,1.3),s*sin(a),pick(.5,1),.5*w,pick(.85,1.35)*w,.8,FLAME);}
      const fall=sqrt(max(0,y-floor)*2/9.8);
      for(let i=0;i<12*w;i++){
        const a=R()*TAU,q=sqrt(R())*1.17*w,px=x+q*cos(a),pz=z+q*sin(a);
        put(K.flame,px,P.ground(px,pz)+.2,pz,0,.2,0,pick(.6,1),pick(.7,1)*w,.4,.8,FLAME,fall+.17+R()*1.53);
      }
      for(let i=0;i<5*w;i++)put(K.soot,x+sway(.6),y+.5,z+sway(.6),sway(.4),1.3,sway(.4),pick(2.6,4.2),.4,pick(1.3,1.9)*w,.6,SOOT,.1+i*.13);
      fx.embers(x,y+.3,z,10,.8);fx.sparks(x,y+.3,z,7);fx.scorch(x,z,2.3*w,28);
    },
    // hot oil: a dark stream from the parapet that takes fire where it lands
    pour(x0,y0,z0,x1,z1,y1=0){
      const t=sqrt(max(.1,y0-y1)*2/9.8);
      for(let i=0;i<16;i++)put(K.drop,x0+sway(.12),y0,z0+sway(.12),(x1-x0)/t+sway(.5),sway(.3),(z1-z0)/t+sway(.5),1,.1,.07,1,OIL,i*.028);
      fx.scorch(x1,z1,2.6,30);
      for(let i=0;i<10;i++){const a=R()*TAU,q=sqrt(R())*.9;put(K.flame,x1+q*cos(a),y1+.22,z1+q*sin(a),0,.4,0,pick(.5,.9),.45,1,.8,FLAME,t+R()*.4);}
      for(let i=0;i<4;i++)put(K.soot,x1+sway(1),y1+.5,z1+sway(1),0,.9,0,pick(2.4,3.6),.35,1.4,.5,SOOT,t+.2+i*.3);
    },
    // ---------- buildings ----------
    // A building comes down: the walls push a skirt of dust out over the ground, a column follows the roof down, haze hangs
    // and drifts off, and the rubble goes on settling for a few seconds. w, h: its plot; top: its height
    collapse(x,z,top=1,w=1,h=w,col=MORTAR,y=0){
      if(!near(x,z,1.5))return;
      const size=sqrt(w*h),big=.75+.3*size,edge=(w+h)*2;
      put(K.shade,x+.5,y+.04,z-.15,0,0,0,4.2,size*2,size*3.2+1.2,.42,SHADE);
      put(K.skirt,x,y+.07,z,0,0,0,1.1,size*1.3,size*2.7+1,.6,col);
      for(let i=0;i<8+edge*2.6;i++){                       // out from the foot of each wall
        const s=R()<w/(w+h),e=R()<.5?-1:1,u=sway(1),ox=s?u*w:e*w*.5,oz=s?e*h*.5:u*h,l=hypot(ox,oz)||1,v=pick(1.1,3)*sqrt(.6+top*.3);
        put(K.plume,x+ox*.9,y+.12,z+oz*.9,v*(s?ox/l*.7:e),pick(.05,.35),v*(s?e:oz/l*.7),pick(1.8,3.3),.55*big,pick(1.35,2.1)*big,.7,R()<.4?SAND:col,R()*.22);
      }
      for(let i=0;i<5+edge*1.1;i++)put(K.plume,x+sway(w*.8),y+top*pick(.15,.85),z+sway(h*.8),sway(.9),pick(.2,1.1),sway(.9),pick(2,3.8),.7*big,pick(1.5,2.3)*big,.72,col,.08+R()*.55);
      for(let i=0;i<2+size*2;i++)put(K.haze,x+sway(w*1.4),y+pick(.3,.6+top*.4),z+sway(h*1.4),0,.12,0,pick(3.6,6),1.5*big,3*big,.4,col,.7+R()*1.2);
      lit(K.chip,x,y+top*.5,z,ceil(5+edge),3,2.6,STONE,.09,1.3);
      for(let i=0;i<4+edge;i++)put(K.grains,x+sway(w),y+top*pick(.2,.9),z+sway(h),sway(2.4),pick(.4,2.4),sway(2.4),1.1,.3,.7,.85,col,R()*.4);
      for(let i=0;i<3+size*2;i++)put(K.dust,x+sway(w*1.1),y+.12,z+sway(h*1.1),sway(.6),.2,sway(.6),pick(1,1.7),.18,.7,.6,col,1.3+R()*2.6);
    },
    // a plot is pegged out: dust off the spades along its edges, not a cloud over it
    construct(x,z,w=1,h=w){
      if(!near(x,z))return;
      const n=ceil((w+h)*2.6);
      for(let i=0;i<n;i++){const s=i%2,e=R()<.5?-1:1,u=sway(1),ox=s?u*w:e*w*.5,oz=s?e*h*.5:u*h;
        put(K.dust,x+ox,P.ground(x+ox,z+oz)+.06,z+oz,(s?0:e)*pick(.4,1.3)+sway(.4),pick(.15,.4),(s?e:0)*pick(.4,1.3)+sway(.4),pick(.8,1.5),.24,pick(.7,1.1),.7,SAND,R()*.1);}
    },
    complete(x,z,w=1,h=w,top=1){                           // the scaffold is down: dust shaken off the roof, a glint or two
      if(!near(x,z))return;
      if(!eye.calm&&w*h>1){
        // Catch the sun along the parapet as the last course seats.
        for(let i=0;i<4;i++){
          const side=(i&1)?1:-1,end=(i&2)?1:-1;
          put(K.glancing,x+side*w*.43,top*.88,z+end*h*.43,0,.23,0,.39,
            .9*eye.mag,.18,.79,GOLD,.085*i,.32);
        }
      }
      for(let i=0;i<(w+h)*2;i++){const s=i%2,e=R()<.5?-1:1,u=sway(1),ox=s?u*w:e*w*.52,oz=s?e*h*.52:u*h;
        put(K.dust,x+ox,top*pick(.3,.8),z+oz,(s?0:e)*.3,-.2,(s?e:0)*.3,pick(.9,1.6),.14,.52,.3,MORTAR,R()*.25);}
      for(let i=0;i<1+w;i++)put(K.glint,x+sway(w*.8),top*pick(.75,1.05),z+sway(h*.8),0,.3,0,pick(.7,1.1),1.7*eye.mag*.3,.1,.8,GOLD,.1+i*.13);
    },
    repair(x,z,w=1,h=w,top=1){
      if(!near(x,z))return;
      for(let i=0;i<3+w*3;i++){const s=i%2,e=R()<.5?-1:1,u=sway(1),ox=s?u*w:e*w*.52,oz=s?e*h*.52:u*h;put(K.dust,x+ox,top*pick(.1,.6),z+oz,(s?0:e)*.6,.1,(s?e:0)*.6,pick(.8,1.3),.13,.5,.34,MORTAR,i*.05);}
      lit(K.chip,x,top*.4,z,3,1.3,1.6,STONE,.055,.8);
    },
    // the keep becomes the Ark Citadel
    crown(x,z,w=4,h=w,top=3){
      if(!near(x,z,1.6))return;
      if(!eye.calm)put(K.seal,x,P.ground(x,z)+.068,z,0,0,0,1.95,w*1.35,w*2.12,.66,GOLD);
      fx.construct(x,z,w,h);if(!eye.calm)put(K.wave,x,.09,z,0,0,0,1.25,w,w*2.7,.42,GOLD.map(c=>c*.42));
      for(let i=0;i<w*12;i++){const s=i%2,e=(i>>1)%2?-1:1,u=sway(1),ox=s?u*w:e*w*.5,oz=s?e*h*.5:u*h,q=R();
        put(K.glint,x+ox*1.04,top*q*.9+.1,z+oz*1.04,0,pick(.5,1),0,pick(.8,1.5),1.7*eye.mag*pick(.16,.36),.07,.85,GOLD,q*1.1);}
      for(let i=0;i<w*2;i++)put(K.haze,x+sway(w*1.2),.3,z+sway(h*1.2),0,.2,0,pick(2,3.4),.8,2,.2,SAND,R()*.6);
    },
    // ---------- signals ----------
    beat(x,y,z,stroke=0){                                  // the drum: a breath of air over the sand, the first stroke the strongest
      if(!near(x,z))return;const strong=stroke===0;
      if(!eye.calm)put(K.wave,x,y+.06,z,0,0,0,strong?.62:.44,.5,strong?3.5:2.1,strong?.34:.2,SAND);
      for(let i=0;i<(strong?4:2);i++){const a=R()*TAU;put(K.scuff,x+.28*cos(a),y+.05,z+.28*sin(a),.7*cos(a),.12,.7*sin(a),.6,.08,.34,.26,SAND);}
    },
    horn(x,y,z){
      if(!eye.calm)for(let i=0;i<2;i++)put(K.wave,x,y+.07+.003*i,z,0,0,0,.95,.5,5-i,.42-.14*i,GOLD.map(c=>c*.36),i*.17);
      for(let i=0;i<7;i++){const a=i/7*TAU;put(K.glint,x+.25*cos(a),y+.75,z+.25*sin(a),.55*cos(a),.5,.55*sin(a),.8,1.7*eye.mag*.22,.07,.85,GOLD);}
    },
    cry(kind,x,y,z,n=8){                                   // a command goes through the ranks: yellow for a charge, white for a wall of shields, gold for the bows
      if(!near(x,z))return;const c=kind==='charge'?[1,.8,.25]:kind==='hold'?[.9,.95,1]:GOLD,r=2.2+.55*sqrt(n);
      if(!eye.calm)for(let i=0;i<2;i++)put(K.wave,x,y+.07+.003*i,z,0,0,0,.8,.4,r*(1.25-.35*i),.5-.16*i,c.map(v=>v*.6),i*.13);
      if(kind==='charge')for(let i=0;i<n;i++)put(K.dust,x+sway(r*.6),y+.06,z+sway(r*.6),sway(.5),.25,sway(.5),pick(.8,1.4),.25,pick(.7,1.1),.55,SAND);
    },
    promoted(x,y,z){                                       // a veteran: a short golden ring at his feet, glints rising past him
      if(!eye.calm)put(K.seal,x,y+.06,z,0,0,0,.94,.72,1.65,.78,GOLD);
      for(let i=0;i<7;i++){const a=i*.9;put(K.glint,x+.2*cos(a),y+.15+i*.07,z+.2*sin(a),-.2*sin(a),.55,.2*cos(a),.85,1.7*eye.mag*.24,.07,.95,GOLD,i*.05);}
    },
    healMote(x,y,z){                                       // healing: green and gold motes turning about the soldier, no clouds
      for(let i=0;i<8;i++){const a=R()*TAU,r=pick(.12,.25);put(K.glint,x+r*cos(a),y+pick(.12,.5),z+r*sin(a),-.3*sin(a),pick(.4,.8),.3*cos(a),pick(.8,1.4),1.7*eye.mag*.2,.05,.9,R()<.6?HEAL:GOLD,R()*.15);}
    },
    tend(x,y,z){put(K.glint,x,y+.42,z,0,.1,0,.5,1.7*eye.mag*.32,.1,.95,GOLD);},
    whirl(x,y,z,reach){                                    // the dervish: motes spiral off him, a ring of them runs to the edge of his reach
      if(!eye.calm&&near(x,z)){
        put(K.seal,x,y+.057,z,0,0,0,1.05,.68,2.2*reach,.47,JADE);
        put(K.halo,x,y+.053,z,0,0,0,.86,.75,reach*1.7,.14,JADE);
      }
      for(let i=0;i<14;i++){const a=i/14*TAU+sway(.3),v=pick(1.2,2);put(K.glint,x+.25*cos(a),y+pick(.15,.7),z+.25*sin(a),(.6*cos(a)-sin(a))*v,.35,(.6*sin(a)+cos(a))*v,pick(.7,1.2),1.7*eye.mag*.22,.05,.9,i%3?GOLD:HEAL);}
      for(let i=0;i<26;i++){const a=i/26*TAU;put(K.glint,x+.3*cos(a),y+.08,z+.3*sin(a),1.25*reach*cos(a),.05,1.25*reach*sin(a),.95,1.7*eye.mag*.18,.08,.8,i%2?GOLD:HEAL);}
    },
    // ---------- weather and work ----------
    // sand on the move in a storm: long low streaks down the wind, thin sheets of haze between them. Never against a building:
    // the houses stay clean
    storm(rate=1){
      const r=eye.dist*.8+3,[wx,wz]=P.wind,v=5.5;
      for(let i=0;i<11*rate;i++){const x=eye.x+sway(2*r)-wx*3,z=eye.y+sway(2*r)-wz*3,y=P.ground(x,z)+pick(.08,.5);if(eye.open&&!(eye.open(x,z)&&eye.open(x+wx*v,z+wz*v)))continue;put(K.drift,x,y,z,wx*v,0,wz*v,pick(1,1.8),pick(.26,.5),pick(.6,1.1),.75,SAND);}
      for(let i=0;i<3*rate;i++){const x=eye.x+sway(2*r)-wx*3,z=eye.y+sway(2*r)-wz*3;if(eye.open&&!eye.open(x,z))continue;put(K.haze,x,P.ground(x,z)+pick(.4,1.6),z,wx*4,0,wz*4,pick(2,3.2),2,4.4,.34,SAND);}
    },
    // a spade in the sand (spadework.js). bite: the blade goes in · lift: it breaks out, full · trickle: what runs off it on the way up ·
    // toss: the load flies on along (dx, dz), reach far, and comes down on the heap at height low
    spade(what,x,y,z,dx,dz,reach=0,low=0){
      if(!P.cap||!near(x,z,.9))return;
      if(what==='trickle'){put(K.grains,x+sway(.08),y-.02,z+sway(.08),sway(.1),-.1,sway(.1),.4,.035,.06,.8,DUG);return;}
      if(what==='bite'){
        put(K.dust,x,y,z,dx*.2,.12,dz*.2,pick(.6,1),.08,.3,.34,DUG);
        for(let i=0;i<4;i++)put(K.grains,x,y,z,sway(.9),pick(.5,1),sway(.9),.35,.05,.09,.85,DUG);
        return;
      }
      if(what==='lift'){
        for(let i=0;i<7;i++)put(K.grains,x+sway(.14),y,z+sway(.14),sway(.5),pick(.1,.7),sway(.5),.45,.05,.1,.9,DUG);
        lit(K.chip,x,y,z,3,.35,.7,DUG,.024,.5);put(K.dust,x,y,z,sway(.2),.1,sway(.2),pick(.8,1.2),.1,.38,.3,DUG);
        return;
      }
      const t=.4,up=(low-y)/t+4*t;
      for(let i=0;i<22;i++){const v=reach/t*pick(.55,1.25),side=sway(.34);put(K.grains,x+sway(.09),y+sway(.05),z+sway(.09),dx*v-dz*side,up*pick(.8,1.15),dz*v+dx*side,.62,pick(.07,.12),pick(.14,.24),1,DUG,i*.008);}
      for(let i=0;i<8;i++){const v=reach/t*pick(.8,1.1),side=sway(.2);put(K.chip,x+sway(.06),y,z+sway(.06),dx*v-dz*side,up*pick(1,1.2),dz*v+dx*side,pick(.6,.9),pick(.03,.05),.02,1,DUG);}
      for(let i=0;i<3;i++)put(K.dust,x+dx*reach+sway(.15),low,z+dz*reach+sway(.15),dx*.25+sway(.25),.14,dz*.25+sway(.25),pick(.8,1.4),.1,.42,.36,DUG,t+i*.05);
    },
    shavings(x,y,z){
      if(eye.calm||!P.cap||!near(x,z,.75)||eye.dist>21)return;
      lit(K.splinter,x,y,z,3,.75,1.25,[.85,.61,.32],.049,.49);
    },
    // men at their trade. what: 'stone' pick on rock · 'iron' · 'wood' axe · 'flour' the mill · 'earth' spades
    work(what,x,y,z,dir=0){
      if(!near(x,z,.9))return;const c=cos(dir),s=sin(dir);
      if(what==='flour'){put(K.steam,x+sway(.5),y,z+sway(.5),sway(.2),.1,sway(.2),pick(1.6,2.6),.16,.62,.22,[.95,.9,.8]);return;}
      const col=what==='wood'?WOOD:what==='earth'?SAND:what==='marble'?[.9,.87,.81]:what==='iron'?[.45,.33,.26]:STONE;
      put(K.dust,x+.3*c,y,z+.3*s,-c*.4+sway(.4),.25,-s*.4+sway(.4),pick(.8,1.4),.1,.42,.32,what==='wood'?[.55,.43,.28]:col);
      lit(what==='wood'?K.splinter:K.chip,x+.3*c,y+.04,z+.3*s,2,.9,1.7,col,.045,.6);if(what==='iron'&&R()<.5)fx.sparks(x+.3*c,y+.04,z+.3*s,2);
    },
  };
  return fx;
}
const SHADE=[.1,.075,.06], HOT_SCALE=[4.2,1.5,.26], FIRELIGHT=[1.25,.45,.1], TOW=[2.7,.98,.2], EMBER_RED=[2.5,.5,.05], WAKE=[.2,.175,.155], WHITE_HOT=[4.2,2.4,.8], TRAIL=[1.15,1.05,.9];
