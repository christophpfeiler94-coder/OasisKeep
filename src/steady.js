// How sharp to draw so that the game keeps up with the screen: as sharp as the screen itself when there is room, less while frames
// come late, and sharper again once they are on time. A laptop slows down as it gets warm, so the answer changes while one plays.
// Pure arithmetic on frame times (no Three, no DOM). The caller feeds every frame and gets a new pixel ratio, or null for "stay".
export const STEP=.125, TARGET=1/60;
const LATE=1.08, EARLY=1.04;                                   // of the target; between the two nothing happens
const PIXELS=.7;                                               // the share of a late frame that is taken to follow the number of pixels
const START=2.6e6;                                             // pixels to begin with on a denser screen, until the first frames are measured

// Stricter, for Ultra: two late frames in a second's worth are seen, and a smaller picture has done its work once they are gone.
export const STRICT={late:1.035,early:1.02};

// width and height in the page's own units, density: the screen's pixels to one of them
export function steadyRange(width,height,density){
  const lo=density>1?Math.max(1,density*.5):density*.85;
  return {lo,hi:density,start:Math.min(density,Math.max(lo,Math.sqrt(START/Math.max(1,width*height))))};
}
const middle=list=>{const s=[...list].sort((a,b)=>a-b);return s[s.length>>1];};

export function createSteady(){
  let time,frames,sum,gpu,probe,hold,holdFor,ceil,ceilUntil,ceilFor,calm,settled;
  function reset(){time=0;frames=[];sum=0;gpu=[];probe=null;hold=0;holdFor=20;ceil=Infinity;ceilUntil=0;ceilFor=60;calm=0;settled=false;}
  reset();
  // A frame that took far longer than its neighbours was held up by something else, such as a model arriving.
  const pace=()=>{const m=middle(frames),kept=frames.filter(f=>f<m*2.5);return kept.reduce((a,b)=>a+b,0)/kept.length;};
  return {
    reset,
    timed(ms){gpu.push(ms);},                                  // a measured time on the graphics card, where the browser tells it
    frame(dt,ratio,{lo,hi,strict=null},busy=false){          // busy: new surfaces are still being made ready, which holds frames up by itself
      time+=dt;
      if(ratio>hi+1e-3)return hi;                              // moved to another screen
      if(dt>.25||time<3)return null;                           // shaders and models of the first seconds
      frames.push(dt);sum+=dt;
      if(sum<.8||frames.length<8)return null;
      const f=pace(),g=gpu.length>1?middle(gpu)/1000:null,late=f>TARGET*(strict?.late||LATE);
      frames=[];sum=0;gpu=[];
      if(probe){
        const p=probe;probe=null;
        // A screen may show 20 ms and 32 ms alike, as every second refresh. So before giving up, look what the fewest pixels do.
        const helped=f<=p.f*.96||!!strict&&!late;
        if(p.down&&!helped&&ratio>lo+1e-3){probe=p;return lo;}
        if(p.down&&late&&busy&&(p.waits=(p.waits||0)+1)<30){probe=p;return null;}                     // no verdict on the pixels before that is over
        if(p.down&&!helped){hold=time+holdFor;holdFor=Math.min(240,holdFor*2);return p.ratio;}       // fewer pixels did not help
        if(!p.down&&late){ceil=p.ratio;ceilUntil=time+ceilFor;ceilFor=Math.min(300,ceilFor*2);settled=true;return p.ratio;}
        if(p.down)holdFor=20;
      }
      if(late){
        calm=0;settled=true;
        if(time<hold||ratio<=lo+1e-3||g!==null&&g<TARGET*.6)return null;
        const share=1-(1-TARGET/f)/PIXELS,want=ratio*Math.sqrt(Math.max(.5,share));
        const next=Math.max(lo,Math.min(ratio-STEP,Math.round(want/STEP)*STEP));
        probe={down:true,ratio,f};return next;
      }
      if(f>TARGET*(strict?.early||EARLY)){calm=0;return null;}
      calm++;
      const top=time<ceilUntil?Math.min(hi,ceil):hi,next=Math.min(top,(Math.floor(ratio/STEP+1e-3)+1)*STEP);
      if(next<ratio+1e-3||calm<(settled?8:2)||g!==null&&g*(next/ratio)**2>TARGET*.85)return null;
      calm=0;probe={down:false,ratio,f};return next;
    },
  };
}

// Whether the processor is the one that cannot keep up, as on a laptop without a fan after some minutes: then fewer pixels do not
// help, but drawing the shadows less often does. ms: how long the game itself worked on a frame.
export const HEAVY=13.5, LIGHT=10.5;                           // the gap is wider than what the relief saves, so it does not come and go
export function createRelief(){
  let mean=0,on=false;
  return ms=>{
    mean+=(Math.min(ms,30)-mean)*.015;                         // about a second; a single hitch says nothing
    if(mean>HEAVY)on=true;else if(mean<LIGHT)on=false;
    return on;
  };
}
