// Touch distances are measured in CSS pixels. All eyes use the same
// ground projection as the 36 degree perspective camera in render.js.
export function planePoint(cam,rect,{x,y}){
  const focal=Math.tan(Math.PI/10)/rect.height;
  const u=(2*(x-rect.left)-rect.width)*focal,v=(rect.height-2*(y-rect.top))*focal;
  const sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch),sn=Math.sin(cam.yaw),cs=Math.cos(cam.yaw);
  const projection=sp-v*cp;
  if(projection<.05)return null;
  const t=cam.dist*sp/projection;
  const right=u*t,forward=t*(cp+v*sp)-cam.dist*cp;
  return {x:cam.x+cs*right-sn*forward,y:cam.y-sn*right-cs*forward};
}

export function twoFingers(a,b){
  const dx=b.x-a.x,dy=b.y-a.y;
  return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,distance:Math.hypot(dx,dy),angle:Math.atan2(dy,dx)};
}
export function cameraGesture(cam,rect,before,after){
  const at=planePoint(cam,rect,before);
  if(before.distance>14&&after.distance>14){
    cam.dist=Math.min(80,Math.max(3,cam.dist*before.distance/after.distance));
    const a=after.angle-before.angle;
    cam.yaw+=Math.atan2(Math.sin(a),Math.cos(a));
  }
  const next=planePoint(cam,rect,after);
  if(at&&next){
    cam.x+=at.x-next.x;
    cam.y+=at.y-next.y;
  }
}

// A second finger always takes over the gesture. No tap on either
// release, even if a pinch began over a building site or an enemy.
export function touchSequence(events){
  const points=new Map();
  let first=null,mode=null,drag=null,paired=false;
  const pair=()=>twoFingers(...points.values());
  function cancel(){
    if(points.size)events.cancel?.();
    points.clear();first=null;mode=drag=null;paired=false;
  }
  function down(id,point){
    if(points.has(id))return;
    points.set(id,point);
    if(points.size===1){
      first=point;
      mode=events.begin(point);
    }else if(!paired){
      paired=true;
      events.cancel?.();
    }
  }
  function move(id,point){
    if(!points.has(id))return;
    const prev=points.get(id),pair0=points.size===2?pair():null;
    points.set(id,point);
    if(paired){
      if(pair0)events.transform(pair0,pair());
      return;
    }
    const start=!drag;
    if(start){
      if(Math.hypot(point.x-first.x,point.y-first.y)<8)return;
      drag=events.dragMode(mode,point.time-first.time>=370,first);
    }
    events.drag(drag,start?first:prev,point,first);
  }
  function up(id,point){
    if(!points.has(id))return;
    if(!paired)move(id,point);
    points.delete(id);
    if(points.size)return;
    const origin=first,kind=mode,action=drag,multi=paired;
    first=null;drag=mode=null;paired=false;
    if(multi)return;
    if(action)events.finish(action,point,origin);
    else events.tap(kind,point,point.time-origin.time>=370);
  }
  return {down,move,up,cancel,has:id=>points.has(id),get active(){return points.size>0;}};
}

// Suppress compatibility mouse events on this canvas only. The rest of the
// HUD retains native taps, scrolling, focus and assistive technology input.
export function touchSurface(canvas,enabled,events){
  const path=touchSequence(events);
  const at=e=>({x:e.clientX,y:e.clientY,time:e.timeStamp});
  function reset(){
    path.cancel();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||!enabled())return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    path.down(e.pointerId,at(e));
  });
  for(const name of ['pointermove','pointerup','pointercancel','lostpointercapture']){
    canvas.addEventListener(name,e=>{
      if(!path.has(e.pointerId))return;
      if(name==='pointercancel'||name==='lostpointercapture'||!enabled()){reset();return;}
      if(e.cancelable)e.preventDefault();
      if(name==='pointermove')path.move(e.pointerId,at(e));
      else path.up(e.pointerId,at(e));
    });
  }
  window.addEventListener('blur',reset);
  return path;
}
