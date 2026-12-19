import { orbitEye, moveEye, turnEye } from './flight.js';
import { norm, keyName, isKey } from './keys.js';
import { lensPanel } from './ui-lens.js';
import { touchSurface } from './gestures.js';

const $=id=>document.getElementById(id);
export function photoMode(app,canvas) {
  const R=app.R, tools=$('photoTools'), picture=$('photoSize'), save=$('photoSave');
  const lens=$('photoFov'), info=$('photoInfo'), light=$('photoLight'), keys=new Set();
  const controls=lensPanel();
  let original=null,eye=null,drag=null,busy=false;
  function fit() {
    document.body.classList.toggle('photoWide',!!eye && picture.value!=='screen');
    R.resize();
  }
  function open() {
    if(app.overlayOpen() || !app.started)return;
    original={cam:{...R.cam},expanded:app.ui.atlas.expanded};
    app.input.release(); app.ui.hideTip();
    app.ui.atlas.toggle(false); R.setOverlay(null);
    eye=orbitEye(original.cam);
    keys.clear(); drag=null;
    document.body.classList.add('photographing');
    tools.classList.remove('hidden');
    lens.value=eye.fov; light.value='';controls.open(eye);
    $('photoPlay').textContent=app.net.playing?'Live online':'Paused';
    const movement=['up','left','down','right'].map(keyName).join('');
    info.textContent=app.input.touch?'Drag to turn · Pinch to fly · Slide two fingers to pan · Double tap to toggle controls'
      :movement+' or arrows to move · R / C to rise or descend · Drag to turn · Wheel to fly · H to hide · Esc to leave';
    fit();R.setEye(eye);canvas.focus();
  }
  function close(){
    if(!eye)return;
    photoTouch.cancel();lastTap=null;eye=null;drag=null;keys.clear();
    document.body.classList.remove('photographing','photoWide');
    tools.classList.add('hidden');controls.guides();
    Object.assign(R.cam,original.cam); R.lightOverride(null); R.setEye(null);
    app.ui.atlas.toggle(original.expanded);app.ui.atlas.draw(true);
    app.input.release(); canvas.focus();
  }
  function toggle() {
    if(!eye)return;
    tools.classList.toggle('hidden');controls.guides();canvas.focus();
  }
  async function take() {
    if(!eye || busy)return;
    const session=eye;
    busy=true;save.disabled=true;save.textContent='Saving…';
    info.textContent='Preparing textures and rendering the picture…';
    try {
      const blob=await R.capture(picture.value);
      if(eye!==session)return;
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download='OasisKeep-'+new Date().toISOString().replaceAll(':','-')+'.png';
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      info.textContent='PNG ready · '+(blob.size/1048576).toFixed(1)+' MB · H to hide controls · Esc to leave';
    }catch(error) {
      if(eye===session && error.name!=='AbortError') {
        console.warn('Photo capture',error);
        info.textContent='The browser could not save this size. Try a smaller picture.';
      }
    }finally{
      busy=false;save.disabled=false;save.textContent='Save PNG';
    }
  }
  $('photoBtn').onclick=open; $('closePhoto').onclick=close;
  save.onclick=take; $('photoHide').onclick=toggle;
  light.onchange=()=>{R.lightOverride(light.value);canvas.focus();};
  lens.oninput=()=>{if(eye)eye.fov=Number(lens.value);controls.show();};
  picture.onchange=()=>{fit();canvas.focus();};
  let lastTap=null;
  function turn(dx,dy){
    const k=eye.fov*Math.PI/(180*canvas.clientHeight);
    turnEye(eye,-dx*k,dy*k);
  }
  const photoTouch=touchSurface(canvas,()=>eye&&!busy,{
    begin(){canvas.focus({preventScroll:true});return 'look';},
    dragMode(){return 'look';},
    drag(mode,a,b){turn(b.x-a.x,b.y-a.y);},
    transform(a,b){
      const scale=Math.max(.4,eye.h)*.0015;
      const dolly=a.distance>14&&b.distance>14?Math.log(b.distance/a.distance)*Math.max(.5,eye.h):0;
      moveEye(eye,(a.x-b.x)*scale,0,(b.y-a.y)*scale,dolly);
    },
    tap(mode,p){
      if(lastTap&&p.time-lastTap.time<370&&Math.hypot(p.x-lastTap.x,p.y-lastTap.y)<36){
        toggle();lastTap=null;
      }else lastTap=p;
    },
    cancel(){lastTap=null;},finish(){lastTap=null;}
  });
  canvas.addEventListener('pointerdown',e=>{
    if(!eye || busy || e.pointerType==='touch')return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan:e.button!==0};
    canvas.focus();
  });
  canvas.addEventListener('pointermove',e=>{
    if(!eye || drag?.id!==e.pointerId || busy)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
    if(drag.pan) {
      const scale=Math.max(.4,eye.h)*.0015;
      moveEye(eye,-dx*scale,0,dy*scale);
    }else turn(dx,dy);
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  canvas.addEventListener('dblclick',e=>{if(!e.sourceCapabilities?.firesTouchEvents)toggle();});
  canvas.addEventListener('wheel',e=>{
    if(!eye)return;
    e.preventDefault();
    if(!busy)moveEye(eye,0,0,0,-Math.sign(e.deltaY)*Math.max(.15,eye.h*.12));
  },{passive:false});
  window.addEventListener('blur',()=>{keys.clear();drag=null;});
  window.addEventListener('keydown',e=>{
    if(!eye || e.ctrlKey || e.metaKey || e.altKey)return;
    const k=norm(e);
    if(k==='Escape' || isKey(k,'photo')) {
      e.stopImmediatePropagation();e.preventDefault();
      if(!e.repeat)close();
      return;
    }
    if(/^(INPUT|SELECT|BUTTON)$/.test(e.target.tagName) && (k.startsWith('Arrow') || k==='Enter' || k===' '))return;
    if(k==='Tab')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    if(k==='h')toggle();
    else if(k==='Enter')take();
    else if(isKey(k,'full'))app.toggleFullscreen();
    else keys.add(k);
  },true);
  window.addEventListener('keyup',e=>keys.delete(norm(e)));
  function frame(dt) {
    if(!eye || busy || !keys.size)return;
    const held=(action,alt)=>+(keys.has(alt)||[...keys].some(k=>isKey(k,action)));
    const step=Math.max(1.25,eye.h*.73)*dt*(keys.has('Shift')?3:1);
    const lr=held('right','ArrowRight')-held('left','ArrowLeft');
    const ud=held('up','ArrowUp')-held('down','ArrowDown');
    const h=Number(keys.has('r')||keys.has('PageUp'))-Number(keys.has('c')||keys.has('PageDown'));
    const scale=step/Math.max(1,Math.hypot(lr,ud,h));
    moveEye(eye,lr*scale,ud*scale,h*scale);
    turnEye(eye,dt*(held('rotL')-held('rotR')),0);
  }
  return {open,close,frame,get active(){return !!eye;},get eye(){return eye;}};
}
