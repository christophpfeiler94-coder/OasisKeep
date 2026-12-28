import { PLAYER, setPlayer } from './defs.js';
import { applyNames, missionById } from './campaign.js';
import { useRules } from './balance.js';
import { playback, recording, exportReplay, timecode } from './replay.js';
import { HZ, STEP, MAX_BYTES } from './journal.js';

const $=id=>document.getElementById(id);
export function replayControls(app,canvas,reset){
  const bar=$('replayBar'),slider=$('replayTime'),toggle=$('replayToggle'),rate=$('replayRate');
  const status=$('replayState'),file=$('svReplayFile'),R=app.R;
  let previous=null,viewer=null,acc=0,target=null,error='',last='';
  function availability(){
    const available=!!app.state.journal && !app.state.journal.stopped;
    $('pReplay').classList.toggle('hidden',!available);
    for(const id of ['pWatch','endWatch'])$(id).classList.toggle('hidden',!available||app.net.playing);
    $('endRecord').classList.toggle('hidden',!available);
  }
  function paint(){
    if(!viewer)return;
    const playing=app.speed>0;
    const stamp=timecode(viewer.at);
    const order=viewer.cursor+' of '+viewer.orderCount+' orders';
    const note=error||(target!==null?'Seeking to '+timecode(target):viewer.verified?'Finished · result verified':order);
    const key=[stamp,note,playing].join('|');
    if(key!==last){
      $('replayNow').textContent=stamp;
      slider.setAttribute('aria-valuetext',stamp);
      status.textContent=note;
      status.classList.toggle('error',!!error);
      toggle.textContent=viewer.verified?'Replay':playing?'Pause':'Play';
      toggle.disabled=!!error;
      $('replayNext').disabled=viewer.verified||!!error;
      last=key;
    }
    if(target===null)slider.value=viewer.at;
  }
  function open(input){
    if(viewer||app.net.playing)throw Error('Leave the room before watching a recording.');
    const saved={state:app.state,mission:app.mission,speed:app.speed,lastSpeed:app.lastSpeed,
      started:app.started,ended:app.ended,groups:app.groups,sel:app.sel,screen:app.screen,cam:{...R.cam},
      expanded:app.ui.atlas.expanded,seat:PLAYER};
    try{viewer=playback(input);}
    catch(e){applyNames(saved.mission?missionById(saved.mission.id):null);setPlayer(saved.seat);useRules(saved.state?.roster);throw e;}
    previous=saved;
    error=last='';target=null;acc=0;
    app.input.release();app.menu.hide();app.audio.reset();app.lord.reset();
    app.state=viewer.state;app.mission=app.state.mission?{id:app.state.mission.id}:null;
    app.started=true;app.ended=false;app.speed=viewer.verified?0:1;rate.value='1';
    document.body.classList.add('watching');bar.classList.remove('hidden');
    reset();
    $('replayKind').textContent=({campaign:'Campaign',online:'Multiplayer',skirmish:'Skirmish'})[viewer.mode]+' replay';
    $('replayLength').textContent=timecode(viewer.duration);
    slider.max=viewer.duration;
    paint();canvas.focus();
  }
  function close(){
    if(!previous)return;
    const saved=previous;
    previous=viewer=target=null;acc=0;last=error='';
    app.photo.close();app.input.release();app.audio.reset();app.lord.reset();
    document.body.classList.remove('watching');bar.classList.add('hidden');
    setPlayer(saved.seat);applyNames(saved.mission?missionById(saved.mission.id):null);useRules(saved.state?.roster); // the prices and soldiers of his own battle again
    for(const k of ['state','mission','speed','lastSpeed','started','ended'])app[k]=saved[k];
    reset();
    Object.assign(R.cam,saved.cam);app.groups=saved.groups;
    app.select(saved.sel.units,saved.sel.building,true);
    if(saved.expanded)app.ui.atlas.toggle(true);
    if(saved.ended && !saved.screen)$('end').classList.remove('hidden');
    else if(saved.screen==='pause')app.menu.show('pause');
    else if(saved.screen)app.menu.show(saved.started&&!saved.ended?'pause':'menu');
    else app.resume();
  }
  function play(yes){
    if(error||!viewer)return;
    if(yes&&viewer.verified)seek(0);
    app.speed=yes?Number(rate.value):0;
    paint();
  }
  function seek(tick){
    if(!viewer)return;
    error='';target=Math.max(0,Math.min(viewer.duration,Math.round(tick)));
    acc=0;paint();
  }
  function failed(e){
    error=e.message||'Unable to play this recording.';
    app.speed=0;target=null;acc=0;paint();
  }
  function advance(){
    if(!viewer||error)return false;
    try{
      const changed=viewer.advance();
      if(viewer.verified)app.speed=0;
      return changed;
    }catch(e){failed(e);return false;}
  }
  function frame(dt){
    if(!viewer||app.photo.active)return;
    const start=performance.now();
    if(target!==null){
      try{
        do{
          if(viewer.seek(target,12)){
            target=null;
            const cam={...R.cam};
            app.state=viewer.state;reset();Object.assign(R.cam,cam);
            if(viewer.verified)app.speed=0;
            break;
          }
        }while(performance.now()-start<13);
      }catch(e){failed(e);}
    }else if(app.speed>0&&!error){
      acc+=Math.min(.1,dt)*app.speed;
      while(acc>=STEP&&performance.now()-start<24){
        if(!advance()){acc=0;break;}
        acc-=STEP;
      }
      acc=Math.min(acc,.2);
    }
    paint();
  }
  function save(){
    try{
      const blob=exportReplay(app.state),url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;
      a.download='OasisKeep-'+(app.state.mission?.id||app.state.mapId||'battle')+'-'+Math.floor(app.state.time)+'s.okreplay';
      a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);
    }catch(e){report(e);}
  }
  function report(e){
    const text='Replay unavailable. '+e.message;
    if(app.screen==='saves')$('svNote').textContent=text;
    else if(app.ended)$('endSub').textContent=text;
    else $('pSub').textContent=text;
  }
  function watch(){
    try{open(recording(app.state));}catch(e){report(e);}
  }
  function keyboard(e,is,k){
    if(e.target===slider||e.target===rate||e.target?.closest?.('#replayBar button')){
      if(k==='Escape'){e.preventDefault();close();}
      return;
    }
    if(e.repeat)return;
    if(k==='Escape'){
      if(app.ui.atlas.expanded)app.ui.atlas.toggle(false);else close();
    }else if(is('pause')||k===' ')play(!app.speed);
    else if(is('photo'))app.photo.open();
    else if(is('map'))app.ui.atlas.toggle();
    else if(is('layer'))app.ui.atlas.cycle(e.shiftKey?-1:1);
    else if(k==='Home')seek(0);
    else if(k==='End')seek(viewer.duration);
    else return;
    e.preventDefault();
  }
  $('pWatch').onclick=$('endWatch').onclick=watch;
  $('pRecord').onclick=$('endRecord').onclick=save;
  $('svReplay').onclick=()=>file.click();
  file.onchange=async()=>{
    const f=file.files[0];file.value='';
    if(!f)return;
    try{
      if(f.size>MAX_BYTES)throw Error('Choose a recording smaller than 6 MiB.');
      const text=await f.text();
      if(app.screen==='saves')open(text);
    }catch(e){report(e);}
  };
  toggle.onclick=()=>{play(!app.speed);canvas.focus();};
  rate.onchange=()=>{if(app.speed)play(true);canvas.focus();};
  $('replayHome').onclick=()=>seek(0);
  $('replayBack').onclick=()=>seek(viewer.at-HZ*10);
  $('replayForward').onclick=()=>seek(viewer.at+HZ*10);
  $('replayNext').onclick=()=>{play(false);seek(viewer.nextOrder);};
  $('replayExit').onclick=close;
  $('replayPhoto').onclick=()=>app.photo.open();
  slider.oninput=()=>{const destination=+slider.value;play(false);seek(destination);};
  slider.onchange=()=>canvas.focus();
  return {availability,open,watch,close,seek,frame,advance,keyboard,
    get active(){return !!viewer;},get seeking(){return target!==null;},get reader(){return viewer;},
    get fraction(){return Math.min(STEP,acc);}};
}
