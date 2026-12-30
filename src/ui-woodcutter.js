// In the woodcutter's boots: from the woodcutter's panel the player steps down into his man, walks to the palms, fells them by hand
// and grows with every palm: cards for new levels and from treasure palms (ui-woodcards.js), which all his woodcutters gain from too. The rules are woodcraft.js, the arms,
// the axe and the palm in front of him woodcutter-view.js. The battle goes on meanwhile.
import { MAP_W, PLAYER, TERRAIN } from './defs.js';
import { findPath, isWalkable, trunkAt } from './core.js';
import { blowOf, carryMost, crewLoad, crewPace, growGain, heapNear, ladenPace, storeNear, walkGain, CRAFT, craftLevel, craftOf, ledSpeed, lucky, LUCK, markSize, mastered, MASTERY, pace, readyCutter, streakBonus, swingTime, taskOf, TASKS } from './woodcraft.js';
import { HELP } from './woodcrew.js';
import { pic } from './wood-icons.js';
import { AXES, FINDS, TECHNIQUES, TOOLS, charged, has, rushing, spare } from './woodtools.js';
import { AXE_NAMES, axeStep, cardText, needFor, POWERS } from './woodluck.js';
import { woodCards } from './ui-woodcards.js';
import { LIGHT } from './woodcutter-fx.js';
import { hewPalm, honeSkill, liftWood, leadCutter, stepThrough, strideTo } from './orders.js';
import { isKey, keyName, keyOf, norm } from './keys.js';
import { strides } from './house-walk.js';

const TAU=Math.PI*2,EYE=.535,NAMES=Object.keys(POWERS);
const $=id=>document.getElementById(id),wrap=a=>{a=(a+Math.PI)%TAU;return a<0?a+Math.PI:a-Math.PI;},clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const percent=v=>Math.round(v*100)+'%';

const listed=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||'';
/** What all woodcutters of the house have by now, in words. '' while they have learned nothing. */
export function crewGains(state){
  const c=craftOf(state);if(!c)return '';const out=[],faster=crewPace(state,PLAYER)-1,load=crewLoad(state,PLAYER),walk=walkGain(state,PLAYER),grow=growGain(state,PLAYER);
  if(faster>.001)out.push(`fell ${percent(faster)} faster`);
  if(load)out.push(`carry ${load} more wood a trip`);
  if(walk)out.push(`walk ${percent(walk)} faster`);
  if(has(c,'frame'))out.push('carry twice as much');
  if(grow)out.push(`see their palms grow back ${percent(grow)} sooner`);
  return listed(out);
}

export function woodcutterMode(app,canvas){
  const R=app.R,hud=$('cutter'),shop=$('cutterShop'),count=$('cutterWood'),goal=$('cutterGoal'),prompt=$('cutterPrompt'),floats=$('cutterFloats'),cross=$('cutterCross'),bearing=$('cutterWay'),chain=$('cutterRun'),task=$('cutterTask'),keys=new Set();
  let man=null,view=null,houses=null,busy=0;       // man: everything of this visit
  const S=()=>app.state,palmAt=i=>S().map.terrain[i]===TERRAIN.PALM&&S().map.trees[i]>0;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');

  // ---------- in and out ----------
  /** Why he cannot step into the man of this hut now, or '' if he can. */
  function refusal(b){
    if(app.replay?.active)return 'Not while watching a replay.';
    if(readyCutter(S(),b))return '';
    return b.worker?'He is still on his way or in danger.':'This hut has no worker yet.';
  }
  /** Puts his axe in his hands, and has the next one brought. */
  function takeAxe(c){
    const k=tierOf(c),arm=c.arm||'one',star=has(c,'star');view.setTier(k,arm,star);const mine=view.axe(k,arm,star);
    mine.then(()=>{if(arm!=='one')view.axe(k,'one',star);else if(k<5&&!star)view.axe(k+1);});return mine;
  }
  async function open(b){
    if(man||busy||app.overlayOpen()||app.replay?.active)return;
    const why=refusal(b);if(why){app.ui.toast(why);return;}
    const turn=++busy,state=S(),u=readyCutter(state,b),veil=$('cutterVeil');
    veil.classList.add('on');app.input.release();app.ui.hideTip();
    try{
      view=await R.cutter();houses||=await R.interiors().catch(e=>{console.warn('[Oasis Keep] rooms',e);return null;});houses?.prepare(); // without them the doors stay shut
      await new Promise(done=>setTimeout(done,reduced.matches?0:260));
      if(turn!==busy||S()!==state||state.over||app.overlayOpen())return;
      const r=leadCutter(state,u.id,true);if(!r.ok){app.ui.toast(r.reason||'He cannot follow you now.');return;}
      for(let i=0;i<40&&!state.units.get(u.id)?.led;i++)await new Promise(done=>setTimeout(done,50)); // online, the order comes back with the next turn
      if(turn!==busy||S()!==state||!state.units.get(u.id)?.led)return;
      const c=craftOf(state),near=nearest(u.x,u.y),yaw=near?Math.atan2(-(near.x-u.x),-(near.y-u.y)):-(u.dir||0)-Math.PI/2;
      man={id:u.id,state,x:u.x,y:u.y,yaw,pitch:.12,eye:{x:u.x,y:u.y,h:EYE,yaw,pitch:.12,fov:64,near:.035},cam:{...R.cam},map:app.ui.atlas.expanded,speed:app.speed,task:c.task||0,gains:crewGains(state),gold:c.gold||0,level:c.level||1,found:c.found?.wood||0,iron:c.found?.iron||0,until:0,
        cut:c.cut,home:c.home||0,own:c.own||0,spill:c.lost||0,help:c.help||0,wood:c.wood,shown:c.wood,held:false,walk:0,stride:0,sent:0,beat:0,target:null,palms:new Map(),cuts:new Map(),mark:null,time:0,foot:0,stoop:0,full:0,out:{x:u.x,y:u.y},house:null,rooms:new Set(),way:0,lost:0,jolt:0,hop:0,rise:0,wait4:0};
      if(!app.net.playing)app.setSpeed(1);
      app.setMode({kind:'select'});app.select(null,0,true);app.ui.atlas.toggle(false);R.setOverlay(null);R.hideUnit(u.id);R.setEye(man.eye);
      await Promise.race([takeAxe(c),new Promise(done=>setTimeout(done,2500))]);if(turn!==busy||S()!==state)return; // the plain axe, if his own takes longer
      view.open();
      document.body.classList.add('woodcutting');hud.classList.remove('hidden');paint(true);canvas.focus();lock();
      app.audio.ui('equip',.5);
    }catch(e){console.error('[Oasis Keep] woodcutter',e);app.ui.toast('The woodcutter\'s view could not be loaded. Try again.');}
    finally{if(turn===busy)busy=0;veil.classList.remove('on');}
  }
  /** why: said when it is not the player who ends it */
  function close(why=''){
    busy=0;if(!man)return;
    const m=man;man=null;keys.clear();touches.clear();deck.hide();
    if(document.pointerLockElement===canvas)document.exitPointerLock();
    view.close();R.hideUnit(0);R.keepPalm(m.state,null);R.ownStump(null);R.setEye(null);$('cutterVeil').style.opacity='';Object.assign(R.cam,m.cam);
    document.body.classList.remove('woodcutting');hud.classList.add('hidden');floats.replaceChildren();
    if(S()!==m.state)return;
    leadCutter(m.state,m.id,false);
    if(!app.net.playing)app.setSpeed(m.speed);
    app.ui.atlas.toggle(m.map);app.ui.atlas.draw(true);app.input.release();canvas.focus();
    if(m.state.over)return;
    const c=craftOf(m.state),new_=!!c&&crewGains(m.state)!==m.gains;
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
    const m=man,e=m.eye,s=S();if(m.load){m.target=null;return;}
    const look={x:-Math.sin(e.yaw)*Math.cos(e.pitch),y:-Math.sin(e.pitch),z:-Math.cos(e.yaw)*Math.cos(e.pitch)};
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
    const clean=t.on,luck=clean&&lucky(S()),art=blowOf(S(),t.i,clean).art,r=hewPalm(S(),m.id,t.i,clean);
    if(r&&r.ok===false&&r.reason){if(r.reason==='far')say('Step a little closer');return;}
    app.audio.ui('chop',clean?1:.75);if(clean)app.audio.ui('joint',.5);
    view.chips(t.where,-t.cut.dir+Math.PI/2,clean?3:2,clean);m.jolt=clean?1:.6;m.art=art;
    if(art){ // a technique: light, splinters and a sound of its own
      view.lights.burst(t.where,art,art==='star'?.4:.27,art==='wedge'?10:18);m.jolt=1.5;app.audio.ui(art==='wedge'?'timber':'tear',art==='wedge'?.55:.7);if(art==='star')app.audio.ui('chime',.6);
    }
    m.clean=clean;m.luck=luck;if(luck){app.audio.ui('chime',.8);m.until=0;}if(t.i===m.mark?.key)newMark(t.i);cross.classList.remove('hit','clean');void cross.offsetWidth;cross.classList.add(clean?'clean':'hit');
    if(r?.wood!==undefined&&r.kept<r.wood&&m.time>m.full){m.full=m.time+40;app.ui.toast('Your stockpile is full. The wood still counts for more help, but none of it is stored.','bad',5000);}
  }
  function harvest(){                                                      // seen in the state itself, so it is the same online
    const m=man,c=craftOf(S());if(!c)return;
    if((c.home||0)>m.home){ // some of it reached the stockpile: on his own shoulder, or with those who help him
      const n=c.home-m.home,own=(c.own||0)>m.own;m.home=c.home;m.own=c.own||0;float(`+${Math.round(n)}`,own?'Brought in':c.help>1?'Your camels':'Your crew',!own);app.audio.ui('thud',own?.7:.18);if(own)m.jolt=.5;
      if((c.lost||0)>m.spill){m.spill=c.lost;if(m.time>m.full){m.full=m.time+40;app.ui.toast('Your stockpile is full. The wood still counts for more help, but none of it is stored.','bad',5000);}}
    }
    if(c.cut>m.cut){float(`+${c.cut-m.cut}`,m.luck?'Lucky cut!':m.art?{wedge:'Wedge cut!',fell:'Felling cut!',star:'Star cut!'}[m.art]:m.clean?'Clean cut':'');m.cut=c.cut;m.clean=m.luck=false;m.art='';}
    if((c.found?.wood||0)>m.found){m.found=c.found.wood;say(`Heartwood! ${m.found} of ${FINDS.most} found`,4);app.audio.ui('chime',1);m.shine=true;view.present('heartwood');m.hold=m.time+2.6;} // the cards of a treasure palm wait until he has seen it
    if((c.found?.iron||0)>m.iron){m.iron=c.found.iron;say(`Star iron! ${m.iron} of ${FINDS.most} found in your mines`,4);app.audio.ui('chime',.8);view.present('star-iron');}
    if((c.level||1)>m.level){m.level=c.level;app.audio.ui('chime',1);say(`Level ${c.level}!`,1.6);}
    if((c.gold||0)!==m.gold){if(c.gold){say('A treasure palm glows nearby. Follow the arrow',3.5);app.audio.ui('chime',.7);}else if((c.wait?.includes('palm')||c.hand?.from==='palm')){m.shine=true;app.audio.ui('chime',1);}m.gold=c.gold||0;}
    while(m.task<(c.task||0)){
      const t=TASKS[m.task++];app.audio.ui('chime',1);
      say(m.task>=TASKS.length?'Master woodcutter! Choose what your crew masters: press N or M':`Goal reached: ${t.gift} experience`,2.6);
    }
    for(const [i,p] of m.palms)if(!palmAt(i)){
      const cut=m.cuts.get(i),away=cut?cut.dir+Math.PI+(Math.random()-.5)*.5:0;m.palms.delete(i);m.cuts.delete(i);
      if(!cut||Math.hypot(p.x-m.x,p.z-m.y)>4)continue;
      view.showCut(null);view.showMark(null);view.fell(p,away);R.ownStump(i);if(m.shine){m.shine=false;view.lights.burst(view.point(p.x+p.girth.x,p.y+p.high,p.z+p.girth.z),'find',.55,20);}if(rushing(S(),c))app.audio.ui('whoosh',.5);app.audio.ui('tear',.55);if(m.time>m.until)say('Timber!');m.target=null;
    }
  }
  function float(text,note,far=false){
    const f=document.createElement('span');f.className=far?'far':note?'good':'';f.innerHTML=`<b>${text}</b>${note?`<i>${note}</i>`:''}`;f.style.left=50+(Math.random()-.5)*7+'%';
    f.addEventListener('animationend',()=>f.remove());floats.append(f);while(floats.childElementCount>5)floats.firstChild.remove();
  }
  function say(text,s=1.6){const m=man;m.said=text;m.until=m.time+s;}

  // ---------- the bench: what he has become ----------
  const chips=NAMES.map(k=>{const d=POWERS[k],e=document.createElement('span');e.className='power';e.innerHTML=`${pic(d.icon)}<b></b><i></i>`;e.title=d.label;shop.append(e);return {k,d,e,n:e.querySelector('b'),bar:e.querySelector('i')};});
  const deck=woodCards({sound:(n,v)=>app.audio.ui(n,v),act(token,hand){
    const s=S(),c=craftOf(s),q=token.startsWith('card')?hand.cards[+token.slice(4)]:null,name=q&&cardText(c,q).label,r=honeSkill(s,token);if(!r.ok){say(r.reason);return false;}
    if(q){app.audio.ui('chime',.7);say(POWERS[q.k]&&!POWERS[q.k].crew?name:`${name}, for you and all your woodcutters`,2.4);}return true;
  }});
  // The cards come up when his blow is done and the palm is on its way down. The battle waits meanwhile, but for one with others online.
  function offer(dt){
    const m=man,h=craftOf(S())?.hand;
    if(deck.open){if(!h||h.id!==deck.id){deck.hide();if(h)deck.show(h,craftOf(S()));else{app.audio.ui('equip',.4);if(m.stopped){m.stopped=false;app.setSpeed(1);}m.busy=true;lock();}paint(true);}return;}
    if(!h){m.wait=0;return;}
    if(view.busy||m.time<m.hold)return;m.wait=(m.wait||0)+dt;if(m.wait<.12)return;
    m.wait=0;keys.clear();touches.clear();drag=null;m.held=false;if(document.pointerLockElement===canvas)document.exitPointerLock();
    if(!app.net.playing&&app.speed){m.stopped=true;app.setSpeed(0);}deck.show(h,craftOf(S()));
  }
  const ways=$('cutterWays'),WAYS=Object.keys(MASTERY);
  WAYS.forEach((k,n)=>{
    const d=MASTERY[k],b=document.createElement('button');b.type='button';b.className='skill can';b.innerHTML=`<kbd>${'NM'[n]}</kbd>${pic(d.icon)}<span class="tx"><b>${d.label}</b><i class="all">${d.all}</i></span>`;
    b.onclick=()=>{choose(k);canvas.focus({preventScroll:true});};ways.append(b);
  });
  function choose(k){if(!man||!mastered(S()))return;const r=honeSkill(S(),k);if(!r.ok){say(r.reason);return;}app.audio.ui('chime',1);say(`${MASTERY[k].label}: ${MASTERY[k].all.toLowerCase()}`,2.6);paint(true);}
  // help: first nobody, then a crew, then camels
  const help=document.createElement('button');help.type='button';help.className='skill';$('cutterHelp').append(help);help.onclick=()=>{enlist();canvas.focus({preventScroll:true});};
  help.innerHTML=`<kbd>1</kbd><span class="ic"></span><span class="tx"><b></b><i class="all"></i></span><span class="to"><span class="pips">${'<i></i>'.repeat(HELP.length)}</span><em></em></span><span class="fill"></span>`;
  function enlist(){
    if(!man)return;const r=honeSkill(S(),'help');if(!r.ok){say(r.reason);return;}
    app.audio.ui('chime',1);const h=HELP[craftOf(S()).help||0];if(h!==HELP[0])say(h===HELP[1]?'Your crew is on its way':'Your camels are on their way',2.6);paint(true);
  }
  function paintHelp(c){
    const at=c.help||0,h=HELP[at+1],show=h||HELP[at],open=!h||c.cut>=h.opens,can=!!h&&open&&c.wood>=h.cost,q=s=>help.querySelector(s);
    help.classList.toggle('can',can);help.classList.toggle('shut',!open);help.disabled=!h;q('.ic').innerHTML=pic(show.icon);q('b').textContent=show.label;q('.all').textContent=show.hand;
    q('em').textContent=!h?'With you':open?h.cost+' wood':`after ${h.opens} cut`;q('.fill').style.transform=`scaleX(${h?Math.min(1,c.wood/h.cost):1})`;[...help.querySelectorAll('.pips i')].forEach((p,i)=>p.classList.toggle('on',i<=at));
  }
  // the axes he has found: taken up and laid aside
  const ARMS=Object.keys(AXES),axes=ARMS.map((k,n)=>{
    const d=AXES[k],b=document.createElement('button');b.type='button';b.className='skill';b.title=d.hand;b.innerHTML=`<kbd>${n+2}</kbd><span class="tx"><b>${d.label}</b><i></i></span>`;
    b.onclick=()=>{wield(k);canvas.focus({preventScroll:true});};$('cutterAxes').append(b);return {k,b,line:b.querySelector('.tx i')};
  });
  function wield(k){if(!man)return;const r=honeSkill(S(),k);if(!r.ok){say(r.reason);return;}app.audio.ui('equip',.7);paint(true);}
  function paintAxes(c){for(const a of axes){const own=!!c.axes?.[a.k];a.b.hidden=!own;a.b.classList.toggle('held',c.arm===a.k);a.line.textContent=c.arm===a.k?'In your hands':'Take it up';}$('cutterAxes').hidden=!c.axes;}
  const finds=$('cutterFinds');
  function paintFinds(c){
    const f=c.found||{},made=Object.keys(TOOLS).filter(k=>has(c,k)),ready=spare(c,'wood')>0&&spare(c,'iron')>0;
    finds.innerHTML=`${pic("heartwood")} Heartwood <b>${f.wood||0}/${FINDS.most}</b> &nbsp; ${pic("iron")} Star iron <b>${f.iron||0}/${FINDS.most}</b><br>${made.map(k=>pic(TOOLS[k].icon)+' '+TOOLS[k].label).join(' &nbsp; ')}${made.length?'<br>':''}${ready?'<b>Your Blacksmith can forge a rare tool.</b>':made.length===Object.keys(TOOLS).length?'':'Three palms hide heartwood, iron mines strike star iron.'}`;
  }
  let painted='';const tierOf=c=>axeStep(c.lv.axe||0);
  function paint(force){
    const m=man,s=S(),c=craftOf(s);if(!m||!c)return;
    const key=[c.wood,c.cut,c.run,c.task,c.got,c.way,c.help,c.tech,c.arm,c.level,c.xp,c.dealt,Object.keys(c.axes||{}).length,c.found?.wood,c.found?.iron,Object.keys(c.tools||{}).length].join()+'/'+NAMES.map(k=>c.lv[k]||0).join();if(!force&&key===painted)return;painted=key;
    const need=needFor(c.level||1);count.textContent=c.level||1;goal.textContent=`${Math.floor(c.xp||0)} of ${need} experience`;$('cutterXp').style.transform=`scaleX(${Math.min(1,(c.xp||0)/need)})`;
    $('cutterStore').innerHTML=HELP[(c.help||0)+1]?`${pic("logs")} <b>${Math.floor(c.wood)}</b> wood brought in, for more help`:'';paintHelp(c);paintAxes(c);paintFinds(c);
    const row=c.run||0,more=streakBonus(row),t=taskOf(s);chain.hidden=row<2;chain.classList.toggle('charged',charged(c));chain.innerHTML=`<b>${row}</b> clean in a row${more?`<i>+${more} wood a blow</i>`:''}`;
    task.innerHTML=t?`<span>Goal ${(c.task||0)+1} of ${TASKS.length}<b>${t.text}</b></span><em>${t.got} / ${t.n}</em><i style="transform:scaleX(${t.got/t.n})"></i>`:c.way?`<span>Master woodcutter<b>${pic(MASTERY[c.way].icon)} ${MASTERY[c.way].label}</b></span>`:'<span>Master woodcutter<b>Choose one for your crew</b></span>';
    ways.hidden=!mastered(s)||!!c.way;
    for(const p of chips){const n=c.lv[p.k]||0;p.e.classList.toggle('on',n>0);p.n.textContent=n||'';p.bar.style.transform=`scaleX(${n/p.d.most})`;p.e.title=n?`${p.k==='axe'?AXE_NAMES[axeStep(n)]:p.d.label}: ${p.d.hand(n,1)}${p.d.all(n,0)?'. '+p.d.all(n,0):''}`:p.d.from==='palm'?`${p.d.label}: from treasure palms`:`${p.d.label}: from new levels`;}
    $('cutterTech').innerHTML=(c.tech||0)?TECHNIQUES.slice(0,c.tech).map(t=>pic(t.icon)+' '+t.label).join('   '):'';
    takeAxe(c);
  }

  // ---------- every frame ----------
  const CHOP='c',LEAP=1.3,PULL=4.2; // up a fifth of a tile and down again in six tenths of a second
  const held=(action,alt)=>+(keys.has(alt)||[...keys].some(k=>isKey(k,action)));
  function frame(dt){
    const m=man,s=S();if(!m)return;
    const u=s.units.get(m.id);m.load=u?.load||0;
    if(!u||u.hp<=0){close('Your woodcutter was killed.');return;}
    if(!u.led){close('He had to go back: his hut is gone or he was called away.');return;}
    m.time+=dt;const e=m.eye,speed=ledSpeed(s)*(m.load?ladenPace(s):1);
    if(deck.open){keys.clear();m.held=false;}
    let f=held('up','ArrowUp')-held('down','ArrowDown'),r=held('right','ArrowRight')-held('left','ArrowLeft');
    for(const t of touches.values())if(t.stick){f+=clamp((t.y0-t.y)/46,-1,1);r+=clamp((t.x-t.x0)/46,-1,1);}
    const turn=held('rotL')-held('rotR');if(turn)m.yaw+=turn*dt*2.2;
    const n=Math.hypot(f,r);if(n>1){f/=n;r/=n;}
    const sin=Math.sin(m.yaw),cos=Math.cos(m.yaw),slow=view.busy?.45:1,wx=m.x,wy=m.y;
    const sx=n>.05?(r*cos-f*sin)*speed*slow*dt:0,sy=n>.05?(-r*sin-f*cos)*speed*slow*dt:0,way=speed*dt,parts=strides(way*slow);let step=null,foot=m.foot;
    for(let i=0;i<parts;i++){ // however long the picture took, he goes in short steps: no wall is thin enough to step over
      step=houses?.walk(s,m.x,m.y,sx/parts,sy/parts,foot,m.hop,way/parts)||null; // over a yard and into a house, or null
      if(step){m.x=step.x;m.y=step.y;}else if(n>.05)[m.x,m.y]=pace(s,m.x,m.y,sx/parts,sy/parts,PLAYER);
      if(parts>1)foot+=((step?step.h:R.footing(s,m.x,m.y))-foot)*Math.min(1,dt/parts*10);
    }
    if(!step)room();
    const went=Math.hypot(m.x-wx,m.y-wy)/Math.max(dt,1e-3)/speed;m.walk+=((n>.05?Math.min(1,went*1.2):0)-m.walk)*Math.min(1,dt*9);
    const before=m.stride;m.stride+=went*speed*dt*1.35;if(Math.floor(m.stride*2)!==Math.floor(before*2)&&m.walk>.3)app.audio.ui('step',.35);
    // the man in the battle follows; if something holds him, the player comes back to him
    // on a plot he waits where the player left the open ground
    const at=m.out;if(!step&&m.house&&s.map.occ[Math.floor(m.y)*MAP_W+Math.floor(m.x)]){m.x=at.x;m.y=at.y;m.house=null;} // the house has caught fire: out with him
    if(!step){if(m.house&&Math.hypot(m.x-u.x,m.y-u.y)>.7){stepThrough(s,m.id,m.x,m.y);m.over=m.time+1.5;}at.x=m.x;at.y=m.y;}m.house=step?.b||null;
    follow(step,dt);
    m.sent+=dt;const moved=Math.hypot(at.x-u.led.x,at.y-u.led.y);
    if((moved>.02&&m.sent>.2)||m.sent>2&&!m.stopped){m.sent=0;strideTo(s,m.id,at.x,at.y,Math.atan2(-cos,-sin));}
    const apart=m.time<m.over?0:Math.hypot(at.x-u.x,at.y-u.y);m.lost=apart>1?m.lost+dt:0;if(m.lost>1.2||apart>3){m.x=at.x=u.x;m.y=at.y=u.y;m.lost=0;m.house=null;}
    const ground=step?step.h:R.footing(s,m.x,m.y);m.foot+=(ground-m.foot)*Math.min(1,dt*10);
    leap(dt,step);
    const low=Math.max(0,EYE+m.foot+.05-(step?.roof??Infinity));m.stoop+=(low-m.stoop)*Math.min(1,dt*(low>m.stoop?14:7)); // he ducks under a low lintel
    enter();
    m.jolt=Math.max(0,m.jolt-dt*5);const jolt=reduced.matches?0:Math.sin(m.jolt*9)*m.jolt*.009;
    e.x=m.x;e.y=m.y;e.yaw=m.yaw;e.pitch=m.pitch+jolt;e.h=EYE+m.foot+m.hop-m.stoop+(reduced.matches?0:Math.abs(Math.sin(m.stride*TAU))*.010*m.walk);
    harvest();aim();offer(dt);
    const t=m.target;
    const press=!deck.open&&m.held||!deck.open&&keys.has(CHOP)||[...touches.values()].some(q=>q.chop),heap=m.heap=!m.load&&craftOf(s)?.haul?heapNear(craftOf(s),m.x,m.y):null;
    if(!press)m.busy=false;                                               // one press, one deed: he does not go on chopping with the wood he has just put down
    if(press&&!m.busy&&!view.busy){if(m.load||heap&&!t){m.busy=true;take(!m.load);}else{const c=craftOf(s);view.strike(swingTime(s),t?.on&&charged(c)?LIGHT[has(c,'star')?'star':'wedge']:rushing(s,c)?LIGHT.rush:null);}}
    view.shoulder(R.bundle(),m.load/carryMost(s));
    R.aimEye();
    if(view.frame(dt,{where:t?.where||null,walk:m.walk,stride:m.stride,time:m.time,onDown:()=>{app.audio.ui('thud',.9);m.jolt=1.4;}})){m.blow=t;blow();harvest();}
    const left=t&&palmAt(t.i)?s.map.trees[t.i]:0,live=left>0&&m.target===t?t:null;
    view.showCut(live?.p,live?.cut.dir,live?clamp(1-left/24,0,1):0);view.showMark(live?.p,live?.cut.dir,m.mark,live?.size,live?.on,lucky(s));if(lucky(s)&&!m.lucky)say(`Lucky mark! Hit it in ${LUCK.seconds} seconds for ${LUCK.times+POWERS.touch.per*(craftOf(s)?.lv.touch||0)} times the wood`,2.6);m.lucky=lucky(s);
    cross.classList.toggle('on',!!live?.on);
    m.beat+=dt;if(m.beat>.12){m.beat=0;note(live);}
    paint();
  }
  /** The space bar: a leap as high as his knee, over a parapet's step or a low wall, never through a ceiling. */
  function leap(dt,step){
    const m=man,flat=!step||Math.abs(step.h-m.foot)<.06;
    if(!m.hop&&!m.rise){if(!keys.has(' ')||deck.open||step?.climb||!flat||m.stoop>.02)return;m.rise=LEAP;app.audio.ui('step',.5);}
    m.rise-=PULL*dt;m.hop+=m.rise*dt;const top=(step?.roof??Infinity)-EYE-m.foot-.05;if(m.hop>top){m.hop=Math.max(0,top);m.rise=Math.min(0,m.rise);}
    if(step?.climb||m.hop<=0){m.hop=m.rise=0;app.audio.ui('step',.6);m.jolt=Math.max(m.jolt,.5);}
  }
  // Up on a wall, a tower or a roof the man of the battle keeps pace with him down on the ground.
  function follow(step,dt){
    const m=man,s=S(),at=m.out;$('cutterVeil').style.opacity=step?.dark?step.dark:'';
    if((m.wait4-=dt)>0)return;m.wait4=.5;houses?.laddersAt(s,m.x,m.y);
    if(!step||m.time<m.over||Math.hypot(at.x-m.x,at.y-m.y)<2.5)return;
    let best=null,bd=1e9;const u=s.units.get(m.id),cx=Math.floor(m.x),cy=Math.floor(m.y);
    for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){const x=cx+i,y=cy+j,d=Math.hypot(x+.5-m.x,y+.5-m.y);if(d<bd&&d<5&&Math.hypot(x+.5-u.x,y+.5-u.y)<9&&!s.map.occ[y*MAP_W+x]&&isWalkable(s,x,y)&&Math.hypot(x+.5-at.x,y+.5-at.y)>1){const p=findPath(s,Math.floor(u.x),Math.floor(u.y),x,y);if(p&&p.length<24){best=[x+.5,y+.5];bd=d;}}}
    if(!best||bd>Math.hypot(at.x-m.x,at.y-m.y)-.8)return;
    if(stepThrough(s,m.id,...best)?.ok===false)return;[at.x,at.y]=best;m.over=m.time+1.5;
  }
  function enter(){ // the doors are heard, and the first time he sets foot in a room he is told where he is
    const m=man;if(houses?.doors()){app.audio.ui('pulley',.35);app.audio.ui('joint',.3);}
    const a=houses?.within;if(a&&!m.rooms.has(a.b.id)){m.rooms.add(a.b.id);const t=a.plan.name;say(t[0].toUpperCase()+t.slice(1),2.6);}
  }
  /** What the action key would do here: { text, act }, or null. */
  function deed(){
    const m=man,h=houses?.handy(S(),m.x,m.y,m.foot,m.yaw),key='Press '+keyName('act');
    if(h)return {text:h.on?`${key} to ${h.auto?'turn back':'climb on'}`:h.p.flat?`${key} to go through the turret`:h.way>0?`${key} to climb up the ladder`:`${key} to climb down the ladder`,act(){if(houses.ride(S(),m.x,m.y,m.foot,m.yaw)){m.hop=m.rise=0;app.audio.ui('step',.5);m.beat=1;}}};
    return m.load||m.heap?{act:()=>take(!m.load)}:null;
  }
  function take(on){
    const r=liftWood(S(),man.id,on);if(r?.ok===false){if(r.reason==='full')say('More than this he cannot carry');return;}
    app.audio.ui(on?'equip':'thud',.6);man.jolt=.6;
  }
  function note(live){
    const m=man;let text='';for(const i of view.stumps.keys())if(palmAt(i))view.clearStump(i); // grown again
    if(!m.way--){m.way=4;m.near=nearest(m.x,m.y);}
    const s=S(),c=craftOf(s),keen=craftLevel(s,PLAYER,'eye')>0;
    view.lights.glint(!keen?[]:(c.hide||[]).filter(i=>palmAt(i)).map(i=>{const [x,y]=trunkAt(i%MAP_W,i/MAP_W|0);return {x,y:R.footing(s,x,y)+.62,z:y,d:Math.hypot(x-m.x,y-m.y)};}).filter(p=>p.d<11).sort((a,b)=>a.d-b.d));
    const gold=c.gold&&palmAt(c.gold-1)?(([x,y])=>({x,y,i:c.gold-1,h:R.footing(s,x,y)}))(trunkAt((c.gold-1)%MAP_W,(c.gold-1)/MAP_W|0)):null;view.lights.beacon(gold&&{x:gold.x,y:gold.h,z:gold.y});
    const load=$('cutterLoad'),store=m.load?storeNear(s,m.x,m.y):null;load.hidden=!m.load;if(m.load)load.innerHTML=`${pic("logs")} <b>${Math.round(m.load)}</b> of ${carryMost(s)} on your shoulder`;
    const own=!!keyOf('act'),pick=touch()?'Tap':own?`Click or press ${keyName('act')}`:'Click',use=m.time<m.until||!own?null:deed()?.text;
    const free=!touch()&&document.pointerLockElement!==canvas;
    if(m.until>m.time)text=m.said;
    else if(use)text=use;
    else if(m.load)text=!store?'You have no stockpile to bring it to. Build one!':m.own>0?'To the stockpile':`Carry it to your stockpile. ${pick} to put it down`;
    else if(m.heap&&!live)text=`${pick} to take ${Math.min(Math.round(m.heap.n),carryMost(s))} wood on your shoulder`;
    else if(live)text=m.cut>0?'':(touch()?'Tap the right side to swing. Look at the golden ring for a clean cut.':'Hold the mouse button or C to chop. Aim at the golden ring for a clean cut.');
    else if(!m.near)text='No palm is left near here.';
    else text=touch()?'Slide on the left to walk to a palm':`Walk to a palm with ${['up','left','down','right'].map(keyName).join(' ')}`;
    prompt.textContent=text;
    // where to: with wood on his shoulder to the stockpile, else to what lies about as long as he works alone, else to a palm
    let to=!live&&m.near&&m.near.d>CRAFT.reach?m.near:null,shiny=false;if(gold&&!m.load&&live?.i!==gold.i&&Math.hypot(gold.x-m.x,gold.y-m.y)>CRAFT.reach){to=gold;shiny=true;}
    if(m.load)to=store&&{x:store.b.x+store.b.w/2,y:store.b.y+store.b.h/2};
    else if(!shiny&&!live&&!m.heap&&c?.haul&&!c.help){const h=heapNear(c,m.x,m.y,12);if(h){to=h;if(m.until<=m.time&&!use)prompt.textContent='Fetch the wood you felled';}}else if(m.heap&&!live&&!shiny)to=null;
    if(use)to=null;bearing.hidden=!to;bearing.classList.toggle('gold',shiny);if(shiny&&!live&&!m.heap&&!use&&m.until<=m.time)prompt.textContent='A treasure palm glows nearby';
    if(to){const a=wrap(m.yaw-Math.atan2(-(to.x-m.x),-(to.y-m.y)));bearing.style.transform=`rotate(${a}rad)`;bearing.classList.toggle('ahead',Math.abs(a)<.35);}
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
    if(man&&t&&!t.stick&&performance.now()-t.at<260&&Math.hypot(t.x-t.x0,t.y-t.y0)<14&&!view.busy){if(man.load||man.heap&&!man.target)take(!man.load);else view.strike(swingTime(S()));}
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
    else if(deck.open)deck.key(k,+n);
    else if(n){if(+n===1)enlist();else if(ARMS[n-2])wield(ARMS[n-2]);}
    else if((k==='n'||k==='m')&&!ways.hidden)choose(WAYS['nm'.indexOf(k)]);
    else if(isKey(k,'full'))app.toggleFullscreen();
    else if(isKey(k,'act')){if(!view.busy)deed()?.act();}
    else keys.add(k);
  },true);
  window.addEventListener('keyup',e=>keys.delete(norm(e)));
  $('cutterBack').onclick=()=>close();
  $('cutterBench').querySelector('header').onclick=()=>$('cutterBench').classList.toggle('open'); // folded on small screens, where it would lie over the walking thumb
  return {open,close,frame,refusal,deck,get active(){return !!man;},get cam(){return man?.cam;},get man(){return man;},get view(){return view;}};
}
