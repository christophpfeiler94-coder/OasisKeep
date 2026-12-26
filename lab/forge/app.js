import {createLab,wait} from './engine.js';
const $=id=>document.getElementById(id),stage=$('stage');
// viewpoints: the first one is also how the game's own picture was taken
export const VIEWS=[
  {eye:[5,1.75,9.2],look:[.25,1.95,-.35],fov:36,sun:{height:8,azimuth:300},focus:9.4},
  {eye:[1.6,1.6,3.3],look:[.3,1.2,-1.2],fov:36,focus:3.2},
  {eye:[-6.4,1.35,5.2],look:[-.2,1.5,-.4],fov:36,focus:6.6},
  {eye:[.2,1.5,1.6],look:[.55,1.1,-1.3],fov:42,focus:2.3}];
let lab,mode='photo',at=0,moved=performance.now(),busy=false,drag=null,ease=1;
const orbit=v=>{const d=v.eye.map((x,i)=>x-v.look[i]),r=Math.hypot(...d);return {target:[...v.look],dist:r,yaw:Math.atan2(d[0],d[2]),pitch:Math.asin(d[1]/r),fov:v.fov,eye:null};};
const touch=()=>{moved=performance.now();};
function go(i){at=i;const v=VIEWS[i];Object.assign(lab.cam,orbit(v));lab.focus=v.focus;touch();}
function size(){const r=stage.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2),cap=mode==='photo'?1920:1280,w=Math.round(Math.min(cap,r.width*d)*ease/16)*16;lab.resize(w,Math.round(w*9/16/8)*8);}
function setMode(m){mode=m;for(const k of ['photo','live','old'])$('m-'+k).setAttribute('aria-pressed',k===m);for(const k of ['old','cut','tl','tr'])$(k).hidden=m!=='old';if(m==='old'){go(0);Object.assign(lab.sun,VIEWS[0].sun);lab.light();sync();}size();touch();}
function sync(){for(const k of ['height','azimuth'])$(k).value=lab.sun[k];for(const k of ['heat','exposure','aperture'])$(k).value=lab[k];}
// a computer that can't keep up gets a smaller live picture, never a jerky one
let slow=0;function relax(rate){slow=rate<24?slow+1:0;if(slow>2&&ease>.55){ease*=.8;slow=0;size();}}
let frames=0,mark=performance.now();
async function loop(){
  for(;;){
    if(busy||document.hidden){await wait(100);continue;}
    const t=performance.now(),still=t-moved>450&&mode!=='live',full=still&&lab.spp>=lab.full;
    if(!still){lab.time=t/1000;lab.live();await lab.idle();}
    else if(!full){const whole=lab.photo();await lab.idle();lab.pace(performance.now()-t,whole);}
    frames++;const now=performance.now();if(now-mark>500){$('say').textContent=still?(full?'Photo finished':'Photo: '+lab.spp+' of '+lab.full+' light samples'):Math.round(frames*1000/(now-mark))+' pictures a second';if(!still&&lab.rounds>40)relax(frames*1000/(now-mark));frames=0;mark=now;}
    await new Promise(r=>requestAnimationFrame(r));
  }}
try{
  if(!navigator.gpu)throw Error('no-webgpu');
  lab=await createLab($('c'),(s,k)=>{$('what').textContent=s;$('far').value=k;});window.lab=lab;window.VIEWS=VIEWS;window.go=go;window.setMode=setMode;
  Object.assign(lab.sun,VIEWS[0].sun);lab.light();go(0);size();sync();$('wait').hidden=true;
  addEventListener('resize',()=>{size();touch();});
  for(const k of ['photo','live','old'])$('m-'+k).onclick=()=>setMode(k);
  $('look').onclick=()=>{if(mode==='old')setMode('photo');go((at+1)%VIEWS.length);sync();};
  for(const k of ['height','azimuth'])$(k).oninput=e=>{lab.sun[k]=+e.target.value;lab.light();touch();};
  for(const k of ['heat','exposure','aperture'])$(k).oninput=e=>{lab[k]=+e.target.value;if(k!=='exposure')touch();else if(lab.spp>=lab.full)lab.spp=lab.full-1;};
  for(const k of ['bounce','air','materials','wear','camera'])$(k).onchange=e=>{lab.on[k]=e.target.checked;touch();};
  stage.addEventListener('pointerdown',e=>{if(e.target.id==='cut'){drag={cut:1};}else if(mode==='old')return;else drag={x:e.clientX,y:e.clientY,pan:e.button===2||e.shiftKey};stage.setPointerCapture(e.pointerId);});
  stage.addEventListener('pointermove',e=>{if(!drag)return;const r=stage.getBoundingClientRect();if(drag.cut){stage.style.setProperty('--cut',Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100))+'%');return;}
    const dx=(e.clientX-drag.x)/r.width,dy=(e.clientY-drag.y)/r.width,c=lab.cam;drag.x=e.clientX;drag.y=e.clientY;
    if(drag.pan){const k=c.dist*.8;c.target[0]-=Math.cos(c.yaw)*dx*k;c.target[2]+=Math.sin(c.yaw)*dx*k;c.target[1]=Math.max(.2,Math.min(4,c.target[1]+dy*k));}
    else{c.yaw-=dx*3.2;c.pitch=Math.max(.02,Math.min(1.4,c.pitch+dy*2.4));}lab.focus=c.dist;touch();});
  for(const k of ['pointerup','pointercancel'])stage.addEventListener(k,()=>drag=null);
  stage.addEventListener('contextmenu',e=>e.preventDefault());
  stage.addEventListener('wheel',e=>{e.preventDefault();if(mode==='old')return;const c=lab.cam;c.dist=Math.max(1.2,Math.min(40,c.dist*Math.exp(e.deltaY*.0012)));lab.focus=c.dist;touch();},{passive:false});
  $('cut').addEventListener('keydown',e=>{const s=e.key==='ArrowLeft'?-4:e.key==='ArrowRight'?4:0;if(s)stage.style.setProperty('--cut',Math.max(0,Math.min(100,(parseFloat(stage.style.getPropertyValue('--cut'))||50)+s))+'%');});
  window.measure=async()=>{busy=true;await wait(120);const r=await lab.speed(30);busy=false;touch();return r;};
  $('test').onclick=async()=>{$('test').disabled=true;$('hint').textContent='Measuring';const r=await window.measure(),f=x=>x.toFixed(1)+' ms';$('hint').textContent='At '+r.W+' × '+r.H+'. A smooth 60 pictures a second leaves 16.7 ms for everything.';
    $('speed').innerHTML='';for(const [a,b] of [['Live picture with traced sun shadows',f(r.drawAndTrace)],['of which dust, smoke and flames',f(Math.max(0,r.drawAndTrace-r.withoutAir))],['Bounced light, while the sun moves',f(r.bounceQuarter)],['One light sample of the photo',f(r.photoPass)]]){const tr=$('speed').insertRow();tr.insertCell().textContent=a;tr.insertCell().textContent=b;}$('test').disabled=false;};
  loop();
}catch(e){console.error(e);$('far').hidden=true;$('what').textContent=e.message==='no-webgpu'?'This browser has no WebGPU. Open the page in Chrome, Edge or Safari 26 on a computer.':'The scene could not start: '+e.message;}
