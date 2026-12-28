// Feedback belongs to the viewer. Never delay simulation ticks, invalidate
// an aim point in a photo, or send device preferences in the order journal.
export const IMPACTS=['Gentle','Strong','Off'];
const env=globalThis;
const reduced=()=>!!env.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const reducedMotion=reduced;
const stored=k=>{try{return localStorage.getItem('oasiskeep.'+k);}catch{return null;}};
const keep=(k,v)=>{try{localStorage.setItem('oasiskeep.'+k,v);}catch{}};
let shake=stored('impact'),rumble=stored('haptics')==='on',smooth=stored('smooth')!=='off';
export const impactMode=()=>reduced()?'Off':IMPACTS.includes(shake)?shake:'Gentle';
export const haptics=()=>rumble;
export const smoothing=()=>smooth&&!reduced();
export function setFeedback({impact,vibrate,ease}){
  if(IMPACTS.includes(impact)){shake=impact;keep('impact',impact);}
  if(typeof vibrate==='boolean'){rumble=vibrate;keep('haptics',vibrate?'on':'off');}
  if(typeof ease==='boolean'){smooth=ease;keep('smooth',ease?'on':'off');}
}
export function pulse(weight,system=env.navigator){
  if(!rumble||!system||env.document?.hidden)return false;
  const duration=Math.round(16+53*weight);
  try{
    for(const gamepad of system.getGamepads?.()||[]){
      const motor=gamepad?.vibrationActuator;
      if(!motor?.playEffect)continue;
      motor.playEffect('dual-rumble',{duration,startDelay:0,
        strongMagnitude:weight*.66,weakMagnitude:Math.min(1,.17+weight)}).catch(()=>{});
      return true;
    }
  }catch{}
  try{return !!system.vibrate?.(duration);}catch{return false;}
}

// Brief hold on the contact key. Ease back to the original timeline before
// the next windup. This changes neither damage nor the player's next order.
export function hitStop(u,def,now,cd){
  if(def.ranged||def.siege||u.anim!=='attack'||!def.cd)return cd;
  const age=now-(u.didT??-10);
  if(age<0||age>=.18)return cd;
  const hold=def.big?.057:.038;
  const x=Math.max(0,(age-hold)/(.18-hold));
  return Math.min(def.cd,cd+Math.min(hold,age)*(1-x*x*(3-2*x)));
}

const strength={destroyed:.89,mine:1,erupt:1,cavein:.7,burrow:.55,rumble:.5,impact:.85,brace:.49,charge:.57,parry:.26,block:.18};
export function impactRig(){
  let energy=0,phase=0,cooldown=0;
  const offset={x:0,y:0};
  function event(type,x,y,cam){
    const base=strength[type];
    if(!base||cam.dist>33||!Number.isFinite(x)||!Number.isFinite(y))return;
    const d=Math.hypot(x-cam.x,y-cam.y);
    const radius=base>.7?14:7.5;
    const weight=base*Math.max(0,1-d/radius)**1.4*Math.min(1,10/cam.dist);
    if(weight<=.025)return;
    energy=Math.min(1,Math.hypot(energy,weight));
    if(cooldown<=0&&weight>.22&&haptics()){
      pulse(weight);cooldown=.19;
    }
  }
  function frame(dt,disabled=false,mode=impactMode()){
    phase=(phase+dt)%63;cooldown=Math.max(0,cooldown-dt);
    energy=disabled||mode==='Off'?0:energy*Math.exp(-dt*9.1);
    if(energy<.004){offset.x=offset.y=energy=0;return offset;}
    const amplitude=energy*(mode==='Strong'?.0062:.0025);
    offset.x=amplitude*(.62*Math.sin(phase*135)+.38*Math.cos(phase*88));
    offset.y=amplitude*(.71*Math.cos(phase*103)+.29*Math.sin(phase*181));
    return offset;
  }
  return {event,frame,reset(){energy=cooldown=phase=offset.x=offset.y=0;}};
}

const clamp=x=>Math.max(3,Math.min(80,x));
export function pursuit(){
  let tracking=false,goal=0,anchor=null,last=null,leadX=0,leadY=0;
  function stop(){
    tracking=false;last=null;anchor=null;goal=0;leadX=leadY=0;
  }
  function toggle(){
    if(tracking)stop();
    else{tracking=true;last=null;anchor=null;}
    return tracking;
  }
  function zoom(cam,steps,at){
    if(!Number.isFinite(steps))return;
    goal=clamp((goal||cam.dist)*Math.exp(.12*Math.max(-4,Math.min(4,steps))));
    anchor=!tracking&&at&&Number.isFinite(at.x)&&Number.isFinite(at.y)?at:null;
  }
  function update(cam,s,ids,dt,ease=smoothing()){
    if(goal){
      const next=Math.abs(goal-cam.dist)<.003||!ease?goal:goal+(cam.dist-goal)*Math.exp(-dt*21);
      if(anchor){
        const k=1-next/cam.dist;
        cam.x+=(anchor.x-cam.x)*k;cam.y+=(anchor.y-cam.y)*k;
      }
      cam.dist=next;
      if(next===goal){goal=0;anchor=null;}
    }
    if(!tracking)return;
    let x=0,y=0,n=0;
    for(const id of ids){
      const u=s.units.get(id);
      if(!u)continue;
      x+=u.x;y+=u.y;n++;
    }
    if(!n){stop();return;}
    x/=n;y/=n;
    const t=1-Math.exp(-dt*6.8);
    if(!last||last.n!==n||Math.hypot(x-last.x,y-last.y)>2){
      leadX=leadY=0;
    }else if(dt>0){
      leadX+=((x-last.x)/dt*.37-leadX)*t;
      leadY+=((y-last.y)/dt*.37-leadY)*t;
    }
    last={x,y,n};
    const look=ease?Math.min(1,cam.dist*.115/Math.max(.001,Math.hypot(leadX,leadY))):0;
    const k=ease?1-Math.exp(-dt*10):1;
    cam.x+=(x+leadX*look-cam.x)*k;
    cam.y+=(y+leadY*look-cam.y)*k;
  }
  return {zoom,update,toggle,stop,get active(){return tracking;},get moving(){return !!goal;}};
}
