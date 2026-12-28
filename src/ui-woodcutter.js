// In the woodcutter's boots: from the woodcutter's panel the player steps down into his man, walks to the palms, fells them by hand
// and spends the wood on tools and skills that all his woodcutters keep when he goes back up. The rules are woodcraft.js, the arms,
// the axe and the palm in front of him woodcutter-view.js. The battle goes on meanwhile.
import { MAP_W, PLAYER, TERRAIN } from './defs.js';
import { trunkAt } from './core.js';
import { CRAFT, SKILLS, TOP, craftLevel, craftOf, ledSpeed, isOpen, lucky, LUCK, markSize, mastered, MASTERY, masteryOf, nextCost, OPENS, pace, readyCutter, streakBonus, swingTime, taskOf, TASKS } from './woodcraft.js';
import { hewPalm, honeSkill, leadCutter, strideTo } from './orders.js';
import { isKey, keyName, norm } from './keys.js';

const TAU=Math.PI*2,EYE=.535,NAMES=Object.keys(SKILLS);
const $=id=>document.getElementById(id),wrap=a=>{a=(a+Math.PI)%TAU;return a<0?a+Math.PI:a-Math.PI;},clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const percent=v=>Math.round(v*100)+'%';

const listed=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||'';
/** What all woodcutters of the house have by now, in words. '' while they have learned nothing. */
export function crewGains(state){
  const n=k=>craftLevel(state,PLAYER,k),out=[],pace=SKILLS.axe.crew*n('axe')+SKILLS.arms.crew*n('arms')+(masteryOf(state)?.pace||0),load=SKILLS.back.crew*n('back')+(masteryOf(state)?.load||0);
  if(pace)out.push(`fell ${percent(pace)} faster`);
  if(load)out.push(`carry ${load} more wood a trip`);
  if(n('feet'))out.push(`walk ${percent(SKILLS.feet.crew*n('feet'))} faster`);
  if(n('eye'))out.push(`see their palms grow back ${percent(SKILLS.eye.crew*n('eye'))} sooner`);
  return listed(out);
}

export function woodcutterMode(app,canvas){
  const R=app.R,hud=$('cutter'),shop=$('cutterShop'),count=$('cutterWood'),goal=$('cutterGoal'),prompt=$('cutterPrompt'),floats=$('cutterFloats'),cross=$('cutterCross'),bearing=$('cutterWay'),chain=$('cutterRun'),task=$('cutterTask'),keys=new Set();
  let man=null,view=null,busy=0;       // man: everything of this visit
  const S=()=>app.state,palmAt=i=>S().map.terrain[i]===TERRAIN.PALM&&S().map.trees[i]>0;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');

  // ---------- in and out ----------
  /** Why he cannot step into the man of this hut now, or '' if he can. */
  function refusal(b){
    if(app.replay?.active)return 'Not while watching a replay.';
    if(readyCutter(S(),b))return '';
    return b.worker?'He is still on his way or in danger.':'This hut has no worker yet.';
  }
  async function open(b){
    if(man||busy||app.overlayOpen()||app.replay?.active)return;
    const why=refusal(b);if(why){app.ui.toast(why);return;}
    const turn=++busy,state=S(),u=readyCutter(state,b),veil=$('cutterVeil');
    veil.classList.add('on');app.input.release();app.ui.hideTip();
    try{
      view=await R.cutter();
      await new Promise(done=>setTimeout(done,reduced.matches?0:260));
      if(turn!==busy||S()!==state||state.over||app.overlayOpen())return;
      const r=leadCutter(state,u.id,true);if(!r.ok){app.ui.toast(r.reason||'He cannot follow you now.');return;}
      for(let i=0;i<40&&!state.units.get(u.id)?.led;i++)await new Promise(done=>setTimeout(done,50)); // online, the order comes back with the next turn
      if(turn!==busy||S()!==state||!state.units.get(u.id)?.led)return;
      const c=craftOf(state),near=nearest(u.x,u.y),yaw=near?Math.atan2(-(near.x-u.x),-(near.y-u.y)):-(u.dir||0)-Math.PI/2;
      man={id:u.id,state,x:u.x,y:u.y,yaw,pitch:.12,eye:{x:u.x,y:u.y,h:EYE,yaw,pitch:.12,fov:64,near:.035},cam:{...R.cam},map:app.ui.atlas.expanded,speed:app.speed,lv:{...c.lv},task:c.task||0,way0:c.way||'',until:0,
        cut:c.cut,wood:c.wood,shown:c.wood,held:false,walk:0,stride:0,sent:0,beat:0,target:null,palms:new Map(),cuts:new Map(),mark:null,time:0,foot:0,full:0,way:0,lost:0,jolt:0};
      if(!app.net.playing)app.setSpeed(1);
      app.setMode({kind:'select'});app.select(null,0,true);app.ui.atlas.toggle(false);R.setOverlay(null);R.hideUnit(u.id);R.setEye(man.eye);
      view.setTier(craftLevel(state,PLAYER,'axe'));view.open();
      document.body.classList.add('woodcutting');hud.classList.remove('hidden');paint(true);canvas.focus();lock();
      app.audio.ui('equip',.5);
    }catch(e){console.error('[Oasis Keep] woodcutter',e);app.ui.toast('The woodcutter\'s view could not be loaded. Try again.');}
    finally{if(turn===busy)busy=0;veil.classList.remove('on');}
  }
  /** why: said when it is not the player who ends it */
  function close(why=''){
    busy=0;if(!man)return;
    const m=man;man=null;keys.clear();touches.clear();
    if(document.pointerLockElement===canvas)document.exitPointerLock();
    view.close();R.hideUnit(0);R.keepPalm(m.state,null);R.ownStump(null);R.setEye(null);Object.assign(R.cam,m.cam);
    document.body.classList.remove('woodcutting');hud.classList.add('hidden');floats.replaceChildren();
    if(S()!==m.state)return;
    leadCutter(m.state,m.id,false);
    if(!app.net.playing)app.setSpeed(m.speed);
    app.ui.atlas.toggle(m.map);app.ui.atlas.draw(true);app.input.release();canvas.focus();
    if(m.state.over)return;
    const c=craftOf(m.state),new_=NAMES.some(k=>(c?.lv[k]||0)>(m.lv[k]||0))||(c?.way||'')!==m.way0;
    if(why)app.ui.toast(why,'bad',5000);
    if(new_)R.praise([...m.state.units.values()].filter(u=>u.owner===PLAYER&&u.hp>0&&!u.inside&&m.state.buildings.get(u.job)?.type==='woodcutter'));
    if(new_)app.ui.toast(`All your woodcutters now ${crewGains(m.state)}.`,'info',7000);
  }

  // ---------- what he sees and reaches ----------
  function nearest(x,y){
    let best=null,bd=1e9;const s=S();
    for(let r=0;r<40&&(!best||r<=bd+1);r++)for(let ty=Math.floor(y)-r;ty<=Math.floor(y)+r;ty++)for(let tx=Math.floor(x)-r;tx<=Math.floor(x)+r;tx++){
      if(Math.max(Math.abs(tx-Math.floor(x)),Math.abs(ty-Math.floor(y)))!==r||tx<0||ty<0||tx>=MAP_W||!palmAt(ty*MAP_W+tx))continue;
      const [px,py]=trunkAt(tx,ty),d=Math.hypot(px-x,py-y);if(d<bd){bd=d;best={x:px,y:py,i:ty*MAP_W+tx,d};}
    }
    return s.map?best:null;
  }
  function trunk(i){                                                        // the palm on a tile as it stands there, measured once a visit
    let p=man.palms.get(i);if(p)return p;const s=S();if(!R.palmAt(s,i))return null;
    R.keepPalm(s,i);p=view.palm(R.palmAt(s,i),i);man.palms.set(i,p);return p;
  }
  // Palms are thicker than their roots tell and lean: he keeps an arm's length from the bark, so there is room to swing.
  function room(){
    const m=man,s=S();
    for(let ty=Math.floor(m.y)-1;ty<=Math.floor(m.y)+1;ty++)for(let tx=Math.floor(m.x)-1;tx<=Math.floor(m.x)+1;tx++){
      const i=ty*MAP_W+tx;if(tx<0||ty<0||tx>=MAP_W||!palmAt(i))continue;const p=trunk(i);if(!p)continue;
      for(const g of [p.girth,p.level]){
        const dx=m.x-p.x-g.x,dy=m.y-p.z-g.z,d=Math.hypot(dx,dy),need=Math.min(g.r+p.away,CRAFT.reach+.1);
        if(d<need&&d>1e-4)[m.x,m.y]=pace(s,m.x,m.y,dx/d*(need-d),dy/d*(need-d),PLAYER);
      }
    }
  }
  function aim(){
    const m=man,e=m.eye,s=S(),look={x:-Math.sin(e.yaw)*Math.cos(e.pitch),y:-Math.sin(e.pitch),z:-Math.cos(e.yaw)*Math.cos(e.pitch)};
    let best=null,most=.8;                                                 // within some 45 degrees of where he looks
    for(let ty=Math.floor(m.y)-1;ty<=Math.floor(m.y)+1;ty++)for(let tx=Math.floor(m.x)-1;tx<=Math.floor(m.x)+1;tx++){
      const i=ty*MAP_W+tx;if(tx<0||ty<0||tx>=MAP_W||!palmAt(i))continue;
      const p=trunk(i);if(!p)continue;const px=p.x+p.girth.x,py=p.z+p.girth.z;
      if(Math.hypot(px-m.x,py-m.y)>p.girth.r+p.away+.17||Math.hypot(p.x-m.x,p.z-m.y)>CRAFT.reach+.24)continue;
      const off=Math.abs(wrap(Math.atan2(-(px-m.x),-(py-m.y))-e.yaw));if(off<most){most=off;best=i;}
    }
    if(best===null){m.target=null;return;}
    const p=m.palms.get(best);
    const cx=p.x+p.girth.x,cz=p.z+p.girth.z,facing=Math.atan2(e.x-cx,e.y-cz);
    view.prepare(p);let cut=m.cuts.get(best);if(!cut)m.cuts.set(best,cut={dir:facing});
    if(Math.abs(wrap(facing-cut.dir))>.8){cut.dir=facing;if(m.mark?.key===best)m.mark=null;} // he has walked round it
    if(m.mark?.key!==best)newMark(best);
    // the point on the bark he looks at; a look past the trunk still counts, the blow then lands on the cut
    const from=view.point(e.x,e.h,e.y),hit=view.aim(p,from,look),R0=p.girth.r;
    let a=hit?wrap(Math.atan2(hit.x-cx,hit.z-cz)-cut.dir):0,y=hit?hit.y-p.y-p.high:0;
    const size=.024*markSize(s)*(lucky(s)?1.25:1),on=!!hit&&Math.hypot(wrap(a-m.mark.a)*R0,y-m.mark.y)<size*1.05;
    a=clamp(a,-.75,.75);y=clamp(y,-.07,.07);
    m.target={i:best,p,cut,on,size,where:view.point(cx+Math.sin(cut.dir+a)*R0,p.y+p.high+y,cz+Math.cos(cut.dir+a)*R0)};
  }
  function newMark(key){const m=man,o=m.mark?.key===key?m.mark:null;let a,y;do{a=(Math.random()-.5)*.84;y=(Math.random()-.5)*.11;}while(o&&Math.hypot((a-o.a)*.06,y-o.y)<.03);m.mark={key,a,y};}

  // ---------- a blow, and what came of it ----------
  function blow(){
    const m=man,t=m.blow;m.blow=null;
    if(!t||!palmAt(t.i)){app.audio.ui('whoosh',.25);return;}
    const clean=t.on,luck=clean&&lucky(S()),r=hewPalm(S(),m.id,t.i,clean);
    if(r&&r.ok===false&&r.reason){if(r.reason==='far')say('Step a little closer');return;}
    app.audio.ui('chop',clean?1:.75);if(clean)app.audio.ui('joint',.5);
    view.chips(t.where,-t.cut.dir+Math.PI/2,clean?3:2,clean);m.jolt=clean?1:.6;
    m.clean=clean;m.luck=luck;if(luck){app.audio.ui('chime',.8);m.until=0;}if(t.i===m.mark?.key)newMark(t.i);cross.classList.remove('hit','clean');void cross.offsetWidth;cross.classList.add(clean?'clean':'hit');
    if(r?.wood!==undefined&&r.kept<r.wood&&m.time>m.full){m.full=m.time+40;app.ui.toast('Your stockpile is full. The wood still counts for upgrades, but none of it is stored.','bad',5000);}
  }
  function harvest(){                                                      // seen in the state itself, so it is the same online
    const m=man,c=craftOf(S());if(!c)return;
    if(c.cut>m.cut){float(`+${c.cut-m.cut}`,m.luck?'Lucky cut!':m.clean?'Clean cut':'');m.cut=c.cut;m.clean=m.luck=false;}
    while(m.task<(c.task||0)){
      const t=TASKS[m.task++];app.audio.ui('chime',1);
      say(m.task>=TASKS.length?'Master woodcutter! Choose what your crew masters: press 6 or 7':`Goal reached: ${t.gift} wood to spend`,2.6);
    }
    for(const [i,p] of m.palms)if(!palmAt(i)){
      const cut=m.cuts.get(i),away=cut?cut.dir+Math.PI+(Math.random()-.5)*.5:0;m.palms.delete(i);m.cuts.delete(i);
      if(!cut||Math.hypot(p.x-m.x,p.z-m.y)>4)continue;
      view.showCut(null);view.showMark(null);view.fell(p,away);R.ownStump(i);app.audio.ui('tear',.55);if(m.time>m.until)say('Timber!');m.target=null;
    }
  }
  function float(text,note){
    const f=document.createElement('span');f.className=note?'good':'';f.innerHTML=`<b>${text}</b>${note?`<i>${note}</i>`:''}`;f.style.left=50+(Math.random()-.5)*7+'%';
    f.addEventListener('animationend',()=>f.remove());floats.append(f);while(floats.childElementCount>5)floats.firstChild.remove();
  }
  function say(text,s=1.6){const m=man;m.said=text;m.until=m.time+s;}

  // ---------- the bench: tools and skills ----------
  const rows=NAMES.map((k,n)=>{
    const d=SKILLS[k],b=document.createElement('button');b.type='button';b.className='skill';
    b.innerHTML=`<kbd>${n+1}</kbd><span class="ic">${d.icon}</span><span class="tx"><b></b><i>You: ${d.hand.toLowerCase()}</i><i class="all">${d.all}</i></span><span class="to"><span class="pips">${'<i></i>'.repeat(TOP)}</span><em></em></span><span class="fill"></span>`;
    b.onclick=()=>{buy(k);canvas.focus({preventScroll:true});};shop.append(b);
    return {k,b,name:b.querySelector('b'),pips:[...b.querySelectorAll('.pips i')],cost:b.querySelector('em'),fill:b.querySelector('.fill')};
  });
  function buy(k){
    if(!man)return;const s=S(),was=craftLevel(s,PLAYER,k),r=honeSkill(s,k);
    if(!r.ok){say(r.reason);return;}
    const now=Math.max(was,craftLevel(s,PLAYER,k));app.audio.ui('chime',.7);
    if(now>was)say(k==='axe'?`${SKILLS.axe.names[now]}, for you and all your woodcutters`:`${SKILLS[k].label} ${now}, for you and all your woodcutters`);
    paint(true);
  }
  const ways=$('cutterWays'),WAYS=Object.keys(MASTERY);
  WAYS.forEach((k,n)=>{
    const d=MASTERY[k],b=document.createElement('button');b.type='button';b.className='skill can';b.innerHTML=`<kbd>${NAMES.length+n+1}</kbd><span class="ic">${d.icon}</span><span class="tx"><b>${d.label}</b><i class="all">${d.all}</i></span>`;
    b.onclick=()=>{choose(k);canvas.focus({preventScroll:true});};ways.append(b);
  });
  function choose(k){if(!man||!mastered(S()))return;const r=honeSkill(S(),k);if(!r.ok){say(r.reason);return;}app.audio.ui('chime',1);say(`${MASTERY[k].label}: ${MASTERY[k].all.toLowerCase()}`,2.6);paint(true);}
  let painted='';
  function paint(force){
    const m=man,s=S(),c=craftOf(s);if(!m||!c)return;
    const key=[c.wood,c.cut,c.run,c.task,c.got,c.way].join()+'/'+NAMES.map(k=>c.lv[k]||0).join();if(!force&&key===painted)return;painted=key;
    count.textContent=c.wood;let next=null;
    const row=c.run||0,more=streakBonus(row),t=taskOf(s);chain.hidden=row<2;chain.innerHTML=`<b>${row}</b> clean in a row${more?`<i>+${more} wood a blow</i>`:''}`;
    task.innerHTML=t?`<span>Goal ${(c.task||0)+1} of ${TASKS.length}<b>${t.text}</b></span><em>${t.got} / ${t.n}</em><i style="transform:scaleX(${t.got/t.n})"></i>`:c.way?`<span>Master woodcutter<b>${MASTERY[c.way].icon} ${MASTERY[c.way].label}</b></span>`:'<span>Master woodcutter<b>Choose one for your crew</b></span>';
    ways.hidden=!mastered(s)||!!c.way;

    for(const r of rows){
      const n=craftLevel(s,PLAYER,r.k),cost=nextCost(s,r.k),open=isOpen(s,r.k),can=open&&cost!==null&&c.wood>=cost;r.b.classList.toggle('shut',!open);
      r.name.textContent=r.k==='axe'?(cost===null?SKILLS.axe.names[n]:SKILLS.axe.names[n+1]):SKILLS[r.k].label;
      r.pips.forEach((p,i)=>p.classList.toggle('on',i<n));r.cost.textContent=cost===null?'Mastered':open?cost+' wood':`after ${OPENS[r.k]} cut`;r.b.disabled=cost===null;
      r.b.classList.toggle('can',can);r.b.setAttribute('aria-disabled',String(!can));r.fill.style.transform=`scaleX(${cost===null?1:Math.min(1,c.wood/cost)})`;
      if(open&&cost!==null&&(!next||cost<next.cost))next={cost,name:r.name.textContent,can,n:rows.indexOf(r)+1};
    }
    goal.textContent=!next?'Everything is mastered':next.can?`Press ${next.n} for: ${next.name}`:`${next.cost-c.wood} more for: ${next.name}`;
    view.setTier(craftLevel(s,PLAYER,'axe'));
  }

  // ---------- every frame ----------
  const held=(action,alt)=>+(keys.has(alt)||[...keys].some(k=>isKey(k,action)));
  function frame(dt){
    const m=man,s=S();if(!m)return;
    const u=s.units.get(m.id);
    if(!u||u.hp<=0){close('Your woodcutter was killed.');return;}
    if(!u.led){close('He had to go back: his hut is gone or he was called away.');return;}
    m.time+=dt;const e=m.eye,speed=ledSpeed(s);
    let f=held('up','ArrowUp')-held('down','ArrowDown'),r=held('right','ArrowRight')-held('left','ArrowLeft');
    for(const t of touches.values())if(t.stick){f+=clamp((t.y0-t.y)/46,-1,1);r+=clamp((t.x-t.x0)/46,-1,1);}
    const turn=held('rotL')-held('rotR');if(turn)m.yaw+=turn*dt*2.2;
    const n=Math.hypot(f,r);if(n>1){f/=n;r/=n;}
    const sin=Math.sin(m.yaw),cos=Math.cos(m.yaw),slow=view.busy?.45:1,wx=m.x,wy=m.y;
    if(n>.05)[m.x,m.y]=pace(s,m.x,m.y,(r*cos-f*sin)*speed*slow*dt,(-r*sin-f*cos)*speed*slow*dt,PLAYER);
    room();
    const went=Math.hypot(m.x-wx,m.y-wy)/Math.max(dt,1e-3)/speed;m.walk+=((n>.05?Math.min(1,went*1.2):0)-m.walk)*Math.min(1,dt*9);
    const before=m.stride;m.stride+=went*speed*dt*1.35;if(Math.floor(m.stride*2)!==Math.floor(before*2)&&m.walk>.3)app.audio.ui('step',.35);
    // the man in the battle follows; if something holds him, the player comes back to him
    m.sent+=dt;const moved=Math.hypot(m.x-u.led.x,m.y-u.led.y);
    if((moved>.02&&m.sent>.2)||m.sent>2){m.sent=0;strideTo(s,m.id,m.x,m.y,Math.atan2(-cos,-sin));}
    const apart=Math.hypot(m.x-u.x,m.y-u.y);m.lost=apart>1?m.lost+dt:0;if(m.lost>1.2||apart>3){m.x=u.x;m.y=u.y;m.lost=0;}
    const ground=R.footing(s,m.x,m.y);m.foot+=(ground-m.foot)*Math.min(1,dt*10);
    m.jolt=Math.max(0,m.jolt-dt*5);const jolt=reduced.matches?0:Math.sin(m.jolt*9)*m.jolt*.009;
    e.x=m.x;e.y=m.y;e.yaw=m.yaw;e.pitch=m.pitch+jolt;e.h=EYE+m.foot+(reduced.matches?0:Math.abs(Math.sin(m.stride*TAU))*.010*m.walk);
    harvest();aim();
    const t=m.target;
    if((m.held||keys.has(' ')||[...touches.values()].some(q=>q.chop))&&!view.busy)view.strike(swingTime(s));
    R.aimEye();
    if(view.frame(dt,{where:t?.where||null,walk:m.walk,stride:m.stride,time:m.time,onDown:()=>{app.audio.ui('thud',.9);m.jolt=1.4;}})){m.blow=t;blow();harvest();}
    const left=t&&palmAt(t.i)?s.map.trees[t.i]:0,live=left>0&&m.target===t?t:null;
    view.showCut(live?.p,live?.cut.dir,live?clamp(1-left/24,0,1):0);view.showMark(live?.p,live?.cut.dir,m.mark,live?.size,live?.on,lucky(s));if(lucky(s)&&!m.lucky)say(`Lucky mark! Hit it in ${LUCK.seconds} seconds for ${LUCK.times} times the wood`,2.6);m.lucky=lucky(s);
    cross.classList.toggle('on',!!live?.on);
    m.beat+=dt;if(m.beat>.12){m.beat=0;note(live);}
    paint();
  }
  function note(live){
    const m=man;let text='';for(const i of view.stumps.keys())if(palmAt(i))view.clearStump(i); // grown again
    if(!m.way--){m.way=4;m.near=nearest(m.x,m.y);}
    const free=!touch()&&document.pointerLockElement!==canvas;
    if(m.until>m.time)text=m.said;
    else if(live)text=m.cut>0?'':(touch()?'Tap the right side to swing. Look at the golden ring for a clean cut.':'Hold the mouse button to chop. Aim at the golden ring for a clean cut.');
    else if(!m.near)text='No palm is left near here.';
    else text=touch()?'Slide on the left to walk to a palm':`Walk to a palm with ${['up','left','down','right'].map(keyName).join(' ')}`;
    prompt.textContent=text;
    const away=!live&&m.near&&m.near.d>CRAFT.reach;bearing.hidden=!away;
    if(away){const a=wrap(m.yaw-Math.atan2(-(m.near.x-m.x),-(m.near.y-m.y)));bearing.style.transform=`rotate(${a}rad)`;bearing.classList.toggle('ahead',Math.abs(a)<.35);}
    hud.classList.toggle('loose',free);
  }

  // ---------- mouse, keys, touch ----------
  const touch=()=>!!app.input.touch;
  function lock(){if(touch())return;try{canvas.requestPointerLock()?.catch?.(()=>{});}catch(e){/* he turns by dragging then */}}
  function look(dx,dy,k=.0021){man.yaw=wrap(man.yaw-dx*k);man.pitch=clamp(man.pitch+dy*k,-.95,1.05);}
  let drag=null;const touches=new Map();
  canvas.addEventListener('pointerdown',e=>{
    if(!man)return;canvas.focus({preventScroll:true});
    if(e.pointerType==='touch'){try{canvas.setPointerCapture(e.pointerId);}catch(x){/* gone already */}touches.set(e.pointerId,{stick:e.clientX<innerWidth*.42,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,at:performance.now()});return;}
    if(e.button===0){man.held=true;if(document.pointerLockElement!==canvas)lock();}
    drag={x:e.clientX,y:e.clientY};
  });
  window.addEventListener('pointermove',e=>{
    if(!man)return;const t=touches.get(e.pointerId);
    if(t){if(!t.stick)look(e.clientX-t.x,e.clientY-t.y,.005);t.x=e.clientX;t.y=e.clientY;return;}
    if(document.pointerLockElement===canvas)look(clamp(e.movementX,-180,180),clamp(e.movementY,-180,180));
    else if(drag){look(e.clientX-drag.x,e.clientY-drag.y,.004);drag={x:e.clientX,y:e.clientY};}
  });
  const lift=e=>{
    const t=touches.get(e.pointerId);touches.delete(e.pointerId);
    if(man&&t&&!t.stick&&performance.now()-t.at<260&&Math.hypot(t.x-t.x0,t.y-t.y0)<14&&!view.busy)view.strike(swingTime(S()));
    if(!t){drag=null;if(man)man.held=false;}
  };
  window.addEventListener('pointerup',lift);window.addEventListener('pointercancel',lift);
  document.addEventListener('pointerlockchange',()=>{if(man&&document.pointerLockElement!==canvas)man.held=false;});
  window.addEventListener('blur',()=>{keys.clear();touches.clear();drag=null;if(man)man.held=false;});
  window.addEventListener('keydown',e=>{
    if(!man||e.ctrlKey||e.metaKey||e.altKey)return;
    const k=norm(e);if(k==='Tab'||(k==='Enter'&&e.target.tagName==='BUTTON'))return;
    e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
    const n=/^(Digit|Numpad)([1-9])$/.exec(e.code)?.[2]||(/^[1-9]$/.test(k)?k:0);
    if(k==='Escape'||k==='Backspace')close();
    else if(n){if(NAMES[n-1])buy(NAMES[n-1]);else if(WAYS[n-1-NAMES.length])choose(WAYS[n-1-NAMES.length]);}
    else if(isKey(k,'full'))app.toggleFullscreen();
    else keys.add(k);
  },true);
  window.addEventListener('keyup',e=>keys.delete(norm(e)));
  $('cutterBack').onclick=()=>close();
  $('cutterBench').querySelector('header').onclick=()=>$('cutterBench').classList.toggle('open'); // folded on small screens, where it would lie over the walking thumb
  return {open,close,frame,refusal,get active(){return !!man;},get cam(){return man?.cam;},get man(){return man;},get view(){return view;}};
}
