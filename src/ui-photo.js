import { orbitEye, moveEye, turnEye, PHOTO_SIZES } from './flight.js';
import { norm, keyName, isKey } from './keys.js';
import { lensPanel } from './ui-lens.js';
import { touchSurface } from './gestures.js';

const $=id=>document.getElementById(id);
export function photoMode(app,canvas) {
  const R=app.R, tools=$('photoTools'), picture=$('photoSize'), save=$('photoSave');
  const lens=$('photoFov'), info=$('photoInfo'), light=$('photoLight'), keys=new Set();
  const controls=lensPanel();
  const develop=$('photoDevelop'),grow=$('photoGrow');
  let original=null,eye=null,drag=null,busy=false,job=null;     // job: the photograph being made (render.js, develop)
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
    if(job)job.drop=true;
    put(null);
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
  function store(blob){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);
    link.download='OasisKeep-'+new Date().toISOString().replaceAll(':','-')+'.png';
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  // The finished photograph stays up until the player goes back to the camera.
  const print=$('photoPrint');
  function put(blob){
    if(print.src)URL.revokeObjectURL(print.src);
    print.hidden=!blob;
    if(blob)print.src=URL.createObjectURL(blob);else print.removeAttribute('src');
  }
  print.onclick=()=>{put(null);canvas.focus();};
  // Everything that would move the camera or change the light rests until the photograph is done.
  function lock(on){
    for(const el of tools.querySelectorAll('select,input,button'))if(el!==develop&&el!==$('photoHide')&&el!==$('closePhoto'))el.disabled=on;
    if(!on)controls.show();
  }
  const span=s=>s<90?Math.max(1,Math.round(s))+' s':Math.round(s/60)+' min';
  async function photograph() {
    if(job){if(!grow.value)job.drop=true;job.stop=true;develop.disabled=true;develop.textContent='Saving…';return;}
    if(!eye || busy)return;
    const session=eye,mine=job={},began=performance.now();let first=0,told=0;
    // The size of the screen would waste a picture that takes minutes: at least full HD, in the shape that is on the screen.
    const {width:w,height:h}=canvas,k=Math.max(1,1920/Math.max(w,h));
    const size=PHOTO_SIZES[picture.value]||[Math.round(w*k),Math.round(h*k)];
    put(null);busy=true;lock(true);develop.textContent='Stop';grow.hidden=false;grow.value=0;
    info.textContent='Getting every model and material ready…';
    try{
      const blob=await R.develop(app.state,size,mine,(done,of)=>{
        const now=performance.now();first||=now;grow.value=done/of;
        if(mine.stop||now-told<1000&&done>1)return;
        told=now;develop.textContent='Save now';
        info.textContent='Collecting light, '+Math.round(100*done/of)+' %'+(done>5?' · about '+span((now-first)/(done-1)*(of-done)/1000)+' left':'')+' · Save now keeps it as it is · Esc to give up';
      });
      if(!blob||eye!==session)return;
      store(blob);put(blob);
      info.textContent='Photograph saved · '+size.join(' × ')+' · '+(blob.size/1048576).toFixed(1)+' MB · took '+span((performance.now()-began)/1000)+' · Click the picture to go back to the camera';
    }catch(error){
      console.warn('Photograph',error);
      if(eye===session)info.textContent='This computer could not make the photograph. Try a smaller picture.';
    }finally{
      job=null;busy=false;grow.hidden=true;lock(false);develop.disabled=false;develop.textContent='Photograph';
    }
  }
  async function take() {
    if(!eye || busy)return;
    const session=eye;
    busy=true;save.disabled=true;save.textContent='Saving…';
    info.textContent='Preparing textures and rendering the picture…';
    try {
      const blob=await R.capture(picture.value);
      if(eye!==session)return;
      store(blob);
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
  save.onclick=take; develop.onclick=photograph; $('photoHide').onclick=toggle;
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
    if(!print.hidden&&k!=='h')put(null);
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
