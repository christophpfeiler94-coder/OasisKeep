import { BUILDINGS, PLAYER, GARRISON } from './defs.js';
import { RALLY_BUILDINGS } from './military.js';
import { canDemolish, isSoldier } from './ui-logic.js';
import { cameraGesture, touchSurface } from './gestures.js';

// Only this strip knows about touch-specific modes. Actual build costs,
// target checks, local orders, co-op and replays use the same commands as
// the desktop controls.
const glyphs={
  select:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M9 9h6v6H9z',
  army:'M6 4v3M3 7l3-3 3 3M6 7v11m6-11V3m-3 3 3-3 3 3m-3 2v13m6-17v3m-3 0 3-3 3 3m-3 0v11M3 14h18',
  line:'M3 8h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4zM3 17h18m-18-2v4m18-4v4',
  queue:'M8 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M8 6h9a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h10m-3-3 3 3-3 3',
  clear:'M5 5l14 14m0-14L5 19',
  rotate:'M20 6v6h-6m6 0a8 8 0 1 0-3 6',
  place:'M3 12l6 6L21 5',
  remove:'M4 7h16M9 4h6m-9 3 1 14h10l1-14m-8 4v6m4-6v6',
  follow:'M5 12a7 7 0 1 1 14 0 7 7 0 1 1-14 0zM12 2v6m0 8v6M2 12h6m8 0h6',
  heel:'M8 4a2 2 0 1 0 .1 0zM5 11h6v5H5zm1 5v4m4-4v4M14 13h7m-3-3 3 3-3 3',
  flag:'M5 21V4q4-3 8 0t7 0v9q-4 3-7 0t-8 0',
  dig:'M20 4l-9 9m-3-2 5 5q-2 5-9 4-1-7 4-9',
  bore:'M2 9h4m12 0h4M6 9q0 9 6 9t6-9m-9 1 3-6 3 6',
  signal:'M12 20l5-8a6 6 0 1 0-10 0zM10 9a2 2 0 1 0 4 0 2 2 0 1 0-4 0z',
  hide:'M5 9l7 7 7-7',show:'M5 15l7-7 7 7'
};
const prompt={
  box:'Drag a box around soldiers or tap to add one.',
  line:'Drag to set the front rank.',
  rally:'Tap a rally point.',
  aim:'Tap a target for the trebuchet.',
  gather:'Tap where allies should gather.',
  attack:'Tap an attack target for your allies.',
  defend:'Tap a position for your allies to defend.'
};
const signals=['gather','attack','defend'];
export function touchOrders(app,canvas,controls){
  const hud=document.getElementById('hud');
  const bar=document.createElement('div');
  bar.id='touchBar';bar.className='hidden';bar.setAttribute('role','group');
  bar.setAttribute('aria-label','Touch controls');hud.append(bar);
  let on=false,hidden=false,key='',tool='',demo=null,queuedSelection=null;
  const queueing=()=>on&&queuedSelection===app.sel.units;
  const R=app.R,owned=()=>controls.soldiers().length>0;
  const focused=()=>app.state.buildings.get(app.sel.building);

  function choose(action){
    tool=action;
    app.ui.setHint(prompt[tool]||'',false);
    redraw();
  }
  function respond(action){
    if(app.overlayOpen()||app.replay?.active)return;
    const mode=app.mode.kind;
    if(action==='hide'||action==='show'){
      hidden=action==='hide';hud.classList.toggle('folded',hidden);
    }else if(action==='cancel'){
      if(mode==='select')choose('');
      else app.setMode({kind:'select'});
    }else if(action==='army'){
      const ids=[...app.state.units.values()].filter(isSoldier).map(u=>u.id);
      if(ids.length)app.select(ids,0);
      else app.ui.toast('You have no soldiers yet.','info');
    }else if(action==='clear')app.select(null,0);
    else if(action==='queue')queuedSelection=queueing()?null:app.sel.units;
    else if(action==='follow')controls.aimFollow();
    else if(action==='bore')controls.aimBore();
    else if(action==='dig')controls.aimDig();
    else if(action==='camera'){controls.follow();if(mode==='follow')app.setMode({kind:'select'});}
    else if(action==='rotate'&&mode==='build')controls.rotate();
    else if(action==='place'&&mode==='build')controls.place();
    else if(action==='remove'&&mode==='demolish'){
      // Revalidate the exact ID even if the view moved or the building fell.
      if(demo&&app.state.buildings.get(demo.id)===demo)controls.remove(demo);
      if(!demo||!app.state.buildings.has(demo.id))previewRemoval(null);
    }else if(action==='signals')choose('signals');
    else if(prompt[action])choose(tool===action?'':action);
    redraw();
  }
  function previewRemoval(b){
    demo=b&&canDemolish(b)?b:null;
    R.setHoverStore(0);
    if(demo){
      const what=demo.type==='canal'&&demo.bridge?'bridge':BUILDINGS[demo.type].label;
      R.marker(demo.x+demo.w/2,demo.y+demo.h/2,1);
      app.ui.setHint('Remove '+what+'?',true);
    }else app.ui.setHint(b?'You cannot remove that building.':'Tap a building to inspect it first.',!!b);
  }
  function redraw(){
    if(!on)return;
    const s=app.state,mode=app.mode.kind;
    const command=app.sel.units.size&&owned(),building=focused(),worms=!!command&&controls.soldiers().some(id=>s.units.get(id)?.kind==='sandworm'),spades=!!command&&!!s.marble&&controls.soldiers().some(id=>s.units.get(id)?.kind==='prospector');
    if(!command||!queueing())queuedSelection=null;
    const selected=!!(app.sel.units.size||building),coop=!!app.net.battle?.coop;
    const canRally=!app.sel.group&&building?.owner===PLAYER&&RALLY_BUILDINGS[building.type];
    const canAim=!app.sel.group&&building?.owner===PLAYER&&building.treb;
    if((tool==='line'&&!command)||(tool==='rally'&&!canRally)||(tool==='aim'&&!canAim)){
      tool='';app.ui.setHint('',false);
    }
    if(demo&&s.buildings.get(demo.id)!==demo)previewRemoval(null);
    const plan=controls.plan(),count=plan?.drag?plan.count:+!!plan?.ok;
    const id=[mode,app.mode.type,command,worms,spades,selected,!!canRally,!!canAim,coop,tool,hidden,queueing(),controls.following(),count,!!demo,
      app.replay?.active,app.ui.atlas.expanded].join('|');
    if(key===id)return;
    key=id;
    bar.classList.toggle('hidden',!!app.replay?.active||app.ui.atlas.expanded);
    const buttons=[];
    function button(action,label,icon=action,pressed=null,disabled=false){
      const b=document.createElement('button');
      b.type='button';b.dataset.action=action;
      if(pressed!==null)b.setAttribute('aria-pressed',String(pressed));
      b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[icon]}"/></svg>`;
      b.append(document.createTextNode(label));b.disabled=disabled;
      b.onclick=()=>respond(action);
      buttons.push(b);
    }
    const cancel=(label='Cancel')=>button('cancel',label,'clear');
    if(mode==='build'){
      button('place',count>1?'Place ×'+count:'Place','place',null,!count);
      if(!BUILDINGS[app.mode.type].drag&&plan?.autoRot===undefined)button('rotate','Rotate');
      cancel('Done');
    }else if(mode==='demolish'){
      button('remove','Remove','remove',null,!demo);
      cancel('Done');
    }else if(mode==='amove')cancel('Cancel attack');
    else if(mode==='bore'||mode==='dig')cancel();
    else if(mode==='follow'){button('camera','Camera','follow',controls.following());cancel();}
    else if(tool==='signals'){
      for(const type of signals)button(type,type[0].toUpperCase()+type.slice(1),'signal');
      cancel();
    }else if(tool)cancel();
    else{
      button('box','Select','select');
      if(command){
        button('line','Line');
        button('queue','Queue','queue',queueing());
        button('follow','Follow','heel');
        if(worms)button('bore','Tunnel');
        if(spades)button('dig','Dig');
        if(controls.following())button('camera','Camera','follow',true);
      }else if(!selected)button('army','Army');
      if(canAim)button('aim','Aim','follow');
      else if(canRally)button('rally','Rally','flag');
      if(coop)button('signals','Ping','signal');
      if(selected)button('clear','Clear');
      button(hidden?'show':'hide',hidden?'Show':'Hide');
    }
    bar.replaceChildren(...buttons);
  }
  function enable(value){
    if(on===value)return;
    on=value;key='';hidden=false;queuedSelection=null;
    hud.classList.remove('folded');
    document.documentElement.classList.toggle('touch-play',on);
    if(!on){bar.classList.add('hidden');reset();}
    else redraw();
  }
  function reset(){
    tool='';demo=null;key='';
    input.cancel();
    controls.cancel();
    if(on)redraw();
  }
  function pan(a,b){
    controls.stop();
    cameraGesture(R.cam,canvas.getBoundingClientRect(),a,b);
  }
  function tap(mode,p,held){
    if(mode==='watch'||!enabled())return;
    const e={clientX:p.x,clientY:p.y,shiftKey:false};
    const s=app.state;
    if(mode==='build')controls.site(p,p);
    else if(mode==='demolish')previewRemoval(R.pickBuilding(s,p.x,p.y));
    else if(mode==='amove')controls.attack(p.x,p.y);
    else if(mode==='follow')controls.followAt(p.x,p.y);
    else if(mode==='bore')controls.boreAt(p.x,p.y);
    else if(mode==='dig')controls.digAt(p.x,p.y);
    else if(mode==='aim'||mode==='rally'){
      controls.order(e);choose('');
    }else if(signals.includes(mode)){
      const g=R.pickGround(p.x,p.y);
      if(g&&app.net.battle?.coop)app.net.signal(g.x,g.y,mode);
      choose('');
    }else if(mode==='box'||held){
      e.shiftKey=true;controls.select(e);choose('');
    }else if(mode==='line')app.ui.setHint(prompt.line,false);
    else if(mode==='signals')choose('');
    else{
      const unit=R.pickUnit(s,p.x,p.y);
      const b=!unit&&R.pickBuilding(s,p.x,p.y);
      const friendly=unit&&s.team[unit.owner]===s.team[PLAYER];
      const board=unit?.owner===PLAYER&&unit.kind==='warelephant'&&!app.sel.units.has(unit.id)
        &&[...app.sel.units].some(id=>s.units.get(id)?.kind==='archer');
      const door=b?.owner===PLAYER&&(GARRISON[b.type]||b.type==='wall'||BUILDINGS[b.type]?.passable);
      const order=unit?(!friendly||board):(!b||s.team[b.owner]!==s.team[PLAYER]||door);
      if(owned()&&order)controls.order(e);
      else controls.select(e);
    }
    redraw();
  }
  const enabled=()=>!app.photo?.active&&!app.ui.atlas.expanded&&(!app.overlayOpen()||app.replay?.active&&!app.screen);
  const input=touchSurface(canvas,enabled,{
    begin(p){
      enable(true);canvas.focus({preventScroll:true});app.ui.hideTip();controls.begin();
      if(app.replay?.active)return 'watch';
      const mode=app.mode.kind;
      if(mode==='build')controls.site(p,p);
      return mode==='select'?tool||mode:mode;
    },
    cancel(){controls.cancel();redraw();},
    transform:pan,
    dragMode(mode,held){
      if(mode==='build'||mode==='line'||mode==='box')return mode;
      if(held&&mode==='select')return owned()?'line':'box';
      return 'pan';
    },
    drag(action,a,b,first){
      if(action==='pan')pan(a,b);
      else if(action==='build')controls.site(first,b);
      else if(action==='line')controls.line(first,b);
      else if(action==='box')controls.box(first,b);
      redraw();
    },
    finish(action,last,first){
      if(action==='line'){controls.commitLine();choose('');}
      if(action==='box'){controls.commitBox(first,last);choose('');}
      redraw();
    },tap
  });
  // The next native click after a fast drag can be discarded. Suppress
  // compatibility mouse events at the source. Otherwise a late click can
  // land on the action that replaces this one in the strip.
  let press=null;
  bar.addEventListener('touchstart',e=>{
    const b=e.target.closest('button');
    press=b&&e.touches.length===1&&!input.active?{b,start:e.touches[0]}:null;
  },{passive:true});
  bar.addEventListener('touchcancel',()=>{press=null;});
  bar.addEventListener('touchend',e=>{
    if(e.cancelable)e.preventDefault();
    const last=press;press=null;
    if(!last||e.touches.length||input.active||!last.b.isConnected)return;
    const t=e.changedTouches[0],start=last.start;
    if(t.identifier!==start.identifier||Math.hypot(t.clientX-start.clientX,t.clientY-start.clientY)>9)return;
    if(last.b.contains(document.elementFromPoint(t.clientX,t.clientY)))last.b.click();
  },{passive:false});
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&on)enable(false);});
  enable(matchMedia('(pointer: coarse)').matches);
  return {redraw,reset,get active(){return on;},get queueing(){return queueing();}};
}
